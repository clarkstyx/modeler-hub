---
name: valencia-clicker-sculpt
description: Design, edit, review and export Valencia's modular paracord-linked 3D clicker endcaps, keycap-compatible side grips, kawaii/plush character bookends, child-touchable rounded toys, and separated 4-colour 3MF files. Use for left/right clicker sculptures, STL/3MF conversion, printability checks, repair of pointy features or overhangs, and render-to-CAD consistency reviews.
---

# Valencia modular clicker sculpting

Create reproducible, cute, physically printable **left and right** endcaps for Clark Valencia's stackable paracord clicker system. Treat the modeler's existing cap mechanism and the user-supplied reference 3MF as the source of truth for geometry; do not infer connector dimensions from a concept image.

## Read relevant references

- Read [references/print-and-safety-contract.md](references/print-and-safety-contract.md) for material, child-touchable shape and FDM constraints before designing any object.
- Read [references/3mf-geometry-workflow.md](references/3mf-geometry-workflow.md) when importing original 3MFs, splitting colours, changing holes or exporting print-ready files.
- Read [references/highland-cow-lessons.md](references/highland-cow-lessons.md) when making organic plush-style animals, horns, fur or snouts, or when an actual model looks different from a concept image.

## Workflow

1. **Inspect references.** Open original source files and actual meshes; render top, bottom, front, back and isometric views. Measure connector block, button seats, cord channels, Z=0 bed and mating faces. Record bounds/coordinate system and colour objects. Ask for source 3MFs if absent; do not substitute a visual guess.
2. **Lock mechanical geometry.** Copy the original left/right structural cores and paracord tunnels unchanged. New cosmetic geometry must not invade through-holes, keycap interfaces or stack mating planes. Do not mirror side-specific fit geometry automatically.
3. **Sculpt recognizable forms.** Prioritize coherent character silhouette and readable features over a cluster of spheres. Use continuous volume changes, shallow embossed detail, rounded tips and embedded roots. For plush-like animals, use irregular *flowing* shapes, avoiding rows of identical pill-like fur strands.
4. **Respect manufacturing.** Design for 0.4 mm nozzle, usually 0.20 mm layers, at most four filament colours, no supports, no dangling pieces and no fragile appendages. Put every high feature on supported underlying solids. Slicer inspection determines support-free status.
5. **Export colour-ready 3MFs.** Provide one assembled left 3MF and one right 3MF. Keep distinct named colour-region parts; several parts may share a filament slot. Do not flatten everything into one hard-to-paint mesh or silently lose the core during Booleans.
6. **Audit.** Run `python3 scripts/audit_3mf.py path/to/model.3mf --max-colours 4` for each side. Then inspect actual slicer layers with supports off and check for midair islands, hidden internal toolpaths, blocked bores or interference. Physically prototype and fit-test.
7. **Render actual final geometry.** Produce top, bottom and perspective previews **from the final exported 3MF**. Generative images are concept-only and must not be labelled the final 3MF render. Iterate if the actual file differs visibly from the approved aesthetic.
8. **Hand off accurately.** Deliver both 3MFs, actual-mesh previews, colour mapping, audit notes and editable source files. State what was not verified, especially printing, fit, child safety and material strength.

## Hard quality gates

- Preserve all existing cap, cord and mating geometry exactly unless Clark approves a dimensional change.
- Use **four filament slots maximum**; solid colours only, no rendered gradients or highlights masquerading as paintable geometry.
- Avoid decorative lines narrower than about **0.8–1.2 mm** for a 0.4 mm nozzle; important load-bearing features need thicker, tested designs.
- Replace sharp horns, pointed cat ears, thin tails and hard tips with broad, rounded, integrated geometry. No unsupported hanging parts.
- Do not claim “child-safe,” “support-free verified,” or “production-ready” merely because a 3MF passes mesh checks.
- If a dense imported mesh fails CGAL Boolean operations, **confirm the core still exists** before delivering. Consider topology-preserving clipping or separate same-material shells with validated slicer union.
- If CAD looks worse than the approved preview, report the mismatch and refine. Never claim render parity without inspecting the actual file.

## In the Clicker Maker repo (clarkstyx/clicker)

The app is the source of truth for the mechanical geometry, so here the skill applies like this:

- **Measured block and tunnels** (Block keys, rounded or square blocks, `geometry/block.ts`): block
  30 mm wide (Y) × 17 mm tall; two teardrop cord tunnels Ø 5.2 mm, 22 mm apart (±11 mm from the
  centre line), from Z 2.32 to 8.60 mm, 45° pointed roof. Rounded blocks 28.2 mm long, square 25 mm.
  Re-measure with `scripts/import-bookends.mts` / the checks below if the block code changes.
- **Designer brief:** new grips from Gemini or any other designer follow `docs/BOOKEND_SPEC.md`
  (17.0 mm body, colours raised 17.0–17.8 mm and 0.8 mm in from the edge, the 4.8 mm hug for a
  rounded block, at most 4 colours, original designs).
- **Checking a batch** (what this skill's steps 1 and 6 mean here): unzip each 3MF into its own
  folder, run `python3 -I .claude/skills/valencia-clicker-sculpt/scripts/audit_3mf.py <file>` on
  every piece, then measure height, tunnel position (a section across the body), how far the cord
  runs in the open, decorations within 0.8 mm of the edge, and render the pieces from their real
  triangles. Report brand look-alikes too (Poké Ball, Pac-Man, Minecraft…): Clark decides.
- **Merging:** do not copy the designer's core. `npx tsx scripts/import-bookends.mts <folder>`
  keeps only the outline and the raised colours (`src/art/bookend-grips/*.json`), and
  `geometry/bookends.ts` rebuilds every grip with the app's own tunnels and its own cut round the
  block, so it fits square and rounded blocks and any cord size (this is how "preserve the
  mechanical core" is met here). Add the id to `test/bar.test.ts`; the test builds every design on
  both block styles and checks it never overlaps a block.
- **Booleans** are manifold-3d (robust, no CGAL "mesh is not closed" failures); every exported
  part still goes through `validateMesh`.
- **Previews** come from the app's real meshes (Playwright screenshots of the Assembled view),
  never from concept images.
- Clark's printers: Bambu Lab A1 Combo, Anycubic Kobra X Combo, Flashforge Creator 5 Pro, all
  0.4 mm, 4 colours. He slices in Bambu Studio / OrcaSlicer / Anycubic Slicer.

This skill supplies procedural knowledge but not printer, slicer or external-account access. It does not establish toy-safety certification.
