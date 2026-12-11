# CateringCompanion · Team-Pilot

Eigenständiges Vite-Projekt. Die Haupt-App bleibt unverändert. Kein Import von
Produktionsdaten, keine Einladungen an echte Kolleginnen und Kollegen im Test.
Der Pilot zeigt vorbereitete Demo-Events; Event-Erstellung und Übernahme der
Grundversion sind nicht Teil dieses Pilots.

## Konten

- Der erste Zugang wird einmalig als Leitung in der Datenbank eingerichtet,
  nachdem die Adresse bestätigt und ihre Auth-Benutzer-ID bekannt ist.
- Die Leitung öffnet im Team „Teammitglied einladen“. Ein neues Konto erhält
  einen Einladungslink; ein bestehendes Konto kann sich mit seinem üblichen
  E-Mail-Link anmelden. Es gibt keine öffentliche Registrierung.
- Nach dem Link prüft die Datenbank die bestätigte Adresse gegen die offene
  Einladung. Der Beitritt ist nur innerhalb von 24 Stunden möglich.
- Die Küche sieht freigegebene Events und alle Posten ihres Teams. Nur eigene
  Posten lassen sich abhaken. Die Leitung teilt Posten zu und sieht interne
  Kosten. Teammitgliedschaft begrenzt den Zugriff auch auf Datenbankebene.

## Reproduzierbar lokal

In diesem Unterordner mit Node 24, Docker und Supabase CLI 3.6:
`npm ci`, `npx --yes supabase@3.6.0 start` und
`npx --yes supabase@3.6.0 status -o env`.
Die CI-Datei zeigt die exportierten Variablen und die Browser-Tests. Sie legen
ausschließlich Testkonten mit example.test-Adressen an; Supabase fängt die
E-Mails in Mailpit ab. Der Integrationstest verweigert nichtlokale URLs.
Der Modus `integration-realtime` deaktiviert das Nachladen im Hintergrund,
damit der Browser-Test keine ausgefallenen Realtime-Updates verdeckt.

## Separates Hosting

Nur ein neues, leeres Supabase-Projekt und eine eigene geschützte Vorschau
verwenden, nicht das bestehende Live-Projekt. Migration einspielen, öffentliche
Registrierung deaktivieren, Mailversand einrichten und ausschließlich die exakte
Pilot-URL als zulässiges Login-Ziel hinterlegen. Die Dienstschlüssel gehören
ausschließlich in die serverseitigen Variablen. Keine echten Daten als Beispiel
eintragen.

- Vercel-Root: `team-pilot`; Vite-Build: `npm run build`.
- Öffentlich: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Nur Server: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`, `TEAM_SITE_URL` (feste Root-URL mit /).
- Ersten Firmen-Datensatz und erste Leitungsmitgliedschaft nach Bestätigung
  administrativ anlegen. Demo-Event, Posten und Aufgaben wie im Integrationstest
  mit einer getrennten Testidentität anlegen.
- Vor Firmenbetrieb fehlen u.a. Freigabeoberfläche, Übernahme bestehender
  Events, Verwaltungsoberfläche zum Entziehen von Zugängen und ein echter
  Mailzustelltest im vorgesehenen Hosting.
