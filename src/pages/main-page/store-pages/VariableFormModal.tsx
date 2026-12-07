import { useMutation, useQueryClient } from "@tanstack/react-query";
import React, { useRef, useState } from "react";
import toast from "react-hot-toast";
import styled from "styled-components";

import {
  createVariable,
  updateVariableDescription,
  updateVariableValue,
} from "@/api/store";
import { storeQueries } from "@/api/storeQueries";
import { formatErrorForToast } from "@/api/utils";
import { VARIABLE_TYPES } from "@/cacaoResources";
import {
  Button,
  FormGroup,
  FormLabel,
  Input,
  Modal,
  RequiredMark,
  SearchSelect,
  ThemeVariant,
  validateVariableValue,
  VariableInput,
} from "@/components";
import type { StoredVariable } from "@/types";

import { NAME_PATTERN } from "./utils";

const ModalForm = styled.form`
  overflow: hidden;
  display: flex;
  flex: 1;
  flex-direction: column;

  min-height: 0;
`;

const FieldError = styled.span`
  font: ${({ theme }) => theme.typography.small.font};
  color: ${({ theme }) => theme.colors.error.text};
`;

interface VariableFormModalProps {
  /** The variable to edit. Leave out to create one. */
  variable?: StoredVariable;
  onClose: () => void;
}

export const VariableFormModal: React.FC<VariableFormModalProps> = ({
  variable,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const [name, setName] = useState(variable?.name ?? "");
  const [type, setType] = useState(variable?.type ?? "string");
  const [value, setValue] = useState(variable?.value ?? "");
  const [description, setDescription] = useState(variable?.description ?? "");

  const nameError =
    !variable && name && !NAME_PATTERN.test(name)
      ? "Use lowercase letters, digits, '_', '.' or '-', starting with a letter or digit."
      : undefined;
  const valueRequired = type === "bool";
  const valueError = validateVariableValue(type, value, valueRequired);

  const descriptionSaved = useRef(false);
  const mutation = useMutation({
    mutationFn: async () => {
      if (!variable) {
        return createVariable({ name, type, value, description });
      }
      descriptionSaved.current = false;
      // A new description keeps the version, so it is saved first. If updating the
      // value then fails, updating the cached description ensures a retry skips it.
      if (description !== variable.description) {
        const updated = await updateVariableDescription(
          variable.name,
          description,
        );
        descriptionSaved.current = true;
        queryClient.setQueryData<StoredVariable[]>(
          storeQueries.variables().queryKey,
          (list) => list?.map((v) => (v.name === updated.name ? updated : v)),
        );
      }
      if (value !== variable.value) {
        await updateVariableValue(variable.name, variable.version, value);
      }
    },
    onSuccess: () => {
      toast.success(variable ? "Variable saved" : "Variable created");
      onClose();
    },
    onError: (err: Error) => {
      const message = formatErrorForToast(err, "Could not save the variable");
      toast.error(
        descriptionSaved.current
          ? `The description was saved, but the value was not. ${message}`
          : message,
      );
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: storeQueries.variables().queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: storeQueries.resolveAll(),
        }),
        variable &&
          queryClient.invalidateQueries({
            queryKey: storeQueries.variableVersions(variable.name).queryKey,
          }),
      ]),
  });

  const unchanged =
    !!variable &&
    value === variable.value &&
    description === variable.description;
  const canSubmit =
    !mutation.isPending && !unchanged && !!name && !nameError && !valueError;
  const close = () => !mutation.isPending && onClose();

  return (
    <Modal
      $isOpen
      $onClose={close}
      aria-label={variable ? "Edit variable" : "New variable"}
    >
      <Modal.Header>
        <Modal.Title>
          {variable ? `Edit ${variable.name}` : "New variable"}
        </Modal.Title>
        <Modal.CloseButton onClick={close} disabled={mutation.isPending} />
      </Modal.Header>
      <ModalForm
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) mutation.mutate();
        }}
      >
        <Modal.Body>
          <FormGroup>
            <FormLabel htmlFor="variable-name">
              Name
              {!variable && <RequiredMark />}
            </FormLabel>
            <Input
              id="variable-name"
              value={name}
              disabled={!!variable || mutation.isPending}
              required={!variable}
              placeholder="fw-api-user"
              $hasError={!!nameError}
              onChange={(e) => setName(e.target.value)}
            />
            {nameError && <FieldError>{nameError}</FieldError>}
          </FormGroup>
          <FormGroup>
            <FormLabel htmlFor="variable-type">Type</FormLabel>
            <SearchSelect
              inputId="variable-type"
              $clearable={false}
              $value={type}
              $onChange={(next) => {
                if (next) {
                  setType(next);
                  setValue("");
                }
              }}
              $disabled={!!variable || mutation.isPending}
              title={variable ? "The type cannot change" : undefined}
              $options={VARIABLE_TYPES.map((t) => ({ value: t, label: t }))}
            />
          </FormGroup>
          <FormGroup>
            <FormLabel htmlFor="variable-value">
              Value
              {valueRequired && <RequiredMark />}
            </FormLabel>
            <VariableInput
              id="variable-value"
              variableKey="value"
              type={type}
              value={value}
              disabled={mutation.isPending}
              $required={valueRequired}
              onChange={(_, next) => setValue(next)}
            />
            {value !== "" && valueError && (
              <FieldError>{valueError}</FieldError>
            )}
          </FormGroup>
          <FormGroup>
            <FormLabel htmlFor="variable-description">Description</FormLabel>
            <Input
              id="variable-description"
              value={description}
              disabled={mutation.isPending}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormGroup>
        </Modal.Body>
        <Modal.Footer>
          <Button
            type="button"
            $variant={ThemeVariant.Primary}
            $ghost
            onClick={close}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            $variant={ThemeVariant.Primary}
            disabled={!canSubmit}
          >
            {variable ? "Save" : "Create"}
          </Button>
        </Modal.Footer>
      </ModalForm>
    </Modal>
  );
};
