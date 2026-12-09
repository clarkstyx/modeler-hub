# Pop Socket Text Modeler

Type a word or two and get **puffy bubble letters** as a colour-ready 3MF for your pop socket, in the browser. The flat back glues onto any pop socket top; or add a backing disc and glue that.

Made after a request in a 3D printing group for a custom "THAT GIRL" pop socket: pink inflated letters, stacked on two lines, tilted, with little gems set into them. Nothing on MakerWorld did custom bubble text for a pop socket, so this does.

Sibling of [image-keychain-modeler](https://github.com/clarkstyx/image-keychain-modeler): same Vite + React + three.js stack and the same Bambu-friendly 3MF writer, but the geometry here is built with [manifold-3d](https://github.com/elalish/manifold), so every part is a watertight solid and no two parts overlap.

## How it works

**Default look** (also *Start over*): the groovy disc. Groovy Upright, upright letters (no wobble), 6 mm straight walls with a crisp flat top (a rounded top shows as a second outline round each letter), 6% bell-bottom flare, +8% letter spacing (so the flared feet stay apart), 1.5 mm border of disc. *Free-form photo preset* brings back the original puffy, wobbly bubble letters.

1. **Text**: up to three lines in one of eleven bundled bold fonts (they work offline). Five free Google fonts give the 70s retro look of the popular round phrase and name toppers; all are SIL Open Font Licence (free for products you sell, licences in `src/fonts/`) and were converted with `scripts/make-typeface.mjs`. They were picked from about 45 free Google display fonts rendered side by side:
   - **Groovy Upright** ([Gluten](https://fonts.google.com/specimen/Gluten) Bold, the default): upright and round; best for phrases.
   - **Groovy Heavy** (Gluten Black): the same, fatter. Closest to the bold groovy phrase toppers on bigger designs (50 mm and up); at 40 mm the holes in O, A and P get small.
   - **Retro Swirl** ([Kavoon](https://fonts.google.com/specimen/Kavoon)): best for one-word names in the wavy circle (letters stay readable when stretched tall).
   - **Groovy** ([Shrikhand](https://fonts.google.com/specimen/Shrikhand)): slanted 70s script-like capitals.
   - **Cherry Pop** ([Cherry Bomb One](https://fonts.google.com/specimen/Cherry+Bomb+One)) and **Fat Bubble** ([Bagel Fat One](https://fonts.google.com/specimen/Bagel+Fat+One)): rounder, softer bubble letters.

   Picking a font also sets a matching *Puff* (0.2–0.3 mm for the fat fonts, 0.9 mm for the plain ones). **Bell-bottom flare** turns any font groovy: the lower 60% of every stroke is thickened in ten bands (each band offset with round joins, most at the baseline, fading upward), so stems end in round swollen feet like 70s lettering. 8–12% suits phrases, about 5% names. *Groovy disc preset* (phrases): Groovy Upright, 7 mm straight walls, flat top, 6% flare, +8% spacing, lilac on purple. *Wavy name preset*: Retro Swirl, wavy circle, letter spacing +6%, 5% flare, 7 mm walls. Every other letter is tilted (*wobble*) and nudged up or down (*bounce*) for the hand-drawn look, and the whole word can be tilted.
   - **Round** (default): the word block is squeezed into a circle of the chosen *Diameter*, the way a name phone-grip topper is made. Lines are widened to match the longest one (letters up to 2.2× wider, then extra spacing; spaces between words are never widened), the block is stretched to fill the circle top to bottom, letters at most 3.5× taller; the bell-bottom flare is made round in the stretched shape, so feet stay round instead of running together (*Fill the circle*, 0 keeps the letters' proportions) and its corners are pushed in along a square-to-disc mapping (*Roundness*). Straight edges are subdivided first so they bend smoothly.
   - **Short middle line** (round shapes): a middle line under 60% of the longest one, a connector word like WITH, BUT or ON, is drawn smaller (*Short line size*, 65% by default) and widened to fill about 62% of the width (spread only a little), then centred. With three lines like this the first and last lines **bend towards each other**: the first keeps its top edge and its letters grow downwards towards its ends, the last keeps its bottom edge and grows upwards, so they meet at the sides and the middle word sits in an eye-shaped gap with no empty corners.
   - **One line in Round** is laid out like *Wavy circle* automatically, so a single word or name always fills the circle.
   - **Wavy circle**: made for a single name. The letters are stretched as tall as the circle, however short the word, and stay upright: each letter keeps its place across and only its height follows the circle, so the middle letters are tallest and the end ones shorter (the word spans 84% of the width, so the end letters keep over half the height). *Wavy name preset* sets it up in Retro Swirl, pink on white.
   - **Individual letter gaps** (under *Letter spacing*, folded away): one slider per pair of neighbouring letters, in % of the capital height on top of the overall spacing. Negative pulls a pair together, positive pushes it apart; use it when a thin letter such as I gets swallowed by its neighbours or two letters leave a hole. Saved with the design.
   - **Free**: natural letter shapes at a chosen *Design width*, like the "THAT GIRL" photo that started this. The capital-letter height follows and is shown under *Check*.
2. **Bubble shape**: *Puff* inflates the letters with round joins until neighbouring letters (and lines) fuse into one blob. The blob is extruded as a straight wall plus a rounded top: a stack of thin slabs each eroded a little more along a quarter-circle profile, which the slicer prints as a smooth pillow. If the letters are still separate pieces, a note says so: raise *Puff* or tighten the spacing.
3. **Gems (switched off and hidden in the app for now; the code is kept)**: diamonds (faceted), hearts, stars or round studs scattered over the letters, never near an edge, with a minimum distance between them. *Shuffle positions* tries a new layout. Each gem's lower half is cut out of the letters and the gem fills the pocket, so the two colours never overlap and the gem reads as set into the letter.
4. **Backing** (optional): in round mode the disc is exactly the design circle, and *Border round the letters* (1.5 mm by default) leaves bare disc showing round them like the groovy toppers. At 0 the letters run to the very edge (over the disc's rounded top edge) and a single name spans 93% of the width instead of 84%, so almost no disc shows. In free mode *Outline plate* hugs the letters by a border and *Round disc + outline* adds a disc under them, like the white PopGrip top showing round the letters in the photo. The plate always covers the whole underside of the letters, so the print needs no supports.
   - **Keyring loop (keychain version)**: adds a round tab with a hole above the plate (9 mm loop, 4.5 mm hole by default, wall at least 1.5 mm), in the plate's colour, so the same design sells as a matching keychain. The hole starts 1 mm above the plate edge, so it never cuts the letters. With the loop on, the glue-face check is skipped.
5. **Check**: size, each part with its filament slot and volume, and notes about anything that will not print well.
6. **Download 3MF**: one object with parts named `Letters`, `Gems` and `Base`, one `m:colorgroup` per colour and `Metadata/model_settings.config`, so Bambu Studio and OrcaSlicer put every part on its filament straight away. STL (single colour) and a settings file are also available. The 3MF keeps your settings: open it again in the app with *Open a saved 3MF or settings file…* to carry on editing.

## Grip hardware and fit

Grip dimensions live in `src/hardware.js`, apart from the decorative generator, as presets with an overall diameter, the flat **bonding face** the topper glues to, the overhang past it, the topper diameter that follows, a backing thickness, the attachment method and a **verification status**. The PopGrip numbers come from the Amazon Merch on Demand PopSockets FAQ: a 1.56 in (39.6 mm) top, artwork printed full-bleed over the whole top button, and an inner safe zone (about 84% of the diameter in its template drawing, about 33 mm) where printing is guaranteed; the safe zone is taken as the bonding face. Published sizes describe the printed face, not the glue face, so nothing here claims a universal fit.

| Preset | Topper | Status |
|---|---|---|
| PopSockets PopGrip top, glued on (default) | 40 mm on a 39.6 mm top (covers it completely) | **Partly tested:** a 38.5 mm print left a ring of the old top showing, so the default is now 40 mm |
| Generic 40 mm expandable grip | 38 mm on an assumed 36 mm face | **Unverified: physical fit test required** |
| Custom measured flat-top grip | your measured face + overhang | your own measurement |
| PopSockets swappable top, snap-in | 39.6 mm | **future**: the twist-lock connector has not been measured, so it is listed but not selectable and no snap geometry is generated |

Picking a preset sets the topper diameter and backing thickness (both still editable). *Check* then reports the flat glue face in mm² and how much of the grip's bonding face it covers, and warns when it is less than full. **Download calibration set** gives three plain 2 mm toppers at 39, 40 and 41 mm with their size on top: print them once, hold them on the grip, and design to the one that fits. Adding a grip is one entry in `hardware.js`; a snap-fit preset gets its geometry only after a real connector has been measured with calipers.

## Print checks

Made for a 0.4 mm nozzle, 0.2 mm layers and PLA, with up to four filaments; the nozzle, layer height and the thinnest stroke worth keeping (0.8 mm by default) are settings. Every build:

- is built with real booleans (manifold-3d), so every part is a watertight solid and no two parts overlap: gems are cut out of the letters, inlaid letters out of the backing;
- has a flat, full-size underside at z = 0 for gluing; only the backing's *top* edge is rounded (0.5 mm, in steps of one print layer);
- builds the rounded letter tops in steps of one print layer, so the slicer sees predictable Z transitions;
- flags letter strokes thinner than the minimum line (measured by an opening of that width), gems too small for the nozzle, letters that are separate pieces with nothing joining them, capitals under 7 mm, and a glue face smaller than the grip's;
- prints flat on the bed with no supports in every mode, because the backing always covers the whole underside of the letters.

*Relief* chooses between **raised** puffy letters (0.4 to 6 mm of straight wall plus a rounded top, 0.6 to 1 mm for a low relief) and a **flush inlay**, where the letters are sunk level into the backing with at least 0.6 mm of floor under them. *Mirror* flips the design only when ticked. Lines are centred, or left or right aligned in free mode.

## Fitting a pop socket

- **Glue-on (default, no fit risk):** the default is a 40 mm round design on a 2 mm disc (a printed 38.5 mm one left a ring of the old top showing), sized for a PopGrip top; glue its flat underside to the top of the grip with super glue or E6000. Set *Backing* to *None* to glue the letter blob itself, or switch to *Free* and 55 to 65 mm to overhang the grip like the photo.
- **Keychain:** tick *Keyring loop* under *Backing*; a 2–2.5 mm plate is strong enough for a split ring.
- **Swappable (twist-lock) PopTop:** not built. The twist-lock teeth are tiny and nobody publishes their dimensions, so a printable version needs a real PopTop measured with calipers first. The preset exists so the geometry can be added without touching the generator; open an issue with the measurements if you want it.

## Printing

- Print as exported: flat side down, letters up, no supports.
- 0.2 mm layers or finer for a smooth rounded top; 0.12 mm looks like the photo.
- Silk or pearl PLA for the shiny bubble look; white or translucent for the gems.

## Run

Requires Node 18+.

```bash
npm install
npm run dev        # opens http://localhost:5177
npm run build      # production build into dist/
npm run check      # builds 14 variants plus the calibration set in node and checks every part is
                   # watertight, every edge is shared by exactly two triangles, no part overlaps
                   # another, and the inlay is flush; writes out/*.3mf to open in the slicer
```

### Hosted page (claude.ai)

```bash
npm run build:artifact
```

writes `dist-artifact/page.html` plus `app.js`, `worker.js` and `manifold.wasm` as supporting files. Publish `page.html` with those three files alongside it. Downloads on a hosted page go through the page's downloads capability, which wraps the 3MF in a `.zip`.

## MakerWorld version

`makerworld-listing/groovy_name_popsocket.scad` is a free, basic version for MakerWorld's Parametric Model Maker: one
name, 5 groovy fonts, size, letter height, border on/off and two colours. Letter widths come from OpenSCAD's
`textmetrics()` (MakerWorld has it), so spacing is automatic; each letter is stretched to the circle's height at
its centre, given a bell-bottom flare in bands, and trimmed to the circle. Older OpenSCAD (2021.01) renders it with
estimated widths. `makerworld-listing/` also holds `LISTING.md` (upload steps, title, description, tags, free vs full comparison), a two-colour example 3MF for the Bambu print profile (made with `scripts/makerworld-3mf.mjs`) and cover renders.

## Layout

| File | What it is |
|---|---|
| `src/hardware.js` | Grip presets: dimensions, attachment method and verification status, separate from the generator |
| `src/geometry.js` | Text layout, puff, dome, inlay, gems, backing, fit and print checks, calibration set: pure functions on manifold-3d (run in node and in the browser) |
| `src/fonts/` | Groovy (Shrikhand) and Fat Bubble (Bagel Fat One) as three.js typeface JSON, with their OFL licences |
| `scripts/make-typeface.mjs` | Converts a .woff/.ttf into a three.js typeface JSON when adding a font |
| `src/worker.js` | Web Worker that loads manifold-3d and the fonts and builds the model off the main thread |
| `src/export.js` | 3MF writer, binary STL, project settings, downloads |
| `src/App.jsx` | The UI and the three.js preview |
| `scripts/check-export.mjs` | `npm run check` |
| `scripts/build-artifact.mjs` | `npm run build:artifact` |
