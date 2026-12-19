# Cart Token (V1, Canadian loonie edition)

A browser app that builds a shopping cart coin keychain: a coin-sized disc, a narrow curved neck and a keyring loop, all one flat piece. Each side can carry a cart icon, a logo, a QR code or initials, set flush into the face in another colour, so the token stays the same thickness everywhere.

**Status: not printed yet.** The coin size comes from the published loonie size (26.50 mm × 1.95 mm). Whether it works in a given cart lock is unknown until a printed token is tried. Cart locks differ, so this app never claims to fit every cart.

## Run it

```bash
npm install
npm run dev        # http://localhost:5187  (add ?preset=classic|minimal|promo|personal|brand)
npm test           # vitest: 37 tests (shape, rules, artwork fit, QR, exports)
npm run check      # typecheck + tests + build
npm run validate   # writes out/*.3mf, out/*.stl and out/REPORT.md, read back from the files
```

## What it does

- **Token settings**: coin preset (loonie, loonie 2.00 mm test, custom), coin diameter and thickness for calibration, length, neck width, keyring circle and hole, edge chamfer. Combinations that cannot print are refused with the number to change (the wall round the hole is never under 2.4 mm).
- **Front and back**, each on its own: blank, cart icon, logo (SVG or PNG/JPG), QR code, text.
- **Artwork stays in the coin circle.** The safe circle is the coin diameter minus 1 mm each side (24.50 mm). Artwork is scaled to fit, never cropped; moving or scaling it past the circle pulls it back. The final shapes are checked point by point before export.
- **QR codes** are made with the `qrcode` library at the smallest version that holds the text, with the full 4-square quiet zone inside the largest square that fits the safe circle (17.32 mm). The app shows the square size and a status for a 0.4 mm nozzle: green ≥ 0.58 mm, yellow ≥ 0.50, orange ≥ 0.45, red below. Red turns export off and says how to shorten the link. These limits are a first guess until a print is scanned.
- **Flush inlay**: 0.40 mm deep per side by default; the solid core between the two faces is never under 1.00 mm (the inlay gets shallower and the app says so). At most 4 colours.
- **Export**: multicolour 3MF (one part per colour, filament slots set), one plain STL, a ZIP of one STL per colour, and a ZIP of three blank calibration tokens.
- **Preview**: front, back, side and perspective views of the real geometry, with an optional safe-area ring and measurements (neither is exported).

## Layout

- `src/core/` — settings and limits (`params.ts`), outline maths (`outline.ts`: two circles joined by tangent arcs), artwork fitting (`fit.ts`), QR (`qr.ts`), picture tracing (`trace.ts`), looks (`presets.ts`), rules (`validateParams.ts`), saved settings (`recipe.ts`).
- `src/geometry/` — `buildToken.ts` (body, chamfer, inlays, checks, calibration blanks), `cartIcon.ts` (our own cart drawing).
- `src/pipeline/` — Web Worker generation and exports.
- `src/shared/` — copy of the hub's `packages/geometry/src` (do not edit here; `npm run sync-shared` in the hub).
- `src/ui/` — React UI: dark sidebar, three.js preview, uploads, downloads.
- `test/` — vitest suite; `scripts/validate-exports.ts` — the export report.
- `samples/` — sample exports and the last validation report.

`window.__valenciaState()` returns the current settings for the hub's craft-show order button.

## Known limits

- No physical print, phone scan or cart test has been done. `samples/VALIDATION_REPORT.md` covers the files only.
- QR on a 26.5 mm coin is tight: about 17 characters of link give green squares, a typical short link gives yellow, a full Facebook post link is red. Use a short link.
- PNG/JPG logos are traced in one colour by a brightness threshold. Multi-colour logos need an SVG with solid fills. Strokes in an SVG are ignored (convert them to shapes first). There is no AI background removal; a transparent PNG or a plain background works.
- Text uses the fonts shipped with the shared engine, up to 12 characters.
- Only the loonie has a preset. Other coins go in as Custom; adding one is a line in `COIN_PRESETS`.
- The 3MF has not been opened in Bambu Studio or OrcaSlicer from here. It uses the same writer as the hub's other modelers.

## First test print

1. Download "Calibration set" (samples A 26.30 × 1.90, B 26.50 × 1.95, C 26.50 × 2.00 mm; nothing else differs).
2. Print flat, no supports, 0.4 mm nozzle, PLA or PETG. At 0.20 mm layers a 1.95 mm token prints as 2.00 mm (10 layers) and 1.90 as 2.00 or 1.80 depending on the slicer, so print A and B at 0.16 mm or check the layer count in the slicer preview. C is the 0.20 mm sample.
3. Measure each with calipers (diameter across the coin, thickness at the coin) and write the numbers down.
4. Try each in a real cart: does it go in, release the chain, and come back out? Try two or three stores.
5. Then print the "03 Business promo" look on a smooth plate with the QR face down, and scan it with two phones from 10–15 cm.
6. Log the results in the hub's `docs/PRINT_VALIDATION.md`. Change the default sizes only after that.
