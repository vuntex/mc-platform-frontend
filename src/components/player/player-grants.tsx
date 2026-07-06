"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Loader2, Plus, Search, ShieldX, X } from "lucide-react";

import {
  getPlayerEffective,
  revokePermission,
  revokeRole,
} from "@/lib/api/permission";
import { describeApiError, isForbidden } from "@/lib/api/errors";
import { useAuth } from "@/auth/auth-context";
import {
  PERMISSION_GRANT_PERMISSION,
  PERMISSION_GRANT_ROLE,
} from "@/lib/config";
import type {
  ActiveGrant,
  PlayerPermissionsResponse,
  PlayerSummary,
  RoleResponse,
} from "@/lib/api/types";
import { formatExpiry } from "@/lib/expiry";
import { cn } from "@/lib/utils";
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
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { GrantRoleDialog } from "@/components/permissions/grant-role-dialog";
import { GrantPermissionDialog } from "@/components/permissions/grant-permission-dialog";

type ViewStatus = "loading" | "ready" | "forbidden" | "error";

interface PlayerGrantsProps {
  player: PlayerSummary;
  roles: RoleResponse[];
}

/** Rank + permission management for one player (the player comes from the route). */
export function PlayerGrants({ player, roles }: PlayerGrantsProps) {
  const { can } = useAuth();
  const canGrantRole = can(PERMISSION_GRANT_ROLE);
  const canGrantPermission = can(PERMISSION_GRANT_PERMISSION);
  const [data, setData] = useState<PlayerPermissionsResponse | null>(null);
  const [status, setStatus] = useState<ViewStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [grantRoleOpen, setGrantRoleOpen] = useState(false);
  const [grantPermOpen, setGrantPermOpen] = useState(false);
  const [permFilter, setPermFilter] = useState("");
  const [effFilter, setEffFilter] = useState("");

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

  const availableRoles = useMemo(() => {
    const held = new Set(data?.roles.map((g) => g.label) ?? []);
    return roles.filter((r) => !r.isDefault && !held.has(r.name));
  }, [roles, data]);

  const heldPermissions = useMemo(
    () => data?.permissions.map((g) => g.label) ?? [],
    [data],
  );

  const shownPermissions = useMemo(() => {
    const f = permFilter.trim().toLowerCase();
    const list = data?.permissions ?? [];
    return f ? list.filter((g) => g.label.toLowerCase().includes(f)) : list;
  }, [data, permFilter]);

  const shownEffective = useMemo(() => {
    const f = effFilter.trim().toLowerCase();
    const list = data?.effectivePermissions ?? [];
    return f ? list.filter((n) => n.toLowerCase().includes(f)) : list;
  }, [data, effFilter]);

  const load = useCallback(async (uuid: string) => {
    setStatus("loading");
    setError(null);
    setActionError(null);
    try {
      setData(await getPlayerEffective(uuid));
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

  useEffect(() => {
    void load(player.uuid);
  }, [player.uuid, load]);

  function applyResult(result: PlayerPermissionsResponse) {
    setData(result); // mutations return the fresh view -> update directly
  }

  async function handleRevokeRole(grant: ActiveGrant) {
    const roleId = roleIdByName.get(grant.label);
    if (roleId == null) return;
    setActionError(null);
    setRevoking(`role:${grant.label}`);
    try {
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

  if (status === "loading") {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Rechte werden geladen …
      </div>
    );
  }

  if (status === "forbidden") {
    return (
      <Alert>
        <ShieldX className="h-4 w-4" />
        <AlertTitle>Keine Berechtigung</AlertTitle>
        <AlertDescription>
          Du darfst die Rechte dieses Spielers nicht einsehen.
        </AlertDescription>
      </Alert>
    );
  }

  if (status === "error") {
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (!data) return null;

  return (
    <TooltipProvider delayDuration={200}>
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
              <CardTitle className="text-base">Zugewiesene Rollen</CardTitle>
              <CardDescription>Aktive Rollen</CardDescription>
            </div>
            {canGrantRole && (
              <Button size="sm" onClick={() => setGrantRoleOpen(true)}>
                <Plus aria-hidden />
                Rolle gewähren
              </Button>
            )}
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
                      canRevoke={canGrantRole}
                      lockReason={lockReason}
                    />
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* b) Direct permission grants — compact, filterable chips */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">
                Direkt-Permissions{" "}
                <span className="font-normal text-muted-foreground">
                  ({data.permissions.length})
                </span>
              </CardTitle>
              <CardDescription>Einzeln gewährte Permissions</CardDescription>
            </div>
            {canGrantPermission && (
              <Button size="sm" onClick={() => setGrantPermOpen(true)}>
                <Plus aria-hidden />
                Permission gewähren
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {data.permissions.length === 0 ? (
              <EmptyRow text="Diesem Spieler wurden keine Permissions gewährt." />
            ) : (
              <>
                {data.permissions.length > 8 && (
                  <div className="relative max-w-xs">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <Input
                      className="h-9 pl-9"
                      placeholder="Permissions filtern …"
                      aria-label="Direkt-Permissions filtern"
                      value={permFilter}
                      onChange={(e) => setPermFilter(e.target.value)}
                    />
                  </div>
                )}
                {shownPermissions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Keine Treffer für „{permFilter.trim()}".
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {shownPermissions.map((grant) => {
                      const key = `perm:${grant.label}`;
                      return (
                        <DirectPermissionChip
                          key={key}
                          grant={grant}
                          canRevoke={canGrantPermission}
                          busy={revoking === key}
                          revokeDisabled={revoking !== null}
                          onRevoke={() => handleRevokePermission(grant)}
                        />
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* c) Effective permissions (read-only, derived) */}
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="text-base">Effektive Permissions</CardTitle>
              <CardDescription>
                Abgeleitet &amp; read-only — was dieser Spieler tatsächlich kann (
                {data.effectivePermissions.length}).
              </CardDescription>
            </div>
            {data.effectivePermissions.length > 12 && (
              <div className="relative max-w-[14rem]">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  className="h-9 pl-9"
                  placeholder="Filtern …"
                  aria-label="Effektive Permissions filtern"
                  value={effFilter}
                  onChange={(e) => setEffFilter(e.target.value)}
                />
              </div>
            )}
          </CardHeader>
          <CardContent>
            {data.effectivePermissions.length === 0 ? (
              <EmptyRow text="Keine effektiven Permissions." />
            ) : shownEffective.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Keine Treffer für „{effFilter.trim()}".
              </p>
            ) : (
              <div className="flex max-h-64 flex-wrap gap-1.5 overflow-y-auto">
                {shownEffective.map((node) => (
                  <Badge key={node} variant="secondary" className="font-mono">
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
    </TooltipProvider>
  );
}

function EmptyRow({ text }: { text: string }) {
  return <p className="text-sm text-muted-foreground">{text}</p>;
}

/** Compact removable chip for a direct permission grant; metadata in a tooltip. */
function DirectPermissionChip({
  grant,
  canRevoke,
  busy,
  revokeDisabled,
  onRevoke,
}: {
  grant: ActiveGrant;
  canRevoke: boolean;
  busy: boolean;
  revokeDisabled: boolean;
  onRevoke: () => void;
}) {
  const expiry = formatExpiry(grant.expiresAtEpochMilli);
  const temporary = grant.expiresAtEpochMilli !== null;
  const issuer = grant.issuedByName ?? grant.issuedBy;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border bg-muted/40 py-1 pl-2.5 text-xs",
            canRevoke ? "pr-1" : "pr-2.5",
            expiry.expired && "border-destructive/40",
          )}
        >
          <code className="break-all font-mono">{grant.label}</code>
          {temporary && (
            <Clock
              className={cn(
                "h-3 w-3 shrink-0",
                expiry.expired
                  ? "text-destructive"
                  : "text-amber-600 dark:text-amber-400",
              )}
              aria-hidden
            />
          )}
          {canRevoke && (
            <button
              type="button"
              onClick={onRevoke}
              disabled={revokeDisabled}
              aria-label={`${grant.label} widerrufen`}
              className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
              ) : (
                <X className="h-3 w-3" aria-hidden />
              )}
            </button>
          )}
        </span>
      </TooltipTrigger>
      <TooltipContent>
        <div className="space-y-0.5 text-xs">
          <div>{expiry.text}</div>
          <div>{issuer ? `von ${issuer}` : "vom System vergeben"}</div>
          {grant.reason && <div>Grund: {grant.reason}</div>}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

interface GrantRowProps {
  grant: ActiveGrant;
  busy: boolean;
  revokeDisabled: boolean;
  onRevoke: () => void;
  /** Show the revoke control at all (false = no grant.* permission). */
  canRevoke?: boolean;
  mono?: boolean;
  lockReason?: string | null;
}

function GrantRow({
  grant,
  busy,
  revokeDisabled,
  onRevoke,
  canRevoke = true,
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

      {canRevoke &&
        (lockReason ? (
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
        ))}
    </li>
  );
}
