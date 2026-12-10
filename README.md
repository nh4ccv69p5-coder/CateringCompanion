# CateringCompanion
## Lokal testen

- Rechentests: `node --test tests/shopping-core.test.js`
- Browsertest: `npm install --no-save playwright`, dann `npx playwright install chromium`.
  Die App mit `python3 -m http.server 8000` starten und in einem zweiten Terminal
  `node tests/event-filters.browser.cjs` und `node tests/five-events.browser.cjs` ausführen.
