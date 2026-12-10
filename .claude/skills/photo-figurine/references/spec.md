# Figure spec (JSON) for build_figurine.py

Anything you leave out comes from Claire (`designs/photo-figurine/specs/claire.json`).

```json
{
  "style": "mini-doll",
  "name": "Claire",
  "colors": {
    "hair": "#442F25", "eyes": "#442F25", "skin": "#E2C2A7", "highlight": "#F2F2EE",
    "shirt": "#F2F2EE", "sleeves": "#F2F2EE", "vest": "#7A5845", "pattern": "#F2F2EE",
    "pants": "#6A8298", "shoes": "#E2C2A7", "headband": "#6A8298",
    "base": "#442F25", "text": "#E2C2A7"
  },
  "hair": {"length": "shoulder", "part": "left", "headband": true},
  "top": {"vest": true, "pattern": "argyle"},
  "maxColors": 4
}
```

| Field | Values | Notes |
|---|---|---|
| `name` | up to 16 characters | Printed in capitals on the base. Long names get smaller letters (stroke must stay ≥ 1.2 mm; the report shows it). |
| `colors.hair` | hex | Hair shell. |
| `colors.eyes` | hex | Eyes, brows, lashes, mouth. Usually the hair colour or a dark brown. |
| `colors.skin` | hex | Head, neck, hands. |
| `colors.highlight` | hex | White dots in the eyes. |
| `colors.shirt` / `sleeves` | hex | Torso under the vest, and the arms. |
| `colors.vest` | hex | Only with `top.vest: true` (also the V-neck trim and ribbed hem). |
| `colors.pattern` | hex | Argyle diamonds or stripes. |
| `colors.pants` | hex | Jeans with cuffs. |
| `colors.shoes` | hex | Feet / socks. |
| `colors.headband` | hex | Only with `hair.headband: true`. |
| `colors.base` / `text` | hex | Round base (studded for mini-doll) and the raised name. |
| `colors.basetop` | hex | Chibi and 3D Cartoon: the lighter disc on top of the base (defaults to `base`). |
| `hair.length` | `short` / `shoulder` / `long` | Chin bob / to the shoulders / down the back. |
| `hair.part` | `left` / `right` | Where the side-swept fringe starts, **as seen from the front**. |
| `hair.headband` | true / false | |
| `top.vest` | true / false | false = plain top in the shirt colour. |
| `top.pattern` | `argyle` / `stripes` / `none` | Stripes are not inlays in the snap kit. |
| `style` | `mini-doll` / `chibi` / `3d-cartoon` | Body template. |
| `height` | mm, default 108 | Total height; the figure (not the base) is scaled to fit exactly. |
| `maxColors` | 1–4 | Filaments available. |

## Picking the 4 filaments

The build report lists each slot and the regions on it, for example:

```
Slot1_DarkBrown  #442F25  base, eyes, hair, vest
Slot2_Peach      #E2C2A7  shoes, skin, text
Slot3_MatteWhite #F2F2EE  highlight, pattern, shirt, sleeves
Slot4_Grey       #6A8298  headband, pants
merged to fit: vest #7A5845 -> #442F25
```

If you give more than `maxColors` colours, the generator drops the colour that is cheapest to lose
(it protects skin, hair and eyes and gives up name, shoes and accents first). Better: choose the
merges yourself so the spec already has 4 colours, and say which ones you merged.
