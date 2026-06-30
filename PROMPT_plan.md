# Prompt für `/speckit.plan` — Web-Economy Frontend (Frontend Slice)

> Kopiere als Input für `/speckit.plan` im **Frontend-Repo**, nachdem `spec.md` bestätigt ist.

---

Erzeuge `specs/frontend-economy/plan.md` aus der bestätigten `spec.md`.

**Kontext (zuerst lesen):** `docs/ECO_API.md`, die bestehende Frontend-Auth-Foundation
(API-Client-Layer, memory-Token, Single-Flight-Refresh), die bestehenden UI-/Ordnerkonventionen,
`specs/frontend-economy/spec.md`.

## Zuerst: die zwei offenen Spec-Punkte auflösen (Phase 0)
- **Spieler-History-Pfad** und **Permission-Node** gegen den realen Backend-Code prüfen (siehe
  Spec). Das Ergebnis bestimmt den API-Client-Schnitt — daher VOR dem Datenfluss-Design klären und
  das Resultat im Plan festschreiben.

## Was der Plan abdecken muss

### API-Client-Schicht (auf der bestehenden Foundation)
- Ein `economyApi`-Modul über dem bestehenden Axios-Client (kein zweiter Pfad): Funktionen für
  `getPlayerBalances`, `getServerHistory`, `getPlayerHistory`, `getTransaction`. Typen 1:1 aus den
  TS-Definitionen in `ECO_API.md` übernehmen (nicht neu erfinden).
- **SSE-Client** als eigener Baustein: fetch-basierte SSE (z. B. `@microsoft/fetch-event-source`),
  setzt den Bearer-Header aus dem memory-Token, hängt sich in die Single-Flight-Refresh-Logik (bei
  401 refresh + reconnect). Reconnect-Strategie, Cleanup bei Unmount, Staleness-Filter
  (`version` pro `(player,currency)`).
- **Player-Name-Lookup-Cache:** UUID→Name, gefüllt aus History-Responses + bei Bedarf nachgeladen;
  von SSE-Frames (die keinen Namen tragen) genutzt.

### Routing / Seiten (App Router)
- Server-Economy-Page als neue Route; Transaktion-Detailseite als eigene Unterroute
  (`/economy/transactions/[transactionId]` o. ä. — an bestehende Routenkonvention anlehnen).
- Spieler-Economy-Tab in die bestehende Spieler-Seite einhängen (bestehendes Tab-Muster
  wiederverwenden, nicht neu bauen).

### Komponenten (shadcn/ui, Wiederverwendung prüfen)
- Balance-Liste, Transaktions-Tabelle (paginiert/filterbar — gibt es schon eine generische
  Tabelle/Pagination im Projekt? Dann die nutzen), Filter-Controls (currency/type/source),
  Detailseiten-Layout (Leg-Darstellung SINGLE vs. TRANSFER), Transaktions-Such-Input.
- Geld-Formatierung zentral (`formatAmount`), inkl. der **BIGINT-Edge-Case-Entscheidung** aus der
  Spec: Beträge jenseits `Number.MAX_SAFE_INTEGER`. Plan muss sagen, ob das real vorkommen kann und
  ob `bigint`/String-Handling nötig ist oder `number` reicht (begründet).

### State / Daten
- Datenlade-Muster konsistent zum Projekt (vorhandenes Data-Fetching — SWR/React-Query/eigener
  Hook? Das bestehende Muster nutzen). Keyset-Pagination als „Mehr laden" sauber im State halten.
- SSE-Updates in den dargestellten State mergen (Balance live, Liste live), ohne den
  Pagination-Cursor zu zerschießen.

### Fehler-/Leerzustände
- 401 → Refresh/Login (bestehender Flow). 403 → dedizierte „keine Berechtigung"-Ansicht.
  404 (unbekannte txId) → saubere Detail-404. Leere Listen, fehlende `playerName`, `symbol: null`.

### Teststrategie (zum Projekt passend)
- Unit: `formatAmount`, Staleness-Filter, Name-Cache. Component/Integration: Tabelle paginiert &
  filtert, Detailseite rendert beide `kind` + 1-Leg-Edge-Case, 403-/404-UI. SSE-Client: Reconnect +
  Staleness (mockbarer Stream).

### Definition of Done
- Lint/Typecheck/Build grün. Tests grün. Beide Seiten + Detailseite + SSE end-to-end gegen ein
  laufendes Backend manuell verifiziert (oder dokumentiert, wie).
- Keine Duplikate bestehender Bausteine (API-Layer, Tabelle, Tab-Muster, Auth-Flow wiederverwendet).

**Erster Plan-Entwurf ist nicht final** — benenne offene Edge-Cases (SSE-Auth-Refresh-Race,
Cursor-Konsistenz bei gleichzeitigem SSE-Insert, sehr lange Quelllisten beim source-Filter) bevor
es zu `/speckit.tasks` geht.
