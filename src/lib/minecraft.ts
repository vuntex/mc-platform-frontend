/**
 * Minecraft identity helpers.
 *
 * The `?name=` query param on player routes is a display-only, optimistic hint —
 * the UUID in the path is the real key. Since the param is user-controllable, we
 * only trust it when it's a syntactically valid Minecraft (Java) username, so
 * junk / injection-shaped values never reach the UI or the "recently viewed"
 * list. This does NOT verify the name actually belongs to the UUID — that would
 * require a backend uuid->name lookup.
 */

/** Java-edition username rule: 3–16 chars, letters/digits/underscore only. */
const MINECRAFT_NAME = /^[A-Za-z0-9_]{3,16}$/;

/** True for a syntactically valid Minecraft username. */
export function isValidMinecraftName(
  name: string | null | undefined,
): name is string {
  return typeof name === "string" && MINECRAFT_NAME.test(name);
}
