# Can Tab Opener — notes for Claude Code

Can-tab opener keychains shaped like a little drinks can: a slot that slides over a pull tab, a
keyring tab, your word and a striped badge inlaid in colour, silver rims. One of Clark's Valencia
Modelers, made from the ribbon skirt modeler (`clarkstyx/ribbon-skirt`) as a template. Clark is a
beginner programmer who vibe-codes: explain in plain words, keep changes small, and verify in the
browser.

## Layout

- `src/core/` parameters (`params.ts`), presets, settings file round-trip (`recipe.ts`),
  parameter checks (`validateParams.ts`).
- `src/core/trace.ts` picture → flat colours → pixel-edge outlines (pure, tested without a canvas).
  Same method as the image keychain modeler: background flood-filled from the edges only, extra
  colour candidates with blends of two others dropped, lone pixels cleaned.
- `src/geometry/` manifold-3d builder: `buildOpener.ts` (can outline, stepped rounded edges, slot,
  keyring tab, colour regions for label, picture, badge, rims and ribbon bands); `skirtShape.ts`
  (skirt outline with scalloped hem, curved tiers, soft pleat folds); `pictureShape.ts` (picture in
  mm, the hug and rectangle outlines round it, the block that keeps plastic round the slot, and
  `shareSeams`, which divides the picture's colours up in 2D); `wrapArt.ts` (picture wrapped round
  the can like a label: front, edges and back).
- `src/pipeline/` runs everything in a Web Worker; `generate.ts` validates every mesh and blocks
  export on errors.
- `src/export/` 3MF writer; `src/ui/` React sidebar and the three.js preview.
- `src/shared/` is a **copy** of the hub's `packages/geometry/src/` (kernel, shapes, mesh checks,
  3MF/STL, text). Each file says so in its header. Shared fixes belong in the hub package first;
  then copy the changed files here so the two stay the same.

## Conventions

- Lengths are millimetres everywhere in code.
- Parts never overlap, every exported mesh is watertight, colours become 3MF filament slots.
- Print orientation is part of the design. The opener prints flat, face up, as placed, no
  supports. The slot roof is the only bridge.
- Steps of a rounded edge must not land exactly on another solid's steps where two are joined
  (that is why the keyring tab has no bottom bevel); it leaves non-manifold edges. Same for walls:
  the pleat-fold cut stops 0.05 mm inside the tiers so it never shares a wall with a tier piece, and
  the lightest picture colour's fill stops 0.05 mm inside the picture's edge. Picture colours are
  simplified before they are divided up (never after: neighbours would stop sharing an edge) and
  each is pulled in 0.005 mm so no two touch at a single point.
- **Not yet verified by a print:** the default opener in four colours, and whether the slot fits
  real pull tabs.
- Keep `base: "./"` in `vite.config.ts`; the hub passes its own `--base` when it builds.

## Commands

```bash
npm install
npm run dev        # http://localhost:5186
npm run check      # typecheck + vitest + build
npm run validate   # every preset and edge case, writes out/*.3mf
```
