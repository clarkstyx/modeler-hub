# ChatGPT prompts: turn a photo into a print-ready figure picture

**The prompt text lives in `/figurine.json`** (the order page at `/figurine/` builds the copy-paste
prompts from it). Edit it there; this page explains the rules behind it.

The customer attaches a clear photo of the person (full body if possible, face visible), pastes the
style's front prompt into ChatGPT, then the back prompt in the same chat, and uploads both pictures. Our skill builds the coloured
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

- **Two pictures: front, then back, same character, full body, plain white background.** The engine reads both.
- **Standing straight, arms slightly away from the body, feet together.** Arms touching the body
  merge into one blob; feet together sit on one base.
- **Flat, solid colours, matte, soft even light, no strong shadows.** Shadows read as extra colours.
- **At most 6 clothing/hair colours, no tiny accessories, no text or logos on clothes.** A 4-filament
  printer can show 4 colours per figure; we merge the rest. Details under 1 mm cannot print.
- **Simple patterns only** (stripes, big diamonds, big hearts, big dots). Fine plaid will not print.

## The two shared endings (already inside every prompt)

> **Front:** Show ONLY the FRONT view: one full-body character, centred, facing the camera, on a plain white background, standing straight, feet together, arms held a little away from the body. Flat solid colours, matte finish, soft even lighting, no strong shadows, no text, no logos, no background objects. Use at most 6 colours for hair and clothes. Keep shapes chunky and simple, with no thin loose strands or tiny accessories, so it can be 3D printed.

> **Back (second message, same chat):** Now show the BACK view of exactly the same character: same size, same pose, same colours, same hairstyle and outfit, full body, centred, on a plain white background. Flat solid colours, soft even lighting, no shadows, no text.
