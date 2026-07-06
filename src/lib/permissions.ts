/**
 * Best-effort client-side permission check for UX gating only. The backend's
 * 403 is always the authoritative answer — never rely on this for security.
 *
 * Matching rules (mirrors a typical node resolver):
 *   - "*" grants everything.
 *   - an exact node matches itself.
 *   - a trailing "*" wildcard ("a.b.*") matches any node under that prefix.
 */
export function hasPermission(
  owned: readonly string[] | undefined,
  required: string,
): boolean {
  if (!owned || owned.length === 0) return false;

  for (const node of owned) {
    if (node === "*" || node === required) return true;
    if (node.endsWith(".*")) {
      const prefix = node.slice(0, -1); // keep the trailing dot: "a.b."
      if (required.startsWith(prefix)) return true;
    }
  }
  return false;
}

/** True when `permission` is a wildcard node ("*" or "a.b.*"). */
export function isWildcardPermission(permission: string): boolean {
  return permission === "*" || permission.endsWith(".*");
}

/**
 * Can the acting user DELEGATE `permission` (grant it to a role/player)? UX-gating
 * only — the backend is authoritative and may still answer `authority_ceiling`.
 *
 * Rules (PERMISSION_API.md §1): you may only delegate permissions you hold; a
 * wildcard ("x.*" / "*") may only be delegated if you hold "*" yourself.
 */
export function canDelegate(
  owned: readonly string[] | undefined,
  permission: string,
): boolean {
  if (!owned || owned.length === 0) return false;
  if (owned.includes("*")) return true;
  if (isWildcardPermission(permission)) return false; // wildcards need own "*"
  return hasPermission(owned, permission);
}
