# 3MF preservation and export playbook

3MF is a ZIP container, often holding `3D/3dmodel.model` with triangle meshes, resource metadata and a multipart assembly. Bambu Studio files may include `Metadata/model_settings.config` identifying part extruders. Preserve both object references and colour assignment metadata when adding parts.

## Inspect incoming left and right models

Record units, axes, object IDs, material `pid`/`pindex`, indexed triangle counts, connected components, bounding boxes and bottom Z. Measure *both* cord channels, mating plane, cap-seat gaps and their exact relative placement. Verify end orientation instead of blindly mirroring left and right.

## Sculpt without breaking mechanical fit

- Keep the original structural core intact; restrict new meshes to exterior and do not invade through-cord voids or clicker seats.
- If clipping existing dense geometry, directly preserve source 3MF indexed vertices. Welding coincident triangle coordinates via STL can make some complex meshes nonmanifold.
- Treat Boolean errors as blockers. A kernel can fail on the imported source yet still export only the cosmetic additions, unintentionally removing original channels.
- Prefer a robust Boolean kernel for production. Separate overlapping same-colour parts are an acceptable prototype only after confirming the target slicer creates one intended material union with no internal walls.
- Use named colour regions and no more than four active filaments. Multiple regions may reuse a filament.

## Delivery quality gate

1. Generate two separately importable assemblies: `motif-left.3mf` and `motif-right.3mf`.
2. Keep palette `basematerials` and slicer-specific extruder assignments consistent with mesh parts.
3. Run `python3 scripts/audit_3mf.py <file>.3mf --max-colours 4` on both sides.
4. Render actual exported 3MF triangles from top, bottom and two perspectives.
5. Slice with supports off on the intended device/profile. Verify no unsupported islands, unmerged overlapping regions, internal seams or blocked paracord passage.
6. Physically fit-test both sides with the existing keycaps and cord before production.
