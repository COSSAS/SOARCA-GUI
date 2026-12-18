// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { getPlaybookMapping } from "@/api/store";
import { storeQueries } from "@/api/storeQueries";
import { AuthContext } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import type { Playbook, PlaybookMapping } from "@/types";

import { createEmptyPlaybook } from "../visual-editor/model/edits";
import { getSpec } from "../visual-editor/model/specs";
import { usePlaybookDraft } from "./usePlaybookDraft";

const flags = vi.hoisted(() => ({ storedResources: false }));

vi.mock("@/api/store", () => ({ getPlaybookMapping: vi.fn() }));
vi.mock("@/auth/permissions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/permissions")>()),
  get STORED_RESOURCES_AVAILABLE() {
    return flags.storedResources;
  },
}));
vi.mock("./useUnsavedChanges", () => ({
  useUnsavedChanges: () => ({ markSaved: vi.fn(), leaveDialog: null }),
}));

afterEach(() => {
  flags.storedResources = false;
  cleanup();
  vi.resetAllMocks();
});

const renderDraft = (playbook: Playbook, client: QueryClient) => {
  const spec = getSpec(playbook.spec_version);
  if (!spec) throw new Error("Missing CACAO specification");
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>
      <AuthContext
        value={{
          user: null,
          noAccess: false,
          isLoading: false,
          isError: false,
          can: (permission) => Object.values(Permissions).includes(permission),
          logout: vi.fn(),
          retry: vi.fn(),
        }}
      >
        {children}
      </AuthContext>
    </QueryClientProvider>
  );
  return renderHook(
    () =>
      usePlaybookDraft(playbook, spec, { initialEditing: true, isNew: false }),
    { wrapper },
  );
};

it("keeps manual variables editable without loading or using stored mappings", () => {
  const playbook = {
    ...createEmptyPlaybook("cacao-2.0"),
    playbook_variables: { __host__: { type: "string", external: true } },
  };
  const client = new QueryClient();
  client.setQueryData<PlaybookMapping>(
    storeQueries.mapping(playbook.id).queryKey,
    {
      version: 1,
      modified: "2026-01-01T00:00:00Z",
      modified_by: "identity--demo",
      variables: { __host__: { variable: "firewall-mgmt-ip" } },
    },
  );
  const { result } = renderDraft(playbook, client);
  expect(result.current.mapping).toMatchObject({
    canRead: false,
    canEdit: false,
    known: true,
    loading: false,
  });
  expect(result.current.bindings).toEqual({});
  act(() =>
    result.current.edit((current) => ({ ...current, playbook_variables: {} })),
  );
  expect(result.current.playbook.playbook_variables).toEqual({});
  expect(result.current.mappingDraft().changed).toBe(false);
  expect(getPlaybookMapping).not.toHaveBeenCalled();
});

it("keeps mapping edits when a mapping refetch fails", async () => {
  flags.storedResources = true;
  const playbook = {
    ...createEmptyPlaybook("cacao-2.0"),
    playbook_variables: { __host__: { type: "string", external: true } },
  };
  vi.mocked(getPlaybookMapping).mockResolvedValueOnce({
    version: 1,
    modified: "2026-01-01T00:00:00Z",
    modified_by: "identity--demo",
    variables: {},
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const { result } = renderDraft(playbook, client);
  await waitFor(() => expect(result.current.mapping.canEdit).toBe(true));

  act(() =>
    result.current.change({
      bindings: () => ({ __host__: { variable: "firewall-mgmt-ip" } }),
    }),
  );
  vi.mocked(getPlaybookMapping).mockRejectedValueOnce(new Error("offline"));
  await act(() => result.current.mapping.retry());
  await waitFor(() => expect(result.current.mapping.error).toBeTruthy());

  expect(result.current.mappingDraft()).toMatchObject({
    changed: true,
    version: 1,
  });
});

it("ignores invalid JSON left behind by a deleted step", () => {
  const playbook = createEmptyPlaybook("cacao-2.0");
  const { result } = renderDraft(playbook, new QueryClient());
  act(() =>
    result.current.setJsonDraft("action--gone", {
      ownerId: "action--gone",
      tab: "overview",
      text: "{",
      error: "Invalid JSON",
    }),
  );
  expect(result.current.dirty).toBe(false);
});
