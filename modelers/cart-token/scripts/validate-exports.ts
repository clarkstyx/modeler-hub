// Headless check: builds the presets and the edge cases, reads every export back the way a slicer
// would, decodes QR codes from the exported geometry with an independent reader, and writes
// out/*.3mf, out/*.stl, out/*.png and out/REPORT.md for a look in the slicer.
import { mkdirSync, writeFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { initKernel } from "../src/shared/kernel";
import { validateMesh } from "../src/shared/mesh";
import { DEFAULT_PARAMS, DEFAULT_SIDE, derive, type SideParams, type TokenParams } from "../src/core/params";
import { DESIGN_PRESETS, sampleLogo } from "../src/core/presets";
import { qrMatrix } from "../src/core/qr";
import { calibrationZip, generate, token3MF, tokenStl } from "../src/pipeline/generate";
import { bounds, decodeQr, matrixPicture, read3MF, readStl, renderFace, toPng, volumeOf } from "../test/helpers";

const side = (patch: Partial<SideParams>): SideParams => ({ ...DEFAULT_SIDE, ...patch });
const base: TokenParams = { ...DEFAULT_PARAMS, front: side({}), back: side({}) };
const preset = (i: number): TokenParams => ({ ...base, ...DESIGN_PRESETS[i].patch() });
const wide = { name: "wide", source: "svg" as const, layers: [{ hex: "#FFFFFF", rings: [[[0, 0], [1000, 0], [1000, 300], [0, 300]] as [number, number][]] }] };
const twoColour = { name: "two", source: "svg" as const, layers: [{ hex: "#E53935", rings: [[[0, 0], [20, 0], [20, 20], [0, 20]] as [number, number][]] }, { hex: "#FFD400", rings: [[[5, 5], [15, 5], [15, 15], [5, 15]] as [number, number][]] }] };

/** `blocked: true` marks a case that is meant to be refused. */
const CASES: Record<string, { params: TokenParams; blocked?: boolean }> = {
  "01-blank": { params: base },
  "02-classic": { params: preset(0) },
  "03-minimal": { params: preset(1) },
  "04-business-promo": { params: preset(2) },
  "05-personalized": { params: preset(3) },
  "06-custom-brand": { params: preset(4) },
  "07-logo-oversized-rectangle": { params: { ...base, front: side({ type: "logo", logo: wide }) } },
  "08-logo-oversized-circle": { params: { ...base, front: side({ type: "logo", logo: sampleLogo() }) } },
  "09-logo-rotated-moved": { params: { ...base, front: side({ type: "logo", logo: wide, rotation: 37, scale: 0.7, offsetX: 9, offsetY: -6 }) } },
  "10-qr-short": { params: { ...base, bodyColor: "#1A1A1A", front: side({ type: "qr", qrContent: "https://a.co/x", color: "#1A1A1A" }) } },
  "11-qr-long-facebook-forced": { params: { ...base, bodyColor: "#1A1A1A", front: side({ type: "qr", qrKind: "facebook", qrContent: "https://www.facebook.com/LetsMakeStudioCanada/posts/1234567890", color: "#1A1A1A", qrAllowSmall: true }) } },
  "12-qr-too-small-blocked": { params: { ...base, front: side({ type: "qr", qrKind: "facebook", qrContent: "https://www.facebook.com/LetsMakeStudioCanada/posts/1234567890", color: "#000000" }) }, blocked: true },
  "13-front-and-back": { params: { ...base, front: side({ type: "cart" }), back: side({ type: "qr", qrContent: "https://a.co/x", color: "#000000" }) } },
  "14-four-colours": { params: { ...base, bodyColor: "#1A1A1A", front: side({ type: "qr", qrContent: "https://a.co/x", color: "#1A1A1A" }), back: side({ type: "logo", logo: twoColour, logoColours: "original" }) } },
  "15-thinnest": { params: { ...base, coinPreset: "custom", thickness: 1.4, front: side({ type: "cart" }), back: side({ type: "text", text: "LM" }) } },
  "16-largest-hole": { params: { ...base, holeDiameter: 8.2 } },
  "17-loonie-2.00-test": { params: { ...preset(0), coinPreset: "loonie200", thickness: 2.0 } },
  "18-hole-too-big-blocked": { params: { ...base, holeDiameter: 9 }, blocked: true },
  "19-too-short-blocked": { params: { ...base, overallLength: 36 }, blocked: true },
};

await initKernel();
mkdirSync("out", { recursive: true });
const rows: string[] = [];
const qrRows: string[] = [];
let bad = 0;
const fail = (id: string, why: string) => { bad++; console.log(`  ✗ ${id}: ${why}`); };

for (const [id, { params, blocked }] of Object.entries(CASES)) {
  const r = generate(params);
  const errors = r.issues.filter((i) => i.severity === "error").map((i) => i.message);
  if (blocked) {
    if (r.exportable || !errors.length) fail(id, "should have been refused");
    console.log(`${id.padEnd(30)} refused as intended: ${errors[0]}`);
    rows.push(`| ${id} | refused, as intended | – | – | – | – | – | – | ${errors[0].replace(/\|/g, "/")} |`);
    continue;
  }
  if (errors.length) { fail(id, errors.join("; ")); continue; }
  const d = derive(params);
  const bytes = token3MF(r, params, id);
  writeFileSync(`out/${id}.3mf`, bytes);
  const stlBytes = tokenStl(r, id);
  writeFileSync(`out/${id}.stl`, stlBytes);

  // Read both files back and check them as a slicer would see them.
  const file = read3MF(bytes);
  const stl = readStl(stlBytes);
  const bb = bounds(file.parts.map((p) => p.mesh));
  const meshOk = file.parts.every((p) => validateMesh(p.name, p.mesh).ok) && validateMesh("stl", stl).ok;
  const sizeOk = Math.abs(bb.size[0] - params.coinDiameter) < 1e-5 && Math.abs(bb.size[1] - params.overallLength) < 1e-5 && Math.abs(bb.size[2] - params.thickness) < 1e-5 && bb.min[2] === 0;
  const volumeSum = file.parts.reduce((a, p) => a + volumeOf(p.mesh), 0);
  const fillOk = Math.abs(volumeSum - volumeOf(stl)) < 0.02;
  let reach = 0, above = 0;
  for (const p of file.parts) if (p.name !== "BODY") for (let i = 0; i < p.mesh.positions.length; i += 3) {
    reach = Math.max(reach, Math.hypot(p.mesh.positions[i], p.mesh.positions[i + 1]));
    above = Math.max(above, p.mesh.positions[i + 2] - bb.max[2]);
  }
  const containedOk = reach <= d.safeR + 1e-4 && above <= 0;
  if (!meshOk) fail(id, "a mesh is not watertight");
  if (!sizeOk) fail(id, `size ${bb.size.join(" × ")}`);
  if (!fillOk) fail(id, `parts add up to ${volumeSum.toFixed(3)} mm³, the solid is ${volumeOf(stl).toFixed(3)} mm³`);
  if (!containedOk) fail(id, `artwork reaches ${reach.toFixed(3)} mm (limit ${d.safeR}) or stands ${above} mm proud`);
  if (r.info.bodyPieces !== 1) fail(id, `body in ${r.info.bodyPieces} pieces`);
  if (r.info.maxOverlap > 0.01) fail(id, `parts overlap by ${r.info.maxOverlap} mm³`);
  const tris = file.parts.reduce((a, p) => a + p.mesh.indices.length / 3, 0);
  console.log(`${id.padEnd(30)} ${file.parts.length} parts, ${r.info.colours} colours, ${bb.size.map((v) => v.toFixed(2)).join(" × ")} mm, ${tris} triangles, ${r.elapsedMs} ms`);
  rows.push(`| ${id} | ${file.parts.map((p) => p.name).join(", ")} | ${r.info.colours} | ${bb.size.map((v) => v.toFixed(2)).join(" × ")} | ${meshOk ? "yes" : "NO"} | ${r.info.bodyPieces} | ${r.info.maxOverlap.toExponential(1)} | ${reach ? reach.toFixed(3) : "–"} | ${fillOk && containedOk && sizeOk ? "pass" : "FAIL"} |`);

  for (const face of ["front", "back"] as const) {
    const q = r.info[face].qr;
    if (!q) continue;
    const m = qrMatrix(q.text, params[face].qrLevel);
    const digital = decodeQr(matrixPicture(m.dark, m.size));
    const pic = renderFace(file.parts, face, params.thickness);
    writeFileSync(`out/${id}-${face}-from-3mf.png`, toPng(pic));
    const fromGeometry = decodeQr(pic);
    if (digital !== q.text) fail(id, `QR source does not decode (${digital})`);
    if (fromGeometry !== q.text) fail(id, `QR from the exported geometry reads ${JSON.stringify(fromGeometry)}`);
    qrRows.push(`| ${id} (${face}) | \`${q.text}\` | ${q.version} / ${q.level} / ${q.modules}×${q.modules} | ${q.moduleSize.toFixed(3)} mm | ${q.status} | ${digital === q.text ? "exact match" : "FAIL"} | ${fromGeometry === q.text ? "exact match" : "FAIL"} |`);
  }
}

// The three blank calibration tokens.
const cal = calibrationZip(base);
writeFileSync("out/cart-token-calibration.zip", cal);
const calFiles = unzipSync(cal);
const calRows: string[] = [];
for (const [name, data] of Object.entries(calFiles)) {
  if (name.endsWith(".3mf")) writeFileSync(`out/${name}`, data);
  if (!name.endsWith(".stl")) continue;
  writeFileSync(`out/${name}`, data);
  const mesh = readStl(data);
  const ok = validateMesh(name, mesh).ok;
  if (!ok) fail(name, "not watertight");
  const s = bounds([mesh]).size;
  calRows.push(`| ${name} | ${s[0].toFixed(2)} | ${s[2].toFixed(2)} | ${s[1].toFixed(2)} | ${ok ? "yes" : "NO"} | ${volumeOf(mesh).toFixed(1)} |`);
  console.log(`${name.padEnd(30)} ${s.map((v) => v.toFixed(2)).join(" × ")} mm`);
}

writeFileSync("out/REPORT.md", `# Cart token: export validation

Made by \`npm run validate\` on ${new Date().toISOString().slice(0, 10)}. Every row is read back from the written 3MF and STL files, not from the app's memory.

## Geometry

| Case | Parts | Colours | Size read back (mm) | All meshes watertight | Body pieces | Largest overlap (mm³) | Artwork reach (mm, limit ${derive(base).safeR}) | Size, fill and containment |
|---|---|---|---|---|---|---|---|---|
${rows.join("\n")}

"Watertight" means every edge is shared by exactly two triangles, wound the same way, with no zero-area triangles and a positive volume. "Fill" means the colour parts add up to exactly the plain solid, so there are no gaps and no doubled plastic.

## QR codes

| Case | Text in the code | Version / level / size | Square size | Status | Digital code decodes | Exported geometry decodes |
|---|---|---|---|---|---|---|
${qrRows.join("\n")}

"Exported geometry decodes" = the 3MF is unzipped, its triangles in the face plane are drawn straight on (orthographic, the back as seen with the token flipped over) and the picture is read with jsQR, a different library from the one that made the code. Pictures: \`out/*-from-3mf.png\`.

- Physical print test: **pending**. No token has been printed.
- Scan of a printed code with a phone: **pending**.
- Fit in a real shopping cart lock: **pending**.

## Calibration blanks

| File | Coin diameter | Thickness | Length | Watertight | Volume (mm³) |
|---|---|---|---|---|---|
${calRows.join("\n")}
`);
console.log(bad ? `\n${bad} problem(s)` : "\nall cases pass; files and REPORT.md are in out/");
if (bad) process.exit(1);
