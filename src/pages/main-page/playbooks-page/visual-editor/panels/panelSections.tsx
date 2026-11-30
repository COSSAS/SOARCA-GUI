import { IconInfoCircle } from "@tabler/icons-react";
import { useId, type ReactNode } from "react";

import styled from "styled-components";

import {
  CopyButton,
  FormGroup,
  FormLabel,
  Icon,
  Popover,
  ThemeSize,
} from "@/components";

import { getExtraFields, setExtraFields, setField } from "../model/fields";
import type { Field, PanelTab } from "../model/specs";
import { FieldInput } from "./FieldInput";
import { JsonFieldsEditor } from "./JsonFieldsEditor";
import {
  HelpSection,
  Hint,
  SectionHeading,
  SectionTitle,
  SpecBadgeRow,
} from "./Panel.styles";

export type Update<T> = (change: (current: T) => T) => void;

const SectionBox = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.sm};
`;

const InfoValue = styled.span`
  overflow: hidden;

  min-height: ${({ theme }) => theme.control_height.sm};

  font: ${({ theme }) => theme.typography.caption.font};
  line-height: ${({ theme }) => theme.control_height.sm};
  text-overflow: ellipsis;
  white-space: nowrap;
`;

/** A group of fields. Without a title it is the tab's main group, which the tab already names. */
export const Section: React.FC<{
  title?: string;
  info?: string;
  children: ReactNode;
}> = ({ title, info, children }) => {
  const id = `section-info-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <SectionBox aria-label={title}>
      {title && (
        <SectionHeading>
          <SectionTitle>{title}</SectionTitle>
          {info && (
            <Popover
              id={id}
              $label={`About ${title.toLowerCase()}`}
              $compact
              $trigger={<Icon $icon={IconInfoCircle} $size={ThemeSize.Small} />}
            >
              <HelpSection>
                <Hint>{info}</Hint>
              </HelpSection>
            </Popover>
          )}
        </SectionHeading>
      )}
      {children}
    </SectionBox>
  );
};

const isListField = (field: Field) =>
  field.kind === "entries" || field.kind === "items";

const groupBySection = (fields: Field[]) => {
  const sections = new Map<string | undefined, Field[]>();
  for (const field of fields)
    sections.set(field.section, [
      ...(sections.get(field.section) ?? []),
      field,
    ]);
  return sections;
};

const Fields = <T extends object>({
  fields,
  value,
  onChange,
}: {
  fields: Field[];
  value: T;
  onChange: Update<T>;
}) =>
  fields.map((field) => (
    <FieldInput
      key={field.key}
      field={field}
      value={(value as Record<string, unknown>)[field.key]}
      path={field.key}
      onChange={(next) =>
        onChange((current) => setField(current, field.key, next))
      }
    />
  ));

/**
 * The fields of one tab: the main group (General on the overview tab), then
 * the lists, then the named groups in spec order.
 */
export const TabFields = <T extends object>({
  tab,
  fields,
  value,
  onChange,
  general,
  extras,
}: {
  tab: PanelTab;
  fields: Field[];
  value: T;
  onChange: Update<T>;
  /** Shown after the main group's fields. */
  general?: ReactNode;
  /** Shown after the fields of the named group. */
  extras?: Partial<Record<string, ReactNode>>;
}) => {
  const lists = fields.filter(isListField);
  const sections = groupBySection(
    fields.filter((field) => !isListField(field)),
  );
  const main = sections.get(undefined) ?? [];
  const named = [...sections].filter(
    (entry): entry is [string, Field[]] => entry[0] !== undefined,
  );
  return (
    <>
      {(main.length > 0 || general) && (
        <Section title={tab === "overview" ? "General" : undefined}>
          <Fields fields={main} value={value} onChange={onChange} />
          {general}
        </Section>
      )}
      <Fields fields={lists} value={value} onChange={onChange} />
      {named.map(([title, group]) => (
        <Section key={title} title={title}>
          <Fields fields={group} value={value} onChange={onChange} />
          {extras?.[title]}
        </Section>
      ))}
    </>
  );
};

/** JSON for the fields that have no input. */
export const OtherFields = <T extends object>({
  value,
  owned,
  hint,
  onChange,
  getExtra = getExtraFields,
  setExtra = setExtraFields,
}: {
  value: T;
  owned: string[];
  hint: string;
  onChange: Update<T>;
  getExtra?: (value: T, owned: string[]) => Record<string, unknown>;
  setExtra?: (value: T, owned: string[], extra: Record<string, unknown>) => T;
}) => (
  <Section title="Other fields" info={hint}>
    <JsonFieldsEditor
      label="JSON"
      path="advanced"
      value={getExtra(value, owned)}
      onChange={(extra) =>
        onChange((current) => setExtra(current, owned, extra))
      }
    />
  </Section>
);

/** A read-only value with a label, e.g. in the metadata section. */
export const InfoRow: React.FC<{
  label: string;
  value: string;
  /** Adds a copy button. */
  copyable?: boolean;
}> = ({ label, value, copyable }) => (
  <FormGroup>
    <FormLabel as="span">{label}</FormLabel>
    <SpecBadgeRow>
      <InfoValue title={value}>{value}</InfoValue>
      {copyable && (
        <CopyButton
          $value={value}
          aria-label={`Copy ${label}`}
          title={`Copy ${label}`}
        />
      )}
    </SpecBadgeRow>
  </FormGroup>
);
