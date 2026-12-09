# Box Modeler

Parametric **sliding-lid boxes, gift tins, jewellery boxes and sorting trays** in the browser, with
your text and artwork on the lid, exported as a colour-ready 3MF. One engine, many presets. Also
**enclosure racks**: stackable cubes with a pull-out drawer tray, joined by dovetail keys, and a
**skirt bead tray**: a skirt-shaped bead sorter with five removable inserts, and **Portage**: lidless
trays that stack closed for travel and fan out on arms into a staircase at a craft show.

Its own repository (`clarkstyx/box-modeler`). The Valencia Modelers hub (`clarkstyx/modeler-hub`)
clones and builds it and serves it at `/m/box-modeler/` (Maker tier).

## What it makes

- A box with rounded corners and a **lid that slides in from the front** along rails cut into the
  side and back walls. The front wall is lowered across the lid's width so the lid rests on it and
  sits flush when closed.
- Sizes given **inside** (what has to fit) or **outside** (overall), wall, base, corner radius.
- **Fit**: lid thickness, rail depth (auto-capped so the wall outside the rail keeps two nozzle
  widths), rail lip, clearance, thumb notch or raised ridge.
- **Compartments**: rows × columns of dividers at a fraction of the inside height.
- **Lid decoration**: multi-line text in four bundled fonts, reading along or across, auto-shrunk
  to fit; raised (second colour), engraved, or flush inlay (second colour, smooth top). SVG artwork
  with one part per fill colour, placed above the text.
- **Lid fit test**: a short box section plus three lids at your clearance ±0.1 mm, each labelled.
- Exports: 3MF (box and lid as two objects, every colour on its own filament slot, settings
  embedded so the file reopens here), single-colour STL, STL per part (ZIP), settings JSON.
- **Batch** (section 9): a typed list of names (`Noah | 2` for two) or an order CSV (pick the text,
  order id and quantity columns) becomes one personalised lid per name, or a box beside every lid,
  packed onto plates that fit your bed. Download one plate as 3MF, or every plate plus a
  `manifest.csv` (name → order → plate → position) as a ZIP. Up to 200 lids.

### Enclosure rack (Making a → Enclosure rack)

A stackable cube for each small enclosure (isopod/tarantula/plant boxes), as in the "modular
enclosure shelf" pictures people ask for:

- **Sizes from the enclosure**: width, depth and height (inches or mm), a gap on each side and above,
  and space behind for air and cables. The cube is built around one enclosure.
- **Drawer tray** with a D-handle and a 3 mm recess the enclosure sits in (it cannot slide off). A ramp on the cube
  floor lets the tray in and catches it on the way out (it slides out half its length by default).
  To take it out completely, pull to the stop and press the handle down so the back lifts over.
- **Vented back** (round holes, size and spacing adjustable, or none).
- **Joining keys**: every outer face has two dovetail grooves; bowtie keys slide in from the front
  to join cubes side by side and on top of each other. Pick a columns × rows layout and the 3MF
  holds every key that layout needs. A **key fit test** (two blocks + keys at ±0.05 mm) sets the
  clearance.
- One 3MF holds one cube, one tray and the keys; print the cube and tray once per compartment.
  The cube prints **on its back** (open side up) so walls, grooves and vents need no supports or
  bridges; the tray prints flat. On a 256 mm bed the cube fits enclosures up to about 8 in wide.
- Views: print layout, or the assembled rack with see-through enclosures and one tray pulled out.

Print and assembly guide (PDF, 8 pages, step pictures rendered from the real parts):
`docs/enclosure-rack-guide.pdf`. Rebuild it after changing the rack with `npm run manual`
(needs Playwright's Chromium).

Presets: enclosure rack 4 × 4 × 6 in, enclosure rack 6.25 × 3.5 × 5.25 in.

### Skirt bead tray (Making a → Skirt bead tray)

A skirt-shaped bead-sorting tray (narrow trapezoid top, gently curved hem, mirror-symmetric) made of
a **docking base** and **five removable inserts**:

- The base holds a large upper compartment and a circle compartment on the top centre (both built in),
  and five docking slots below the cross divider in the alternating tapered pattern of the approved
  drawing: wide end down, up, down, up, down.
- The dividers' top ends keep the drawing's positions; their hem ends are solved so the five slots
  have exactly the same area. At the default size they land within 2.2 mm of the drawing.
- Each insert is its slot's outline moved in by the clearance (0.45 mm per side by default,
  0.25–0.60), so the gap is the same all round, tapered ends included. Its first 0.4 mm steps in
  0.3 mm more against elephant's foot. Flat solid floor, 2.2 mm walls, rounded inside corners and a
  rounded edge where floor meets wall so beads do not get stuck.
- Lift tab: a rounded fin on the middle of each insert's hem-side wall, rising above the frame.
  Pinch it and lift straight up; the other four stay seated. No snaps, magnets or screws.
- Inserts 4 and 5 are mirror copies of 2 and 1; the base is mirror-symmetric.
- Views: print layout, assembled, exploded, base only, inserts only; any insert can be hidden.
- Exports: everything (6 separate objects, never merged), the base alone, all five inserts, or any
  one insert, as 3MF or STL. Single-part files are placed at the bed corner.

Default: 210 mm wide at the hem, 100 mm at the top, 150 mm to the hem corners, hem sagging 11 mm
more (161 mm), circle 36 mm across with its centre 4 mm above the top edge (183 mm overall), 2.6 mm
floor and walls, walls 11 mm above the floor. The base needs a 256 mm bed (Bambu P1S/X1/A1); the
app checks the bed size you set and refuses a base that does not fit. The inserts go on a second
plate. Code: `src/core/skirt.ts` (the plan, pure maths), `src/geometry/buildSkirt.ts`, checks in
`validateSkirt`.

### Portage (Making a → Portage)

A carry-and-display tray stack for beads and keychains at craft shows, inspired by cantilever tackle
boxes. Its own take, not a copy: fewer parts, no hardware.

- **Trays** (2 to 7, 230 × 165 × 40 mm by default) with big rounded front corners: lidless; each
  tray's rebated bottom sits inside the upstand on the rim of the tray below, so the stack is closed
  all round in the car. Pairs of ribs inside the front and back walls take slide-in **dividers**
  (3 slots = up to 4 compartments).
- **Lift-out cups** sized to a cell (all the same, any cup fits any cell, the rounded outer ones
  included) and a **scoop** (a cup with a low pouring front).
- **Arms**: dog-bone links, two per side per joint (a parallelogram keeps the trays level), with
  **snap pegs** built in that click into teardrop holes in the tray walls. No pins, clips or screws.
  Closed, the arms lean forward; push the top tray back and every tray lifts a little, swings back
  and settles against a **stop** on the tray below, one step further back than the tray under it.
- **Cover**: the same rebated edge below, the same rim above, so a second Portage stacks on top.
- **Handle**: a flat U in the middle of the depth, so a loaded stack carries level. Its feet hook
  into channels under the bottom tray, its legs sit between guide ribs on the top tray, its bar lies
  on the cover and a loop above the bar is the grip. With it on, the stack cannot open and the cover
  cannot lift.
- **Label pocket** on each tray front: optional (off by default), with label plates in raised letters.
- Views: print layout, closed stack, open staircase. Exports: everything as separate objects, all
  trays, the small parts, or one tray, as 3MF or STL.
- The app refuses arms that would put a pin outside the wall or on the rounded corner, arms that would
  leave no room between them for the handle, the back arm hitting the front arm's stop, a stop past
  the back, or any part that does not fit the bed (a 256 mm bed takes 4 trays of 40 mm, or 7 of 25).

Code: `src/core/stack.ts` (pins, steps, handle: pure maths), `src/geometry/buildStack.ts`, checks in
`validateStack`. Not yet printed: the peg snap, the open stop and the handle's feet need a test print.

### Maple Steps (Making a → Portage / Maple Steps → Style: Maple Steps)

The arts-and-crafts style of the same fold-out engine: for letter beads, brushes, pens and craft bits.

- **Sloped trays** (220 × 130 mm, 38 mm tall at the front, 60 mm at the back, 2 to 6 trays), one
  colour per tray, three divider grooves each (1 to 4 compartments; slide dividers in or out).
- **Letter tiles on a slider rail**: a dovetail slot runs across each tray front, open at both ends.
  Tiles slide in from the end and sit anywhere along it. Each tile prints face down with its letter
  inlaid flush in a second colour; any characters you type become tiles (A–Z by default).
- **Adjustable fan-out**: the same snap-peg arms as Portage. A removable stop pin in one of three holes
  per side sets how far it opens: each tray steps back about 50, 63 or 75 mm.
- **Pegboard socket**: a slot along the back of the top tray that a pegboard stands in (pegboard
  modeler to come; set the pegboard thickness).
- **Back legs** (both styles): open, only the bottom tray stands on the table and the others hang
  further back, so a fanned-out stack would tip backwards. Two square legs plug into socket tubes
  behind the top tray; the app sizes them for the tray count and the stop hole (0.5 mm short, so the
  stops still carry the trays). Closed, they travel in a tray. With the legs off, the app checks the
  balance and refuses settings that would tip.
- No cover or handle by default (it is a desk piece), but both can be switched on.

### Box presets

Presets: gift tin, jewellery box (2 × 3), business-card box, storage box (3 × 2), personalised gift
box, pencil box, 7-day pill box, pet treat tin.

## Run

```bash
npm install
npm run dev        # http://localhost:5181
npm test           # vitest, headless geometry + export tests
npm run validate   # builds every preset and edge case, checks meshes, writes out/*.3mf
npm run build      # production build (the hub runs vite build --base=/m/box-modeler/)
```

## How it is built

All geometry runs in a Web Worker on **manifold-3d**. The rack lives in `src/geometry/buildRack.ts`
(`deriveRack` in `src/core/params.ts`, checks in `validateRack`). For the box: the body is a prism minus the cavity, minus
the rail (the cavity outline grown by the rail depth, from the lid's underside up to the lip),
minus the front opening; dividers are unioned in. The lid is a prism of a rectangle whose front
corners follow the box corners and whose back corners follow the rail. Decoration regions are 2D
cross-sections (text from three.js typeface fonts, artwork from the SVG) that are extruded on top
of, cut into, or inlaid flush with the lid. Parts never overlap: raised and inlaid regions are
booleans of the same sections, and the pipeline checks pairwise intersection volume.

Every exported mesh is checked independently (closed, consistently wound, no degenerate triangles,
positive volume) and export is blocked on any error. See `docs/GENERATOR_ARCHITECTURE.md` in the hub repository.

## Printing

Print both objects as placed: flat, no supports, 0.2 mm layers. The default 0.25 mm clearance suits
well-tuned printers; **print the fit test first** for a new printer or material and set Clearance
to the lid that slides without rattling. The physical fit has not been verified yet; see
`docs/PRINT_VALIDATION.md` in the hub repository.

Portage: print one tray and one arm first; the pegs should click in and turn freely. Not yet printed.

Skirt bead tray: print the base and one insert first and check the fit before printing the other
four; loosen Clearance if it binds, tighten it if it rattles. Not yet printed.

## Known limitations

- No PNG/JPG tracing (convert to SVG first, or use the Image Keychain modeler's tracer).
- Only rectangular (rounded) outlines; no oval "sardine tin" ends yet.
- No lid pattern generator, no batch mode yet (planned platform feature).
