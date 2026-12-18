// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { ThemeProvider } from "styled-components";
import { afterEach, expect, it, vi } from "vitest";

import { theme } from "@/theme";
import { PATHS } from "@/utils";
import { PlaybooksPage } from "./PlaybooksPage";

vi.mock("@/auth/AuthContext", () => ({ useAuth: () => ({ can: () => true }) }));
vi.mock("@/api/playbooks", () => ({
  getPlaybooks: () => new Promise(() => {}),
}));

afterEach(cleanup);

it("allows importing while the playbook list is loading", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={[PATHS.PLAYBOOKS.BASE]}>
          <Routes>
            <Route path={PATHS.PLAYBOOKS.BASE} element={<PlaybooksPage />} />
            <Route path={PATHS.PLAYBOOKS.IMPORT} element="Import page" />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );

  expect(screen.getByRole("status", { name: "Loading page" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Import" }));
  expect(await screen.findByText("Import page")).toBeTruthy();
});
