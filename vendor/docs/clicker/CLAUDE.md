# Clicker Maker — notes for Claude Code

Keycap name clickers (MX switches in a printed base, printed keycaps with letters, optional charm on
a dovetail). Part of Clark's Valencia Modelers; the hub (`clarkstyx/modeler-hub`) builds this repo
into `/m/clicker/`. Clark is a beginner who vibe-codes: explain in plain words, keep changes small,
and check changes in the browser.

## Conventions

- manifold-3d for all geometry, in a Web Worker. Every exported part is checked with
  `validateMesh`; never export something that fails.
- **Everything prints without support**, already in print position: base open side up, keycaps
  upright with raised letters (stem down to the rim, standing on the bed), charm face up with its loop flat on the bed and
  the dovetail slot open at the bed. Keep it that way when adding features.
- **Male dovetail on the base, female slot in the charm.** Charm slides down from above.
  `charmKeyring` on the charm's head, always centred: "loop" (default, round, `placeLoop(…, true)`:
  sits on the head, e.g. between a bunny's ears, rising at most its own size; the picture makes way
  under it) or "tag" (oblong slot, `placeTag`, `slotLength` × `slotWidth`, `tagHeight` thick, resting
  on the ear tips). Both go through `placeHole()`; small gaps they trap are filled.
- Sizes come from measured references: `docs/REFERENCE_MEASUREMENTS.md`. Change a default only
  with a reason (a print test), and update that file.
- The brand is hidden by default: written into the 3MF's Designer/CopyRight fields, not on the
  plastic (like the NSHOP 7-key). `brandMark` can put it under the first switch or on the side.
- Clark slices in **OrcaSlicer / Anycubic Slicer**, not Bambu Studio. They import our 3MFs as
  geometry on one plate (no plate list), so multi-colour downloads are one 3MF per main colour in a zip.
- Pictures: `src/art/` holds the Valencia Kawaii SVG library (138 files in ten groups: 60 traced from Clark's charm pictures via the Icon Bead Modeler's charms (`scripts/flatten-charm-svg.py` turns a traced charm into this flat format), the nine Bubu faces (Chibi Kitty Bubu characters with hats and hair, `scripts/draw-bubu.py`, tile + black + white + pink so a 3×3 prints on 4 spools), the nine Tiles and twelve Moods drawn by `scripts/draw-tiles.py` with a `data-tile` keycap colour, also copied into the Icon Bead modeler's `charms/Valencia`: flat polygons,
  ≤4 colours, a `translate` on each path, read by `parseSimpleSvg`, which also runs in the worker and tests) and the PNG/JPG tracer (`trace.ts`,
  following the hub's image-to-multicolor playbook). Picture colours are named ("Black", "Cream")
  so settings and reliefs are per colour.
- **My filaments** (`art/filaments.ts`, `FilamentFilter` in `ui/App.tsx`): a switch above every picture gallery (keycap faces, Shape button, charm, keycap sheet) with 4 filament slots (saved under `clicker.filaments`) and Exact / Close / Loose. It hides library pictures whose colours aren't all within that CIELAB distance of a slot; picking one sets `charmColors` for its colour names to the matched filaments and the key's colour to the filament nearest its tile, so a whole set of faces prints from the same 4 spools. Same rules as the Icon Bead Modeler's `src/filaments.js`.
- **Print check** (`geometry/printCheck.ts`, `checkPrintability`): before `fitArt` cleans a picture
  for a 0.4 mm nozzle it reports, per colour, what the cleanup will drop (pieces thinner than one
  0.42 mm line, colours losing >15 % area), strokes under 2.5 lines (fragile) and same-colour pieces
  closer than one line (they fuse). Warnings in the issues panel mean "do not print this yet". Runs
  for keycap pictures and the Shape clicker; `test/printCheck.test.ts` keeps every Bubu, Tiles and
  Moods picture warning-free at 15 mm. Run it on any new art before adding it to the library.
- `rows` (1–3) turns the bar into a grid: `derived()` gives `cols`, `width`, `keyX(i)`, `keyY(i)`;
  key i is at column i % cols, row floor(i / cols), first row at the back. Same pockets, keycaps,
  tab and dovetail as the bar (the end feature centres on `d.width`). UI: Bar / 2 × 2 / 3 × 3.
- Keycap tops are letters or, for the "clicker bar", a picture per key (`capStyle`, `keyPictures`: library
  id, drawn charm id, "upload" or "" for the letter). The worker resolves the ids itself (`keyPictures()`
  in `generate.ts`), so the UI only sends ids plus the uploaded artwork.
- Each key's keycap colour: `keyCapColors[i]`, else its picture's tile colour, else `capColor` (`keyCapColor()`).
- `mode: "stack"`: one block per key (`geometry/block.ts`) with two teardrop cord tunnels, colour per block (`blockColors`), square or rounded (`blockStyle`, via `stackParams()`, which also forces big keys); the keycap sheet can hold `block:#hex` lines. Printed and tested: square block on 4 mm paracord works.
- `mode: "initial"`: one big letter in our own font (`geometry/initialFont.ts`, "Valencia Chunky", A–Z, stems 4.6 of 10 units) is the button, the name placed on it by `geometry/initial.ts` (biggest fit, across or up a stem, raster search), built by `buildShape` with a 15.4 mm switch room and a 1.6 mm rounded top edge (`roundTop`). Rono-like look, drawn from scratch: each block rounded by up to 1.6 units (`puffed`), 1-unit round-ended notches (`notchV`/`notchH`), wedges stay sharp, a 4 % pillow bulge (`bulged`), counters as dark dots or slits ("Lines"), never holes. Not printed yet.
- Keycaps: `KEY_SIZES.block` is Clark's favourite (measured A–Z keys: 21.2 mm, 6 mm tall, 2.05 mm walls, 13 mm letters raised 1 mm), the Stackable default, with `font: "chunky"` (Valencia Chunky on the caps; `textFont()` gives a real font for words). `capShape` "tapered" (reference caps) or "straight" (upright sides, 1.5 mm × 1.1 mm quarter-round top edge, `capTopOf()` = capSize − 2.2, fills the pocket, no visible gap); `letterRelief` raised / flush / engraved for letter tops. Not printed yet.
- `printer` (`PRINTERS` in params) sets the bed, the filament slots and whether prints are split by
  colour, and makes every 3MF a slicer project for it (`slicerProjectSettings()` in `generate.ts`:
  preset names in `PRINTERS[].presets`, one PLA filament per colour in `filament_colour`,
  `inherits_group` + `different_settings_to_system` so the slicer keeps its own profile values;
  "custom" stays a plain 3MF). Write only settings both Bambu Studio and OrcaSlicer define:
  Bambu Studio rejects the whole file at the first unknown key (tested).
- Skill `.claude/skills/valencia-clicker-sculpt` (Clark's): use it when checking, designing or merging end grips; its "In the Clicker Maker repo" section maps it onto this code, and `scripts/audit_3mf.py` audits any 3MF (ours or a designer's).
- Stackable bookend designs (new ones follow `docs/BOOKEND_SPEC.md`): `baseEnds` = a design id from `art/bookends.ts` (`src/art/bookend-grips/*.json`, imported from Clark's 3MFs by `scripts/import-bookends.mts`: outline + raised colour rings, x = 0 at the end block, y = 0 on the cord line); `geometry/bookends.ts` rebuilds them (own tunnels and block cut, scaled to the block width, colours overridable in `endColors`). Keyring mode ignores them (plain ends).
- Stackable `baseEnds: "controller"`: two grip objects (`stackGrips()`), cord tunnels through them (`cordTunnels()`), inner end cut to `blockOutline()` + 0.15 mm so they hug the end blocks, no loop.
- Keyring `baseEnds: "controller"`: game-controller grips (`geometry/controller.ts`, 14 mm, own colours `gripLeftColor` / `gripRightColor` / `gripControlColor`, parts of the Base object, the bar's outline cut out of them, the ring loop on the left grip; no tag). Generic shapes, never logos or the console's name. Not printed yet.
- `styxvalMark` (default on): StyxVal watermark as in clarkstyx/styxval-watermark README §10. Metadata strings in `core/styxvalBrand.ts` (must match that repo's config.yaml); "SV" outline in `core/styxvalMark.json` (made by `scripts/make-styxval-mark.py` with the tool's own TextPath / DejaVu Sans Bold); `geometry/styxvalMark.ts` debosses 0.3 mm on the underside of every object's main part except keycaps, the charm and the Shape button, by the tool's rules (1 mm margin, 0.8 mm wall), else metadata only.
- Sheets: the keycap sheet (`sheet`: picture ids or `letter:A` with quantities) is keycaps only;
  the base sheet (`baseSheet`: `block:square|round:#hex`, `bar:N:smooth|grooves|ridges:#hex` = an N-key one-row keyring bar with that wall, older `bar:N:#hex` / `bar:#hex` use the clicker's wall and key count, kind "bases") is bases only. Its panel is steps: type (Stackable block → shape, how many or Fill a plate; Keyring bar → wall, keys, how many), colour, then + Add, which jumps to the plate.
- Fonts: `geometry/fonts.ts` (`layoutAny`, `TextFontId`) adds Lilita One and Titan One (OFL, `src/fonts/`)
  to the shared three.js fonts; `font: "chunky"` is Valencia Chunky on keycaps.
- Reliefs: `planReliefs()` (`geometry/relief.ts`) decides each colour's flush / raised / engraved and
  stack height for the Shape button, the charm and keycap pictures; part names end in the colour
  name, which is how a click on the 3D view (`Preview3D.onPick`) finds the colour to cycle.
- Charm layer colours are roles (`@base`, `@cap`, `@letter`) so a clicker prints with 3 filaments.
- `src/shared/` is a copy of the hub's `packages/geometry/src`. Fix shared bugs in the hub first.
- Dark sidebar UI, plain React, no UI framework.

- **MakerWorld** (`makerworld/`): `valencia-clicker-big-keys.scad` is a Parametric Model Maker
  model (OpenSCAD) of one setup: big keys, silhouette tray with ridges, bar, charm with a tag or
  round loop. Written by `npm run makerworld` (`scripts/make-makerworld.mts`) from
  `clicker.template.scad` plus the app's sizes, `ridgeCentres()` and each charm sliced into height
  bands. Never hand-edit the .scad; edit the template or the app, then regenerate. One file only
  (MakerWorld has no local includes), colours by `color("#hex")`, fonts by name (Lilita One).

- **MakerWorld kit** (`makerworld/valencia-clicker-kit.3mf`, `npm run kit`, `scripts/make-kit.mts`):
  one Bambu project 3MF with three named plates (`<plate>` entries in `model_settings.config`,
  plates 1.2 beds apart): bases for 1–9 keys (our own look: box, smooth walls, soft top edge, and our
  own dovetail 7.6 → 10.6 × 2.4 × 10 mm, so NSHOP charms do not fit), keycaps A–Z + 1–0 (Lilita One), and the Pets +
  Everyday pictures as charms (black body, tag end). Near-identical picture shades share one
  kit colour, so the kit needs 11 filaments, not 21. The purge tower is placed per plate (`wipe_tower_x/y`).
  Opened and sliced in Bambu Studio 2.8 with no errors (Nov 2026); opens in OrcaSlicer too.

## Check before saying it works

```bash
npm run check      # typecheck + tests + build
npm run validate   # every charm and edge case, writes out/*.3mf
npm run dev        # look at it: Assembled and Print plate views
```

The tests include an assembled-fit check: keycaps and charm must not touch the base, the charm
must be locked by the dovetail sideways and free only straight up.

## Not verified yet

The fit numbers are copied from the references but have not been printed with this design. Print
`Fit test 3MF` and record the result in `docs/REFERENCE_MEASUREMENTS.md`.
