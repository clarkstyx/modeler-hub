# Print validation

What "printable" means for Valencia Modelers, what is checked automatically, which fits have been
measured, and what still needs a real print. Nothing here claims a physical result that was not
observed.

## Default print assumptions

- 0.4 mm nozzle, 0.20 mm layers, PLA, Bambu/Orca-style multi-material (up to 4 filaments).
- Flat on the bed, support-free. Every product is designed with its largest flat face at Z = 0.
- Minimum printable wall: 2 nozzle widths (0.8 mm). Minimum visible detail: 1 nozzle width.
- Letters under 5 mm cap height get a warning; strokes under 1 nozzle width are reported as lost.

## Automatic checks (box-modeler, gridfinity-labels, cookie-cutter, trinket-tray, phone-grip)

| Check | How | Result |
|---|---|---|
| Watertight | every directed edge appears once and its reverse once | error blocks export |
| Winding | no repeated directed edge | error |
| Degenerate triangles | area < 1e-10 mm² or repeated index | error (box-modeler welds coincident vertices and flips flat triangles first, so these are now 0 in all test cases) |
| Volume | signed volume > 0 | error |
| Overlap | pairwise `intersect().volume()` of parts in one object > 0.01 mm³ | error |
| Thin walls | parameter rules (wall ≥ 2 × nozzle, rail skin ≥ 2 × nozzle, lip ≥ 2 layers, floor under engraving ≥ 0.6 mm) | error or auto-cap with an info note |
| Thin decoration | morphological opening of the decoration at nozzle/2 and nozzle; area lost reported | warning |
| Bed fit | outer size vs bed; box + lid side by side | error / warning |
| Colour count | distinct hex > 4 | warning |
| Missing glyphs | font has no outline | warning |

Run them headlessly: `npm test` and `npm run validate` in the `box-modeler` repo or
`modelers/gridfinity-labels` (the latter writes `out/*.3mf` for a slicer check).

## Fit data

| Fit | Default | Source | Status |
|---|---|---|---|
| Box-modeler sliding lid clearance | 0.25 mm per side, rail depth 1.0 mm, lip 1.2 mm, lid 2.0 mm | common practice for Bambu-class printers; the parameter is exposed and the app ships a **lid fit test** (box section + lids at ±0.1 mm) | **Unverified physically.** Print the fit test before selling. Record the winning clearance here. |
| Box-modeler thumb notch | 0.8 mm recess, 6 × ≤24 mm | design choice | unverified |
| Box-modeler enclosure rack: tray in its cube | 0.5 mm per side, slides on the cube floor | design choice (a drawer does not need a tight fit) | **Unverified physically.** |
| Box-modeler enclosure rack: tray stop | 1.5 mm floor ramp (8 mm long, steep back face) in a 2.1 mm deep channel under the tray; tray slides out half its length | design choice; tests check the tray clears the cube closed and catches on the stop when pulled | **Unverified physically.** The cube prints on its back, so the steep face is a 1.5 mm overhang. Check it catches and that a loaded tray does not tip over it. |
| Box-modeler enclosure rack: joining keys | 6 mm dovetail neck, 2 mm deep, 25° flanks, 0.2 mm key clearance, keys 1 mm shorter than the cube | design choice; the app ships a **key fit test** (2 blocks + keys at ±0.05 mm) | **Unverified physically.** Record the winning key clearance here. |
| Box-modeler name caddy: raised name | letters 2.4 mm proud, 0.02 mm off the wall (own part, own filament slot), undersides stepped 0.4 mm out per 0.4 mm up (45°) | design choice so it prints upright without supports | **Unverified physically.** Check the letter undersides, that the slicer joins the name to the wall, and the colour change. |
| Box-modeler year box: slip-over lid | lid skirt 2 mm wall, 0.4 mm gap each side round the tray, 8 mm deep; window lid frame 3 mm past the walls, clear sheet cut 0.15 mm inside the skirt (SVG template, 50 mm check square) | design choice; printed upside down, no supports | **Unverified physically.** Print a short tray (Depth 10 mm) and the lid first; record the clearance that slides on and stays. Check the sheet stays put with the lid on. |
| Phone-grip PopGrip glue face | 33 mm bonding face on a 39.6 mm top | Amazon Merch PopSockets FAQ | unverified (calibration rings 37/38/39 mm ship in the app) |
| Phone-grip swappable PopTop | – | not measured | not generated (listed, unselectable) |
| Trinket Tray coaster holder clearance | 0.8 mm | design choice | unverified |
| Letter Beads cord hole | 5 mm | design choice | printed by Clark (per MANUAL) |
| Cookie cutter wall / edge / flange | 1.2 mm wall, 0.8 mm edge, 4 mm × 1.6 mm flange, 15 mm tall | common choices for FDM cutters | **Untested on dough.** |
| Gridfinity label width | grid units × 42 mm − 6 mm end clearance (1 unit = 36 mm) | 42 mm pitch is the published Gridfinity grid; the clearance is a design choice | unverified |
| Knot bead ridges | smooth patterns, ridges ≤ 1.2 mm deep, overhang warned over 60° and refused over 72°, ridges fade at the rims, wall ≥ 2 nozzle widths between bore and valleys | design choice; the coil in the reference photo printed fine at a similar depth | **Unverified physically.** Print the snake and coil presets, check the ridge undersides. |
| Checklist tag | 55 × 75 × 2 mm card, details 0.8 mm raised, 5 mm hole centred 6 mm in, letters never under 2.5 mm, tick cut out of its box | design choice; 55 × 75 mm sized to the Elf on the Shelf reference photo | **Unverified physically.** Print the nice-list preset in 3 colours; check the small letters and that the elf can hold it. |
| Gridfinity label slot | 12 mm high × 1.2 mm thick | a common size, **not** a standard: slots differ between bin designs | **Unverified.** The app's fit-test strip prints 11.6 / 12.0 / 12.4 mm; record the one that fits your bins here. |
| Phone stand keychain hinge | 0.2 mm clearance around the hinge; printed on its side with 45° cones (print-in-place) or a cam shaft the separate flap snaps onto | Clark's first print of this capsule design (2026-11-02, Argon export): hinge turns, phone stands | **Verified by one print** (both the one-piece and the separate-flap exports). |
| Phone stand keychain tab lifter | 2.4 mm slit, 9 mm deep, over a 1 mm lip whose leading edge is thinned by the 1.2 mm edge rounding | measured on the MakerWorld original (0.8 mm lip) | **Unverified physically.** Check the lip slides under a can's ring pull and survives levering it. |
| Phone stand switch cube box | the steamer base's switch cube made shorter (18.8 square, 3.2 mm corners, 8.5 tall, no floor) + 0.15 mm a side on a closed 0.8 mm floor; drops in from the top and clicks under two 0.2 mm bumps on 0.9 mm springy tabs (0.5 mm slits); box up to 0.4 mm above the keycap rim | copied from Clark's dumpling steamer base STL; box from his JON clicker; snap = design choice | **Unverified physically.** First print (older through-slot version, Nov 2026): cube and switch fit, but 7 mm of switch showed under the keycap and the slot was open underneath, so the box and floor were added. Next print: does the cube click in with a thumb push and stay put upside down? Adjust Snap bumps (0–0.5) and record the value here. |
| Phone stand stackable block slot | slot = the rounded block's outline + 0.15 mm a side, through the tail, open at the side face, 45° seat for the block's 1 mm foot | press-fit gap common for PLA; the block itself is the Clicker Maker's printed and tested square/rounded block family | **Unverified physically.** Press a printed rounded block into the slot: it should go in with a firm push and not drop out when the stand is shaken upside down. Too tight: raise Block fit; too loose: lower it or glue. |
| Phone stand built-in clicker | 14.0 mm switch hole from a 1.2 mm floor to a ledge at 9.5 mm, keycap pocket 22.2 mm (18.4 classic) up to 17.0 mm, keycap rim sunk 0.4 mm: the Clicker Maker base numbers. Printed on its side, so the hole and pocket roofs are bridges | copied from clarkstyx/clicker `docs/REFERENCE_MEASUREMENTS.md` (its block on paracord is printed and works, Oct 2026); the sideways print is new | **Unverified physically.** Print one stand with the block key: an MX switch should press in with a firm push and not fall out, and the keycap should not rub the pocket. If the switch is loose or tight, the hole size needs a setting. The low option (legs snipped flush, ledge at 6.2 mm, 3.3 mm lower) needs its own check: the clipped switch should sit flat on the floor. |
| Phone stand logo plate | dovetail channel across the top deck, open at the z = W side face (top of the side print, so no bridging), 0.9 mm undercut, 1.6 mm deep; plate 0.1 mm thinner, 0.2 mm fit per side, printed flat logo up | dovetail fit numbers common for PLA slide fits | **Unverified physically.** Print one stand with a logo plate: the plate should slide in by hand with light force and stay put; if it will not go in raise Plate fit, if it rattles lower it. Record the value here. |
| Phone stand keychain click | the capsule's front skin (1.0 mm) is a leaf spring, freed by a curved 0.8 mm slit hidden inside and capped on both side faces; a chamfered nose on the skin sits in a notch cut into the flap tip; the tip pushes the skin out by up to 0.4 mm (`latch`) over the last ~4° of closing; skin bends ≈ 1.4 % | design choice after the printed capsule did not lock (video, 2026-11-02): its rigid lip overlapped along the flap, which cannot shorten; a snap needs a part that bends in the direction of the overlap. Nothing of the mechanism shows outside (Clark asked for the first version's visible slit to go) | **Unverified physically.** Print the default and fold it flat: it should click and stay shut in a pocket, and open with a thumb in the centre cutout. If it will not click, lower `Folded click`; if it falls open, raise it. Record the value here. |
| Cart token coin | 26.50 mm × 1.95 mm (published loonie size), 52 mm long, 8 mm neck, 13 mm keyring circle with a 5.5 mm hole (3.75 mm wall), 0.25 mm edge chamfer, flush 0.40 mm inlays over a 1.15 mm core | Royal Canadian Mint loonie size; Clark's caliper photo of a bought token (26.4 mm) | **Unverified physically. No cart tested.** The app ships a calibration set (A 26.30 × 1.90, B 26.50 × 1.95, C 26.50 × 2.00). Record which one works in which store's carts here; do not change the default before that. Never claim it fits every cart. |
| Cart token QR | square size = 17.32 mm ÷ (squares + 8 quiet-zone squares); green ≥ 0.58 mm, yellow ≥ 0.50, orange ≥ 0.45, red < 0.45 (export off) at a 0.4 mm nozzle | first guess from nozzle width | **Unverified physically.** Files decode exactly (see test log). Scan a printed code with two phones and correct the limits here. |

## Required before claiming a fit (future engines)

- **MX clickers**: plate cut-out 14.0 × 14.0 mm, plate thickness 1.5 mm, stem cross 4.0 × 1.1 mm,
  housing 15.6 mm square (Cherry MX datasheet). Print a 3-pocket coupon at nominal, +0.1 and +0.2 mm
  and record which retains a real switch before shipping a preset.
- **Stamp handle**: press-fit peg at 0.1/0.2/0.3 mm interference or an M8 thread with 0.2 mm
  radial clearance; coupon required.
- **NFC pockets**: tag diameter + 0.4 mm, depth = tag thickness + 0.2 mm; verify with the actual
  tag batch.
- **QR codes**: module ≥ 1.0 mm raised (2.5 nozzle widths) and a 4-module quiet zone; scan the
  printed sample with two phones before shipping.
- **Cookie cutters** (cookie-cutter): defaults 15 mm tall, 1.2 mm wall, 0.8 mm cutting edge (two
  nozzle widths), 4 × 1.6 mm flange are design choices. Print one and cut dough before claiming they
  cut cleanly. Always show the food-contact note; never claim food safety.

## Slicer verification

- Trinket Tray's 3MF was verified with lib3mf in strict mode (0 warnings) and trimesh
  (`docs/SLICER_TESTING.md` in that repo).
- box-modeler: structure is checked by tests (content types, colour groups per colour, one mesh per
  part, one build item per printed object, Bambu slot config, embedded recipe) and 18 files are
  written by `npm run validate`. **Opening them in Bambu Studio / OrcaSlicer was not possible in
  this environment** and is the next manual step: expect two objects ("box", "lid"), parts named
  as in the app, no repair prompt.

## Test log

| Date | Generator | What | Method | Result |
|---|---|---|---|---|
| 2026-10-13 | box-modeler | 23 unit tests (default, min, max, long/unicode text, SVG multicolour, dividers, every preset, calibration set, 3MF/STL/recipe) | vitest in Node | pass |
| 2026-10-13 | box-modeler | 18 export cases + calibration | `npm run validate` | pass, all watertight, 0 overlaps |
| 2026-10-13 | box-modeler | app under `/m/box-modeler/`, preset switch, closed view, 3MF download | headless Chromium (SwiftShader) | pass, 0 console errors |
| 2026-11-02 | phone-stand | 9 unit tests (size, flap–bar clearance ≥ 0.29 mm in the open and folded poses, click lip grips the tip, presets, ring/opener volumes, text styles, rules, 3MF/STL/settings) | vitest in Node | pass |
| 2026-11-02 | phone-stand | 24 export cases (presets, text, opener, 8–16 mm thick, 22–60 mm wide, 60–88°, 14–60 mm flap, 0.15–0.6 mm clearance, lip and dip extremes) | `npm run validate` | pass, all watertight |
| 2026-11-02 | phone-stand | app under `/m/phone-stand/` from the hub pull, open and folded views, name inlay on the tail and the flap | headless Chromium (SwiftShader) | pass, 0 console errors, 0 failed requests |
| 2026-11-02 | phone-stand | first print by Clark of the capsule design (Argon export; one print-in-place, one with a separate flap) | Kobra X / A1, PLA | hinge turns, phone stands; **does not lock**: the flap lies in its pocket and falls out (video). Cause: the rigid lip overlapped along the flap, which cannot shorten. |
| 2026-11-18 | phone-stand | print of the short-cube body (one colour, separate flap): box and closed floor printed on its side as designed; Clark asked to merge the cube into the stand | Clark's photo | printed OK; led to the built-in switch socket |
| 2026-11-18 | phone-stand | switch cube built into the stand (default `clickerCube` "merged"): 14.1 mm square hole from the closed floor, 16.1 mm clip groove under a 0.81 mm lip, no cube part; 24 unit tests incl. hole empty and floor solid, lip present and groove empty, keycap pressed 1–4 mm clear, flap swing clear, no-support scan (hole/groove/pocket roofs are the only downward faces); 7 cube export cases; browser check | vitest, `npm run validate`, headless Chromium | pass, all watertight, 0 console errors; switch fit in a side-printed hole unprinted |
| 2026-11-17 | phone-stand | first print of the bezel box (gold, with a Clicker Maker keycap): cube, switch and keycap fit, prints on its side; ~3 mm of switch still visible because saved settings kept the old 4 mm pocket (`clickerCollar`) | Clark's photos | fit OK, gap not OK: led to the shorter cube and the 7.5 mm box for everyone |
| 2026-11-17 | phone-stand | shorter floorless cube (8.5 mm, switch keeps 8.3 mm to the box floor), key 2 mm lower (22.4 mm tall), `clickerCollar` renamed `clickerBox` so old 4 mm values are ignored; 23 unit tests, 5 cube export cases, browser check with Clark-like old saved settings (comes back at 7.5 mm, 47 mm tail) | vitest, `npm run validate`, headless Chromium | pass, all watertight, 0 console errors; unprinted |
| 2026-11-17 | phone-stand | switch cube box reshaped as a bezel (25 mm rim, long sides 45°, short ends 2:1, 30 mm foot; needs a 47 mm tail, 75.7 mm long): 23 unit tests incl. the no-support scan of the box (nothing past 45.3°: the stand's own 45° bevels read 45.02° from outline simplification), flap swing and keycap press clear; 5 cube export cases incl. the large preset on a 48 mm tail; browser check (picking the cube sets the tail to 47) | vitest, `npm run validate`, headless Chromium | pass, all watertight, 0 console errors; unprinted |
| 2026-11-16 | phone-stand | switch cube moved into a closed box: 0.8 mm floor, drop in from the top, snap bumps on springy tabs (`clickerSnap` 0–0.5, default 0.2), box to 0.4 mm above the keycap rim; 23 unit tests incl. the cube free 0.1 mm sideways, caught by the bumps when lifted 0.1 mm, touching only the bumps on the way down, slits behind the tabs empty, keycap pressed 1–4 mm clear, flap swing clear, and a scan of every downward face of the box in the side-print pose (only the two flat bridge roofs, nothing steeper than 45°); 5 cube export cases | vitest, `npm run validate` | pass, all watertight; unprinted |
| 2026-11-16 | phone-stand | first print of the switch cube (through-slot version, no pocket ring): cube, switch and keycap fit; 7 mm of switch visible under the keycap and the slot open underneath | Clark's photos | fit OK, look not OK: led to the closed box |
| 2026-11-16 | phone-stand | switch cube pocket ring (22.2 mm inside, 1.4 mm walls, 0–7.5 mm above the cube, 4 mm default) checked against Clark's JON clicker 3MF (ledge 9.5, pocket 22.2 to 17.0, keycap sunk 0.4): 22 unit tests incl. the keycap pressed 1–4 mm touching nothing at 0 / 2.5 / 4 / 7.5 mm, flap swing clear, export cases | vitest, `npm run validate`, headless Chromium | pass, all watertight, 0 console errors; unprinted |
| 2026-11-16 | phone-stand | switch cube: the dumpling steamer base's inner switch cube (measured from its STL) in an octagon slot through the tail, flush with the deck, on the standard 42 mm tail: 21 unit tests (cube sizes, switch room empty and floor solid, 0.05–0.3 mm from the slot, keycap and flap clear through the 0–85° swing), 3 export cases, browser walkthrough; slots rebuilt as one convex hull after a membrane of open edges showed up | vitest, `npm run validate`, headless Chromium | pass, all watertight, 0 console errors; cube fit unprinted |
| 2026-11-15 | phone-stand | stackable block insert: the Clicker Maker's rounded block (28.2 × 30 × 17) in a slot through the tail, open upward in the side print, 45° seat under its foot, 0.15 mm fit: 20 unit tests (block size matches clarkstyx/clicker, sits on the desk flush with the stand's side, 0.05–0.3 mm from the slot, keycap and flap clear through the 0–85° swing, rules name the 46 mm tail), 3 export cases, no new overhang, browser walkthrough | vitest, `npm run validate`, headless Chromium | pass, all watertight, 0 console errors; block fit unprinted |
| 2026-11-15 | phone-stand | built-in clicker: 1-key Clicker Maker socket fused onto the tail (block, big and classic keys) with a matching upright keycap: 19 unit tests (empty switch room and pocket, solid floor and ledge, keycap clear of the socket, flap swinging 0–85° past socket and keycap), 56 export cases, overhang audit (only the two flat roof bridges, 14 and ~20 mm), browser walkthrough | vitest, `npm run validate`, headless Chromium | pass, all watertight, 0 console errors; switch fit unprinted |
| 2026-11-04 | phone-stand | colour logos: flat-colour tracing (synthetic 3-colour picture keeps all 3 and drops the white frame), multi-colour inlay cut once with parts carved per colour, sliding dovetail plate and glue-in plate seated with 0.2 mm fit: 17 unit tests, 52 export cases, 4-colour PNG uploaded in headless Chromium with both mounts | vitest, `npm run validate`, headless Chromium | pass, all watertight, 0 console errors; plate fit unprinted |
| 2026-11-04 | phone-stand | logo upload (PNG/JPG/SVG traced in the browser, engraved / inlay / raised on side cheek, top deck or flap, with nudge and turn): 15 unit tests, 49 export cases, browser upload of a PNG and an SVG test logo | vitest, `npm run validate`, headless Chromium | pass, all watertight, 0 console errors |
| 2026-11-03 | phone-stand | overhang audit of the side-printed exports: every downward face steeper than 45° off the bed measured; body now has none beyond sub-millimetre slivers (lifter end ramp eased from 50° to 45°); the separate-flap version keeps Argon's 57° clip entry pockets (short spans, printed fine by Clark). Folded lock: the flap tip can rise 0.35 mm before the spring engages; opening needs the skin to bend 0.30 mm (≈ 1 % strain) | geometry analysis in Node | pass; click unprinted |
| 2026-11-03 | phone-stand | the capsule design is now the base of the modeler, with a leaf-spring click in the front hook: 13 unit tests (watertight body/flap/coupons in all three hinge modes, identical body across snap variants, 0–85° swing free of the body, the click only touches the flap in the last ~4° of closing by at most `latch`), 46 export cases | vitest + `npm run validate` in Node | pass, all watertight; click unprinted |
| 2026-10-13 | all 13 modelers | hub pull + build | `node scripts/pull.mjs --no-fetch` | 13/13 ok |
| 2026-10-13 | trinket-tray, grinch, dumpling, desktop-sign, jerry-can, phone-grip | existing suites | `npm test` / `npm run check` | 117 / 103 / 156 / 22 / smoke / 14 variants pass |
| 2026-10-14 | grinch / dumpling ornaments | name font under a sub-path | `--base=/m/x/` build in Chromium | 404 + font error before the fix, none after |
| 2026-10-14 | name keychain | export after dragging the preview | Chromium, STL + 3MF Z extent | 66.57 mm (tilted) before, 10.50 mm after |
| 2026-10-14 | name tag | fast typing with a slow chunk | Chromium, count of Text parts in the 3MF | 11 before, 1 after |
| 2026-10-14 | jerry can | name with `& < " '` | smoke test + Python XML parser + Chromium export | invalid XML before, valid with slot config after |
| 2026-10-14 | trinket tray | heart, cloud, text artwork, 3 presets | vitest (134), Chromium walkthrough, `scripts/scanSizes.ts` | pass; ~1 % of size/scale combos fail on a pre-existing 2D pinch (export blocked, base branch same) |
| 2026-10-14 | trinket tray | 2D pinch | `scripts/scanSizes.ts` + new regression test | ~1 % of combos failed before, 0 after (Trinket-Tray-Generator#8) |
| 2026-10-14 | name keychain, name tag, desktop sign | fonts with the CDN unreachable | Chromium with every non-local request blocked | 28/28, 7/7, 21/21 fonts failed before, 0 after |
| 2026-10-14 | gridfinity-labels | 16 unit tests (list/CSV parsing, quantities, widths, raised/inlay/engraved, icons, SVG, plate spill, fit test, 3MF/STL/ZIP/manifest, recipe) | vitest in Node | pass |
| 2026-10-14 | gridfinity-labels | 11 export cases (1u default, 8 hardware labels × 3 reliefs, two lines, fixed mm, 9 mm high, unicode, CSV quantity, 120 labels on a 180 mm bed → 3 plates) + fit test | `npm run validate` | pass, all watertight; 3MF items = labels; ZIP plates and manifest rows match |
| 2026-10-14 | gridfinity-labels | app under `/m/gridfinity-labels/`, sample list, CSV with order ids, 3MF/STL/fit-test downloads | headless Chromium (SwiftShader) | pass, 0 page errors, 0 external requests |
| 2026-10-14 | box-modeler, gridfinity-labels | after moving shared code to `packages/geometry` | `npm run check` + `npm run validate` in both, Chromium export + reopen of a saved 3MF | 23 + 16 tests pass, every validate case watertight, settings reopen, 0 page errors |
| 2026-10-14 | box-modeler | batch: 9 vitest cases (list/CSV parsing, quantities, packing inside the bed without overlap, lids/sets, oversized lids, per-line warnings, 3MF/ZIP/manifest) + 3 validate batches of 26 names (raised/engraved/inlay, 180 mm bed → 13 plates) | vitest + `npm run validate` | 32 tests pass, all watertight, ZIP plates / manifest rows / 3MF items match |
| 2026-10-14 | box-modeler | batch in the app: typed list → lid plate, order CSV → box + lid sets on 2 plates, ZIP with manifest, single-box export unchanged | headless Chromium | pass, 0 page errors, 0 external requests |
| 2026-10-14 | name keychain | batch (keychain-modeler#3): 6 headless tests; geometry refactor checked by comparing the single 3MF from main and the branch | `npm test`, Chromium | tests pass; single 3MF byte-identical (default, accented name, outline); 22 names → 2 plates, CSV → ZIP + manifest, filament slots 1–2, 0 page errors |
| 2026-10-14 | cookie-cutter | 17 vitest (6 shapes, edge thinner than wall, letters incl. joined i-dot, word size, plate spill, missing glyph, SVG hole filled, spike smoothing, rules, 3MF/ZIP/food note, settings) + 26 validate cases (every A–Z, a–z, 0–9, & in 4 fonts = 252 cutters, words, edge settings) | vitest, `npm run validate` | all watertight. Getting there needed: cutter built as solid layers minus the outline (was stacked rings: open edges on ~20 glyphs), sub-0.0001 mm edges collapsed, outline pinch points fused |
| 2026-10-14 | cookie-cutter | app under `/m/cookie-cutter/`: heart, scalloped, letters ABCi, word LOVE, SVG bunny, thin-edge rule, 3MF + ZIP | headless Chromium | pass, food note shown and in README, 0 page errors, 0 external requests |
| 2026-10-16 | box-modeler | enclosure rack: 10 vitest (watertight cube/tray/keys, 4×4×6 in sizing, key count, closed tray clears the cube, stop catches past its travel and frees when lifted, key in two facing grooves clears both, vents, bed limit, key fit test, presets + recipe) + 2 rack presets, 2 edge cases and the key fit test in `npm run validate` | vitest + `npm run validate` | 42 tests pass, every case watertight, 0 overlaps |
| 2026-10-16 | box-modeler | rack in the app: product switch, both presets, print layout, assembled rack view (one tray pulled out, see-through enclosures), 3MF download, box mode unchanged | headless Chromium (production build) | pass, 0 page errors |
| 2026-12-15 | box-modeler | name caddy: 8 vitest (3 presets watertight with a separate name part, size and name placement, compartment count, long-name squeeze, engraved mode and its wall check, bed limit, 3MF two filament slots + settings) + 7 validate cases | vitest + `npm run validate` | 84 tests pass, every case watertight, 0 overlaps |
| 2026-12-15 | box-modeler | name caddy in the app: product switch, preset, typing a name, 3MF download | headless Chromium (dev server) | pass, 0 console errors |
| – | box-modeler | name caddy: Petite print, letter undersides, name colour change | – | **not yet printed** |
| 2026-12-16 | box-modeler | year box: 10 vitest (presets, compartments per digit + pocket, size, lid on the rim with its skirt outside, window lid + sheet inside the skirt + SVG, every font × 2027/2028/NOEL/8B&9 clean, spacing auto-join, refusals, 3MF + settings) + 7 validate cases; app: preset, lid on, 2028, 3MF and SVG downloads | vitest, `npm run validate`, headless Chromium | 99 tests pass, every case watertight, 0 console errors |
| 2026-12-16 | box-modeler | year box outline-frame lid: rings round the holes of 0, 4, 6, 8, 9, A, B… were loose (up to 9 pieces); bridges added, every part one piece for 15 fonts × 2026–2030/2036/NOEL/Mia/LOVE/ABDOPQR/8B&9 (165 builds, all watertight); light preset (1.6 mm walls/floor); 100 tests, 60 validate cases across all products | vitest, `npm run validate`, piece count on the exported meshes | pass |
| – | box-modeler | year box: lid fit, window sheet retention, full 2027 print | – | **not yet printed** |
| – | box-modeler | physical lid fit | – | **not yet printed** |
| – | box-modeler | enclosure rack: tray slide and stop, key fit, cube on its back without supports | – | **not yet printed** |
| – | gridfinity-labels | fit-test strip in real bins; 3MF opened in Bambu Studio | – | **not yet printed / not opened** |
| 2026-10-16 | ribbon-skirt | 11 vitest (default parts, size, hollow, ribbons add up to the whole, same-colour merge, one colour, fold-over and 45° checks, waistband raise, presets, 3MF + settings round-trip) + 11 validate cases (3 presets, no pleats, straight cone, 24 pleats, one colour, 8 ribbons, smooth waist, 200 mm, 30 mm) | vitest + `npm run validate` | all pass, every part watertight |
| 2026-10-16 | ribbon-skirt | app: default build, preview, readout, 3MF parts per colour | headless Chromium (production build) | pass, 0 page errors |
| – | cookie-cutter | print a heart and the letters, cut dough | – | **not yet printed** |
| 2026-10-17 | knot-bead | 9 vitest (default batch, size + bore, every pattern under the overhang limit, thin-wall and overhang refusals, plate spill inside the bed, presets without warnings, 3MF/ZIP/settings) + 11 validate cases (5 presets, 6 mm, 30 mm, smooth, 6-strand braid, no bore chamfer, 200 beads on a 180 mm bed) | vitest + `npm run validate` | all pass, watertight |
| 2026-10-17 | knot-bead | app: presets, one-bead and plate views, 3MF download | headless Chromium (production build) | pass, 0 page errors |
| – | knot-bead | print the snake and coil presets, slide onto 550 cord | – | **not yet printed** |
| 2026-10-17 | checklist-tag | 8 vitest (default parts, size + details on top, tick cut out of its box, name + shrink to fit, long-question and hole refusals, 14-name batch over plates, presets + every mark/box/layout, 3MF/ZIP/settings) + 13 validate cases (5 presets, outline + cross side by side, 3 options, no hole/no tick, centre hole, 35 × 50 mm, 150 × 200 mm, no question, 20 names) | vitest + `npm run validate` | all pass, every part watertight |
| 2026-10-17 | checklist-tag | app: all 5 presets, preview, readout | headless Chromium (production build) | pass, 0 page errors |
| – | checklist-tag | print the nice-list preset in 3 colours | – | **not yet printed** |
| 2026-12-19 | cart-token | 37 vitest (outline tangency and size, rules and refusals, artwork fit for rectangles/circles/rotated/moved logos, QR version + quiet zone + status, flush inlay and core, back mirrored, 4 colours, 3MF/STL read back, recipe) + 19 validate cases (5 looks, oversized/rotated logos, short and long QR, both sides, 4 colours, thinnest, largest hole, 2.00 mm test, 3 refusals) + 3 calibration blanks | vitest, `npm run validate`, trimesh on every STL | all pass: watertight, one body, overlaps under 2e-7 mm³, sizes read back exact, artwork within 12.25 mm of the coin centre |
| 2026-12-19 | cart-token | QR: 5 codes drawn from the exported 3MF triangles (front, and back as seen flipped) and read with jsQR (codes made with `qrcode`) | `npm run validate` | every code reads back the exact text |
| 2026-12-19 | cart-token | app: 5 looks, SVG 2-colour logo, oversized/rotated/transparent PNG, short and long QR (export blocked + override), invalid hole, 25 slider changes, 3MF/STL/ZIP downloads, reopen a saved 3MF | headless Chromium (dev server) | pass, 0 console errors, 0 external requests |
| – | cart-token | calibration set in real carts; QR scan from a print; 3MF opened in Bambu Studio | – | **not yet printed / not opened** |
