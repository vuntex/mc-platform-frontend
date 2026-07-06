"use client";

import { useState } from "react";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export interface TransactionSearchProps {
  /** Called with the trimmed transaction id to open its detail page. */
  onOpen: (transactionId: string) => void;
}

/** Look up a transaction by id and open its detail page (FR-013). */
export function TransactionSearch({ onOpen }: TransactionSearchProps) {
  const [value, setValue] = useState("");

  const submit = () => {
    const id = value.trim();
    if (id) onOpen(id);
  };

  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-muted-foreground">Transaktion suchen</span>
        <Input
          className="w-64"
          placeholder="Transaktions-ID"
          aria-label="Transaktions-ID"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      <Button type="submit" variant="secondary">
        <Search aria-hidden />
        Öffnen
      </Button>
    </form>
  );
}
