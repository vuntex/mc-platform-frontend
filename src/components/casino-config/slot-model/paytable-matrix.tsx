"use client";

import { Grid3x3 } from "lucide-react";

import { formatMultiplier } from "@/lib/casino/format";
import {
  issuesFor,
  type SlotModelDraft,
  type SlotModelValidation,
} from "@/lib/casino/slot-model";
import { NumberInput } from "@/components/casino-config/number-input";

/**
 * The paytable as a symbol × match-count matrix. A cell holds the multiplier in
 * hundredths (250 = 2,50×); empty means "no payout for that combination". Editing
 * a cell upserts/removes the matching `{symbolId, matchCount, multiplierHundredths}`
 * entry in place (order preserved). Match counts span 2..reels (left-to-right).
 */
export function PaytableMatrix({
  draft,
  onChange,
  validation,
  disabled,
}: {
  draft: SlotModelDraft;
  onChange: (next: SlotModelDraft) => void;
  validation: SlotModelValidation;
  disabled: boolean;
}) {
  const matchCounts = Array.from(
    { length: Math.max(0, draft.reels - 1) },
    (_, i) => i + 2,
  );

  const indexOf = (symbolId: number, matchCount: number) =>
    draft.paytable.findIndex(
      (p) => p.symbolId === symbolId && p.matchCount === matchCount,
    );

  const setCell = (symbolId: number, matchCount: number, text: string) => {
    const trimmed = text.trim();
    const idx = indexOf(symbolId, matchCount);
    if (trimmed === "") {
      if (idx < 0) return;
      onChange({
        ...draft,
        paytable: draft.paytable.filter((_, j) => j !== idx),
      });
      return;
    }
    const n = Number.parseInt(trimmed, 10);
    if (Number.isNaN(n)) return;
    if (idx >= 0) {
      onChange({
        ...draft,
        paytable: draft.paytable.map((p, j) =>
          j === idx ? { ...p, multiplierHundredths: n } : p,
        ),
      });
    } else {
      onChange({
        ...draft,
        paytable: [
          ...draft.paytable,
          { symbolId, matchCount, multiplierHundredths: n },
        ],
      });
    }
  };

  const generalIssues = issuesFor(validation, "paytable").filter(
    (i) => i.index === undefined,
  );

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Grid3x3 className="h-4 w-4 text-muted-foreground" aria-hidden />
        <h3 className="font-semibold">Auszahlungstabelle</h3>
        <span className="text-sm text-muted-foreground">
          Multiplikator in Hundertstel (250 = 2,50×)
        </span>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/40">
              <th className="px-3 py-2 text-left font-medium">Symbol</th>
              {matchCounts.map((mc) => (
                <th key={mc} className="px-3 py-2 text-left font-medium">
                  {mc} gleiche
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {draft.symbols.map((sym) => (
              <tr key={sym.symbolId} className="border-b last:border-0">
                <td className="whitespace-nowrap px-3 py-2 font-medium">
                  {sym.name || `#${sym.symbolId}`}
                </td>
                {matchCounts.map((mc) => {
                  const idx = indexOf(sym.symbolId, mc);
                  const entry = idx >= 0 ? draft.paytable[idx] : undefined;
                  const errs = idx >= 0 ? issuesFor(validation, "paytable", idx) : [];
                  return (
                    <td key={mc} className="px-3 py-2">
                      <NumberInput
                        className={`h-8 w-24 ${errs.length ? "border-destructive" : ""}`}
                        placeholder="—"
                        value={
                          entry ? String(entry.multiplierHundredths) : ""
                        }
                        disabled={disabled}
                        aria-invalid={errs.length ? true : undefined}
                        aria-label={`${sym.name || sym.symbolId}, ${mc} gleiche`}
                        onValueChange={(raw) =>
                          setCell(sym.symbolId, mc, raw)
                        }
                      />
                      {entry && (
                        <div className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
                          {formatMultiplier(entry.multiplierHundredths)}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {generalIssues.length > 0 && (
        <p role="alert" className="text-xs text-destructive">
          {generalIssues.map((e) => e.message).join(" ")}
        </p>
      )}
    </section>
  );
}
