"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

import { cn } from "@/lib/utils";

interface CopyChipProps {
  /** The full value copied to the clipboard. */
  value: string;
  /** Optional shortened display text (defaults to the full value). */
  display?: string;
  /** Accessible action label. */
  label?: string;
  className?: string;
}

/**
 * A compact pill that shows a (possibly shortened) value and copies the full
 * value on click, with a brief "copied" confirmation. The full value is in the
 * native tooltip.
 */
export function CopyChip({ value, display, label = "Kopieren", className }: CopyChipProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable — ignore
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={value}
      aria-label={`${label}: ${value}`}
      className={cn(
        "group inline-flex max-w-full items-center gap-1.5 rounded-full border bg-muted/50 px-2.5 py-1 font-mono text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
        className,
      )}
    >
      <span className="truncate">{display ?? value}</span>
      {copied ? (
        <Check className="h-3 w-3 shrink-0 text-brand" aria-hidden />
      ) : (
        <Copy
          className="h-3 w-3 shrink-0 opacity-50 transition-opacity group-hover:opacity-100"
          aria-hidden
        />
      )}
    </button>
  );
}

/** Shorten a UUID to a recognizable head…tail form (e.g. "57a89a6b…a4da37"). */
export function shortenUuid(uuid: string): string {
  return uuid.length > 18 ? `${uuid.slice(0, 8)}…${uuid.slice(-6)}` : uuid;
}
