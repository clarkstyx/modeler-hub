# Custom Sports Ball Gimbal Spinner & Clicker (`custom-spinner`)

Parametric web modeler and CLI generator for **multi-axis Sports Ball Gimbal Spinners** and **Cherry MX Mechanical Keyswitch Clickers** (American Football, Basketball, Baseball, Soccer, Pickleball, Golf, Tennis, and Volleyball).

## Features
- **8 Sports Balls**: American Football (prolate spheroid with curved nose/tail stripes and selectable stitch styles `Option A` / `Option B` / `Option C`), Basketball, Baseball, Soccer, Pickleball, Golf, Tennis, and Volleyball.
- **2 Gimbal Ring Shapes for Football**:
  - **Football-Shaped (Prolate Oval)**: Spins 360° along the longitudinal spiral-pass axis + tilts inside the outer football ring.
  - **Circular Gimbal Rings**: Tumbles 360° end-over-end in two axes.
- **4 Mechanism Modes**:
  - `dualGimbal`: Outer Ring + Inner Ring + 2 Snap-Fit Ball Half-Caps.
  - `singleSpiral`: Single Ring + 2 Snap-Fit Ball Half-Caps.
  - `printInPlace`: 1-Piece Print-in-Place Gimbal Spinner.
  - `clicker`: Mechanical Keyswitch Housing (`14 × 14 mm` Cherry MX socket) + Sport Ball Cap.
- **Custom Name / Jersey Number** ("Name on"): inlaid on the back of the ball, as raised letters wrapped around the bottom of the outer ring (clear of the pivots and keyring; the only ring in `singleSpiral`), or both — e.g. the number on the ball and the full name on the ring. Ring letters can be the ring colour (one filament) or the accent colour (a second filament slot in the 3MF). Long names shrink to fit, with a warning under 3 mm tall.
- **Support-Free, Lightweight Printability (`0.40 mm` Nozzle / `0.20 mm` Layer Height)**:
  - `1.50 mm` radial clearance between Inner Ring and Outer Ring with `45°` conical pivot pins & sockets.
  - `4` vertical `45°`-beveled guide ribs (`0°, 90°, 180°, 270°`) + `8` snap dimple bumps (`45°, 135°, 225°, 315°`) inside the Inner Ring mating with `4` sloped guide notches + `4` snap dimple indents on each ball half-cap.
  - Hollowed thin-walled shell underside (`~1.6 mm` wall) + `0.48 mm` color veneer so balls print fast and light with zero supports.

## Quick Start

```bash
npm install
npm run dev       # Start interactive 3D web modeler
npm test          # Run watertightness & printability test suite
npm run export    # Export all .3mf and .stl variants to out/spinners/
npm run check     # Typecheck + test + production build
```
