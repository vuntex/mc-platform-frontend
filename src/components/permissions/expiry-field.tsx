"use client";

import { useState } from "react";

import {
  customDurationToSeconds,
  DURATION_PRESETS,
  type DurationUnit,
} from "@/lib/expiry";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const PERMANENT = "permanent";
const CUSTOM = "custom";

interface ExpiryFieldProps {
  /** Reports the chosen duration in seconds; null = permanent. */
  onChange: (expiresInSeconds: number | null) => void;
  disabled?: boolean;
}

/**
 * INPUT side of expiry handling: "Permanent | Dauer wählen" -> expiresInSeconds.
 * Presets (1d/7d/30d) + a custom value/unit. Output is always seconds or null.
 */
export function ExpiryField({ onChange, disabled }: ExpiryFieldProps) {
  const [mode, setMode] = useState<string>(PERMANENT);
  const [customValue, setCustomValue] = useState("");
  const [customUnit, setCustomUnit] = useState<DurationUnit>("days");

  function recompute(
    nextMode: string,
    nextValue: string,
    nextUnit: DurationUnit,
  ) {
    if (nextMode === PERMANENT) return onChange(null);
    if (nextMode === CUSTOM) {
      return onChange(customDurationToSeconds(Number(nextValue), nextUnit));
    }
    onChange(Number(nextMode)); // preset value is already seconds
  }

  return (
    <div className="space-y-2">
      <Label>Ablauf</Label>
      <Select
        value={mode}
        onValueChange={(v) => {
          setMode(v);
          recompute(v, customValue, customUnit);
        }}
        disabled={disabled}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={PERMANENT}>Permanent</SelectItem>
          {DURATION_PRESETS.map((p) => (
            <SelectItem key={p.seconds} value={String(p.seconds)}>
              {p.label}
            </SelectItem>
          ))}
          <SelectItem value={CUSTOM}>Benutzerdefiniert …</SelectItem>
        </SelectContent>
      </Select>

      {mode === CUSTOM && (
        <div className="flex gap-2">
          <Input
            type="number"
            min={1}
            value={customValue}
            onChange={(e) => {
              setCustomValue(e.target.value);
              recompute(CUSTOM, e.target.value, customUnit);
            }}
            placeholder="Anzahl"
            disabled={disabled}
          />
          <Select
            value={customUnit}
            onValueChange={(v) => {
              const unit = v as DurationUnit;
              setCustomUnit(unit);
              recompute(CUSTOM, customValue, unit);
            }}
            disabled={disabled}
          >
            <SelectTrigger className="w-36 shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="minutes">Minuten</SelectItem>
              <SelectItem value="hours">Stunden</SelectItem>
              <SelectItem value="days">Tage</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}
