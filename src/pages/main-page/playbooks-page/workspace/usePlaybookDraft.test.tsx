// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { afterEach, expect, it, vi } from "vitest";

import { getPlaybookMapping } from "@/api/store";
import { storeQueries } from "@/api/storeQueries";
import { AuthContext } from "@/auth/AuthContext";
import { Permissions } from "@/auth/permissions";
import type { PlaybookMapping } from "@/types";

import { createEmptyPlaybook } from "../visual-editor/model/edits";
import { getSpec } from "../visual-editor/model/specs";
import { usePlaybookDraft } from "./usePlaybookDraft";

vi.mock("@/api/store", () => ({ getPlaybookMapping: vi.fn() }));
vi.mock("./useUnsavedChanges", () => ({
  useUnsavedChanges: () => ({ markSaved: vi.fn(), leaveDialog: null }),
}));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it("keeps manual variables editable without loading or using stored mappings", () => {
  const playbook = {
    ...createEmptyPlaybook("cacao-2.0"),
    playbook_variables: { __host__: { type: "string", external: true } },
  };
  const spec = getSpec(playbook.spec_version);
  if (!spec) throw new Error("Missing CACAO specification");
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
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>
      <AuthContext
        value={{
          user: null,
          noAccess: false,
          isLoading: false,
          isLoggingOut: false,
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
  const { result } = renderHook(
    () =>
      usePlaybookDraft(playbook, spec, { initialEditing: true, isNew: false }),
    { wrapper },
  );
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
