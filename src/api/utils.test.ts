import { describe, expect, it } from "vitest";

import { ApiError, shouldRetryApiRequest } from "@/api/utils";

const apiError = (status: number, message = "Error") =>
  new ApiError(status, { status, message, "original-call": "/api/test" });

describe("shouldRetryApiRequest", () => {
  it.each([400, 401, 403, 404, 409, 422])(
    "does not retry HTTP %i client errors",
    (status) => {
      expect(shouldRetryApiRequest(0, apiError(status))).toBe(false);
    },
  );

  it.each([408, 429, 500, 502, 0])(
    "retries HTTP %i errors up to 3 times",
    (status) => {
      expect(shouldRetryApiRequest(0, apiError(status))).toBe(true);
      expect(shouldRetryApiRequest(2, apiError(status))).toBe(true);
      expect(shouldRetryApiRequest(3, apiError(status))).toBe(false);
    },
  );

  it("retries non-ApiError failures up to 3 times", () => {
    const err = new Error("Network failure");
    expect(shouldRetryApiRequest(0, err)).toBe(true);
    expect(shouldRetryApiRequest(2, err)).toBe(true);
    expect(shouldRetryApiRequest(3, err)).toBe(false);
  });
});
