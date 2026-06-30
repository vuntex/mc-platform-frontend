# Prompt für `/speckit.tasks` — Web-Economy Frontend (Frontend Slice)

> Kopiere als Input für `/speckit.tasks` im **Frontend-Repo**, nachdem `plan.md` bestätigt ist.

---

Erzeuge `specs/frontend-economy/tasks.md` aus der bestätigten `plan.md`.

**Kontext:** `docs/ECO_API.md`, `specs/frontend-economy/spec.md`,
`specs/frontend-economy/plan.md`, die bestehende Auth-Foundation.

## Anforderungen
- Phasiert, geordnet, jede Task ein fokussierter Commit; jede Task nennt Datei(en),
  erfülltes Akzeptanzkriterium und Test.
- Innen → außen: erst Typen/Client/SSE-Baustein, dann Komponenten, dann Seiten-Komposition,
  dann Live/SSE-Verdrahtung, dann Edge-/Fehlerzustände.

## Erwartete Phasen (anpassen, falls plan.md abweicht)

**Phase 0 — Verifikation + Fundament**
- Die zwei offenen Punkte (Spieler-History-Pfad, Permission-Node) gegen den Backend-Code prüfen und
  das Ergebnis in den Client-Schnitt gießen.
- TS-Typen aus `ECO_API.md` ins Projekt übernehmen.
- `economyApi`-Funktionen (Reads) über dem bestehenden Axios-Client. Unit/Smoke gegen Stub.

**Phase 1 — SSE-Baustein + Name-Cache**
- fetch-basierter SSE-Client (Bearer-Header, Single-Flight-Refresh-Anbindung, Reconnect, Cleanup,
  Staleness-Filter per `version`). Mockbar testen.
- Player-Name-Lookup-Cache (UUID→Name). Unit-Test.

**Phase 2 — Präsentations-Komponenten (ohne Seiten-Kontext)**
- Balance-Liste, Transaktions-Tabelle (paginiert/filterbar — bestehende generische Tabelle nutzen
  falls vorhanden), Filter-Controls (currency/type/source), Detail-Layout (SINGLE/TRANSFER/1-Leg),
  Such-Input. `formatAmount` zentral. Component-Tests.

**Phase 3 — Server-Economy-Page**
- Route + Komposition: Liste + Pagination („Mehr laden" via `before=nextCursor`) + Filter +
  Klick→Detail + ID-Suche. Leerzustände.

**Phase 4 — Transaktion-Detailseite**
- Eigene Route; `getTransaction`; SINGLE/TRANSFER/1-Leg-Rendering; `metadata`-Anzeige;
  404-UI für unbekannte ID.

**Phase 5 — Spieler-Economy-Tab**
- In bestehende Spieler-Seite einhängen (bestehendes Tab-Muster). Balances + Spieler-History
  (Pfad-Entscheidung aus Phase 0) + Filter/Pagination.

**Phase 6 — Live (SSE) verdrahten**
- Spieler-Tab: `…/stream?player={uuid}` → Balances/Liste live mergen ohne Cursor-Bruch.
- Server-Page: `…/stream` unfiltered → Live-Ticker. Reconnect/Staleness im echten Kontext.

**Phase 7 — Fehler-/Berechtigungs-Zustände + Abschluss**
- 401→Refresh/Login, 403→„keine Berechtigung", 404→Detail-404; fehlende `playerName`,
  `symbol: null`, große Beträge.
- Lint/Typecheck/Build grün, Tests grün, manuelle E2E gegen laufendes Backend dokumentiert.

## Querschnitt
- Markiere Tasks, die ein bestehendes generisches Muster (API-Layer, Tabelle, Tab, Auth-Flow)
  berühren — bevorzugt wiederverwenden statt neu bauen; falls Anpassung nötig, explizit als solche
  ausweisen.
