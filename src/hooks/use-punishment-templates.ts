"use client";

import { useCallback, useEffect, useState } from "react";

import { listTemplates } from "@/lib/api/punishment";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import type { PunishmentTemplateAdminResponse } from "@/lib/api/types";

export type TemplatesStatus = "loading" | "ready" | "forbidden" | "error";

export interface UseTemplatesResult {
  templates: PunishmentTemplateAdminResponse[];
  status: TemplatesStatus;
  error: string | null;
  reload: () => Promise<void>;
  /** Insert or replace a template (by id) from a create/update mutation. */
  upsert: (template: PunishmentTemplateAdminResponse) => void;
  remove: (id: string) => void;
}

/** Loads the template list (read-gated by punishment.template.read) with status + local mutators. */
export function usePunishmentTemplates(): UseTemplatesResult {
  const [templates, setTemplates] = useState<PunishmentTemplateAdminResponse[]>([]);
  const [status, setStatus] = useState<TemplatesStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setTemplates(await listTemplates());
      setStatus("ready");
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(describeApiError(err, "Die Vorlagen konnten nicht geladen werden."));
        setStatus("error");
      }
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const upsert = useCallback((template: PunishmentTemplateAdminResponse) => {
    setTemplates((prev) => {
      const idx = prev.findIndex((t) => t.id === template.id);
      if (idx === -1) return [...prev, template];
      const next = [...prev];
      next[idx] = template;
      return next;
    });
  }, []);

  const remove = useCallback((id: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { templates, status, error, reload, upsert, remove };
}
