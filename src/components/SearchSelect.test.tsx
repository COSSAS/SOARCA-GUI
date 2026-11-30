// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

import { darkTheme } from "@/theme";

import { SearchSelect } from "./SearchSelect";

afterEach(cleanup);

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

it("opens the menu inside a dialog and marks disabled options", () => {
  const onChange = vi.fn();
  const { container } = render(
    <ThemeProvider theme={darkTheme}>
      <dialog open>
        <SearchSelect
          $ariaLabel="Version"
          $options={[
            { value: "latest", label: "Latest" },
            { value: "old", label: "Destroyed", disabled: true },
            { value: "next", label: "Next version" },
          ]}
          $value="latest"
          $onChange={onChange}
        />
      </dialog>
    </ThemeProvider>,
  );
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Version" }), {
    key: "ArrowDown",
  });
  const option = screen.getByRole("option", { name: "Destroyed" });
  expect(option.getAttribute("aria-disabled")).toBe("true");
  expect(option.closest("dialog")).toBe(container.querySelector("dialog"));

  fireEvent.keyDown(screen.getByRole("combobox", { name: "Version" }), {
    key: "End",
  });
  fireEvent.keyDown(screen.getByRole("combobox", { name: "Version" }), {
    key: "Enter",
  });
  expect(onChange).toHaveBeenCalledWith("next");
});
