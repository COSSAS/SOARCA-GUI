import styled from "styled-components";

import { Badge, CodeEditor } from "@/components";
import { formatDateTime } from "@/utils";

import type { Field } from "../model/specs";
import { toStringLists, toStrings, useFieldOptions } from "./fieldValues";
import { NotSetText } from "./Panel.styles";

const Value = styled.div`
  display: flex;
  align-items: center;

  min-height: ${({ theme }) => theme.control_height.sm};

  font: ${({ theme }) => theme.typography.caption.font};
  color: ${({ theme }) => theme.colors.text.primary};
  overflow-wrap: anywhere;
  white-space: pre-wrap;
`;

const Chips = styled(Value).attrs({ role: "list" })`
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing.xs};
`;

/** Values as chips, e.g. labels or the variables a step uses. */
export const ValueList: React.FC<{ values: string[]; labelId: string }> = ({
  values,
  labelId,
}) =>
  values.length ? (
    <Chips aria-labelledby={labelId}>
      {values.map((text, index) => (
        <Badge role="listitem" key={`${index}-${text}`} title={text}>
          {text}
        </Badge>
      ))}
    </Chips>
  ) : (
    <Value aria-labelledby={labelId}>
      <NotSetText>Not set</NotSetText>
    </Value>
  );

const isOptionField = (field: Field) =>
  field.kind === "reference" ||
  field.kind === "list" ||
  (["text", "number"].includes(field.kind) &&
    !!(field.vocabulary || field.source));

const toText = (field: Field, value: unknown, labels: string[]) => {
  if (isOptionField(field)) return labels[0] ?? "";
  if (field.kind === "address")
    return Object.entries(toStringLists(value))
      .filter(([, values]) => values.length)
      .map(([type, values]) => `${type}: ${values.join(", ")}`)
      .join("\n");
  const text = value === undefined || value === null ? "" : String(value);
  return field.kind === "timestamp" && text ? formatDateTime(text) : text;
};

/** The value of a field from the spec while it is not edited. */
export const FieldValue: React.FC<{
  field: Field;
  value: unknown;
  /** Id of the control. Only a dictionary value has one, the others are read out with their label. */
  id: string;
  labelId: string;
  entryType?: string;
}> = ({ field, value, id, labelId, entryType }) => {
  const selected = toStrings(value);
  const options = useFieldOptions(field, selected);
  const labels = selected.map(
    (text) => options.find((option) => option.value === text)?.label ?? text,
  );

  if (field.kind === "variable-value" && entryType === "dictionary")
    return (
      <CodeEditor
        $inputId={id}
        $value={toText(field, value, labels)}
        $onChange={() => {}}
        readOnly
        $minHeight="100px"
      />
    );
  if (field.kind === "list")
    return <ValueList values={labels} labelId={labelId} />;
  if (field.badge && labels[0])
    return (
      <Value aria-labelledby={labelId}>
        <Badge title={labels[0]}>{labels[0]}</Badge>
      </Value>
    );
  const text = toText(field, value, labels);
  return (
    <Value aria-labelledby={labelId} title={text || undefined}>
      {text || <NotSetText>Not set</NotSetText>}
    </Value>
  );
};
