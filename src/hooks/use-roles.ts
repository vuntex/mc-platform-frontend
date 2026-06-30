"use client";

import { useCallback, useEffect, useState } from "react";

import { listRoles } from "@/lib/api/permission";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import type { RoleResponse } from "@/lib/api/types";

export type RolesStatus = "loading" | "ready" | "forbidden" | "error";

export interface UseRolesResult {
  roles: RoleResponse[];
  status: RolesStatus;
  error: string | null;
  reload: () => Promise<void>;
  /** Insert or replace a role from a create/update/permission mutation. */
  upsert: (role: RoleResponse) => void;
  remove: (id: number) => void;
}

/** Loads the role list (read-gated by permission.read) with status + local mutators. */
export function useRoles(): UseRolesResult {
  const [roles, setRoles] = useState<RoleResponse[]>([]);
  const [status, setStatus] = useState<RolesStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setRoles(await listRoles());
      setStatus("ready");
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(describeApiError(err, "Die Rollen konnten nicht geladen werden."));
        setStatus("error");
      }
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const upsert = useCallback((role: RoleResponse) => {
    setRoles((prev) => {
      const idx = prev.findIndex((r) => r.id === role.id);
      if (idx === -1) return [...prev, role];
      const next = [...prev];
      next[idx] = role;
      return next;
    });
  }, []);

  const remove = useCallback((id: number) => {
    setRoles((prev) => prev.filter((r) => r.id !== id));
  }, []);

  return { roles, status, error, reload, upsert, remove };
}
