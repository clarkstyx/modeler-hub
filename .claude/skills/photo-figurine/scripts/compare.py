#!/usr/bin/env python3
"""Put the customer's pictures next to our renders so differences are easy to spot.

  python3 compare.py --front work/VM012/front.jpg --back work/VM012/back.jpg \
      --renders outputs/previews --out work/VM012/compare.png

Uses <name>_front.png, <name>_back.png and <name>_three_quarter.png from the renders folder.
Needs Pillow.
"""
import argparse
import glob
import os

from PIL import Image, ImageDraw

H = 700


def fit(im):
    im = im.convert("RGB")
    bg = Image.new("RGB", im.size, "white")
    bg.paste(im)
    w = int(bg.width * H / bg.height)
    return bg.resize((w, H))


def find(folder, suffix):
    hits = sorted(glob.glob(os.path.join(folder, f"*_{suffix}.png")))
    hits = [h for h in hits if "kit" not in os.path.basename(h)]
    return Image.open(hits[0]) if hits else None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--front", required=True)
    ap.add_argument("--back", required=True)
    ap.add_argument("--renders", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    cols = [("picture: front", Image.open(a.front)), ("ours: front", find(a.renders, "front")),
            ("picture: back", Image.open(a.back)), ("ours: back", find(a.renders, "back")),
            ("ours: 3/4", find(a.renders, "three_quarter"))]
    tiles = [(label, fit(im)) for label, im in cols if im is not None]
    sheet = Image.new("RGB", (sum(t.width for _, t in tiles) + 10 * (len(tiles) + 1), H + 50), "white")
    d = ImageDraw.Draw(sheet)
    x = 10
    for label, t in tiles:
        sheet.paste(t, (x, 40))
        d.text((x, 12), label, fill="black")
        x += t.width + 10
    sheet.save(a.out)
    print(f"Saved {a.out}")


if __name__ == "__main__":
    main()
