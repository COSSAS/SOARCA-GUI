// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { afterEach, expect, it, vi } from "vitest";

import { theme } from "@/theme";
import { Button } from "./Button";

afterEach(cleanup);

it("keeps its label and reserved spacing while blocking activation during loading", () => {
  const onClick = vi.fn();
  const renderButton = (loading: boolean) => (
    <ThemeProvider theme={theme}>
      <Button $loading={loading} onClick={onClick}>
        Log out
      </Button>
    </ThemeProvider>
  );
  const { rerender } = render(renderButton(false));
  const button = screen.getByRole("button", { name: "Log out" });
  const padding = getComputedStyle(button).paddingInline;
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);

  rerender(renderButton(true));
  expect(getComputedStyle(button).paddingInline).toBe(padding);
  expect(button.getAttribute("aria-busy")).toBe("true");
  expect(button.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);

  rerender(renderButton(false));
  expect(button.getAttribute("aria-busy")).toBeNull();
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(2);
});
