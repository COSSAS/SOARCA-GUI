import { IconPlus } from "@tabler/icons-react";
import { useId, useState } from "react";

import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import {
  Button,
  FormGroup,
  FormLabel,
  IconButton,
  Input,
  Modal,
  RequiredMark,
  SearchSelect,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import type { MappingSource } from "@/types";
import { MappingVersionSelect } from "@/pages/main-page/store-pages/MappingVersionSelect";
import {
  sourceFromValue,
  sourceName,
  sourceValue,
  ResourceSourceFeedback,
  useResourceSources,
} from "@/pages/main-page/store-pages/ResourceSourceSelect";
import { VariableFormModal } from "@/pages/main-page/store-pages/VariableFormModal";

import {
  generatedPlaybookVariableName,
  isLegalPlaybookVariableName,
} from "../model/resourceNames";
import { AddEntryForm, AddEntryName, FieldMessage, Hint } from "./Panel.styles";

type Props = {
  /**
   * The external declaration whose source changes. Without it the modal adds
   * a new declaration, named after the chosen resource.
   */
  declaration?: { name: string; type: string; source?: MappingSource };
  /** Names already used by playbook variables and mappings. */
  existingNames: string[];
  /** Without a source the declaration's value is asked at run time. */
  onSave: (name: string, type: string, source?: MappingSource) => void;
  onClose: () => void;
};

/** Picks the stored variable or secret, and its version, that SOARCA reads for an external variable. */
export const ResourceSourceModal: React.FC<Props> = ({
  declaration,
  existingNames,
  onSave,
  onClose,
}) => {
  const { can } = useAuth();
  const sourceId = useId();
  const nameId = useId();
  const type = declaration?.type;
  const { canRead, variables, secrets, options } = useResourceSources(type);
  const [source, setSource] = useState(declaration?.source);
  const [name, setName] = useState(declaration?.name ?? "");
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const title = declaration
    ? `Source for ${declaration.name}`
    : "New external variable";

  const select = (value?: string) => {
    const next = value ? sourceFromValue(value) : undefined;
    setSource(next);
    setError("");
    if (!declaration)
      setName(
        next
          ? generatedPlaybookVariableName(sourceName(next), existingNames)
          : "",
      );
  };

  const save = () => {
    if (!source && declaration) {
      onSave(declaration.name, declaration.type);
      return onClose();
    }
    if (!source) return setError("Select a variable or secret");
    const trimmed = name.trim();
    if (!declaration) {
      if (!isLegalPlaybookVariableName(trimmed))
        return setError("Use a name in the form __variable_name__");
      if (existingNames.includes(trimmed))
        return setError(`${trimmed} already exists. Choose another name.`);
    }
    const storedType =
      "secret" in source
        ? "string"
        : variables.data?.find((item) => item.name === source.variable)?.type;
    if (!type && !storedType)
      return setError("The selected variable is no longer available.");
    onSave(trimmed, type ?? storedType!, source);
    onClose();
  };

  return (
    <>
      <Modal $isOpen $onClose={onClose} aria-label={title}>
        <Modal.Header>
          <Modal.Title>{title}</Modal.Title>
          <Modal.CloseButton onClick={onClose} />
        </Modal.Header>
        <Modal.Body>
          <FormGroup>
            <FormLabel htmlFor={sourceId}>
              Variable or secret{!declaration && <RequiredMark />}
            </FormLabel>
            <AddEntryForm as="div">
              <AddEntryName>
                <SearchSelect
                  inputId={sourceId}
                  $size={ThemeSize.Small}
                  $required={!declaration}
                  $options={options}
                  $loading={variables.isLoading || secrets.isLoading}
                  $disabled={!canRead}
                  $value={sourceValue(source)}
                  $onChange={select}
                  $placeholder="Select a variable or secret"
                  $emptyMessage={
                    canRead
                      ? "No stored resources found"
                      : "You do not have permission to read stored resources"
                  }
                />
              </AddEntryName>
              {!declaration && can(Permissions.VariableWrite) && (
                <IconButton
                  $icon={IconPlus}
                  $label="Create stored variable"
                  onClick={() => setCreateOpen(true)}
                />
              )}
            </AddEntryForm>
            <ResourceSourceFeedback />
            {declaration && (
              <Hint>
                Without a source, the value is asked when the playbook runs.
              </Hint>
            )}
            {type && source && "secret" in source && type !== "string" && (
              <Hint>
                A secret is text and may not work with a {type} declaration.
              </Hint>
            )}
          </FormGroup>
          {source && !declaration && (
            <FormGroup>
              <FormLabel htmlFor={nameId}>
                Playbook variable name
                <RequiredMark />
              </FormLabel>
              <Input
                id={nameId}
                $size={ThemeSize.Small}
                aria-required="true"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setError("");
                }}
              />
            </FormGroup>
          )}
          {source && (
            <FormGroup>
              <FormLabel as="span">Version</FormLabel>
              <MappingVersionSelect source={source} onChange={setSource} />
            </FormGroup>
          )}
          {error && <FieldMessage $blocking>{error}</FieldMessage>}
        </Modal.Body>
        <Modal.Footer>
          <Button $variant={ThemeVariant.Primary} $ghost onClick={onClose}>
            Cancel
          </Button>
          <Button $variant={ThemeVariant.Primary} onClick={save}>
            {declaration ? "Save" : "Add"}
          </Button>
        </Modal.Footer>
      </Modal>
      {createOpen && (
        <VariableFormModal
          creationNotice="This variable stays on the Resources page even if you cancel editing the playbook."
          onClose={() => setCreateOpen(false)}
          onCreated={(created) => {
            onSave(
              generatedPlaybookVariableName(created.name, existingNames),
              created.type,
              { variable: created.name },
            );
            onClose();
          }}
        />
      )}
    </>
  );
};
