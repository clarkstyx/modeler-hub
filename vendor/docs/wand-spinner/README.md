# Spinning Wand

A parametric **spinning magic wand**: a twisted rope stick, a bubbly handle, a topper, and a rider
that spins as it slides down the stick, exported as a colour-ready 3MF for Bambu Studio / OrcaSlicer.

One of Clark's Valencia Modelers. Meant to be served by the hub (`clarkstyx/modeler-hub`) at
`/m/wand-spinner/` like the other modelers.

## How the spin works

The stick is a 3-strand rope whose profile turns steadily as it goes up (one turn every 24 mm).
The rider has the same twisted shape as a hole through it, 0.3 mm bigger all round. Turn the wand
over and the rider slides down the rope, spinning like a nut running down a screw. The collar at
the top stops it; the handle stops it at the bottom.

The default rope matches gobotoru's *Spinning Magic Octopus Wand* on MakerWorld (measured from
its 3MF: valleys 3.24 mm and lobes 5.69 mm from the middle, 3 strands, one turn per 24 mm,
right-handed). So a dancer made here slides onto that wand's stick too. Nothing of that model
is copied: every shape here is made from scratch in code.

## What it makes

- **Stick**: twisted rope, collar at the topper end (a flat ring, then a cone in to the rope),
  with a slot underneath for the topper's peg. Prints collar down.
- **Handle**: a grip of rounded rings and a wider cup on top holding a twisted socket. The stick
  screws in (0.1 mm gap; a drop of glue makes it permanent).
- **Topper**: flower (with a centre in a second colour), star or heart, printed flat, with a peg
  that pushes into the collar slot.
- **Rider**:
  - *Dancer*: a pleated skirt with ribbon bands (the ribbon skirt modeler's maths), a top in its
    own colour, arms resting on the skirt, a big head with hair, a bun and eyes. Hollow skirt,
    45° cone inside the waist, 45° cone under the head and under each hand: no supports.
  - *Petal lady*: a lady with her hands on her hips standing on a hips ring, with a petal skirt
    built the way the octopus wand's tentacles are. The petals print lying flat around her, each a
    chain of links already joined: every piece ends in a fork with a 2 mm crossbar, and the next
    link's tongue loops round it. On the wand the petals swing down and hang as her skirt. The
    fork is bevelled at 45° underneath and each link's end is rounded and slanted, so every joint
    swings from flat to hanging straight down (and on to 120°) without catching. Settings:
    petals, length, width, links per petal, petal colours (alternate up to four), joint gap.
    Her body can be the built-in doll, or **a 3D model of your own (STL)**: the app scales it,
    finds the straight line through her the stick fits best (tilting her a few degrees if her
    head sits back from her waist), adds a round collar where she is too thin for the stick (the
    neck, usually) and cuts the twisted hole. That body prints on its own, with supports, and is
    glued on top of the hips ring; the ring and petals print without supports. Or choose **a pole
    she stands against**: the stick runs up a pole of its own colour just behind her, joined to her
    back, with sliders to move it. Three bodies ship as samples in `src/assets/` (Graceful Reverie, hand
    on her hip; Fancy, a doll with braids; Braided girl, long dress and arms out); load any STL in the app. Her legs can be cut off at
    her dress hem (found automatically), and below her goes either **octopus legs** (the jointed
    links, as petals or as long tapering tentacles) or **a pleated ribbon skirt** whose waist is
    sized to her hem; that skirt prints hem down without supports and she is glued on its top.
  - *Sleeve*: a plain tube with the twisted hole, to glue inside a figure of your own.
- Every part is checked: watertight, nothing hanging out past 45°, walls thick enough around holes.
- Exports: 3MF (one object per part, one part per colour, settings embedded so the file reopens
  here), single STL, STL per colour (ZIP), settings JSON.
- Preview: the assembled wand, or the print plate.

Presets: Dancer wand, Showgirl, Petal lady, Fancy with octopus legs, Fancy with a ribbon skirt, Braided girl with octopus legs, Braided girl with a ribbon skirt, Statue lady (the sample STLs), Sweetheart, Rider only (fits the octopus wand), Sleeve.

## Run

```bash
npm install
npm run dev        # http://localhost:5186
npm test           # vitest: rope, presets, parts, colours, overhangs, checks, 3MF
npm run validate   # every preset and edge case, writes out/*.3mf
npm run build      # production build (the hub passes --base=/m/wand-spinner/)
npx tsx scripts/debug-overhang.ts rider petals   # where an object hangs out past 45°, if anywhere
npx tsx scripts/check-petals.ts                  # swings every petal joint 0–120° and checks its gaps
```

## Printing

Print every part standing up exactly as placed, no supports, 0.2 mm layers. The stick is tall and
thin: use a brim and slow down (about half speed on an A1). The petal lady comes off the bed with
her petals already joined: bend each joint gently to free it. A model body (Statue lady) prints
with tree supports on that object only; slide the ring and then her onto the stick and glue her on
the ring. Then: slide the rider onto the stick
from the plain end, screw that end into the handle, push the topper into the collar.

**Not yet verified by a print.** The gaps (0.3 mm rider, 0.1 mm socket, 0.15 mm peg) are the
octopus wand's, and the petal joints have 0.45 mm; adjust them in the app if your printer runs
tight or loose. Print one petal lady and check the joints come free before printing a batch.
