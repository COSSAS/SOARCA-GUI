// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { NodeChangeset, type ReactFlowProps } from "@xyflow/react";
import { ThemeProvider } from "styled-components";
import { afterEach, expect, it, vi } from "vitest";

import { theme } from "@/theme";

import { getStoredPosition } from "../model/coordinates";
import type { EditPlaybook } from "../model/editor";
import { createEmptyPlaybook } from "../model/edits";
import { cacao20 } from "../model/specs/cacao-2.0";
import { FlowCanvas } from "./FlowCanvas";
import type { StepFlowNode } from "./StepNode";

let flow: ReactFlowProps<StepFlowNode>;

vi.mock("@xyflow/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@xyflow/react")>()),
  useConnection: () => undefined,
  useReactFlow: () => ({}),
  ReactFlow: (props: ReactFlowProps<StepFlowNode>) => {
    flow = props;
    return (
      <div>
        {props.nodes?.map(({ id }) => (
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
    );
  },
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
        issues={[]}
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

it("previews a group drag locally, commits once and accepts keyboard moves", () => {
  const playbook = createEmptyPlaybook("cacao-2.0");
  const ids = Object.keys(playbook.workflow);
  const edit = vi.fn<EditPlaybook>();
  render(
    <ThemeProvider theme={theme}>
      <FlowCanvas
        playbook={playbook}
        spec={cacao20}
        issues={[]}
        selectedIds={ids}
        onSelect={vi.fn()}
        onOpenStep={vi.fn()}
        editor={{
          edit,
          onAddStep: vi.fn(),
          onAutoLayout: vi.fn(),
          onDuplicateStep: vi.fn(),
          onRemoveSteps: vi.fn(),
        }}
      />
    </ThemeProvider>,
  );
  const move = (x: number, dragging?: boolean) =>
    act(() => {
      flow.onNodesChange?.(
        new NodeChangeset<StepFlowNode>(
          ids.map((id, y) => ({
            type: "position",
            id,
            position: { x, y },
            dragging,
          })),
        ),
      );
    });
  move(10, true);
  move(20, true);
  expect(edit).not.toHaveBeenCalled();
  expect(flow.nodes?.map((n) => n.position.x)).toEqual([20, 20]);
  move(30, false);
  expect(edit).toHaveBeenCalledOnce();
  const saved = edit.mock.calls[0][0](playbook);
  ids.forEach((id, y) =>
    expect(getStoredPosition(saved.workflow[id])).toEqual({ x: 30, y }),
  );
  move(40);
  expect(edit).toHaveBeenCalledTimes(2);
});
