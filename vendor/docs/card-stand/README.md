# Card Stand

A **phone stand the size of a bank card** (85.6 × 54 × 3 mm): it lives in a wallet slot, prints
flat in one piece with no supports, opens to four angles, and carries a name, a line of text and a
picture in colour. Our own design, drawn from scratch.

Lives inside the hub at `modelers/card-stand/` and is served at `/m/card-stand/` (Maker tier). It
is a normal Vite app and can move to its own repository by changing `path` to `repo` in
`modelers.json`.

## How the stand works

Four solids print side by side, 0.4 mm apart (`src/core/layout.ts` has every size):

- **BASE**: the frame that stays on the table: a front shelf for the phone, two rails, a rear bar.
- **LIP**: a flap in the shelf. It flips up and stops at 98°, a little past upright, so it leans on
  its stop and stays up; it keeps the phone from sliding forward.
- **PANEL**: the backrest, hinged behind the shelf. Wide at the hinge, narrower further back.
- **PROP**: the kickstand: two arms beside the narrow part of the panel, joined by a bar behind the
  panel's top end. Hinged on the rails, it swings up and over; the top corner of its bar drops into
  one of the **grooves under the panel** (four by default: 45°, 55°, 65°, 75°). The phone's weight holds
  it there; lift the panel to change angle.

Hinges are **45° cones** on the moving part in cone sockets in the base (0.3 mm clearance), and the
hinge end of every moving part is a 45° arrow. Nothing bridges except the four groove roofs (2.4 mm
wide), and nothing overhangs more than 45°, so it prints flat as placed.

## What you can change

- **Looks**: eleven ready-made designs (Racer, Polka, Night sky, Beach, Sunburst, Honeycomb, Ticket,
  Desk name, Initials, One colour, Plain). A look sets shape, pattern, text and colours, never the fit.
- **Card shape**: classic bank-card corners, soft (6.5 mm radius), ticket (scooped) or cut corners.
  Only the corners change; the footprint stays a bank card.
- **Pattern** under the text (`src/geometry/patterns.ts`): border line, racing stripes, polka dots,
  waves, sunburst, stars, honeycomb. It keeps 0.9 mm clear of the text and picture.
- **On the card**: two lines of text (4 fonts), along the card or turned upright so the name reads
  on the raised panel (a desk name card); a built-in picture (heart, star, paw, bolt, crown, moon) or
  your own SVG in up to 3 colours. Everything is cut flush into the top 0.6 mm; anything landing on a
  gap or a hinge is left out, so text and patterns can run across parts.
  "Engraved" does the same in one colour (for single-colour printers); "Plain" leaves the top alone.
- **Colours**: card, pattern, text, picture; optionally a different colour for the panel and for the
  kickstand and lip (that needs a multi-colour printer on every layer).
- **The stand**: thickest phone (8–14 mm), lip height, shallowest and steepest angle, 3 to 5 angles.
- **Fit**: thickness, gap between parts, hinge clearance, groove width. Change after a test print.
- Exports: 3MF (one object, a part per solid and per colour, filament slots set, settings embedded so
  it reopens here), one STL of everything, and a ZIP that adds **one STL per colour** in the same
  position (`colours/1-card.stl`, `2-pattern.stl`, …) with a README: the set to sell as STL files.

## Not printed yet

Everything below is checked in software only. **Print one before selling files or prints**, then log
the result in the hub's `docs/PRINT_VALIDATION.md` and adjust `gap` / `pivotClear` here.

- Tests (`npm test`, 51): parts watertight and not touching as printed; lip, panel and kickstand swing
  through their whole travel without rubbing the base or dipping below the table; the lip stops; at
  each of the four angles the bar is seated (touching, not cutting in), the panel cannot sink and
  the bar cannot slide out; overhang scan of every face; colours stay inside their part.
- Sliced in Bambu Studio 2.8 (A1, 0.20 mm): 15 layers, and the toolpaths of every layer keep the
  four solids apart (8 islands below the grooves, 4 above).
- Open questions for the first print: do the cones free up with a push, is 0.9 mm of cone
  engagement enough to keep the parts in, does the lip stay up, does the card stay shut in a pocket.

## Run

```bash
npm install
npm run dev        # http://localhost:5187
npm test           # vitest
npm run validate   # 70 cases: looks, every shape with every pattern, pictures, fonts, fit extremes; writes out/*.3mf
npm run build      # production build (the hub passes --base=/m/card-stand/)
```

## How it is built

Same Generation 2 layout as `cookie-cutter` and `gridfinity-labels`, on the shared engine in
`packages/geometry` (copied into `src/shared/` by `npm run sync-shared` in the hub).

- `src/core/layout.ts`: `derive()` gives every size and `solveSeat()` finds, for each panel angle,
  the kickstand angle and the groove position where the bar's top face rests on one rim of the
  groove and its end face bears on the other.
- `src/geometry/buildCard.ts`: `buildBodies()` (outlines → prisms, arrow ends cut by two wedges,
  cones sunk 0.05 mm into their part, sockets cut from the base), `buildDeco()` (text, picture, SVG
  as one 2D layer per colour), `buildCard()` (colours cut into each part's top), `posed()` (a part
  swung about its hinge, used by the tests).
- The solids are **never run through `Manifold.simplify`**: it moved the hinge cones (9 mm³ on the
  panel). Colour outlines are tidied in 2D instead.
- The preview draws the exported meshes; the open views only turn each part about its hinge.
