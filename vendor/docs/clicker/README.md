# Clicker Maker

**Keycap name clickers for 3D printing.** Pick how many keys, type the letters, choose a plain
keyring or a charm on top, and download a colour-ready 3MF for Bambu Studio / OrcaSlicer.
Part of the Valencia Modelers family.

![Keyring clicker](docs/images/keyring.png)
![Charm clicker](docs/images/charm-kitty.png)

## Sizes and shapes

- **Classic keys** (17.4 mm keycaps, 20 mm apart) or **Big keys** (21.2 mm keycaps on a 25 mm
  base, like the "I Love U" clicker). Same MX switches either way.
- Base shape: **Rectangle** (one rounded box) or **Silhouette** (one rounded square per key,
  joined, so it pinches in between keys).
- Outer wall: **Smooth**, **Grooves** (rings round the base) or **Ridges** (wavy, up and down).
- The bottom is closed: no holes. (A push-out hole under each switch is an option.)

![Big keys, silhouette base, ridges](docs/images/big-bubble.png)

## Clicker bar: pictures instead of letters

Under **Keys**, switch the keycap tops from **Letters** to **Pictures** and every key gets a picture,
like the beads of a "create your own clicker" bar: click a key, then a picture for it (the 69
Valencia Kawaii designs, the simple shapes, your own upload), and the next key is selected for you.
A key with no picture shows its letter, so names and pictures mix on one base. **Icon size** (6–16.5 mm) sets how big the pictures are on the keys; the keycaps never change, and the size stops at the keycap's flat top. The picture is
scaled to the flat top of the keycap (12 mm on classic keys, 15 mm on big keys) and cleaned for
printing. Each picture colour is **raised** like the letters by default, or a **flush inlay** or
**engraved**. A picture colour with the same name as one of your clicker colours (a cream, a red)
uses that filament, so a bar still prints with a few colours; every colour can be changed.

For a shop bar, the **Keycap sheet** section is a plate of keycaps only: click the pictures (and
type letters) you want, set a quantity for each, and the **Keycap sheet** view shows the plate;
**Keycap sheet 3MF** downloads it as one print. Print stock for the bins, and print the bases
separately in each colour.

## Printer

Pick your printer under Shape & branding: **Bambu Lab A1 Combo** (256 mm, AMS lite 4 spools),
**Anycubic Kobra X Combo** (260 mm, ACE 2 Pro 4 spools), **Flashforge Creator 5 Pro** (256 mm,
4 toolheads) or another. It sets the bed, how many filaments the printer holds at once (the app
warns when a print needs more), and whether to split prints by colour: the Creator 5 Pro has a
toolhead per colour and does not purge, so it prints everything in one go.

![Clicker bar](docs/images/clicker-bar.png)

**Tiles** (the first group in the gallery) are nine faces drawn for keycaps: fox, panda, frog,
dino, strawberry, robot, sun, mushroom and cloud. Each has a tile colour, so its keycap prints in
that colour (an orange fox key, a green frog key) and the face's main colour shares the keycap's
filament. Any key can get its own colour (*Key N colour*, or *Auto* for the tile colour). With
*Emboss: stacked by size* the faces build up in layers like moulded clay tiles. Keycaps of
different colours print as separate prints, one per colour. Redraw or add tiles with
`python3 scripts/draw-tiles.py`.

![Tiles on a clicker bar](docs/images/tiles-bar.png)

**Moods** are twelve expressions, one per keycap, each on its own colour: happy, laughing, wink,
tongue out, sleepy, surprised, love, angry, crying, cool, dizzy and shy. A bar or a sheet of them
is a set of different moods. Drawn by the same script; the same Tiles and Moods are in the Icon
Bead modeler under *Valencia*.

![Moods](docs/images/moods.png)

## Shape clicker: the picture is the button

One switch, and the button is a picture: pick one of the 69 **Valencia Kawaii** designs (Tiles, Moods,
Everyday, Christmas, Pets, Food and Squishy), a simple shape, or **upload your own PNG, JPG or SVG**. The **whole picture is kept**
by default, never cropped: the clicker grows to fit it, and separate parts (a sticker sheet) are
joined by a backing. You can also pick just one sticker from a sheet. Photos and drawings are traced
to 2–6 flat colours.

- **Button**: the picture's outline as a 6.5 mm slab, printed **face up**. Each picture colour
  can be a **flush inlay**, **raised** or **engraved**; all print without support. Underneath: a
  45° hollow for the switch body and the MX stem down to the bed.
- **Tray**: the same outline, bigger by a wall (1.8 mm), with the button sunk into it so there is
  no gap. A thin sleeve holds the switch; the rest is hollow. The ring loop sits on the tray's
  highest point. Smooth, grooved or ridged wall.
- **Emboss**, like the Image Keychain: **Flat** (each colour at its own setting) or **stacked by
  size, darkness or brightness** (the first colour stays flush, each next one steps up by the
  *Step*, 0.4 mm). Any colour can be pinned to flush, raised or engraved, and you can **click a
  colour on the 3D view** to cycle it flush → raised → engraved. The same options apply to charms
  and to the pictures on keycaps.
- Pictures are cleaned for the nozzle: lines thinner than 0.4 mm and specks under 0.5 mm² are
  dropped, so auto-traced art prints clean. Drawing guidelines for new charms: `docs/ART_PROMPT.md`.
- Palm-sized: 35 mm by default. The switch needs a solid area about 20 mm across, so very thin
  pictures are enlarged a little, or get a small backing pad behind them.

![Shape clicker, axolotl](docs/images/shape-axolotl.png)
![Traced from a sticker sheet](docs/images/shape-traced-sheet.png)

## Stackable: a block per key, on paracord

The **Stackable** mode prints one small base block per key instead of one long base, like the
Super Fidget clickers: each block holds one switch under a big 21.2 mm keycap and has a cord
tunnel along each side (Ø 5.2 mm, for 4 mm / 550 paracord). Print blocks in different colours,
thread them on two cords and mix any colours in any order; knot the cords or add end beads to
hold the stack. Each block can have its own colour (*Colours → Block N*), and the keycap sheet can
print stock: *Stackable blocks → Add* puts blocks of a colour on the sheet.

The tunnels are teardrops (pointed roof), so the blocks still print open side up with no support.
Print the fit test (one block, one keycap) to check your cord slides through.

![Stackable blocks on paracord](docs/images/stackable.png)

**Block style:** *Square* (crisp, the first print test) or *Rounded*: a puffy block with big round
corners and a soft rounded top edge (end walls of 3 mm, 28 mm long), and rounder keycaps to
match. The cord tunnels are the same in both, so square and rounded blocks share a cord.

![Rounded stackable blocks](docs/images/stackable-round.png)

## Initial: a big letter with a name on it

The **Initial** mode makes one big letter the button (one switch), with a name written on it, like
the alphabet name clickers. The letters are our own font, **Valencia Chunky** (A–Z, drawn in
`src/geometry/initialFont.ts` from blocks and notches on a 10-unit grid); no font is copied.
Its style follows the heavy soft display fonts like Rono (drawn from scratch, nothing traced):
nearly square, very heavy letters with soft corners, sides that bulge out a little like a pillow,
narrow round-ended notches, and tiny counters (dots in A, D, O, P, Q, R, small slits in B). The
button has a 1.6 mm rounded top edge, so it looks puffy. Type the name; the big letter is its first letter unless you pick another.

- **Size:** 35 mm letter height to start. Stems are 16 mm wide at 35 mm, so the switch (15.6 mm
  housing) fits inside every letter; at smaller sizes a thin letter grows a little.
- **The name** goes where it fits biggest, up to *Name size*: across the letter, or reading
  upwards along a stem (I, E, G, Y). It keeps 2 mm from the edge and from the letter's lines,
  and shrinks for long names (a warning says when it gets too small to print).
- **Dots and lines:** the letter's holes (A, B, D, O, P, Q, R) are small dark dots or slits drawn
  on the face, so the button stays one solid piece.
- **Colours:** tray, letter, and name & lines (default: dark tray and name, pink letter). The name
  is raised and the lines are flush; both can be changed (or click the name on the 3D view).
- Built like the Shape clicker: the letter button prints face up, the tray open side up, and the
  ring loop sits on the top of the letter.

![Valencia Chunky alphabet with names](docs/images/initial-alphabet.png)
![Initial clicker O, Olivia](docs/images/initial-azalea.png)

## Game-controller ends

*Size & shape → Game controller* (Keyring mode): the key bar gets a rounded grip on each end, like
a handheld game console, each in its own colour, with a thumbstick, four buttons and a minus /
plus raised 0.8 mm on top (in the *Buttons and sticks* colour). The ring loop goes on the left
grip. The grips print with the bar, in the same print; they fill the bar's rounded corners so the
whole thing reads as one piece. Our own generic shapes, no logos or brand names.

![Game-controller ends on a 3-key bar](docs/images/controller-ends.png)

**Stackable** has the same option: the two grips are pieces of their own, each with the two cord
tunnels and no ring, threaded on the cords before the first block and after the last. The inner
end of each grip is cut to the block's shape (with a 0.15 mm gap), so it hugs the first and last
block and the cords pull the row into one console. (On ridged square blocks the grips butt flat
against the end instead.)

![Stackable blocks with game-controller grips](docs/images/stack-controller.png)

### Bookend designs (Stackable)

*Size & shape → Ends* is a dropdown: Plain, Game controller, and ten bookend designs for stackable
clickers, from Clark's own drawings: Dachshund, Wrapped Candy, Torn-Foil Chocolate, School Pencil,
Dog Bone, Clouds & Rainbow, Caterpillar, Skateboard, Boombox, Toy Train. Each is a left and a right
piece in its own colours (every colour can be changed; *Design colours* resets them), threaded on
the cords like the controller grips.

The designs live in `src/art/bookend-grips/` as 2D data (outline and raised colours), made from the
3MFs by `npx tsx scripts/import-bookends.mts <folder>`. The app builds them like the controller
grips: its own cord tunnels, its own cut round the end block (square or rounded), so every design
fits every block style and cord size (the drawings themselves only hugged rounded blocks). The
Candy's twist and the Pencil's tip are narrower than the cords, so the cord shows there, as drawn.

![Bookend designs](docs/images/bookends.png)

Designs 11–20 (Brick Buddy, Voxel Slime & Boom Crate, Pixel Crystal Sword, Monster Tamer Capsule,
Arcade Chomper & Pixel Sprite, Pro Dual-Grip Controller, Stealth Neon Controller, Little Astronaut,
Pixel Warp Pipe, Pocket Deck Handheld) follow `docs/BOOKEND_SPEC.md`. Several of them echo famous
games and toys, so they are for personal prints, not for sale.

![Bookend designs 11 to 20](docs/images/bookends-2.png)

Designs 21–30: Pink Axolotl, Corgi Puppy, Ice Cream, Dragon, Race Car, Chubby Cat, Retro Space
Rocket, Sushi, Dino Rex, Boba Tea (all original themes).

![Bookend designs 21 to 30](docs/images/bookends-3.png)

## Fonts

*Keys → Font* (and *Name font* on the Initial clicker):

- **Valencia Chunky**: our own capitals (A–Z), the Block keys default.
- **Lilita One** and **Titan One**: chunky display fonts from Google Fonts under the SIL Open Font
  License 1.1, so they can be used in the app and on prints that are sold (licences in
  `src/fonts/`). Converted with `node scripts/make-typeface.mjs <ttf> <json>`.
- Rounded, Bold sans, Clean sans, Serif: the fonts that ship with three.js.

## Base sheet: stock of bases

*Base sheet (stock of bases)*: pick a colour, add square blocks, rounded blocks or this clicker's
own base (as many keys as set up), and set how many of each. The button shows how many blocks fit
one plate of your printer. The **Base sheet** view shows the plates; the download is one 3MF per
colour (in a zip), like the clicker.

![Base sheet with mint square blocks and blush rounded blocks](docs/images/base-sheet.png)

## StyxVal watermark

*Export → Add StyxVal watermark* (on by default) does what
[clarkstyx/styxval-watermark](https://github.com/clarkstyx/styxval-watermark) does (its README,
section 10), in the browser:

- **3MF metadata**: Designer, Copyright, LicenseTerms, Description and CreationDate, with the same
  strings as the tool's `config.yaml` (kept in `src/core/styxvalBrand.ts`; update both together).
  They replace the app's own brand details.
- **Hidden "SV" deboss, 0.3 mm deep, 4 mm tall**, on the underside of every base, stackable block,
  Shape / Initial tray and end grip (never keycaps, the charm or a Shape button). The letters are the
  tool's own (DejaVu Sans Bold, from `scripts/make-styxval-mark.py` into `src/core/styxvalMark.json`),
  extruded depth + 0.2 mm and subtracted with manifold-3d, readable from below. The tool's safety
  rules choose the spot: the mark plus 1 mm sits on flat bottom material, away from every hole and
  edge, with at least 0.8 mm of material behind it; the spot nearest the middle wins. A piece with no
  such spot keeps the metadata only (the app says so).

Not done here: the STL header line and the per-buyer fingerprint (that needs the secret, so it stays
in the Python tool).

## Printer and slicer colours

*Export → Printer* sets up the 3MF for your printer and its slicer:

| Printer | Opens as a project in |
|---|---|
| Bambu Lab A1 Combo | Bambu Studio, OrcaSlicer |
| Anycubic Kobra X Combo | Anycubic Slicer Next, OrcaSlicer |
| Flashforge Creator 5 Pro | Orca-Flashforge, OrcaSlicer |
| Other printer | any slicer, as a plain 3MF |

For a listed printer the 3MF carries a slicer project (`Metadata/project_settings.config`): the
printer, a 0.20 mm standard process and one PLA filament **per colour, in your colours**, each
part on its colour's filament. The file holds only the preset names (the slicers' own system
profiles) and the colours, and says "use your system profile, with these colours", so the slicer
keeps its own values. It holds nothing else on purpose: Bambu Studio refuses the whole file, its
geometry too, at the first setting it does not know (the first try copied OrcaSlicer's full
profiles and Bambu Studio said "Invalid configuration file"). **Check each slicer once**: open a
download and check the printer, the filament colours and the parts.

## Keycaps: no gap, and how letters sit

- **Block keys** (the default for Stackable, and a third size next to Classic and Big): the keycap
  measured from Clark's favourite A–Z key set: 21.2 × 21.2 mm, 6 mm tall, straight sides with a
  soft 1.5 mm top edge, 2.05 mm walls, 19 mm flat top, and 13 mm letters raised 1 mm, in our own
  **Valencia Chunky** capitals (the font of the Initial clicker; the dots and slits of B, D, O, P…
  are cut out of the letter so the keycap colour shows). Only the sizes were measured, nothing of
  the original model or its font is used. Other characters (lowercase, numbers) use Rounded.

![Block keys with Valencia Chunky letters](docs/images/block-keys.png)

- **Straight keycaps** (*Keys → Straight keycaps*): the classic caps taper (the top is 3.4 mm
  smaller than the bottom), so from above a ring of gap shows round them in the pocket. Straight
  caps have upright sides and a soft rounded top edge, so they fill the pocket and only
  the fit gap shows (0.5 mm a side, *Fit → Keycap gap*). They also give a bigger flat top for
  letters and pictures. Works on every base and both stackable block styles.
- **Letters on the keycaps**: *Embossed* (raised, the default), *Flush* (an inlay in the cap's
  top, smooth to the touch) or *Engraved* (pressed 0.6 mm in).

![Straight keycaps with flush letters on stackable blocks](docs/images/straight-keycaps.png)

## Two key-clicker styles

- **Keyring**: the base ends in a low tapered **tag with a slot** (for a split ring, ball chain or
  strap), or a small round loop. Reads left to right by default.
- **With charm**: the base has a **male dovetail** on the end; the charm has the **female slot**.
  Slide the charm straight down onto the base. The charm's keyring loop goes on its highest point
  (an ear tip, a crown point), flat on the bed so it prints without support. Letters stack under
  the charm by default.

Built-in charms: bunny, kitty, bear, heart, star, flower, cloud, paw, crown, butterfly, an
initial badge, or **your own SVG** (filled shapes, one colour per part). Every charm layer can use
the base, keycap or letter colour, so a whole clicker prints with 3 filaments.

## What you print

Everything comes out already in print position, no supports:

- the base, open side up (1–10 keys, 20 mm apart, an MX switch hole under each key);
- one keycap per key, **upright**, with the letter raised on top (the colour change is only in
  the top layers);
- the charm, face up.

![Print plate](docs/images/print-plate.png)

The download is a zip with **one 3MF per main colour** (bases, keycaps, charm), each on the bed,
so the printer only swaps filament for the letters and charm face, not on every layer. Works in
OrcaSlicer, Anycubic Slicer and Bambu Studio. Untick "One file per colour" for a single 3MF. The
fit test is one colour.

**Filament slots are the same in every file**: one slot per colour for the whole clicker (the
app's readout and the zip's README list them, e.g. 1 Pink, 2 Cream, 3 Red). Load your AMS / ACE
in that order once and every file opens already coloured. Parts are named by colour too
(`KEY_1_LETTER · Red`). Each picture colour (Shape clicker and charm) can be a flush inlay, raised
or engraved.

Your brand (`VALENCIA` by default) is hidden: it is saved as the Designer in every 3MF, not
printed on the part. You can also press it into the floor under the first switch, or show it on
the side.

Then: snap an MX-style switch into each hole, press a keycap on each, slide the charm on, add a
split ring or ball chain. **Print the fit test first** (Export → Fit test 3MF): one key, one cap
and a dovetail coupon, and tune the "Fit" settings to your printer.

The sizes come from measuring the reference clickers: see
[docs/REFERENCE_MEASUREMENTS.md](docs/REFERENCE_MEASUREMENTS.md).

## Run

```bash
npm install
npm run dev        # http://localhost:5190
npm test           # vitest: parameters, every charm, fit/clearance checks, 3MF structure
npm run validate   # builds 16 variants, checks every mesh, writes out/*.3mf
npm run build      # production build (the hub passes --base=/m/clicker/)
```

## How it is built

Same Generation 2 layout as the other modelers: geometry runs in a Web Worker on
**manifold-3d**, every exported mesh is checked (closed, consistently wound, positive volume), and
export is blocked on any error. The settings are embedded in each 3MF so it reopens in the app.

| File | Role |
|---|---|
| `src/core/params.ts` | every parameter, its default and limits; `derived()` positions |
| `src/core/validate.ts` | blocks clickers that would not work (switch too deep, thin walls…) |
| `src/geometry/base.ts` | the switch holder, keyring tab, male dovetail, side branding |
| `src/geometry/keycap.ts` | keycap with MX stem and a raised letter or a picture (clicker bar) |
| `src/geometry/charm.ts` | charm body, border, female slot, auto-placed ring loop |
| `src/geometry/charmLibrary.ts` | built-in charm artwork and SVG charms |
| `src/geometry/build.ts` | all pieces of one clicker, assembled preview, fit test |
| `src/pipeline/generate.ts` | mesh checks, plate layout, 3MF / STL |
| `src/ui/App.tsx` | sidebar, preview, exports |
| `src/shared/` | copy of the hub's `packages/geometry` (fix bugs there first) |
