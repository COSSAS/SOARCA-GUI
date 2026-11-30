import { useId } from "react";
import { IconInfoCircle } from "@tabler/icons-react";

import {
  CodeEditor,
  FormGroup,
  FormLabel,
  Icon,
  Popover,
  ThemeSize,
} from "@/components";

import {
  FieldMessage,
  HelpSection,
  Hint,
  SectionHeading,
} from "./Panel.styles";
import { usePanelForm } from "./panelForm";
import { useWorkspace } from "./workspaceContext";

type JsonFieldsEditorProps = {
  label: string;
  hint?: string;
  /** Path of the edited object, unique within its step or playbook. */
  path: string;
  value: Record<string, unknown>;
  onChange: (value: Record<string, unknown>) => void;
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
}) => {
  const id = useId();
  const infoId = `json-info-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { ownerId, tab, readOnly } = usePanelForm();
  const { jsonDrafts, setJsonDraft: setDraft } = useWorkspace();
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
          <Popover
            id={infoId}
            $label={`About ${label.toLowerCase()}`}
            $compact
            $trigger={<Icon $icon={IconInfoCircle} $size={ThemeSize.Small} />}
          >
            <HelpSection>
              <Hint>{hint}</Hint>
            </HelpSection>
          </Popover>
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
