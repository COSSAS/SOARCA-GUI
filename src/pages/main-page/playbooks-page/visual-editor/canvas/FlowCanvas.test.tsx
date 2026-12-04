// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { afterEach, expect, it, vi } from "vitest";

import { theme } from "@/theme";

import { createEmptyPlaybook } from "../model/edits";
import { cacao20 } from "../model/specs/cacao-2.0";
import { FlowCanvas } from "./FlowCanvas";

vi.mock("@xyflow/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@xyflow/react")>()),
  useConnection: () => undefined,
  useReactFlow: () => ({}),
  ReactFlow: ({ nodes }: { nodes: { id: string }[] }) => (
    <div>
      {nodes.map(({ id }) => (
        <div
          key={id}
          className="react-flow__node"
          data-id={id}
          data-testid={id}
        >
          <span className="react-flow__handle">Port</span>
        </div>
      ))}
    </div>
  ),
}));

afterEach(cleanup);

it("opens a read-only step on double-click, but not when double-clicking a port", () => {
  const playbook = createEmptyPlaybook("cacao-2.0");
  const openStep = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <FlowCanvas
        playbook={playbook}
        spec={cacao20}
        selectedIds={[]}
        onSelect={vi.fn()}
        onOpenStep={openStep}
      />
    </ThemeProvider>,
  );
  const node = screen.getByTestId(playbook.workflow_start);
  fireEvent.doubleClick(within(node).getByText("Port"));
  expect(openStep).not.toHaveBeenCalled();
  fireEvent.doubleClick(node);
  expect(openStep).toHaveBeenCalledExactlyOnceWith(playbook.workflow_start);
});
