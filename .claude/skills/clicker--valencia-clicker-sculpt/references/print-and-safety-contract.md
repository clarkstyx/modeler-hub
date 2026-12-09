# Print and child-touchable geometry contract

## Known Valencia defaults

| Factor | Target |
| --- | --- |
| Printers | Bambu Lab A1 Combo / Flashforge Creator 5 Pro / Anycubic Kobra X: use actual machine's profile |
| Nozzle / layer | 0.40 mm nozzle; 0.20 mm layers, sometimes 0.16 mm |
| Filaments | At most 4 colours; separately named coloured 3MF parts |
| Assembly | Left grip + existing customer-name initial/button blocks + right grip |
| Cord | Double continuous paracord channels through all mating modules |
| Mechanical fits | Copy exact current source seats, hole positions and clearances |
| Structural intent | Z=0 flat bed, support-free, no loose or dangling pieces |

**Measure, do not guess:** Some previous models had a ~30 × 17 mm module, but the user's *current* reference 3MF controls geometry. Never hardcode an unverified cap size or cord diameter.

## Soft sculpt and printability rules

1. Create large smooth masses and broad transition radii. Make triangle cat ears into rounded ear nubs, horns into compact curved forms with blunt tips, tails into attached reliefs and limbs into short connected lobes.
2. Prefer thick embedded roots; small knobs can still break under handling even when watertight.
3. Avoid genuinely unsupported undersides. For FDM, design visual separation with shallow recesses, supported embossing and tapered transitions instead of long overhangs.
4. Use around 0.8–1.2 mm minimum for decorative linework; critical roots and walls should be thicker based on physical testing.
5. Confirm continuous material beneath protrusions at every layer, bed-contact area, compatible tunnels and assembly fit in the *real sliced toolpath* with supports disabled.
6. Preserve smooth cord-hole edges, but do not silently modify the proven mechanical bore sizes or mating geometry.

## Child use is a separate safety gate

Small components, broken appendages, cord loops, brittle printed layers and rough seam burrs can cause choking, entanglement or cuts. Do not claim toddler suitability or certified toy safety without product-specific material, mechanical and regulatory assessment. Manifold 3MF geometry is not a safety certificate.
