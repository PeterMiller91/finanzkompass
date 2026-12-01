# Finanz-Kompass

Kontoauszüge als CSV hochladen und sofort sehen, wohin das Geld geht, wo Sparpotenzial liegt und was daraus in 10, 20 oder 30 Jahren werden kann.

Alles läuft im Browser. Es gibt keinen Server und kein Tracking, und die Daten verlassen den Rechner nicht. Gespeichert wird nur im `localStorage` des eigenen Browsers.

## Funktionen

- **CSV-Import**: Sparkasse, ING, DKB, N26 und Volksbank (Soll/Haben). Trennzeichen, Spalten, deutsches Zahlenformat und Zeichensatz (UTF-8 / Windows-1252) werden automatisch erkannt. Mehrere Dateien auf einmal, Duplikate zwischen Dateien werden entfernt. Der Kontostand wird übernommen, wenn die Datei ihn enthält.
- **Kategorisierung**: 12 Kategorien über Stichwort-Regeln. Manuelle Korrekturen merkt sich das Tool für alle Buchungen mit gleichem Text.
- **Analyse**: Ø Einnahmen und Ausgaben, Sparquote, Ausgaben je Kategorie, Monatsverlauf.
- **Laufende Verträge**: gleicher Empfänger und gleicher Betrag (±5 %) in mindestens 3 Monaten.
- **Potenziale & Tipps**: Hebel nach Euro-Wirkung sortiert, mit Wert nach 20 Jahren bei 7 %.
- **Hochrechnung**: ETF-Sparplan, Tagesgeld und Girokonto im Vergleich, mit Reglern für Sparrate, Rendite und Laufzeit.

### Handy-App (`app.html`)

Installierbar als App (PWA): im Handy-Browser öffnen, dann „Zum Home-Bildschirm“. Läuft danach im Vollbild und offline.

- **Monatsbudget**: was noch frei ist, Betrag pro Tag bis Monatsende, über oder unter Plan
- **Bon scannen**: Foto aufnehmen oder aus der Galerie wählen. Geschäft, Summe, Datum und Zahlungsart werden erkannt, die Kategorie vorgeschlagen. Die Texterkennung (Tesseract.js) läuft im Browser, das Foto verlässt das Handy nicht. Beim ersten Scan werden Programm und deutsches Sprachmodell (~1,3 MB) von cdn.jsdelivr.net geladen.
- **Ausgabe eintragen**: Betrag, Notiz, Kategorie, Karte oder bar
- **Bargeld abgehoben**: Betrag mit Zweck, optional mit Kategorie. Die App zeigt, wie viel ungefähr noch im Portemonnaie ist.

Abgleich mit dem Kontoauszug, damit nichts doppelt zählt:

| Eintrag | Was passiert beim Import |
|---|---|
| Kartenzahlung | Wird mit der Buchung gleichen Betrags (1 Tag davor bis 5 Tage danach) verbunden. Kategorie und Notiz gehen auf die Buchung über. |
| Bargeld abgehoben | Genauso, aber nur mit Geldautomaten-Buchungen. Der Zweck steht danach an der Buchung. |
| Barzahlung | Bleibt immer stehen. Wird von Abhebungen ohne festen Zweck im selben Monat abgezogen. |

Handy und PC haben getrennte Speicher. Ein Abgleich zwischen Geräten ist noch nicht eingebaut.

> Keine Anlageberatung. Renditen und Einsparquoten sind Faustwerte.

## Starten

ES-Module laufen nicht direkt per `file://`, deshalb braucht es einen kleinen lokalen Server:

```bash
npm start            # oder: python3 -m http.server
```

Dann <http://localhost:3000> (bzw. Port 8000) öffnen.

Ohne Installation geht es auch über **GitHub Pages**: Settings → Pages → Branch `main`, Ordner `/`.

## Tests

```bash
npm test
```

Node ≥ 18, keine Abhängigkeiten. Beispiel-Exporte je Bank liegen in `tests/fixtures/`.

## Struktur

```
index.html            Dashboard (Markup)
app.html              Handy-App (Markup)
manifest.webmanifest  App-Name, Icons, Startseite
sw.js                 Service Worker: Offline-Betrieb
icons/                App-Icons
css/style.css         Gestaltung Dashboard
css/mobile.css        Gestaltung Handy-App
src/
  importer.js         1 Import         CSV lesen, Spalten und Bankformat erkennen
  normalize.js        2 Normalisierung Beträge, Datum, Duplikate
  categories.js       3 Kategorisierung Regeln + gelernte Korrekturen
  analysis.js         4 Analyse        Kennzahlen, laufende Verträge
  insights.js         5 Potenziale & Tipps
  projection.js       6 Hochrechnung   Zinseszins-Szenarien
  entries.js          Handy-Einträge und Abgleich mit dem Kontoauszug
  receipt.js          Bon-Text auswerten (Summe, Datum, Geschäft)
  ocr.js              Texterkennung im Browser
  mobile.js           Oberfläche Handy-App
  storage.js          Speicherung im Browser
  sample.js           Beispieldaten
  format.js           Euro-Format, HTML-Escaping
  main.js             Oberfläche, verbindet alle Module
tests/                node:test, eine Datei je Modulgruppe
```

Die Module 1–6 enthalten reine Funktionen ohne DOM-Zugriff und lassen sich einzeln testen und austauschen. Eine spätere Bank-Schnittstelle (z. B. über FinTS oder einen PSD2-Anbieter) ersetzt nur `importer.js`.

## Updates auf dem Server

Nach einem `git pull` lädt die App neue Dateien automatisch (Netz zuerst, Cache nur offline). Wenn Dateien dazukommen oder wegfallen, in `sw.js` die Liste `SHELL` anpassen und `VERSION` erhöhen.

## Neue Bank oder falsche Kategorie?

1. Anonymisierten Export (2–3 Zeilen) nach `tests/fixtures/<bank>.csv` legen
2. Test in `tests/importer.test.js` ergänzen
3. Erkennung in `src/importer.js` bzw. Regel in `src/categories.js` anpassen
