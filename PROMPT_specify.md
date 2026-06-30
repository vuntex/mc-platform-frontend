# Prompt für `/speckit.specify` — Web-Economy Frontend (Frontend Slice)

> Kopiere diesen Block als Input für `/speckit.specify` im **Frontend-Repo** (Next.js).
> Ziel: `specs/frontend-economy/spec.md`.

---

Erzeuge die Spec für den Economy-Teil des Webinterfaces. **Beide Seiten in EINEM Slice**:
Spieler-Economy-Tab + serverweite Economy-Page (inkl. Transaktion-Detailseite), beide mit
SSE-Live-Updates.

**Verbindlicher Kontext (zuerst lesen):**
1. `docs/ECO_API.md` (bzw. die hochgeladene `ECO_API.md`) — die **authoritative** Backend-Referenz
   für diesen Slice. Alle Endpunkte, DTOs, Enums, Fehlercodes, TS-Typen stehen dort.
2. Die bestehende Frontend-Auth-Foundation (Frontend Slice 1): zentraler API-Client-Layer,
   memory-stored Access-Token, Silent-Refresh beim App-Start, Single-Flight-Refresh gegen parallele
   401s. Der Economy-Client MUSS diesen bestehenden Layer benutzen, keinen zweiten Axios-Pfad.
3. Bestehende UI-Konventionen (Next.js App Router, TypeScript, Tailwind, shadcn/ui, Axios).

## Scope (WAS)

### Spieler-Economy-Tab (neuer Tab auf der bestehenden Spieler-Seite)
- Alle Guthaben des Spielers (`GET …/players/{uuid}/balances`), je Währung mit Symbol/Name,
  Betrag über `decimalPlaces` formatiert (`formatAmount`).
- Transaktionsverlauf des Spielers: paginiert (Keyset, „Mehr laden" via `before=nextCursor`),
  filterbar (currency, type), sortiert neueste-zuerst.
- Live-Update des offenen Tabs via SSE `…/stream?player={uuid}`.

### Server-Economy-Page (neue Top-Level-Seite)
- Serverweite Transaktionsliste (`GET …/history`), paginiert + filterbar (currency, type,
  **source**), neueste zuerst. Zeilen zeigen „wer" (playerName) und bei Transfers die Gegenseite
  (`counterpartyUuid` ist im Entry — Gegenseite ohne Extra-Call darstellbar).
- Zeile anklickbar → Transaktion-Detailseite.
- Transaktion-Suche per ID → Detailseite.
- Live-Ticker via SSE `…/stream` (unfiltered).

### Transaktion-Detailseite
- `GET …/transactions/{transactionId}`. Schönes Design: wer/wann/welche Währung/welcher Betrag.
- `SINGLE` → ein Leg; `TRANSFER` → zwei Legs (Sender/Empfänger, beide Namen, Richtung über
  eventType). Edge-Case: Transfer mit nur einem Leg (Gegen-Leg inkonsistent abwesend) sauber
  rendern, nicht crashen.
- `metadata` ist roher JSONB-String → optional client-seitig parsen/anzeigen.

## Querschnitt / Anforderungen
- **Geld nie als Float rechnen** — `formatAmount(units, decimalPlaces)` aus dem Doc; intern in
  kleinster Einheit bleiben.
- **Permission-Gating** ist nur Komfort (Backend ist autoritativ). Bei 403 (`permission_denied`)
  eine saubere „keine Berechtigung"-UI statt Fehlerwand. 401 → in den bestehenden
  Refresh-/Login-Flow.
- **SSE-Transport:** Browser-`EventSource` kann keinen `Authorization`-Header. Entscheidung für
  diesen Slice: **fetch-basierte SSE** (z. B. `@microsoft/fetch-event-source`), die den
  Bearer-Header setzt und zur memory-stored-Token-/Single-Flight-Refresh-Logik passt. Kein
  Cookie-Bridge-Hack. Reconnect bei Abbruch; verpasste Events über die Read-Calls nachladen (kein
  SSE-Replay).
- **Staleness:** SSE-Frames tragen `version` (= sequenceNo). Pro `(player,currency)` ältere
  Versionen verwerfen (gleiche Logik wie das Plugin), damit out-of-order-Frames den Stand nicht
  zurücksetzen.
- **Namen im SSE:** Frame trägt nur `playerUuid` → client-seitig über einen kleinen
  Player-Name-Lookup-Cache auflösen (UUID→Name), nicht pro Frame neu fetchen.

## OFFEN — vor /speckit.plan gegen den realen Backend-Code verifizieren (nicht raten)
1. **Spieler-History-Pfad:** Das Doc verweist im Spieler-Flow auf den bestehenden
   `GET /api/players/{uuid}/economy/history` (alter, plugin-/internseitiger Pfad, evtl. OHNE
   JWT-Chain), während die neuen Web-Endpunkte unter `/api/web/economy/**` mit JWT liegen. Klären:
   Gibt es einen gespiegelten `/api/web/economy/players/{uuid}/history` (gleiche Auth wie der Rest
   des Tabs)? Falls nein → entweder spiegeln (Backend-Mini-Ergänzung) oder der Tab spricht bewusst
   zwei Auth-Regime an. **Der API-Client-Schnitt hängt daran.**
2. **Permission-Node:** Ist `permission.economy.read` exakt so im PermissionResolver geseedet/
   bekannt (andere Web-Endpunkte nutzen `permission.read`/`report.view`)? Sonst 403 trotz Login.

Schreibe diese zwei als ausdrückliche Verifikations-Punkte in die Spec (Status „offen, im Plan
klären"), NICHT als getroffene Annahme.

## Akzeptanzkriterien (Auszug)
- [ ] Spieler-Tab zeigt alle Balances korrekt formatiert; leerer Spieler → leere, nicht kaputte UI.
- [ ] Spieler-History + Server-History paginieren lückenlos über `before`/`nextCursor`, Filter wirken.
- [ ] Server-Liste zeigt Gegenseite bei Transfers ohne Extra-Call (`counterpartyUuid`).
- [ ] Detailseite rendert SINGLE (1 Leg) und TRANSFER (2 Legs) + den 1-Leg-Edge-Case.
- [ ] Transaktion-Suche per ID führt zur Detailseite; unbekannte ID → saubere 404-UI.
- [ ] SSE aktualisiert Spieler-Tab (gefiltert) und Server-Ticker (unfiltered) live; Reconnect ok;
      Staleness-Schutz greift; Namen aus Lookup-Cache.
- [ ] 401 → Refresh/Login-Flow; 403 → „keine Berechtigung"-UI.
- [ ] Economy-Client nutzt den bestehenden API-Layer (kein zweiter Axios-Pfad).

**Behandle den ersten Spec-Entwurf nicht als final** — kläre die zwei offenen Punkte und decke
UX-Edge-Cases auf (sehr lange Listen, fehlende `playerName`, `symbol: null`, sehr große BIGINT-
Beträge jenseits von `Number.MAX_SAFE_INTEGER` — relevant fürs Formatieren!) bevor es zu
`/speckit.plan` geht.
