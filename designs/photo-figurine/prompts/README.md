# ChatGPT prompts: turn a photo into a print-ready figure picture

**The prompt text lives in `/figurine.json`** (the order page at `/figurine/` builds ONE copy-paste
prompt per style from it: style text + the shared ending). Edit it there; this page explains the rules behind it.

The customer attaches a clear photo of the person (full body if possible, face visible), pastes the
style's prompt into ChatGPT, and uploads the ONE picture it makes (front on the left, back on the
right). The page finds the white gap, splits it into FRONT and BACK, and shows both to check (with a
Swap button). Two separate pictures can be uploaded instead. Our skill builds the coloured
3MF from that picture, so the picture has to follow a few rules. Every prompt asks for them.

| Style | What it looks like | How we build it |
|---|---|---|
| Original | Friendly collectible figure close to the real person | AI image-to-3D (e.g. Meshy) + our colour split |
| Mini-doll | Slim toy mini-doll, C-hands, studded base | Our parametric generator (done: Claire) |
| Chibi | Big round head, tiny body | Our parametric generator (template still to build) |
| 3D Cartoon | Animated-movie look | AI image-to-3D (e.g. Meshy) + our colour split |

Customer-facing names avoid brand names (no "LEGO", no "Pixar"): we sell our own style, and
trademarks in a listing title or prompt get Etsy listings taken down.

## Rules every picture must follow (why)

- **One picture: front on the left, back on the right, with a white gap between them.** The page splits it.
- **Standing straight, arms slightly away from the body, feet together.** Arms touching the body
  merge into one blob; feet together sit on one base.
- **Flat, solid colours, matte, soft even light, no strong shadows.** Shadows read as extra colours.
- **At most 6 clothing/hair colours, no tiny accessories, no text or logos on clothes.** A 4-filament
  printer can show 4 colours per figure; we merge the rest. Details under 1 mm cannot print.
- **Simple patterns only** (stripes, big diamonds, big hearts, big dots). Fine plaid will not print.

## The shared ending (added to every style's prompt)

See `promptEnding` in `/figurine.json`.
