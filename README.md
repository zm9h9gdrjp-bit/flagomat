# Notenfinder 🎹

Noten lesen üben: Oben steht ein Klaviersystem mit Violin- und Bassschlüssel, darin erscheint eine einzelne Note. Unten ist eine Klaviatur, auf der du die passende Taste tippst, in der richtigen Oktave.

## So funktioniert's
- **Runden** mit 10, 20 oder 30 Noten. Danach siehst du deine Trefferquote, die Zeit pro Note und alle Noten, die falsch waren.
- **Fehler üben:** Mit einem Tipp spielst du nur die falsch gelesenen Noten noch einmal.
- **Tonumfang:** C bis c‴ (C2–C6), mit bis zu zwei Hilfslinien. Die Klaviatur hat 4 Oktaven und lässt sich auf dem Handy seitlich wischen.
- **Einstellungen:**
  - Schlüssel: beide, nur Violin- oder nur Bassschlüssel
  - Vorzeichen: nur Stammtöne oder auch ♯ und ♭ (dann zählen auch die schwarzen Tasten)
  - Tastenbeschriftung: keine, nur C oder alle weißen Tasten
  - Klavierton an/aus
- Deutsche Notennamen in Helmholtz-Schreibweise (H statt B, c′ = eingestrichenes c), dazu die internationale Bezeichnung (C4).
- Bestwerte werden auf dem Gerät gespeichert. Die App funktioniert auch offline.

## Auf dem iPhone installieren
1. Seite in **Safari** öffnen.
2. **Teilen** → **Zum Home-Bildschirm**.

## Lokal starten
```bash
npm start   # http://localhost:8080
```
Kein Build-Schritt: reines HTML, CSS und JavaScript.

## Veröffentlichen
`.github/workflows/pages.yml` veröffentlicht die App bei jedem Push auf `main` über GitHub Pages (einmalig unter **Settings → Pages → Source: GitHub Actions** aktivieren).

## Lizenzen
Die Notenzeichen (Schlüssel, Akkolade, Vorzeichen, ganze Note) stammen aus der Schrift [Noto Music](https://fonts.google.com/noto/specimen/Noto+Music) (SIL Open Font License 1.1) und liegen als SVG-Pfade in `js/glyphs.js`.
