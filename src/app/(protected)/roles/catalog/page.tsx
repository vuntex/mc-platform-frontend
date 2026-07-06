"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldX,
  X,
} from "lucide-react";

import {
  addRolePermission,
  getRole,
  removeRolePermission,
} from "@/lib/api/permission";
import { describeApiError, getStatus, isForbidden } from "@/lib/api/errors";
import { canDelegate } from "@/lib/permissions";
import { PERMISSION_ROLE_EDIT } from "@/lib/config";
import { useAuth } from "@/auth/auth-context";
import { usePermissionCatalog } from "@/hooks/use-permission-catalog";
import type { RoleResponse } from "@/lib/api/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FullScreenLoader } from "@/components/full-screen-loader";
import { PermissionCatalogView } from "@/components/permissions/permission-catalog-view";

type RoleStatus = "idle" | "loading" | "ready" | "forbidden" | "notfound" | "error";

/** Compact, filterable chip cloud of ALL current permissions — scales to many. */
function ActivePermissions({
  permissions,
  onRemove,
  busy,
  pending,
}: {
  permissions: string[];
  /** Omit to render read-only chips (no remove buttons). */
  onRemove?: (permission: string) => void;
  busy?: boolean;
  pending?: string | null;
}) {
  const [filter, setFilter] = useState("");
  const f = filter.trim().toLowerCase();
  const shown = [
    ...(f ? permissions.filter((p) => p.toLowerCase().includes(f)) : permissions),
  ].sort();

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">
          Aktuelle Permissions{" "}
          <span className="font-normal text-muted-foreground">
            ({permissions.length})
          </span>
        </h2>
        {permissions.length > 8 && (
          <div className="relative w-56">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              className="h-9 pl-9"
              placeholder="Filtern …"
              aria-label="Aktuelle Permissions filtern"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
        )}
      </div>

      {permissions.length === 0 ? (
        <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          Diese Rolle hat noch keine eigenen Permissions.
        </p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Keine Treffer für „{filter.trim()}".
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {shown.map((p) => (
            <span
              key={p}
              className="inline-flex items-center gap-1 rounded-full border bg-muted/40 py-0.5 pl-2.5 text-xs data-[removable=true]:pr-1 [&:not([data-removable=true])]:pr-2.5"
              data-removable={onRemove ? "true" : "false"}
            >
              <code className="break-all">{p}</code>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(p)}
                  disabled={busy}
                  aria-label={`${p} entfernen`}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                >
                  {pending === p ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
                  ) : (
                    <X className="h-3 w-3" aria-hidden />
                  )}
                </button>
              )}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

/** Free-text add for native / in-game permission nodes (not in the catalog). */
function NativeAddForm({
  canAdd,
  onAdd,
  busy,
}: {
  canAdd: (permission: string) => boolean;
  onAdd: (permission: string) => void;
  busy: boolean;
}) {
  const [value, setValue] = useState("");
  const trimmed = value.trim();
  const addable = trimmed ? canAdd(trimmed) : true;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!trimmed || !addable) return;
    onAdd(trimmed);
    setValue("");
  }

  return (
    <section className="space-y-2">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">
          Native / Ingame-Permission hinzufügen
        </h2>
        <p className="text-sm text-muted-foreground">
          Beliebige Nodes außerhalb des Webinterface-Katalogs (z. B.{" "}
          <code>essentials.fly</code> oder <code>worldedit.*</code>). Wildcards
          nur mit eigenem <code>*</code>.
        </p>
      </div>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="z. B. essentials.fly oder worldedit.*"
          disabled={busy}
          aria-label="Native Permission"
        />
        <Button
          type="submit"
          disabled={busy || !trimmed || !addable}
          title={
            addable
              ? undefined
              : "Du hältst diese Permission nicht selbst — der Server würde die Vergabe ablehnen."
          }
        >
          <Plus aria-hidden />
          Hinzufügen
        </Button>
      </form>
      {trimmed && !addable && (
        <p className="text-xs text-muted-foreground">
          Du hältst <code>{trimmed}</code> nicht selbst. Wildcards (
          <code>x.*</code> / <code>*</code>) kannst du nur vergeben, wenn du
          selbst <code>*</code> besitzt.
        </p>
      )}
    </section>
  );
}

function CatalogInner() {
  const searchParams = useSearchParams();
  const roleIdParam = searchParams.get("role");
  const roleId =
    roleIdParam && !Number.isNaN(Number(roleIdParam)) ? Number(roleIdParam) : null;
  const scoped = roleId != null;

  const { me, can } = useAuth();
  const canEditRole = can(PERMISSION_ROLE_EDIT);
  const {
    catalog,
    status: catalogStatus,
    error: catalogError,
    reload: reloadCatalog,
  } = usePermissionCatalog();

  const [role, setRole] = useState<RoleResponse | null>(null);
  const [roleStatus, setRoleStatus] = useState<RoleStatus>(
    scoped ? "loading" : "idle",
  );
  const [roleError, setRoleError] = useState<string | null>(null);
  const [mutError, setMutError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const loadRole = useCallback(async () => {
    if (roleId == null) {
      setRoleStatus("idle");
      return;
    }
    setRoleStatus("loading");
    setRoleError(null);
    try {
      setRole(await getRole(roleId));
      setRoleStatus("ready");
    } catch (err) {
      if (getStatus(err) === 404) setRoleStatus("notfound");
      else if (isForbidden(err)) setRoleStatus("forbidden");
      else {
        setRoleError(describeApiError(err, "Rolle konnte nicht geladen werden."));
        setRoleStatus("error");
      }
    }
  }, [roleId]);

  useEffect(() => {
    void loadRole();
  }, [loadRole]);

  const total = useMemo(
    () => catalog?.groups.reduce((s, g) => s + g.permissions.length, 0) ?? 0,
    [catalog],
  );

  async function mutate(key: string, fn: () => Promise<RoleResponse>) {
    setMutError(null);
    setPending(key);
    try {
      setRole(await fn());
    } catch (err) {
      setMutError(describeApiError(err, "Aktion fehlgeschlagen."));
    } finally {
      setPending(null);
    }
  }

  const title =
    scoped && role
      ? `Permissions: ${role.displayName || role.name}`
      : "Permission-Katalog";
  const roleReady = scoped && roleStatus === "ready" && role !== null;
  const interactive = roleReady && canEditRole;

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={scoped && role ? `/roles/${role.id}` : "/roles"}>
          <ArrowLeft aria-hidden />
          {scoped && role ? role.displayName || role.name : "Rollen"}
        </Link>
      </Button>

      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-sm text-muted-foreground">
          {interactive
            ? "Native Permissions oben frei verwalten, Webinterface-Rechte unten aus dem Katalog."
            : "Alle Berechtigungen des Webinterfaces – nach Thema gruppiert und beschrieben."}
          {catalogStatus === "ready" && total > 0 ? ` (${total} im Katalog)` : ""}
        </p>
      </header>

      {scoped && roleStatus === "forbidden" && (
        <Alert>
          <ShieldX className="h-4 w-4" />
          <AlertTitle>Kein Zugriff auf diese Rolle</AlertTitle>
          <AlertDescription>Dafür reicht dein Rang nicht.</AlertDescription>
        </Alert>
      )}
      {scoped && roleStatus === "notfound" && (
        <Alert variant="destructive">
          <AlertTitle>Rolle nicht gefunden</AlertTitle>
          <AlertDescription>Diese Rolle existiert nicht (mehr).</AlertDescription>
        </Alert>
      )}
      {scoped && roleStatus === "error" && (
        <Alert variant="destructive">
          <AlertTitle>Fehler</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            <span>{roleError}</span>
            <Button variant="outline" size="sm" onClick={() => void loadRole()}>
              <RefreshCw aria-hidden />
              Erneut versuchen
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {catalogStatus === "loading" && (
        <div className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Wird geladen …
        </div>
      )}
      {catalogStatus === "forbidden" && (
        <Alert>
          <ShieldX className="h-4 w-4" />
          <AlertTitle>Keine Berechtigung</AlertTitle>
          <AlertDescription>
            Dir fehlt <code>permission.read</code>, um den Katalog zu sehen.
          </AlertDescription>
        </Alert>
      )}
      {catalogStatus === "error" && (
        <Alert variant="destructive">
          <AlertTitle>Fehler beim Laden</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <span>{catalogError}</span>
            <Button variant="outline" size="sm" onClick={() => void reloadCatalog()}>
              <RefreshCw aria-hidden />
              Erneut versuchen
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {mutError && (
        <Alert variant="destructive">
          <AlertDescription>{mutError}</AlertDescription>
        </Alert>
      )}

      {catalogStatus === "ready" && catalog && (
        <>
          {scoped && roleStatus === "loading" && (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Rolle wird geladen …
            </div>
          )}

          {roleReady &&
            role &&
            (interactive ? (
              <>
                <ActivePermissions
                  permissions={role.permissions}
                  onRemove={(k) =>
                    void mutate(k, () => removeRolePermission(role.id, k))
                  }
                  busy={pending !== null}
                  pending={pending}
                />
                <NativeAddForm
                  canAdd={(k) => canDelegate(me?.permissions, k)}
                  onAdd={(k) =>
                    void mutate(k, () => addRolePermission(role.id, k))
                  }
                  busy={pending !== null}
                />
              </>
            ) : (
              // Role visible but no edit permission → read-only chips.
              <ActivePermissions permissions={role.permissions} />
            ))}

          {(catalogStatus === "ready") && (
            <section className="space-y-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight">
                  Webinterface-Permissions
                </h2>
                <p className="text-sm text-muted-foreground">
                  Aus dem Katalog – nach Thema gruppiert.
                  {interactive ? " Aktive Rechte sind markiert." : ""}
                </p>
              </div>

              <div className="relative max-w-sm">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  className="pl-9"
                  placeholder="Katalog durchsuchen …"
                  aria-label="Katalog durchsuchen"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              {interactive && role ? (
                <PermissionCatalogView
                  catalog={catalog}
                  query={query}
                  active={role.permissions}
                  onAdd={(k) =>
                    void mutate(k, () => addRolePermission(role.id, k))
                  }
                  onRemove={(k) =>
                    void mutate(k, () => removeRolePermission(role.id, k))
                  }
                  canAdd={(k) => canDelegate(me?.permissions, k)}
                  busy={pending !== null}
                  pending={pending}
                  autoOpenActive={false}
                />
              ) : (
                <PermissionCatalogView
                  catalog={catalog}
                  query={query}
                  active={roleReady && role ? role.permissions : undefined}
                />
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default function PermissionCatalogPage() {
  // useSearchParams requires a Suspense boundary in the App Router.
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <CatalogInner />
    </Suspense>
  );
}
