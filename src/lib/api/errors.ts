import axios from "axios";

import type { ApiErrorBody } from "@/lib/api/types";

/** Narrow an unknown thrown value to its backend error body, if present. */
export function getApiErrorBody(error: unknown): ApiErrorBody | null {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (data && typeof data === "object") {
      return data as ApiErrorBody;
    }
  }
  return null;
}

/** HTTP status of an axios error, or undefined for network/other errors. */
export function getStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

/** The backend's machine-readable error code (the `error` field), if any. */
export function getErrorCode(error: unknown): string | undefined {
  return getApiErrorBody(error)?.error;
}

/** True when the request never reached the server (no response at all). */
export function isNetworkError(error: unknown): boolean {
  return axios.isAxiosError(error) && !error.response;
}

/** 403 = not allowed. A friendly state, NOT a broken load (401 is handled by the client). */
export function isForbidden(error: unknown): boolean {
  return getStatus(error) === 403;
}

/**
 * Map an API error to a user-facing German message. Surfaces the backend's own
 * `message` where present (e.g. 409 "role has active members") so domain rules
 * are shown verbatim instead of being masked by a generic fallback.
 */
export function describeApiError(error: unknown, fallback: string): string {
  if (isNetworkError(error)) {
    return "Der Server ist nicht erreichbar. Bitte versuche es später erneut.";
  }
  if (isForbidden(error)) {
    return "Du hast keine Berechtigung für diese Aktion.";
  }
  const body = getApiErrorBody(error);
  if (body?.message) return body.message;
  return fallback;
}
