import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from "axios";

import {
  API_BASE_URL,
  REFRESH_CSRF_HEADER,
  REFRESH_CSRF_VALUE,
} from "@/lib/config";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { AccessTokenResponse } from "@/lib/api/types";
import {
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "@/lib/api/token-store";

/**
 * Per-request flags that steer the interceptors. They are set explicitly by the
 * auth service calls instead of being inferred from path matching, so the
 * behaviour is robust and obvious at the call site.
 */
declare module "axios" {
  export interface AxiosRequestConfig {
    /** Do not attach the bearer access token (unauthenticated / cookie-auth calls). */
    skipAuthHeader?: boolean;
    /** Do not run the 401 -> refresh -> retry logic (prevents refresh loops). */
    skipAuthRefresh?: boolean;
    /** Internal: marks a request already retried once after a refresh. */
    _retried?: boolean;
  }
}

/**
 * The ONE Axios instance. Every API call in the app goes through this — token
 * handling, refresh, and CSRF all live here so components never touch raw
 * axios/fetch with hardcoded URLs.
 */
export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
  // Hard ceiling so a hanging/unanswered request can never pin the app in its
  // "loading" state forever (e.g. the silent refresh on app start). On timeout
  // the promise rejects -> the bootstrap lands in "unauthenticated" -> login.
  timeout: 15000,
});

/* ------------------------------------------------------------------ */
/* Request interceptor: attach the in-memory bearer token.            */
/* ------------------------------------------------------------------ */
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (!config.skipAuthHeader) {
    const token = getAccessToken();
    if (token) {
      config.headers.set("Authorization", `Bearer ${token}`);
    }
  }
  return config;
});

/* ------------------------------------------------------------------ */
/* Single-flight refresh.                                             */
/* ------------------------------------------------------------------ */
let refreshPromise: Promise<string> | null = null;

/**
 * Refresh the access token using the httpOnly refresh cookie. Concurrent
 * callers share ONE in-flight request instead of firing N parallel refreshes.
 * Resolves with the new access token; rejects if the cookie is missing/invalid.
 */
export function refreshSession(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function performRefresh(): Promise<string> {
  const { data } = await api.post<AccessTokenResponse>(
    API_ENDPOINTS.auth.refresh,
    null,
    {
      // Cookie travels; no bearer; the refresh call itself must never trigger
      // another refresh on 401 (loop guard).
      skipAuthHeader: true,
      skipAuthRefresh: true,
      withCredentials: true,
      headers: { [REFRESH_CSRF_HEADER]: REFRESH_CSRF_VALUE },
    },
  );
  setAccessToken(data.accessToken);
  return data.accessToken;
}

/* ------------------------------------------------------------------ */
/* Response interceptor: 401 on a feature call -> refresh once.       */
/* ------------------------------------------------------------------ */
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config;

    const shouldTryRefresh =
      original &&
      error.response?.status === 401 &&
      !original.skipAuthRefresh &&
      !original._retried;

    if (!shouldTryRefresh) {
      return Promise.reject(error);
    }

    original._retried = true;

    try {
      const newToken = await refreshSession();
      original.headers.set("Authorization", `Bearer ${newToken}`);
      // Replay the original request with the fresh token.
      return api(original);
    } catch (refreshError) {
      // Refresh failed (no/expired cookie). Drop the in-memory token; the
      // AuthContext subscription reacts and protected routes redirect to login.
      clearAccessToken();
      return Promise.reject(refreshError);
    }
  },
);
