# Box Modeler — notes for Claude Code

Sliding-lid boxes, tins and sorting trays, stackable enclosure racks with drawer trays, and a
skirt-shaped bead tray with five removable inserts, and the Portage (lidless trays on cantilever
arms that stack closed and fan into a staircase). One of
Clark's Valencia Modelers. The hub (`clarkstyx/modeler-hub`) clones this repo, builds it with
`vite build --base=/m/box-modeler/` and serves it behind the Patreon gate (Maker tier). Clark is a
beginner programmer who vibe-codes: explain in plain words, keep changes small, and verify in the browser.

## Layout

- `src/core/` parameters (`params.ts`: `BoxParams`, `derive` for the box, `deriveRack` for the rack;
  `skirt.ts`: `deriveSkirt`, the skirt tray's plan in pure maths, the single source for slots and inserts;
  `stack.ts`: `deriveStack`, the Portage's pins, steps and handle),
  presets, settings file round-trip (`recipe.ts`), parameter checks (`validateParams.ts`).
- `src/geometry/` manifold-3d builders: `buildBox.ts` (box + lid + lid fit test), `buildRack.ts`
  (rack cube, drawer tray, joining keys, key fit test), `buildSkirt.ts` (skirt tray base + five inserts),
  `buildStack.ts` (Portage trays, arms, cover, handle, dividers, labels, closed and open placements),
  `buildBatch.ts` (one lid per name on plates).
- `src/pipeline/` runs everything in a Web Worker; `generate.ts` validates every mesh and blocks
  export on errors.
- `src/ui/` React sidebar (`App.tsx`, `RackControls.tsx`, `SkirtControls.tsx`, `StackControls.tsx`) and the three.js preview.
- `src/shared/` is a **copy** of the hub's `packages/geometry/src/` (kernel, shapes, mesh checks,
  3MF/STL, text). Each file says so in its header. Shared fixes belong in the hub package first;
  then copy the changed files here so the two stay the same.

## Conventions

- Lengths are millimetres everywhere in code; the rack UI can show inches.
- Parts never overlap, every exported mesh is watertight, colours become 3MF filament slots.
- Print orientation is part of the design: the box and lid print flat; the rack cube prints on its
  back (no supports, no bridges); trays print flat; the skirt base and inserts print flat.
- Skirt tray: inserts are always the slot outline moved in by the clearance, never drawn separately,
  so any change to the tray updates both. Every part stays its own object in exports.
- Portage: every placement (closed, open) is a 4×4 matrix from the print frame; the closed stack is
  checked for collisions on every build. Arms are built once and copied. Maple Steps is a style of the
  same engine (`stackStyle: "maple"`): sloped trays, slider rail and tiles, stop pins, pegboard socket.
- Anything the worker sends back to the page must be plain data (no functions in derived objects);
  a test checks `structuredClone` on the derived sizes.
- Physical fits (lid clearance, tray stop, key clearance, skirt insert clearance, Portage pegs) are **not yet verified by a print**. The
  hub's `docs/PRINT_VALIDATION.md` records defaults and test results; update it there.

## Commands

```bash
npm install
npm run dev        # http://localhost:5181
npm run check      # typecheck + vitest + build
npm run validate   # every preset and edge case, writes out/*.3mf
```
