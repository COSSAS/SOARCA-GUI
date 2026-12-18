import { useQuery } from "@tanstack/react-query";
import { IconDatabasePlus } from "@tabler/icons-react";
import { useId, useState } from "react";

import { sameMappingSources } from "@/api/mappingSources";
import { storeQueries } from "@/api/storeQueries";
import { STORED_RESOURCES_AVAILABLE } from "@/auth/permissions";
import {
  FormGroup,
  IconButton,
  Notice,
  ReferenceStatusText,
  Spinner,
  STATUS_HINTS,
  STATUS_LABELS,
  ThemeSize,
} from "@/components";
import type { MappingSource, Playbook, Variable } from "@/types";

import { validateVariableName } from "../model/resourceNames";
import type { ValueField } from "../model/specs";
import { EntryModal } from "./EntryModal";
import { variableId, type Entry } from "./entryModel";
import {
  EntryTable,
  ListHeading,
  RowActions,
  type EntryColumn,
} from "./EntryTable";
import { InfoPopover } from "./InfoPopover";
import { ResourceSourceModal } from "./ResourceSourceModal";
import { disabledStoredResourceButtonProps } from "./storedResourceButtonProps";
import { useWorkspace } from "../../workspace/workspaceContext";

type Row = { name: string; declaration: Variable; source?: MappingSource };

type Props = {
  playbook: Playbook;
  /** Fields of a playbook variable, for its modal. */
  fields: ValueField[];
};

const setEntry = <T,>(
  record: Record<string, T> | undefined,
  key: string,
  value?: T,
): Record<string, T> => {
  const next = { ...record };
  if (value !== undefined) next[key] = value;
  else delete next[key];
  return next;
};

/**
 * Playbook variables whose value comes from outside the playbook: from a
 * stored variable or secret, or asked when the playbook runs.
 */
export const ExternalVariables: React.FC<Props> = ({ playbook, fields }) => {
  const { bindings, editing, isNew, mapping, change } = useWorkspace();
  const labelId = useId();
  // The row whose source changes, or "" for a new variable from a source.
  const [sourceFor, setSourceFor] = useState<string>();
  // The open row, or "" for a new variable.
  const [openName, setOpenName] = useState<string>();
  const resolve = useQuery({
    ...storeQueries.resolve(playbook.id),
    enabled: !!playbook.id && mapping.canRead && !isNew,
  });
  const declared = playbook.playbook_variables ?? {};
  const rows: Row[] = Object.entries(declared)
    .filter(([, variable]) => variable.external === true)
    .map(([name, declaration]) => ({
      name,
      declaration,
      source: bindings[name],
    }));
  const sourceRow = rows.find((row) => row.name === sourceFor);
  const openRow = rows.find((row) => row.name === openName);

  const sourceCell = ({ name, source }: Row) => {
    if (!source) return undefined;
    const label =
      "secret" in source
        ? `Secret: ${source.secret}`
        : `Variable: ${source.variable}`;
    const text = "secret" in source ? source.secret : source.variable;
    const resolved = resolve.data?.variables.find((item) => item.ref === name);
    const checked =
      !isNew &&
      resolved &&
      sameMappingSources({ [name]: resolved.source }, { [name]: source });
    if (checked) {
      const hint = STATUS_HINTS[resolved.status];
      return (
        <ReferenceStatusText
          status={resolved.status}
          title={`${label}. ${hint}`}
          ariaLabel={`${label}, ${STATUS_LABELS[resolved.status]}. ${hint}`}
        >
          {text}
        </ReferenceStatusText>
      );
    }
    const hint =
      isNew || resolved || (editing && resolve.isSuccess)
        ? "This source will be checked after the playbook is saved."
        : resolve.isError
          ? "SOARCA could not check this source."
          : resolve.isLoading
            ? "SOARCA is checking this source."
            : "SOARCA did not return a status for this source.";
    return (
      <span title={`${label}. ${hint}`} aria-label={`${label}. ${hint}`}>
        {text}
      </span>
    );
  };

  const columns: EntryColumn<Row>[] = [
    { header: "Name", render: (row) => row.name },
    ...(mapping.canRead ? [{ header: "Source", render: sourceCell }] : []),
    {
      header: "Type",
      width: "4.5rem",
      look: "muted",
      separate: mapping.canRead,
      render: (row) => row.declaration.type,
    },
  ];

  // Until the mapping is known a row may have a source that would stay behind.
  const canRemove = (row: Row) =>
    mapping.canEdit || isNew || (mapping.known && !row.source);

  return (
    <FormGroup>
      <ListHeading
        id={labelId}
        itemLabel="external variable"
        extra={
          <>
            <InfoPopover
              label="About external variables"
              text={
                STORED_RESOURCES_AVAILABLE
                  ? "SOARCA reads the value from the stored variable or secret in Source. Without a source, the value is asked when the playbook runs."
                  : "The value is asked when the playbook runs. Stored resource sources are not available yet."
              }
            />
            {mapping.loading && (
              <Spinner
                $inline
                $size={ThemeSize.Small}
                role="status"
                aria-label="Loading sources"
              />
            )}
          </>
        }
        actions={
          editing &&
          (!STORED_RESOURCES_AVAILABLE || mapping.canEdit) && (
            <IconButton
              $icon={IconDatabasePlus}
              $label="Add stored variable or secret"
              {...(STORED_RESOURCES_AVAILABLE
                ? {}
                : disabledStoredResourceButtonProps)}
              onClick={() => setSourceFor("")}
            />
          )
        }
        onNew={editing ? () => setOpenName("") : undefined}
      >
        External variables
      </ListHeading>
      {mapping.error && (
        <Notice message={mapping.error} onRetry={mapping.retry} />
      )}
      <EntryTable
        labelId={labelId}
        rows={rows}
        rowKey={(row) => row.name}
        columns={columns}
        actionSlots={editing ? 3 : 1}
        actions={(row) => (
          <RowActions
            label={`external variable ${row.name}`}
            issuesPath={`playbook_variables.${row.name}`}
            onOpen={() => setOpenName(row.name)}
            editable={editing}
            // Without permission the source could stay behind in the mapping.
            onRemove={
              editing && canRemove(row)
                ? () =>
                    change({
                      playbook: (current) => ({
                        ...current,
                        playbook_variables: setEntry(
                          current.playbook_variables,
                          row.name,
                        ),
                      }),
                      bindings: (current) => setEntry(current, row.name),
                    })
                : undefined
            }
            confirm={{
              title: "Remove external variable",
              description: `Remove ${row.name}${row.source ? " and its source" : ""}?`,
            }}
          >
            {editing && (!STORED_RESOURCES_AVAILABLE || mapping.canEdit) && (
              <IconButton
                $icon={IconDatabasePlus}
                $label={`Choose source for ${row.name}`}
                {...(STORED_RESOURCES_AVAILABLE
                  ? {}
                  : disabledStoredResourceButtonProps)}
                onClick={() => setSourceFor(row.name)}
              />
            )}
          </RowActions>
        )}
      />
      {STORED_RESOURCES_AVAILABLE && (sourceFor === "" || sourceRow) && (
        <ResourceSourceModal
          declaration={
            sourceRow && {
              name: sourceRow.name,
              type: sourceRow.declaration.type,
              source: sourceRow.source,
            }
          }
          existingNames={[...Object.keys(declared), ...Object.keys(bindings)]}
          onApply={(name, type, source) =>
            change({
              playbook: declared[name]
                ? undefined
                : (current) => ({
                    ...current,
                    playbook_variables: setEntry<Variable>(
                      current.playbook_variables,
                      name,
                      { type, external: true },
                    ),
                  }),
              bindings: (current) => setEntry(current, name, source),
            })
          }
          onClose={() => setSourceFor(undefined)}
        />
      )}
      {(openName === "" || openRow) && (
        <EntryModal
          title={
            openRow
              ? editing
                ? `Edit ${openRow.name}`
                : openRow.name
              : "New external variable"
          }
          fields={
            openRow && canRemove(openRow)
              ? fields
              : fields.filter((field) => field.key !== "external")
          }
          entry={openRow ? (openRow.declaration as Entry) : { type: "string" }}
          path={`playbook_variables.${openRow ? openRow.name : "new"}`}
          name={
            openRow
              ? undefined
              : {
                  toId: variableId,
                  validate: (name) =>
                    validateVariableName(name, [
                      ...Object.keys(declared),
                      ...Object.keys(bindings),
                    ]),
                }
          }
          actionLabel={openRow ? "Apply" : "Add"}
          onApply={
            openRow && !editing
              ? undefined
              : (entry, name) => {
                  const variable = openRow
                    ? (entry as Variable)
                    : { ...(entry as Variable), external: true };
                  change({
                    playbook: (current) => ({
                      ...current,
                      playbook_variables: setEntry(
                        current.playbook_variables,
                        openRow ? openRow.name : name!,
                        variable,
                      ),
                    }),
                    bindings:
                      openRow && mapping.canEdit && variable.external !== true
                        ? (current) => setEntry(current, openRow.name)
                        : undefined,
                  });
                  setOpenName(undefined);
                }
          }
          onClose={() => setOpenName(undefined)}
        />
      )}
    </FormGroup>
  );
};
