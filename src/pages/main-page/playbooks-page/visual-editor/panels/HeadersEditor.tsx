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
} from "@/components";

import { toStringLists } from "./fieldValues";
import { EntryTable, ListHeading, RowActions } from "./EntryTable";
import { FieldMessage } from "./Panel.styles";

type HeaderRow = { name: string; index: number; value: string };

const HeaderModal = ({
  row,
  onApply,
  onClose,
}: {
  row?: HeaderRow;
  onApply: (name: string, value: string) => void;
  onClose: () => void;
}) => {
  const nameId = useId();
  const valueId = useId();
  const [name, setName] = useState(row?.name ?? "");
  const [value, setValue] = useState(row?.value ?? "");
  const [submitted, setSubmitted] = useState(false);
  const title = row ? "Edit header" : "New header";
  const apply = () => {
    setSubmitted(true);
    if (!name.trim()) return;
    onApply(name.trim(), value);
  };
  const enter: React.KeyboardEventHandler<HTMLInputElement> = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      apply();
    }
  };

  return (
    <Modal $isOpen $onClose={onClose} aria-label={title}>
      <Modal.Header>
        <Modal.Title>{title}</Modal.Title>
        <Modal.CloseButton onClick={onClose} />
      </Modal.Header>
      <Modal.Body>
        <FormGroup>
          <FormLabel htmlFor={nameId}>
            Name
            <RequiredMark />
          </FormLabel>
          <Input
            id={nameId}
            $size={ThemeSize.Small}
            aria-required="true"
            aria-invalid={submitted && !name.trim() ? true : undefined}
            value={name}
            autoFocus
            onChange={(event) => setName(event.target.value)}
            onKeyDown={enter}
          />
          {submitted && !name.trim() && (
            <FieldMessage $blocking>Name is required</FieldMessage>
          )}
        </FormGroup>
        <FormGroup>
          <FormLabel htmlFor={valueId}>Value</FormLabel>
          <Input
            id={valueId}
            $size={ThemeSize.Small}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={enter}
          />
        </FormGroup>
      </Modal.Body>
      <Modal.Footer>
        <Button
          type="button"
          $variant={ThemeVariant.Primary}
          $ghost
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button type="button" $variant={ThemeVariant.Primary} onClick={apply}>
          {row ? "Apply" : "Add"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export const HeadersEditor = ({
  labelId,
  title,
  value,
  readOnly,
  onChange,
}: {
  labelId: string;
  title: string;
  value: unknown;
  readOnly: boolean;
  onChange: (value: unknown) => void;
}) => {
  const [open, setOpen] = useState<HeaderRow | "new">();
  const headers = toStringLists(value);
  const rows = Object.entries(headers).flatMap(([name, values]) =>
    values.length
      ? values.map((headerValue, index) => ({
          name,
          index,
          value: headerValue,
        }))
      : [{ name, index: -1, value: "" }],
  );

  const write = (row: HeaderRow | undefined, name?: string, value?: string) => {
    const next = new Map(
      Object.entries(headers).map(([key, values]) => [key, [...values]]),
    );
    if (row && name === row.name) {
      const values = next.get(row.name) ?? [];
      if (row.index < 0) values.push(value ?? "");
      else values[row.index] = value ?? "";
      next.set(row.name, values);
    } else {
      if (row) {
        const values = next.get(row.name) ?? [];
        if (row.index >= 0) values.splice(row.index, 1);
        if (values.length) next.set(row.name, values);
        else next.delete(row.name);
      }
      if (name !== undefined) {
        const lower = name.toLowerCase();
        const existingKey =
          [...next.keys()].find((k) => k.toLowerCase() === lower) ?? name;
        const values = next.get(existingKey) ?? [];
        values.push(value ?? "");
        next.set(existingKey, values);
      }
    }
    onChange(next.size ? Object.fromEntries(next) : undefined);
  };

  return (
    <>
      <ListHeading
        id={labelId}
        itemLabel="header"
        onNew={readOnly ? undefined : () => setOpen("new")}
      >
        {title}
      </ListHeading>
      <EntryTable
        labelId={labelId}
        rows={rows}
        rowKey={(row) => `${row.name}-${row.index}`}
        columns={[
          { header: "Name", render: (row) => row.name },
          {
            header: "Value",
            look: "code",
            render: (row) =>
              row.index < 0 ? undefined : row.value || "(empty)",
          },
        ]}
        actions={(row) =>
          !readOnly && (
            <RowActions
              label={`header ${row.name}: ${row.value}`}
              onOpen={() => setOpen(row)}
              onRemove={() => write(row)}
            />
          )
        }
      />
      {open && (
        <HeaderModal
          row={open === "new" ? undefined : open}
          onApply={(name, headerValue) => {
            write(open === "new" ? undefined : open, name, headerValue);
            setOpen(undefined);
          }}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
};
