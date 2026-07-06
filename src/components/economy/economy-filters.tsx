"use client";

import { useState } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  ECONOMY_EVENT_TYPES,
  type EconomyEventType,
} from "@/lib/api/economy-types";
import { EVENT_TYPE_LABELS } from "@/lib/economy/display";
import type { HistoryFilters } from "@/hooks/use-economy-history";

/** Radix Select can't hold an empty value, so "all" uses this sentinel. */
const ALL = "__all__";

export interface EconomyFiltersProps {
  value: HistoryFilters;
  onChange: (next: HistoryFilters) => void;
  /** Which controls to render. `source` is server-feed only. */
  fields?: { currency?: boolean; type?: boolean; source?: boolean };
  /** Known currency codes -> renders a Select; omitted -> a free-text input. */
  currencies?: string[];
}

/**
 * Currency / type / source filter controls. Callers choose which fields render
 * via `fields` (the player tab omits `source`, which the player-history endpoint
 * does not support). Type is a fixed enum Select; currency is a Select when known
 * codes are supplied, else free text; source is always free text (no
 * list-sources endpoint). Text inputs commit on blur/Enter to avoid refetching
 * on every keystroke.
 */
export function EconomyFilters({
  value,
  onChange,
  fields = { currency: true, type: true, source: true },
  currencies,
}: EconomyFiltersProps) {
  const [currencyText, setCurrencyText] = useState(value.currency ?? "");
  const [sourceText, setSourceText] = useState(value.source ?? "");

  const commitCurrency = () =>
    onChange({ ...value, currency: currencyText.trim() || undefined });
  const commitSource = () =>
    onChange({ ...value, source: sourceText.trim() || undefined });

  return (
    <div className="flex flex-wrap items-end gap-3">
      {fields.currency &&
        (currencies && currencies.length > 0 ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Währung</span>
            <Select
              value={value.currency ?? ALL}
              onValueChange={(v) =>
                onChange({ ...value, currency: v === ALL ? undefined : v })
              }
            >
              <SelectTrigger className="w-40" aria-label="Währung">
                <SelectValue placeholder="Alle Währungen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Alle Währungen</SelectItem>
                {currencies.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Währung</span>
            <Input
              className="w-40"
              placeholder="z. B. COINS"
              aria-label="Währung"
              value={currencyText}
              onChange={(e) => setCurrencyText(e.target.value)}
              onBlur={commitCurrency}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitCurrency();
              }}
            />
          </label>
        ))}

      {fields.type && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Typ</span>
          <Select
            value={value.type ?? ALL}
            onValueChange={(v) =>
              onChange({
                ...value,
                type: v === ALL ? undefined : (v as EconomyEventType),
              })
            }
          >
            <SelectTrigger className="w-48" aria-label="Typ">
              <SelectValue placeholder="Alle Typen" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Alle Typen</SelectItem>
              {ECONOMY_EVENT_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {EVENT_TYPE_LABELS[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      )}

      {fields.source && (
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Quelle</span>
          <Input
            className="w-48"
            placeholder="z. B. WEBSHOP"
            aria-label="Quelle"
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            onBlur={commitSource}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitSource();
            }}
          />
        </label>
      )}
    </div>
  );
}
