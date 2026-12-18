import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import toast from "react-hot-toast";
import styled from "styled-components";

import { mappingSources, sameMappingSources } from "@/api/mappingSources";
import { storeQueries } from "@/api/storeQueries";
import { useAuth } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import {
  AUTHENTICATION_TYPES,
  CREDENTIAL_FIELDS,
  TARGET_TYPES,
  authenticationFields,
  sameJson,
} from "@/cacaoResources";
import {
  Button,
  FormGroup,
  FormLabel,
  Input,
  Modal,
  Notice,
  QueryError,
  RequiredMark,
  SearchSelect,
  Spinner,
  ThemeSize,
  ThemeVariant,
} from "@/components";
import type {
  CacaoFieldMapping,
  CacaoResource,
  CacaoResourceKind,
  MappingSource,
} from "@/types";

import {
  AuthenticationFields,
  DisplayField,
  TargetFields,
  storedTarget,
  targetIsValid,
  type DraftFields,
  type DraftObject,
  type FieldsProps,
} from "./CacaoResourceFields";
import { ResourceSourceFeedback } from "@/components/resources/ResourceSourceSelect";
import { saveCacaoResource, type CacaoSnapshot } from "./saveCacaoResource";

const ModalForm = styled.form`
  overflow: hidden;
  display: flex;
  flex: 1;
  flex-direction: column;

  min-height: 0;
`;

type Props = {
  kind: CacaoResourceKind;
  resource?: CacaoResource;
  readOnly?: boolean;
  onClose: () => void;
};

const newObject = (kind: CacaoResourceKind): DraftObject => {
  const type = kind === "target" ? "http-api" : "http-basic";
  return {
    id: `${type}--${crypto.randomUUID()}`,
    type,
    name: "",
    ...(kind === "authentication-info" ? { user_id: "", password: "" } : {}),
  };
};

const ResourceEditor = ({
  kind,
  resource,
  readOnly,
  mapping,
  authentications,
  onClose,
}: Props & {
  mapping: CacaoFieldMapping | null;
  authentications?: readonly CacaoResource<"authentication-info">[];
}) => {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const prefix = useId();
  const isTarget = kind === "target";
  const canWrite =
    !readOnly &&
    can(
      isTarget ? Permissions.TargetWrite : Permissions.AuthenticationInfoWrite,
    );
  const canMap = !readOnly && can(Permissions.MappingWrite);
  const editable = canWrite || canMap;
  const [base, setBase] = useState<CacaoSnapshot>({
    resource: resource ?? null,
    mapping,
  });
  const [object, setObject] = useState<DraftObject>(
    () => resource?.object ?? newObject(kind),
  );
  const [fields, setFields] = useState<DraftFields>(() =>
    mappingSources(mapping?.fields),
  );
  const sources = Object.fromEntries(
    Object.entries(fields).filter(
      (entry): entry is [string, MappingSource] => !!entry[1],
    ),
  );
  const stored = isTarget ? storedTarget(object, fields) : object;
  const syncSnapshot = (snapshot: CacaoSnapshot) => {
    setBase(snapshot);
    const saved = snapshot.resource;
    if (!saved) return;
    queryClient.setQueryData<CacaoResource[]>(
      storeQueries.cacaoResources(kind).queryKey,
      (list) =>
        list?.map((item) =>
          item.object.id === saved.object.id ? saved : item,
        ),
    );
    queryClient.setQueryData(
      storeQueries.cacaoFieldMapping(kind, saved.object.id).queryKey,
      snapshot.mapping,
    );
  };
  const mutation = useMutation({
    mutationFn: () =>
      saveCacaoResource({
        kind,
        object: stored,
        fields: sources,
        base,
        onStep: syncSnapshot,
      }),
    onSuccess: () => {
      toast.success(`${isTarget ? "Target" : "Authentication"} saved`);
      onClose();
    },
    onSettled: () => {
      const id = base.resource?.object.id ?? stored.id;
      return Promise.all([
        queryClient.invalidateQueries({
          queryKey: storeQueries.cacaoResources(kind).queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: storeQueries.cacaoFieldMapping(kind, id).queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: storeQueries.resolveAll(),
        }),
      ]);
    },
  });
  const close = () => !mutation.isPending && onClose();
  const currentResource = base.resource ?? resource;
  const title = `${currentResource ? (editable ? "Edit" : "View") : "New"} ${
    isTarget ? "target" : "authentication"
  }`;
  const waiting = Object.values(fields).includes(null);
  const invalid =
    !object.type || waiting || (isTarget && !targetIsValid(object, fields));
  const unchanged =
    !!base.resource &&
    sameJson(base.resource.object, stored) &&
    sameMappingSources(base.mapping?.fields ?? {}, sources);
  const partialSave =
    base.resource !== (resource ?? null) || base.mapping !== mapping;

  const fieldProps: FieldsProps = {
    prefix,
    editable,
    canWrite,
    canMap,
    disabled: mutation.isPending,
    object,
    fields,
    setObject,
    setField: (key, source) =>
      setFields((current) => {
        const next = { ...current, [key]: source ?? null };
        if (source === undefined) delete next[key];
        return next;
      }),
    savedStatus: (key) => {
      const saved = base.mapping?.fields[key];
      const source = fields[key];
      return saved &&
        source &&
        sameMappingSources({ [key]: saved }, { [key]: source })
        ? saved.status
        : undefined;
    },
  };

  const changeType = (type?: string) => {
    if (!type) return;
    const normalized = isTarget ? type.trim().toLowerCase() : type;
    if (isTarget && !/^[a-z0-9-]+$/.test(normalized)) return;
    if (normalized === object.type) return;
    setObject((current) => {
      const next = {
        ...current,
        type: normalized,
        id: `${normalized}--${crypto.randomUUID()}`,
      };
      if (!isTarget) {
        for (const key of CREDENTIAL_FIELDS) delete next[key];
        for (const { key } of authenticationFields(normalized)) next[key] = "";
      }
      return next;
    });
    if (!isTarget) setFields({});
  };

  const textInput = (key: "name" | "description", label: string) => (
    <FormGroup>
      <FormLabel htmlFor={`${prefix}-${key}`}>
        {label}
        {key === "name" && isTarget && <RequiredMark />}
      </FormLabel>
      <Input
        id={`${prefix}-${key}`}
        $size={ThemeSize.Small}
        aria-required={(key === "name" && isTarget && canWrite) || undefined}
        value={object[key] ?? ""}
        disabled={!canWrite || mutation.isPending}
        onChange={(event) =>
          setObject((current) => {
            const val = event.target.value;
            if (
              key === "description" &&
              !val &&
              base.resource?.object.description === undefined
            ) {
              const { description: _, ...rest } = current;
              return rest;
            }
            return { ...current, [key]: val };
          })
        }
      />
    </FormGroup>
  );

  return (
    <Modal $isOpen $onClose={close} aria-label={title}>
      <Modal.Header>
        <Modal.Title>{title}</Modal.Title>
        <Modal.CloseButton onClick={close} disabled={mutation.isPending} />
      </Modal.Header>
      <ModalForm
        onSubmit={(event) => {
          event.preventDefault();
          if (editable && !mutation.isPending && !invalid && !unchanged)
            mutation.mutate();
        }}
      >
        <Modal.Body>
          {mutation.error && (
            <Notice
              variant={ThemeVariant.Error}
              message={
                partialSave
                  ? `Part of your changes were saved, but the next step failed: ${mutation.error.message}`
                  : mutation.error.message
              }
            />
          )}
          {editable && <ResourceSourceFeedback target={isTarget} />}
          {editable ? (
            <>
              {textInput("name", "Name")}
              <FormGroup>
                <FormLabel htmlFor={`${prefix}-type`}>
                  Type
                  <RequiredMark />
                </FormLabel>
                <SearchSelect
                  inputId={`${prefix}-type`}
                  $size={ThemeSize.Small}
                  $required={canWrite && !base.resource}
                  $options={(isTarget
                    ? TARGET_TYPES
                    : AUTHENTICATION_TYPES
                  ).map((value) => ({ value, label: value }))}
                  $creatable={isTarget}
                  $clearable={false}
                  $value={object.type}
                  $disabled={!canWrite || !!base.resource || mutation.isPending}
                  $onChange={changeType}
                />
              </FormGroup>
              {textInput("description", "Description")}
            </>
          ) : (
            <>
              <DisplayField label="Name">{object.name}</DisplayField>
              <DisplayField label="Type">{object.type}</DisplayField>
              <DisplayField label="Description">
                {object.description}
              </DisplayField>
            </>
          )}
          {currentResource && (
            <DisplayField label="ID">{currentResource.object.id}</DisplayField>
          )}
          {isTarget ? (
            <TargetFields {...fieldProps} authentications={authentications} />
          ) : (
            <AuthenticationFields {...fieldProps} />
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            type="button"
            $variant={ThemeVariant.Primary}
            $ghost
            disabled={mutation.isPending}
            onClick={close}
          >
            {editable ? "Cancel" : "Close"}
          </Button>
          {editable && (
            <Button
              type="submit"
              $variant={ThemeVariant.Primary}
              disabled={mutation.isPending || invalid || unchanged}
            >
              {currentResource ? "Save" : "Create"}
            </Button>
          )}
        </Modal.Footer>
      </ModalForm>
    </Modal>
  );
};

export const CacaoResourcePreview = ({
  mapping,
  ...props
}: Omit<Props, "readOnly"> & {
  resource: CacaoResource;
  mapping: CacaoFieldMapping | null;
  authentications: readonly CacaoResource<"authentication-info">[];
}) => <ResourceEditor {...props} mapping={mapping} readOnly />;

export const CacaoResourceModal = (props: Props) => {
  const { kind, resource, onClose } = props;
  const { can } = useAuth();
  const canReadMapping = can(Permissions.MappingRead);
  const query = useQuery({
    ...storeQueries.cacaoFieldMapping(kind, resource?.object.id ?? ""),
    enabled: !!resource && canReadMapping,
  });
  if (!resource || !canReadMapping || query.data !== undefined)
    return (
      <ResourceEditor
        {...props}
        mapping={canReadMapping ? (query.data ?? null) : null}
      />
    );
  return (
    <Modal $isOpen $onClose={onClose} aria-label="Load resource">
      <Modal.Header>
        <Modal.Title>Load resource</Modal.Title>
        <Modal.CloseButton onClick={onClose} />
      </Modal.Header>
      <Modal.Body>
        {query.isLoading ? (
          <Spinner />
        ) : (
          <QueryError
            query={query}
            fallback="Could not load the field mapping"
          />
        )}
      </Modal.Body>
    </Modal>
  );
};
