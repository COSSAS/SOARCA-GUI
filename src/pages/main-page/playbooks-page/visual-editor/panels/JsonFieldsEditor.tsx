import { useId } from "react";

import { CodeEditor, FormGroup, FormLabel } from "@/components";

import { FieldMessage, SectionHeading } from "./Panel.styles";
import { InfoPopover } from "./panelSections";
import { usePanelForm } from "./panelForm";

type JsonFieldsEditorProps = {
  label: string;
  hint?: string;
  /** Path of the edited object, unique within its step or playbook. */
  path: string;
  value: Record<string, unknown>;
  onChange: (value: Record<string, unknown>) => void;
  /** Keys that have their own input and so cannot be set here. */
  reserved?: string[];
};

const parseObject = (text: string): Record<string, unknown> => {
  const parsed = JSON.parse(text.trim() || "{}");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw new Error("Must be a JSON object");
  return parsed;
};

const sameJson = (text: string, value: unknown) => {
  try {
    return JSON.stringify(parseObject(text)) === JSON.stringify(value);
  } catch {
    return false;
  }
};

// Fits the text up to a limit, then scrolls. A code line is about 1.6rem, plus padding and border.
const growingHeight = (text: string) => {
  const lines = Math.min(Math.max(text.split("\n").length, 2), 16);
  return `calc(${lines} * 1.6rem + 2rem)`;
};

/** JSON box for the fields that have no form input. Changes are applied as soon as the JSON is valid. */
export const JsonFieldsEditor: React.FC<JsonFieldsEditorProps> = ({
  label,
  hint,
  path,
  value,
  onChange,
  reserved = [],
}) => {
  const id = useId();
  const {
    ownerId,
    tab,
    readOnly,
    jsonDrafts,
    setJsonDraft: setDraft,
  } = usePanelForm();
  const draftId = `${ownerId}/${path}`;
  const draft = jsonDrafts[draftId];
  const error = draft?.error;
  // The typed text is kept while it is invalid or still matches the value, so
  // formatting is not reset while typing. Other changes show the new value.
  const text =
    draft && (error || sameJson(draft.text, value))
      ? draft.text
      : JSON.stringify(value, null, 2);

  const handleChange = (next: string) => {
    try {
      const parsed = parseObject(next);
      // Saving would drop these keys, so the text is kept until they are removed.
      const taken = Object.keys(parsed).filter((key) => reserved.includes(key));
      if (taken.length)
        throw new Error(
          `Set ${taken.map((key) => `"${key}"`).join(", ")} in the form, not here.`,
        );
      setDraft(draftId, { ownerId, tab, text: next });
      onChange(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Invalid JSON";
      setDraft(draftId, { ownerId, tab, text: next, error: message });
    }
  };

  return (
    <FormGroup data-invalid={!!error || undefined}>
      <SectionHeading>
        <FormLabel htmlFor={id}>{label}</FormLabel>
        {hint && (
          <InfoPopover label={`About ${label.toLowerCase()}`} text={hint} />
        )}
      </SectionHeading>
      <CodeEditor
        $inputId={id}
        $value={text}
        $onChange={handleChange}
        readOnly={readOnly}
        $hasError={!!error}
        $minHeight={growingHeight(text)}
      />
      {error && <FieldMessage $blocking>{error}</FieldMessage>}
    </FormGroup>
  );
};
