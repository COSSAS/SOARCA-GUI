import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import { manualQueries } from "@/api/manualQueries";
import { playbookQueries } from "@/api/playbookQueries";
import { createPlaybook, getPlaybooks } from "@/api/playbooks";
import { getReportOfExecutionById } from "@/api/reporter";
import { statusQueries } from "@/api/statusQueries";
import { storeQueries } from "@/api/storeQueries";
import {
  ApiError,
  fetchFromApi,
  getErrorFromApiResponse,
  shouldRetryApiRequest,
} from "@/api/utils";

vi.mock("@/auth/oidc", () => ({
  getAccessToken: async () => null,
  isSigningOut: () => false,
}));

const respond = (status: number, body?: unknown) =>
  vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
    }),
  );

afterEach(() => vi.unstubAllGlobals());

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

describe("API queries", () => {
  it("aborts the playbook request when the last reader leaves", async () => {
    const started = Promise.withResolvers<AbortSignal>();
    vi.stubGlobal(
      "fetch",
      (_url: string, { signal }: RequestInit) =>
        new Promise((_resolve, reject) => {
          if (!signal) throw new Error("Expected a cancellable request");
          started.resolve(signal);
          signal.addEventListener("abort", () => reject(signal.reason));
        }),
    );
    const observer = new QueryObserver(
      new QueryClient(),
      playbookQueries.detail("book"),
    );
    const unsubscribe = observer.subscribe(() => {});
    const signal = await started.promise;
    expect(signal.aborted).toBe(false);
    unsubscribe();
    expect(signal.aborted).toBe(true);
  });

  it("does not request a manual action without a step ID", () => {
    const observer = new QueryObserver(
      new QueryClient(),
      manualQueries.step("exec", ""),
    );
    const unsubscribe = observer.subscribe(() => {});
    expect(observer.getCurrentResult().fetchStatus).toBe("idle");
    unsubscribe();
  });

  it("keeps ping as plain text", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("pong")));
    await expect(
      new QueryClient().fetchQuery(statusQueries.ping()),
    ).resolves.toBe("pong");
  });

  it("invalidates the list, object and mapping of only the saved resource kind", async () => {
    const client = new QueryClient();
    const keys = [
      storeQueries.cacaoResources("target").queryKey,
      storeQueries.cacaoResource("target", "id").queryKey,
      storeQueries.cacaoFieldMapping("target", "id").queryKey,
      storeQueries.cacaoResources("authentication-info").queryKey,
    ];
    for (const key of keys) client.setQueryData(key, []);
    await client.invalidateQueries({
      queryKey: storeQueries.cacaoKeys("target"),
    });
    expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual(
      [true, true, true, false],
    );
  });
});

describe("requestFromApi", () => {
  it("preserves cancellation while the response body is being read", async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => {
          controller.abort();
          throw controller.signal.reason;
        },
      }),
    );
    await expect(
      fetchFromApi("/api/test", controller.signal),
    ).rejects.toMatchObject({
      name: "AbortError",
    });
  });

  it("passes a cancelled request through instead of reporting it offline", async () => {
    const controller = new AbortController();
    const abort = new DOMException("Aborted", "AbortError");
    const fetch = vi.fn((_url: string, init: RequestInit) => {
      expect(init.signal).toBe(controller.signal);
      controller.abort();
      return Promise.reject(abort);
    });
    vi.stubGlobal("fetch", fetch);

    await expect(fetchFromApi("/api/test", controller.signal)).rejects.toBe(
      abort,
    );
  });

  it("still reports a lost connection as offline", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));

    await expect(fetchFromApi("/api/test")).rejects.toMatchObject({
      status: 0,
    });
  });

  it.each([400, 409, 422])(
    "shows the backend message for HTTP %i",
    async (status) => {
      vi.stubGlobal("fetch", respond(status, { message: "Version is stale" }));

      await expect(fetchFromApi("/api/test")).rejects.toMatchObject({
        status,
        message: "Version is stale",
      });
    },
  );

  it.each([{}, { message: " " }, { message: 42 }])(
    "falls back to the generic message when the body has none: %j",
    async (body) => {
      vi.stubGlobal("fetch", respond(422, body));

      await expect(fetchFromApi("/api/test")).rejects.toMatchObject({
        message: "The request couldn't be completed. Please try again.",
      });
    },
  );
});

describe("getErrorFromApiResponse", () => {
  it("returns no details for errors that did not come from the API", () => {
    expect(getErrorFromApiResponse(new Error("boom"))).toEqual({});
  });
});

describe("playbook requests", () => {
  it("treats a null playbook list as empty", async () => {
    vi.stubGlobal("fetch", respond(200, null));

    await expect(getPlaybooks()).resolves.toEqual([]);
  });

  it("drops unset validity dates from a created playbook", async () => {
    vi.stubGlobal(
      "fetch",
      respond(201, {
        id: "playbook--1",
        valid_from: "0001-01-01T00:00:00Z",
        valid_until: "2030-01-01T00:00:00Z",
      }),
    );

    const playbook = await createPlaybook({});
    expect(playbook).not.toHaveProperty("valid_from");
    expect(playbook.valid_until).toBe("2030-01-01T00:00:00Z");
  });
});

describe("report requests", () => {
  it("clears the placeholder end date of a running execution and step", async () => {
    const unset = "0001-01-01T00:00:00Z";
    vi.stubGlobal(
      "fetch",
      respond(200, {
        ended: unset,
        step_results: {
          done: { ended: "2030-01-01T00:00:00Z" },
          running: { ended: unset },
        },
      }),
    );

    const report = await getReportOfExecutionById("exec-1");
    expect(report.ended).toBe("");
    expect(report.step_results.done.ended).toBe("2030-01-01T00:00:00Z");
    expect(report.step_results.running.ended).toBe("");
  });
});
