import { api } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  PunishmentTemplateAdminResponse,
  PunishmentTemplateWriteRequest,
} from "@/lib/api/types";

/**
 * Punishment-template admin service. Thin typed wrappers over the ONE axios
 * instance (bearer token, single-flight refresh, 401 handling live there). The
 * acting admin comes from the JWT — never sent in the body. Edit/delete carry
 * the optimistic-locking version; delete is a soft-delete on the backend.
 */

export async function listTemplates(): Promise<PunishmentTemplateAdminResponse[]> {
  const { data } = await api.get<PunishmentTemplateAdminResponse[]>(
    API_ENDPOINTS.punishment.templates,
  );
  return data;
}

export async function getTemplate(
  id: string,
): Promise<PunishmentTemplateAdminResponse> {
  const { data } = await api.get<PunishmentTemplateAdminResponse>(
    API_ENDPOINTS.punishment.template(id),
  );
  return data;
}

export async function createTemplate(
  body: PunishmentTemplateWriteRequest,
): Promise<PunishmentTemplateAdminResponse> {
  const { data } = await api.post<PunishmentTemplateAdminResponse>(
    API_ENDPOINTS.punishment.templates,
    body,
  );
  return data;
}

export async function updateTemplate(
  id: string,
  body: PunishmentTemplateWriteRequest,
): Promise<PunishmentTemplateAdminResponse> {
  const { data } = await api.put<PunishmentTemplateAdminResponse>(
    API_ENDPOINTS.punishment.template(id),
    body,
  );
  return data;
}

/** Soft-delete (deactivate) a template; version-guarded via expectedVersion. */
export async function deleteTemplate(
  id: string,
  expectedVersion: number,
): Promise<void> {
  await api.delete(API_ENDPOINTS.punishment.template(id), {
    params: { expectedVersion },
  });
}
