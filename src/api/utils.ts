import { loginUrl } from "@/auth/login";
import { getAccessToken, isSigningOut } from "@/auth/oidc";
import { ErrorResponse } from "@/types";

const genericErrorMessage =
  "The request couldn't be completed. Please try again.";

const statusMessages: Partial<Record<number, string>> = {
  401: "Please sign in again.",
  403: "You don't have permission to do this.",
  404: "This item isn't available.",
};

// SOARCA explains what to fix for these statuses, for example a version
// conflict or an invalid field. Server errors keep the generic message.
const detailedStatuses = new Set([400, 409, 422]);

// SOARCA sends 0001-01-01T00:00:00Z for a date that was never set, such as
// the end of an execution that is still running.
export const isUnsetDate = (value?: string) =>
  !!value?.startsWith("0001-01-01");

// A signed-out user gets 401 here, which is not an expired session.
export const PRINCIPAL_URL = "/api/principal/permissions";

// A full page load clears data cached for the previous user.
export function redirectToLogin(reason?: "expired") {
  if (reason === "expired" && isSigningOut()) return;
  const returnTo = location.pathname + location.search + location.hash;
  window.location.assign(loginUrl({ returnTo, reason }));
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly details: ErrorResponse,
    public readonly responseBody?: unknown,
    // Empty when the response had no usable message from SOARCA.
    public readonly backendMessage = "",
  ) {
    super(details.message);
    this.name = "ApiError";
  }
}

export function shouldRetryApiRequest(failures: number, error: unknown) {
  if (
    error instanceof ApiError &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429
  ) {
    return false;
  }
  return failures < 3;
}

export async function requestFromApi<T>(
  url: string,
  init: RequestInit = {},
  readBody = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  const token = await getAccessToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers });
  } catch (error) {
    // TanStack Query cancels superseded requests. That is not a lost connection.
    if (init.signal?.aborted) throw error;
    throw new ApiError(0, {
      status: 0,
      "original-call": url,
      message: "Could not connect. Check your connection and try again.",
    });
  }
  if (res.ok && (!readBody || res.status === 204 || res.status === 205)) {
    return undefined as T;
  }
  let body: unknown;
  try {
    body = await res.json();
  } catch (error) {
    if (init.signal?.aborted) throw error;
    if (res.ok) {
      throw new ApiError(502, {
        status: 502,
        "original-call": url,
        message: genericErrorMessage,
      });
    }
  }
  if (res.ok) return body as T;

  if (res.status === 401 && url !== PRINCIPAL_URL) {
    redirectToLogin("expired");
  }
  // Proxies can answer with other JSON, so the message is checked, not assumed.
  const bodyMessage = (body as { message?: unknown } | undefined)?.message;
  const backendMessage =
    typeof bodyMessage === "string" ? bodyMessage.trim() : "";
  const message =
    (detailedStatuses.has(res.status) && backendMessage) ||
    statusMessages[res.status] ||
    genericErrorMessage;
  throw new ApiError(
    res.status,
    { "original-call": url, status: res.status, message },
    body,
    backendMessage,
  );
}

export function fetchFromApi<T>(url: string, signal?: AbortSignal): Promise<T> {
  return requestFromApi<T>(url, { signal });
}

export const enum HttpMutationMethod {
  POST = "POST",
  PUT = "PUT",
  PATCH = "PATCH",
}

export function mutationToApi<T>(
  method: HttpMutationMethod,
  url: string,
  body: Record<string, unknown>,
): Promise<T> {
  return requestFromApi<T>(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function deleteToApi(url: string): Promise<void> {
  return requestFromApi<void>(url, { method: "DELETE" }, false);
}

export const getErrorFromApiResponse = (
  error: unknown,
): Partial<ErrorResponse> => (error instanceof ApiError ? error.details : {});

export const formatErrorForToast = (
  error: unknown,
  defaultMessage: string,
): string => {
  const parsed = getErrorFromApiResponse(error);
  return `${parsed.status || "Error"}: ${parsed.message || defaultMessage}`;
};
