import { useQuery } from "@tanstack/react-query";
import { IconDatabasePlus, IconInfoCircle } from "@tabler/icons-react";
import { useId, useState } from "react";

import { sameMappingSources } from "@/api/mappingSources";
import { storeQueries } from "@/api/storeQueries";
import {
  FormGroup,
  Icon,
  IconButton,
  Popover,
  Spinner,
  ThemeSize,
} from "@/components";
import type { MappingSource, Playbook, Variable } from "@/types";
import {
  ReferenceStatusText,
  STATUS_HINTS,
  STATUS_LABELS,
} from "@/pages/main-page/store-pages/ReferenceStatusBadge";

import { isLegalPlaybookVariableName } from "../model/resourceNames";
import type { Field } from "../model/specs";
import { EntryModal } from "./EntryModal";
import { variableId, type Entry } from "./entryModel";
import { EntryTable, RowActions, type EntryColumn } from "./EntryTable";
import { ListHeading } from "./ListHeading";
import { FieldMessage, HelpSection, Hint } from "./Panel.styles";
import { ResourceSourceModal } from "./ResourceSourceModal";
import { useWorkspace } from "./workspaceContext";

type Row = { name: string; declaration: Variable; source?: MappingSource };

type Props = {
  playbook: Playbook;
  /** Fields of a playbook variable, for its modal. */
  fields: Field[];
};

const withVariable = (
  playbook: Playbook,
  name: string,
  variable?: Variable,
) => {
  const variables = { ...playbook.playbook_variables };
  if (variable) variables[name] = variable;
  else delete variables[name];
  return { ...playbook, playbook_variables: variables };
};

const withSource = (
  bindings: Record<string, MappingSource>,
  name: string,
  source?: MappingSource,
) => {
  const next = { ...bindings };
  if (source) next[name] = source;
  else delete next[name];
  return next;
};

/**
 * Playbook variables whose value comes from outside the playbook: from a
 * stored variable or secret, or asked when the playbook runs.
 */
export const ExternalVariables: React.FC<Props> = ({ playbook, fields }) => {
  const { bindings, editing, isNew, mapping, change } = useWorkspace();
  const id = useId();
  const labelId = `${id}-label`;
  const infoId = `external-info-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  // The row whose source changes, or "" for a new variable from a source.
  const [sourceFor, setSourceFor] = useState<string>();
  // The open row, or "" for a new variable.
  const [openName, setOpenName] = useState<string>();
  const resolve = useQuery({
    ...storeQueries.resolve(playbook.id),
    enabled: mapping.canRead && !isNew,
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

  return (
    <FormGroup>
      <ListHeading
        id={labelId}
        itemLabel="external variable"
        extra={
          <Popover
            id={infoId}
            $label="About external variables"
            $compact
            $trigger={<Icon $icon={IconInfoCircle} $size={ThemeSize.Small} />}
          >
            <HelpSection>
              <Hint>
                SOARCA reads the value from the stored variable or secret in
                Source. Without a source, the value is asked when the playbook
                runs.
              </Hint>
            </HelpSection>
          </Popover>
        }
        actions={
          editing &&
          mapping.canEdit && (
            <IconButton
              $icon={IconDatabasePlus}
              $label="Add stored variable or secret"
              onClick={() => setSourceFor("")}
            />
          )
        }
        onNew={editing ? () => setOpenName("") : undefined}
      >
        External variables
      </ListHeading>
      {mapping.loading && (
        <Spinner role="status" aria-label="Loading sources" />
      )}
      {mapping.error && <FieldMessage $blocking>{mapping.error}</FieldMessage>}
      {!mapping.canRead && (
        <Hint>
          Sources are hidden because you do not have permission to read them.
        </Hint>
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
            onOpen={() => setOpenName(row.name)}
            editable={editing}
            // Without permission the source could stay behind in the mapping.
            onRemove={
              editing && (mapping.canEdit || (mapping.canRead && !row.source))
                ? () =>
                    change({
                      playbook: (current) => withVariable(current, row.name),
                      bindings: (current) => withSource(current, row.name),
                    })
                : undefined
            }
            confirm={{
              title: "Remove external variable",
              description: `Remove ${row.name} and its source?`,
            }}
          >
            {editing && mapping.canEdit && (
              <IconButton
                $icon={IconDatabasePlus}
                $label={`Choose source for ${row.name}`}
                onClick={() => setSourceFor(row.name)}
              />
            )}
          </RowActions>
        )}
      />
      {(sourceFor === "" || sourceRow) && (
        <ResourceSourceModal
          declaration={
            sourceRow && {
              name: sourceRow.name,
              type: sourceRow.declaration.type,
              source: sourceRow.source,
            }
          }
          existingNames={[...Object.keys(declared), ...Object.keys(bindings)]}
          onSave={(name, type, source) =>
            change({
              playbook: declared[name]
                ? undefined
                : (current) =>
                    withVariable(current, name, { type, external: true }),
              bindings: (current) => withSource(current, name, source),
            })
          }
          onClose={() => setSourceFor(undefined)}
        />
      )}
      {openName === "" && (
        <EntryModal
          title="New external variable"
          fields={fields.filter((field) => field.key !== "external")}
          entry={{ type: "string" }}
          path="playbook_variables.new"
          name={{
            toId: variableId,
            validate: (name) =>
              !isLegalPlaybookVariableName(name)
                ? "Use letters, numbers and underscores in the variable name."
                : name in declared || name in bindings
                  ? `${name} already exists. Choose another name.`
                  : undefined,
          }}
          saveLabel="Add"
          onSave={(entry, name) => {
            change({
              playbook: (current) =>
                withVariable(current, name!, {
                  ...(entry as Variable),
                  external: true,
                }),
            });
            setOpenName(undefined);
          }}
          onClose={() => setOpenName(undefined)}
        />
      )}
      {openRow && (
        <EntryModal
          title={editing ? `Edit ${openRow.name}` : openRow.name}
          fields={fields}
          entry={openRow.declaration as Entry}
          path={`playbook_variables.${openRow.name}`}
          onSave={
            editing
              ? (entry) => {
                  change({
                    playbook: (current) =>
                      withVariable(current, openRow.name, entry as Variable),
                  });
                  setOpenName(undefined);
                }
              : undefined
          }
          onClose={() => setOpenName(undefined)}
        />
      )}
    </FormGroup>
  );
};
