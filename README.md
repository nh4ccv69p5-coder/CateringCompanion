# CateringCompanion
## Lokal testen

- Rechentests: `node --test tests/shopping-core.test.js`
- Browsertest: `npm install --no-save playwright`, dann `npx playwright install chromium`.
  Die App mit `python3 -m http.server 8000` starten und in einem zweiten Terminal
  `node tests/event-filters.browser.cjs` und `node tests/five-events.browser.cjs` ausführen.
- Prep-Plan testen: `node tests/prep-plan.browser.cjs` (gleicher lokaler Server).

## Prep-Plan (V11.3)

Im Rezept unter **Prep-Schritte** Einträge für **Vortag**, **Eventtag** oder
**Kurz vor Service** hinterlegen. Über **Events → Prep-Plan** die Checkliste
für genau dieses Event öffnen. In der Produktionsansicht greifen auch die
Zeitraum- und Postenfilter. Häkchen werden getrennt pro Event gespeichert.
Wird ein Schritt geändert oder das Event verschoben, wird der betroffene
Schritt wieder offen. Die bisherige Produktions- und Einkaufsrechnung bleibt gleich.

Unter **Heute** stehen fällige Prep-Schritte für aktive Events:
**Überfällig**, **Heute** und **Kurz vor Service**. Der Schalter **Nur offene
Schritte** gilt sowohl dort als auch im Prep-Plan. Beim Anlegen oder Bearbeiten
eines Events lässt sich eine optionale Servicezeit setzen. Bereits vergangene
Events bleiben im Archiv; ihre Schritte erscheinen nicht auf dem Heute-Board.
Test dafür: `node tests/today-prep.browser.cjs`.
