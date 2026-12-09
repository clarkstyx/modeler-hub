#!/usr/bin/env python3
"""Get a photo-figurine order ready to build: front.jpg, back.jpg and order.json in one folder.

Three ways in (pick one):

  # 1. straight from the order book (needs the ORDERS_KEY secret of the site)
  LETSMAKE_ORDERS_KEY=... python3 get_order.py VM012 --site https://letsmake.ca

  # 2. from files saved on the /orders/ page (the "Saved settings (JSON)" button + the front picture)
  python3 get_order.py --settings VM012-settings.json --front front.jpg --out work/VM012

  # 3. from one picture with the front on the left and the back on the right (split like the page)
  python3 get_order.py --picture both.jpg --name CLAIRE --style mini-doll --out work/test

Needs: Python 3 with Pillow and numpy.
"""
import argparse
import base64
import io
import json
import os
import sys
import urllib.request

import numpy as np
from PIL import Image


def data_url_to_image(url):
    head, b64 = url.split(",", 1)
    if not head.startswith("data:image/"):
        raise ValueError("not an image data URL")
    return Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGB")


def split_picture(im):
    """Same idea as the order page: find the widest white gap near the middle, trim each half."""
    small = im.copy()
    small.thumbnail((1400, 1400))
    k = small.width / im.width
    a = np.asarray(small).astype(int)
    hi, lo = a.max(axis=2), a.min(axis=2)
    ink = (hi < 232) | (hi - lo > 28)
    col = ink.sum(axis=0)
    W, H = small.width, small.height
    empty = max(2, H * 0.004)
    best, start = None, None
    x0, x1 = int(W * 0.25), int(W * 0.75)
    for x in range(x0, x1 + 1):
        is_empty = x < x1 and col[x] <= empty
        if is_empty and start is None:
            start = x
        if not is_empty and start is not None:
            if best is None or x - start > best[1]:
                best = (start, x - start)
            start = None
    clean = best is not None and best[1] >= W * 0.01
    cut = best[0] + best[1] // 2 if clean else W // 2

    def crop(xa, xb):
        sub = ink[:, xa:xb]
        ys, xs = np.nonzero(sub)
        if len(xs) == 0:
            box = (xa, 0, xb, H)
        else:
            pad = int(max(xs.max() - xs.min(), ys.max() - ys.min()) * 0.04)
            box = (max(xa, xa + xs.min() - pad), max(0, ys.min() - pad),
                   min(xb, xa + xs.max() + pad + 1), min(H, ys.max() + pad + 1))
        return im.crop(tuple(int(round(v / k)) for v in box))

    return crop(0, cut), crop(cut, W), clean


def save(out, front, back, info):
    os.makedirs(out, exist_ok=True)
    front.save(os.path.join(out, "front.jpg"), quality=92)
    back.save(os.path.join(out, "back.jpg"), quality=92)
    with open(os.path.join(out, "order.json"), "w", encoding="utf-8") as f:
        json.dump(info, f, indent=2, ensure_ascii=False)
    print(f"Saved {out}/front.jpg, back.jpg, order.json")
    print(json.dumps(info, indent=2, ensure_ascii=False))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("number", nargs="?", help="order number, e.g. VM012")
    ap.add_argument("--site", default="https://letsmake.ca")
    ap.add_argument("--settings", help="the order's settings JSON saved from /orders/")
    ap.add_argument("--front", help="the order's front picture saved from /orders/")
    ap.add_argument("--picture", help="one picture: front on the left, back on the right")
    ap.add_argument("--name", default="")
    ap.add_argument("--style", default="mini-doll")
    ap.add_argument("--mode", default="ams")
    ap.add_argument("--out")
    a = ap.parse_args()

    if a.picture:
        front, back, clean = split_picture(Image.open(a.picture).convert("RGB"))
        if not clean:
            print("WARNING: no clear white gap between the two views; check the split pictures.")
        info = {"style": a.style, "name": a.name, "mode": a.mode, "source": os.path.basename(a.picture)}
        return save(a.out or "work/picture", front, back, info)

    if a.settings:
        with open(a.settings, encoding="utf-8") as f:
            st = json.load(f)
        if not a.front:
            sys.exit("Also pass --front (the front picture saved from the order).")
        front = Image.open(a.front).convert("RGB")
        back = data_url_to_image(st["back"])
        info = {k: st.get(k) for k in ("style", "engine", "mode", "name")}
        return save(a.out or f"work/{a.number or 'order'}", front, back, info)

    if not a.number:
        sys.exit("Give an order number (VM012), or --settings, or --picture.")
    key = os.environ.get("LETSMAKE_ORDERS_KEY")
    if not key:
        sys.exit("Set LETSMAKE_ORDERS_KEY (the site's ORDERS_KEY secret) or use --settings / --picture.")
    oid = int("".join(ch for ch in a.number if ch.isdigit()))
    req = urllib.request.Request(f"{a.site.rstrip('/')}/api/orders/{oid}", headers={"Authorization": f"Bearer {key}"})
    with urllib.request.urlopen(req, timeout=30) as r:
        order = json.load(r)["order"]
    st = json.loads(order["settings"])
    if st.get("kind") != "photo-figurine":
        sys.exit(f"{a.number} is not a photo figurine order ({order.get('item')}).")
    info = {k: st.get(k) for k in ("style", "engine", "mode", "name")}
    info.update({k: order.get(k) for k in ("customer", "contact", "notes", "fulfil")})
    info["number"] = a.number
    save(a.out or f"work/{a.number}", data_url_to_image(order["screenshot"]), data_url_to_image(st["back"]), info)


if __name__ == "__main__":
    main()
