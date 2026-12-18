import { useId, useLayoutEffect, useRef, useState } from "react";

import {
  Checkbox,
  FormGroup,
  FormLabel,
  Input,
  RequiredMark,
  SearchSelect,
  ThemeSize,
  VariableInput,
} from "@/components";
import { ADDRESS_TYPES } from "@/cacaoResources";

import { isRequired } from "../model/rules";
import type { Field, ReferenceSource } from "../model/specs";
import { EntryListEditor } from "./EntryListEditor";
import {
  formatFieldValue,
  toOptions,
  toStringLists,
  toStrings,
  useFieldOptions,
} from "./fieldValues";
import { FieldValue } from "./FieldValue";
import { HeadersEditor } from "./HeadersEditor";
import { fromLocalInput, toLocalInput } from "./localTime";
import { AddressRow, CodeFont, FieldMessage, TextArea } from "./Panel.styles";
import { usePanelForm, usePanelIssue, useReferenceOptions } from "./panelForm";

type FieldInputProps = {
  field: Field;
  value: unknown;
  /** Path from the step or playbook, matching `Issue.field`. */
  path: string;
  /** Receives undefined when the field is cleared. */
  onChange: (value: unknown) => void;
  /** The `type` of the entry the field is in. Picks the input of a `variable-value` field. */
  entryType?: string;
  /** Overrides the spec when another field satisfies the requirement. */
  required?: boolean;
};

type ControlProps = Omit<FieldInputProps, "path"> & {
  id: string;
  text: string;
  invalid: boolean;
  required: boolean;
};

const textOrUndefined = (text: string) => (text === "" ? undefined : text);

const EMPTY_MESSAGES: Partial<Record<ReferenceSource, string>> = {
  agents: "No agents yet. Add one in the playbook's Resources tab.",
  targets: "No targets yet. Add one in the playbook's Resources tab.",
  auth: "No authentication yet. Add one in the playbook's Resources tab.",
  variables:
    "No variables yet. Add one in the playbook's Variables tab or the step's Variables tab.",
  steps: "No steps yet. Add one on the canvas.",
};

/** References, lists and open vocabularies. Only vocabularies accept typed values. */
const OptionsSelect: React.FC<ControlProps> = (props) => {
  const { field, id, value, invalid, required, onChange } = props;
  const selected = toStrings(value);
  const options = useFieldOptions(field, selected);
  const common = {
    inputId: id,
    $size: ThemeSize.Small,
    $options: options,
    $placeholder: "Not set",
    $emptyMessage:
      field.source && !options.length
        ? EMPTY_MESSAGES[field.source]
        : undefined,
    $invalid: invalid,
    $creatable: !field.source,
    $required: required,
  };

  if (field.kind === "list")
    return (
      <SearchSelect
        {...common}
        $multi
        $value={selected}
        $onChange={(next) => onChange(next.length ? next : undefined)}
      />
    );
  return <SearchSelect {...common} $value={selected[0]} $onChange={onChange} />;
};

/** Edits the first address and preserves additional imported addresses. */
const AddressInput: React.FC<ControlProps> = ({
  id,
  value,
  invalid,
  required,
  onChange,
}) => {
  const address = toStringLists(value);
  const [type, setType] = useState(Object.keys(address)[0] ?? ADDRESS_TYPES[0]);
  const write = (nextType: string, values: string[]) => {
    const next = { ...address };
    if (values.length) next[nextType] = values;
    else delete next[nextType];
    onChange(Object.keys(next).length ? next : undefined);
  };

  return (
    <AddressRow>
      <SearchSelect
        $size={ThemeSize.Small}
        $options={toOptions(ADDRESS_TYPES)}
        $value={type}
        $onChange={(nextType) => {
          if (!nextType) return;
          if (!(nextType in address) && address[type]?.length) {
            const next = { ...address };
            next[nextType] = next[type];
            delete next[type];
            onChange(next);
          }
          setType(nextType);
        }}
      />
      <Input
        id={id}
        $size={ThemeSize.Small}
        placeholder="Type an address"
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        value={address[type]?.[0] ?? ""}
        title={
          (address[type]?.length ?? 0) > 1
            ? "SOARCA uses the first address. Additional imported addresses are preserved."
            : undefined
        }
        onChange={(event) => {
          const extra = (address[type] ?? []).slice(1);
          const nextValue = event.target.value;
          // An empty first entry keeps the next address out of the box while
          // the user clears it to type a new one.
          write(type, nextValue || extra.length ? [nextValue, ...extra] : []);
        }}
      />
    </AddressRow>
  );
};

const SwitchSelect: React.FC<ControlProps> = ({
  id,
  text,
  invalid,
  required,
  onChange,
}) => {
  const variables = useReferenceOptions("variables");
  const options = toOptions(variables.map(({ value }) => `${value}:value`));
  return (
    <SearchSelect
      inputId={id}
      $size={ThemeSize.Small}
      $invalid={invalid}
      $required={required}
      $creatable
      $placeholder="__variable__:value"
      $options={options}
      $value={text || undefined}
      $onChange={onChange}
    />
  );
};

/** Grows with its text instead of scrolling. */
const GrowingTextArea: React.FC<
  Omit<React.ComponentProps<typeof TextArea>, "ref">
> = (props) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const textArea = ref.current;
    if (!textArea) return;
    textArea.style.height = "auto";
    const border = textArea.offsetHeight - textArea.clientHeight;
    textArea.style.height = `${textArea.scrollHeight + border}px`;
  }, [props.value]);
  return <TextArea ref={ref} {...props} />;
};

const Control: React.FC<ControlProps> = (props) => {
  const { field, id, text, entryType, required, onChange } = props;

  switch (field.kind) {
    case "textarea":
      return (
        <GrowingTextArea
          id={id}
          value={text}
          aria-required={required || undefined}
          onChange={(e) => onChange(textOrUndefined(e.target.value))}
        />
      );
    case "number":
      return (
        <Input
          id={id}
          $size={ThemeSize.Small}
          type="number"
          aria-required={required || undefined}
          min={field.min}
          max={field.max}
          value={text}
          onChange={(e) =>
            onChange(e.target.value === "" ? undefined : Number(e.target.value))
          }
        />
      );
    case "timestamp":
      return (
        <Input
          id={id}
          $size={ThemeSize.Small}
          type="datetime-local"
          aria-required={required || undefined}
          value={toLocalInput(text)}
          onChange={(e) => onChange(fromLocalInput(e.target.value))}
        />
      );
    case "variable-value":
      return (
        <VariableInput
          id={id}
          $size={ThemeSize.Small}
          $required={required}
          variableKey={field.key}
          type={entryType ?? "string"}
          value={text}
          onChange={(_, next) => onChange(textOrUndefined(next))}
        />
      );
    case "switch":
      return <SwitchSelect {...props} />;
    case "address":
      return <AddressInput {...props} />;
    case "reference":
    case "list":
      return <OptionsSelect {...props} />;
    default:
      if (field.vocabulary || field.source) return <OptionsSelect {...props} />;
      return (
        <Input
          id={id}
          $size={ThemeSize.Small}
          value={text}
          aria-required={required || undefined}
          onChange={(e) => onChange(textOrUndefined(e.target.value))}
        />
      );
  }
};

/** One form row for a field from the spec, with its error or warning. Outside edit mode it shows the value. */
export const FieldInput: React.FC<FieldInputProps> = (props) => {
  const { field, value, path, entryType, onChange } = props;
  const id = useId();
  const labelId = `${id}-label`;
  const { readOnly } = usePanelForm();
  const issue = usePanelIssue(path);
  const invalid = !!issue?.blocking;
  const required = props.required ?? isRequired(field, entryType);
  const titleWithRequired = (
    <>
      {field.label}
      {!readOnly && required && <RequiredMark />}
    </>
  );

  let body: React.ReactNode;
  if (field.kind === "headers") {
    body = (
      <HeadersEditor
        labelId={labelId}
        title={field.label}
        value={value}
        readOnly={readOnly}
        onChange={onChange}
      />
    );
  } else if (field.kind === "entries" || field.kind === "items") {
    body = (
      <EntryListEditor
        field={field}
        value={value}
        path={path}
        labelId={labelId}
        readOnly={readOnly}
        title={titleWithRequired}
        onChange={onChange}
      />
    );
  } else if (field.kind === "boolean") {
    body = (
      <Checkbox
        $label={titleWithRequired}
        checked={value === true}
        disabled={readOnly}
        aria-required={!readOnly && required ? true : undefined}
        onChange={(e) => onChange(e.target.checked || undefined)}
      />
    );
  } else {
    const content = readOnly ? (
      <FieldValue
        field={field}
        value={value}
        id={id}
        labelId={labelId}
        entryType={entryType}
      />
    ) : (
      <Control
        field={field}
        value={value}
        entryType={entryType}
        onChange={onChange}
        id={id}
        text={formatFieldValue(value)}
        invalid={invalid}
        required={required}
      />
    );
    body = (
      <>
        <FormLabel htmlFor={id} id={labelId}>
          {titleWithRequired}
        </FormLabel>
        {field.code || field.kind === "variable-value" ? (
          <CodeFont>{content}</CodeFont>
        ) : (
          content
        )}
      </>
    );
  }

  return (
    <FormGroup data-invalid={invalid || undefined}>
      {body}
      {issue && (
        <FieldMessage $blocking={issue.blocking}>{issue.message}</FieldMessage>
      )}
    </FormGroup>
  );
};
