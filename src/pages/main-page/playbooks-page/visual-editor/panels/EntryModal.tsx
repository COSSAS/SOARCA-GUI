import { useId, useState } from "react";

import {
  Button,
  FormGroup,
  FormLabel,
  Input,
  Modal,
  NotificationCard,
  RequiredMark,
  Text,
  ThemeSize,
  ThemeVariant,
} from "@/components";

import { getExtraFields, setExtraFields, setField } from "../model/fields";
import { isRequired } from "../model/rules";
import type { Field } from "../model/specs";
import {
  getEntryType,
  getMissingFields,
  getVisibleFields,
  type Entry,
} from "./entryModel";
import { FieldInput } from "./FieldInput";
import { JsonFieldsEditor } from "./JsonFieldsEditor";
import type { JsonDraft } from "./jsonDrafts";
import { FieldMessage, Hint } from "./Panel.styles";
import { PanelFormContext, usePanelForm } from "./panelForm";
import { StoredObjectInfo } from "./StoredObjectInfo";
import { useWorkspace, WorkspaceContext } from "./workspaceContext";
import type { CacaoResourceKind } from "@/types";

type EntryModalProps = {
  title: string;
  fields: Field[];
  entry: Entry;
  /** Path of the entry in the playbook or step, e.g. "agent_definitions.soarca--1". */
  path: string;
  /** Asks for the variable name, for a new variable only. */
  name?: {
    toId: (name: string) => string;
    validate: (id: string) => string | undefined;
  };
  /** Without it the modal only shows the entry. */
  onSave?: (entry: Entry, id?: string) => void;
  saveLabel?: string;
  stored?: { kind: CacaoResourceKind; id: string };
  onClose: () => void;
};

/** Shows one entry, or edits a copy of it that only reaches the draft on save. */
export const EntryModal: React.FC<EntryModalProps> = ({
  title,
  fields,
  entry,
  path,
  name,
  onSave,
  saveLabel = "Save",
  stored,
  onClose,
}) => {
  const form = usePanelForm();
  const workspace = useWorkspace();
  // JSON typed here belongs to this copy, so closing the modal drops it.
  const [jsonDrafts, setJsonDrafts] = useState<Record<string, JsonDraft>>({});
  const nameId = useId();
  const [draft, setDraft] = useState(entry);
  const [nameText, setNameText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const readOnly = !onSave;
  const visibleFields = getVisibleFields(fields, draft);
  const ownedKeys = visibleFields.map((field) => field.key);
  const otherFields = getExtraFields(draft, ownedKeys);
  const otherFieldsPath = `${path}/other`;
  const otherFieldsError =
    jsonDrafts[`${form.ownerId}/${otherFieldsPath}`]?.error;

  const id = name && nameText.trim() ? name.toId(nameText) : undefined;
  const nameError = name
    ? id
      ? name.validate(id)
      : "Name is required"
    : undefined;
  const missing = getMissingFields(fields, draft, path);

  const save = () => {
    setSubmitted(true);
    if (nameError || missing.length || otherFieldsError) return;
    onSave?.(draft, id);
  };

  return (
    <Modal $isOpen $onClose={onClose} aria-label={title}>
      <Modal.Header>
        <Modal.Title>{title}</Modal.Title>
        <Modal.CloseButton onClick={onClose} />
      </Modal.Header>
      <Modal.Body>
        {stored && <StoredObjectInfo kind={stored.kind} id={stored.id} />}
        {!readOnly && stored?.kind === "authentication-info" && (
          <NotificationCard $variant={ThemeVariant.Warning}>
            <Text>
              Values here are saved in the playbook. For stored authentication,
              change its mappings on the Resources page.
            </Text>
          </NotificationCard>
        )}
        {/* Only this form's own checks show, so a message never points at the saved value. */}
        <WorkspaceContext
          value={{
            ...workspace,
            jsonDrafts,
            setJsonDraft: (draftId, next) =>
              setJsonDrafts((current) => ({ ...current, [draftId]: next })),
          }}
        >
          <PanelFormContext
            value={{ ...form, readOnly, issues: submitted ? missing : [] }}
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
            {visibleFields.map((entryField) => (
              <FieldInput
                key={entryField.key}
                field={entryField}
                value={draft[entryField.key]}
                path={`${path}.${entryField.key}`}
                entryType={getEntryType(draft)}
                required={isRequired(entryField, draft.type, draft)}
                onChange={(next) =>
                  setDraft((current) => setField(current, entryField.key, next))
                }
              />
            ))}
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
                onChange={(extra) =>
                  setDraft((current) =>
                    setExtraFields(current, ownedKeys, extra),
                  )
                }
              />
            )}
          </PanelFormContext>
        </WorkspaceContext>
      </Modal.Body>
      <Modal.Footer>
        <Button $variant={ThemeVariant.Primary} $ghost onClick={onClose}>
          {readOnly ? "Close" : "Cancel"}
        </Button>
        {!readOnly && (
          <Button $variant={ThemeVariant.Primary} onClick={save}>
            {saveLabel}
          </Button>
        )}
      </Modal.Footer>
    </Modal>
  );
};
