# Original and 3D Cartoon styles: AI image-to-3D path (planned, not built)

Decided Dec 2026: these two styles need sculpted faces and hair that the shape engine cannot make,
so the 3D model comes from an AI image-to-3D service (Meshy, which Clark has used before), and our
own code does everything after that. **None of the "our code" steps below exist yet.** Until they
do, tell Clark the order needs this path and offer the Mini-doll version.

## Planned steps

1. **Model** — Clark (or a script with a Meshy API key, never committed) sends the front picture,
   plus the back if the service takes several views, and downloads a textured GLB.
2. **Import + scale** (to build) — Blender: import the GLB, stand it upright facing -Y, scale the
   figure to 98 mm tall, feet on z = 10.
3. **Colour split** (to build) — read the texture colour at every face, group the colours into at
   most 4 filaments (same weighting as `plan_slots()` in `build_figurine.py`: skin and hair kept),
   and cut the mesh into one watertight body per colour. Small specks (< 1 mm) join their neighbour.
4. **Make it printable** (to build) — merge and remesh to watertight, thicken anything under 1.2 mm
   (fingers, hair tips), check the feet sit flat.
5. **Base + name** — reuse `build_base()` and `build_text()` from `build_figurine.py`.
6. **Same checks and exports** as the shape engine: validation report, 4-colour 3MF with project
   settings, Orca slice test. A snap kit is not planned for this path (organic shapes don't split
   into peg-together parts cleanly).

## Things to check when it gets built

- The service's licence must allow selling prints and files made from its output.
- The customer's photo goes to a third party: say so on the order page before turning this on.
