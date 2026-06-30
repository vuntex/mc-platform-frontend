# Prompt für `/speckit.implement` — Web-Economy Frontend (Frontend Slice)

> Kopiere als Input für `/speckit.implement` im **Frontend-Repo**, nachdem `tasks.md` bestätigt ist.

---

Implementiere `specs/frontend-economy/tasks.md`, **Task für Task, in Reihenfolge**. Nach jeder
Phase: Typecheck/Lint + die Tests dieser Phase, erst dann weiter.

**Kontext (zuerst lesen):** `docs/ECO_API.md`, die drei Slice-Artefakte (`spec.md`/`plan.md`/
`tasks.md`), die bestehende Auth-Foundation.

## Eiserne Regeln für diesen Slice
- **Read-only Frontend** gegen die `/api/web/economy/**`-Endpunkte. Keine Write-Calls (Admin-Writes
  sind ein späterer Slice).
- **Bestehende Bausteine wiederverwenden:** der zentrale Axios-Client + memory-Token +
  Single-Flight-Refresh, das bestehende Tab-Muster der Spieler-Seite, eine vorhandene generische
  Tabelle/Pagination falls vorhanden, das vorhandene Data-Fetching-Muster. **Keinen zweiten
  Axios-Pfad** und kein paralleles Auth-Handling anlegen.
- **Geld nie als Float:** intern in kleinster Einheit, Anzeige nur über `formatAmount(units,
  decimalPlaces)`. Halte dich an die in plan.md getroffene BIGINT-Entscheidung.
- **SSE:** fetch-basiert mit Bearer-Header; bei 401 über die bestehende Refresh-Logik erneuern und
  reconnecten; Cleanup bei Unmount; Staleness-Filter (`version` pro `(player,currency)`); Namen aus
  dem Lookup-Cache, nicht pro Frame fetchen. Kein Event-Replay erwarten — verpasste Daten über die
  Read-Calls nachladen.
- 401 → bestehender Refresh/Login-Flow. 403 → dedizierte „keine Berechtigung"-UI (keine
  generische Fehlerwand). 404 (txId) → saubere Detail-404.

## Reihenfolge & Checkpoints
1. **Phase 0 zuerst:** die zwei offenen Punkte (History-Pfad, Permission-Node) verifizieren und den
   Client danach schneiden — nicht raten, nicht später nachbessern.
2. SSE-Baustein + Name-Cache vor den Seiten (Phase 1), damit Live-Verdrahtung später nur noch
   eingehängt wird.
3. Komponenten vor Seiten; Seiten vor Live-Verdrahtung. Detailseite muss SINGLE, TRANSFER und den
   1-Leg-Edge-Case rendern, ohne zu crashen.
4. Live (SSE) zuletzt einhängen — Merge in den State darf den Pagination-Cursor nicht zerschießen.

## Nach Abschluss
- Lint/Typecheck/Build grün, alle Tests grün.
- Beide Seiten + Detailseite + SSE manuell gegen ein laufendes Backend verifiziert (kurz
  dokumentieren: was getestet, was gesehen).
- Im Abschluss-Text bestätigen: bestehender API-Layer/Auth-Flow/Tab/Tabelle wiederverwendet, kein
  Duplikat angelegt; falls doch ein bestehendes Muster angepasst wurde, explizit benannt.

Halte nach jeder Phase kurz an und berichte Stand (Dateien, grüne Tests), bevor du die nächste
beginnst.
