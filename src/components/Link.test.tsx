// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
  useBlocker,
  useLocation,
} from "react-router";
import { ThemeProvider } from "styled-components";
import { afterEach, expect, it } from "vitest";

import { theme } from "@/theme";
import { Link } from "./Link";

afterEach(cleanup);

const Location = () => <span>{useLocation().pathname}</span>;

it.each([
  ["Ctrl", { ctrlKey: true }, undefined],
  ["Command", { metaKey: true }, undefined],
  ["another window", {}, "_blank"],
])("leaves %s clicks to the browser", (_, event, target) => {
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={["/from"]}>
        <div onClick={(click) => click.preventDefault()}>
          <Link $to="/to" target={target}>
            Go
          </Link>
        </div>
        <Location />
      </MemoryRouter>
    </ThemeProvider>,
  );
  fireEvent.click(screen.getByRole("link", { name: "Go" }), event);
  expect(screen.getByText("/from")).toBeTruthy();
});

it("respects cancelled clicks and keeps external links as anchors", () => {
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={["/from"]}>
        <Link $to="/to" onClick={(event) => event.preventDefault()}>
          Cancel
        </Link>
        <Link $to="https://example.com" target="_blank">
          External
        </Link>
        <Location />
      </MemoryRouter>
    </ThemeProvider>,
  );
  fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
  expect(screen.getByText("/from")).toBeTruthy();
  const external = screen.getByRole("link", { name: "External" });
  expect(external.getAttribute("href")).toBe("https://example.com");
  expect(external.getAttribute("target")).toBe("_blank");
});

it("routes normal clicks through the unsaved-changes blocker", async () => {
  const BlockedPage = () => {
    const blocker = useBlocker(true);
    return (
      <>
        <Link $to="/to">Go</Link>
        <span>{blocker.state}</span>
      </>
    );
  };
  const router = createMemoryRouter(
    [
      { path: "/from", element: <BlockedPage /> },
      { path: "/to", element: <span>Destination</span> },
    ],
    { initialEntries: ["/from"] },
  );
  render(
    <ThemeProvider theme={theme}>
      <RouterProvider router={router} />
    </ThemeProvider>,
  );
  fireEvent.click(screen.getByRole("link", { name: "Go" }));
  expect(await screen.findByText("blocked")).toBeTruthy();
  expect(router.state.location.pathname).toBe("/from");
});
