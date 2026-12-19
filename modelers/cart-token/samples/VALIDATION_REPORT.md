# Cart token: export validation

Made by `npm run validate` on 2026-12-19. Every row is read back from the written 3MF and STL files, not from the app's memory.

## Geometry

| Case | Parts | Colours | Size read back (mm) | All meshes watertight | Body pieces | Largest overlap (mm³) | Artwork reach (mm, limit 12.25) | Size, fill and containment |
|---|---|---|---|---|---|---|---|---|
| 01-blank | BODY | 1 | 26.50 × 52.00 × 1.95 | yes | 1 | 0.0e+0 | – | pass |
| 02-classic | BODY, FRONT_ICON | 2 | 26.50 × 52.00 × 1.95 | yes | 1 | 3.3e-16 | 12.250 | pass |
| 03-minimal | BODY, FRONT_ICON | 2 | 26.50 × 52.00 × 1.95 | yes | 1 | 3.3e-16 | 12.250 | pass |
| 04-business-promo | BODY, FRONT_QR_BG, FRONT_QR, BACK_ART | 2 | 26.50 × 52.00 × 1.95 | yes | 1 | 1.8e-7 | 12.250 | pass |
| 05-personalized | BODY, FRONT_TEXT, BACK_ICON | 2 | 26.50 × 52.00 × 1.95 | yes | 1 | 0.0e+0 | 12.250 | pass |
| 06-custom-brand | BODY, FRONT_ART | 2 | 26.50 × 52.00 × 1.95 | yes | 1 | 0.0e+0 | 12.240 | pass |
| 07-logo-oversized-rectangle | BODY, FRONT_ART | 2 | 26.50 × 52.00 × 1.95 | yes | 1 | 0.0e+0 | 12.226 | pass |
| 08-logo-oversized-circle | BODY, FRONT_ART | 2 | 26.50 × 52.00 × 1.95 | yes | 1 | 0.0e+0 | 12.240 | pass |
| 09-logo-rotated-moved | BODY, FRONT_ART | 2 | 26.50 × 52.00 × 1.95 | yes | 1 | 4.9e-15 | 12.211 | pass |
| 10-qr-short | BODY, FRONT_QR_BG, FRONT_QR | 2 | 26.50 × 52.00 × 1.95 | yes | 1 | 9.4e-8 | 12.250 | pass |
| 11-qr-long-facebook-forced | BODY, FRONT_QR_BG, FRONT_QR | 2 | 26.50 × 52.00 × 1.95 | yes | 1 | 1.4e-7 | 12.250 | pass |
| 12-qr-too-small-blocked | refused, as intended | – | – | – | – | – | – | Front QR: 0.42 mm squares (version 4, 33 × 33) are too small to print with a 0.4 mm nozzle, so export is off. Shorten the link (a short-link service, no tracking tail, no "www."), pick error correction L, or use a bigger coin area. |
| 13-front-and-back | BODY, FRONT_ICON, BACK_QR_BG, BACK_QR | 3 | 26.50 × 52.00 × 1.95 | yes | 1 | 9.4e-8 | 12.250 | pass |
| 14-four-colours | BODY, FRONT_QR_BG, FRONT_QR, BACK_ART_1_E53935, BACK_ART_2_FFD400 | 4 | 26.50 × 52.00 × 1.95 | yes | 1 | 9.4e-8 | 12.250 | pass |
| 15-thinnest | BODY, FRONT_ICON, BACK_TEXT | 2 | 26.50 × 52.00 × 1.40 | yes | 1 | 1.7e-17 | 12.250 | pass |
| 16-largest-hole | BODY | 1 | 26.50 × 52.00 × 1.95 | yes | 1 | 0.0e+0 | – | pass |
| 17-loonie-2.00-test | BODY, FRONT_ICON | 2 | 26.50 × 52.00 × 2.00 | yes | 1 | 1.3e-16 | 12.250 | pass |
| 18-hole-too-big-blocked | refused, as intended | – | – | – | – | – | – | The wall around the keyring hole is 2.00 mm; it needs 2.40 mm. Make the hole 8.20 mm or smaller, or the keyring circle larger. |
| 19-too-short-blocked | refused, as intended | – | – | – | – | – | – | The keyring hole would sit too close to the coin. Make the token at least 36.75 mm long. |

"Watertight" means every edge is shared by exactly two triangles, wound the same way, with no zero-area triangles and a positive volume. "Fill" means the colour parts add up to exactly the plain solid, so there are no gaps and no doubled plastic.

## QR codes

| Case | Text in the code | Version / level / size | Square size | Status | Digital code decodes | Exported geometry decodes |
|---|---|---|---|---|---|---|
| 04-business-promo (front) | `https://example.com` | 2 / M / 25×25 | 0.525 mm | yellow | exact match | exact match |
| 10-qr-short (front) | `https://a.co/x` | 1 / M / 21×21 | 0.597 mm | green | exact match | exact match |
| 11-qr-long-facebook-forced (front) | `https://www.facebook.com/LetsMakeStudioCanada/posts/1234567890` | 4 / M / 33×33 | 0.423 mm | red | exact match | exact match |
| 13-front-and-back (back) | `https://a.co/x` | 1 / M / 21×21 | 0.597 mm | green | exact match | exact match |
| 14-four-colours (front) | `https://a.co/x` | 1 / M / 21×21 | 0.597 mm | green | exact match | exact match |

"Exported geometry decodes" = the 3MF is unzipped, its triangles in the face plane are drawn straight on (orthographic, the back as seen with the token flipped over) and the picture is read with jsQR, a different library from the one that made the code. Pictures: `out/*-from-3mf.png`.

- Physical print test: **pending**. No token has been printed.
- Scan of a printed code with a phone: **pending**.
- Fit in a real shopping cart lock: **pending**.

## Calibration blanks

| File | Coin diameter | Thickness | Length | Watertight | Volume (mm³) |
|---|---|---|---|---|---|
| sample-a_26.30x1.90.stl | 26.30 | 1.90 | 52.00 | yes | 1481.5 |
| sample-b_26.50x1.95.stl | 26.50 | 1.95 | 52.00 | yes | 1532.8 |
| sample-c_26.50x2.00.stl | 26.50 | 2.00 | 52.00 | yes | 1572.3 |
