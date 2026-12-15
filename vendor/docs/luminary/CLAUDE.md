# CLAUDE.md — handover notes for Claude Code

Owner: Clark (vibe coder, beginner programmer). Keep explanations plain, deliver complete files,
comment the code. Same stack and dark-sidebar UI conventions as the sibling modelers in
`D:\Projects\valencia-ai` (keychain-modeler, letter-bead-modeler, jerry-can-modeler).

## State of the scaffold (v0.1.0)

Working end-to-end: pattern PNG → polygons → manifold build → three.js preview → multi-part 3MF.
`npm run test:geometry` builds a 63.5×127 mm lantern from `laurel-columns.png`:
- preview (viewer): ~0.5 s, body 8k + relief 17k tris; ~0.2 s when only non-pattern sliders move
- export (3MF): ~1 s, body 22k + relief 65k tris (was 124k before Douglas-Peucker), 20 cutouts, 50 relief shapes.

Build pipeline: `App` → `src/buildClient.js` → web worker `src/lib/build.worker.js` →
`createBuilder()` in `build.js` (caches pattern polygons; `DETAIL.preview` / `DETAIL.export` set
mesh detail). The viewer always shows the preview mesh; Export does a fresh full-detail build + 3MF
inside the worker.

Viewer: warm point light inside the lantern (no fall-off, shadow-casting so only light through the
holes gets out) + a preview-only LED tea light on the floor; looking through a hole shows the lit far
wall. Shadows re-render only when the model changes. Toggle "Light on/off" bottom-right.

"More leaves" (`extraLeaves`, `leafGap`, `holeMargin`; `densifyRelief` in `pattern.js`): copies the
relief half a leaf-spacing up its own stems (spacing auto-detected), keeps a groove between old and
new leaves, and keeps plain wall around every hole so cutouts never change. Pixel-mask step, before
contouring. Roughly doubles relief tris (laurel-loose export ≈ 116k).

"Slant" (`slant`, degrees): shear applied to the traced polygons (u += tan(slant)·(v − wall middle)).
The wall wraps, so the seam still lines up.

"Holes in the gaps" (`holes: 'gaps'`, `holeSize`, `minHole`, `holeMargin`; `gapHoles` in `pattern.js`):
ignores the sheet's white shapes and greedily fits pointed leaf-shaped slots into the open wall,
biggest gaps first, tried at 5 tilts, each ≥ `holeMargin` from leaves and ≥ 2×`holeMargin` from other
slots. ~0.4–0.8 s per polygon build. Default is still `holes: 'sheet'`, `slant: 0` (output unchanged).

## Known gaps / TODO (rough priority)

1. ~~Web worker~~ — done (`src/lib/build.worker.js`, latest-wins preview requests).
2. ~~Relief triangle count~~ — done (Douglas-Peucker + `DETAIL` preview/export levels in `build.js`).
3. **Second relief colour** — `classify()` already splits darker-grey into `relief2`; untested
   with a real 2-colour sheet. Colour is hard-coded lavender `#7b4fa3` in `build.js` → add pickers.
4. **Tile fit mode** — last tile at the top is clipped by the wall rect implicitly (polygons extend
   past `wallTop`); should intersect with the pattern rect so cutouts never reach into the rim.
5. **Overhang guard** — warn when `reliefDepth > 2.5` or when relief shapes overhang > 50° (horizontal
   leaf undersides). Could add an optional 45° chamfer under relief shapes.
6. **Seam check** — compare left/right columns of the sheet and show a warning if mismatch > 2%.
7. **Thin-feature check** — erode the relief mask by 1 mm and warn if > 10% vanishes (stems too thin
   for a 0.4 nozzle). Same check the Etsy "digital file" buyers will need as a warning.
8. **Export options** — STL (merged) in addition to 3MF; Bambu-specific 3MF (model_settings.config)
   so colours auto-map to AMS slots.
9. **Presets** — buttons for 4" / 5" / 6" and tea-light / LED-candle recess.
10. Hosting on the Mac mini behind the shared modeler picker; Etsy "digital file only" listing copy
    (use the `printable-launch-kit` skill when ready).

## Conventions

- All dimensions in mm; UI shows inches alongside.
- Z up, bed at Z=0, part names `body` / `relief1` / `relief2` (3MF part names and colours).
- Keep `src/lib/*` free of React/DOM so the Node test keeps working (`loadSheet` is the only
  browser-only helper in `pattern.js`).

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01HzEWN6v8RPZGwmmKcpe5PD
