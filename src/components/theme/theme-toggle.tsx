"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Light/dark toggle. The actual class is set pre-hydration by the inline script
 * in the root layout (no flash); this just reflects and flips it, persisting the
 * choice to localStorage (theme preference is non-sensitive).
 */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // ignore storage errors (private mode etc.)
    }
  }

  return (
    <Button
      variant="ghost"
      className="w-full justify-start"
      onClick={toggle}
      // Stable label until mounted to avoid a hydration mismatch.
      suppressHydrationWarning
    >
      {mounted && dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
      {mounted ? (dark ? "Heller Modus" : "Dunkler Modus") : "Design"}
    </Button>
  );
}
