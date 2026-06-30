"use client";

import { fromPickerHex, isValidAdventureHex, toSwatchHex } from "@/lib/color";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ColorFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/**
 * Adventure-hex colour field: validated text input (&#RRGGBB / <#RRGGBB>) plus a
 * live swatch and a native colour picker that writes back as <#RRGGBB>. Empty is
 * allowed (no colour). The authoritative format check is the backend's.
 */
export function ColorField({
  id,
  label,
  value,
  onChange,
  disabled,
}: ColorFieldProps) {
  const swatch = toSwatchHex(value);
  const trimmed = value.trim();
  const invalid = trimmed.length > 0 && !isValidAdventureHex(trimmed);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <span
          className="h-9 w-9 shrink-0 rounded-md border"
          style={swatch ? { backgroundColor: swatch } : undefined}
          aria-hidden
          title={swatch ?? "keine Farbe"}
        />
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="<#RRGGBB> oder &#RRGGBB"
          disabled={disabled}
          aria-invalid={invalid}
          className={invalid ? "border-destructive" : undefined}
        />
        <input
          type="color"
          aria-label={`${label} – Farbwähler`}
          value={swatch ?? "#ffffff"}
          onChange={(e) => onChange(fromPickerHex(e.target.value))}
          disabled={disabled}
          className="h-9 w-10 shrink-0 cursor-pointer rounded-md border bg-background"
        />
      </div>
      {invalid && (
        <p className="text-xs text-destructive">
          Erwartetes Format: <code>&#RRGGBB</code> oder <code>&lt;#RRGGBB&gt;</code>.
        </p>
      )}
    </div>
  );
}
