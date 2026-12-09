#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
build_figurine.py
=========================
100% parametric, headless Blender (bpy) script that builds a slim mini-doll
style figurine of "Claire" (7-year-old girl) on a round display base, splits it
into exactly 4 watertight colour bodies, validates them and exports:

    ./outputs/<name>_minidoll_4color.3mf     (Orca/Bambu-style multi-part 3MF)
    ./outputs/<name>_minidoll.blend           (+ kit/, stl/, previews/, validation_report.txt)

Who the figure is (name, colours, hair, outfit) comes from a spec file:
    blender -b --python build_figurine.py -- --spec specs/claire.json
    ./outputs/previews/*.png                  (orthographic preview renders)
    ./outputs/stl/Slot*.stl                   (fallback: one STL per colour)
    ./outputs/validation_report.txt

Run it with either:
    blender -b --python build_figurine.py
    blender -b --python build_figurine.py -- /custom/output/dir
    python build_figurine.py             (if the `bpy` pip module is installed)

Options (put after "--"):
    --no-render     skip the preview renders (much faster)

HOW IT WORKS (short version)
----------------------------
1. Every body part is generated from numbers in the PARAMETERS section:
   - "lofts": a stack of rounded cross-sections (superellipses) along Z
     (head, torso, legs, feet, hair, base ...)
   - "sweeps": a tube following a smooth 3D path (arms, C-hands, headband)
   - "decals": 2D shapes (eyes, diamonds, text ...) pushed onto a surface.
2. Parts are listed as LAYERS from back to front. A later layer always wins:
   each layer is boolean-differenced with everything that comes after it.
   Result: colour bodies that touch face-to-face with zero gap and zero overlap.
3. Layers are merged into exactly 4 objects (one per filament slot),
   validated with bmesh and exported.

All sizes are in millimetres. Figure faces -Y, up is +Z.
Tested with Blender 5.3 (uses the MANIFOLD boolean solver, falls back to EXACT).
"""

import bpy
import bmesh
import math
import os
import sys
import time
import uuid
import struct
import zipfile
import json
from mathutils import Vector, Matrix
from mathutils.geometry import tessellate_polygon

T_START = time.time()


def log(msg):
    print(f"[figure {time.time() - T_START:6.1f}s] {msg}", flush=True)


# =============================================================================
# 0. COMMAND LINE / OUTPUT PATHS
# =============================================================================
_user_args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
DO_RENDER = "--no-render" not in _user_args
_spec_path = None
_rest = []
for _i, _a in enumerate(_user_args):
    if _a == "--spec" and _i + 1 < len(_user_args):
        _spec_path = _user_args[_i + 1]
    elif _a.startswith("--spec="):
        _spec_path = _a.split("=", 1)[1]
    elif not _a.startswith("--") and (_i == 0 or _user_args[_i - 1] != "--spec"):
        _rest.append(_a)
OUT_DIR = os.path.abspath(_rest[0]) if _rest else os.path.abspath(os.path.join(os.getcwd(), "outputs"))
PREVIEW_DIR = os.path.join(OUT_DIR, "previews")
STL_DIR = os.path.join(OUT_DIR, "stl")
FILE_REPORT = os.path.join(OUT_DIR, "validation_report.txt")

# =============================================================================
# 0b. FIGURE SPEC  (who the figure is: name, colours, hair, outfit)
# =============================================================================
# A spec is a small JSON file (see specs/claire.json). Anything it leaves out comes from
# DEFAULT_SPEC (Claire). The photo-figurine skill writes one spec per order.
DEFAULT_SPEC = {
    "style": "mini-doll",
    "name": "CLAIRE",
    "colors": {                     # one colour per region of the figure (sRGB hex)
        "hair": "#2E1A10", "skin": "#D9B894", "eyes": "#2E1A10", "highlight": "#F2F2EE",
        "shirt": "#F2F2EE", "sleeves": "#F2F2EE", "vest": "#2E1A10", "pattern": "#F2F2EE",
        "pants": "#3D5C85", "shoes": "#D9B894", "headband": "#3D5C85",
        "base": "#2E1A10", "text": "#D9B894",
    },
    "hair": {"length": "shoulder", "part": "left", "headband": True},   # length: short|shoulder|long
    "top": {"vest": True, "pattern": "argyle"},                       # pattern: argyle|stripes|none
    "maxColors": 4,                 # filaments available; similar colours get merged to fit
}


def _merge(a, b):
    out = dict(a)
    for k, v in (b or {}).items():
        out[k] = _merge(a[k], v) if isinstance(v, dict) and isinstance(a.get(k), dict) else v
    return out


SPEC = DEFAULT_SPEC
if _spec_path:
    with open(_spec_path, encoding="utf-8") as _f:
        SPEC = _merge(DEFAULT_SPEC, json.load(_f))
STYLES = ("mini-doll", "chibi", "3d-cartoon")      # body templates this engine can build
if SPEC["style"] not in STYLES:
    raise SystemExit(f"Style '{SPEC['style']}' has no template in this generator "
                     f"(available: {', '.join(STYLES)}). Original / 3D Cartoon use the image-to-3D path.")
NAME = " ".join(str(SPEC["name"]).upper().split())[:16] or "NAME"
_slug = "".join(ch for ch in NAME.lower() if ch.isalnum()) or "figure"
PREFIX = f"{_slug}_{SPEC['style'].replace('-', '')}"
FILE_3MF = os.path.join(OUT_DIR, f"{PREFIX}_4color.3mf")
FILE_BLEND = os.path.join(OUT_DIR, f"{PREFIX}.blend")


def _hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def _lab(h):
    """sRGB hex -> CIE Lab, so 'close colours' means close to the eye."""
    def lin(c):
        c /= 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (lin(c) for c in _hex_rgb(h))
    x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
    f = lambda t: t ** (1 / 3) if t > 0.008856 else 7.787 * t + 16 / 116
    return (116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z)))


_NAMED = {  # nearest name is used in slot and file names
    "Black": "#1A1A1A", "DarkBrown": "#2E1A10", "Brown": "#7A4A2A", "Tan": "#C49A6C",
    "WarmBeige": "#D9B894", "Peach": "#F1C7A8", "MatteWhite": "#F2F2EE", "Grey": "#8C8C8C",
    "Red": "#C0392B", "Pink": "#F4A6C1", "HotPink": "#E0457B", "Orange": "#E67E22",
    "Yellow": "#F2C94C", "Green": "#3F8F4F", "Mint": "#9ED9B5", "Teal": "#1F8A8A",
    "SkyBlue": "#8CC4EC", "DenimBlue": "#3D5C85", "Navy": "#1F2E57", "Purple": "#7D4FA8",
    "Lavender": "#C3B1E1", "Gold": "#C9A227",
}


def colour_name(h):
    l1 = _lab(h)
    return min(_NAMED, key=lambda n: sum((a - b) ** 2 for a, b in zip(l1, _lab(_NAMED[n]))))


# How much it hurts to recolour a region (skin and hair matter most, small accents least)
REGION_WEIGHT = {"skin": 10, "hair": 8, "eyes": 6, "shirt": 4, "vest": 4, "pants": 4, "sleeves": 3,
                 "base": 2, "pattern": 2, "headband": 1.5, "shoes": 1.5, "text": 1, "highlight": 0.5}


def plan_slots(colors, max_colors):
    """Fit the region colours into at most max_colors filaments.
    While there are too many colours, drop the colour that is cheapest to lose: each of its
    regions moves to the nearest remaining colour, and the cost is how far the colour moves
    (in Lab, i.e. to the eye) times how much that region matters (REGION_WEIGHT)."""
    groups = {}
    for region, hexcol in colors.items():
        groups.setdefault(hexcol.upper(), []).append(region)
    dist = lambda a, b: sum((x - y) ** 2 for x, y in zip(_lab(a), _lab(b))) ** 0.5
    merges = []
    while len(groups) > max_colors:
        best = None
        for c, regions in groups.items():
            others = [o for o in groups if o != c]
            target = min(others, key=lambda o: dist(c, o))
            cost = dist(c, target) * sum(REGION_WEIGHT.get(r, 1) for r in regions)
            if best is None or cost < best[0]:
                best = (cost, c, target)
        _, c, target = best
        merges.append(f"{'+'.join(groups[c])} {c} -> {target}")
        groups[target] += groups.pop(c)
    slots, region_slot, used = [], {}, set()
    for i, (hexcol, regions) in enumerate(groups.items()):
        nm = colour_name(hexcol)
        if nm in used:
            nm = f"{nm}{i + 1}"
        used.add(nm)
        slots.append((f"Slot{i + 1}_{nm}", hexcol))
        for r in regions:
            region_slot[r] = i
    return slots, region_slot, merges


# =============================================================================
# 1. PARAMETERS  (change these numbers to change the figure)
# =============================================================================
# --- Filament slots (exactly 4) ------------------------------------------------
# Region colours come from the spec; plan_slots() turns them into at most 4 filaments.
_used_regions = dict(SPEC["colors"])
_used_regions.setdefault("basetop", _used_regions.get("base", "#2E1A10"))
if SPEC["style"] == "mini-doll":        # the studded mini-doll base has no top disc
    _used_regions.pop("basetop", None)
if not SPEC["hair"].get("headband", True):
    _used_regions.pop("headband", None)
if not SPEC["top"].get("vest", True):
    _used_regions.pop("vest", None)
if SPEC["top"].get("pattern", "argyle") == "none":
    _used_regions.pop("pattern", None)
SLOTS, REGION_SLOT, COLOUR_MERGES = plan_slots(_used_regions, int(SPEC.get("maxColors", 4)))
R = REGION_SLOT.get          # R("hair") -> filament slot index

# --- Display base ---------------------------------------------------------------
BASE_H = 10.0            # base height
BASE_R_BOTTOM = 30.0     # 60 mm bottom diameter
BASE_R_TOP = 27.0        # 54 mm top diameter
BASE_CHAMFER = 0.5       # small edge chamfer (top and bottom)
STUD_COUNT = 6
STUD_RING_R = 22.5       # stud centres sit on this radius (outer top perimeter)
STUD_R = 2.9             # scaled stud radius (~1.2x a real stud)
STUD_H = 2.0             # stud height above the base top
STUD_ANGLE0 = 0.0        # first stud angle (deg, from +X); 6 studs leave the front (-Y) free
TEXT = NAME
TEXT_MAX_W = 44.0         # long names get smaller letters so they fit the front of the base
TEXT_CAP_H = 5.6         # capital letter height on the front bevel
TEXT_Z = 5.0             # vertical centre of the text on the bevel
TEXT_PROUD = 0.8         # raised relief
TEXT_EMBED = 0.8         # embedded into the rim
TEXT_SPACING = 1.08      # letter spacing factor
FONT_CANDIDATES = [      # first bold sans-serif font found is used
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
    "C:/Windows/Fonts/segoeuib.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/Library/Fonts/Arial Bold.ttf",
]
TEXT_BOLD_OFFSET = 0.0   # extra outline thickening if the fallback (built-in) font is used

# --- Figure (figure stands from z = BASE_H) --------------------------------------
FOOT_EMBED = 0.4         # feet sink this far into the base
LEG_X = 4.6              # leg / foot centre distance from the middle

# Feet / socks: (z, cx, cy, rx, ry, exponent)  cx is replaced per side
FOOT_KEYS = [
    (BASE_H - FOOT_EMBED, 0, -1.3, 3.30, 4.90, 2.3),
    (BASE_H + 0.1, 0, -1.3, 3.75, 5.35, 2.3),
    (BASE_H + 2.0, 0, -1.3, 3.75, 5.35, 2.3),
    (BASE_H + 4.0, 0, -1.0, 3.55, 4.90, 2.3),
    (BASE_H + 5.8, 0, -0.4, 3.30, 4.20, 2.3),
    (BASE_H + 7.8, 0, 0.0, 3.10, 3.60, 2.3),
]
# Jeans legs (one per side, with rolled cuff + slight knee contour)
LEG_KEYS = [
    (15.2, 0, 0.2, 3.55, 3.95, 2.2),   # cuff bottom chamfer
    (15.7, 0, 0.2, 3.95, 4.35, 2.2),   # cuff
    (18.6, 0, 0.2, 3.95, 4.35, 2.2),
    (19.2, 0, 0.2, 3.75, 4.15, 2.2),   # cuff top roll
    (19.8, 0, 0.2, 3.45, 3.85, 2.2),   # ankle
    (25.0, 0, 0.2, 3.50, 3.90, 2.2),
    (31.0, 0, 0.0, 3.72, 4.15, 2.2),   # knee (slightly forward)
    (37.0, 0, 0.1, 3.80, 4.25, 2.2),
    (43.0, 0, 0.2, 4.00, 4.55, 2.2),
    (48.0, 0, 0.2, 4.05, 4.90, 2.2),
    (50.5, 0, 0.2, 3.95, 4.80, 2.2),
    (54.0, 0, 0.2, 3.40, 4.30, 2.2),   # tucked inside the vest hem
]
HIP_KEYS = [
    (46.0, 0, 0.3, 8.1, 4.4, 2.4),     # crotch, tucked slightly behind the legs
    (49.0, 0, 0.2, 8.4, 4.7, 2.4),
    (51.0, 0, 0.2, 8.2, 4.8, 2.4),
    (54.0, 0, 0.2, 7.4, 4.6, 2.4),
]

# Torso (white under-shirt core). Vest / diamonds are offsets of this surface.
TORSO_KEYS = [
    (51.5, 0, 0.2, 8.25, 5.75, 2.4),   # hem flare (~17 mm wide incl. ribs)
    (54.5, 0, 0.2, 7.7, 5.5, 2.4),
    (57.5, 0, 0.2, 7.5, 5.5, 2.4),     # waist ~15 x 11
    (63.0, 0, 0.2, 8.2, 5.8, 2.4),
    (69.0, 0, 0.2, 9.2, 6.0, 2.4),
    (74.0, 0, 0.2, 10.2, 6.0, 2.4),
    (76.5, 0, 0.2, 10.6, 5.8, 2.4),    # rounded shoulders ~22 wide
]
TORSO_TOP_DOME = 3.4
VEST_PROUD = 0.5         # vest and diamonds stand 0.5 mm proud of the shirt
VEST_EMBED = 1.0
DIAMOND_PROUD = 0.6      # 0.1 mm above the vest: avoids coplanar faces between colours
VEST_Z = (54.3, 78.0)    # vest band height range
HEM_Z = (51.5, 54.6)     # ribbed hem (~3 mm incl. overlap)
HEM_PROUD = 0.45
HEM_RIB_DEPTH = 0.3
HEM_RIBS = 30
VNECK_HALF_W = 4.6       # half width of the V at the top
VNECK_TOP_Z = 81.0
VNECK_APEX_Z = 70.5
VNECK_TRIM_W = 1.4       # V-neck collar trim width
VNECK_TRIM_PROUD = 0.9
DIAMOND_W = 5.0          # argyle diamond width
DIAMOND_H = 6.6          # argyle diamond height
DIAMOND_GAP = 0.25       # shrink so the brown background stays connected
DIAMOND_ROWS = 3
DIAMOND_BACK_MAX_Z = 72.5  # back diamonds above this hide under the hair

# Arms (white sleeves): sweep keys (x, y, z, r_a, r_b) for the +X arm (mirrored for -X)
ARM_KEYS = [
    (9.0, 0.2, 76.0, 3.0, 3.0),
    (11.4, 0.2, 72.5, 2.85, 2.85),
    (13.0, 0.0, 67.0, 2.75, 2.75),
    (14.3, -0.2, 61.5, 2.65, 2.65),
    (15.0, -0.4, 58.2, 2.78, 2.78),
]
# C-shaped hands
HAND_CENTER = (15.5, -0.6, 52.4)
HAND_R = 2.35            # C radius (centre line)
HAND_TUBE_RADIAL = 1.0   # 2.0 mm C wall (>= 1.8 mm required)
HAND_TUBE_DEPTH = 1.3    # 2.6 mm thick front-to-back
HAND_OPEN_DIR = 235.0    # opening direction (deg in XZ plane) -> inward / down
HAND_OPEN_HALF = 50.0    # half opening angle
WRIST_R = 1.45

# Neck + head
NECK_R = 3.7
NECK_Z = (77.0, 84.5)


HEAD_KEYS = [            # head cross-sections (z, cx, cy, rx, ry, exponent)
    (85.2, 0, -0.4, 8.2, 7.4, 2.15),
    (88.0, 0, -0.1, 9.7, 8.6, 2.2),
    (91.0, 0, 0.0, 10.5, 9.0, 2.3),
    (99.0, 0, 0.0, 10.5, 9.0, 2.3),
    (101.4, 0, 0.0, 10.3, 8.9, 2.3),
]


def head_keys(d=0.0):
    """Head cross-sections. d = surface offset (used for decals / hair cap)."""
    return [(z, cx, cy, rx + d, ry + d, n) for z, cx, cy, rx, ry, n in HEAD_KEYS]


HEAD_BOTTOM_DOME = 3.2   # chin taper -> head bottom at z 82
HEAD_TOP_DOME = 4.55     # soft round crown -> head top at z ~106 (head ~24 tall, 21 wide)
NOSE = ((0.0, -8.8, 91.4), (0.9, 0.7, 0.85))         # small, subtle bump
EARS = ((10.2, 0.4, 93.0), (1.3, 2.0, 2.6))           # +X ear, mirrored

# Face (front view coordinates: x across, z up)
EYE_X, EYE_Z = 4.1, 94.0
EYE_RX, EYE_RZ = 1.6, 2.05          # 3.2 mm wide eyes
HIGHLIGHT_D = 1.2                    # >= 1.0 mm white dot
HIGHLIGHT_OFF = (0.30, 0.45)
FACE_PROUD = 0.3
HIGHLIGHT_PROUD = 0.4    # 0.1 mm above the eye: avoids coplanar faces
FACE_EMBED = 0.8
LINE_W = 0.9                         # brows / mouth / lash stroke width (>= 0.8)
BROW_PTS = [(2.4, 97.95), (4.3, 98.45), (6.1, 97.95)]
MOUTH_CENTER = (0.0, 92.6)
MOUTH_R = 4.2
MOUTH_ANGLES = (241.0, 299.0)

# Hair: one smooth loft from the shoulders over the crown (~34 mm tall)
HAIR_KEYS = [
    (72.0, 0, 0.6, 10.6, 7.0, 2.3),    # bottom chamfer hugs the torso (self-supporting)
    (75.5, 0, 1.0, 13.6, 10.0, 2.3),
    (80.0, 0, 0.9, 13.8, 10.6, 2.3),
    (88.0, 0, 0.7, 13.5, 10.9, 2.3),
    (95.0, 0, 0.5, 13.0, 11.1, 2.3),
    (99.6, 0, 0.3, 12.6, 11.0, 2.3),
]
HAIR_TOP_DOME = 7.57     # crown (tuned so total height incl. headband = 108)
HAIR_WAVES = 16          # number of chunky waves around the head
HAIR_WAVE_DEPTH = 0.85   # wave relief (ridges are ~2.5 mm wide -> no thin strands)
HAIR_WAVE_TOP = 97.0     # waves fade out towards the crown
FACE_HALF_W = 8.4        # half width of the face opening in the hair
FACE_OPEN_SIDE_TOP = 94.5
FACE_OPEN_BOTTOM = 68.5  # the face opening in the hair runs down to here (below the chin)
HAIRLINE = [             # rounded, side-swept fringe (x, z), right -> left as seen from the front
    (8.4, 94.5), (7.9, 97.2), (6.6, 99.0), (4.5, 100.3), (1.5, 101.3),
    (-1.5, 102.0), (-4.2, 102.3), (-6.3, 101.6), (-7.8, 99.6), (-8.4, 96.5),
]
if SPEC["hair"].get("length") == "short":      # chin-length bob
    HAIR_KEYS = [
        (82.5, 0, 0.4, 11.6, 9.4, 2.3),
        (86.0, 0, 0.6, 13.0, 10.6, 2.3),
        (90.0, 0, 0.6, 13.4, 10.9, 2.3),
        (95.0, 0, 0.5, 13.0, 11.1, 2.3),
        (99.6, 0, 0.3, 12.6, 11.0, 2.3),
    ]
elif SPEC["hair"].get("length") == "long":     # past the shoulders, down the back
    HAIR_KEYS = [
        (63.0, 0, 1.0, 9.6, 7.4, 2.3),
        (66.5, 0, 1.2, 12.4, 9.8, 2.3),
        (72.0, 0, 1.2, 13.6, 10.4, 2.3),
        (80.0, 0, 0.9, 14.0, 10.8, 2.3),
        (88.0, 0, 0.7, 13.6, 10.9, 2.3),
        (95.0, 0, 0.5, 13.0, 11.1, 2.3),
        (99.6, 0, 0.3, 12.6, 11.0, 2.3),
    ]
if SPEC["hair"].get("part") == "right":         # mirror the side-swept fringe
    HAIRLINE = [(-x, z) for x, z in reversed(HAIRLINE)]
HAS_HEADBAND = bool(SPEC["hair"].get("headband", True))
HAS_VEST = bool(SPEC["top"].get("vest", True))
PATTERN = SPEC["top"].get("pattern", "argyle")
HAIR_CUT_Y = -2.5        # face opening depth
NECK_CUT_Z, NECK_CUT_Y = 83.5, 1.0

# Headband
BAND_CENTER = (0.0, 0.0, 95.0)
BAND_TILT = 18.0         # deg, tilts the band towards the front of the crown
BAND_SPAN = 102.0        # deg each side from the top
BAND_WIDTH = 3.5
BAND_PROUD = 1.2
BAND_THICK = 2.4         # half of it is embedded in the hair

# Mesh resolution
RES_LOFT = 96            # vertices around a loft
RES_HAIR = 224
RES_SWEEP = 28

HAND_STYLE = "c"          # "c" = C-shaped toy hands, "ball" = round hands (chibi, behind the back)
HAND_BALL_R = (2.7, 2.4, 2.5)
LASH_SCALE = 1.0
BASE_TOP_DISC = False     # lighter disc on top of the base (chibi)
KIT_SUPPORTED = True      # the snap kit's joint positions are tuned for the mini-doll body

# =============================================================================
# 1b. STYLE TEMPLATES  (body proportions per style; the spec picks one)
# =============================================================================
if SPEC["style"] == "chibi":
    # Big round head (~40 % of the figure), short soft body, arms resting behind the back,
    # plain round base with a lighter top disc. Same base, name, colours and hair options.
    STUD_COUNT = 0
    BASE_TOP_DISC = True
    KIT_SUPPORTED = False
    LEG_X = 5.3
    FOOT_KEYS = [
        (BASE_H - FOOT_EMBED, 0, -1.6, 4.2, 5.8, 2.3),
        (BASE_H + 0.1, 0, -1.6, 4.7, 6.3, 2.3),
        (BASE_H + 2.0, 0, -1.6, 4.7, 6.3, 2.3),
        (BASE_H + 4.0, 0, -1.2, 4.4, 5.7, 2.3),
        (BASE_H + 6.0, 0, -0.6, 4.0, 4.8, 2.3),
        (BASE_H + 8.0, 0, 0.0, 3.8, 4.3, 2.3),
    ]
    LEG_KEYS = [
        (15.6, 0, 0.2, 4.40, 4.80, 2.2),
        (16.1, 0, 0.2, 4.85, 5.25, 2.2),
        (19.0, 0, 0.2, 4.85, 5.25, 2.2),
        (19.6, 0, 0.2, 4.60, 5.00, 2.2),
        (20.2, 0, 0.2, 4.25, 4.70, 2.2),
        (26.0, 0, 0.2, 4.35, 4.80, 2.2),
        (31.0, 0, 0.2, 4.55, 5.00, 2.2),
        (35.0, 0, 0.2, 4.60, 5.10, 2.2),
        (38.5, 0, 0.2, 4.20, 4.80, 2.2),
    ]
    HIP_KEYS = [
        (32.5, 0, 0.3, 9.6, 5.2, 2.4),
        (35.0, 0, 0.3, 9.9, 5.6, 2.4),
        (38.5, 0, 0.3, 9.0, 5.4, 2.4),
    ]
    TORSO_KEYS = [
        (36.6, 0, 0.3, 10.5, 7.4, 2.3),
        (39.6, 0, 0.3, 10.2, 7.2, 2.3),
        (44.0, 0, 0.3, 10.6, 7.3, 2.3),
        (49.0, 0, 0.3, 11.2, 7.4, 2.3),
        (53.5, 0, 0.3, 11.6, 7.1, 2.3),
    ]
    TORSO_TOP_DOME = 3.2
    VEST_Z = (39.4, 56.0)
    HEM_Z = (36.6, 39.6)
    VNECK_HALF_W, VNECK_TOP_Z, VNECK_APEX_Z = 5.2, 58.5, 48.5
    DIAMOND_W, DIAMOND_H, DIAMOND_ROWS = 4.6, 5.3, 3
    DIAMOND_BACK_MAX_Z = 49.0
    ARM_KEYS = [                     # shoulder -> down the side -> bend -> behind the back
        (10.6, 0.5, 53.5, 3.3, 3.3),
        (12.6, 1.2, 48.5, 3.2, 3.2),
        (12.4, 3.0, 43.5, 3.1, 3.1),
        (9.8, 6.4, 41.0, 3.0, 3.0),
        (6.6, 8.0, 40.2, 2.9, 2.9),
    ]
    HAND_STYLE = "ball"
    HAND_CENTER = (3.4, 8.6, 40.0)
    NECK_R, NECK_Z = 4.4, (55.5, 63.0)
    HEAD_KEYS = [                    # round: widest at the cheeks, tall soft dome on top
        (64.0, 0, -0.5, 13.5, 12.0, 2.1),
        (68.0, 0, -0.3, 17.2, 14.6, 2.1),
        (73.5, 0, 0.0, 18.6, 15.6, 2.1),
        (83.0, 0, 0.0, 18.6, 15.6, 2.1),
        (89.0, 0, 0.0, 17.6, 15.0, 2.1),
    ]
    HEAD_BOTTOM_DOME, HEAD_TOP_DOME = 4.0, 14.0
    NOSE = ((0.0, -15.35, 71.8), (0.9, 0.7, 0.8))
    EARS = ((18.2, 0.6, 76.0), (1.8, 2.6, 3.4))
    EYE_X, EYE_Z, EYE_RX, EYE_RZ = 7.0, 75.5, 3.0, 3.6     # big chibi eyes, low on the face
    HIGHLIGHT_D, HIGHLIGHT_OFF = 1.8, (0.9, 1.2)
    LASH_SCALE = EYE_RX / 1.6
    BROW_PTS = [(4.4, 82.4), (7.1, 83.0), (9.8, 82.2)]   # gentle arch, inner end not lower
    MOUTH_CENTER, MOUTH_R, MOUTH_ANGLES = (0.0, 70.8), 3.2, (245.0, 295.0)
    HAIR_KEYS = [
        (47.5, 0, 2.0, 15.0, 10.0, 2.3),
        (51.0, 0, 2.2, 19.5, 13.0, 2.3),
        (58.0, 0, 1.6, 21.0, 15.5, 2.3),
        (66.0, 0, 1.0, 21.2, 17.0, 2.3),
        (75.0, 0, 0.6, 21.0, 17.6, 2.3),
        (83.0, 0, 0.3, 20.9, 17.7, 2.2),
        (89.0, 0, 0.2, 20.0, 17.1, 2.2),
    ]
    if SPEC["hair"].get("length") == "short":
        HAIR_KEYS = [(66.0, 0, 0.8, 19.6, 15.6, 2.3)] + HAIR_KEYS[3:]
    HAIR_TOP_DOME = 16.3
    HAIR_WAVES, HAIR_WAVE_DEPTH, HAIR_WAVE_TOP = 22, 0.5, 80.0
    FACE_HALF_W = 14.5
    FACE_OPEN_BOTTOM = 44.0
    HAIRLINE = [
        (14.5, 80.0), (13.4, 85.5), (11.0, 89.8), (7.5, 92.8), (3.0, 94.6),
        (-2.0, 95.4), (-6.0, 94.8), (-10.0, 92.4), (-13.0, 88.4), (-14.5, 83.0),
    ]
    if SPEC["hair"].get("part") == "right":
        HAIRLINE = [(-x, z) for x, z in reversed(HAIRLINE)]
    NECK_CUT_Z = 63.0
    BAND_CENTER = (0.0, 0.0, 80.0)

elif SPEC["style"] == "3d-cartoon":
    # Animated-movie look as a toy: slim 7-year-old body, head ~1/4 of the figure, big
    # expressive eyes, long straight hair, hands held behind the back, plain two-tone base.
    STUD_COUNT = 0
    BASE_TOP_DISC = True
    KIT_SUPPORTED = False
    LEG_X = 4.5
    FOOT_KEYS = [
        (BASE_H - FOOT_EMBED, 0, -1.3, 3.4, 4.9, 2.3),
        (BASE_H + 0.1, 0, -1.3, 3.8, 5.3, 2.3),
        (BASE_H + 2.0, 0, -1.3, 3.8, 5.3, 2.3),
        (BASE_H + 3.6, 0, -1.0, 3.5, 4.6, 2.3),
        (BASE_H + 5.2, 0, -0.4, 3.2, 4.0, 2.3),
        (BASE_H + 7.4, 0, 0.0, 3.0, 3.5, 2.3),
    ]
    LEG_KEYS = [
        (15.4, 0, 0.2, 3.60, 4.00, 2.2),
        (15.9, 0, 0.2, 4.00, 4.40, 2.2),
        (19.0, 0, 0.2, 4.00, 4.40, 2.2),
        (19.6, 0, 0.2, 3.80, 4.20, 2.2),
        (20.2, 0, 0.2, 3.45, 3.90, 2.2),
        (27.0, 0, 0.2, 3.55, 4.00, 2.2),
        (34.0, 0, 0.1, 3.80, 4.25, 2.2),
        (41.0, 0, 0.2, 4.00, 4.50, 2.2),
        (47.0, 0, 0.2, 4.30, 4.90, 2.2),
        (51.5, 0, 0.2, 4.00, 4.60, 2.2),
    ]
    HIP_KEYS = [
        (45.5, 0, 0.3, 7.9, 4.4, 2.4),
        (48.5, 0, 0.3, 8.4, 4.8, 2.4),
        (51.5, 0, 0.3, 8.2, 4.8, 2.4),
    ]
    TORSO_KEYS = [
        (50.0, 0, 0.3, 9.0, 6.4, 2.3),
        (53.0, 0, 0.3, 8.7, 6.2, 2.3),
        (57.0, 0, 0.3, 8.4, 6.1, 2.3),
        (63.0, 0, 0.3, 9.0, 6.4, 2.3),
        (68.5, 0, 0.3, 9.8, 6.5, 2.3),
        (72.0, 0, 0.3, 10.3, 6.2, 2.3),
    ]
    TORSO_TOP_DOME = 3.0
    VEST_Z = (52.6, 74.5)
    HEM_Z = (50.0, 53.0)
    VNECK_HALF_W, VNECK_TOP_Z, VNECK_APEX_Z = 4.8, 76.5, 66.0
    DIAMOND_W, DIAMOND_H, DIAMOND_ROWS = 4.8, 6.0, 3
    DIAMOND_BACK_MAX_Z = 66.0
    ARM_KEYS = [                     # shoulder -> down the side -> bend -> behind the back
        (9.6, 0.5, 71.0, 2.9, 2.9),
        (11.6, 1.0, 64.5, 2.7, 2.7),
        (11.2, 2.6, 58.5, 2.6, 2.6),
        (8.2, 6.4, 54.8, 2.5, 2.5),
        (4.6, 8.0, 53.8, 2.4, 2.4),
    ]
    HAND_STYLE = "ball"
    HAND_CENTER = (2.5, 8.5, 53.4)
    HAND_BALL_R = (2.3, 2.1, 2.2)
    NECK_R, NECK_Z = 3.4, (73.0, 79.5)
    HEAD_KEYS = [                    # round face with soft cheeks, gentle chin
        (81.0, 0, -0.6, 8.6, 7.8, 2.0),
        (84.0, 0, -0.4, 10.8, 9.4, 2.0),
        (88.0, 0, -0.1, 11.9, 10.2, 2.0),
        (93.5, 0, 0.0, 12.1, 10.4, 2.0),
        (98.0, 0, 0.0, 11.5, 10.1, 2.0),
    ]
    HEAD_BOTTOM_DOME, HEAD_TOP_DOME = 3.2, 7.4
    NOSE = ((0.0, -9.95, 85.8), (0.95, 0.75, 0.9))
    EARS = ((11.8, 0.5, 88.0), (1.3, 2.0, 2.6))
    EYE_X, EYE_Z, EYE_RX, EYE_RZ = 4.6, 89.4, 2.3, 2.7        # big expressive eyes
    HIGHLIGHT_D, HIGHLIGHT_OFF = 1.3, (0.55, 0.8)
    LASH_SCALE = EYE_RX / 1.6
    BROW_PTS = [(2.5, 93.8), (4.8, 94.3), (7.1, 93.5)]       # soft arch, inner end not lower
    MOUTH_CENTER, MOUTH_R, MOUTH_ANGLES = (0.0, 85.6), 3.3, (246.0, 294.0)
    HAIR_KEYS = [
        (62.0, 0, 1.6, 10.4, 7.2, 2.2),
        (65.5, 0, 1.6, 13.2, 9.4, 2.2),
        (72.0, 0, 1.2, 14.4, 10.6, 2.2),
        (80.0, 0, 0.8, 14.6, 11.6, 2.2),
        (88.0, 0, 0.5, 14.4, 12.2, 2.2),
        (95.0, 0, 0.3, 14.0, 12.4, 2.2),
        (98.0, 0, 0.2, 13.6, 12.2, 2.2),
    ]
    if SPEC["hair"].get("length") == "short":
        HAIR_KEYS = [(80.5, 0, 0.6, 12.2, 10.0, 2.25)] + HAIR_KEYS[4:]
    HAIR_TOP_DOME = 8.0
    HAIR_WAVES, HAIR_WAVE_DEPTH, HAIR_WAVE_TOP = 26, 0.45, 92.0
    FACE_HALF_W = 10.4               # wide face opening: cheeks show, hair frames the sides
    FACE_OPEN_BOTTOM = 64.0
    HAIRLINE = [
        (10.4, 89.0), (10.0, 93.5), (8.4, 97.2), (5.6, 99.6), (2.0, 100.8),
        (-1.4, 101.0), (-5.0, 100.2), (-8.0, 97.8), (-9.9, 94.0), (-10.4, 89.5),
    ]
    if SPEC["hair"].get("part") == "right":
        HAIRLINE = [(-x, z) for x, z in reversed(HAIRLINE)]
    NECK_CUT_Z = 80.5
    BAND_CENTER = (0.0, 0.0, 91.0)

# Boolean solver (MANIFOLD is robust and fast; Blender >= 4.5)
_solver_items = [e.identifier for e in bpy.types.BooleanModifier.bl_rna.properties["solver"].enum_items]
SOLVER = "MANIFOLD" if "MANIFOLD" in _solver_items else "EXACT"

# =============================================================================
# 2. SCENE SETUP
# =============================================================================
bpy.ops.wm.read_factory_settings(use_empty=True)
SCENE = bpy.context.scene
SCENE.unit_settings.system = "METRIC"
SCENE.unit_settings.scale_length = 0.001     # 1 Blender unit = 1 mm
SCENE.unit_settings.length_unit = "MILLIMETERS"
WORK = bpy.data.collections.new("WORK")
SCENE.collection.children.link(WORK)


# =============================================================================
# 3. GEOMETRY HELPERS
# =============================================================================
def new_obj(name, verts, faces):
    """Create a mesh object; normals are made consistent and outward."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    # triangulate up front: every boolean step then sees exactly the same triangles
    bmesh.ops.triangulate(bm, faces=bm.faces, quad_method="FIXED", ngon_method="EAR_CLIP")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    WORK.objects.link(ob)
    return ob


def delete(ob):
    if ob is None:
        return
    me = ob.data
    bpy.data.objects.remove(ob, do_unlink=True)
    if me and me.users == 0:
        bpy.data.meshes.remove(me)


def duplicate(ob, name):
    cp = bpy.data.objects.new(name, ob.data.copy())
    WORK.objects.link(cp)
    return cp


def concat(name, objs):
    """Join DISJOINT closed meshes into one object (no boolean needed)."""
    bm = bmesh.new()
    for o in objs:
        bm.from_mesh(o.data)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    WORK.objects.link(ob)
    for o in objs:
        delete(o)
    return ob


def boolean(a, b, op):
    """a = a (op) b, applied in place. op: UNION / DIFFERENCE / INTERSECT."""
    if len(a.data.vertices) == 0:
        if op == "UNION":
            a.data = b.data.copy()
        return a
    if len(b.data.vertices) == 0:
        if op == "INTERSECT":
            a.data = bpy.data.meshes.new(a.name)
        return a
    mod = a.modifiers.new("bool", "BOOLEAN")
    mod.operation = op
    mod.object = b
    mod.solver = SOLVER
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(a.evaluated_get(dg))
    a.modifiers.remove(mod)
    old = a.data
    a.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return a


def union_all(name, objs, consume=True):
    objs = [o for o in objs if o is not None]
    res = duplicate(objs[0], name)
    for o in objs[1:]:
        boolean(res, o, "UNION")
    if consume:
        for o in objs:
            delete(o)
    return res


def mesh_stats(ob):
    """Watertightness metrics using bmesh."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.edges.ensure_lookup_table()
    st = dict(
        verts=len(bm.verts),
        tris=sum(len(f.verts) - 2 for f in bm.faces),
        non_manifold_edges=sum(1 for e in bm.edges if not e.is_manifold),
        non_manifold_verts=sum(1 for v in bm.verts if not v.is_manifold),
        flipped_edges=sum(1 for e in bm.edges if e.is_manifold and not e.is_contiguous),
        loose_verts=sum(1 for v in bm.verts if not v.link_faces),
        zero_area_faces=sum(1 for f in bm.faces if f.calc_area() < 1e-9),
        volume=bm.calc_volume(signed=True),
    )
    # shells (connected islands) and their signed volumes -> outward normals check
    seen = set()
    shells = []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack = [f]
        seen.add(f.index)
        vol = 0.0
        while stack:
            g = stack.pop()
            vs = [v.co for v in g.verts]
            for i in range(1, len(vs) - 1):
                vol += vs[0].dot(vs[i].cross(vs[i + 1])) / 6.0
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        stack.append(h)
        shells.append(vol)
    st["shells"] = len(shells)
    st["shell_volumes"] = shells
    st["inward_shells"] = sum(1 for v in shells if v < 0)
    st["min_shell_volume"] = min(shells) if shells else 0.0
    bm.free()
    return st


def clean_mesh(ob, min_vol=1e-3):
    """Remove zero-volume fragments (back-to-back face pairs left by booleans)
    and dissolve zero-area slivers. Changes are kept only if the mesh stays closed."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    seen, kill = set(), []
    for f in bm.faces:
        if f.index in seen:
            continue
        stack, island, vol = [f], [], 0.0
        seen.add(f.index)
        while stack:
            g = stack.pop()
            island.append(g)
            vs = [v.co for v in g.verts]
            for i in range(1, len(vs) - 1):
                vol += vs[0].dot(vs[i].cross(vs[i + 1])) / 6.0
            for e in g.edges:
                for h in e.link_faces:
                    if h.index not in seen:
                        seen.add(h.index)
                        stack.append(h)
        if abs(vol) < min_vol:
            kill.extend(island)
    if kill:
        bmesh.ops.delete(bm, geom=kill, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bm.to_mesh(ob.data)
    bm.free()
    # zero-area slivers: fix them one at a time on a copy (collapse a tiny edge or
    # flip a needle triangle); a fix is kept only if the mesh stays perfectly watertight
    bm2 = bmesh.new()
    bm2.from_mesh(ob.data)

    def n_bad(b):
        return sum(1 for f in b.faces if f.calc_area() < 1e-9)

    def watertight(b):
        return all(e.is_manifold and e.is_contiguous for e in b.edges)

    def drop_duplicate_pairs(b):
        seen = {}
        for f in b.faces:
            key = frozenset(v.index for v in f.verts)
            seen.setdefault(key, []).append(f)
        dup = [f for fs in seen.values() if len(fs) > 1 for f in fs]
        if dup:
            bmesh.ops.delete(b, geom=dup, context="FACES_ONLY")
        loose_e = [e for e in b.edges if not e.link_faces]
        if loose_e:
            bmesh.ops.delete(b, geom=loose_e, context="EDGES")
        loose_v = [v for v in b.verts if not v.link_faces]
        if loose_v:
            bmesh.ops.delete(b, geom=loose_v, context="VERTS")

    for _ in range(40):
        bad = [f for f in bm2.faces if f.calc_area() < 1e-9]
        if not bad:
            break
        before = len(bad)
        fixed = False
        for f in bad:
            es = sorted(f.edges, key=lambda e: e.calc_length())
            bm2.edges.index_update()
            modes = [("collapse", es[0]), ("flip", es[-1])]
            if es[-1].calc_length() < 1e-3:          # a speck: merge all its corners into one
                modes.insert(0, ("merge", es[0]))
            bm2.faces.index_update()
            for mode, e in modes:
                trial = bm2.copy()
                trial.edges.ensure_lookup_table()
                trial.faces.ensure_lookup_table()
                te = trial.edges[e.index]
                if mode == "merge":
                    tf = trial.faces[f.index]
                    vs = list(tf.verts)
                    centre = sum((v.co for v in vs), Vector()) / len(vs)
                    bmesh.ops.pointmerge(trial, verts=vs, merge_co=centre)
                    if not watertight(trial):
                        trial.verts.index_update()
                        drop_duplicate_pairs(trial)
                elif mode == "collapse":
                    if te.calc_length() > 1e-3:
                        trial.free()
                        continue
                    bmesh.ops.collapse(trial, edges=[te])
                    if not watertight(trial):
                        trial.verts.index_update()
                        drop_duplicate_pairs(trial)
                elif te.is_manifold and len(f.verts) == 3:
                    bmesh.ops.rotate_edges(trial, edges=[te], use_ccw=False)
                if watertight(trial) and n_bad(trial) < before:
                    bm2.free()
                    bm2 = trial
                    fixed = True
                    break
                trial.free()
            if fixed:
                break
        if not fixed:
            break
    if watertight(bm2):
        bm2.to_mesh(ob.data)
    bm2.free()
    ob.data.update()
    return ob


def is_closed(ob):
    s = mesh_stats(ob)
    return s["non_manifold_edges"] == 0 and s["flipped_edges"] == 0


# ---- smooth curves --------------------------------------------------------------
def catmull(keys, per_seg=6):
    """Uniform Catmull-Rom through tuples of numbers (all fields interpolated)."""
    out = []
    m = len(keys)
    if m == 1:
        return [tuple(keys[0])]
    for i in range(m - 1):
        p0, p1, p2, p3 = keys[max(i - 1, 0)], keys[i], keys[i + 1], keys[min(i + 2, m - 1)]
        for k in range(per_seg):
            t = k / per_seg
            out.append(tuple(
                0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                       + (-a + 3 * b - 3 * c + d) * t ** 3)
                for a, b, c, d in zip(p0, p1, p2, p3)))
    out.append(tuple(keys[-1]))
    return out


def superellipse(t, n):
    c, s = math.cos(t), math.sin(t)
    e = 2.0 / n
    return math.copysign(abs(c) ** e, c), math.copysign(abs(s) ** e, s)


def dome(sec, h, steps=8, end_scale=0.15, up=True):
    """Rounded end: sections that shrink along a quarter-ellipse profile."""
    z, cx, cy, rx, ry, n = sec
    out = []
    a_max = math.acos(end_scale)
    for k in range(1, steps + 1):
        a = a_max * k / steps
        dz = h * math.sin(a) * (1 if up else -1)
        sc = math.cos(a)
        out.append((z + dz, cx, cy, rx * sc, ry * sc, n))
    return out


def loft_samples(keys, per_seg=6, bottom=None, top=None):
    """keys -> dense list of sections, with optional rounded domes (h, steps, end)."""
    body = catmull(keys, per_seg)
    out = list(body)
    if bottom:
        out = list(reversed(dome(body[0], *bottom, up=False))) + out
    if top:
        out = out + dome(body[-1], *top, up=True)
    return out


class Field:
    """Lookup of a loft's cross-section at any height (for inside tests / surfaces)."""

    def __init__(self, samples):
        self.s = samples

    def at(self, z):
        s = self.s
        if z < s[0][0] or z > s[-1][0]:
            return None
        lo, hi = 0, len(s) - 1
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if s[mid][0] <= z:
                lo = mid
            else:
                hi = mid
        a, b = s[lo], s[hi]
        f = 0.0 if b[0] == a[0] else (z - a[0]) / (b[0] - a[0])
        return tuple(x + (y - x) * f for x, y in zip(a, b))

    def inside(self, p):
        q = self.at(p[2])
        if q is None:
            return False
        _, cx, cy, rx, ry, n = q
        return (abs(p[0] - cx) / rx) ** n + (abs(p[1] - cy) / ry) ** n <= 1.0


def crop(samples, z0, z1):
    f = Field(samples)
    z0 = max(z0, samples[0][0])
    z1 = min(z1, samples[-1][0])
    mid = [s for s in samples if z0 < s[0] < z1]
    return [f.at(z0)] + mid + [f.at(z1)]


def loft_obj(name, samples, nu=RES_LOFT, mod=None):
    """Closed loft through superellipse sections. mod(t, z, v) -> (dr, dz)."""
    verts, faces = [], []
    nv = len(samples)
    for j, (z, cx, cy, rx, ry, n) in enumerate(samples):
        v = j / (nv - 1)
        for i in range(nu):
            t = 2 * math.pi * i / nu
            ux, uy = superellipse(t, n)
            dr = dz = 0.0
            if mod:
                dr, dz = mod(t, z, v)
            verts.append((cx + (rx + dr) * ux, cy + (ry + dr) * uy, z + dz))
    for j in range(nv - 1):
        for i in range(nu):
            a, b = j * nu + i, j * nu + (i + 1) % nu
            faces.append((a, b, b + nu, a + nu))
    # Every ring is flat (constant z), so each end is closed with ONE flat polygon
    # (a triangle fan would create a high-valence point that booleans turn into slivers).
    # Wavy rings (ribs / hair waves) are star-shaped, so they first get a flat ring
    # down to a smooth inner outline; the polygon then closes that convex outline.
    for j, last in ((0, False), (nv - 1, True)):
        ring = [j * nu + i for i in range(nu)]
        if mod:
            z, cx, cy, rx, ry, n = samples[j]
            inner = len(verts)
            for i in range(nu):
                ux, uy = superellipse(2 * math.pi * i / nu, n)
                verts.append((cx + max(rx - 0.8, 0.2 * rx) * ux, cy + max(ry - 0.8, 0.2 * ry) * uy, z))
            for i in range(nu):
                a, b = ring[i], ring[(i + 1) % nu]
                faces.append((a, b, inner + (i + 1) % nu, inner + i))
            ring = [inner + i for i in range(nu)]
        faces.append(tuple(ring))
    return new_obj(name, verts, faces)


def ellipsoid_obj(name, c, r, nu=32, nv=16):
    secs = []
    for k in range(1, nv):
        a = -math.pi / 2 + math.pi * k / nv
        secs.append((c[2] + r[2] * math.sin(a), c[0], c[1],
                     r[0] * math.cos(a), r[1] * math.cos(a), 2.0))
    return loft_obj(name, secs, nu)


def sweep_obj(name, keys, nu=RES_SWEEP, per_seg=6, up=(0, 0, 1), caps=("round", "round"),
              cap_steps=6, n_cs=2.0, explicit=None):
    """Tube along a smooth path. keys: (x, y, z, r_a, r_b); r_a lies along the 'up' frame axis.
    explicit: optional list of (P, T, N, ra, rb) frames (skips path smoothing)."""
    if explicit is None:
        S = catmull(keys, per_seg)
        P = [Vector(s[:3]) for s in S]
        R = [(s[3], s[4]) for s in S]
        m = len(P)
        T = [(P[min(i + 1, m - 1)] - P[max(i - 1, 0)]).normalized() for i in range(m)]
        upv = Vector(up)
        n0 = upv - upv.dot(T[0]) * T[0]
        if n0.length < 1e-6:
            n0 = Vector((1, 0, 0)) - T[0].x * T[0]
        N = [n0.normalized()]
        for i in range(1, m):          # rotation-minimising frames
            n = N[-1] - N[-1].dot(T[i]) * T[i]
            N.append(n.normalized())
    else:
        P = [e[0] for e in explicit]
        T = [e[1] for e in explicit]
        N = [e[2] for e in explicit]
        R = [(e[3], e[4]) for e in explicit]
        m = len(P)
    B = [T[i].cross(N[i]) for i in range(m)]

    def ring(c, n, b, ra, rb):
        pts = []
        for k in range(nu):
            ux, uy = superellipse(2 * math.pi * k / nu, n_cs)
            pts.append(c + n * (ra * ux) + b * (rb * uy))
        return pts

    seq = []
    L0 = 0.5 * (R[0][0] + R[0][1])
    L1 = 0.5 * (R[-1][0] + R[-1][1])
    if caps[0] == "round":
        for k in range(cap_steps, 0, -1):
            a = (math.pi / 2) * k / (cap_steps + 1)
            seq.append(ring(P[0] - T[0] * (L0 * math.sin(a)), N[0], B[0],
                            R[0][0] * math.cos(a), R[0][1] * math.cos(a)))
        apex0 = P[0] - T[0] * L0
    else:
        apex0 = P[0]
    for i in range(m):
        seq.append(ring(P[i], N[i], B[i], *R[i]))
    if caps[1] == "round":
        for k in range(1, cap_steps + 1):
            a = (math.pi / 2) * k / (cap_steps + 1)
            seq.append(ring(P[-1] + T[-1] * (L1 * math.sin(a)), N[-1], B[-1],
                            R[-1][0] * math.cos(a), R[-1][1] * math.cos(a)))
        apex1 = P[-1] + T[-1] * L1
    else:
        apex1 = P[-1]
    verts = [p for rg in seq for p in rg]
    faces = []
    for j in range(len(seq) - 1):
        for i in range(nu):
            a, b = j * nu + i, j * nu + (i + 1) % nu
            faces.append((a, b, b + nu, a + nu))
    i0 = len(verts)
    verts.append(apex0)
    for i in range(nu):
        faces.append((i, (i + 1) % nu, i0))
    i1 = len(verts)
    verts.append(apex1)
    base = (len(seq) - 1) * nu
    for i in range(nu):
        faces.append((base + i, base + (i + 1) % nu, i1))
    return new_obj(name, verts, faces)


# ---- 2D shapes for decals --------------------------------------------------------
def poly_ellipse(cx, cz, rx, rz, n=40):
    return [(cx + rx * math.cos(2 * math.pi * k / n), cz + rz * math.sin(2 * math.pi * k / n))
            for k in range(n)]


def poly_stroke(pts, w, cap_n=8):
    """Thick polyline with round caps -> closed polygon."""
    h = w / 2
    P = [Vector(p) for p in pts]
    m = len(P)
    L, R = [], []
    for i in range(m):
        d = (P[min(i + 1, m - 1)] - P[max(i - 1, 0)]).normalized()
        nrm = Vector((-d.y, d.x))
        L.append(P[i] + nrm * h)
        R.append(P[i] - nrm * h)
    d1 = (P[-1] - P[-2]).normalized()
    n1 = Vector((-d1.y, d1.x))
    cap1 = [P[-1] + (n1 * math.cos(a) + d1 * math.sin(a)) * h
            for a in (math.pi * k / cap_n for k in range(1, cap_n))]
    d0 = (P[1] - P[0]).normalized()
    n0 = Vector((-d0.y, d0.x))
    cap0 = [P[0] + (-n0 * math.cos(a) - d0 * math.sin(a)) * h
            for a in (math.pi * k / cap_n for k in range(1, cap_n))]
    poly = L + cap1 + list(reversed(R)) + cap0
    return [(p.x, p.y) for p in poly]


def poly_arc(cx, cz, r, a0, a1, n=16):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)),
             cz + r * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def poly_area(poly):
    return 0.5 * sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1]
                     for i in range(len(poly)))


def poly_offset_convex(poly, w):
    """Grow a convex polygon outward by w."""
    sgn = 1 if poly_area(poly) > 0 else -1
    lines = []
    n = len(poly)
    for i in range(n):
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % n])
        d = (b - a).normalized()
        out = Vector((d.y, -d.x)) * sgn
        lines.append((a + out * w, d))
    res = []
    for i in range(n):
        (p1, d1), (p2, d2) = lines[i - 1], lines[i]
        den = d1.x * d2.y - d1.y * d2.x
        t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / den
        q = p1 + d1 * t
        res.append((q.x, q.y))
    return res


def convex_overlap(A, B):
    """Separating-axis test for two convex polygons."""
    for poly in (A, B):
        n = len(poly)
        for i in range(n):
            ax, ay = poly[(i + 1) % n][0] - poly[i][0], poly[(i + 1) % n][1] - poly[i][1]
            nx, ny = -ay, ax
            pa = [nx * p[0] + ny * p[1] for p in A]
            pb = [nx * p[0] + ny * p[1] for p in B]
            if max(pa) < min(pb) or max(pb) < min(pa):
                return False
    return True


def subdivide_poly(poly, max_len):
    out = []
    n = len(poly)
    for i in range(n):
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % n])
        k = max(1, int(math.ceil((b - a).length / max_len)))
        for j in range(k):
            p = a.lerp(b, j / k)
            out.append((p.x, p.y))
    return out


def prism_obj(name, poly, mapfn, max_seg=None):
    """Solid between two copies of a 2D polygon. mapfn(u, v, w) -> 3D point, w in {0, 1}."""
    if max_seg:
        poly = subdivide_poly(poly, max_seg)
    tris = tessellate_polygon([[Vector((u, v, 0.0)) for u, v in poly]])
    n = len(poly)
    verts = [mapfn(u, v, 0) for u, v in poly] + [mapfn(u, v, 1) for u, v in poly]
    faces = [tuple(t) for t in tris] + [tuple(i + n for i in t) for t in tris]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, j + n, i + n))
    return new_obj(name, verts, faces)


def planar_front(y0, y1):
    """Map 2D (x, z) to a prism running along Y (front decals)."""
    return lambda u, v, w: (u, y0 + (y1 - y0) * w, v)


class Wrap:
    """Map 2D (arc-length s, z) onto a loft surface (decals that wrap around the torso)."""

    def __init__(self, field, side="front"):
        self.f = field
        self.t0 = -math.pi / 2 if side == "front" else math.pi / 2
        self.cache = {}

    def t_of(self, s, z):
        key = round(z, 3)
        if key not in self.cache:
            _, cx, cy, rx, ry, n = self.f.at(z)
            ts, ss = [self.t0], [0.0]
            prev = Vector(superellipse(self.t0, n)) * 1.0
            prev = Vector((rx * prev.x, ry * prev.y))
            for k in range(1, 721):
                t = self.t0 + math.pi * k / 720
                ux, uy = superellipse(t, n)
                p = Vector((rx * ux, ry * uy))
                ss.append(ss[-1] + (p - prev).length)
                ts.append(t)
                prev = p
            self.cache[key] = (ts, ss)
        ts, ss = self.cache[key]
        a = abs(s)
        for k in range(1, len(ss)):
            if ss[k] >= a:
                f = (a - ss[k - 1]) / (ss[k] - ss[k - 1])
                t = ts[k - 1] + (ts[k] - ts[k - 1]) * f
                break
        else:
            t = ts[-1]
        return self.t0 + math.copysign(t - self.t0, s)

    def quarter(self, z):
        _, cx, cy, rx, ry, n = self.f.at(z)
        tot, prev = 0.0, None
        for k in range(361):
            ux, uy = superellipse(self.t0 + (math.pi / 2) * k / 360, n)
            p = Vector((rx * ux, ry * uy))
            if prev is not None:
                tot += (p - prev).length
            prev = p
        return tot

    def mapper(self, off_in, off_out):
        def fn(s, z, w):
            _, cx, cy, rx, ry, n = self.f.at(z)
            t = self.t_of(s, z)
            ux, uy = superellipse(t, n)
            off = off_in if w == 0 else off_out
            return (cx + (rx + off) * ux, cy + (ry + off) * uy, z)
        return fn


def mirror_x(keys):
    return [(-k[0],) + tuple(k[1:]) for k in keys]


def with_cx(keys, cx):
    return [(k[0], cx) + tuple(k[2:]) for k in keys]


def offset_keys(keys, d):
    return [(k[0], k[1], k[2], k[3] + d, k[4] + d, k[5]) for k in keys]


# =============================================================================
# 4. BUILD THE PARTS
# =============================================================================
log(f"Blender {bpy.app.version_string}, boolean solver = {SOLVER}")
log(f"Output folder: {OUT_DIR}")


# ---- 4.1 Display base + studs -------------------------------------------------
def r_base(z):
    return BASE_R_BOTTOM - (BASE_R_BOTTOM - BASE_R_TOP) * z / BASE_H


def build_base():
    c = BASE_CHAMFER
    secs = [(0.0, 0, 0, r_base(0), r_base(0), 2.0),          # straight bottom edge: no overhang, no supports
            (c, 0, 0, r_base(c), r_base(c), 2.0),
            (BASE_H - c, 0, 0, r_base(BASE_H - c), r_base(BASE_H - c), 2.0),
            (BASE_H, 0, 0, r_base(BASE_H) - c, r_base(BASE_H) - c, 2.0)]
    base = loft_obj("base", secs, nu=192)
    studs = []
    for k in range(STUD_COUNT):
        a = math.radians(STUD_ANGLE0 + 360.0 * k / STUD_COUNT)
        x, y = STUD_RING_R * math.cos(a), STUD_RING_R * math.sin(a)
        secs = [(BASE_H - 0.5, x, y, STUD_R, STUD_R, 2.0),
                (BASE_H + STUD_H - 0.3, x, y, STUD_R, STUD_R, 2.0),
                (BASE_H + STUD_H, x, y, STUD_R - 0.3, STUD_R - 0.3, 2.0)]
        studs.append(loft_obj(f"stud{k}", secs, nu=48))
    if not studs:
        base.name = "L_base"
        return base
    studs = concat("studs", studs)
    return union_all("L_base", [base, studs])


def build_base_top():
    """Lighter disc set into the top of the base (0.2 mm proud, 0.8 mm deep)."""
    r = r_base(BASE_H) - 3.0
    return loft_obj("L_basetop", [(BASE_H - 0.8, 0, 0, r, r, 2.0), (BASE_H + 0.2, 0, 0, r, r, 2.0)], nu=160)


def find_font():
    for p in FONT_CANDIDATES:
        if os.path.exists(p):
            return p
    return None


def build_text():
    """Bold raised CLAIRE text, bent around the conical front bevel of the base."""
    font_path = find_font()
    cu = bpy.data.curves.new("txt", "FONT")
    cu.body = TEXT
    if font_path:
        cu.font = bpy.data.fonts.load(font_path)
    cu.size = 10.0
    cu.space_character = TEXT_SPACING
    cu.extrude = 0.5
    cu.offset = TEXT_BOLD_OFFSET if not font_path else 0.0
    cu.resolution_u = 6
    cu.fill_mode = "BOTH"
    tob = bpy.data.objects.new("txt", cu)
    WORK.objects.link(tob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tob.evaluated_get(dg))
    bpy.data.objects.remove(tob)
    bpy.data.curves.remove(cu)

    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    sc = min(TEXT_CAP_H / (y1 - y0), TEXT_MAX_W / (x1 - x0))
    # add cuts every 0.4 mm so the letters bend smoothly around the base
    step = 0.4 / sc
    x = x0 + step
    while x < x1:
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(x, 0, 0), plane_no=(1, 0, 0), dist=1e-6)
        x += step
    bmesh.ops.triangulate(bm, faces=bm.faces)
    xc, yc = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
    r_mid = r_base(TEXT_Z)
    for v in bm.verts:
        s = (v.co.x - xc) * sc
        h = (v.co.y - yc) * sc + TEXT_Z
        q = v.co.z / 0.5                       # -1 .. +1 through the letter depth
        r = r_base(h) + (TEXT_PROUD if q > 0 else TEXT_EMBED) * q
        th = -math.pi / 2 + s / r_mid
        v.co = Vector((r * math.cos(th), r * math.sin(th), h))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("L_text", me)
    WORK.objects.link(ob)
    width_mm = (x1 - x0) * sc

    # measure the stroke width with a lone "I" (validation)
    cu2 = bpy.data.curves.new("txtI", "FONT")
    cu2.body = "I"
    if font_path:
        cu2.font = bpy.data.fonts.get(os.path.basename(font_path)) or bpy.data.fonts.load(font_path)
    cu2.size = 10.0
    o2 = bpy.data.objects.new("txtI", cu2)
    WORK.objects.link(o2)
    me2 = bpy.data.meshes.new_from_object(o2.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    stroke = (max(v.co.x for v in me2.vertices) - min(v.co.x for v in me2.vertices)) * sc
    bpy.data.objects.remove(o2)
    bpy.data.curves.remove(cu2)
    bpy.data.meshes.remove(me2)
    return ob, dict(font=font_path or "<built-in>", width_mm=width_mm, stroke_mm=stroke,
                    cap_mm=(y1 - y0) * sc)


# ---- 4.2 Legs / feet ----------------------------------------------------------
def build_feet():
    parts = []
    for side in (1, -1):
        parts.append(loft_obj(f"foot{side}", loft_samples(with_cx(FOOT_KEYS, side * LEG_X), 4), nu=64))
    return concat("L_feet", parts)


def build_jeans():
    parts = []
    for side in (1, -1):
        parts.append(loft_obj(f"leg{side}", loft_samples(with_cx(LEG_KEYS, side * LEG_X), 4)))
    hips = loft_obj("hips", loft_samples(HIP_KEYS, 5, bottom=(1.6, 5, 0.3)))
    return union_all("L_jeans", parts + [hips])


# ---- 4.3 Torso, vest, argyle --------------------------------------------------
def torso_samples(d=0.0):
    return loft_samples(offset_keys(TORSO_KEYS, d), 6, top=(TORSO_TOP_DOME + d, 8, 0.35))


TORSO_FIELD = Field(torso_samples(0.0))


def vneck_poly():
    return [(-VNECK_HALF_W, VNECK_TOP_Z), (0.0, VNECK_APEX_Z), (VNECK_HALF_W, VNECK_TOP_Z)]


def build_torso_core():
    return loft_obj("L_torso", torso_samples(0.0))


def build_vest():
    outer = loft_obj("vest_out", crop(torso_samples(VEST_PROUD), *VEST_Z))
    inner = loft_obj("vest_in", crop(torso_samples(-VEST_EMBED), VEST_Z[0] - 1, VEST_Z[1] + 1))
    boolean(outer, inner, "DIFFERENCE")
    delete(inner)
    vcut = prism_obj("vcut", vneck_poly(), planar_front(-25.0, 0.2))
    boolean(outer, vcut, "DIFFERENCE")
    # V-neck collar trim (band 1.4 mm wide, 0.4 mm prouder than the vest)
    big = poly_offset_convex(vneck_poly(), VNECK_TRIM_W)
    trim = prism_obj("trim", big, planar_front(-25.0, 0.0))
    boolean(trim, vcut, "DIFFERENCE")
    trim_out = loft_obj("trim_out", crop(torso_samples(VNECK_TRIM_PROUD), VEST_Z[0], VEST_Z[1]))
    trim_in = loft_obj("trim_in", crop(torso_samples(-0.6), VEST_Z[0] - 1, VEST_Z[1] + 1))
    boolean(trim_out, trim_in, "DIFFERENCE")        # thin skin, stays inside the vest layer
    boolean(trim, trim_out, "INTERSECT")
    delete(trim_out)
    delete(trim_in)
    delete(vcut)
    # ribbed bottom hem
    rib = lambda t, z, v: (HEM_PROUD + HEM_RIB_DEPTH * (0.5 + 0.5 * math.cos(HEM_RIBS * t)), 0.0)
    hem = loft_obj("hem", crop(torso_samples(0.0), *HEM_Z), nu=HEM_RIBS * 10, mod=rib)
    return union_all("L_vest", [outer, trim, hem])


def build_diamonds():
    """Light argyle diamonds wrapped around the torso, front and back."""
    big_v = poly_offset_convex(vneck_poly(), VNECK_TRIM_W + 0.6)
    hw, hh = DIAMOND_W / 2 - DIAMOND_GAP, DIAMOND_H / 2 - DIAMOND_GAP
    z_first = HEM_Z[1] + DIAMOND_H / 2 + 0.35
    prisms = []
    count = 0
    for side in ("front", "back"):
        wrap = Wrap(TORSO_FIELD, side)
        fn = wrap.mapper(-0.6, DIAMOND_PROUD + 1.5)   # stays inside the vest layer: no 3-way junctions
        for j in range(DIAMOND_ROWS):
            zc = z_first + j * DIAMOND_H
            if side == "back" and zc + hh > DIAMOND_BACK_MAX_Z:
                continue
            s_max = 0.8 * min(wrap.quarter(zc - hh), wrap.quarter(zc + hh), wrap.quarter(zc))
            for i in range(-3, 4):
                sc = i * DIAMOND_W
                if abs(sc) + hw > s_max:
                    continue
                dia = [(sc, zc - hh), (sc + hw, zc), (sc, zc + hh), (sc - hw, zc)]
                if side == "front" and convex_overlap(dia, big_v):
                    continue
                prisms.append(prism_obj(f"dia_{side}_{j}_{i}", dia, fn, max_seg=0.35))
                count += 1
    allp = concat("dia_all", prisms)
    outer = loft_obj("dia_out", crop(torso_samples(DIAMOND_PROUD), *VEST_Z))
    boolean(allp, outer, "INTERSECT")
    delete(outer)
    allp.name = "L_diamonds"
    return allp, count


def build_stripes():
    """Horizontal stripes wrapped round the top (same 0.1 mm-prouder rule as the diamonds)."""
    z, bands = HEM_Z[1] + 0.8, []
    top = VEST_Z[1] - 1.5
    while z + 2.4 <= top:
        outer = loft_obj("st_out", crop(torso_samples(DIAMOND_PROUD), z, z + 2.4))
        inner = loft_obj("st_in", crop(torso_samples(-0.6), z - 1, z + 3.4))
        boolean(outer, inner, "DIFFERENCE")
        delete(inner)
        bands.append(outer)
        z += 4.8
    allb = concat("L_stripes", bands)
    if HAS_VEST:                     # keep the V-neck clear; a plain top has no V
        cut = prism_obj("st_v", poly_offset_convex(vneck_poly(), VNECK_TRIM_W + 0.3), planar_front(-25.0, 0.0))
        boolean(allb, cut, "DIFFERENCE")
        delete(cut)
    return allb, len(bands)


# ---- 4.4 Arms and hands -------------------------------------------------------
def build_arms():
    a = sweep_obj("armR", ARM_KEYS, per_seg=8)
    b = sweep_obj("armL", mirror_x(ARM_KEYS), per_seg=8)
    return concat("L_arms", [a, b])


def hand_parts(sign):
    cx, cy, cz = HAND_CENTER
    a0 = HAND_OPEN_DIR + HAND_OPEN_HALF
    a1 = HAND_OPEN_DIR - HAND_OPEN_HALF + 360.0
    keys = []
    for k in range(13):
        a = math.radians(a0 + (a1 - a0) * k / 12)
        keys.append((sign * (cx + HAND_R * math.cos(a)), cy, cz + HAND_R * math.sin(a),
                     HAND_TUBE_DEPTH, HAND_TUBE_RADIAL))
    c_shape = sweep_obj(f"handC{sign}", keys, per_seg=4, up=(0, 1, 0))
    wx, wy, wz = ARM_KEYS[-1][:3]
    stub = sweep_obj(f"wrist{sign}", [(sign * wx, wy, wz + 1.2, WRIST_R, WRIST_R),
                                      (sign * (0.5 * (wx + cx)), 0.5 * (wy + cy), cz + HAND_R + 2.0, WRIST_R, WRIST_R),
                                      (sign * cx, cy, cz + HAND_R + 0.3, WRIST_R, WRIST_R)], per_seg=4)
    return union_all(f"hand{sign}", [c_shape, stub])


def build_hands():
    if HAND_STYLE == "ball":          # round hands resting behind the back
        cx, cy, cz = HAND_CENTER
        return concat("L_hands", [ellipsoid_obj(f"hand{sx}", (sx * cx, cy, cz), HAND_BALL_R) for sx in (1, -1)])
    return concat("L_hands", [hand_parts(1), hand_parts(-1)])


# ---- 4.5 Neck, head, face -----------------------------------------------------
def head_samples(d=0.0, top_extra=0.0):
    return loft_samples(head_keys(d), 6, bottom=(HEAD_BOTTOM_DOME + d, 7, 0.45),
                        top=(HEAD_TOP_DOME + d + top_extra, 10, 0.12))


def build_neck():
    secs = [(NECK_Z[0], 0, 0.2, NECK_R, NECK_R, 2.0), (NECK_Z[1], 0, 0.2, NECK_R, NECK_R, 2.0)]
    return loft_obj("L_neck", secs, nu=48)


def build_head():
    head = loft_obj("head", head_samples(0.0), nu=128)
    nose = ellipsoid_obj("nose", *NOSE)
    ears = [ellipsoid_obj("earR", EARS[0], EARS[1]),
            ellipsoid_obj("earL", (-EARS[0][0],) + EARS[0][1:], EARS[1])]
    return union_all("L_head", [head, nose] + ears)


def face_shell(proud=FACE_PROUD):
    outer = loft_obj("face_out", head_samples(proud), nu=128)
    inner = loft_obj("face_in", head_samples(-FACE_EMBED), nu=128)
    boolean(outer, inner, "DIFFERENCE")
    delete(inner)
    return outer


def face_mark_prisms():
    """Eyes+lashes, brows, mouth (dark) and eye highlights (light) as deep front prisms."""
    fmap = planar_front(-25.0, -3.0)
    marks = []
    for sx in (1, -1):
        eye = prism_obj("eye", poly_ellipse(sx * EYE_X, EYE_Z, EYE_RX, EYE_RZ), fmap)
        # eyelash flick at the outer upper corner
        a = math.radians(35)
        p0 = (sx * (EYE_X + 0.85 * EYE_RX * math.cos(a)), EYE_Z + 0.85 * EYE_RZ * math.sin(a))
        lash = prism_obj("lash", poly_stroke([p0, (sx * (EYE_X + 2.05 * LASH_SCALE), EYE_Z + 1.75 * LASH_SCALE),
                                             (sx * (EYE_X + 2.45 * LASH_SCALE), EYE_Z + 2.25 * LASH_SCALE)],
                                            0.85 * min(LASH_SCALE, 1.4)), fmap)
        marks.append(union_all("eye_lash", [eye, lash]))
        brow = [(sx * x, z) for x, z in BROW_PTS]
        if sx < 0:
            brow = list(reversed(brow))
        marks.append(prism_obj("brow", poly_stroke(brow, LINE_W), fmap))
    marks.append(prism_obj("mouth", poly_stroke(poly_arc(*MOUTH_CENTER, MOUTH_R, *MOUTH_ANGLES, n=14),
                                                   LINE_W), fmap))
    dark = concat("face_marks", marks)
    hls = [prism_obj("hl", poly_ellipse(sx * EYE_X + HIGHLIGHT_OFF[0], EYE_Z + HIGHLIGHT_OFF[1],
                                        HIGHLIGHT_D / 2, HIGHLIGHT_D / 2, 24), fmap) for sx in (1, -1)]
    return dark, concat("hl_marks", hls)


def build_face():
    dark, hl = face_mark_prisms()
    shell = face_shell()
    boolean(dark, shell, "INTERSECT")
    dark.name = "L_face"
    delete(shell)
    hl.name = "L_highlights"
    shell_hl = face_shell(HIGHLIGHT_PROUD)
    boolean(hl, shell_hl, "INTERSECT")
    delete(shell_hl)
    return dark, hl


# ---- 4.6 Hair and headband ----------------------------------------------------
HAIR_SAMPLES = loft_samples(HAIR_KEYS, 6, top=(HAIR_TOP_DOME, 12, 0.10))
HAIR_FIELD = Field(HAIR_SAMPLES)


def hairline_poly():
    # bottom-left -> bottom-right -> up the right cheek -> fringe right-to-left -> down the left cheek
    line = catmull(HAIRLINE, 6)
    return [(-FACE_HALF_W, FACE_OPEN_BOTTOM), (FACE_HALF_W, FACE_OPEN_BOTTOM)] + line


def build_hair():
    def waves(t, z, v):
        fade = max(0.0, min(1.0, (HAIR_WAVE_TOP - z) / 6.0))
        if fade <= 0:
            return 0.0, 0.0
        w = 0.5 + 0.5 * math.cos(HAIR_WAVES * t + 0.9 * math.sin(z * 0.35))
        return HAIR_WAVE_DEPTH * fade * w, 0.0

    hair = loft_obj("L_hair", HAIR_SAMPLES, nu=RES_HAIR, mod=waves)
    cut_face = prism_obj("cut_face", hairline_poly(), planar_front(-40.0, HAIR_CUT_Y))
    nb = min(60.0, FACE_OPEN_BOTTOM - 8.5)
    neck_poly = [(-FACE_HALF_W, nb), (FACE_HALF_W, nb), (FACE_HALF_W, NECK_CUT_Z), (-FACE_HALF_W, NECK_CUT_Z)]
    cut_neck = prism_obj("cut_neck", neck_poly, planar_front(-40.0, NECK_CUT_Y))
    boolean(hair, cut_face, "DIFFERENCE")
    boolean(hair, cut_neck, "DIFFERENCE")
    delete(cut_face)
    delete(cut_neck)
    return hair


def hair_inside(p):
    return HAIR_FIELD.inside(p)


def band_hits():
    """Where the headband's centre plane meets the hair surface: list of (direction, radius)."""
    c = Vector(BAND_CENTER)
    rot = Matrix.Rotation(math.radians(BAND_TILT), 3, "X")
    plane_n = rot @ Vector((0, 1, 0))
    hits = []
    n = 45
    for k in range(n + 1):
        phi = math.radians(-BAND_SPAN + 2 * BAND_SPAN * k / n)
        d = rot @ Vector((math.sin(phi), 0.0, math.cos(phi)))
        r = 25.0
        while r > 0 and not hair_inside(c + d * r):   # march in to the hair surface
            r -= 0.2
        lo, hi = r, r + 0.2
        for _ in range(30):
            mid = 0.5 * (lo + hi)
            if hair_inside(c + d * mid):
                lo = mid
            else:
                hi = mid
        hits.append((d, lo))
    return c, plane_n, hits


def band_sweep(name, inner, outer, half_width, sink_ends=True):
    """Headband-shaped ring: radial extent inner..outer measured from the hair surface."""
    c, plane_n, hits = band_hits()
    n = len(hits) - 1
    frames = []
    for k, (d, r_hit) in enumerate(hits):
        sink = 0.0
        edge = min(k, n - k)
        if sink_ends and edge < 4:                   # ends dive into the hair
            sink = (4 - edge) * 0.55
        rc = r_hit + 0.5 * (inner + outer) - sink
        frames.append([c + d * rc, None, plane_n.copy(), half_width, 0.5 * (outer - inner)])
    for i in range(len(frames)):
        a = frames[max(i - 1, 0)][0]
        b = frames[min(i + 1, len(frames) - 1)][0]
        frames[i][1] = (b - a).normalized()
    return sweep_obj(name, None, explicit=[tuple(f) for f in frames], nu=32, n_cs=3.0, cap_steps=5)


def build_headband():
    return band_sweep("L_headband", BAND_PROUD - BAND_THICK, BAND_PROUD, BAND_WIDTH / 2)


# =============================================================================
# 5. ASSEMBLE: build layers (back -> front) and carve them into colour bodies
# =============================================================================
log(f"Building parts for {NAME} ({SPEC['style']}) ...")
text_obj, text_info = build_text()
pattern_obj, diamond_count = None, 0
if PATTERN == "argyle":
    pattern_obj, diamond_count = build_diamonds()
elif PATTERN == "stripes":
    pattern_obj, diamond_count = build_stripes()
face_dark, face_hl = build_face()

LAYERS = [  # (slot, object)  -- later entries win where they overlap
    (R("base"), build_base()),
    (R("basetop"), build_base_top() if BASE_TOP_DISC else None),
    (R("text"), text_obj),
    (R("shoes"), build_feet()),
    (R("pants"), build_jeans()),
    (R("shirt"), build_torso_core()),
    (R("vest"), build_vest() if HAS_VEST else None),
    (R("pattern"), pattern_obj),
    (R("skin"), build_hands()),
    (R("sleeves"), build_arms()),
    (R("skin"), build_neck()),
    (R("skin"), build_head()),
    (R("hair"), build_hair()),
    (R("headband"), build_headband() if HAS_HEADBAND else None),
    (R("eyes"), face_dark),
    (R("highlight"), face_hl),
]
LAYERS = [(slot, ob) for slot, ob in LAYERS if ob is not None]

# Every style / hairstyle ends at a slightly different height: scale the FIGURE (not the base
# or the name) about the base top so the whole thing is exactly TARGET_H tall.
TARGET_H = float(SPEC.get("height", 108.0))
_base_layers = {id(ob) for ob in (LAYERS[0][1], text_obj)} | {id(ob) for _, ob in LAYERS if ob.name == "L_basetop"}
_top = max(v.co.z for _, ob in LAYERS for v in ob.data.vertices)
FIG_SCALE = (TARGET_H - BASE_H) / (_top - BASE_H)
if abs(FIG_SCALE - 1.0) > 1e-4:
    _M = Matrix.Translation((0, 0, BASE_H)) @ Matrix.Scale(FIG_SCALE, 4) @ Matrix.Translation((0, 0, -BASE_H))
    for _, ob in LAYERS:
        if id(ob) not in _base_layers:
            ob.data.transform(_M)
            ob.data.update()
log(f"figure scaled x{FIG_SCALE:.3f} to {TARGET_H:.1f} mm total")
log(f"{len(LAYERS)} layers built")

input_problems = []
for slot, ob in LAYERS:
    s = mesh_stats(ob)
    if s["non_manifold_edges"] or s["flipped_edges"]:
        input_problems.append((ob.name, s["non_manifold_edges"], s["flipped_edges"]))
if input_problems:
    log(f"WARNING non-manifold layer inputs: {input_problems}")

log("Carving layers (later layers win) ...")
occupied = None
pieces = {i: [] for i in range(len(SLOTS))}
for slot, ob in reversed(LAYERS):
    piece = duplicate(ob, ob.name + "_cut")
    if occupied is not None:
        boolean(piece, occupied, "DIFFERENCE")
        boolean(occupied, ob, "UNION")
    else:
        occupied = duplicate(ob, "occupied")
    if len(piece.data.vertices):
        pieces[slot].append(piece)
    else:
        delete(piece)

log("Merging into 4 slot objects ...")
FINAL_COL = bpy.data.collections.new("Claire_4color")
SCENE.collection.children.link(FINAL_COL)
SLOT_OBJS = []
for i, (name, hexcol) in enumerate(SLOTS):
    if not pieces[i]:
        raise SystemExit(f"Colour slot {name} ended up empty: check the spec colours.")
    ob = union_all(name, pieces[i])
    clean_mesh(ob)
    WORK.objects.unlink(ob)
    FINAL_COL.objects.link(ob)
    SLOT_OBJS.append(ob)

# clean every helper object
for slot, ob in LAYERS:
    delete(ob)
for ob in list(WORK.objects):
    delete(ob)

# =============================================================================
# 6. VALIDATION
# =============================================================================
log("Validating ...")
report = []


def rep(line=""):
    print(line, flush=True)
    report.append(line)


all_ok = True
rep("=" * 72)
rep(f" {NAME} {SPEC['style']} figurine - validation report")
rep("=" * 72)
rep(f" Blender {bpy.app.version_string} | boolean solver {SOLVER}")
total_tris = 0
mins, maxs = Vector((1e9,) * 3), Vector((-1e9,) * 3)
rep(f" {'object':<18}{'tris':>8}{'shells':>7}{'nonman E':>9}{'nonman V':>9}{'flip':>6}"
    f"{'loose':>6}{'0-area':>7}{'volume mm3':>12}")
slot_vols = []
for ob in SLOT_OBJS:
    s = mesh_stats(ob)
    total_tris += s["tris"]
    slot_vols.append(s["volume"])
    for v in ob.data.vertices:
        for k in range(3):
            mins[k] = min(mins[k], v.co[k])
            maxs[k] = max(maxs[k], v.co[k])
    ok = (s["non_manifold_edges"] == 0 and s["flipped_edges"] == 0 and s["loose_verts"] == 0
          and s["zero_area_faces"] == 0 and s["inward_shells"] == 0 and s["volume"] > 0)
    all_ok &= ok
    rep(f" {ob.name:<18}{s['tris']:>8}{s['shells']:>7}{s['non_manifold_edges']:>9}{s['non_manifold_verts']:>9}"
        f"{s['flipped_edges']:>6}{s['loose_verts']:>6}{s['zero_area_faces']:>7}{s['volume']:>12.1f}"
        f"  {'OK' if ok else 'CHECK'}")

# overlaps / gaps between colours: union volume must equal the sum of volumes,
# and the union must be ONE solid (no internal voids, figure fused to base)
log("Checking colour interfaces ...")
fused = union_all("_fused", SLOT_OBJS, consume=False)
fs = mesh_stats(fused)
MICRO = 0.05   # mm3: film-thin slivers from floating-point intersections, far below slicer resolution
VOID_OK = 0.5  # mm3: closed pockets inside the solid this small are numeric noise too
solids = [v for v in fs["shell_volumes"] if v > MICRO]          # outward shells = separate pieces
voids = [v for v in fs["shell_volumes"] if v < -MICRO]          # inward shells = pockets inside
micro = [v for v in fs["shell_volumes"] if abs(v) <= MICRO]
real_solids = len(solids)
overlap = sum(slot_vols) - fs["volume"]
max_pair = 0.0
for i in range(4):
    for j in range(i + 1, 4):
        a = duplicate(SLOT_OBJS[i], "_pair")
        boolean(a, SLOT_OBJS[j], "INTERSECT")
        if len(a.data.vertices):
            max_pair = max(max_pair, abs(mesh_stats(a)["volume"]))
        delete(a)
delete(fused)
iface_ok = abs(overlap) < 0.5 and max_pair < 0.5 and real_solids == 1 and -sum(voids) < VOID_OK
all_ok &= iface_ok

size = maxs - mins
rep("-" * 72)
rep(f" Bounding box (mm): X {mins.x:.2f}..{maxs.x:.2f}  Y {mins.y:.2f}..{maxs.y:.2f}  Z {mins.z:.2f}..{maxs.z:.2f}")
rep(f" Size (mm):         {size.x:.2f} x {size.y:.2f} x {size.z:.2f}   (target height 108.0)")
rep(f" Triangles total:   {total_tris}")
rep(f" Figure scale:      x{FIG_SCALE:.3f} (figure fitted to {TARGET_H:.0f} mm total; base and name not scaled)")
rep(f" Figure:            {NAME} · style {SPEC['style']} · hair {SPEC['hair'].get('length')}/{SPEC['hair'].get('part')}"
    f"{' + headband' if HAS_HEADBAND else ''} · {'vest' if HAS_VEST else 'no vest'} · pattern {PATTERN}")
_max = int(SPEC.get("maxColors", 4))
rep(f" Slot objects:      {len(SLOT_OBJS)}  ({'OK' if len(SLOT_OBJS) <= _max else 'FAIL'} - at most {_max} filaments)")
for _i, (_n, _c) in enumerate(SLOTS):
    rep(f"   {_n:<22}{_c}  {', '.join(sorted(r for r, k in REGION_SLOT.items() if k == _i))}")
for _m in COLOUR_MERGES:
    rep(f"   merged to fit: {_m}")
_under = "vest" if HAS_VEST else "shirt"
if PATTERN != "none" and REGION_SLOT.get("pattern") == REGION_SLOT.get(_under):
    rep(f"   WARNING: pattern and {_under} share a filament, so the {PATTERN} will not show")
rep(f" Colour overlap:    sum-of-parts minus union = {overlap:.3f} mm3, worst pair = {max_pair:.3f} mm3")
rep(f" Fused assembly:    {real_solids} solid when all 4 colours are unioned "
    f"({'OK - one continuous piece, figure fused to base, no gaps' if iface_ok else 'CHECK'})")
rep(f"                    colours are boolean-differenced: they share faces with 0 mm overlap.")
rep(f"                    numeric noise: {len(micro)} film-thin slivers totalling {sum(abs(v) for v in micro):.3f} mm3 "
    f"(each < {MICRO} mm3; Orca closes gaps < 0.1 mm)")
if voids:
    rep(f"                    {len(voids)} tiny closed pocket(s) inside, {-sum(voids):.3f} mm3 in total "
        f"({'noise, OK' if -sum(voids) < VOID_OK else 'CHECK'})")
rep(f" Name text:         \"{NAME}\", font {os.path.basename(text_info['font'])}, {text_info['cap_mm']:.1f} mm tall, "
    f"{text_info['width_mm']:.1f} mm wide, stroke (I stem) {text_info['stroke_mm']:.2f} mm (>= 1.2 required)")
rep(f" Pattern:           {PATTERN}: {diamond_count} {'diamonds' if PATTERN == 'argyle' else 'stripes' if PATTERN == 'stripes' else 'pieces'}")
if HAND_STYLE == "c":
    rep(f" Hand C-wall:       {2 * HAND_TUBE_RADIAL:.2f} mm (>= 1.8 required)")
if input_problems:
    rep(f" Note: non-manifold layer inputs before carving: {input_problems}")
all_ok &= len(SLOT_OBJS) <= _max and text_info["stroke_mm"] >= 1.2
rep(f" RESULT:            {'PASS' if all_ok else 'CHECK WARNINGS ABOVE'}")
rep("=" * 72)

# =============================================================================
# 7. MATERIALS, EXPORT (.3mf, .stl, .blend), PREVIEW RENDERS
# =============================================================================
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)
os.makedirs(STL_DIR, exist_ok=True)


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


for ob, (name, hexcol) in zip(SLOT_OBJS, SLOTS):
    mat = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0, 0):
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    lin = tuple(srgb_to_linear(c) for c in hex_rgb(hexcol))
    bsdf.inputs["Base Color"].default_value = lin + (1.0,)
    bsdf.inputs["Roughness"].default_value = 0.6
    mat.diffuse_color = hex_rgb(hexcol) + (1.0,)
    ob.data.materials.clear()              # booleans leave empty slots behind
    ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.material_index = 0
    ob.color = hex_rgb(hexcol) + (1.0,)
    # smooth shading for previews only (geometry is unchanged)
    for p in ob.data.polygons:
        p.use_smooth = True
    if hasattr(ob.data, "set_sharp_from_angle"):
        ob.data.set_sharp_from_angle(angle=math.radians(35))


def tri_data(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    verts = [tuple(v.co) for v in bm.verts]
    bm.verts.index_update()
    tris = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return verts, tris


def write_stl(path, verts, tris):
    with open(path, "wb") as f:
        f.write(b"Claire mini-doll".ljust(80, b" "))
        f.write(struct.pack("<I", len(tris)))
        for a, b, c in tris:
            va, vb, vc = Vector(verts[a]), Vector(verts[b]), Vector(verts[c])
            n = (vb - va).cross(vc - va)
            n = n.normalized() if n.length > 0 else n
            f.write(struct.pack("<12fH", *n, *va, *vb, *vc, 0))


def write_3mf(path, slot_objs):
    """Orca Slicer / Bambu Studio style 3MF: one assembled object with 4 parts,
    each part pre-assigned to extruder 1-4, plus standard 3MF basematerials."""
    U = lambda: str(uuid.uuid4())
    mesh_xml = []
    for i, (ob, (name, hexcol)) in enumerate(zip(slot_objs, SLOTS)):
        verts, tris = tri_data(ob)
        vx = "".join(f'<vertex x="{x:.4f}" y="{y:.4f}" z="{z:.4f}"/>' for x, y, z in verts)
        tx = "".join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in tris)
        mesh_xml.append(
            f'  <object id="{i + 1}" p:UUID="{U()}" type="model" name="{name}" pid="1" pindex="{i}">\n'
            f'   <mesh><vertices>{vx}</vertices><triangles>{tx}</triangles></mesh>\n  </object>\n')
    basemat = "".join(f'<base name="{n}" displaycolor="{c}FF"/>' for n, c in SLOTS)
    ns = ('xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
          'xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" '
          'xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"')
    sub_model = (f'<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" {ns} '
                 f'requiredextensions="p">\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n'
                 f' <resources>\n  <basematerials id="1">{basemat}</basematerials>\n'
                 + "".join(mesh_xml) + ' </resources>\n <build/>\n</model>\n')
    comps = "".join(f'    <component p:path="/3D/Objects/object_1.model" objectid="{i + 1}" p:UUID="{U()}" '
                    f'transform="1 0 0 0 1 0 0 0 1 0 0 0"/>\n' for i in range(len(slot_objs)))
    tx, ty = 128.0, 128.0   # centre of a 256 mm bed; Orca re-centres on load anyway
    main_model = (f'<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" {ns} '
                  f'requiredextensions="p">\n'
                  f' <metadata name="Application">BambuStudio-01.09.00.00</metadata>\n'
                  f' <metadata name="BambuStudio:3mfVersion">1</metadata>\n'
                  f' <metadata name="Title">Claire mini-doll figurine (4 colour)</metadata>\n'
                  f' <metadata name="Designer">build_figurine.py</metadata>\n'
                  f' <resources>\n  <object id="5" p:UUID="{U()}" type="model">\n   <components>\n{comps}'
                  f'   </components>\n  </object>\n </resources>\n'
                  f' <build p:UUID="{U()}">\n  <item objectid="5" p:UUID="{U()}" '
                  f'transform="1 0 0 0 1 0 0 0 1 {tx} {ty} 0" printable="1"/>\n </build>\n</model>\n')
    parts = ""
    for i, (name, hexcol) in enumerate(SLOTS):
        parts += (f'    <part id="{i + 1}" subtype="normal_part">\n'
                  f'      <metadata key="name" value="{name}"/>\n'
                  f'      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>\n'
                  f'      <metadata key="extruder" value="{i + 1}"/>\n'
                  f'      <mesh_stat edges_fixed="0" degenerate_facets="0" facets_removed="0" '
                  f'facets_reversed="0" backwards_edges="0"/>\n    </part>\n')
    config = ('<?xml version="1.0" encoding="UTF-8"?>\n<config>\n  <object id="5">\n'
              '    <metadata key="name" value="Claire"/>\n    <metadata key="extruder" value="1"/>\n'
              + parts +
              '  </object>\n  <plate>\n    <metadata key="plater_id" value="1"/>\n'
              '    <metadata key="plater_name" value=""/>\n    <metadata key="locked" value="false"/>\n'
              '    <model_instance>\n      <metadata key="object_id" value="5"/>\n'
              '      <metadata key="instance_id" value="0"/>\n      <metadata key="identify_id" value="101"/>\n'
              '    </model_instance>\n  </plate>\n  <assemble>\n'
              f'   <assemble_item object_id="5" instance_id="0" transform="1 0 0 0 1 0 0 0 1 {tx} {ty} 0" '
              'offset="0 0 0"/>\n  </assemble>\n</config>\n')
    content_types = ('<?xml version="1.0" encoding="UTF-8"?>\n'
                     '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n'
                     ' <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n'
                     ' <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n'
                     ' <Default Extension="png" ContentType="image/png"/>\n'
                     ' <Default Extension="config" ContentType="application/xml"/>\n</Types>\n')
    rels = ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
            ' <Relationship Target="/3D/3dmodel.model" Id="rel-1" '
            'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n')
    model_rels = ('<?xml version="1.0" encoding="UTF-8"?>\n'
                  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
                  ' <Relationship Target="/3D/Objects/object_1.model" Id="rel-1" '
                  'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n')
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", content_types)
        z.writestr("_rels/.rels", rels)
        z.writestr("3D/3dmodel.model", main_model)
        z.writestr("3D/_rels/3dmodel.model.rels", model_rels)
        z.writestr("3D/Objects/object_1.model", sub_model)
        z.writestr("Metadata/model_settings.config", config)
        z.writestr("Metadata/project_settings.config", json.dumps(PROJECT_SETTINGS, indent=4))


# Without Metadata/project_settings.config, OrcaSlicer / Bambu Studio load the file as
# "geometry data only": colours are dropped and every part lands on filament 1.
# These few keys were verified in OrcaSlicer 2.4.2: it then loads 4 filaments in the right
# colours, keeps each part on its own extruder, and slices without errors.
PROJECT_SETTINGS = {
    "name": "project_settings", "from": "project", "version": "2.4.2.0",
    "filament_colour": [c for _, c in SLOTS],
    "filament_settings_id": ["Generic PLA"] * 4,
    "filament_type": ["PLA"] * 4,
    "filament_density": ["1.24"] * 4,
    "nozzle_diameter": ["0.4"],
    "printer_variant": "0.4",
    "printable_area": ["0x0", "256x0", "256x256", "0x256"],
    "printable_height": "250",
    "before_layer_change_gcode": "G92 E0",
    "layer_height": "0.16",          # finer layers for the face details
    "enable_support": "1",
    "support_type": "tree(auto)",    # hands / arms / hair edge need a little support
}

log("Exporting 3MF / STL ...")
write_3mf(FILE_3MF, SLOT_OBJS)
for ob in SLOT_OBJS:
    v, t = tri_data(ob)
    write_stl(os.path.join(STL_DIR, ob.name + ".stl"), v, t)
rep(f" 3MF:  {FILE_3MF}  ({os.path.getsize(FILE_3MF) / 1e6:.1f} MB)")


# =============================================================================
# 8. SNAP KIT: every colour printed on its own, then pegged / pressed together
# =============================================================================
# For printers without an AMS. Each part is ONE colour, laid flat or upright so it prints
# without (or with very little) support. Joints: D-shaped pegs (cannot spin), teardrop pegs for
# sideways joints (print without support), press-in inlays for the argyle, V-neck and name, and
# 0.6 mm grooves on the face to colour with a paint marker. Print the fit test first.
DO_KIT = "--no-kit" not in _user_args and KIT_SUPPORTED
KIT_DIR = os.path.join(OUT_DIR, "kit")
CL_PEG = 0.15            # gap all round between a peg and its socket (snug push fit)
CL_INLAY = 0.10          # gap all round an inlay piece (press fit)
PEG_EXTRA = 0.4          # sockets are this much deeper than the peg is long
INLAY_PROUD = 0.2        # inlays stand this far above the surface around them
INLAY_DEPTH = 0.6        # pocket depth (shallow: no support needed in the pocket roofs)
LETTER_PROUD, LETTER_DEPTH = 0.7, 0.5
GROOVE_DEPTH = 0.6       # face lines, filled with a paint marker
HEAD_FLAT_Z = 104.5      # head top is flattened (hidden in the hair) so it prints crown-down
HAIR_SIDE_CUT = (9.3, 80.8)   # hair sides end above the shoulders (45 degree underside) so arms can go on
BAND_KIT = (-0.8, 1.2)   # headband piece: 0.8 mm in its groove, 1.2 mm proud
KIT_GAP = 4.0            # space between parts on a plate
BED = 230.0              # parts are packed inside this square


def d_poly(r, flat=0.6, n=40):
    """D shape: circle of radius r with a flat side at x = flat*r (stops spinning)."""
    a0 = math.acos(flat)
    return [(r * math.cos(a0 + (2 * math.pi - 2 * a0) * k / n),
             r * math.sin(a0 + (2 * math.pi - 2 * a0) * k / n)) for k in range(n + 1)]


def tear_poly(r, n=30):
    """Teardrop: prints sideways without support (45 degree point at the bottom)."""
    pts = [(r * math.cos(math.radians(-45 + 270 * k / n)), r * math.sin(math.radians(-45 + 270 * k / n)))
           for k in range(n + 1)]
    return pts + [(0.0, -r * math.sqrt(2))]


def d_peg(name, x, y, z0, z1, r, grow=0.0):
    poly = d_poly(r + grow, flat=(0.6 * r + grow) / (r + grow))
    return prism_obj(name, poly, lambda u, v, w: (x + u, y + v, z0 + (z1 - z0) * w))


def tear_peg(name, y, z, x0, x1, r, grow=0.0):
    poly = tear_poly(r + grow)
    return prism_obj(name, poly, lambda u, v, w: (x0 + (x1 - x0) * w, y + u, z + v))


def box_obj(name, x0, x1, y0, y1, z0, z1):
    return prism_obj(name, [(x0, y0), (x1, y0), (x1, y1), (x0, y1)],
                     lambda u, v, w: (u, v, z0 + (z1 - z0) * w))


def halfspace_obj(name, point, normal, size=200.0):
    """Big box on the +normal side of a plane."""
    n = Vector(normal).normalized()
    t = n.orthogonal().normalized()
    b = n.cross(t)
    P = Vector(point)
    poly = [(-size, -size), (size, -size), (size, size), (-size, size)]
    return prism_obj(name, poly, lambda u, v, w: tuple(P + t * u + b * v + n * (size * w)))


def frame_prism(name, poly, P, T, U, N, w0, w1, max_seg=None):
    """Flat piece: 2D poly in the (T, U) plane at P, from w0 to w1 along N."""
    P, T, U, N = Vector(P), Vector(T), Vector(U), Vector(N)
    return prism_obj(name, poly, lambda u, v, w: tuple(P + T * u + U * v + N * (w0 + (w1 - w0) * w)),
                     max_seg=max_seg)


def frame_matrix(P, T, U, N):
    M = Matrix.Identity(4)
    for i, vec in enumerate((T, U, N)):
        for r in range(3):
            M[r][i] = vec[r]
    for r in range(3):
        M[r][3] = P[r]
    return M


def transformed_copy(ob, M, name):
    cp = duplicate(ob, name)
    cp.data.transform(M)
    cp.data.update()
    return cp


def kit_letters():
    """Name letters as flat inlay pieces + matching pockets on the cone of the base."""
    font_path = find_font()

    def glyphs(offset):
        cu = bpy.data.curves.new("kt", "FONT")
        cu.body = TEXT
        if font_path:
            cu.font = bpy.data.fonts.get(os.path.basename(font_path)) or bpy.data.fonts.load(font_path)
        cu.size = 10.0
        cu.space_character = TEXT_SPACING
        cu.extrude = 0.5
        cu.offset = offset
        cu.resolution_u = 6
        cu.fill_mode = "BOTH"
        ob = bpy.data.objects.new("kt", cu)
        WORK.objects.link(ob)
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(ob)
        bpy.data.curves.remove(cu)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bpy.data.meshes.remove(me)
        islands, seen = [], set()
        for f in bm.faces:
            if f.index in seen:
                continue
            stack, faces = [f], []
            seen.add(f.index)
            while stack:
                g = stack.pop()
                faces.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if h.index not in seen:
                            seen.add(h.index)
                            stack.append(h)
            vs = {v for g in faces for v in g.verts}
            islands.append((sum(v.co.x for v in vs) / len(vs), faces))
        # letters with holes (A, R, O ...) are ONE island because inner and outer walls share caps
        islands.sort(key=lambda t: t[0])
        out = []
        for cxl, faces in islands:
            bm2 = bmesh.new()
            vmap = {}
            for g in faces:
                vv = []
                for v in g.verts:
                    if v not in vmap:
                        vmap[v] = bm2.verts.new(v.co)
                    vv.append(vmap[v])
                bm2.faces.new(vv)
            out.append(bm2)
        allx = [v.co.x for v in bm.verts]
        ally = [v.co.y for v in bm.verts]
        bm.free()
        return out, (min(allx), max(allx), min(ally), max(ally))

    base_g, (x0, x1, y0, y1) = glyphs(0.0)
    sc = min(TEXT_CAP_H / (y1 - y0), TEXT_MAX_W / (x1 - x0))
    # Blender's text "offset" is not watertight for every letter, so pockets are made by
    # sweeping the letter itself 0.1 mm in 8 directions (a safe way to grow a shape)
    pocket_g = [g.copy() for g in base_g]
    xc, yc = 0.5 * (x0 + x1), 0.5 * (y0 + y1)
    r_mid = r_base(TEXT_Z)
    letters, pockets = [], []
    for i, (bg, pg) in enumerate(zip(base_g, pocket_g)):
        gx = sum(v.co.x for v in bg.verts) / len(bg.verts)
        th = -math.pi / 2 + (gx - xc) * sc / r_mid
        R = Vector((math.cos(th), math.sin(th), 0.0))
        N = (R + Vector((0, 0, (BASE_R_BOTTOM - BASE_R_TOP) / BASE_H))).normalized()
        T = Vector((-math.sin(th), math.cos(th), 0.0))
        U = N.cross(T).normalized()
        P = R * r_base(TEXT_Z) + Vector((0, 0, TEXT_Z))
        M = frame_matrix(P, T, U, N)
        for bmg, store, (w0, w1) in ((bg, letters, (-LETTER_DEPTH, LETTER_PROUD)),
                                    (pg, pockets, (-LETTER_DEPTH, 3.0))):
            for v in bmg.verts:
                q = (v.co.z + 0.5)                      # 0..1 through the depth
                v.co = Vector(((v.co.x - gx) * sc, (v.co.y - yc) * sc, w0 + (w1 - w0) * q))
            bmesh.ops.recalc_face_normals(bmg, faces=bmg.faces)
            me = bpy.data.meshes.new(f"glyph{i}")
            bmg.to_mesh(me)
            bmg.free()
            ob = bpy.data.objects.new(f"glyph{i}", me)
            WORK.objects.link(ob)
            if store is pockets:
                grown = duplicate(ob, f"pocket{i}")
                for k in range(8):
                    a = 2 * math.pi * k / 8
                    sh = duplicate(ob, "sh")
                    sh.data.transform(Matrix.Translation((CL_INLAY * math.cos(a), CL_INLAY * math.sin(a), 0)))
                    boolean(grown, sh, "UNION")
                    delete(sh)
                delete(ob)
                ob = grown
            flat = duplicate(ob, f"glyph{i}_flat")
            ob.data.transform(M)
            store.append((ob, flat, M))
    return letters, pockets


def tile_frame_on_torso(wrap, s, z, ref_off):
    """Point and frame on the torso surface (offset ref_off) at arc length s, height z."""
    fn = wrap.mapper(ref_off, ref_off)
    P = Vector(fn(s, z, 0))
    T = (Vector(fn(s + 0.05, z, 0)) - Vector(fn(s - 0.05, z, 0))).normalized()
    Uz = Vector(fn(s, z + 0.05, 0)) - Vector(fn(s, z - 0.05, 0))
    U = (Uz - Uz.dot(T) * T).normalized()
    N = T.cross(U)
    _, cx, cy, *_ = wrap.f.at(z)
    if N.dot(P - Vector((cx, cy, z))) < 0:                # make N point outwards
        T = -T
        N = T.cross(U)
    return P, T, U, N


def kit_diamond_tiles():
    """Same diamond layout as the 4-colour version, as flat tiles + pockets."""
    big_v = poly_offset_convex(vneck_poly(), VNECK_TRIM_W + 0.6)
    hw, hh = DIAMOND_W / 2 - DIAMOND_GAP, DIAMOND_H / 2 - DIAMOND_GAP
    z_first = HEM_Z[1] + DIAMOND_H / 2 + 0.35
    tiles = []
    for side in ("front", "back"):
        wrap = Wrap(TORSO_FIELD, side)
        for j in range(DIAMOND_ROWS):
            zc = z_first + j * DIAMOND_H
            if side == "back" and zc + hh > DIAMOND_BACK_MAX_Z:
                continue
            s_max = 0.8 * min(wrap.quarter(zc - hh), wrap.quarter(zc + hh), wrap.quarter(zc))
            for i in range(-3, 4):
                sc = i * DIAMOND_W
                if abs(sc) + hw > s_max:
                    continue
                dia = [(sc, zc - hh), (sc + hw, zc), (sc, zc + hh), (sc - hw, zc)]
                if side == "front" and convex_overlap(dia, big_v):
                    continue
                P, T, U, N = tile_frame_on_torso(wrap, sc, zc, VEST_PROUD)
                local = [(0.0, -hh), (hw, 0.0), (0.0, hh), (-hw, 0.0)]
                tiles.append((local, P, T, U, N))
    return tiles


def pack_on_plate(objs):
    """Shelf-pack objects (already lying in print orientation) on a BED x BED plate."""
    items = []
    for ob in objs:
        xs = [v.co.x for v in ob.data.vertices]
        ys = [v.co.y for v in ob.data.vertices]
        zs = [v.co.z for v in ob.data.vertices]
        ob.data.transform(Matrix.Translation((-min(xs), -min(ys), -min(zs))))
        items.append((ob, max(xs) - min(xs), max(ys) - min(ys)))
    items.sort(key=lambda t: -t[2])
    x = y = row_h = 0.0
    for ob, w, h in items:
        if x + w > BED and x > 0:
            x, y, row_h = 0.0, y + row_h + KIT_GAP, 0.0
        ob.data.transform(Matrix.Translation((x, y, 0.0)))
        ob.data.update()
        x += w + KIT_GAP
        row_h = max(row_h, h)
    return y + row_h <= BED


def to_print(ob, M=None):
    """Rotate a copy into print orientation (min z = 0 later in pack_on_plate)."""
    cp = duplicate(ob, ob.name + "_print")
    if M is not None:
        cp.data.transform(M)
    return cp


def build_kit():
    log("Snap kit: building parts ...")
    parts = []   # (name, slot, assembled_obj, print_obj, explode_vector)

    # --- base + 2 pegs + letter pockets -------------------------------------
    base = build_base()
    pegs = [d_peg(f"basepeg{sx}", sx * LEG_X, -0.8, BASE_H - 0.5, BASE_H + 2.4, 1.3) for sx in (1, -1)]
    base = union_all("K_base", [base] + pegs)
    letters, pockets = kit_letters()
    for ob, flat, M in pockets:
        boolean(base, ob, "DIFFERENCE")
        delete(ob)
        delete(flat)
    parts.append(("base", R("base"), base, to_print(base), Vector((0, 0, -14))))
    for i, (ob, flat, M) in enumerate(letters):
        ob.name = f"K_letter_{i + 1}_{TEXT[i] if i < len(TEXT) else ''}"
        Rv = Vector((M[0][2], M[1][2], 0)).normalized()
        parts.append((f"letter_{i + 1}", R("text"), ob, flat, Rv * 6 + Vector((0, 0, -14))))

    # --- feet --------------------------------------------------------------
    for sx in (1, -1):
        foot = loft_obj(f"foot{sx}", loft_samples(with_cx(FOOT_KEYS, sx * LEG_X), 4), nu=64)
        clip = box_obj("fclip", -40, 40, -40, 40, BASE_H, 15.2)
        boolean(foot, clip, "INTERSECT")
        delete(clip)
        sock = d_peg("fsock", sx * LEG_X, -0.8, BASE_H - 1, BASE_H + 2.4 + PEG_EXTRA, 1.3, CL_PEG)
        boolean(foot, sock, "DIFFERENCE")
        delete(sock)
        top = d_peg("ftop", sx * LEG_X, 0.2, 14.7, 18.2, 1.3)
        foot = union_all(f"K_foot_{'L' if sx > 0 else 'R'}", [foot, top])
        parts.append((f"foot_{'L' if sx > 0 else 'R'}", R("shoes"), foot, to_print(foot), Vector((sx * 3, 0, -9))))

    # --- jeans ---------------------------------------------------------------
    jeans = build_jeans()
    clip = box_obj("jclip", -40, 40, -40, 40, 0, 51.5)
    boolean(jeans, clip, "INTERSECT")
    delete(clip)
    for sx in (1, -1):
        sock = d_peg("lsock", sx * LEG_X, 0.2, 14.0, 18.2 + PEG_EXTRA, 1.3, CL_PEG)
        boolean(jeans, sock, "DIFFERENCE")
        delete(sock)
    jpeg = d_peg("jpeg", 0, 0.2, 50.5, 55.5, 2.2)
    jeans = union_all("K_jeans", [jeans, jpeg])
    parts.append(("jeans", R("pants"), jeans, to_print(jeans), Vector((0, 0, -4))))

    # --- torso (vest, hem, trim) with sockets and inlay pockets --------------
    torso = union_all("K_torso", [build_torso_core()] + ([build_vest()] if HAS_VEST else []))
    sock = d_peg("tsock", 0, 0.2, 50.0, 55.5 + PEG_EXTRA, 2.2, CL_PEG)
    boolean(torso, sock, "DIFFERENCE")
    delete(sock)
    npeg = d_peg("npeg", 0, 0.2, 78.8, 83.0, 1.6)
    torso = union_all("K_torso", [torso, npeg])
    shoulder = (0.2, 74.6)                       # (y, z) of the arm pegs
    for sx in (1, -1):
        s0 = tear_peg("asock", shoulder[0], shoulder[1], sx * 11.8, sx * (6.6 - PEG_EXTRA), 1.25, CL_PEG)
        boolean(torso, s0, "DIFFERENCE")
        delete(s0)
    # argyle + V-neck inlays
    inlays = []
    for k, (local, P, T, U, N) in enumerate(kit_diamond_tiles() if PATTERN == "argyle" else []):
        pocket = frame_prism("dpock", poly_offset_convex(local, CL_INLAY), P, T, U, N, -INLAY_DEPTH, 3.0)
        boolean(torso, pocket, "DIFFERENCE")
        delete(pocket)
        tile = frame_prism(f"K_diamond_{k + 1}", local, P, T, U, N, -INLAY_DEPTH, INLAY_PROUD)
        flat = frame_prism(f"K_diamond_{k + 1}_flat", local, (0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1),
                           -INLAY_DEPTH, INLAY_PROUD)
        inlays.append((f"diamond_{k + 1}", tile, flat, N))
    vtop = 78.0
    if not HAS_VEST:
        vtop = None
    if vtop is not None:            # V-neck undershirt piece (only when there is a vest)
        vhalf = VNECK_HALF_W * (vtop - VNECK_APEX_Z) / (VNECK_TOP_Z - VNECK_APEX_Z)
        vlocal = [(-vhalf, vtop), (0.0, VNECK_APEX_Z), (vhalf, vtop)]
        _, _, vcy, _, vry, _ = TORSO_FIELD.at(72.0)
        VP = (0.0, vcy - vry, 0.0)
        VT, VU, VN = (1, 0, 0), (0, 0, 1), (0, -1, 0)
        pocket = frame_prism("vpock", poly_offset_convex(vlocal, CL_INLAY), VP, VT, VU, VN, -0.6, 3.0)
        boolean(torso, pocket, "DIFFERENCE")
        delete(pocket)
        vt = frame_prism("K_vneck", vlocal, VP, VT, VU, VN, -0.6, 0.3)
        vflat = frame_prism("K_vneck_flat", vlocal, (0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1), -0.6, 0.3)
        inlays.append(("vneck", vt, vflat, Vector(VN), R("shirt")))
    parts.append(("torso", R("vest") if HAS_VEST else R("shirt"), torso, to_print(torso), Vector((0, 0, 0))))
    for name, tile, flat, N, *slot in inlays:
        parts.append((name, slot[0] if slot else R("pattern"), tile, flat, Vector(N) * 7))

    # --- arms + hands -----------------------------------------------------------
    cut_torso = loft_obj("armcut", torso_samples(VEST_PROUD + 0.1))
    end = Vector(ARM_KEYS[-1][:3])
    end_t = (Vector(ARM_KEYS[-1][:3]) - Vector(ARM_KEYS[-2][:3])).normalized()
    for sx in (1, -1):
        keys = ARM_KEYS if sx > 0 else mirror_x(ARM_KEYS)
        arm = sweep_obj(f"arm{sx}", keys, per_seg=8)
        boolean(arm, cut_torso, "DIFFERENCE")
        e = Vector((sx * end.x, end.y, end.z))
        t = Vector((sx * end_t.x, end_t.y, end_t.z))
        hs = halfspace_obj("armend", e, t)
        boolean(arm, hs, "DIFFERENCE")
        delete(hs)
        apeg = tear_peg("apeg", shoulder[0], shoulder[1], sx * 11.4, sx * 6.6, 1.25)
        arm = union_all(f"K_arm_{'L' if sx > 0 else 'R'}", [arm, apeg])
        # wrist socket: rounded-rectangle hole along the sleeve axis
        wpoly = [(1.0 * ux, 1.1 * uy) for ux, uy in (superellipse(2 * math.pi * k / 32, 4) for k in range(32))]
        wsock_poly = [(x + math.copysign(CL_PEG, x), y + math.copysign(CL_PEG, y)) for x, y in wpoly]
        side = Vector((0, 1, 0))
        bn = t.cross(side).normalized()
        wsock = frame_prism("wsock", wsock_poly, e, side, bn, t, -(3.5 + PEG_EXTRA), 0.5)
        boolean(arm, wsock, "DIFFERENCE")
        delete(wsock)
        # print upright on the sleeve end: rotate the sleeve axis onto -Z
        Mr = t.rotation_difference(Vector((0, 0, -1))).to_matrix().to_4x4()
        parts.append((f"arm_{'L' if sx > 0 else 'R'}", R("sleeves"), arm, to_print(arm, Mr), Vector((sx * 10, 0, 2))))
        # hand: C + stub cut at the sleeve end, plus a flat-sided peg going up the sleeve
        hand = hand_parts(sx)
        hs2 = halfspace_obj("handcut", e, -t)
        boolean(hand, hs2, "DIFFERENCE")
        delete(hs2)
        hpeg = frame_prism("hpeg", wpoly, e, side, bn, t, -3.5, 0.6)
        hand = union_all(f"K_hand_{'L' if sx > 0 else 'R'}", [hand, hpeg])
        Mh = Matrix.Rotation(math.radians(90), 4, "X")          # lie flat (C on the bed)
        parts.append((f"hand_{'L' if sx > 0 else 'R'}", R("skin"), hand, to_print(hand, Mh),
                      Vector((sx * 16, 0, -6))))
    delete(cut_torso)

    # --- head (with neck) --------------------------------------------------------
    head = loft_obj("khead", head_samples(0.0), nu=128)
    nose = ellipsoid_obj("knose", *NOSE)
    neck = build_neck()
    head = union_all("K_head", [head, nose, neck])
    for cutter in (loft_obj("hcut", torso_samples(0.1)), box_obj("htop", -40, 40, -40, 40, HEAD_FLAT_Z, 200)):
        boolean(head, cutter, "DIFFERENCE")
        delete(cutter)
    dark, hl = face_mark_prisms()
    boolean(dark, hl, "DIFFERENCE")
    delete(hl)
    shell = loft_obj("gout", head_samples(1.0), nu=128)
    inner = loft_obj("gin", head_samples(-GROOVE_DEPTH), nu=128)
    boolean(shell, inner, "DIFFERENCE")
    delete(inner)
    boolean(dark, shell, "INTERSECT")
    delete(shell)
    boolean(head, dark, "DIFFERENCE")
    delete(dark)
    hsock = d_peg("hsock", 0, 0.2, 78.0, 83.0 + PEG_EXTRA, 1.6, CL_PEG)
    boolean(head, hsock, "DIFFERENCE")
    delete(hsock)
    parts.append(("head", R("skin"), head, to_print(head, Matrix.Rotation(math.pi, 4, "X")), Vector((0, 0, 14))))

    # --- hair (a shell that slides over the head) ----------------------------------
    hair = build_hair()
    cav = [loft_obj("cav_head", head_samples(0.15), nu=128),
           box_obj("cav_flat", -40, 40, -40, 40, HEAD_FLAT_Z + 0.15, 200)]
    boolean(cav[0], cav[1], "DIFFERENCE")
    delete(cav[1])
    mx = max(k[3] for k in head_keys(0.15))
    my = max(k[4] for k in head_keys(0.15))
    tube = loft_obj("cav_tube", [(60.0, 0, 0, mx, my, 2.3), (99.0, 0, 0, mx, my, 2.3)])
    tz = loft_obj("cav_torso", [(60.0, 0, 0.2, 10.6 + VEST_PROUD + 0.3, 6.0 + VEST_PROUD + 0.3, 2.4),
                                (84.0, 0, 0.2, 10.6 + VEST_PROUD + 0.3, 6.0 + VEST_PROUD + 0.3, 2.4)])
    sides = []
    for sx in (1, -1):                       # 45 degree underside: prints without support
        hs = halfspace_obj(f"sidehs{sx}", (sx * HAIR_SIDE_CUT[0], 0, HAIR_SIDE_CUT[1]), (sx, 0, -1))
        bx = box_obj(f"side{sx}", min(sx * HAIR_SIDE_CUT[0], sx * 40), max(sx * HAIR_SIDE_CUT[0], sx * 40),
                     -40, 40, 0, 120)
        boolean(bx, hs, "INTERSECT")
        delete(hs)
        sides.append(bx)
    groove = band_sweep("groove", BAND_KIT[0] - CL_PEG, 3.0, BAND_WIDTH / 2 + CL_PEG, sink_ends=False) if HAS_HEADBAND else None
    for cutter in [cav[0], tube, tz] + sides + ([groove] if groove else []):
        boolean(hair, cutter, "DIFFERENCE")
    hair.name = "K_hair"
    clean_mesh(hair)
    parts.append(("hair", R("hair"), hair, to_print(hair), Vector((0, 0, 26))))

    # --- headband (a flat C ring that clips into its groove) -----------------------
    if HAS_HEADBAND:
        band = band_sweep("K_headband", BAND_KIT[0], BAND_KIT[1], BAND_WIDTH / 2, sink_ends=False)
        boolean(band, cav[0], "DIFFERENCE")
        _, plane_n, _ = band_hits()
        Mb = plane_n.rotation_difference(Vector((0, 0, 1))).to_matrix().to_4x4()
        parts.append(("headband", R("headband"), band, to_print(band, Mb), Vector((0, -4, 36))))
    for cutter in [cav[0], tube, tz] + sides + ([groove] if groove else []):
        delete(cutter)
    return parts


def build_fit_test():
    """Small coupon: try the peg fits and one inlay before printing the whole kit."""
    block = box_obj("FT_block", -14, 14, -6, 6, 0, 8)
    cutters = [d_peg("c1", -8, 0, 4.0, 9, 1.3, CL_PEG),
               d_peg("c2", 0, 0, 4.0, 9, 2.2, CL_PEG),
               tear_peg("c3", 0, 4.0, 14.5, 9.0, 1.25, CL_PEG)]
    hw, hh = DIAMOND_W / 2 - DIAMOND_GAP, DIAMOND_H / 2 - DIAMOND_GAP
    dia = [(0.0, -hh), (hw, 0.0), (0.0, hh), (-hw, 0.0)]
    cutters.append(frame_prism("c4", poly_offset_convex(dia, CL_INLAY), (8.5, 0, 8), (0, 1, 0), (-1, 0, 0),
                               (0, 0, 1), -INLAY_DEPTH, 3))
    for c in cutters:
        boolean(block, c, "DIFFERENCE")
        delete(c)
    pieces = [block,
              d_peg("FT_peg_small", 0, 0, 0, 7, 1.3),
              d_peg("FT_peg_big", 0, 0, 0, 7, 2.2),
              to_print(tear_peg("FT_peg_tear", 0, 0, 0, 7, 1.25), Matrix.Rotation(math.radians(-90), 4, "Y")),
              frame_prism("FT_diamond", dia, (0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1), -INLAY_DEPTH, INLAY_PROUD)]
    return pieces


# per-part slicer settings (Orca/Bambu read these from model_settings.config)
KIT_OBJECT_SETTINGS = {
    "K_hair": {"enable_support": "1", "support_type": "tree(auto)"},   # tips of the side locks
}


def write_plate_3mf(path, objs, hexcol, title):
    """Single-colour 3MF: every part is its own object on one plate, filament = this colour."""
    U = lambda: str(uuid.uuid4())
    res, items, cfg = [], [], []
    for i, ob in enumerate(objs):
        verts, tris = tri_data(ob)
        vx = "".join(f'<vertex x="{x:.4f}" y="{y:.4f}" z="{z:.4f}"/>' for x, y, z in verts)
        tx = "".join(f'<triangle v1="{a}" v2="{b}" v3="{c}"/>' for a, b, c in tris)
        nm = ob.name.split(".")[0]
        res.append(f'  <object id="{i + 1}" p:UUID="{U()}" type="model" name="{nm}">\n'
                   f'   <mesh><vertices>{vx}</vertices><triangles>{tx}</triangles></mesh>\n  </object>\n')
        items.append(f'  <item objectid="{i + 1}" p:UUID="{U()}" transform="1 0 0 0 1 0 0 0 1 13 13 0" printable="1"/>\n')
        extra = "".join(f'    <metadata key="{k}" value="{v}"/>\n' for k, v in KIT_OBJECT_SETTINGS.get(
            nm, {}).items())
        cfg.append(f'  <object id="{i + 1}">\n    <metadata key="name" value="{nm}"/>\n'
                   f'    <metadata key="extruder" value="1"/>\n{extra}  </object>\n')
    ns = ('xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" '
          'xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" '
          'xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06"')
    model = (f'<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" {ns} '
             f'requiredextensions="p">\n <metadata name="Application">BambuStudio-01.09.00.00</metadata>\n'
             f' <metadata name="BambuStudio:3mfVersion">1</metadata>\n <metadata name="Title">{title}</metadata>\n'
             f' <resources>\n' + "".join(res) + f' </resources>\n <build p:UUID="{U()}">\n' + "".join(items)
             + ' </build>\n</model>\n')
    plate = "".join(f'    <model_instance>\n      <metadata key="object_id" value="{i + 1}"/>\n'
                    f'      <metadata key="instance_id" value="0"/>\n'
                    f'      <metadata key="identify_id" value="{200 + i}"/>\n    </model_instance>\n'
                    for i in range(len(objs)))
    config = ('<?xml version="1.0" encoding="UTF-8"?>\n<config>\n' + "".join(cfg)
              + '  <plate>\n    <metadata key="plater_id" value="1"/>\n    <metadata key="plater_name" value=""/>\n'
              + '    <metadata key="locked" value="false"/>\n' + plate + '  </plate>\n</config>\n')
    ps = dict(PROJECT_SETTINGS)
    for key in ("filament_colour", "filament_settings_id", "filament_type", "filament_density"):
        ps[key] = ps[key][:1]
    ps["filament_colour"] = [hexcol]
    ps["enable_support"] = "0"          # kit parts are laid out to print without supports
    ps["layer_height"] = "0.16"
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", ('<?xml version="1.0" encoding="UTF-8"?>\n'
                   '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n'
                   ' <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n'
                   ' <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n'
                   ' <Default Extension="config" ContentType="application/xml"/>\n</Types>\n'))
        z.writestr("_rels/.rels", ('<?xml version="1.0" encoding="UTF-8"?>\n'
                   '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n'
                   ' <Relationship Target="/3D/3dmodel.model" Id="rel-1" '
                   'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n'))
        z.writestr("3D/3dmodel.model", model)
        z.writestr("Metadata/model_settings.config", config)
        z.writestr("Metadata/project_settings.config", json.dumps(ps, indent=4))


KIT_PARTS = []
if not KIT_SUPPORTED and "--no-kit" not in _user_args:
    rep("-" * 72)
    rep(f" SNAP KIT:          not available for the {SPEC['style']} style yet (4-colour file only)")
if DO_KIT:
    os.makedirs(KIT_DIR, exist_ok=True)
    KIT_PARTS = build_kit()
    rep("-" * 72)
    rep(" SNAP KIT (print each colour separately, then assemble)")
    kit_ok = True
    for name, slot, asm, prn, ex in KIT_PARTS:
        clean_mesh(asm)
        clean_mesh(prn)
        s1 = mesh_stats(prn)
        ok = (s1["non_manifold_edges"] == 0 and s1["flipped_edges"] == 0 and s1["volume"] > 0
              and s1["inward_shells"] == 0)
        kit_ok &= ok
        if not ok:
            rep(f"   CHECK {name}: nonman {s1['non_manifold_edges']} flip {s1['flipped_edges']} vol {s1['volume']:.1f}")
    # assembled parts must not overlap (pegs have clearance, inlays sit in pockets)
    worst = (0.0, "")
    boxes = []
    for name, slot, asm, prn, ex in KIT_PARTS:
        vs = [v.co for v in asm.data.vertices]
        boxes.append((Vector([min(v[k] for v in vs) for k in range(3)]), Vector([max(v[k] for v in vs) for k in range(3)])))
    for i in range(len(KIT_PARTS)):
        for j in range(i + 1, len(KIT_PARTS)):
            (a0, a1), (b0, b1) = boxes[i], boxes[j]
            if any(a1[k] < b0[k] or b1[k] < a0[k] for k in range(3)):
                continue
            t = duplicate(KIT_PARTS[i][2], "_ov")
            boolean(t, KIT_PARTS[j][2], "INTERSECT")
            v = abs(mesh_stats(t)["volume"]) if len(t.data.vertices) else 0.0
            delete(t)
            if v > worst[0]:
                worst = (v, f"{KIT_PARTS[i][0]} / {KIT_PARTS[j][0]}")
    kit_ok &= worst[0] < 0.5
    files = []
    for slot, (sname, hexcol) in enumerate(SLOTS):
        objs = [prn for name, sl, asm, prn, ex in KIT_PARTS if sl == slot]
        for ob in objs:
            ob.name = ob.name.replace("_print", "").replace("_flat", "")
        fits = pack_on_plate(objs)
        colour = sname.split("_", 1)[1]
        if not objs:
            continue
        path = os.path.join(KIT_DIR, f"{_slug}_kit_{slot + 1}_{colour}.3mf")
        write_plate_3mf(path, objs, hexcol, f"{NAME.title()} kit - {colour}")
        files.append(path)
        rep(f"   plate {slot + 1} {colour:<11} {len(objs):>2} parts  {'fits' if fits else 'TOO BIG FOR ONE PLATE'}"
            f"  -> {os.path.basename(path)}")
        kit_ok &= fits
    ft = build_fit_test()
    pack_on_plate(ft)
    write_plate_3mf(os.path.join(KIT_DIR, f"{_slug}_kit_0_fit_test.3mf"), ft, SLOTS[0][1], f"{NAME.title()} kit - fit test")
    for ob in ft:
        delete(ob)
    rep(f"   parts watertight: {'yes' if kit_ok else 'CHECK'};  worst overlap when assembled: "
        f"{worst[0]:.3f} mm3 ({worst[1] or '-'})")
    rep(f"   clearances: pegs {CL_PEG} mm, inlays {CL_INLAY} mm (tune with {_slug}_kit_0_fit_test.3mf)")
    if PATTERN == "stripes":
        rep("   note: stripes are not inlays in the kit (the top prints in one colour)")
    rep(f" KIT RESULT:        {'PASS' if kit_ok else 'CHECK WARNINGS ABOVE'}")
    # keep the kit out of the 4-colour renders; it gets its own exploded render
    KIT_COL = bpy.data.collections.new("Claire_snap_kit")
    SCENE.collection.children.link(KIT_COL)
    for name, slot, asm, prn, ex in KIT_PARTS:
        for ob in (asm, prn):
            WORK.objects.unlink(ob)
            KIT_COL.objects.link(ob)
        asm.data.materials.clear()
        asm.data.materials.append(SLOT_OBJS[slot].data.materials[0])
        prn.hide_render = True
        prn.hide_set(True)
        asm.hide_render = True


# ---- cameras, lights, renders -------------------------------------------------
def add_sun(name, rot_deg, strength):
    ld = bpy.data.lights.new(name, "SUN")
    ld.energy = strength
    ld.angle = math.radians(8)
    lo = bpy.data.objects.new(name, ld)
    lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    SCENE.collection.objects.link(lo)


def add_camera(name, direction, target, scale):
    cd = bpy.data.cameras.new(name)
    cd.type = "ORTHO"
    cd.ortho_scale = scale
    cd.clip_end = 2000
    co = bpy.data.objects.new(name, cd)
    d = Vector(direction).normalized()
    co.location = Vector(target) + d * 400.0
    co.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    SCENE.collection.objects.link(co)
    return co


world = bpy.data.worlds.new("World")
if bpy.app.version < (5, 0, 0):
    world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.9, 0.9, 0.9, 1.0)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.55
SCENE.world = world
add_sun("Key", (50, 0, -35), 2.6)
add_sun("Fill", (65, 0, 140), 0.9)
add_sun("Rim", (-60, 0, 0), 0.7)

mid_z = (mins.z + maxs.z) / 2
cams = [
    ("front", (0, -1, 0), (0, 0, mid_z), 122),
    ("back", (0, 1, 0), (0, 0, mid_z), 122),
    ("three_quarter", (-math.sin(math.radians(35)), -math.cos(math.radians(35)), 0.3), (0, 0, mid_z), 122),
    ("face_closeup", (0, -1, 0.08), (0, 0, 93.5), 40),
]
cam_objs = [(n, add_camera("Cam_" + n, d, t, s)) for n, d, t, s in cams]
SCENE.camera = cam_objs[0][1]

SCENE.render.engine = "CYCLES"
SCENE.cycles.device = "CPU"
SCENE.cycles.samples = 48
SCENE.cycles.use_denoising = True
SCENE.render.resolution_x = 960
SCENE.render.resolution_y = 1200
SCENE.render.film_transparent = False
SCENE.view_settings.view_transform = "Standard"
SCENE.render.image_settings.file_format = "PNG"

log("Saving .blend ...")
bpy.data.collections.remove(WORK)
bpy.ops.wm.save_as_mainfile(filepath=FILE_BLEND, check_existing=False)

if DO_RENDER:
    for n, co in cam_objs:
        SCENE.camera = co
        if n == "face_closeup":
            SCENE.render.resolution_x, SCENE.render.resolution_y = 960, 960
        SCENE.render.filepath = os.path.join(PREVIEW_DIR, f"{_slug}_{n}.png")
        log(f"Rendering {n} ...")
        bpy.ops.render.render(write_still=True)

if DO_RENDER and KIT_PARTS:
    for ob in SLOT_OBJS:
        ob.hide_render = True
    for name, slot, asm, prn, ex in KIT_PARTS:
        asm.hide_render = False
        asm.matrix_world = Matrix.Translation(ex)
        for p in asm.data.polygons:
            p.use_smooth = True
        if hasattr(asm.data, "set_sharp_from_angle"):
            asm.data.set_sharp_from_angle(angle=math.radians(35))
    co = add_camera("Cam_kit", (-math.sin(math.radians(35)), -math.cos(math.radians(35)), 0.3), (0, 0, 60), 150)
    SCENE.camera = co
    SCENE.render.resolution_x, SCENE.render.resolution_y = 960, 1200
    SCENE.render.filepath = os.path.join(PREVIEW_DIR, f"{_slug}_kit_exploded.png")
    log("Rendering kit_exploded ...")
    bpy.ops.render.render(write_still=True)

with open(FILE_REPORT, "w") as f:
    f.write("\n".join(report) + "\n")
log("Done.")
