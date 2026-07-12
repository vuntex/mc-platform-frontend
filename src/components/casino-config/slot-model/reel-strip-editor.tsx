"use client";

import { ArrowDown, ArrowUp, Rows3, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  issuesFor,
  symbolLabel,
  type SlotModelDraft,
  type SlotModelValidation,
} from "@/lib/casino/slot-model";

/**
 * The reel strips as structured, editable columns — one column per reel. Each
 * strip is an ordered list of symbol chips (the full sequence the reel spins); the
 * top `rows` cells form the visible window. Symbols are appended from the palette
 * chips, removed with ✕, and reordered with ↑/↓ — no raw CSV. Long strips scroll.
 */
export function ReelStripEditor({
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
  const setReel = (r: number, strip: number[]) =>
    onChange({
      ...draft,
      reelStrips: draft.reelStrips.map((s, j) => (j === r ? strip : s)),
    });

  const move = (r: number, pos: number, dir: -1 | 1) => {
    const strip = [...draft.reelStrips[r]];
    const to = pos + dir;
    if (to < 0 || to >= strip.length) return;
    [strip[pos], strip[to]] = [strip[to], strip[pos]];
    setReel(r, strip);
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Rows3 className="h-4 w-4 text-muted-foreground" aria-hidden />
        <h3 className="font-semibold">Walzen-Streifen</h3>
        <span className="text-sm text-muted-foreground">
          {draft.reels} Walzen · {draft.rows} sichtbare Reihen
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="flex gap-3 pb-2">
          {draft.reelStrips.map((strip, r) => {
            const errs = issuesFor(validation, "reel", r);
            return (
              <div
                key={r}
                className="flex w-48 shrink-0 flex-col rounded-lg border"
              >
                <div className="border-b bg-muted/40 px-3 py-2 text-sm font-medium">
                  Walze {r + 1}
                  <span className="ml-1 text-xs text-muted-foreground">
                    ({strip.length})
                  </span>
                </div>

                <ol className="max-h-64 space-y-1 overflow-y-auto p-2">
                  {strip.map((symbolId, pos) => (
                    <li
                      key={pos}
                      className={`flex items-center justify-between gap-1 rounded border px-2 py-1 text-sm ${
                        pos < draft.rows
                          ? "border-primary/40 bg-primary/5"
                          : "border-transparent bg-muted/40"
                      }`}
                      title={pos < draft.rows ? "Sichtbare Reihe" : undefined}
                    >
                      <span className="truncate">
                        {symbolLabel(draft.symbols, symbolId)}
                      </span>
                      <span className="flex shrink-0 items-center">
                        <button
                          type="button"
                          className="rounded p-0.5 hover:bg-accent disabled:opacity-30"
                          disabled={disabled || pos === 0}
                          aria-label="Nach oben"
                          onClick={() => move(r, pos, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="rounded p-0.5 hover:bg-accent disabled:opacity-30"
                          disabled={disabled || pos === strip.length - 1}
                          aria-label="Nach unten"
                          onClick={() => move(r, pos, 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="rounded p-0.5 text-destructive hover:bg-destructive/10 disabled:opacity-30"
                          disabled={disabled}
                          aria-label="Entfernen"
                          onClick={() =>
                            setReel(
                              r,
                              strip.filter((_, k) => k !== pos),
                            )
                          }
                        >
                          <X className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </span>
                    </li>
                  ))}
                  {strip.length === 0 && (
                    <li className="rounded border border-dashed px-2 py-3 text-center text-xs text-muted-foreground">
                      leer
                    </li>
                  )}
                </ol>

                <div className="border-t p-2">
                  <div className="mb-1 text-xs text-muted-foreground">
                    Symbol anhängen
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {draft.symbols.map((sym) => (
                      <Button
                        key={sym.symbolId}
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-6 px-1.5 text-xs"
                        disabled={disabled}
                        onClick={() => setReel(r, [...strip, sym.symbolId])}
                      >
                        + {sym.name || `#${sym.symbolId}`}
                      </Button>
                    ))}
                  </div>
                </div>

                {errs.length > 0 && (
                  <p role="alert" className="px-2 pb-2 text-xs text-destructive">
                    {errs.map((e) => e.message).join(" ")}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Hervorgehobene Chips sind die <strong>sichtbaren</strong> obersten{" "}
        {draft.rows} Positionen. Der Streifen bestimmt Häufigkeiten und damit den
        House Edge – Änderungen durchlaufen beim Speichern die RTP-Simulation.
      </p>
    </section>
  );
}
