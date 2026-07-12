"use client";

import { Plus, Trash2, Waypoints } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  issuesFor,
  type SlotModelDraft,
  type SlotModelValidation,
} from "@/lib/casino/slot-model";

/**
 * The paylines as clickable `reels × rows` grids — one selected cell per reel
 * column defines the row the line passes through on that reel (0 = top). No raw
 * row-index CSV. Add/remove whole lines; each line is validated to have exactly one
 * cell per reel within range.
 */
export function PaylineGrid({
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
  const rowsRange = Array.from({ length: draft.rows }, (_, i) => i);
  const reelsRange = Array.from({ length: draft.reels }, (_, i) => i);

  const setCell = (line: number, reel: number, row: number) =>
    onChange({
      ...draft,
      paylines: draft.paylines.map((l, j) =>
        j === line ? l.map((cur, r) => (r === reel ? row : cur)) : l,
      ),
    });

  const addLine = () =>
    onChange({
      ...draft,
      paylines: [...draft.paylines, reelsRange.map(() => 0)],
    });

  const removeLine = (line: number) =>
    onChange({
      ...draft,
      paylines: draft.paylines.filter((_, j) => j !== line),
    });

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Waypoints className="h-4 w-4 text-muted-foreground" aria-hidden />
          <h3 className="font-semibold">Gewinnlinien</h3>
          <span className="text-sm text-muted-foreground">
            ({draft.paylines.length})
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={addLine}
        >
          <Plus aria-hidden />
          Linie
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {draft.paylines.map((line, l) => {
          const errs = issuesFor(validation, "payline", l);
          return (
            <div key={l} className="rounded-lg border p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium">Linie {l + 1}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={disabled}
                  aria-label={`Linie ${l + 1} entfernen`}
                  onClick={() => removeLine(l)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>

              <div
                className="grid gap-1"
                style={{
                  gridTemplateColumns: `repeat(${draft.reels}, minmax(0, 1fr))`,
                }}
                role="grid"
                aria-label={`Gewinnlinie ${l + 1}`}
              >
                {rowsRange.map((row) =>
                  reelsRange.map((reel) => {
                    const selected = line[reel] === row;
                    return (
                      <button
                        key={`${row}-${reel}`}
                        type="button"
                        role="gridcell"
                        aria-selected={selected}
                        disabled={disabled}
                        className={`aspect-square rounded border text-xs transition-colors ${
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-muted/30 hover:bg-accent"
                        }`}
                        title={`Walze ${reel + 1}, Reihe ${row + 1}`}
                        onClick={() => setCell(l, reel, row)}
                      >
                        {selected ? "●" : ""}
                      </button>
                    );
                  }),
                )}
              </div>

              {errs.length > 0 && (
                <p role="alert" className="mt-2 text-xs text-destructive">
                  {errs.map((e) => e.message).join(" ")}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Jede Spalte = eine Walze; wähle die Reihe (oben = 0), durch die die Linie
        läuft. Die Auswertung erfolgt links-nach-rechts.
      </p>
    </section>
  );
}
