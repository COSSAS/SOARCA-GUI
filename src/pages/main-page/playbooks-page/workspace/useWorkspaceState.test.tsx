// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { useWorkspaceState } from "./useWorkspaceState";

afterEach(cleanup);

it("keeps the step panel closed on selection and opens it explicitly", () => {
  const { result } = renderHook(() => useWorkspaceState(["start"]));
  act(() => result.current.toggleStep());
  act(() => result.current.select(["end"]));
  expect(result.current.selectedIds).toEqual(["end"]);
  expect(result.current.stepCollapsed).toBe(true);

  act(() => result.current.openStep("end"));
  expect(result.current.selectedIds).toEqual(["end"]);
  expect(result.current.stepCollapsed).toBe(false);
});

it("opens the step panel for a validation issue", () => {
  const { result } = renderHook(() => useWorkspaceState([]));
  act(() => result.current.toggleStep());
  act(() => result.current.showIssue("end", "overview"));
  expect(result.current.selectedIds).toEqual(["end"]);
  expect(result.current.stepCollapsed).toBe(false);
});
