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
index.html            Seite (Markup)
css/style.css         Gestaltung
src/
  importer.js         1 Import         CSV lesen, Spalten und Bankformat erkennen
  normalize.js        2 Normalisierung Beträge, Datum, Duplikate
  categories.js       3 Kategorisierung Regeln + gelernte Korrekturen
  analysis.js         4 Analyse        Kennzahlen, laufende Verträge
  insights.js         5 Potenziale & Tipps
  projection.js       6 Hochrechnung   Zinseszins-Szenarien
  storage.js          Speicherung im Browser
  sample.js           Beispieldaten
  format.js           Euro-Format, HTML-Escaping
  main.js             Oberfläche, verbindet alle Module
tests/                node:test, eine Datei je Modulgruppe
```

Die Module 1–6 enthalten reine Funktionen ohne DOM-Zugriff und lassen sich einzeln testen und austauschen. Eine spätere Bank-Schnittstelle (z. B. über FinTS oder einen PSD2-Anbieter) ersetzt nur `importer.js`.

## Neue Bank oder falsche Kategorie?

1. Anonymisierten Export (2–3 Zeilen) nach `tests/fixtures/<bank>.csv` legen
2. Test in `tests/importer.test.js` ergänzen
3. Erkennung in `src/importer.js` bzw. Regel in `src/categories.js` anpassen
