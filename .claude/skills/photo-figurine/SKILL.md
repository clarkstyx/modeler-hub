---
name: photo-figurine
description: Turn a Let's Make photo-figurine order (one front+back picture, or a VM order number from /figurine/) into the customer's files - a 4-colour 3MF and a single-colour snap kit, checked and ready to send. Use whenever Clark says "make this order", "do VM012", "build the figurine", sends a front/back character picture to turn into a figure, or asks for a Mini-doll, Chibi, Original or 3D Cartoon figure - even if he doesn't say "skill" or "order".
---

# Photo figurine: picture in, print files out

One skill for every style. Two paths:

| Style | Path | Status |
|---|---|---|
| Mini-doll | **Shape engine**: `designs/photo-figurine/build_figurine.py` + a figure spec | ready |
| Chibi | Shape engine, `"style": "chibi"` (big round head, arms behind the back, two-tone base) | ready (4-colour file; no snap kit yet) |
| 3D Cartoon | Shape engine, `"style": "3d-cartoon"` (toy version: slim body, bigger head, big eyes, hands behind the back) | first version (4-colour file; no snap kit). For a closer movie look, use the image-to-3D path |
| Original | **AI image-to-3D** (Meshy) + our colour split, name base, checks | not built yet: see `references/image-to-3d.md` |

Clark is a beginner programmer: explain in plain words, show pictures, keep replies short.

## Workflow (shape engine)

Track these as tasks; the last one is always the check.

### 1. Get the order
```bash
S=.claude/skills/photo-figurine/scripts
python3 $S/get_order.py VM012 --site https://letsmake.ca          # needs LETSMAKE_ORDERS_KEY
python3 $S/get_order.py --settings VM012-settings.json --front front.jpg --out work/VM012
python3 $S/get_order.py --picture both.jpg --name Claire --out work/test   # one front+back picture
```
You get `front.jpg`, `back.jpg`, `order.json` (style, mode, name, notes). **Look at both pictures.**
If the split looks wrong or the picture breaks the rules (not white background, figure cut off,
arms glued to the body, tiny accessories), stop and tell Clark what to ask the customer for.

### 2. Read the figure → write the spec
Copy `designs/photo-figurine/specs/claire.json` to `work/<order>/spec.json` and fill it in.
Field guide: `references/spec.md`.
- **Colours: measure, don't guess.** `python3 $S/pick_colors.py front.jpg --palette 8 --swatch palette.png`
  then view `palette.png`. Use `--at name=x%,y%` only to confirm a region; check the spot is on the
  figure (a miss returns the white background `#FFFFFF`/`#FFFFFE`). Pictures are shaded: take the
  mid-tone of a region, not its shadow or highlight.
- If Clark has said which filaments he owns, snap each colour to the nearest one.
- **At most 4 colours.** Decide the merges yourself (the generator's automatic merge is only a
  fallback): keep skin and hair true; let base, name, shoes and small accents reuse another colour.
  A pattern must not share the colour it sits on, or it disappears (the build report warns).
- Style: `mini-doll`, `chibi` or `3d-cartoon` (from the order). Chibi has no snap kit yet: if the order says kit, tell Clark.
- Hair: `length` short | shoulder | long, `part` left | right (as seen from the front), `headband`.
  Top: `vest` true/false, `pattern` argyle | stripes | none.
- Things the engine cannot do yet (skirts, hats, glasses, ponytails, pets): build the closest
  version and list what is missing in your reply. Never promise them to the customer.

### 3. Build
```bash
cd designs/photo-figurine
blender -b --python build_figurine.py -- ../../work/VM012/out --spec ../../work/VM012/spec.json
```
(In a cloud session without Blender: `pip install --break-system-packages bpy`, then
`python3.13 build_figurine.py -- ...`; python must match the bpy wheel.) About 3 minutes with renders,
20 s with `--no-render`. Read `validation_report.txt`: both `RESULT` lines must say PASS.

### 4. Compare and adjust
```bash
python3 $S/compare.py --front work/VM012/front.jpg --back work/VM012/back.jpg \
    --renders work/VM012/out/previews --out work/VM012/compare.png
```
View `compare.png`. Check, in this order: colours of each region, hair length/part/headband,
top/vest/pattern, name spelling on the base. Change the spec and rebuild until it matches; two or
three rounds is normal. Don't touch the generator's numbers for one order; if every order needs the
same fix, propose it to Clark as a generator change.

### 5. Check the files
- 4-colour file: open in OrcaSlicer if you have it (the `printable-launch-kit` skill's
  `setup_slicers.sh` installs it headless) and slice: it must load 4 filaments in the right colours
  and slice without errors. Without a slicer, say the file was not slice-tested.
- Kit (`mode: kit`): every `kit/*.3mf` plate reported "fits"; send the fit-test file too.

### 6. Deliver
Send Clark: `compare.png`, the front and three-quarter renders, the file(s) for the order's mode
(`<name>_<style>_4color.3mf`, or the `kit/` plates + fit test), and a ready-to-paste message for the
customer: the preview pictures, what they get, the colour list per filament slot, and anything that
differs from their picture. Prices are Clark's call: leave a `[price]` gap.
Don't email or message the customer yourself unless Clark asks.

## Rules
- Customer-facing text never says LEGO, Pixar or Disney (trademarks): use Mini-doll, 3D Cartoon.
- Files are named after the person (`claire_minidoll_4color.3mf`); keep it that way.
- The customer's pictures are personal: keep them in `work/` (gitignored), never commit them.
- Report honestly: what was checked (watertight, Orca slice) and what was not (no physical print).
