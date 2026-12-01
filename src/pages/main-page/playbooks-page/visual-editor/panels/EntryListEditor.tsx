import { useState } from "react";

import { validateVariableName } from "../model/resourceNames";
import type { Field } from "../model/specs";
import {
  generatedEntryId,
  getEntryTitle,
  getEntryType,
  getItemLabel,
  isVariableField,
  readEntries,
  variableId,
  writeEntries,
  type Entry,
} from "./entryModel";
import { EntryModal } from "./EntryModal";
import {
  EntryTable,
  ListHeading,
  RowActions,
  type EntryColumn,
} from "./EntryTable";
import { useReferenceOptions } from "./panelForm";
import { StoredResourceButton } from "./StoredResourcePicker";

type Row = { id: string; entry: Entry; title: string };

const showValue = (value: unknown) =>
  value === undefined || typeof value === "string"
    ? value
    : JSON.stringify(value);

const columnsFor = (field: Field): EntryColumn<Row>[] => {
  const titleField = field.entry?.find((entry) => entry.key === field.titleKey);
  const name: EntryColumn<Row> = {
    header: titleField?.label ?? "Name",
    look: titleField?.code ? "code" : undefined,
    render: (row) => row.title,
  };
  const type: EntryColumn<Row> = {
    header: "Type",
    width: "6rem",
    look: "muted",
    render: (row) => getEntryType(row.entry),
  };
  if (!isVariableField(field))
    return field.entry?.some((entry) => entry.key === "type")
      ? [name, type]
      : [name];
  return [
    name,
    {
      header: "Value",
      look: "code",
      render: (row) => showValue(row.entry.value),
    },
    { ...type, width: "4.5rem", separate: true },
  ];
};

type EntryListEditorProps = {
  field: Field;
  value: unknown;
  path: string;
  /** Id of the list's title. */
  labelId: string;
  /** Rows can still be opened, but not added, edited or removed. */
  readOnly: boolean;
  /** The list's title, with its required mark. */
  title: React.ReactNode;
  onChange: (value: unknown) => void;
};

/**
 * The entries of an object by id (`entries`) or an array (`items`), one row
 * each. An entry opens in a modal, to show it or to edit it.
 */
export const EntryListEditor: React.FC<EntryListEditorProps> = ({
  field,
  value,
  path,
  labelId,
  readOnly,
  title,
  onChange,
}) => {
  // The open entry's id, or "" for a new entry.
  const [openId, setOpenId] = useState<string>();
  const isList = field.kind === "items";
  const pairs = readEntries(value, isList);
  const fields = field.entry ?? [];
  const itemLabel = getItemLabel(field);
  const isVariable = isVariableField(field);
  const rows: Row[] = pairs.map(([id, entry], index) => ({
    id,
    entry,
    title: getEntryTitle(field, [id, entry], index),
  }));
  const shown = field.hiddenFlag
    ? rows.filter((row) => row.entry[field.hiddenFlag!] !== true)
    : rows;
  // Commands start with a type the step's agent can run.
  const typeSource = fields.find((entry) => entry.key === "type")?.source;
  const firstType = useReferenceOptions(typeSource)[0]?.value;
  const open = rows.find((row) => row.id === openId);

  const save = (entry: Entry, name?: string) => {
    const id = open
      ? open.id
      : isList
        ? String(pairs.length)
        : isVariable && name
          ? name
          : generatedEntryId(field, entry);
    const next = open
      ? pairs.map((pair) => (pair[0] === id ? [id, entry] : pair))
      : [...pairs, [id, entry]];
    onChange(writeEntries(next as typeof pairs, isList));
    setOpenId(undefined);
  };

  const remove = (id: string) =>
    onChange(
      writeEntries(
        pairs.filter(([other]) => other !== id),
        isList,
      ),
    );

  const newEntry = (): Entry => {
    const defaults = { ...field.newEntry?.defaults };
    return isList && firstType ? { ...defaults, type: firstType } : defaults;
  };

  return (
    <>
      <ListHeading
        id={labelId}
        itemLabel={itemLabel}
        onNew={readOnly ? undefined : () => setOpenId("")}
        actions={
          !readOnly &&
          field.stored && <StoredResourceButton kind={field.stored} />
        }
      >
        {title}
      </ListHeading>
      <EntryTable
        labelId={labelId}
        rows={shown}
        rowKey={(row) => row.id}
        columns={columnsFor(field)}
        // Room for the external variables' extra source button, so all
        // variable tables line up.
        actionSlots={isVariableField(field) ? (readOnly ? 1 : 3) : undefined}
        actions={(row) => (
          <RowActions
            label={`${itemLabel} ${row.title}`}
            issuesPath={`${path}.${row.id}`}
            onOpen={() => setOpenId(row.id)}
            onRemove={readOnly ? undefined : () => remove(row.id)}
            confirm={{
              title: `Remove ${itemLabel}`,
              description: `Remove ${row.title}?`,
            }}
          />
        )}
      />
      {(open || (openId === "" && !readOnly)) && (
        <EntryModal
          title={
            open
              ? readOnly
                ? open.title
                : `Edit ${open.title}`
              : `New ${itemLabel}`
          }
          fields={fields}
          entry={open ? open.entry : newEntry()}
          path={`${path}.${open ? open.id : "new"}`}
          stored={
            open && field.stored
              ? { kind: field.stored, id: open.id }
              : undefined
          }
          name={
            !open && isVariable
              ? {
                  toId: variableId,
                  validate: (id) =>
                    validateVariableName(
                      id,
                      pairs.map(([other]) => other),
                    ),
                }
              : undefined
          }
          saveLabel={open ? undefined : "Add"}
          onSave={open && readOnly ? undefined : save}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </>
  );
};
