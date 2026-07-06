/**
 * Canonical link to a player's profile. The name is carried as an optimistic
 * ?name= hint so the header renders instantly; the profile page verifies it
 * against the backend (uuid->name) before trusting it.
 */
export function playerHref(uuid: string, name: string | null): string {
  const query = new URLSearchParams(name ? { name } : {}).toString();
  return `/players/${uuid}${query ? `?${query}` : ""}`;
}
