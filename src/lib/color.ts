/**
 * Adventure-hex colour handling for the role colour fields. Accepted formats:
 *   &#RRGGBB     (legacy-ampersand hex)
 *   <#RRGGBB>    (MiniMessage tag)
 * A bare #RRGGBB is tolerated for the swatch but is NOT a valid stored value.
 */

const ADVENTURE_HEX = /^(?:&#|<#)([0-9a-fA-F]{6})>?$/;
const ANY_HEX = /#([0-9a-fA-F]{6})/;

/** True for a syntactically valid Adventure-hex value (&#RRGGBB or <#RRGGBB>). */
export function isValidAdventureHex(value: string): boolean {
  return ADVENTURE_HEX.test(value.trim());
}

/** Extract a CSS-renderable "#RRGGBB" for the swatch, or null if none found. */
export function toSwatchHex(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = ANY_HEX.exec(value);
  return match ? `#${match[1]}` : null;
}

/** Wrap a raw "#RRGGBB" (e.g. from a native colour picker) as MiniMessage "<#RRGGBB>". */
export function fromPickerHex(hex: string): string {
  const match = ANY_HEX.exec(hex);
  return match ? `<#${match[1]}>` : hex;
}
