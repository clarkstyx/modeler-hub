# Card Stand — notes for Claude Code

A phone stand the size of a bank card, printed flat in one piece (four solids, print-in-place).
Part of Clark's Valencia Modelers; lives in the hub at `modelers/card-stand/`. Clark is a beginner
who vibe-codes: explain in plain words, keep changes small, check in the browser.

- Frame: x along the card (0 = the phone end), y across, z up from the bed. `src/core/layout.ts`
  is the single source of every size; `README.md` explains the mechanism.
- **Our own design.** Do not copy another maker's card stand, its pictures or its wording, and no
  bank or card-network names or logos on the default card.
- Keep these true (tests in `test/card.test.ts`): parts never touch as printed; each moving part
  swings its whole travel clear of the base and never below z = 0; the lip stops near 98°; the bar
  seats in every groove; no face overhangs more than 45° except the groove roofs.
- Looks are `PRESETS` in `src/core/params.ts`; patterns and the card outline are in
  `src/geometry/patterns.ts`. A new pattern needs strokes of 0.8 mm or more and a line in the
  pattern test. Card shapes may only change the corners (the rails and bars are 3–4.5 mm wide).
- Hinge geometry rules: the hinge end is a 45° arrow with its point on the hinge line (so it turns
  inside its own radius); cones are 45° (`CONE_ASPECT` just under 1), stop `CONE_INSET` short of the
  top and bottom faces, and are sunk into their part so no faces coincide.
- Never call `Manifold.simplify` on the solids (it bent the cones). Build with oversize cutters
  rather than faces that meet exactly: coincident faces gave degenerate triangles.
- `src/shared/` is a copy of the hub's `packages/geometry/src`. Fix shared bugs in the hub first.
- Nothing has been printed yet. When a print happens, log it in the hub's
  `docs/PRINT_VALIDATION.md` and adjust `gap`, `pivotClear` and the README's open questions.

```bash
npm run check      # typecheck + tests + build
npm run validate   # 70 cases, writes out/*.3mf
npm run dev        # http://localhost:5187
```
