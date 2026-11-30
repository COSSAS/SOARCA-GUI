import { describe, expect, it } from "vitest";

import {
  generatedPlaybookVariableName,
  isLegalPlaybookVariableName,
} from "./resourceNames";

describe("playbook resource names", () => {
  it("normalizes names and picks an unused suffix without overwriting", () => {
    expect(
      generatedPlaybookVariableName("fw-api-user", [
        "__fw_api_user__",
        "__fw_api_user_2__",
      ]),
    ).toBe("__fw_api_user_3__");
    expect(generatedPlaybookVariableName("!!!", [])).toBe("__variable__");
  });

  it("validates optional custom names", () => {
    expect(isLegalPlaybookVariableName("__valid_2__")).toBe(true);
    expect(isLegalPlaybookVariableName("__invalid-name__")).toBe(false);
    expect(isLegalPlaybookVariableName("variable")).toBe(false);
  });
});
