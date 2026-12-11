# GTArge

Een pixel art open-wereld spel in de stijl van de klassieke top-down GTA's, dat zich afspeelt in **De Kets**, **Tilly** en **Eindje**. Draait volledig in de browser (HTML5 canvas, geen frameworks, geen build-stap), op pc én smartphone.

## Direct proberen

- **Op je computer:** dubbelklik op `index.html`. Of, mooier (met offline-ondersteuning):
  ```bash
  python3 -m http.server 8000
  # open daarna http://localhost:8000
  ```
- **Op je telefoon:** open de Netlify-URL (zie hieronder) en draai je telefoon liggend. "Toevoegen aan beginscherm" geeft een schermvullende app.

## Besturing

| | Pc | Telefoon |
|---|---|---|
| Lopen / sturen | `WASD` of pijltjes | sleep links op het scherm |
| Rennen / handrem | `Shift` / `Spatie` | REN-REM-knop |
| Slaan / schieten | `Spatie` of `J` | SLA-knop |
| Praten, winkelen, in- en uitstappen | `E` | ACTIE-knop |
| Wapen wisselen | `Q` | WAPEN-knop |
| Radio | `R` | RADIO-knop |
| Claxon | `H` | TOET-knop |
| Pauze | `Esc` of `P` | II-knop |

## Wat zit erin

- Drie steden met eigen kaart, verkeer, voetgangers, politie en dag/nacht-cyclus, met reizen via het station of over de snelweg.
- 9 verhaalmissies (te voet, met auto's, achtervolgingen, een rap battle) en 30 verzamelbare gouden frikandellen.
- Wanted-systeem met 5 sterren, politie te voet en met auto's, ME-bussen op hoge niveaus.
- Winkels: frietkot, kapper, sportschool, wapenwinkel, kledingwinkel, autospuiterij, casino (gokkast) en het NS-station.
- Drie radiozenders (procedureel gegenereerd, dus geen auteursrechtelijke muziek).
- Alle pixel art wordt in code getekend: er zijn geen externe afbeeldingen of geluiden nodig.
- Automatisch opslaan in de browser (`localStorage`), ook bij slapen thuis.

Alle personages zijn verzonnen. Overeenkomsten met bestaande personen berusten op toeval.

## Online zetten

### 1. GitHub

1. Maak op github.com een nieuwe, lege repository (bijvoorbeeld `gtarge`).
2. In deze map:
   ```bash
   git init
   git add .
   git commit -m "GTArge"
   git branch -M main
   git remote add origin https://github.com/JOUW-NAAM/gtarge.git
   git push -u origin main
   ```
   Of sleep alle bestanden in de GitHub-webinterface via **Add file → Upload files**.

### 2. Netlify

**Optie A: slepen (snelst).** Ga naar <https://app.netlify.com/drop> en sleep de hele map `GTArge` erop. Je krijgt meteen een URL.

**Optie B: koppelen aan GitHub (aanrader, dan is elke push automatisch live).**
1. Netlify → **Add new site → Import an existing project → GitHub** en kies je repository.
2. *Build command*: leeg laten. *Publish directory*: `.` (staat al goed in `netlify.toml`).
3. **Deploy**.

**Mooie URL:** Netlify → *Site configuration → Change site name* → bijvoorbeeld `gtarge` geeft `https://gtarge.netlify.app`. Een eigen domein kan onder *Domain management*.

### Alternatief: GitHub Pages

Repository → *Settings → Pages* → *Deploy from a branch* → `main` / `/ (root)`. Het bestand `.nojekyll` staat er al in.

## Aanpassen

| Wat | Waar |
|---|---|
| Missies, dialogen, grappen, namen van personages | `js/content.js` |
| Winkels en hun producten | `js/ui.js` (functie `items`) |
| Kaarten (straten, gebouwen, waar winkels staan) | `js/maps.js` (bovenaan `CITIES`) |
| Auto's (snelheid, grip) | `js/sprites.js` (`GT.CARS`) |
| Politie, wanted-niveaus, wapens | `js/game.js` |
| Kleuren en HUD | `style.css` |
| Logo van de ontwikkelaar | `assets/arge-logo.svg` (origineel bestand, ongewijzigd) |

De naam van de hoofdpersoon staat als tekst in `js/content.js` en `js/ui.js` en is met zoeken-en-vervangen aan te passen.

## Technisch

Puur statisch: `index.html`, `style.css`, `manifest.webmanifest`, `sw.js` (offline), en de scripts in `js/`. Geen dependencies, geen build, geen server nodig. Getest in Chrome (desktop en mobiele emulatie met aanraakbediening); gebruikt alleen standaard webtechniek (canvas, Web Audio, pointer events), dus andere moderne browsers horen ook te werken.
