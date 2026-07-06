"use client";

import { useCallback, useEffect, useState } from "react";

import { getPermissionCatalog } from "@/lib/api/permission";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import type { PermissionCatalogResponse } from "@/lib/api/types";

export type CatalogStatus = "loading" | "ready" | "forbidden" | "error";

export interface UsePermissionCatalogResult {
  catalog: PermissionCatalogResponse | null;
  status: CatalogStatus;
  error: string | null;
  reload: () => Promise<void>;
}

/**
 * Loads the grouped, described web-permission catalog (gated by permission.read;
 * 403 → forbidden state, mirroring use-roles). Cached per hook instance.
 */
export function usePermissionCatalog(): UsePermissionCatalogResult {
  const [catalog, setCatalog] = useState<PermissionCatalogResponse | null>(null);
  const [status, setStatus] = useState<CatalogStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setCatalog(await getPermissionCatalog());
      setStatus("ready");
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(
          describeApiError(err, "Der Permission-Katalog konnte nicht geladen werden."),
        );
        setStatus("error");
      }
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { catalog, status, error, reload };
}
