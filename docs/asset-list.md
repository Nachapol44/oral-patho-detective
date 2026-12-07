# Asset list: original style (main)

Branch `icons-original-style`, cut from `main` @ `cd2cc9e` (same code as `c0e488f`; c3eb218 is not in main).
Icons are generated as sprite sheets in ChatGPT, sliced by `scripts/slice-icons.mjs` into 256×256 transparent PNGs under `public/icons/`, and shown in the game through `components/GameIcon.jsx`.

## Style on main (source: `app/globals.css`, `.opd` theme; the game ignores the purple Tailwind tokens)

| Token | Hex | Used for |
|---|---|---|
| `--opd-purple` (actually blue) | `#2f86d6` | main brand blue, play button, icons |
| `--opd-purple-d` | `#1f5fa8` | dark blue, button "3D" bottom edge |
| `--opd-purple-l` | `#5fb0ee` | light blue, gradient top |
| `--opd-ink` | `#163a5c` | text, dark navy |
| `--opd-line` | `#d3e7f6` | card borders |
| `--opd-sky` | `#eef7fe` | pale sky panels |
| `--opd-amber` / `-d` | `#ffb43d` / `#f59014` | coins, warnings, highlights |
| `--opd-mint` | `#25c878` (`#16a37b`, `#2bd67b`) | correct / success |
| `--opd-coral` | `#ff6f91` | wrong / danger |
| star gold | `#ffe48f` → `#ffc24d` → `#f0930e` | filled stars |
| star empty | `#ece3f2` | empty stars |

- Font: Fredoka (rounded, bubbly), forced on everything under `.opd`.
- Buttons: chunky and glossy. `.btn-play` is a blue gradient with a 3px white border, radius 17 and a solid `0 6px 0 #1f5fa8` bottom edge. `.btn-2` is white with a 2px `#d3e7f6` border.
- Cards: white, 2px `#d3e7f6` border, radius 22, soft blue shadow. The HUD dock is frosted white, radius 20.
- Overall look: bright, glossy, playful cartoon-detective game on a photo desk background. Rounded shapes, saturated blue + amber + mint + coral.

## STYLE BLOCK (every prompt starts with this)

```
STYLE: flat 2D cartoon game icons for a bright, playful detective game. Thick bold black outline (#111111, about 6% of the icon size, same weight on every item), rounded corners and rounded line ends, flat solid color fills, one small white gloss highlight per item allowed, no gradients, no texture, no 3D render, no drop shadow. Use ONLY this palette: blue #2f86d6, dark blue #1f5fa8, light blue #5fb0ee, navy #163a5c, pale blue #d3e7f6, sky #eef7fe, amber #ffb43d, dark amber #f59014, mint green #25c878, coral #ff6f91, gold #ffc24d, deep gold #f0930e, white #ffffff. NO text, NO letters, NO numbers, NO symbols that look like writing, NO watermark, NO signature. Background: plain solid pure white #FFFFFF everywhere, no vignette, no frame, no grid lines, no cast shadow on the ground. Every item is centred in its own equal grid cell, about 65% of the cell size, front view, with generous white space so items NEVER touch each other or the cell edges.
```

## Placeholder inventory

GENERATE = replace the inline SVG / emoji with a generated PNG. KEEP CSS = stays code (interactive, dynamic colour, plain UI glyph, or text).

| Asset name | file:line | Current placeholder | Decision | Priority | Target path | Status |
|---|---|---|---|---|---|---|
| home | app/play/[id]/room/[room]/page.js:340, app/play/[id]/diagnosis/page.js:293, app/stages/page.js:170 | inline SVG house (`.hud-btn .ic`) | GENERATE | high | public/icons/hud/home.png | not generated (rate limit) |
| patient-file | room/page.js:344, diagnosis/page.js:297, components/ui/PatientRecord.jsx:49 | inline SVG file | GENERATE | high | public/icons/hud/patient-file.png | not generated (rate limit) |
| evidence-log | room/page.js:348, diagnosis/page.js:301 | inline SVG notebook | GENERATE | high | public/icons/hud/evidence-log.png | not generated (rate limit) |
| quests | room/page.js:353, diagnosis/page.js:306, components/game/QuestPanel.jsx:63 | inline SVG list | GENERATE | high | public/icons/hud/quests.png | not generated (rate limit) |
| hourglass | room/page.js:399, components/ui/GameTimer.jsx:46 | inline SVG 52px / "⏳" emoji in UI | GENERATE | high | public/icons/hud/hourglass.png | not generated (rate limit) |
| magnifier | app/page.js:135,201, app/login/page.js:58, app/play/[id]/page.js:97, room/page.js:663, diagnosis/page.js:355,542, components/ui/EvidenceLog.jsx:39, components/ui/LoadingScreen.jsx:11 | inline SVG magnifier | GENERATE | high | public/icons/hud/magnifier.png | not generated (rate limit) |
| trophy | app/page.js:167,210, app/stages/page.js:236,267, diagnosis/page.js:470,504 | inline SVG trophy | GENERATE | high | public/icons/hud/trophy.png | not generated (rate limit) |
| grad-cap | app/page.js:161, app/stages/page.js:192 | inline SVG cap | GENERATE | high | public/icons/hud/grad-cap.png | not generated (rate limit) |
| logout | components/ui/LogoutButton.jsx:44,56 | inline SVG door/arrow | GENERATE | high | public/icons/hud/logout.png | not generated (rate limit) |
| star-on | app/stages/page.js:36, diagnosis/page.js:444 | SVG star, gold gradient `#opdStarGold` | GENERATE | high | public/icons/feedback/star-on.png | not generated (rate limit) |
| star-off | app/stages/page.js:36 | SVG star `#ece3f2` | GENERATE | high | public/icons/feedback/star-off.png | not generated (rate limit) |
| check | room/page.js:38, diagnosis/page.js:420, QuestPanel.jsx:97 | inline SVG check | GENERATE | high | public/icons/feedback/check.png | not generated (rate limit) |
| cross | diagnosis/page.js:420 | inline SVG x-in-circle | GENERATE | high | public/icons/feedback/cross.png | not generated (rate limit) |
| warning | diagnosis/page.js:480, app/page.js:244 ("⚠"), app/login/page.js:96 ("⚠") | SVG triangle / "⚠" glyph | GENERATE | high | public/icons/feedback/warning.png | not generated (rate limit) |
| lock | room/page.js:37, app/stages/page.js:65, QuestPanel.jsx:89-90 | inline SVG padlock | GENERATE | high | public/icons/feedback/lock.png | not generated (rate limit) |
| tooth-coin | components/game/CoinCounter.jsx:31 | inline SVG tooth coin in `.coin` | GENERATE | high | public/icons/feedback/tooth-coin.png | not generated (rate limit) |
| admin-shield | app/page.js:107 | inline SVG shield | GENERATE | high | public/icons/feedback/admin-shield.png | not generated (rate limit) |
| stopwatch | diagnosis/page.js:362,461 | inline SVG stopwatch | GENERATE | high | public/icons/feedback/stopwatch.png | not generated (rate limit) |
| xray-film | room/page.js:35 | `ICON.xray` SVG hotspot | GENERATE | medium | public/icons/exam/xray-film.png | not generated (rate limit) |
| microscope | room/page.js:36,453,496 | `ICON.histo` SVG | GENERATE | medium | public/icons/exam/microscope.png | not generated (rate limit) |
| flask | room/page.js:521, components/game/Quiz.jsx:48 | inline SVG flask | GENERATE | medium | public/icons/exam/flask.png | not generated (rate limit) |
| report-page | room/page.js:597,623 | inline SVG report | GENERATE | medium | public/icons/exam/report-page.png | not generated (rate limit) |
| puzzle-piece | room/page.js:455 | inline SVG puzzle | GENERATE | medium | public/icons/exam/puzzle-piece.png | not generated (rate limit) |
| crossword-grid | components/game/CrosswordOverlay.jsx:47 | inline SVG grid | GENERATE | medium | public/icons/exam/crossword-grid.png | not generated (rate limit) |
| patient-avatar | components/ui/Avatar.jsx:16, PatientRecord.jsx:39 | inline SVG person (fallback) | GENERATE | medium | public/icons/exam/patient-avatar.png | not generated (rate limit) |
| specimen-slide | room/page.js:537,539 | inline SVG specimen cap 16px | GENERATE | medium | public/icons/exam/specimen-slide.png | not generated (rate limit) |
| zoom-in | room/page.js:548 | inline SVG magnifier + plus 17px | GENERATE | medium | public/icons/exam/zoom-in.png | not generated (rate limit) |
| clock (timer) | components/ui/GameTimer.jsx:51 | SVG, stroke colour changes warn/danger | KEEP CSS | - | - | - |
| back / chevrons | room/page.js:382,606, app/leaderboard/page.js:106, PatientRecord.jsx:80 | SVG chevron | KEEP CSS | - | - | - |
| refresh | app/leaderboard/page.js:176 | SVG arrows | KEEP CSS | - | - | - |
| play | app/page.js:157, app/stages/page.js:200,245 | SVG triangle inside button | KEEP CSS | - | - | - |
| pen | app/page.js:186, HistoMatchOverlay.jsx:145 | SVG pen | KEEP CSS | - | - | - |
| logo hat | app/page.js:118 | SVG logo | KEEP CSS | - | - | - |
| sun / rays | app/page.js:171 | SVG decoration | KEEP CSS | - | - | - |
| match lines, drag dots, hand, check states | HistoMatchOverlay.jsx:155,165,201,233,260 | interactive SVG | KEEP CSS | - | - | - |
| crossword checks / arrows | CrosswordPuzzle.jsx:219,228,238, CrosswordOverlay.jsx:55 | interactive SVG | KEEP CSS | - | - | - |
| star gradient defs | app/stages/page.js:22 | `<linearGradient>` | KEEP CSS | - | - | - |
| coach emoji | room/page.js:306-324, diagnosis/page.js:201 | emoji inside coach text strings | KEEP CSS | - | - | - |

## Sheets

| Sheet | Grid | Items (left→right, top→bottom) | Priority | Raw file | Status |
|---|---|---|---|---|---|
| hud | 3×3 | home, patient-file, evidence-log, quests, hourglass, magnifier, trophy, grad-cap, logout | high | public/icons/raw/hud.png | not generated (rate limit) |
| feedback | 3×3 | star-on, star-off, check, cross, warning, lock, tooth-coin, admin-shield, stopwatch | high | public/icons/raw/feedback.png | not generated (rate limit) |
| exam | 3×3 | xray-film, microscope, flask, report-page, puzzle-piece, crossword-grid, patient-avatar, specimen-slide, zoom-in | medium | public/icons/raw/exam.png | not generated (rate limit) |

## Prompts

### Sheet 1: hud

```
STYLE: flat 2D cartoon game icons for a bright, playful detective game. Thick bold black outline (#111111, about 6% of the icon size, same weight on every item), rounded corners and rounded line ends, flat solid color fills, one small white gloss highlight per item allowed, no gradients, no texture, no 3D render, no drop shadow. Use ONLY this palette: blue #2f86d6, dark blue #1f5fa8, light blue #5fb0ee, navy #163a5c, pale blue #d3e7f6, sky #eef7fe, amber #ffb43d, dark amber #f59014, mint green #25c878, coral #ff6f91, gold #ffc24d, deep gold #f0930e, white #ffffff. NO text, NO letters, NO numbers, NO symbols that look like writing, NO watermark, NO signature. Background: plain solid pure white #FFFFFF everywhere, no vignette, no frame, no grid lines, no cast shadow on the ground. Every item is centred in its own equal grid cell, about 65% of the cell size, front view, with generous white space so items NEVER touch each other or the cell edges.

Make ONE square image: a 3 columns × 3 rows sprite sheet of 9 game HUD icons, in this order (left to right, top to bottom):
1. home: a small house, blue #2f86d6 walls, dark blue #1f5fa8 roof, amber door
2. patient-file: a manila case folder with a pale blue sheet sticking out and a small paper clip
3. evidence-log: a closed notebook, blue cover, white page edges, a coral bookmark ribbon
4. quests: a clipboard with three short blank lines and three small mint check boxes (no writing)
5. hourglass: a navy-framed hourglass with amber sand
6. magnifier: a detective magnifying glass, navy handle, light blue lens with a white glare
7. trophy: a gold #ffc24d trophy cup with deep gold #f0930e shading, two handles, blue base
8. grad-cap: a navy graduation mortarboard cap with an amber tassel
9. logout: a blue door slightly open with a coral arrow pointing out to the right
```

### Sheet 2: feedback

```
[STYLE BLOCK as above]

Make ONE square image: a 3 columns × 3 rows sprite sheet of 9 game feedback icons, in this order (left to right, top to bottom):
1. star-on: a plump five-point star, gold #ffc24d with deep gold #f0930e lower half, white gloss
2. star-off: the same plump star shape, filled pale grey-lilac #ece3f2 (empty slot)
3. check: a mint green #25c878 round badge with a thick white check mark
4. cross: a coral #ff6f91 round badge with a thick white X
5. warning: a rounded amber #ffb43d triangle with a thick navy exclamation mark shape (a bar and a dot)
6. lock: a closed padlock, blue body, navy shackle, amber keyhole
7. tooth-coin: a round gold coin with a white cartoon molar tooth embossed in the middle
8. admin-shield: a blue shield with a white star in the centre
9. stopwatch: a round stopwatch, white face, navy rim, blue button on top, one amber hand
```

### Sheet 3: exam

```
[STYLE BLOCK as above]

Make ONE square image: a 3 columns × 3 rows sprite sheet of 9 dental-pathology exam icons, in this order (left to right, top to bottom):
1. xray-film: a dental x-ray film, navy #163a5c rounded rectangle with a light blue molar silhouette
2. microscope: a lab microscope, blue body, navy base, light blue eyepiece
3. flask: an Erlenmeyer flask with mint green liquid and two white bubbles
4. report-page: a white report sheet with a blue header bar and three blank pale blue lines (no writing)
5. puzzle-piece: a single jigsaw puzzle piece, amber
6. crossword-grid: a small 3×3 crossword grid, some squares blue, some white, NO letters
7. patient-avatar: a round avatar badge, sky #eef7fe circle with a simple blue person bust (head and shoulders)
8. specimen-slide: a glass microscope slide, pale blue with a coral tissue sample dot in the centre
9. zoom-in: a magnifying glass, navy handle, light blue lens with a thick white plus sign inside
```

From sheet 2 on, attach the approved first sheet and add: "Match the exact art style, line weight and palette of the attached image."
