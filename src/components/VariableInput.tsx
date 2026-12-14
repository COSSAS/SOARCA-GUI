import { CodeEditor } from "./CodeEditor";
import { Input } from "./Form";
import { SearchSelect } from "./SearchSelect";
import { ThemeSize } from "./utils";

interface VariableInputProps {
  /** Id of the control, for a label's htmlFor. */
  id?: string;
  variableKey: string;
  type: string;
  value: string;
  disabled?: boolean;
  $size?: ThemeSize;
  $required?: boolean;
  onChange: (key: string, value: string) => void;
}

// Text inputs with a numeric keyboard. A number input reports text it can't
// parse as "", so validation would never see the bad value.
type TextFormat = {
  inputMode?: "numeric" | "decimal";
  placeholder: string;
};

const INTEGER_FORMAT: TextFormat = {
  inputMode: "numeric",
  placeholder: "Enter integer value",
};

const TEXT_FORMATS: Record<string, TextFormat> = {
  integer: INTEGER_FORMAT,
  long: INTEGER_FORMAT,
  float: {
    inputMode: "decimal",
    placeholder: "Enter float value",
  },
  hexstring: {
    placeholder: "4a6f686e",
  },
  "ipv4-addr": {
    placeholder: "192.168.1.1",
  },
  "ipv6-addr": {
    placeholder: "2001:0db8:85a3::8a2e:0370:7334",
  },
  "mac-addr": {
    placeholder: "00:1A:2B:3C:4D:5E",
  },
  uri: { placeholder: "https://example.com" },
  uuid: {
    placeholder: "550e8400-e29b-41d4-a716-446655440000",
  },
  hash: { placeholder: "Hash value (hex string)" },
  "md5-hash": {
    placeholder: "MD5 hash (32 characters)",
  },
  "sha256-hash": {
    placeholder: "SHA-256 hash (64 characters)",
  },
};

const isValidDictionary = (text: string): boolean => {
  try {
    const parsed: unknown = JSON.parse(text);
    return (
      typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
    );
  } catch {
    return false;
  }
};

const FORMAT_CHECKS: Record<string, { pattern: RegExp; message: string }> = {
  integer: { pattern: /^-?\d+$/, message: "Enter a whole number." },
  long: { pattern: /^-?\d+$/, message: "Enter a whole number." },
  hexstring: {
    pattern: /^(?:[0-9a-fA-F]{2})+$/,
    message: "Use pairs of hexadecimal digits (0-9, a-f).",
  },
  "ipv4-addr": {
    pattern:
      /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\/(?:3[0-2]|[12]?\d))?$/,
    message: "Enter a valid IPv4 address (e.g. 192.168.1.1).",
  },
  "ipv6-addr": {
    pattern: /^[0-9a-fA-F]*:[0-9a-fA-F:.]*(?:\/(?:12[0-8]|1[01]\d|[1-9]?\d))?$/,
    message: "Enter a valid IPv6 address (e.g. 2001:db8::1).",
  },
  "mac-addr": {
    pattern: /^[0-9A-Fa-f]{2}([:-])(?:[0-9A-Fa-f]{2}\1){4}[0-9A-Fa-f]{2}$/,
    message: "Enter a valid MAC address (e.g. 00:1A:2B:3C:4D:5E).",
  },
  uuid: {
    pattern:
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
    message: "Enter a valid UUID.",
  },
  hash: { pattern: /^[a-fA-F0-9]+$/, message: "Enter a hexadecimal hash." },
  "md5-hash": {
    pattern: /^[a-fA-F0-9]{32}$/,
    message: "Enter a 32-character hexadecimal MD5 hash.",
  },
  "sha256-hash": {
    pattern: /^[a-fA-F0-9]{64}$/,
    message: "Enter a 64-character hexadecimal SHA-256 hash.",
  },
};

/** Validates a CACAO variable value for the given type. Returns an error message or undefined. */
export function validateVariableValue(
  type: string,
  value: string,
  required = false,
): string | undefined {
  if (value === "") return required ? "Value is required." : undefined;
  if (type === "bool")
    return value === "true" || value === "false"
      ? undefined
      : "Select True or False.";
  if (type === "float")
    return value.trim() !== "" && Number.isFinite(Number(value))
      ? undefined
      : "Enter a valid number.";
  if (type === "dictionary")
    return isValidDictionary(value) ? undefined : "Enter a valid JSON object.";
  if (type === "uri") {
    try {
      new URL(value);
      return undefined;
    } catch {
      return "Enter a valid URI (e.g. https://example.com).";
    }
  }
  const check = FORMAT_CHECKS[type];
  if (check && !check.pattern.test(value)) return check.message;
  if (type === "ipv6-addr" && !isIpv6Address(value.split("/")[0]))
    return FORMAT_CHECKS[type].message;
  return undefined;
}

// The pattern only limits the characters. The URL parser checks the group
// count and where "::" may appear.
const isIpv6Address = (address: string) => {
  try {
    new URL(`http://[${address}]`);
    return true;
  } catch {
    return false;
  }
};

/** Input for a CACAO variable value. The control and its checks depend on the variable type. */
export const VariableInput: React.FC<VariableInputProps> = ({
  id,
  variableKey,
  type,
  value,
  disabled,
  $size,
  $required,
  onChange,
}) => {
  const change = (next: string) => onChange(variableKey, next);
  const invalid = value !== "" && !!validateVariableValue(type, value);

  switch (type) {
    case "bool":
      return (
        <SearchSelect
          inputId={id}
          $size={$size}
          $searchable={false}
          $clearable={!$required}
          $value={value || undefined}
          $onChange={(next) => change(next ?? "")}
          $disabled={disabled}
          $required={$required}
          $placeholder="Not set"
          $options={[
            { value: "true", label: "True" },
            { value: "false", label: "False" },
          ]}
        />
      );
    case "dictionary":
      return (
        <CodeEditor
          $inputId={id}
          $value={value}
          $onChange={change}
          disabled={disabled}
          $required={$required}
          placeholder='{"key": "value"}'
          $hasError={invalid}
          $minHeight="100px"
        />
      );
    default: {
      const format: TextFormat = TEXT_FORMATS[type] ?? {
        placeholder: "Enter value",
      };
      return (
        <Input
          id={id}
          $size={$size}
          $hasError={invalid}
          type="text"
          inputMode={format.inputMode}
          value={value}
          onChange={(e) => change(e.target.value)}
          disabled={disabled}
          aria-required={$required || undefined}
          placeholder={format.placeholder}
        />
      );
    }
  }
};
