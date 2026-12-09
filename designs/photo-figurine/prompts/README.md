# ChatGPT prompts: turn a photo into a print-ready figure picture

The customer attaches a clear photo of the person (full body if possible, face visible), pastes one
of these prompts into ChatGPT, and uploads the picture ChatGPT makes. Our skill builds the coloured
3MF from that picture, so the picture has to follow a few rules. Every prompt asks for them.

| Style | File | What it looks like | How we build it |
|---|---|---|---|
| Original | `original.md` | Friendly collectible figure close to the real person | AI image-to-3D + our colour split (see plan) |
| Mini-doll | `mini-doll.md` | Slim toy mini-doll, C-hands, studded base | Our parametric generator (done: Claire) |
| Chibi | `chibi.md` | Big round head, tiny body | Our parametric generator (next template) |
| 3D Cartoon | `3d-cartoon.md` | Animated-movie look | AI image-to-3D + our colour split (see plan) |

Customer-facing names avoid brand names (no "LEGO", no "Pixar"): we sell our own style, and
trademarks in a listing title or prompt get Etsy listings taken down.

## Rules every picture must follow (why)

- **Front and back side by side, full body, plain white background.** The skill reads both sides.
- **Standing straight, arms slightly away from the body, feet together.** Arms touching the body
  merge into one blob; feet together sit on one base.
- **Flat, solid colours, matte, soft even light, no strong shadows.** Shadows read as extra colours.
- **At most 6 clothing/hair colours, no tiny accessories, no text or logos on clothes.** A 4-filament
  printer can show 4 colours per figure; we merge the rest. Details under 1 mm cannot print.
- **Simple patterns only** (stripes, big diamonds, big hearts, big dots). Fine plaid will not print.

## The shared ending (already inside every prompt)

> Show the SAME character twice, side by side on one plain white background: front view on the left,
> back view on the right, both full body, same size, standing straight, feet together, arms held a
> little away from the body. Flat solid colours, matte finish, soft even lighting, no strong shadows,
> no text, no logos, no background objects. Use at most 6 colours for hair and clothes. Keep shapes
> chunky and simple, with no thin loose strands or tiny accessories, so it can be 3D printed.
