# Spinning Wand — notes for Claude Code

Spinning magic wands: a twisted rope stick, a handle, a topper, and a rider (a dancer with a pleated
ribbon skirt, a petal lady whose skirt is jointed petals like octopus tentacles, or a plain sleeve)
that spins as it slides down the stick. One of Clark's Valencia
Modelers, meant to be served by the hub (`clarkstyx/modeler-hub`) at `/m/wand-spinner/`. Clark is a
beginner programmer who vibe-codes: explain in plain words, keep changes small, and verify in the browser.

## Layout

- `src/core/` parameters and the rope profile (`params.ts`), presets, settings file round-trip
  (`recipe.ts`), parameter checks (`validateParams.ts`).
- `src/geometry/` manifold-3d builders: `rope.ts` (rope profile, twisted extrusion, lathe),
  `parts.ts` (stick, handle, topper), `rider.ts` (dancer and sleeve), `petals.ts` (petal lady and
  her print-in-place petal joints), `figure.ts` (an uploaded STL as her body: fit the stick's line,
  collar, hole), `colours.ts` (colour split),
  `buildWand.ts` (plate layout, assembled-view matrices, overhang check).
- `src/pipeline/` runs everything in a Web Worker; `generate.ts` validates every mesh and blocks
  export on errors.
- `src/export/` 3MF writer; `src/ui/` React sidebar and the three.js preview (assembled / plate).
- `src/shared/` is a **copy** of the hub's `packages/geometry/src/` (kernel, shapes, mesh checks,
  3MF/STL, text). Each file says so in its header. Shared fixes belong in the hub package first.

## Conventions

- Lengths are millimetres everywhere in code.
- Parts never overlap, every exported mesh is watertight, colours become 3MF filament slots.
- Print orientation is part of the design: every part prints standing as placed, no supports.
  Nothing leans past 45° (the rope's twist included: `ropeLean`).
- The stick, the rider's hole and the handle's socket all use the same twisted rope profile, so
  any rider fits any stick with the same rope settings. Defaults match gobotoru's Magic Octopus
  Wand stick; keep them so riders stay compatible.
- New riders go in `rider.ts` as a `RiderStyle`: build the figure hem down around the z axis,
  subtract `twistedRope(p, …, p.riderClearance)` for the hole, colour it with `splitByColour`,
  and return `whole` so the overhang check sees the figure in one piece.
- Petal joints print in place: each link must keep ≥ 0.4 mm from its neighbour as printed and swing
  0–90° without touching. `npx tsx scripts/check-petals.ts` and the tests check both; run them after
  any change to `hinge()` in `params.ts` or to `petals.ts`.
- A model body (STL) is a separate print (object `figure`, a `companion` of the rider) because it
  needs supports and the petals must never get any. The stick either runs through her (`stickPath:
  "through"`, auto-fitted, collar where she is thin) or up a pole behind her (`"pole"`), or up the pole she holds in the model
  (`"grip"`: the line inside the model for most of its height, swapped for the wand's pole). The worker
  loads the sample named by `figureSample` (`src/assets/<id>.stl.gz`) on first use, unless an STL
  was uploaded; tests and `npm run validate` load samples from disk. `legCut: "hem"` cuts her legs
  off where they join into one piece; `lowerBody` puts octopus legs (`petalShape` petal/tentacle) or
  a pleated ribbon skirt (`buildModelSkirt` in `rider.ts`, waist sized to her hem) under her.
  `figureJoin: "peg"` puts a keyed peg on that part's top and a socket in her base (no glue; the stick
  holds them together); her hole's twist carries on from the part below (`buildModelFigure(p, lift)`).
  Big STLs: shrink them with manifold's `simplify` (keeps them closed) before adding a sample.
- **Not yet verified by a print.**
- Keep `base: "./"` in `vite.config.ts`; the hub passes its own `--base` when it builds.

## Commands

```bash
npm install
npm run dev        # http://localhost:5186
npm run check      # typecheck + vitest + build
npm run validate   # every preset and edge case, writes out/*.3mf
```
