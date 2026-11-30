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

const textOrUndefined = (text: string) => (text.trim() ? text : undefined);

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
    delete next[type];
    if (values.length) next[nextType] = values;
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
          write(nextType, address[type] ?? []);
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
          const value = event.target.value;
          write(type, value || extra.length ? [value, ...extra] : []);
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

const MaybeCode: React.FC<{ code?: boolean; children: React.ReactNode }> = ({
  code,
  children,
}) => (code ? <CodeFont>{children}</CodeFont> : children);

/** One form row for a field from the spec, with its error or warning. Outside edit mode it shows the value. */
export const FieldInput: React.FC<FieldInputProps> = (props) => {
  const { field, value, path, entryType, onChange } = props;
  const id = useId();
  const labelId = `${id}-label`;
  const { readOnly } = usePanelForm();
  const issue = usePanelIssue(path);
  const invalid = !!issue?.blocking;
  const message = issue && (
    <FieldMessage $blocking={issue.blocking}>{issue.message}</FieldMessage>
  );
  const required = props.required ?? isRequired(field, entryType);

  if (field.kind === "headers")
    return (
      <FormGroup data-invalid={invalid || undefined}>
        <HeadersEditor
          labelId={labelId}
          title={field.label}
          value={value}
          readOnly={readOnly}
          onChange={onChange}
        />
        {message}
      </FormGroup>
    );

  if (field.kind === "entries" || field.kind === "items")
    return (
      <FormGroup data-invalid={invalid || undefined}>
        <EntryListEditor
          field={field}
          value={value}
          path={path}
          labelId={labelId}
          readOnly={readOnly}
          title={
            <>
              {field.label}
              {!readOnly && required && <RequiredMark />}
            </>
          }
          onChange={onChange}
        />
        {message}
      </FormGroup>
    );

  if (field.kind === "boolean")
    return (
      <FormGroup>
        <Checkbox
          $label={
            <>
              {field.label}
              {!readOnly && required && <RequiredMark />}
            </>
          }
          checked={value === true}
          disabled={readOnly}
          aria-required={!readOnly && required ? true : undefined}
          onChange={(e) => onChange(e.target.checked || undefined)}
        />
      </FormGroup>
    );

  return (
    <FormGroup data-invalid={invalid || undefined}>
      <FormLabel htmlFor={id} id={labelId}>
        {field.label}
        {!readOnly && required && <RequiredMark />}
      </FormLabel>
      <MaybeCode code={field.code || field.kind === "variable-value"}>
        {readOnly ? (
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
            text={value === undefined || value === null ? "" : String(value)}
            invalid={invalid}
            required={required}
          />
        )}
      </MaybeCode>
      {message}
    </FormGroup>
  );
};
