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

## Event-Kontrolle (V11.4)

- **Event-Check** in Einkauf und Produktion: Offene Importgerichte,
  fehlende Rezeptkomponenten und nicht berechenbare Einheiten werden
  angezeigt. Unklare Importvorschläge müssen manuell zugeordnet werden.
  Offene Positionen lassen sich unter **Event bearbeiten** zuordnen oder
  bewusst weglassen.
- Beim Bearbeiten zeigt **Änderungen ansehen** nur abweichende Mengen im
  Einzel-Event, inklusive voller Chargen und Einkaufsmengen nach Gebinde.
  Die letzte Mengenänderung bleibt auf der Eventkarte sichtbar.
- **Prep-Zettel** auf der Eventkarte öffnet die Druckvorschau mit Postenwahl.
  Der Browser kann den Zettel drucken oder, je nach Gerät, als PDF sichern.

Neue Tests: `node --test tests/*.test.js` und auf dem lokalen Server
`node tests/event-optimizations.browser.cjs`.

## Rezept-Schnellimport (V11.5)

Unter **Mehr → Rezepte → Zutaten aus Text übernehmen** eine Liste einfügen,
die Vorschau prüfen und erkannte Zeilen anhängen. Vorhandene Zutaten bleiben
stehen. Uneindeutige Zeilen werden separat angezeigt; gespeichert wird erst
über **Rezept speichern**. Der Import liest Text, keine Fotos oder PDFs.

## Vorrat (V11.6)

Unter **Einkauf → Vorrat** Mengen eintragen. **Vorrat abziehen** zieht nur
passende Zutaten und Einheiten ab, bevor auf volle Einkaufspackungen gerundet
wird. In einer Sammelliste wird derselbe Vorrat nur einmal berücksichtigt.
Der Bestand bleibt unverändert: Einzel-Event-Listen sind unabhängige
Berechnungen, keine Reservierungen. Die Vergleichsvorschau am Event zeigt
weiterhin den Bedarf ohne Vorrat.

## Einkaufslisten-Export (V11.7)

**Einkauf als CSV exportieren** speichert die aktuell ausgewählte Einzel- oder
Sammelliste. Sortierung, berücksichtigter Vorrat, Bestellmengen, Status und
Warnhinweise werden übernommen. Die CSV nutzt Semikolon, Dezimalkomma und
UTF-8, damit sie sich in gängigen deutschsprachigen Tabellenprogrammen öffnen
lässt.
Mobiler Ablauf für V11.5–11.7: `node tests/kitchen-updates.browser.cjs`.

## Event-Briefing und Suche (V11.8)

**Events suchen** filtert die gewählte Ansicht nach Name, Ort oder Datum.
Beim Bearbeiten eines Events lassen sich Ort, Sonderkost und Hinweise fürs
Team direkt erfassen. **Briefing** erzeugt aus dem gespeicherten Stand einen
Text mit Eventdaten, Menü, Prep-Fortschritt und offenen Event-Checks.
Kontaktdaten und interne Importnotizen werden nicht übernommen; Sonderkost
ist standardmäßig aus und kann in der Vorschau bewusst ergänzt werden.
Es wird nichts verschickt. Ist Kopieren nicht erlaubt, lässt sich der
markierte Text von Hand kopieren.
Mobiler Ablauf: `node tests/event-brief.browser.cjs`.

## Einkaufskosten (V11.9)

In **Einkauf → Gebindepreise** die Menge und den Preis für diese Menge angeben,
z. B. 10 kg Kartoffeln für 8,90 €. Bei Gebinden zählt die tatsächlich bestellte
Packungszahl; bei loser Ware wird der Preis anteilig gerechnet. Wenn der
Preis nicht zum Gebinde passt oder ein Event-Check offen ist, kennzeichnet
die App die Summe als unvollständig. Der aktivierte Vorratsabzug wird vorher
angewendet; abgehakte Zeilen bleiben im Budget. Preise werden lokal gespeichert
und die berechenbaren Kosten stehen auch in der exportierten CSV.
Mobiler Ablauf: `node tests/shopping-prices.browser.cjs`.

## Angebotskalkulation (V12.0)

**Kalkulation** auf einer Eventkarte rechnet die eingeplanten Zutaten zum
anteiligen hinterlegten Preis. Sie zählt auch verbrauchten Vorrat, aber keine
unverbrauchten Gebindereste. Die Einkaufsliste bleibt davon getrennt.

Arbeitsstunden, Stundenkosten und Pauschalen je Event eingeben und speichern.
Ohne Arbeitsaufwand oder Pauschalen einen ausdrücklichen Nullwert eingeben.
Solange Werte fehlen, wird nur die bekannte Teilsumme gezeigt. Optionaler
Aufschlag auf die Selbstkosten ergibt einen auf den Cent aufgerundeten
Angebotspreis pro Gast; die Angebotssumme entspricht diesem Preis mal Pax.
Keine Steuerberechnung, kein Versand.
Mobiler Ablauf: `node tests/event-quote.browser.cjs`.

### Stabilitätsprüfung (V12.0)

Unter **Mehr → Backup** wird eine Sicherung vor dem Ersetzen der lokalen Daten geprüft und angezeigt.
Nach der Bestätigung bleibt der vorherige Datenstand als ein
Wiederherstellungspunkt auf demselben Gerät erhalten. Auf demselben
Prep-Datum werden Stück- und Pax-Bedarfe für dasselbe Rezept gemeinsam
auf volle Chargen gerundet; unterschiedliche Prep-Daten bleiben getrennt.

Zusatzprüfung: `node tests/backup-batch.browser.cjs` (mit lokalem Server).

Der PDF-Import erhält Zeilenumbrüche, damit Datum, Pax, Ort und Menü
getrennt erkannt werden. Bei einem PDF ohne Textschicht weist die App
auf den Bildimport hin. Nach einem fehlgeschlagenen Dateiimport wird
keine Vorschau der vorherigen Datei zum Speichern angeboten.

## Feste Angebotsstände (V12.1)

Im Event unter **Kalkulation** mit vollständig berechnetem Preisvorschlag **Angebotsstand speichern** wählen. Wenn kein Aufschlag gewünscht ist, 0 eintragen. Der Stand hält Menü, Preis und Gästezahl fest; Änderungen an Preisen oder am Event lassen alte Stände unverändert. Ein weiterer Klick speichert einen neuen Stand. Die gespeicherten Stände sind im Backup enthalten, werden aber beim Duplizieren eines Events nicht in die Kopie übernommen.

Über **Vorschau** lässt sich jeder Stand separat **drucken / als PDF speichern**. Der Entwurf enthält nur die Angaben in der Vorschau, keine internen Kalkulationswerte, Kontaktdaten oder Teamnotizen. Steuern werden nicht berechnet; es wird nichts automatisch versendet.

Beim Speichern eines Angebotsstands werden auch die aktuellen Kalkulationseingaben gespeichert. Ist in einem anderen Tab bereits ein neuerer Datenstand gespeichert, wird er nicht überschrieben; der ältere Tab zeigt einen Hinweis zum Neuladen.

## Zusage und aktuelle Planung (V12.2)

Unter **Event → Kalkulation** einen gespeicherten Angebotsstand öffnen und **Als zugesagt markieren** bestätigen. Am Event und in der Kalkulation steht der zugesagte Preis. Änderungen an Gästezahl, Datum oder Menü werden separat angezeigt. Interne Einkaufspreise und Rezeptdetails verändern weder den Vergleich noch den festgehaltenen Angebotspreis.

Ein neuer Stand ersetzt die Markierung erst nach ausdrücklicher Bestätigung. Zusagen lassen sich aufheben, ohne Angebote oder den Verlauf zu löschen. Backups enthalten den Verlauf; Event-Kopien übernehmen ihn nicht. Die Markierung ist intern und ändert kein Angebots-PDF.

## Soll-Ist-Kosten nach dem Event (V12.3)

Unter **Event → Soll-Ist** die vollständigen Selbstkosten aus der gespeicherten Kalkulation als Soll übernehmen. Änderungen an Preisen oder am Plan ändern den Soll-Stand nicht automatisch. Ein neuer Soll-Stand ist nur nach Bestätigung möglich; gespeicherte Ist-Werte bleiben dabei erhalten.

Ist-Werte separat speichern: Wert der **verbrauchten** Ware, tatsächliche Stunden und Stundensatz, Zusatzkosten und optional eine Notiz zu Mengen und Resten. Der getrennte Betrag **Einkauf bezahlt** dient nur als Übersicht über die bezahlten Gebinde und geht nicht in die Ist-Summe ein. Leere Eingaben sind offen; 0 ist ein erfasster Wert. Die Gesamtabweichung erscheint erst, wenn alle drei Kostenblöcke vorliegen.

Die Nachkalkulation ist intern und steckt weder im Angebot noch im Angebots-PDF. Sie wird im Backup gespeichert und beim Duplizieren eines Events nicht in die Kopie übernommen.

## Automatische Tests

GitHub Actions führt auf Pull Requests und nach Updates von `main` zwei Prüfungen aus: Rechenlogik und mobile Browser-Tests. Der Browserlauf startet eine isolierte lokale Kopie der App und nutzt ausschließlich Testdaten. Die fünf Testevents (Frühstück, Firmenlunch, Hochzeit, Crew-Essen, Gala) erscheinen einzeln im Protokoll; weitere Szenarien prüfen Checklisten, Backups, Angebote, Zusagen und Soll-Ist.

Lokal mit Node.js 24:

```sh
node --test tests/*.test.js
npm ci --prefix tests/ci --ignore-scripts
node tests/ci/node_modules/playwright/cli.js install --only-shell chromium
node tests/ci/run.cjs
```

Der Workflow verändert keine Anwendungsdaten und veröffentlicht nichts; ein GitHub-Check meldet Fehler, ist aber keine erzwungene Merge-Sperre.

## Gerichte, Rezepte und Events bearbeiten (V12.4)

**Mehr → Gerichte** zeigt zuerst die gespeicherten Gerichte. **Bearbeiten** öffnet den Editor und springt dorthin. Beim Bearbeiten eines Events führt **Gericht bearbeiten** direkt zum gemeinsamen Stammdatensatz und nach dem Speichern zurück zum Event, ohne dessen ungespeicherte Eingaben zu verwerfen. Für Änderungen nur in einem Event ein Gericht duplizieren und dort die Kopie wählen.

Komponenten lassen sich auswählen, abwählen und mit Dezimalkomma bearbeiten. Passende Masse- und Volumeneinheiten (z. B. g und kg bzw. ml und Liter) bleiben erhalten und werden für Produktion und Einkauf umgerechnet. Ungültige Zeilen werden gemeldet statt stillschweigend entfernt. Auch Rezept- und Eventeditor springen beim Öffnen an die richtige Stelle.

Unter **Mehr → Gerichte → 3 Demo-Gerichte hinzufügen** gibt es Zitronen-Risotto mit Ofengemüse, Rinderbacke mit Kartoffelpüree und Jus sowie Vanille-Panna-cotta mit Beerenkompott. Die gekennzeichneten Gerichte und ihre Rezeptkomponenten sind wie eigene Daten bearbeitbar. Der Knopf ergänzt fehlende Beispiele, ohne vorhandene Daten zu überschreiben oder doppelt anzulegen.

Beim Speichern bleiben erledigte Produktionsaufgaben markiert, wenn sich die zugehörige Arbeit nicht geändert hat. Eine Mengen-, Termin- oder Rezeptänderung setzt nur die davon betroffenen Produktionshäkchen zurück.

### Gerichte löschen (V12.4.1)

**Mehr → Gerichte → Löschen** öffnet eine Bestätigung in der App. Ohne Verknüpfungen kann das Gericht sofort nach Bestätigung gelöscht werden. Ist es noch einem Event zugeordnet, listet der Dialog auch archivierte Events auf. Du kannst abbrechen oder ausdrücklich bestätigen, dass das Gericht aus diesen Events entfernt und gelöscht werden soll. Die Events, gespeicherte Angebote und Rezeptstammdaten bleiben erhalten.
