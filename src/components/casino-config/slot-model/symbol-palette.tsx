"use client";

import { Plus, Sparkles, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { issuesFor, type SlotModelValidation } from "@/lib/casino/slot-model";
import type { SlotModelDraft } from "@/lib/casino/slot-model";

/** Next free symbol id (max + 1, or 1). */
function nextSymbolId(draft: SlotModelDraft): number {
  return draft.symbols.reduce((m, s) => Math.max(m, s.symbolId), 0) + 1;
}

/**
 * The model's symbols as editable rows (id, name, tier) plus the single wild
 * marker. The palette is the source of truth for which symbol ids exist; the reel
 * and paytable editors reference these. Field-level issues render inline.
 */
export function SymbolPalette({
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
  const setSymbols = (symbols: SlotModelDraft["symbols"]) =>
    onChange({ ...draft, symbols });

  const wildIssues = issuesFor(validation, "wild");

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-muted-foreground" aria-hidden />
          <h3 className="font-semibold">Symbole</h3>
          <span className="text-sm text-muted-foreground">
            ({draft.symbols.length})
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() =>
            setSymbols([
              ...draft.symbols,
              { symbolId: nextSymbolId(draft), name: "", tier: 0 },
            ])
          }
        >
          <Plus aria-hidden />
          Symbol
        </Button>
      </div>

      <div className="space-y-2">
        {draft.symbols.map((sym, i) => {
          const isWild = draft.wildSymbolId === sym.symbolId;
          const errs = issuesFor(validation, "symbol", i);
          return (
            <div
              key={i}
              className="grid grid-cols-[4.5rem_1fr_4.5rem_auto_auto] items-end gap-2 rounded-md border p-2"
            >
              <div className="space-y-1">
                <Label className="text-xs" htmlFor={`sym-id-${i}`}>
                  ID
                </Label>
                <Input
                  id={`sym-id-${i}`}
                  inputMode="numeric"
                  value={String(sym.symbolId)}
                  disabled={disabled}
                  onChange={(e) =>
                    setSymbols(
                      draft.symbols.map((s, j) =>
                        j === i
                          ? { ...s, symbolId: Number.parseInt(e.target.value, 10) || 0 }
                          : s,
                      ),
                    )
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs" htmlFor={`sym-name-${i}`}>
                  Name
                </Label>
                <Input
                  id={`sym-name-${i}`}
                  value={sym.name}
                  disabled={disabled}
                  onChange={(e) =>
                    setSymbols(
                      draft.symbols.map((s, j) =>
                        j === i ? { ...s, name: e.target.value } : s,
                      ),
                    )
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs" htmlFor={`sym-tier-${i}`}>
                  Tier
                </Label>
                <Input
                  id={`sym-tier-${i}`}
                  inputMode="numeric"
                  value={String(sym.tier)}
                  disabled={disabled}
                  onChange={(e) =>
                    setSymbols(
                      draft.symbols.map((s, j) =>
                        j === i
                          ? { ...s, tier: Number.parseInt(e.target.value, 10) || 0 }
                          : s,
                      ),
                    )
                  }
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant={isWild ? "default" : "outline"}
                disabled={disabled}
                aria-pressed={isWild}
                title="Als Wild-Symbol markieren"
                onClick={() =>
                  onChange({
                    ...draft,
                    wildSymbolId: isWild ? null : sym.symbolId,
                  })
                }
              >
                Wild
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                aria-label={`Symbol ${sym.name || sym.symbolId} entfernen`}
                onClick={() => {
                  const removedId = sym.symbolId;
                  setSymbolsWithWild(
                    draft,
                    onChange,
                    draft.symbols.filter((_, j) => j !== i),
                    removedId,
                  );
                }}
              >
                <Trash2 aria-hidden />
              </Button>

              {errs.length > 0 && (
                <p
                  role="alert"
                  className={cn("col-span-5 text-xs text-destructive")}
                >
                  {errs.map((e) => e.message).join(" ")}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {wildIssues.length > 0 && (
        <p role="alert" className="text-xs text-destructive">
          {wildIssues.map((e) => e.message).join(" ")}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Genau ein Symbol kann als <strong>Wild</strong> markiert werden (ersetzt in
        der Auswertung andere Symbole). Erneutes Klicken hebt die Markierung auf.
      </p>
    </section>
  );
}

/** Remove a symbol and clear the wild marker if it pointed at that symbol. */
function setSymbolsWithWild(
  draft: SlotModelDraft,
  onChange: (next: SlotModelDraft) => void,
  symbols: SlotModelDraft["symbols"],
  removedId: number,
) {
  onChange({
    ...draft,
    symbols,
    wildSymbolId: draft.wildSymbolId === removedId ? null : draft.wildSymbolId,
  });
}
