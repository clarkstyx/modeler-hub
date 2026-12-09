# Highland Cow: case study and pitfalls

The reference model was a separate Argon/Gemini left/right Highland Cow grip, with four colours (ginger caramel, ivory, blossom pink, espresso). It had a boxy functional core, protruding muzzle, several near-identical noodle bangs, horns and a decorated rump. The user's required two paracord channels and clicker fit already worked and must be preserved.

An attractive AI-generated “Etsy plush” concept was **not** a truthful preview of the resultant 3MF. Actual triangle-based top and isometric 3MF renderings showed that the V2 was still blocky. Never hide that mismatch.

Specific construction findings:

1. Parse and reuse indexed geometry directly from the source 3MF rather than re-welding complex STLs.
2. Remove tiny disconnected original brown-shell artifacts, after verifying they are not mechanical features.
3. Use a topology-preserving VTK closed-surface clip at about Z=16.85 mm to shave the original left hair while keeping all source bores below Z=10 mm unchanged. These values are **specific to the 2026 Highland Cow**, not defaults for every model.
4. Build rounded attached orange fur, blunt ivory horns and puffy pink cheeks with broad-hull solids, and a rump side mass connected to Z=0.
5. Recompose into named colour-addressable parts: the left prototype used six geometric shells, the right five, with only four actual filament colours.
6. Render previews from the real 3MF triangles and audit mesh edge manifoldness.

**Critical failed approach:** OpenSCAD CGAL union against the dense imported cow STL raised `The given mesh is not closed! Unable to convert to CGAL_Nef_Polyhedron` and rendered only the new fur. It silently dropped the mechanical core and holes. Never deliver that output. Keep the original indexed core and add separately coloured shells only if the slicer safely unions them, or use a better Boolean kernel with explicit validation.

Next artistic objective: replace parallel pill-like hair strands with fewer irregular **flowing lobes** merged into one furry forehead. Integrate larger expressive eyes, muzzle and rump contours while leaving mechanical attachment features untouched.
