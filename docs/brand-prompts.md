# Brand art — generated in ChatGPT (logo: chat "Create Dental Icons Sprite Sheet"; the rest: chat "Create game background")

Backups of everything replaced: `C:/Users/LENOVO/opd-asset-backup/2026-12-08/` (full-size generated PNGs in `generated/`)
(Supabase backgrounds as they were, old `public/bg`, and the old home/stages/globals code).

| Asset | Status | Raw | In game |
|---|---|---|---|
| Title logo | done 2026-12-08 | `public/brand/raw/logo.png` | `public/brand/logo.webp` via `components/BrandLogo.jsx` (old CSS logo is the fallback) |
| Main background 16:9 | done 2026-12-08 | backup `generated/opd-main-bg.png` | `public/bg/main.webp` as `--opd-bg` in globals.css (Supabase `background/main.png` no longer read, left untouched) |
| Main background 9:16 (phones) | done 2026-12-08 | backup `generated/opd-main-bg-tall.png` | `public/bg/main-tall.webp` when the screen is taller than 4:5 |
| Histology room 16:9 | done 2026-12-08, NOT live yet | backup `generated/opd-histo-room.png` | `public/bg/room-histo.png` is only the last fallback; to show it, upload the PNG in Admin as case 0 (and case 1) "Microscope lab background" |
| Stage button art (case folder) | done 2026-12-08 | backup `generated/opd-stage-folder.png` | `public/brand/stage-folder.webp` on `.opd-stage:not(.locked)` (number in code; locked stays a flat dashed circle) |

Cut a logo-style image (white background → transparent): `node scripts/cut-logo.mjs <in> <out>`.

## Prompts (send one at a time, in the same chat so the style matches the icon sheets)

### Main background 16:9
```
Make ONE wide 16:9 landscape image: a background for the title screen of the game, in the same flat 2D cartoon style as the icon sheets above, with clean thick dark outlines and flat fills, no realistic lighting, no glow, no blur. A cozy dental-pathology detective office: warm cream wall, light wood desk along the bottom third. Props only at the far left and far right edges: a cork evidence board with blank photo cards and red string, a microscope, a stack of books with plain spines, a magnifying glass, a tooth-shaped mug, a potted plant. The centre 60% of the image is calm, almost empty wall with very little detail, reserved for the game menu. Use only the palette from the icon sheets plus cream and light wood. Absolutely no text, letters, numbers, labels, logos or watermark anywhere.
```

### Main background 9:16 (phones)
```
Make ONE tall 9:16 portrait image: the same title-screen background as before, same style and palette. Props only along the top edge and in the bottom 20% (desk edge, mug, books, magnifying glass, plant); the whole middle is calm, almost empty cream wall for the game menu. No text, letters, numbers, labels, logos or watermark anywhere.
```

### Histology room 16:9
```
Make ONE wide 16:9 landscape image: a bright histology lab room for the game, same flat 2D cartoon style as the icon sheets above, clean thick dark outlines, flat fills. Microscope on a peach wood counter at the left, slide trays and reagent bottles, a potted plant at the right, and a large wall monitor in the centre that is switched OFF with a plain light-grey blank screen. Cream walls, peach wood, accents from the icon palette. No microscope images, no tissue patterns on any screen or poster, no text, letters or logos anywhere.
```

### Stage button art
```
Make ONE square image of a single game level button: a chunky detective case-file folder badge seen from the front, amber folder (#ffb43d with #f59014 shading) with a blue tab, a large empty white round label in the centre left blank (the level number is added in code), a small coral paper clip, thick bold black outline #111111, flat fills, one small white gloss highlight, same style as the icon sheets above. No text, no numbers, no letters. Plain solid pure white #FFFFFF background, item centred at about 75% of the image, no shadow.
```
