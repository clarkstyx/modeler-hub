# Modeler Hub — notes for Claude Code

The storefront for Clark's family of parametric 3D-print modelers (Valencia AI). Goal: maximum
exposure (free versions on MakerWorld that link here) and recurring income (Patreon tiers that unlock
the full web modelers). Clark is a beginner programmer who vibe-codes: explain in plain words, keep
changes small, and verify in the browser.

## What lives where

- `modelers.json` is the single source of truth: every modeler, its repo (or `path` for one that lives
  in this repo under `modelers/`), tier and category. The pages, the gate and the pull script all read it.
- `modelers/<id>/` holds modelers that have not moved to their own repo yet (`gridfinity-labels`, `cookie-cutter`, `mistletoe-ornament`, `card-stand`). Same rules
  as a separate repo: a Vite app with its own package.json and tests; `npm run pull <id>` builds it.
- `packages/geometry/` is the shared engine code (manifold kernel, shapes, mesh checks, 3MF/STL, text).
  `npm run sync-shared` copies it into each local modeler's `src/shared/`; edit the package, never a copy.
- `docs/` holds the product strategy: `BLITCH_GAP_ANALYSIS.md` (what competitors offer vs what we
  have, with code evidence), `GENERATOR_ROADMAP.md` (ranked plan and status), `GENERATOR_ARCHITECTURE.md`
  (how a Generation 2 engine is laid out) and `PRINT_VALIDATION.md` (checks, verified fits, test log).
- `scripts/pull.mjs` clones each modeler repo, runs `vite build --base=/m/<id>/` into `public/m/<id>/`,
  and refreshes `vendor/docs/<id>/` (README, CLAUDE.md, MakerWorld .scad) and `.claude/skills/<id>--*`.
  `public/m/` and `vendor/repos/` are gitignored build products; `vendor/docs/` and the copied skills are
  committed so sessions here know every modeler's conventions without cloning them.
- `functions/` are Cloudflare Pages Functions (ES modules, Web Crypto only, no Node APIs).
  `_middleware.js` is the gate, `auth/*` is Patreon OAuth, `api/me.js` is the session lookup,
  `api/checkout.js` + `auth/stripe.js` + `auth/email.js` + `api/portal.js` sell memberships on the site
  through Stripe (`_lib/stripe.js`; nothing stored, Stripe is asked once a day; setup in MANUAL.md 1.7),
  `api/orders/*` is the craft-show order book (Cloudflare D1).
- `show.json` + `docs/CRAFT_SHOW.md`: craft-show mode (QR → `/show/` tiles → modelers open without
  Patreon and get an "Order this design" button → `/orders/` for Clark). `_lib/show.js` and
  `_lib/orders.js` take the config as a parameter so `npm test` can run them in Node.
- The hub pages are plain HTML + one module (`src/site.js`). No framework; keep it that way.
- `workshop/` is the Workshop, the game-style way into the modelers: benches (one per category), a
  shelf of saved designs with pictures, and a job board that gives stickers and ranks. The rules are in
  `src/workshop-game.js` (tested by `npm test`), the page in `src/workshop.js`. A modeler opens in a
  same-site frame, so no modeler had to change. Progress is saved on the visitor's device only.
- `.claude/skills/charm-draw/` is how new charm pictures get drawn with the Canva connector in the house
  style, and `scripts/trace-charm.py` turns a picture into the SVG the Icon Bead Modeler imports. The
  source of truth for the skill is the `clarkstyx/canva-draw-prompt` repo; this is a copy.

## Conventions

- Tiers are `free` < `maker` < `seller` (levels 0/1/2). Gate by level, never by tier name. A tier's
  `price` and `perks` in `modelers.json` draw the plan cards; the charged amount is the Stripe price
  (`STRIPE_PRICE_<TIER>`), so keep them the same.
- `"status": "hidden"` means not public: the gate answers "No such modeler" and the card shows only to
  the owner (`OWNER_EMAILS`, or local dev). New and unprinted modelers start hidden (MANUAL.md Part 6c).
  The rules are in `functions/_lib/access.js` and `src/catalog.js`, both tested by `npm test`.
- `"popular": N` ranks a modeler in the home page's "Most popular" row.
- `npm run health` opens every built modeler in a headless browser, writes `docs/MODELER_STATUS.md`
  and refreshes the card pictures in `src/thumbs/<id>.jpg`. Run it after `npm run pull`.
- A modeler's optional `"new": true` puts it in the home page's "Just added" strip; optional `"video"`
  (YouTube link or `/media/<id>.mp4` in `public/media/`) adds a Watch button (MANUAL.md Part 6b).
- Never commit secrets. Local secrets go in `.dev.vars`; production ones in the Cloudflare dashboard.
- Every modeler is a Vite app with `npm run build`. If a new one is not, teach `pull.mjs` about it
  rather than special-casing it in the site.
- Modeler repos keep their own conventions (manifold-3d, dark sidebar, colour-ready 3MF, flat-back print
  orientation). See `vendor/docs/<id>/CLAUDE.md` before touching a modeler's behaviour, and make modeler
  changes in the modeler's own repo, not here.
- Test the gate logic with `npm test` (signs/verifies cookies). Test the pages with `npm run dev`.

## Commands

```bash
npm install
npm run pull [id…]        # clone + build modelers into public/m/
npm run dev               # hub + built modelers, all unlocked, no login
npm run build && npm run pages:dev   # full site with the gate at :8788 (needs .dev.vars)
npm test
```

## Roadmap (in order)

1. Patreon page + Cloudflare project live, name tag behind the gate.
2. OpenSCAD mirrors on MakerWorld for the name keychain and name tag, each linking here.
3. Box with slide lid + sorting tray modeler (highest demand on MakerWorld).
4. Gridfinity bin label generator with batch export (Seller-tier magnet). Built in `modelers/gridfinity-labels`; slot fit still needs a print.
5. Sign / nameplate generator.
