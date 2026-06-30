"use client";

import { useMemo } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ICON_TYPES = [
  { value: "material", label: "Material" },
  { value: "head-texture", label: "Head (Texture)" },
  { value: "head-player", label: "Head (Player)" },
] as const;

type IconType = (typeof ICON_TYPES)[number]["value"];

const KNOWN_TYPES = ICON_TYPES.map((t) => t.value) as readonly string[];

interface IconFieldProps {
  id: string;
  label: string;
  /** Raw "<type>:<payload>" string or null. */
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
}

/**
 * Editor for an opaque, plugin-interpreted icon reference "<type>:<payload>".
 * Type picker + payload field; no image preview (icons are plugin-rendered).
 * Empty payload -> null (no icon).
 */
export function IconField({
  id,
  label,
  value,
  onChange,
  disabled,
}: IconFieldProps) {
  const { type, payload } = useMemo(() => parseIcon(value), [value]);

  function emit(nextType: IconType, nextPayload: string) {
    const trimmed = nextPayload.trim();
    onChange(trimmed ? `${nextType}:${trimmed}` : null);
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Select
          value={type}
          onValueChange={(v) => emit(v as IconType, payload)}
          disabled={disabled}
        >
          <SelectTrigger className="w-44 shrink-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ICON_TYPES.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          id={id}
          value={payload}
          onChange={(e) => emit(type, e.target.value)}
          placeholder="Payload (z. B. DIAMOND_SWORD)"
          disabled={disabled}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Format: <code>&lt;type&gt;:&lt;payload&gt;</code> — wird vom Plugin
        interpretiert, keine Vorschau.
      </p>
    </div>
  );
}

function parseIcon(value: string | null): { type: IconType; payload: string } {
  if (!value) return { type: "material", payload: "" };
  const idx = value.indexOf(":");
  if (idx === -1) return { type: "material", payload: value };
  const rawType = value.slice(0, idx);
  const payload = value.slice(idx + 1);
  const type = (KNOWN_TYPES.includes(rawType) ? rawType : "material") as IconType;
  return { type, payload };
}
