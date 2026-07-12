"use client";

import { forwardRef, useState, type ComponentPropsWithoutRef } from "react";

import { Input } from "@/components/ui/input";

/**
 * Group an integer string with de-DE thousands separators (100000 -> "100.000").
 * String-based (no Number cast) so it never loses precision on BIGINT-scale chip
 * values. Non-numeric input is returned unchanged.
 */
export function groupNumber(raw: string): string {
  const s = String(raw).trim();
  if (s === "") return "";
  const neg = s.startsWith("-");
  let digits = s.replace(/\D/g, "");
  if (digits === "") return s;
  digits = digits.replace(/^0+(?=\d)/, ""); // drop leading zeros
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return (neg ? "-" : "") + grouped;
}

type NumberInputProps = Omit<
  ComponentPropsWithoutRef<typeof Input>,
  "value" | "onChange" | "type"
> & {
  /** Raw value (digits, no separators). */
  value: string;
  /** Called with the raw value (separators stripped) on every edit. */
  onValueChange: (raw: string) => void;
  /** Show de-DE thousands grouping when not focused (default true). */
  grouping?: boolean;
};

/**
 * A numeric text input that shows de-DE thousands grouping (100.000) while at
 * rest and the plain digits while focused, so editing stays simple and the caret
 * never jumps. The parent always sees the raw, separator-free string.
 */
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  function NumberInput(
    { value, onValueChange, grouping = true, inputMode = "numeric", ...rest },
    ref,
  ) {
    const [focused, setFocused] = useState(false);
    const display = grouping && !focused ? groupNumber(value) : value;
    return (
      <Input
        ref={ref}
        inputMode={inputMode}
        {...rest}
        value={display}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) =>
          // Only strip "." when it is our thousands separator (grouping on);
          // otherwise "." is a decimal point and must be preserved.
          onValueChange(
            grouping ? e.target.value.replace(/\./g, "") : e.target.value,
          )
        }
      />
    );
  },
);
