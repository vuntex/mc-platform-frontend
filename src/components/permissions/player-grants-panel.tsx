"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, ShieldX, Plus, X } from "lucide-react";

import {
  getPlayerEffective,
  revokePermission,
  revokeRole,
} from "@/lib/api/permission";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import type {
  ActiveGrant,
  PlayerPermissionsResponse,
  PlayerSummary,
  RoleResponse,
} from "@/lib/api/types";
import { formatExpiry } from "@/lib/expiry";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { PlayerSearch } from "@/components/permissions/player-search";
import { GrantRoleDialog } from "@/components/permissions/grant-role-dialog";
import { GrantPermissionDialog } from "@/components/permissions/grant-permission-dialog";

type ViewStatus = "idle" | "loading" | "ready" | "forbidden" | "error";

interface PlayerGrantsPanelProps {
  roles: RoleResponse[];
  /** Preselected player from a deep link (e.g. the global top-bar search). */
  initialPlayer?: PlayerSummary | null;
}

export function PlayerGrantsPanel({
  roles,
  initialPlayer = null,
}: PlayerGrantsPanelProps) {
  const [player, setPlayer] = useState<PlayerSummary | null>(null);
  const [data, setData] = useState<PlayerPermissionsResponse | null>(null);
  const [status, setStatus] = useState<ViewStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [grantRoleOpen, setGrantRoleOpen] = useState(false);
  const [grantPermOpen, setGrantPermOpen] = useState(false);

  // Resolve a rank grant's label (role NAME) -> roleId, since ActiveGrant has none.
  const roleIdByName = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of roles) map.set(r.name, r.id);
    for (const r of roles)
      if (!map.has(r.displayName)) map.set(r.displayName, r.id);
    return map;
  }, [roles]);

  // Default role is the automatic fallback — it can't be granted or revoked.
  const defaultRoleNames = useMemo(() => {
    const s = new Set<string>();
    for (const r of roles) {
      if (r.isDefault) {
        s.add(r.name);
        s.add(r.displayName);
      }
    }
    return s;
  }, [roles]);

  // Hide what the player already holds (and the default role) from the grant dialog.
  const availableRoles = useMemo(() => {
    const held = new Set(data?.roles.map((g) => g.label) ?? []);
    return roles.filter((r) => !r.isDefault && !held.has(r.name));
  }, [roles, data]);

  const heldPermissions = useMemo(
    () => data?.permissions.map((g) => g.label) ?? [],
    [data],
  );

  const selectPlayer = useCallback(async (next: PlayerSummary) => {
    setPlayer(next);
    setStatus("loading");
    setError(null);
    setActionError(null);
    try {
      setData(await getPlayerEffective(next.uuid));
      setStatus("ready");
    } catch (err) {
      if (isForbidden(err)) {
        setStatus("forbidden");
      } else {
        setError(
          describeApiError(err, "Die Rechte konnten nicht geladen werden."),
        );
        setStatus("error");
      }
    }
  }, []);

  // Auto-load when arriving via a deep link with a preselected player.
  useEffect(() => {
    if (initialPlayer) void selectPlayer(initialPlayer);
  }, [initialPlayer, selectPlayer]);

  function applyResult(result: PlayerPermissionsResponse) {
    setData(result); // mutations return the fresh view -> update directly
  }

  async function handleRevokeRole(grant: ActiveGrant) {
    if (!player) return;
    const roleId = roleIdByName.get(grant.label);
    if (roleId == null) return; // guarded in the UI; nothing to do
    setActionError(null);
    setRevoking(`role:${grant.label}`);
    try {
      // Revoking the last role makes the backend return the auto-assigned
      // default role in the same response, so applying it directly is enough.
      applyResult(await revokeRole(player.uuid, roleId, null));
    } catch (err) {
      setActionError(
        describeApiError(err, "Rolle konnte nicht widerrufen werden."),
      );
    } finally {
      setRevoking(null);
    }
  }

  async function handleRevokePermission(grant: ActiveGrant) {
    if (!player) return;
    setActionError(null);
    setRevoking(`perm:${grant.label}`);
    try {
      applyResult(await revokePermission(player.uuid, grant.label, null));
    } catch (err) {
      setActionError(
        describeApiError(err, "Permission konnte nicht widerrufen werden."),
      );
    } finally {
      setRevoking(null);
    }
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-4">
        <div>
          <PlayerSearch selected={player} onSelect={selectPlayer} />
        </div>

        {status === "idle" && (
          <p className="text-sm text-muted-foreground">
            Suche oben einen Spieler, um seine Ränge und Permissions zu
            verwalten.
          </p>
        )}

        {status === "loading" && (
          <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Rechte werden geladen …
          </div>
        )}

        {status === "forbidden" && (
          <Alert>
            <ShieldX className="h-4 w-4" />
            <AlertTitle>Keine Berechtigung</AlertTitle>
            <AlertDescription>
              Du darfst die Rechte dieses Spielers nicht einsehen.
            </AlertDescription>
          </Alert>
        )}

        {status === "error" && error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {status === "ready" && player && data && (
          <div className="space-y-4">
            {actionError && (
              <Alert variant="destructive">
                <AlertDescription>{actionError}</AlertDescription>
              </Alert>
            )}

            {/* a) Rank grants */}
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="text-base">
                    Zugewiesene Rollen
                  </CardTitle>
                  <CardDescription>
                    Aktive Rollen von {player.name}
                  </CardDescription>
                </div>
                <Button size="sm" onClick={() => setGrantRoleOpen(true)}>
                  <Plus aria-hidden />
                  Rolle gewähren
                </Button>
              </CardHeader>
              <CardContent>
                {data.roles.length === 0 ? (
                  <EmptyRow text="Keine aktiven Rang-Grants." />
                ) : (
                  <ul className="divide-y">
                    {data.roles.map((grant) => {
                      const isDefaultRole = defaultRoleNames.has(grant.label);
                      const resolvable = roleIdByName.has(grant.label);
                      const lockReason = isDefaultRole
                        ? "Standard-Rolle – wird automatisch vergeben und kann nicht entfernt werden."
                        : !resolvable
                          ? "Rollen-ID nicht auflösbar – Rolle nicht in der Liste gefunden."
                          : null;
                      const key = `role:${grant.label}`;
                      return (
                        <GrantRow
                          key={key}
                          grant={grant}
                          busy={revoking === key}
                          revokeDisabled={revoking !== null}
                          onRevoke={() => handleRevokeRole(grant)}
                          lockReason={lockReason}
                        />
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* b) Direct permission grants */}
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="text-base">
                    Direkt-Permissions
                  </CardTitle>
                  <CardDescription>
                    Einzeln gewährte Permissions
                  </CardDescription>
                </div>
                <Button size="sm" onClick={() => setGrantPermOpen(true)}>
                  <Plus aria-hidden />
                  Permission gewähren
                </Button>
              </CardHeader>
              <CardContent>
                {data.permissions.length === 0 ? (
                  <EmptyRow text="Keine direkten Permission-Grants." />
                ) : (
                  <ul className="divide-y">
                    {data.permissions.map((grant) => {
                      const key = `perm:${grant.label}`;
                      return (
                        <GrantRow
                          key={key}
                          grant={grant}
                          busy={revoking === key}
                          revokeDisabled={revoking !== null}
                          onRevoke={() => handleRevokePermission(grant)}
                          mono
                        />
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* c) Effective permissions (read-only, derived) */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Effektive Permissions
                </CardTitle>
                <CardDescription>
                  Abgeleitet &amp; read-only — was dieser Spieler tatsächlich
                  kann ({data.effectivePermissions.length}).
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.effectivePermissions.length === 0 ? (
                  <EmptyRow text="Keine effektiven Permissions." />
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {data.effectivePermissions.map((node) => (
                      <Badge
                        key={node}
                        variant="secondary"
                        className="font-mono"
                      >
                        {node}
                      </Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <GrantRoleDialog
              open={grantRoleOpen}
              onOpenChange={setGrantRoleOpen}
              playerUuid={player.uuid}
              playerName={player.name}
              roles={availableRoles}
              onGranted={applyResult}
            />
            <GrantPermissionDialog
              open={grantPermOpen}
              onOpenChange={setGrantPermOpen}
              playerUuid={player.uuid}
              playerName={player.name}
              existingPermissions={heldPermissions}
              onGranted={applyResult}
            />
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

function EmptyRow({ text }: { text: string }) {
  return <p className="text-sm text-muted-foreground">{text}</p>;
}

interface GrantRowProps {
  grant: ActiveGrant;
  busy: boolean;
  revokeDisabled: boolean;
  onRevoke: () => void;
  mono?: boolean;
  /** When set, revoke is disabled and this text explains why (tooltip). */
  lockReason?: string | null;
}

function GrantRow({
  grant,
  busy,
  revokeDisabled,
  onRevoke,
  mono,
  lockReason,
}: GrantRowProps) {
  const expiry = formatExpiry(grant.expiresAtEpochMilli);
  const issuer = grant.issuedByName ?? grant.issuedBy;

  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 space-y-1">
        <div className={mono ? "break-all font-mono text-sm" : "font-medium"}>
          {grant.label}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <Badge
            variant={expiry.expired ? "destructive" : "outline"}
            className="font-normal"
          >
            {expiry.text}
          </Badge>
          <span>{issuer ? `von ${issuer}` : "vom System vergeben"}</span>
          {grant.reason && <span>· {grant.reason}</span>}
        </div>
      </div>

      {lockReason ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0}>
              <Button
                variant="ghost"
                size="icon"
                disabled
                aria-label="Widerrufen (gesperrt)"
              >
                <X aria-hidden />
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent>{lockReason}</TooltipContent>
        </Tooltip>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          onClick={onRevoke}
          disabled={revokeDisabled}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            "Widerrufen"
          )}
        </Button>
      )}
    </li>
  );
}
