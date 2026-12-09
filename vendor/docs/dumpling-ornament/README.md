# Dumpling Ornament Generator

A browser app that builds a parametric dumpling-in-a-bamboo-steamer ornament with a personalised name, previews it live in 3D, and exports a slicer-ready multi-part 3MF (plus STL and SVG). Every printed layer is real, independent geometry with its own thickness and colour slot, so the same engine can later carry accessories and other characters.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # vitest (geometry, text fit, exports, store, UI)
npm run typecheck
npm run build      # production bundle in dist/
```

Node 20 or newer. The first page load initialises the manifold-3d WASM kernel and fetches the font from `public/fonts/`.

## Layout

- `src/engine/` — character-agnostic: manifold kernel wrapper and 2D shapes, text layout and auto-fit, Z resolution, printability validation, 3MF/STL/SVG exporters, accessory types.
- `src/characters/dumpling/` — the dumpling itself: state schema and defaults, constants, one builder per part, the accessory registry, and `buildOrnament(state, font)` which produces the `OrnamentModel` that the preview and every export read.
- `src/app/` — React UI: store (undo/redo, save/load), engine bootstrap, 3D viewport, and the Design / Layers / Print tabs.
- `docs/superpowers/specs/` and `docs/superpowers/plans/` — the design doc and the implementation plan this code follows.

## Your own picture

Pick **Design → Your picture** and upload any image (PNG with a transparent background works best; cartoons, stickers and clip art give the cleanest result). The app removes the flat background, cuts the picture into 2–4 filament colours, and builds the same stacked ornament: the darkest colour is the base and shows through as outlines, every other colour is its own layer, and an optional name plate sits underneath. The code is in `src/characters/image/` (`quantize.ts` colour-cuts the pixels, `trace.ts` turns them into outlines, `build.ts` builds the model).

## Adding an accessory

1. Create `src/characters/dumpling/accessories/<id>.ts` exporting an `AccessoryDefinition` (see `src/engine/accessories/types.ts`). Each layer declares its anchor, tier (`behindBun`, `detail`, `top`), the part it rests on, a palette slot, a thickness, and a `build` function that returns geometry in accessory-local space (origin at the anchor).
2. Add the id to `ACCESSORY_IDS` in `src/characters/dumpling/schema.ts` and register the definition in `accessories/registry.ts`.
3. Write a test like the stub in `tests/characters/dumpling/build.test.ts` ("accessory registry"): the layer builds, sits at the right Z, and does not overlap the bun.

The dropdown, the Layers tab rows, and the exports pick the new accessory up automatically.

## MakerWorld bundle (one command)

```bash
npm run makerworld:bundle
```

Exports only the free **Original** style (blank name plate, plus a sample-name copy for photos) and builds `makerworld-bundle/` (not committed): `1-upload-files/` (pre-coloured 3MF + STL), `2-photos/` (four 1600 × 1200 JPEGs, cover first), `3-listing-text.md` (title, description, tags, license, print-profile notes) and `CHECKLIST.md`. Edit `scripts/makerworld-bundle/listing.json` for the title, tags, sample name and Patreon link. The other nine styles and the customiser stay on Etsy / Patreon on purpose. On Windows set `CHROMIUM_PATH` or have Chrome/Edge installed.

## Etsy bundle (one command)

```bash
npm run etsy:bundle
```

Exports all 10 styles with the app's own code and builds `etsy-bundle/` (not committed):

- `1-digital-files/`: what buyers download, within Etsy's limits (≤ 5 files, ≤ 20 MB each): the START-HERE PDF guide, a zip of pre-coloured 3MFs, a zip of STLs, and the Fredoka font.
- `2-listing-photos/`: 16 photos (2700 × 2025) rendered from the real files, in upload order.
- `3-listing-text.txt`: title, 13 tags and description, checked against Etsy's limits.
- `4-pinterest/`: the pins and their text.
- `CHECKLIST.md`: what's left to do by hand, plus any limit that failed.

Edit the title, tags, styles or sample name in `scripts/etsy-bundle/listing.json` and the description in `scripts/etsy-bundle/description.txt`. Rebuild the guide PDF first (`npm --prefix docs/customer-guide run build`) when the guide changes. Needs a Chromium/Chrome (set `CHROMIUM_PATH` if it is not found).

The 3MF export includes `Metadata/project_settings.config` (from `src/engine/export/bambuProjectSettings.json`, a Bambu Studio 2.8 project for a Bambu Lab A1 with 4 × PLA) with each style's colours. Bambu Studio and OrcaSlicer both open it as a project with the design colours, even when the user has only one filament set up; a user with another printer picks theirs and the colours stay.

## Before printing

Follow [docs/slicer-check.md](docs/slicer-check.md) once with the default design; it is the gate before accessory work starts.
