#!/usr/bin/env python3
"""Read real colours from a figure picture instead of guessing them.

  # main colours of the figure (white background ignored), plus a swatch picture
  python3 pick_colors.py front.jpg --palette 8 --swatch palette.png

  # colour at named spots, in percent of the picture's width,height (median of a small patch)
  python3 pick_colors.py front.jpg --at hair=50,8 skin=50,22 shirt=30,42 pants=50,70

Prints hex colours you can paste into the figure spec. Needs Pillow and numpy.
"""
import argparse
import json

import numpy as np
from PIL import Image, ImageDraw


def to_hex(rgb):
    return "#%02X%02X%02X" % tuple(int(round(c)) for c in rgb)


def foreground(a):
    hi, lo = a.max(axis=2), a.min(axis=2)
    return (hi < 235) | (hi - lo > 25)


def palette(img, n):
    a = np.asarray(img.convert("RGB")).astype(float)
    px = a[foreground(a.astype(int))]
    if len(px) > 60000:
        px = px[np.random.default_rng(1).choice(len(px), 60000, replace=False)]
    # simple k-means, seeded from spread-out pixels (deterministic)
    order = np.argsort(px.sum(axis=1))
    centres = px[order[np.linspace(0, len(px) - 1, n).astype(int)]].copy()
    for _ in range(25):
        lab = np.argmin(((px[:, None, :] - centres[None]) ** 2).sum(axis=2), axis=1)
        for k in range(n):
            if np.any(lab == k):
                centres[k] = np.median(px[lab == k], axis=0)
    share = np.bincount(lab, minlength=n) / len(px)
    out = sorted(zip(share, centres.tolist()), key=lambda t: -t[0])
    return [(to_hex(c), round(float(s) * 100, 1)) for s, c in out if s > 0.005]


def at(img, x_pct, y_pct, patch=0.02):
    a = np.asarray(img.convert("RGB")).astype(float)
    h, w = a.shape[:2]
    r = max(2, int(min(w, h) * patch))
    x, y = int(w * x_pct / 100), int(h * y_pct / 100)
    box = a[max(0, y - r):y + r, max(0, x - r):x + r].reshape(-1, 3)
    return to_hex(np.median(box, axis=0))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("picture")
    ap.add_argument("--palette", type=int, default=0)
    ap.add_argument("--swatch")
    ap.add_argument("--at", nargs="*", default=[], help="name=x%%,y%%")
    a = ap.parse_args()
    img = Image.open(a.picture)
    result = {}
    if a.palette:
        result["palette"] = palette(img, a.palette)
        if a.swatch:
            sw = Image.new("RGB", (120 * len(result["palette"]), 150), "white")
            d = ImageDraw.Draw(sw)
            for i, (hx, pct) in enumerate(result["palette"]):
                d.rectangle([i * 120 + 5, 5, i * 120 + 115, 110], fill=hx)
                d.text((i * 120 + 8, 118), f"{hx} {pct}%", fill="black")
            sw.save(a.swatch)
    if a.at:
        result["at"] = {}
        for item in a.at:
            name, xy = item.split("=")
            x, y = (float(v) for v in xy.split(","))
            result["at"][name] = at(img, x, y)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
