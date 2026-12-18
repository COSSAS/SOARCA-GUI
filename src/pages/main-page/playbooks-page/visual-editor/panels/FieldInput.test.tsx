// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { theme } from "@/theme";
import { createEmptyPlaybook } from "../model/edits";
import type { Field } from "../model/specs";
import { cacao20 } from "../model/specs/cacao-2.0";
import { generatedEntryId } from "./entryModel";
import { PanelField } from "./panelSections";
import { PanelFormContext } from "./panelForm";
import { WorkspaceContext } from "../../workspace/workspaceContext";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

const setJsonDraft = vi.fn();

afterEach(() => {
  cleanup();
  setJsonDraft.mockClear();
});

const fields: Field[] = [
  { key: "name", label: "Name", kind: "text", required: true },
  { key: "description", label: "Description", kind: "textarea" },
  { key: "labels", label: "Labels", kind: "list", vocabulary: [] },
  { key: "dry_run", label: "Dry run", kind: "boolean" },
];

const variablesField: Field = {
  key: "playbook_variables",
  label: "Variables",
  kind: "entries",
  itemLabel: "variable",
  entry: [
    { key: "type", label: "Type", kind: "text" },
    { key: "value", label: "Value", kind: "variable-value" },
  ],
  newEntry: { id: "variable", defaults: { type: "string" } },
};

const renderFields = (
  readOnly: boolean,
  shown: Field[],
  values: Record<string, unknown>,
  onChange = vi.fn(),
  entryType?: string,
) => {
  const ui = (
    <ThemeProvider theme={theme}>
      <WorkspaceContext
        value={{
          editing: !readOnly,
          isNew: false,
          bindings: {},
          mapping: {
            canRead: true,
            canEdit: true,
            loading: false,
            known: true,
            retry: vi.fn(),
          },
          change: vi.fn(),
          jsonDrafts: {},
          issues: [],
          setJsonDraft: vi.fn(),
        }}
      >
        <PanelFormContext
          value={{
            playbook: createEmptyPlaybook("cacao-2.0"),
            ownerId: "playbook",
            tab: "overview",
            issues: [],
            readOnly,
            jsonDrafts: {},
            setJsonDraft,
          }}
        >
          {shown.map((field) => (
            <PanelField
              key={field.key}
              field={field}
              value={values[field.key]}
              entryType={entryType}
              onChange={onChange}
            />
          ))}
        </PanelFormContext>
      </WorkspaceContext>
    </ThemeProvider>
  );
  return render(ui);
};

describe("FieldInput", () => {
  it("edits the primary address while preserving imported extra addresses and types", () => {
    const onChange = vi.fn();
    renderFields(
      false,
      [{ key: "address", label: "Address", kind: "address" }],
      {
        address: {
          url: ["https://first.example", "https://extra.example"],
          ipv4: ["192.0.2.1"],
        },
      },
      onChange,
    );
    const input = screen.getByRole("textbox", { name: "Address" });
    expect(input).toHaveProperty("value", "https://first.example");
    fireEvent.change(input, { target: { value: "https://updated.example" } });
    expect(onChange).toHaveBeenCalledWith({
      url: ["https://updated.example", "https://extra.example"],
      ipv4: ["192.0.2.1"],
    });
  });

  it("shows command text and type in the command table, with a fallback for encoded commands", () => {
    const field = cacao20.stepTypes.action.fields.find(
      (candidate) => candidate.key === "commands",
    )!;
    renderFields(true, [field], {
      commands: [
        { type: "http-api", command: "POST /events" },
        { type: "manual", command_b64: "ZW5jb2RlZA==" },
      ],
    });

    const commands = screen.getByRole("table", { name: "Commands" });
    expect(commands.textContent).toContain("POST /events");
    expect(commands.textContent).toContain("http-api");
    expect(commands.textContent).toContain("Command 2");
    fireEvent.click(
      screen.getByRole("button", { name: "Show command POST /events" }),
    );
    expect(screen.getByRole("dialog", { name: "POST /events" })).toBeTruthy();
  });

  it("shows each command header as a name and value in a table", () => {
    const field = cacao20.stepTypes.action.fields.find(
      (candidate) => candidate.key === "commands",
    )!;
    renderFields(true, [field], {
      commands: [
        {
          type: "http-api",
          command: "POST /events",
          headers: {
            Accept: ["application/json", "text/plain"],
            "X-Trace": ["a:b"],
          },
        },
      ],
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Show command POST /events" }),
    );
    const table = screen.getByRole("table", { name: "Headers" });
    expect(
      within(table).getByRole("columnheader", { name: "Name" }),
    ).toBeTruthy();
    expect(
      within(table).getByRole("columnheader", { name: "Value" }),
    ).toBeTruthy();
    expect(within(table).getAllByText("Accept")).toHaveLength(2);
    expect(within(table).getByText("a:b")).toBeTruthy();
    expect(within(table).queryByRole("button")).toBeNull();
  });

  it("edits header rows without losing other values or parsing colons", () => {
    const field = cacao20.stepTypes.action.fields.find(
      (candidate) => candidate.key === "commands",
    )!;
    const onChange = vi.fn();
    renderFields(
      false,
      [field],
      {
        commands: [
          {
            type: "http-api",
            command: "POST /events",
            headers: { Accept: ["application/json", "text/plain"], Empty: [] },
          },
        ],
      },
      onChange,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Edit command POST /events" }),
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Edit header Accept: application/json",
      }),
    );
    const edit = screen.getByRole("dialog", { name: "Edit header" });
    fireEvent.change(within(edit).getByRole("textbox", { name: "Value" }), {
      target: { value: "application/json; profile=a:b" },
    });
    fireEvent.click(within(edit).getByRole("button", { name: "Apply" }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "New header" }));
    const add = screen.getByRole("dialog", { name: "New header" });
    fireEvent.change(within(add).getByRole("textbox", { name: "Name" }), {
      target: { value: "Accept" },
    });
    fireEvent.change(within(add).getByRole("textbox", { name: "Value" }), {
      target: { value: "image/png" },
    });
    fireEvent.click(within(add).getByRole("button", { name: "Add" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Remove header Accept: text/plain" }),
    );
    fireEvent.click(
      within(
        screen.getByRole("dialog", { name: "Edit POST /events" }),
      ).getByRole("button", { name: "Apply" }),
    );
    expect(onChange).toHaveBeenCalledWith([
      {
        type: "http-api",
        command: "POST /events",
        headers: {
          Accept: ["application/json; profile=a:b", "image/png"],
          Empty: [],
        },
      },
    ]);
  });

  it("shows name, value and type in the variables table", () => {
    renderFields(true, [variablesField], {
      playbook_variables: {
        __fixed__: { type: "string", constant: true, value: "fixed value" },
      },
    });
    const table = screen.getByRole("table", { name: "Variables" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Name", "Value", "Type", ""]);
    expect(
      Array.from(screen.getByText("__fixed__").closest("tr")!.children)
        .slice(0, 3)
        .map((cell) => cell.textContent),
    ).toEqual(["__fixed__", "fixed value", "string"]);
  });

  it("shows values instead of inputs while read-only and marks empty ones", () => {
    const values = { name: "Block IP", labels: ["soc", "network"] };
    const { unmount } = renderFields(true, fields, values);

    expect(screen.getByLabelText(/^Name/).textContent).toBe("Block IP");
    expect(screen.getByLabelText("Description").textContent).toBe("Not set");
    expect(
      within(screen.getByLabelText("Labels"))
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["soc", "network"]);
    expect(screen.getByRole("checkbox", { name: "Dry run" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.queryAllByRole("combobox")).toHaveLength(0);
    expect(screen.queryByText("Required")).toBeNull();
    unmount();

    renderFields(false, fields, values);
    const name = screen.getByLabelText(/Name/);
    expect(name).toHaveProperty("value", "Block IP");
    expect(name.getAttribute("aria-required")).toBe("true");
    expect(screen.getByText("Required").parentElement?.textContent).toContain(
      "Name",
    );
    expect(screen.getByLabelText("Description").tagName).toBe("TEXTAREA");
  });

  it("marks fields required only for the applicable entry type", () => {
    const field: Field = {
      key: "account",
      label: "Account",
      kind: "text",
      requiredForTypes: ["http-basic"],
    };
    const { unmount } = renderFields(false, [field], {}, vi.fn(), "http-basic");
    expect(screen.getByText("Required")).toBeTruthy();
    expect(
      screen.getByLabelText(/^Account/).getAttribute("aria-required"),
    ).toBe("true");
    unmount();
    renderFields(false, [field], {}, vi.fn(), "oauth2");
    expect(screen.queryByText("Required")).toBeNull();
    expect(screen.getByLabelText("Account").hasAttribute("aria-required")).toBe(
      false,
    );
  });

  it("shows entry details while read-only without letting the user add, change or remove them", () => {
    const value = {
      __target_ip__: {
        type: "ipv4-addr",
        value: "10.0.0.1",
        imported_field: "kept",
      },
    };
    renderFields(true, [variablesField], { playbook_variables: value });

    expect(screen.queryByRole("button", { name: /New/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Edit|Remove/ })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Show variable __target_ip__" }),
    );
    const details = screen.getByRole("dialog", { name: "__target_ip__" });
    expect(details.textContent).toContain("10.0.0.1");
    expect(details.textContent).toContain('"imported_field": "kept"');

    expect(screen.getByLabelText("Other fields")).toHaveProperty(
      "readOnly",
      true,
    );

    expect(screen.queryByRole("button", { name: /Apply|Save/ })).toBeNull();
  });

  it("discards added headers when the command edit is cancelled", () => {
    const onChange = vi.fn();
    const field = cacao20.stepTypes.action.fields.find(
      (candidate) => candidate.key === "commands",
    )!;
    renderFields(
      false,
      [field],
      {
        commands: [{ type: "http-api", command: "POST /events" }],
      },
      onChange,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Edit command POST /events" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "New header" }));
    const header = within(screen.getByRole("dialog", { name: "New header" }));
    fireEvent.change(header.getByRole("textbox", { name: "Name" }), {
      target: { value: "Accept" },
    });
    fireEvent.keyDown(header.getByRole("textbox", { name: "Value" }), {
      key: "Enter",
    });
    expect(screen.getByText("Accept")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Edit command POST /events" }),
    );
    expect(screen.queryByText("Accept")).toBeNull();
  });

  it("edits imported entry fields through the other-fields JSON editor", () => {
    const onChange = vi.fn();
    const value = {
      __host__: {
        type: "string",
        value: "api.example",
        imported_field: "old",
      },
    };
    renderFields(
      false,
      [variablesField],
      { playbook_variables: value },
      onChange,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Edit variable __host__" }),
    );

    expect(screen.getByLabelText("Other fields")).toHaveProperty(
      "readOnly",
      false,
    );
    fireEvent.change(screen.getByLabelText("Other fields"), {
      target: { value: '{\n  "imported_field": "updated"\n}' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(onChange).toHaveBeenCalledWith({
      __host__: {
        type: "string",
        value: "api.example",
        imported_field: "updated",
      },
    });
  });

  it("keeps a key that has its own input out of the other-fields JSON", () => {
    const onChange = vi.fn();
    renderFields(
      false,
      [variablesField],
      { playbook_variables: { __host__: { type: "string", value: "a" } } },
      onChange,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Edit variable __host__" }),
    );
    const typed = '{ "value": "b", "note": "kept" }';
    fireEvent.change(screen.getByLabelText("Other fields"), {
      target: { value: typed },
    });

    expect(screen.getByLabelText("Other fields")).toHaveProperty(
      "value",
      typed,
    );
    expect(screen.getByRole("dialog").textContent).toContain(
      'Set "value" in the form, not here.',
    );
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("drops invalid JSON typed in a modal when it is cancelled", () => {
    renderFields(false, [variablesField], {
      playbook_variables: { __host__: { type: "string" } },
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Edit variable __host__" }),
    );
    fireEvent.change(screen.getByLabelText("Other fields"), {
      target: { value: "{ broken" },
    });
    expect(screen.getByRole("dialog").textContent).toMatch(/JSON/);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    // The workspace never sees the draft, so it cannot block Save.
    expect(setJsonDraft).not.toHaveBeenCalled();
  });

  it("names a new entry after the type chosen in the modal", () => {
    const field: Field = {
      key: "agent_definitions",
      label: "Agents",
      kind: "entries",
      entry: [],
      newEntry: { id: "typed-id", defaults: { type: "soarca" } },
    };
    expect(generatedEntryId(field, { type: "http-api" })).toMatch(
      /^http-api--/,
    );
  });

  it("adds a variable to the draft only after a valid Add", () => {
    const onChange = vi.fn();
    const value = { __host__: { type: "string" } };
    renderFields(
      false,
      [variablesField],
      { playbook_variables: value },
      onChange,
    );

    fireEvent.click(screen.getByRole("button", { name: "New variable" }));
    fireEvent.change(screen.getByLabelText(/^Name/), {
      target: { value: "host" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByText("__host__ already exists")).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^Name/), {
      target: { value: "target ip" },
    });
    fireEvent.change(screen.getByLabelText("Value"), {
      target: { value: "10.0.0.1" },
    });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onChange).toHaveBeenCalledWith({
      ...value,
      __target_ip__: { type: "string", value: "10.0.0.1" },
    });
  });

  it("preserves other types on switch and keeps extra addresses out of a cleared box", () => {
    const onChange = vi.fn();
    renderFields(
      false,
      [{ key: "address", label: "Address", kind: "address" }],
      {
        address: {
          url: ["https://first.example", "https://extra.example"],
          ipv4: ["192.0.2.1"],
        },
      },
      onChange,
    );
    const select = screen.getByRole("combobox");
    fireEvent.keyDown(select, { key: "ArrowDown" });
    fireEvent.click(screen.getByText("ipv4"));
    expect(onChange).not.toHaveBeenCalled();
    expect(
      screen.getByRole<HTMLInputElement>("textbox", { name: "Address" }).value,
    ).toBe("192.0.2.1");

    fireEvent.keyDown(select, { key: "ArrowDown" });
    fireEvent.click(screen.getByText("url"));
    fireEvent.change(screen.getByRole("textbox", { name: "Address" }), {
      target: { value: "" },
    });
    expect(onChange).toHaveBeenCalledWith({
      url: ["", "https://extra.example"],
      ipv4: ["192.0.2.1"],
    });
  });

  it("decodes command_b64 in read-only command details and preserves leading spaces while editing", () => {
    const field = cacao20.stepTypes.action.fields.find(
      (candidate) => candidate.key === "commands",
    )!;
    const { unmount } = renderFields(true, [field], {
      commands: [{ type: "manual", command_b64: "ZW5jb2RlZA==" }],
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Show command Command 1" }),
    );
    expect(screen.getByRole("dialog").textContent).toContain("encoded");
    unmount();

    const onChange = vi.fn();
    renderFields(false, [fields[0]], { name: "Step" }, onChange);
    fireEvent.change(screen.getByLabelText(/Name/), {
      target: { value: " Step" },
    });
    expect(onChange).toHaveBeenCalledWith(" Step");
  });

  it.each([
    [
      "that only has command_b64",
      { type: "manual", command_b64: "ZW5jb2RlZA==" },
    ],
    [
      "with the empty command SOARCA returns",
      { type: "manual", command: "", command_b64: "ZW5jb2RlZA==" },
    ],
  ])("edits a command %s as text and drops the encoded copy", (_, entry) => {
    const field = cacao20.stepTypes.action.fields.find(
      (candidate) => candidate.key === "commands",
    )!;
    const onChange = vi.fn();
    renderFields(false, [field], { commands: [entry] }, onChange);
    fireEvent.click(
      screen.getByRole("button", { name: "Edit command Command 1" }),
    );
    const command = within(screen.getByRole("dialog")).getByLabelText(
      /^Command/,
    );
    expect(command).toHaveProperty("value", "encoded");
    fireEvent.change(command, { target: { value: "ls" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenCalledWith([{ type: "manual", command: "ls" }]);
  });

  it("shows an empty entry list as not set while read-only", () => {
    renderFields(true, [variablesField], {});

    expect(screen.getByLabelText("Variables").textContent).toBe("Not set");
  });
});
