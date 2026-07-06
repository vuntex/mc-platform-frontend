"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2, RefreshCw, SearchX, ShieldX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useTransaction } from "@/hooks/use-transaction";
import { TransactionDetail } from "@/components/economy/transaction-detail";

export default function TransactionDetailPage() {
  const { transactionId } = useParams<{ transactionId: string }>();
  const { transaction, status, error, reload } = useTransaction(transactionId);

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/economy">
          <ArrowLeft aria-hidden />
          Wirtschaft
        </Link>
      </Button>

      {status === "loading" && (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Wird geladen …
        </div>
      )}

      {status === "notfound" && (
        <Alert>
          <SearchX className="h-4 w-4" />
          <AlertTitle>Transaktion nicht gefunden</AlertTitle>
          <AlertDescription>
            Zur ID <code className="break-all">{transactionId}</code> gibt es
            keine Transaktion.
          </AlertDescription>
        </Alert>
      )}

      {status === "forbidden" && (
        <Alert>
          <ShieldX className="h-4 w-4" />
          <AlertTitle>Keine Berechtigung</AlertTitle>
          <AlertDescription>
            Dir fehlt die Berechtigung <code>permission.economy.read</code>.
          </AlertDescription>
        </Alert>
      )}

      {status === "error" && (
        <Alert variant="destructive">
          <AlertTitle>Fehler beim Laden</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-3">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void reload()}>
              <RefreshCw aria-hidden />
              Erneut versuchen
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {status === "ready" && transaction && (
        <TransactionDetail tx={transaction} />
      )}
    </div>
  );
}
