#!/usr/bin/env python3
"""Indexed-mesh and colour-count audit of multipart 3MF files (basematerials or m:colorgroup colours).

This is NOT a support-free slicer, fitting, mechanical-strength, or toy-safety test.
"""

import argparse
from collections import Counter
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
from zipfile import ZipFile, BadZipFile

NS = "{http://schemas.microsoft.com/3dmanufacturing/core/2015/02}"
# Colours come either as basematerials (Bambu Studio, Gemini's files) or as one m:colorgroup per
# colour (the Clicker Maker's own exports); both are read.
NS_M = "{http://schemas.microsoft.com/3dmanufacturing/material/2015/02}"


def audit(path: Path, max_colours: int):
    issues = []
    with ZipFile(path) as package:
        corrupt = package.testzip()
        if corrupt:
            raise ValueError(f"Corrupted ZIP entry: {corrupt}")
        models = [p for p in package.namelist() if p.startswith("3D/") and p.endswith(".model")]
        if not models:
            raise ValueError("Missing 3D model XML")
        root = ET.fromstring(package.read(models[0]))
    units = root.get("unit", "millimeter")
    if units != "millimeter":
        issues.append(f"Units are {units}, not millimeter")
    resources = root.find(f"{NS}resources")
    if resources is None:
        raise ValueError("Missing resource collection")
    # Palette keyed by (property group id, index), so an object's pid/pindex finds its colour.
    palette = {}
    for group in resources.findall(f"{NS}basematerials"):
        for i, base in enumerate(group.findall(f"{NS}base")):
            palette[(group.get("id"), i)] = (base.get("name"), base.get("displaycolor"))
    for group in resources.findall(f"{NS_M}colorgroup"):
        for i, col in enumerate(group.findall(f"{NS_M}color")):
            palette[(group.get("id"), i)] = (f"colorgroup {group.get('id')}", col.get("color"))
    print(f"FILE {path.name} | units={units} | palette={len(palette)}")
    for n, (name, colour) in enumerate(palette.values(), 1):
        print(f"  COLOUR {n}: {name} {colour}")
    active = set()
    part_count = 0
    for obj in resources.findall(f"{NS}object"):
        mesh = obj.find(f"{NS}mesh")
        if mesh is None:
            continue
        part_count += 1
        label = obj.get("name", f"part-{part_count}")
        vertices_container = mesh.find(f"{NS}vertices")
        triangles_container = mesh.find(f"{NS}triangles")
        if vertices_container is None or triangles_container is None:
            issues.append(f"{label}: missing vertices or triangles")
            continue
        vertices = [tuple(float(p.get(k)) for k in ("x", "y", "z")) for p in vertices_container]
        triangles = [tuple(int(t.get(k)) for k in ("v1", "v2", "v3")) for t in triangles_container]
        if not vertices or not triangles:
            issues.append(f"{label}: empty mesh")
            continue
        edge_counts = Counter()
        invalid = 0
        for a, b, c in triangles:
            if min((a,b,c)) < 0 or max((a,b,c)) >= len(vertices) or len({a,b,c}) < 3:
                invalid += 1
                continue
            for u, v in ((a,b),(b,c),(c,a)):
                edge_counts[tuple(sorted((u,v)))] += 1
        bad_edges = sum(v != 2 for v in edge_counts.values())
        zs = [p[2] for p in vertices]
        material_index = obj.get("pindex")
        if material_index is not None:
            key = (obj.get("pid"), int(material_index))
            if key not in palette:
                issues.append(f"{label}: invalid material {key}")
            else:
                # Count distinct colours, not groups: several groups may hold the same colour.
                active.add(palette[key][1].upper()[:7])
        print(f"  PART {label}: {len(vertices)} vertices, {len(triangles)} triangles, "
              f"Z={min(zs):.2f}..{max(zs):.2f}, bad-edges={bad_edges}, bad-triangles={invalid}")
        if bad_edges or invalid:
            issues.append(f"{label}: invalid indexed topology")
        if min(zs) < -0.001:
            issues.append(f"{label}: extends below Z=0")
    if part_count < 1:
        issues.append("No mesh objects found")
    if len(active) > max_colours:
        issues.append(f"{len(active)} assigned colours exceed limit {max_colours}")
    print(f"SUMMARY {part_count} parts, {len(active)} assigned colours, {len(issues)} issues")
    for issue in issues:
        print("  ISSUE",issue)
    if issues:
        return 1
    print("PASS structural mesh checks only; slicer, paracord fit and child safety unverified")
    return 0


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("file",type=Path)
    p.add_argument("--max-colours",type=int,default=4)
    args=p.parse_args()
    try:
        return audit(args.file,args.max_colours)
    except (OSError,ValueError,BadZipFile,ET.ParseError) as e:
        print("ERROR",e,file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
