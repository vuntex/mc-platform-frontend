"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { badgeVariants } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

/**
 * A badge that reveals a short explanation on hover/focus. Self-contained: it
 * brings its own TooltipProvider so it works anywhere (server page, player tab,
 * isolated tests). Rendered as a <span> (badge styling via `badgeVariants`) so it
 * forwards a ref to the Radix tooltip trigger — the shadcn Badge is a <div> and
 * cannot.
 */
export function HelpBadge({
  label,
  help,
  variant = "default",
  ariaLabel,
}: {
  label: string;
  help: ReactNode;
  variant?: BadgeVariant;
  ariaLabel?: string;
}) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            className={cn(badgeVariants({ variant }), "cursor-help")}
            aria-label={ariaLabel ?? label}
            tabIndex={0}
          >
            {label}
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs text-xs leading-relaxed">
          {help}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
