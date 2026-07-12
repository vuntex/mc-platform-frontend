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
 * Central map of backend `error` codes → user-facing German messages
 * (PERMISSION_API.md §3 + ECO_API.md). 403/409/422 here are EXPECTED domain
 * outcomes, not "unexpected errors" — every catch that funnels through
 * describeApiError gets these automatically.
 */
const ERROR_CODE_MESSAGES: Record<string, string> = {
  // Authorization / authority (008)
  permission_denied: "Dir fehlt die Berechtigung für diese Aktion.",
  authority_ceiling: "Dafür reicht dein Rang nicht.",
  last_top_tier: "Der letzte Owner/Top-Rang kann nicht entfernt werden.",
  // Role domain (409/422)
  default_role_protected:
    "Die Standard-Rolle ist geschützt und kann so nicht geändert werden.",
  role_name_conflict: "Eine Rolle mit diesem Namen existiert bereits.",
  role_inheritance_cycle:
    "Diese Vererbung würde einen Zyklus erzeugen und ist nicht erlaubt.",
  role_inherited:
    "Diese Rolle wird noch von anderen Rollen geerbt und kann nicht gelöscht werden.",
  role_not_found: "Diese Rolle wurde nicht gefunden.",
  permission_invalid: "Ungültige Rolle oder Permission.",
  player_not_found: "Dieser Spieler wurde nicht gefunden.",
  // Economy
  economy_transaction_not_found: "Diese Transaktion wurde nicht gefunden.",
  // Economy — manual chip adjustment (Slice 014)
  insufficient_funds:
    "Das Guthaben reicht für diesen Abzug nicht aus. Es wurde nichts gebucht.",
  concurrency_conflict:
    "Zwischenzeitliche Änderung erkannt. Bitte lade neu und versuche es erneut.",
  // Casino kill-switch / control (Slice 013)
  reason_required: "Für diese Aktion ist ein Grund erforderlich.",
  invalid_request: "Ungültige Anfrage.",
  casino_game_disabled: "Dieses Spiel ist derzeit deaktiviert.",
  casino_maintenance: "Das Casino befindet sich im Wartungsmodus.",
  // Casino config editor (Slice 015)
  version_conflict:
    "Zwischenzeitliche Änderung erkannt. Bitte lade die Konfiguration neu und wende deine Änderung erneut an.",
  rtp_hard_block:
    "Speichern blockiert: Der berechnete RTP liegt bei 100 % oder höher – das ist nie zulässig und kann nicht erzwungen werden.",
  rtp_out_of_band:
    "Der berechnete RTP liegt außerhalb des zulässigen Bands. Mit Begründung kann das Speichern erzwungen werden.",
  simulation_failed:
    "Die RTP-Simulation konnte nicht rechtzeitig abgeschlossen werden. Es wurde nichts übernommen – bitte erneut versuchen.",
  // Punishment templates
  template_conflict:
    "Konflikt: Der Schlüssel existiert bereits oder die Vorlage wurde zwischenzeitlich geändert. Bitte neu laden.",
  punishment_invalid: "Ungültige Vorlagendaten.",
  not_found: "Der Eintrag wurde nicht gefunden.",
};

/** The mapped message for a backend error code, or undefined if unmapped. */
export function messageForErrorCode(code: string | undefined): string | undefined {
  return code ? ERROR_CODE_MESSAGES[code] : undefined;
}

/**
 * Map an API error to a user-facing German message. Precedence:
 *   1. network error → offline hint
 *   2. mapped backend `error` code (authority_ceiling, role_name_conflict, …)
 *   3. generic 403 hint
 *   4. backend `message` verbatim (unmapped domain rules)
 *   5. the caller's fallback
 */
export function describeApiError(error: unknown, fallback: string): string {
  if (isNetworkError(error)) {
    return "Der Server ist nicht erreichbar. Bitte versuche es später erneut.";
  }
  const mapped = messageForErrorCode(getErrorCode(error));
  if (mapped) return mapped;
  if (isForbidden(error)) {
    return "Du hast keine Berechtigung für diese Aktion.";
  }
  const body = getApiErrorBody(error);
  if (body?.message) return body.message;
  return fallback;
}
