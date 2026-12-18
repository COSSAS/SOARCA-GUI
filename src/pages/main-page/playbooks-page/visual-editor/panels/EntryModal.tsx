import { useId, useState } from "react";

import {
  Button,
  FormGroup,
  FormLabel,
  Input,
  Modal,
  RequiredMark,
  ThemeSize,
  ThemeVariant,
  validateVariableValue,
} from "@/components";
import type { CacaoResourceKind } from "@/types";
import { decodeBase64 } from "@/utils";

import { getExtraFields, setExtraFields, setField } from "../model/fields";
import { getFieldIssues, isRequired } from "../model/rules";
import type { ValueField } from "../model/specs";
import { getEntryType, getVisibleFields, type Entry } from "./entryModel";
import { formatFieldValue } from "./fieldValues";
import { FieldInput } from "./FieldInput";
import { JsonFieldsEditor } from "./JsonFieldsEditor";
import type { JsonDraft } from "./jsonDrafts";
import { FieldMessage, Hint } from "./Panel.styles";
import { PanelFormContext, usePanelForm } from "./panelForm";
import { StoredObjectInfo } from "./StoredObjectInfo";

type EntryModalProps = {
  title: string;
  fields: ValueField[];
  entry: Entry;
  /** Path of the entry in the playbook or step, e.g. "agent_definitions.soarca--1". */
  path: string;
  /** Asks for the variable name, for a new variable only. */
  name?: {
    toId: (name: string) => string;
    validate: (id: string) => string | undefined;
  };
  /** Without it the modal only shows the entry. */
  onApply?: (entry: Entry, id?: string) => void;
  actionLabel: "Apply" | "Add";
  stored?: { kind: CacaoResourceKind; id: string };
  onClose: () => void;
};

const B64_FALLBACKS: Partial<Record<string, string>> = {
  command: "command_b64",
  content: "content_b64",
};

/** Shows one entry, or edits a copy until the user applies it to the draft. */
export const EntryModal: React.FC<EntryModalProps> = ({
  title,
  fields,
  entry,
  path,
  name,
  onApply,
  actionLabel,
  stored,
  onClose,
}) => {
  const form = usePanelForm();
  // JSON typed here belongs to this copy, so closing the modal drops it.
  const [jsonDrafts, setJsonDrafts] = useState<Record<string, JsonDraft>>({});
  const nameId = useId();
  const [draft, setDraft] = useState(entry);
  const [nameText, setNameText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const readOnly = !onApply;
  const visibleFields = getVisibleFields(fields, draft);
  const ownedKeys = visibleFields.map((field) => field.key);
  const otherFields = getExtraFields(draft, ownedKeys);
  const otherFieldsPath = `${path}/other`;
  const hasJsonError = Object.values(jsonDrafts).some((item) => !!item.error);

  const id = name && nameText.trim() ? name.toId(nameText) : undefined;
  const nameError = name
    ? id
      ? name.validate(id)
      : "Name is required"
    : undefined;

  const entryType = getEntryType(draft);
  const context = { playbook: form.playbook, step: form.step };
  const allIssues = visibleFields.flatMap((entryField) =>
    getFieldIssues(draft, entryField, form.tab, context, `${path}.`),
  );
  for (const entryField of visibleFields) {
    if (entryField.kind !== "variable-value") continue;
    const raw = draft[entryField.key];
    if (raw === undefined || raw === null || raw === "") continue;
    const message = validateVariableValue(
      entryType ?? "string",
      formatFieldValue(raw),
      false,
    );
    if (message) {
      allIssues.push({
        field: `${path}.${entryField.key}`,
        tab: form.tab,
        message,
        blocking: true,
      });
    }
  }
  const warnings = allIssues.filter((issue) => !issue.blocking);
  const blocking = allIssues.filter((issue) => issue.blocking);

  const apply = () => {
    setSubmitted(true);
    if (nameError || blocking.length || hasJsonError) return;
    onApply?.(draft, id);
  };

  return (
    <Modal $isOpen $onClose={onClose} aria-label={title}>
      <Modal.Header>
        <Modal.Title>{title}</Modal.Title>
        <Modal.CloseButton onClick={onClose} />
      </Modal.Header>
      <Modal.Form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!readOnly) apply();
        }}
      >
        <Modal.Body>
          {stored && <StoredObjectInfo kind={stored.kind} id={stored.id} />}
          {/* Only this form's own checks show, so a message never points at the saved value. */}
          <PanelFormContext
            value={{
              ...form,
              readOnly,
              issues: submitted ? [...warnings, ...blocking] : warnings,
              jsonDrafts,
              setJsonDraft: (draftId, next) =>
                setJsonDrafts((current) => ({ ...current, [draftId]: next })),
            }}
          >
            {name && (
              <FormGroup>
                <FormLabel htmlFor={nameId}>
                  Name
                  <RequiredMark />
                </FormLabel>
                <Input
                  id={nameId}
                  aria-required="true"
                  $size={ThemeSize.Small}
                  value={nameText}
                  autoFocus
                  onChange={(e) => setNameText(e.target.value)}
                />
                {id && <Hint>Used in the playbook as {id}</Hint>}
                {submitted && nameError && (
                  <FieldMessage $blocking>{nameError}</FieldMessage>
                )}
              </FormGroup>
            )}
            {visibleFields.map((entryField) => {
              const rawValue = draft[entryField.key];
              const b64Key = B64_FALLBACKS[entryField.key];
              const encoded = b64Key ? draft[b64Key] : undefined;
              // SOARCA sends "command": "" next to command_b64.
              const displayValue =
                (rawValue === undefined || rawValue === "") &&
                typeof encoded === "string"
                  ? (decodeBase64(encoded) ?? rawValue)
                  : rawValue;
              return (
                <FieldInput
                  key={entryField.key}
                  field={entryField}
                  value={displayValue}
                  path={`${path}.${entryField.key}`}
                  entryType={entryType}
                  required={isRequired(entryField, draft.type, draft)}
                  onChange={(next) =>
                    setDraft((current) => {
                      const updated = setField(current, entryField.key, next);
                      // CACAO allows only one of command and command_b64, so
                      // the typed text replaces the encoded one.
                      if (b64Key) delete updated[b64Key];
                      return updated;
                    })
                  }
                />
              );
            })}
            {(!readOnly || Object.keys(otherFields).length > 0) && (
              <JsonFieldsEditor
                label="Other fields"
                hint={
                  readOnly
                    ? undefined
                    : "Fields not covered by the form are preserved here."
                }
                path={otherFieldsPath}
                value={otherFields}
                reserved={ownedKeys}
                onChange={(extra) =>
                  setDraft((current) =>
                    setExtraFields(current, ownedKeys, extra),
                  )
                }
              />
            )}
          </PanelFormContext>
        </Modal.Body>
        <Modal.Footer>
          <Button
            type="button"
            $variant={ThemeVariant.Primary}
            $ghost
            onClick={onClose}
          >
            {readOnly ? "Close" : "Cancel"}
          </Button>
          {!readOnly && (
            <Button type="submit" $variant={ThemeVariant.Primary}>
              {actionLabel}
            </Button>
          )}
        </Modal.Footer>
      </Modal.Form>
    </Modal>
  );
};
