# Let's Make Studio: Photo Figurine (Mini-doll and Chibi styles)

A customer picks a style on **`/figurine/`**, makes ONE picture (front left, back right) with our
ChatGPT prompt (text in `/figurine.json`, rules in `prompts/README.md`), uploads it (the page splits
it into FRONT and BACK), and gets back a
3D-printable figurine on a named base. Orders land in the order book (`/orders/`) with both pictures;
for now each one is built by hand with this generator (semi-automatic), then emailed. Version 1 is the
**Mini-doll** style, made from scratch in code (Blender Python). First figure: Claire.

![front](previews/claire_front.jpg) ![kit](previews/claire_kit_exploded.jpg)

## Two ways to print

| File | For | What it is |
|---|---|---|
| `claire_minidoll_4color.3mf` | 4-colour printer (AMS) | One object, 4 parts already on filaments 1–4 in the right colours. Tree supports on (hands, arms). |
| `kit/claire_kit_1_DarkBrown.3mf` … `_4_DenimBlue.3mf` | any single-colour printer | **Snap kit**: one plate per colour. Swap filament, print the next plate. Supports off (only the hair has its own supports switched on). |
| `kit/claire_kit_0_fit_test.3mf` | print this first | Pegs, sockets and one diamond pocket, to check the fit on your printer. |

### Kit parts

| Colour | Parts |
|---|---|
| Brown | base with studs and 2 pegs, torso/vest (sockets + inlay pockets), hair shell |
| Beige | head + neck (face lines are 0.6 mm grooves: fill with a paint marker), 2 feet, 2 C-hands, name letters |
| White | 2 arms, argyle diamonds, V-neck undershirt piece |
| Blue | jeans (sockets + peg), headband (clips into its groove) |

Assembly: feet onto the base pegs → jeans onto the feet → torso onto the jeans → head into the hair,
then onto the neck peg → arms push into the shoulder holes → hands into the sleeves → headband clips
into the groove → press the letters, diamonds and V-neck into their pockets (a dot of glue if loose).

Pegs are D-shaped (cannot spin) or teardrop-shaped (print sideways without support). Gaps:
pegs 0.15 mm, inlays 0.10 mm (`CL_PEG`, `CL_INLAY` at the top of the kit section). If the fit test is
too tight or loose, change them and build again.

## Build

Needs Blender 4.5 or newer (tested with 5.3.1).

```bash
cd designs/photo-figurine
blender -b --python build_figurine.py                 # everything, about 3 minutes
blender -b --python build_figurine.py -- --no-render  # skip preview pictures, about 20 s
blender -b --python build_figurine.py -- --no-kit     # 4-colour file only
```

Output goes to `outputs/` (not committed): the 3MF files, `kit/`, one STL per colour, the `.blend`,
preview pictures and `validation_report.txt`. Every size and colour is a number in the PARAMETERS
section at the top of the script.

## What was checked (Dec 2026)

- All 4 colour bodies and all kit parts watertight (0 non-manifold edges, 0 flipped faces,
  0 zero-area faces). The 4 colours share faces with zero overlap; together they make one solid
  fused to the base. Kit parts have zero overlap when assembled.
- Opened and sliced in real **OrcaSlicer 2.4.2**: the 4-colour file loads with 4 filaments in the
  right colours and slices to 108.04 mm (about 36 g, 521 colour changes). The brown and beige kit
  plates slice with no warnings (brown 19 g / 2.5 h, beige 4 g / 35 min).
- Without `Metadata/project_settings.config`, Orca loads a 3MF as "geometry only" and puts every
  part on filament 1. The script writes that file; keep it.

**Not checked yet:** nothing has been printed, so the peg and inlay fits are untested. Switching
to a real printer profile in Orca was not tested (no printer profiles in the test install). Bambu
Studio was not tested.

## Names

Customer-facing names never say "LEGO" or "Pixar" (trademarks): the styles are **Original,
Mini-doll, Chibi, 3D Cartoon**.

## Figure spec

Who the figure is comes from a small JSON file: name, a colour per region, hair length / part /
headband, vest and pattern. `specs/claire.json` is Claire; `specs/example-mia.json` shows long hair,
no headband, no vest, stripes. Field guide: `.claude/skills/photo-figurine/references/spec.md`.
More than 4 colours are merged automatically (skin and hair protected) and the report says how.

```bash
blender -b --python build_figurine.py -- --spec specs/example-mia.json
```

## Next steps

1. ~~Figure spec~~ done.
2. ~~Skill~~ done: `.claude/skills/photo-figurine/` (order → pictures → spec → build → compare →
   files). Semi-automatic: Clark runs it per order.
3. ~~Order page~~ done: `/figurine/` (hidden: only the owner can send orders until
   `figurine.json` says `"status": "live"`). Needs the D1 order database switched on (MANUAL.md).
4. ~~Chibi template~~ done (`specs/claire-chibi.json`); no snap kit for Chibi yet. Original and 3D Cartoon: AI image-to-3D (e.g. Meshy) from the two
   pictures, then our colour split, name base and print checks (decided Dec 2026).
