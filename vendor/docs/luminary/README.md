# Luminary Modeler

Parametric candle / LED lantern generator — part of the Valencia AI browser-based modeler family
(Vite + React + three.js + manifold-3d, JSZip 3MF writer).

Turns a flat 3-tone texture sheet into a pierced cylinder with wrapped 2.5D botanical relief,
exported as a multi-part 3MF (one colour per part) for Bambu Studio / OrcaSlicer.

![preview](docs/preview.png)

## Run

```bash
npm install
npm run dev          # http://localhost:5178
npm run test:geometry   # headless: builds out/test.3mf from a pattern PNG
```

## How it works

1. **Pattern sheet** (`public/patterns/*.png`, or user upload) — flat image, wraps around the wall:
   - black = plain wall · white = cutout · grey = raised relief (colour 1) · darker grey = colour 2
   - width → circumference, height → wall height (between rims). Seamless left↔right.
   - Sheets are generated in ChatGPT; see "Prompt" below.
2. `src/lib/pattern.js` — auto-detects the grey tones from the histogram, classifies pixels,
   extracts contours with `d3-contour`, simplifies them (Douglas-Peucker), resamples to ≤1 mm segments,
   outputs polygons in (u, v) mm.
3. `src/lib/geometry.js` — manifold-3d: tube + rims + floor; cutouts and relief are extruded **flat**
   in (u, v, radial) then `warp()`ed onto the cylinder. Cutouts are subtracted from both body and relief.
   The build runs in a web worker (`src/lib/build.worker.js`) so the UI never freezes. The viewer shows a
   lighter "preview" mesh; Export rebuilds at full detail (`DETAIL` in `src/lib/build.js`).
4. `src/lib/export3mf.js` — multi-object 3MF with `basematerials` so each colour is its own part.

Default spec (customer request): **63.5 mm (2.5") diameter, 127 mm (5") tall**, range 4–6".

## Prompt for new sheets (ChatGPT)

> Use the attached lantern render as style reference only. Output the flat unwrapped texture sheet
> that would wrap around its wall: 1600×1200 pixels (4:3), seamless left-to-right, no shapes cut by
> the edge. Use ONLY flat colours with hard edges, no shading: pure black background, pure white for
> cutout shapes, 50% grey for raised decoration (and 25% grey for a second decoration colour).
> Branch stems at least 3% of the image width thick. Thin black band top and bottom. No text.

## Print notes

- Print upright, no supports when relief depth ≤ ~2.5 mm.
- 0.4 nozzle, 0.16–0.2 mm layers; 3 walls for the body.
- LED tea light recommended (floor recess 39 mm) — real flame only with "open bottom" and a glass insert.
