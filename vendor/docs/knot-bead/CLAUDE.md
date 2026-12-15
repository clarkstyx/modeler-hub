# Knot Bead — notes for Claude Code

Paracord knot beads that slide onto the cord, and aglets (cord end caps with a locking clip): snake knot, coil wrap, twisted rope and round braid looks, printed standing up in batches. One of Clark's Valencia Modelers. The hub (`clarkstyx/modeler-hub`) clones this repo, builds
it with `vite build --base=/m/knot-bead/` and serves it at `/m/knot-bead/`, open to everyone (Free tier). Clark is a beginner
programmer who vibe-codes: explain in plain words, keep changes small, and verify in the browser.

This modeler started inside the hub under `modelers/knot-bead/` and moved here with its git history.

## Layout

- `src/core/` parameters (`params.ts`), presets, settings file round-trip (`recipe.ts`),
  parameter checks (`validateParams.ts`).
- `src/geometry/` manifold-3d builder: `buildBead.ts` (one bead as a closed ring-by-ring mesh, bore chamfers, end fades).
- `src/pipeline/` runs everything in a Web Worker; `generate.ts` validates every mesh and blocks
  export on errors.
- `src/export/` 3MF writer; `src/ui/` React sidebar and the three.js preview.
- `src/shared/` is a **copy** of the hub's `packages/geometry/src/` (kernel, shapes, mesh checks,
  3MF/STL, text). Each file says so in its header. Shared fixes belong in the hub package first;
  then copy the changed files here so the two stay the same.

## Conventions

- Lengths are millimetres everywhere in code.
- Parts never overlap, every exported mesh is watertight, colours become 3MF filament slots.
- Print orientation is part of the design. Beads print standing up as placed, no supports. Plates are packed to fit the bed, each bead its own object.
- The coil is the pattern that matches Clark's reference photo (overlapping wraps, 7 of them, rounded ends); it is the default. Each wrap is a scale: a short steep lip on its underside (that is where the overhang is, about 55°), then a convex fall that tucks under the next wrap. `coilCords` (1 to 3) is how many cords wrap together, which sets how much the wraps lean. The coil mesh is built on a grid whose rows follow the wraps (so the lip is a clean edge), then cut flat at the ends and the chamfers cut with cones; the other patterns use the plain ring-by-ring builder.
- `holes: 2` makes an oval for a cord loop: the outline is a segment (±holeSpacing/2) grown by the radius, and every pattern runs round it by length (`outlinePoint` in `params.ts`). The outside is built round a slot, then the slot is filled, the two holes drilled and chamfered (`cutHoles`). Checked by genus = 2 in the tests.
- `product: "aglet"` makes cord end caps instead of beads (`core/aglet.ts` for sizes, `geometry/buildAglet.ts` for shapes). Each aglet is two objects: the cap (turned profile, keyhole socket cut up from the open end, which stands on the bed) and a flat U clip. The clip goes in U first, so every barb ramps towards the U and has its sharp edge facing away from it. A test seats the clip in the socket and checks they touch only at the lock barbs.
- **Not yet verified by a print:** the bore for 550 cord and how the snake and coil presets look. The hub's `docs/PRINT_VALIDATION.md` records
  defaults and test results; update it there.
- Keep `base: "./"` in `vite.config.ts`; the hub passes its own `--base` when it builds.

## Commands

```bash
npm install
npm run dev        # http://localhost:5189
npm run check      # typecheck + vitest + build
npm run validate   # every preset and edge case, writes out/*.3mf
```
