# Can Tab Opener

A parametric **can-tab opener keychain** shaped like a little drinks can: a flat slot at one end
slides over a can's pull tab and lifts it, a keyring tab at the other end. Your word and a striped
badge are inlaid in colour, with silver rims, exported as a colour-ready 3MF for Bambu Studio /
OrcaSlicer.

One of Clark's Valencia Modelers, built from the ribbon skirt modeler as a template.

## What it makes

- **Can**: seen from above, a rounded body, a shoulder narrowing to the neck, rounded top edges and
  a small 45° bevel along the bottom edges. Width, lengths, neck width, thickness and roundings are
  set in mm.
- **Slot**: a flat pocket open at the bottom end (default 15 × 2.4 mm, 16 mm deep; pull tabs are
  about 12–13 mm wide). The floor under it is the lever, and its front edge is bevelled at 45° so it
  slides under a tab. Checks keep at least 2.4 mm of plastic beside the slot and 1 mm over it.
- **Rims**: a band round the slot end and the neck, standing out a little past the sides, in their
  own colour (silver by default).
- **Label**: your word inlaid flush into the top face (four bundled fonts). A word too long for the
  can shrinks to fit, and the app says so.
- **Badge**: a disc of up to four stripes split by gentle waves, with an optional ring, inlaid flush.
- **Skirt shape** (Shape → Ribbon skirt): the same opener shaped like a tiered ribbon skirt, with
  the waistband and keyring at the top and a scalloped hem at the slot end (flat across the slot).
  Up to five tiers, curved round the point the skirt's sides meet, sit a little below a raised
  border and raised lines of the skirt colour. Their tops are waved into soft pleat folds (rounded
  folds, sharp creases, the ribbon skirt ornament's pleat curve) fanning out from the waist.
- **Wrapped picture** (can shape, Picture → Where the picture goes → Wrapped all the way round):
  like a can's label, the picture runs across the front, over the right edge, across the back and
  up the left edge, between the bottom rim and the shoulder. The whole picture is fitted in that
  area with its middle on the front and the seam in the middle of the back; a picture about twice
  as wide as tall goes all the way round. The back is coloured in the first layers on the bed and
  the edges get a colour skin two nozzle widths deep.
- **Picture shapes** (Shape → Picture): the keychain is built round the uploaded picture, like the
  image keychain and trinket tray modelers. "Hugs the picture" follows its outline grown by a border
  (holes filled); "Rectangle" is a rounded rectangle round it. The picture is inlaid on top, the
  keyring tab is at the top, and the same slot is at the bottom: a block always keeps 3 mm of
  plastic round the slot, whatever the picture's shape. The size follows the picture size and border.
- **Ribbon bands**: up to eight coloured stripes right across the can, like the ribbon skirt's
  ribbons (same colours share a part). Width, gap and where they start are set in mm.
- **Picture**: upload a PNG, JPG or WebP. It is read the way the image keychain modeler reads one:
  shrunk to 320 px; the background (the colour round its edge) removed only from the edges inward,
  so white inside an outline stays; more colours found than asked, then any that is a blend of two
  others (the anti-aliased fringe) or nearly the same as a bigger one (a belt's near-black next to
  an outline's black) dropped and the most used kept; the blurred rim against the removed
  background goes with the background; lone pixels given the colour round them. Each colour is outlined along the pixel edges, smoothed, cleared of strokes thinner
  than the nozzle, and inlaid flush. Colours overlap a hair at their seams with the darker one on
  top, and the lightest fills the whole picture underneath, so the backing never shows through.
  Logos, stickers and cartoons work best; photos come out blotchy. Each picture colour can be
  changed, and a colour set to the body colour disappears into it. The traced picture is saved in
  the settings and the 3MF.
- **Keyring tab**: past the neck, thinner than the can, with a round hole.
- Every colour is its own part (same colours share one part, a colour that matches the can joins
  the can). Exports: 3MF (settings embedded so the file reopens here), single STL, STL per colour
  (ZIP), settings JSON.

Presets: soda can (four colours, fits one AMS), ribbon skirt lifter (skirt shape, three tiers), ribbon skirt (black with three ribbon bands), lemon-lime, name only, slim can, one colour.

## Run

```bash
npm install
npm run dev        # http://localhost:5186
npm test           # vitest: sizes, slot, inlays, colour split, checks, 3MF
npm run validate   # every preset and edge case, writes out/*.3mf
npm run build      # production build (the hub passes --base=/m/can-opener/)
```

## How it is built

All geometry runs in a Web Worker on **manifold-3d**. The outline seen from above is made in 2D,
then raised in thin steps no taller than half a layer, each step pulled in by the bottom bevel or
the rounded top edge, so the slicer sees the curve itself. The keyring tab is raised the same way
and joined on, then the slot and the keyring hole are cut out. Last, the label, badge and rims are
cut out as colour regions (label first, then picture, badge, rims and bands), so the parts never overlap and
always add up to the whole opener.

## Printing

Print flat, face up, exactly as placed: no supports. The slot's roof is a short bridge (15 mm by
default; a warning shows over 20 mm). 0.2 mm layers; the 0.6 mm inlay is three layers.
