"use client";

import { useState, type ReactNode } from "react";
import { Info } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type InfoTopic = "crash" | "slots" | "guardrail";

/** Small section block used inside the info dialogs. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

/** A labeled parameter explanation (key + what it does + effect). */
function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <p>
      <code className="rounded bg-muted px-1 py-0.5 text-xs">{name}</code>{" "}
      {children}
    </p>
  );
}

const CONTENT: Record<
  InfoTopic,
  { title: string; description: string; body: ReactNode }
> = {
  crash: {
    title: "Crash konfigurieren",
    description:
      "Crash ist ein Multiplikator-Spiel: pro Runde steigt ein Multiplikator ab 1,00× entlang der Wachstumskurve, bis er zu einem zufällig (aber beweisbar fair) festgelegten Punkt „crasht“. Wer vorher auscasht, gewinnt Einsatz × Multiplikator.",
    body: (
      <>
        <Section title="House Edge & Ziel-RTP">
          <Field name="house_edge_bps">
            der Hausvorteil in Basispunkten (100 bps = 1 %). Der{" "}
            <strong>Ziel-RTP = 100 % − House Edge</strong> (z. B. 100 bps → 99 %
            RTP). Höher = mehr Marge fürs Haus und niedrigere Auszahlung an
            Spieler. Dies ist der <strong>einzige</strong> Wert hier, der den
            House Edge bewegt – Speichern durchläuft daher die RTP-Guardrail und
            muss ggf. bestätigt/erzwungen werden.
          </Field>
        </Section>
        <Section title="Einsatzlimits">
          <Field name="bet_min">kleinster erlaubter Einsatz pro Runde (Chips).</Field>
          <Field name="bet_max">
            größter erlaubter Einsatz pro Runde (Chips). Begrenzt das maximale
            Risiko/den maximalen Auszahlungsbetrag einer einzelnen Runde.
          </Field>
        </Section>
        <Section title="Runden-Timing">
          <Field name="betting_window_ms">
            Dauer des Wettfensters, bevor die Runde startet. Länger = mehr Zeit
            zum Setzen, aber langsamere Rundenfolge.
          </Field>
          <Field name="tick_ms">
            Abstand der Multiplikator-Aktualisierungen (Default 50 ms ≈ 20/s).
            Kleiner = flüssigere Anzeige, aber höhere Last. Rein visuell/zeitlich –
            <strong> kein</strong> Einfluss auf den RTP.
          </Field>
          <Field name="growth">
            Familie der Wachstumskurve (z. B. exponentiell). Bestimmt die Form,
            nicht den RTP.
          </Field>
          <Field name="growth_time_constant_ms">
            die Zeitkonstante τ in M(t) = ⌊100 · exp(t/τ)⌋. Kleineres τ → der
            Multiplikator wächst schneller. Beeinflusst das Spielgefühl/Timing,
            nicht den House Edge (der kommt aus <code>house_edge_bps</code>).
          </Field>
        </Section>
        <Section title="Wichtig">
          <p>
            Eine gespeicherte Änderung greift ab der{" "}
            <strong>nächsten Runde</strong> – nie mitten in einer laufenden Runde.
            Bei einer House-Edge-Änderung erscheint zuerst ein Bestätigungsschritt
            (alter → neuer Ziel-RTP); den tatsächlich berechneten RTP meldet das
            Backend nach dem Speichern.
          </p>
        </Section>
      </>
    ),
  },
  slots: {
    title: "Slots konfigurieren",
    description:
      "Der Slot ist ein Walzenspiel (Standard 5 Walzen × 3 Reihen, feste Gewinnlinien, ein Wild). Hier stellst du die Einsatz-Parameter ein und bearbeitest das versionierte Mathematik-Modell (Symbole, Walzen, Linien, Auszahlungen).",
    body: (
      <>
        <Section title="Parameter">
          <Field name="bet_min / bet_max">
            kleinster/größter Einsatz pro Spin (Chips).
          </Field>
          <Field name="model_version">
            Zeiger auf das aktive <code>slot_model</code>. Ein „Modell
            veröffentlichen“ setzt diesen Wert automatisch auf die neue Version.
            Setzt du ihn manuell auf eine <strong>ältere</strong> Version, ist das
            ein <strong>Rollback</strong> – alte Versionen bleiben lesbar (damit
            frühere Spins reproduzierbar bleiben).
          </Field>
        </Section>
        <Section title="Das Slot-Modell">
          <p>
            Das Modell bestimmt vollständig die Mathematik des Spiels. Es wird als
            Ganzes veröffentlicht und dabei per Monte-Carlo-Simulation auf seinen
            RTP geprüft.
          </p>
          <Field name="Symbole">
            id, Name und Tier je Symbol. Genau eines kann als <strong>Wild</strong>{" "}
            markiert werden – es ersetzt andere Symbole bei der Auswertung.
          </Field>
          <Field name="Walzen-Streifen">
            die Symbolfolge jeder Walze. Wie <strong>oft</strong> ein Symbol im
            Streifen vorkommt, bestimmt seine Wahrscheinlichkeit – und damit
            maßgeblich den House Edge/RTP. Die obersten Positionen bilden das
            sichtbare Fenster.
          </Field>
          <Field name="Gewinnlinien">
            das Muster über die Walzen (eine Reihe je Walze). Ausgewertet wird{" "}
            links-nach-rechts. Mehr Linien = mehr Trefferchancen (höherer RTP).
          </Field>
          <Field name="Auszahlungstabelle">
            der Multiplikator je Symbol und Trefferzahl, in{" "}
            <strong>Hundertstel</strong> (250 = 2,50×). Höhere Multiplikatoren
            heben den RTP, niedrigere senken ihn.
          </Field>
        </Section>
        <Section title="Veröffentlichen & Guardrail">
          <p>
            „Modell veröffentlichen“ bewegt den House Edge und läuft daher durch
            einen Bestätigungsschritt und die RTP-Simulation. Ist der berechnete
            RTP außerhalb des Bands (aber &lt; 100 %), kannst du das Speichern mit
            Begründung erzwingen; bei ≥ 100 % ist es{" "}
            <strong>hart blockiert</strong>. Strukturell ungültige Werte (unbekannte
            Symbole, falsche Reihen usw.) werden am jeweiligen Feld angezeigt.
            Änderungen greifen ab dem <strong>nächsten Spin</strong>.
          </p>
        </Section>
      </>
    ),
  },
  guardrail: {
    title: "RTP-Guardrail konfigurieren",
    description:
      "Die Guardrail ist ein Sicherheitsband, gegen das das Backend jeden RTP-relevanten Save (Crash House Edge, Slot-Modell-Publish) prüft – sie schützt vor versehentlicher Fehlkonfiguration des House Edge.",
    body: (
      <>
        <Section title="Das Sicherheitsband">
          <Field name="rtp_band_min_bps / rtp_band_max_bps">
            die Unter- und Obergrenze des <strong>Normalbands</strong> (in bps).
            Liegt der berechnete RTP darin, wird ganz normal gespeichert. Außerhalb
            (aber unter der harten Grenze) ist ein Save nur mit{" "}
            <strong>force + Pflicht-Begründung</strong> möglich und wird als{" "}
            <code>forced=true</code> protokolliert.
          </Field>
          <Field name="rtp_hard_ceiling_bps">
            die <strong>harte Obergrenze</strong> (Default 10000 = 100 %). Erreicht
            oder überschreitet der berechnete RTP diesen Wert, ist Speichern{" "}
            <strong>nie</strong> erlaubt – auch nicht mit force. So kann nie ein
            Spiel mit ≥ 100 % Auszahlung (negativer House Edge) live gehen.
          </Field>
        </Section>
        <Section title="Simulation">
          <Field name="rtp_sim_spins">
            Anzahl der Monte-Carlo-Spins zur RTP-Prüfung eines Slot-Modells. Mehr
            Spins = genauerer RTP, aber langsamere Prüfung.
          </Field>
          <Field name="rtp_sim_timeout_ms">
            Zeitbudget der Simulation. Wird es überschritten, bricht die Prüfung mit{" "}
            <code>simulation_failed</code> ab und es wird <strong>nichts</strong>{" "}
            live geschaltet.
          </Field>
        </Section>
        <Section title="Wirkung">
          <p>
            Diese Werte sind selbst normale Skalare (kein force nötig), verändern
            aber, was künftige RTP-Saves dürfen: ein zu enges Band blockiert
            legitime Feinjustierungen, ein zu weites lässt riskante RTPs zu. Mit
            Bedacht setzen.
          </p>
        </Section>
      </>
    ),
  },
};

/**
 * An info icon that opens a well-structured explanation modal for a config tab
 * (how to configure it and what each value affects). Uses the shared Dialog; the
 * content scrolls when long.
 */
export function ConfigInfoButton({ topic }: { topic: InfoTopic }) {
  const [open, setOpen] = useState(false);
  const { title, description, body } = CONTENT[topic];

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="shrink-0 text-muted-foreground"
        aria-label={`Info: ${title}`}
        onClick={() => setOpen(true)}
      >
        <Info aria-hidden />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 pt-1">{body}</div>
        </DialogContent>
      </Dialog>
    </>
  );
}
