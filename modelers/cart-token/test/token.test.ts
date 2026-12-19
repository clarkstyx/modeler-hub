import { beforeAll, describe, expect, it } from "vitest";
import { unzipSync } from "fflate";
import { initKernel } from "../src/shared/kernel";
import { validateMesh } from "../src/shared/mesh";
import { DEFAULT_PARAMS, DEFAULT_SIDE, LIMITS, derive, type LogoArt, type SideParams, type TokenParams } from "../src/core/params";
import { DESIGN_PRESETS, sampleLogo } from "../src/core/presets";
import { solveNeck, tokenOutline } from "../src/core/outline";
import { placeArtwork } from "../src/core/fit";
import { maskToRings } from "../src/core/trace";
import { qrMatrix, qrPayload, qrStatus } from "../src/core/qr";
import { parseRecipe, toRecipe } from "../src/core/recipe";
import { calibrationZip, generate, token3MF, tokenStl, tokenStlZip, type GenerateResult } from "../src/pipeline/generate";
import { readProjectFrom3MF } from "../src/export/threeMF";
import type { Ring } from "../src/core/types";
import { bounds, decodeQr, matrixPicture, mirrored, read3MF, readModules, readStl, renderFace, volumeOf } from "./helpers";

beforeAll(() => initKernel().then(() => undefined));
const side = (patch: Partial<SideParams> = {}): SideParams => ({ ...DEFAULT_SIDE, ...patch });
const P = (patch: Partial<TokenParams> = {}): TokenParams => ({ ...DEFAULT_PARAMS, front: side(), back: side(), ...patch });
const errorsOf = (r: GenerateResult) => r.issues.filter((i) => i.severity === "error").map((i) => i.message);
const warningsOf = (r: GenerateResult) => r.issues.filter((i) => i.severity === "warning").map((i) => i.message);
const names = (r: GenerateResult) => r.parts.map((p) => p.name);
const part = (r: GenerateResult, name: string) => r.parts.find((p) => p.name === name)!;
const logo = (rings: Ring[], name = "test"): LogoArt => ({ name, source: "svg", layers: [{ hex: "#123456", rings }] });
const rectRing = (w: number, h: number): Ring => [[0, 0], [w, 0], [w, h], [0, h]];

/** Every artwork part must be inside the safe circle, inside the token's thickness, and clear of the keyring hole. */
function expectContained(r: GenerateResult, p: TokenParams) {
  const d = derive(p);
  for (const part of r.parts) {
    if (part.name === "BODY") continue;
    const V = part.mesh.positions;
    let reach = 0, minZ = Infinity, maxZ = -Infinity, maxY = -Infinity;
    for (let i = 0; i < V.length; i += 3) {
      reach = Math.max(reach, Math.hypot(V[i], V[i + 1]));
      minZ = Math.min(minZ, V[i + 2]); maxZ = Math.max(maxZ, V[i + 2]); maxY = Math.max(maxY, V[i + 1]);
    }
    expect(reach, `${part.name} inside the safe circle`).toBeLessThanOrEqual(d.safeR + 1e-4);
    expect(minZ, `${part.name} not below the back face`).toBeGreaterThanOrEqual(-1e-9);
    expect(maxZ, `${part.name} not above the front face`).toBeLessThanOrEqual(p.thickness + 5e-7); // the kernel hands meshes back in 32-bit numbers (steps of about 0.0000002 mm)
    expect(maxY, `${part.name} clear of the keyring hole`).toBeLessThan(d.ringY - p.holeDiameter / 2);
  }
}

describe("outline", () => {
  const d = derive(DEFAULT_PARAMS);
  const neck = solveNeck(d.coinR, d.ringR, d.ringY, DEFAULT_PARAMS.neckWidth)!;
  const ring = tokenOutline(d.coinR, d.ringR, d.ringY, neck);

  it("is 52 mm long, 26.5 mm wide, mirrored left to right", () => {
    const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(52, 9);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(26.5, 9);
    const key = (x: number, y: number) => `${x.toFixed(9)},${y.toFixed(9)}`;
    const all = new Set(ring.map(([x, y]) => key(x, y)));
    for (const [x, y] of ring) expect(all.has(key(-x, y))).toBe(true);
  });

  it("has an 8 mm neck at its narrowest and no corner anywhere", () => {
    const neckPts = ring.filter(([x, y]) => x > 0 && y > 14 && y < 28);
    expect(2 * Math.min(...neckPts.map((p) => p[0]))).toBeCloseTo(8, 2);
    // The direction never jumps: every bend between neighbouring segments is small.
    let worst = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], c = ring[(i + 2) % ring.length];
      const t1 = Math.atan2(b[1] - a[1], b[0] - a[0]), t2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
      worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(t2 - t1), Math.cos(t2 - t1))));
    }
    expect((worst * 180) / Math.PI).toBeLessThan(4);
  });

  it("keeps the coin a true circle outside the neck", () => {
    const tangentY = (d.coinR * neck.fy) / (d.coinR + neck.rho);
    for (const [x, y] of ring) if (y < tangentY - 1e-9) expect(Math.hypot(x, y)).toBeCloseTo(d.coinR, 9);
  });

  it("refuses sizes that cannot make a neck", () => {
    expect(solveNeck(13.25, 6.5, 32.25, 13)).toBeNull();
    expect(solveNeck(13.25, 6.5, 32.25, 4)).not.toBeNull();
  });
});

describe("1 · default blank token", () => {
  it("is one watertight solid at the nominal loonie size with a through-hole", () => {
    const r = generate(P());
    expect(errorsOf(r)).toEqual([]);
    expect(names(r)).toEqual(["BODY"]);
    expect(r.info.bodyPieces).toBe(1);
    const b = bounds([r.parts[0].mesh]);
    expect(b.size[0]).toBeCloseTo(26.5, 6);
    expect(b.size[1]).toBeCloseTo(52, 6);
    expect(b.min[2]).toBe(0);
    expect(b.max[2]).toBeCloseTo(1.95, 9);
    // No plastic anywhere inside the hole: every vertex is at least the hole's radius from its axis.
    const V = r.parts[0].mesh.positions;
    for (let i = 0; i < V.length; i += 3) expect(Math.hypot(V[i], V[i + 1] - r.info.ringY)).toBeGreaterThan(2.75 - 1e-3);
    expect(r.info.ringWall).toBeCloseTo(3.75, 9);
    // Volume = flat area × thickness, less the two chamfers; the hole is really missing.
    expect(r.info.volume).toBeGreaterThan(1500);
    expect(r.info.volume).toBeLessThan(1560);
    expect(generate(P({ holeDiameter: 4 })).info.volume - r.info.volume).toBeCloseTo(Math.PI * (2.75 ** 2 - 2 ** 2) * 1.95, 0);
  });

  it("has a real 0.25 mm chamfer and none when set to 0", () => {
    const withC = generate(P()), noC = generate(P({ chamfer: 0 }));
    expect(errorsOf(noC)).toEqual([]);
    expect(noC.info.volume).toBeGreaterThan(withC.info.volume);
    const V = withC.parts[0].mesh.positions;
    let reachBottom = 0, reachMid = 0;
    for (let i = 0; i < V.length; i += 3) {
      if (V[i + 1] > 0) continue; // lower half of the coin only
      const reach = Math.hypot(V[i], V[i + 1]);
      if (V[i + 2] < 1e-9) reachBottom = Math.max(reachBottom, reach); else if (Math.abs(V[i + 2] - 0.25) < 1e-6) reachMid = Math.max(reachMid, reach);
    }
    expect(reachBottom).toBeCloseTo(13.0, 3);
    expect(reachMid).toBeCloseTo(13.25, 3);
  });
});

describe("2 · classic shopping cart icon", () => {
  it("is a flush white inlay in a purple body, centred on the coin", () => {
    const p = { ...P(), ...DESIGN_PRESETS[0].patch() };
    const r = generate(p);
    expect(errorsOf(r)).toEqual([]);
    expect(warningsOf(r)).toEqual([]);
    expect(names(r)).toEqual(["BODY", "FRONT_ICON"]);
    expect(part(r, "BODY").hex).toBe("#6A2DB8");
    expect(part(r, "FRONT_ICON").hex).toBe("#FFFFFF");
    const b = bounds([part(r, "FRONT_ICON").mesh]);
    expect(b.min[2]).toBeCloseTo(1.55, 9);
    expect(b.max[2]).toBeCloseTo(1.95, 9);
    expect((b.min[0] + b.max[0]) / 2).toBeCloseTo(0, 6);
    expect((b.min[1] + b.max[1]) / 2).toBeCloseTo(0, 6);
    expectContained(r, p);
    // Body + inlay add up to the plain token: no gap and no doubled plastic.
    expect(part(r, "BODY").volume + part(r, "FRONT_ICON").volume).toBeCloseTo(r.info.volume, 4);
    expect(r.info.maxOverlap).toBeLessThan(1e-6);
    expect(r.info.front.thinShare).toBeLessThan(0.02);
  });
});

describe("3–5 · logos are scaled to fit, never cropped", () => {
  it("an oversized wide rectangle keeps its shape with all four corners inside", () => {
    const p = P({ front: side({ type: "logo", logo: logo([rectRing(1000, 400)]), detail: 0 }) });
    const r = generate(p);
    expect(errorsOf(r)).toEqual([]);
    const b = bounds([part(r, "FRONT_ART").mesh]);
    expect(b.size[0] / b.size[1]).toBeCloseTo(2.5, 4);
    expect(Math.hypot(b.size[0] / 2, b.size[1] / 2)).toBeCloseTo(12.24, 2); // corners on the safe circle (12.25 less the logo's hair of room)
    expectContained(r, p);
    // Nothing was cut off: the inlay's area is the full rectangle's.
    expect(part(r, "FRONT_ART").volume).toBeCloseTo(b.size[0] * b.size[1] * 0.4, 3);
  });

  it("a square comes out at safe diameter / √2", () => {
    const r = generate(P({ front: side({ type: "logo", logo: logo([rectRing(5000, 5000)]), detail: 0 }) }));
    expect(bounds([part(r, "FRONT_ART").mesh]).size[0]).toBeCloseTo(24.5 / Math.SQRT2, 1);
    expect(r.info.maxSquare).toBeCloseTo(17.32, 2);
  });

  it("an oversized circle fills the safe circle exactly", () => {
    const p = P({ front: side({ type: "logo", logo: sampleLogo() }) });
    const r = generate(p);
    expect(errorsOf(r)).toEqual([]);
    expect(bounds([part(r, "FRONT_ART").mesh]).size[0]).toBeCloseTo(24.5, 1);
    expectContained(r, p);
  });

  it("a turned, moved and shrunk logo stays inside, and a move too far is pulled back", () => {
    for (const rotation of [0, 17, 45, 90, -133]) {
      const p = P({ front: side({ type: "logo", logo: logo([rectRing(30, 12)]), rotation, scale: 0.6, offsetX: 12, offsetY: -9 }) });
      const r = generate(p);
      expect(errorsOf(r)).toEqual([]);
      expect(r.info.front.clamped).toBe(true);
      expect(r.info.front.reach).toBeLessThanOrEqual(12.25 + 1e-4);
      expectContained(r, p);
    }
    const free = generate(P({ front: side({ type: "logo", logo: logo([rectRing(30, 12)]), scale: 0.4, offsetX: 2, offsetY: 1 }) }));
    expect(free.info.front.clamped).toBe(false);
    const c = bounds([part(free, "FRONT_ART").mesh]);
    expect((c.min[0] + c.max[0]) / 2).toBeCloseTo(2, 2);
    expect((c.min[1] + c.max[1]) / 2).toBeCloseTo(1, 2);
  });

  it("warns about artwork too thin to print and keeps SVG colours when asked", () => {
    const hairlines: Ring[] = [0, 1, 2, 3, 4].map((i) => [[0, i * 3], [40, i * 3], [40, i * 3 + 0.3], [0, i * 3 + 0.3]]);
    const thin = generate(P({ front: side({ type: "logo", logo: logo(hairlines), detail: 0 }) }));
    expect(warningsOf(thin).join(" ")).toMatch(/thinner than 0\.6 mm/);
    const two: LogoArt = { name: "two", source: "svg", layers: [{ hex: "#FF0000", rings: [rectRing(20, 20)] }, { hex: "#00FF00", rings: [[[5, 5], [15, 5], [15, 15], [5, 15]]] }] };
    const r = generate(P({ front: side({ type: "logo", logo: two, logoColours: "original" }) }));
    expect(errorsOf(r)).toEqual([]);
    expect(names(r)).toEqual(["BODY", "FRONT_ART_1_FF0000", "FRONT_ART_2_00FF00"]);
    expect(r.info.maxOverlap).toBeLessThan(1e-6);
    expect(r.info.colours).toBe(3);
  });

  it("placement maths: scale 1 touches the circle, bigger asks are capped", () => {
    const sq = placeArtwork([rectRing(10, 10)], 12.25, 1, 0, 0, 0)!;
    expect(sq.width).toBeCloseTo(17.324, 3);
    expect(placeArtwork([rectRing(10, 10)], 12.25, 5, 0, 0, 0)!.width).toBeCloseTo(17.324, 3);
    expect(placeArtwork([rectRing(10, 10)], 12.25, 1, 0, 3, 0)!.dx).toBeCloseTo(0, 5);
    expect(placeArtwork([], 12.25, 1, 0, 0, 0)).toBeNull();
  });

  it("traces a picture's pixels into closed outlines with holes", () => {
    // A 4 × 4 block with a 2 × 2 hole, in a 6 × 6 picture.
    const ink = new Uint8Array(36);
    for (let y = 1; y <= 4; y++) for (let x = 1; x <= 4; x++) ink[y * 6 + x] = x >= 2 && x <= 3 && y >= 2 && y <= 3 ? 0 : 1;
    const rings = maskToRings(ink, 6, 6);
    const area = (r: Ring) => r.reduce((a, p, i) => a + (p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1]) / 2, 0);
    expect(rings.map(area).sort((a, b) => a - b)).toEqual([-4, 16]);
    const r = generate(P({ front: side({ type: "logo", logo: logo(rings), detail: 0 }) }));
    expect(errorsOf(r)).toEqual([]);
    expect(part(r, "FRONT_ART").volume).toBeCloseTo(((17.324 - 0.014) ** 2 * 12) / 16 * 0.4, 0);
  });
});

/** Exports the 3MF, reads it back like a slicer, draws the face straight on, and reads the QR with jsQR. */
function decodeFromExport(p: TokenParams, face: "front" | "back") {
  const r = generate(p);
  const file = read3MF(token3MF(r, p, "qr"));
  const pic = renderFace(file.parts, face, p.thickness);
  return { r, file, pic, text: decodeQr(pic) };
}

describe("6–8 · QR codes", () => {
  it("turns what was typed into the exact text, without shortening it", () => {
    expect(qrPayload("website", " myshop.ca ")).toBe("https://myshop.ca");
    expect(qrPayload("website", "http://myshop.ca/a?b=1")).toBe("http://myshop.ca/a?b=1");
    expect(qrPayload("facebook", "MyPage")).toBe("https://facebook.com/MyPage");
    expect(qrPayload("facebook", "facebook.com/MyPage")).toBe("https://facebook.com/MyPage");
    expect(qrPayload("instagram", "@me")).toBe("https://instagram.com/me");
    expect(qrPayload("text", "Hello there")).toBe("Hello there");
    expect(qrPayload("url", "")).toBe("");
  });

  it("uses the smallest version that holds the text, and the module size follows the formula", () => {
    expect(qrMatrix("https://a.co/x", "M").version).toBe(1);
    expect(qrMatrix("https://example.com", "M").version).toBe(2);
    expect(qrMatrix("https://example.com", "L").version).toBe(2);
    expect(qrMatrix("https://a.co/x1234", "L").version).toBe(1);
    const r = generate(P({ front: side({ type: "qr", qrContent: "https://a.co/x" }) }));
    const q = r.info.front.qr!;
    expect(q.modules).toBe(21);
    expect(q.moduleSize).toBeCloseTo(24.5 / Math.SQRT2 / (21 + 8), 5);
    expect(q.moduleSize).toBeCloseTo(0.597, 3);
    expect(q.status).toBe("green");
    expect(qrStatus(0.58)).toBe("green");
    expect(qrStatus(0.579)).toBe("yellow");
    expect(qrStatus(0.5)).toBe("yellow");
    expect(qrStatus(0.499)).toBe("orange");
    expect(qrStatus(0.45)).toBe("orange");
    expect(qrStatus(0.449)).toBe("red");
  });

  it("very short link: the exported geometry decodes to exactly the input", () => {
    const text = "https://a.co/x";
    const p = P({ bodyColor: "#1A1A1A", front: side({ type: "qr", qrContent: text, color: "#1A1A1A" }) });
    const digital = decodeQr(matrixPicture(qrMatrix(text, "M").dark, 21));
    expect(digital).toBe(text);
    const { r, text: fromGeometry } = decodeFromExport(p, "front");
    expect(errorsOf(r)).toEqual([]);
    expect(fromGeometry).toBe(text);
    const m = qrMatrix(text, "M");
    expect(readModules(renderFace(read3MF(token3MF(r, p, "qr")).parts, "front", p.thickness), m.size, r.info.front.qr!.moduleSize)).toEqual(Array.from(m.dark));
    expect(names(r)).toEqual(["BODY", "FRONT_QR_BG", "FRONT_QR"]);
    expect(r.info.colours).toBe(2); // the squares share the body's black
    expectContained(r, p);
  });

  it("the squares are sharp, uncropped, and the 4-module border is all background", () => {
    const text = "https://a.co/x";
    const p = P({ front: side({ type: "qr", qrContent: text, color: "#000000" }) });
    const r = generate(p);
    const q = r.info.front.qr!;
    const m = qrMatrix(text, "M");
    const dark = part(r, "FRONT_QR"), bg = part(r, "FRONT_QR_BG");
    // Only right angles: every vertex of the squares sits on the module grid (less the 0.01 mm corner gap).
    const V = dark.mesh.positions;
    for (let i = 0; i < V.length; i += 3) for (const k of [0, 1]) {
      const units = V[i + k] / q.moduleSize + 0.5; // 21 is odd, so grid lines fall on halves
      expect(Math.abs(units - Math.round(units)) * q.moduleSize).toBeLessThan(0.0101);
    }
    const count = m.dark.reduce((a, v) => a + v, 0);
    expect(dark.volume / 0.4).toBeGreaterThan(count * (q.moduleSize - 0.02) ** 2 - 1e-6);
    expect(dark.volume / 0.4).toBeLessThanOrEqual(count * q.moduleSize ** 2 + 1e-6);
    const b = bounds([dark.mesh]);
    expect(b.size[0]).toBeCloseTo(21 * q.moduleSize - 0.02, 4);
    // Quiet zone: the code's corner plus four modules is still inside the round background.
    expect(Math.hypot(b.max[0] + 4 * q.moduleSize, b.max[1] + 4 * q.moduleSize)).toBeLessThanOrEqual(12.25 + 0.02);
    expect(bg.volume + dark.volume).toBeLessThanOrEqual(Math.PI * 12.25 ** 2 * 0.4);
    expect(bg.volume + dark.volume).toBeGreaterThan(Math.PI * 12.25 ** 2 * 0.4 * 0.998);
  });

  it("long Facebook link: decodes, but is flagged too small and export is blocked", () => {
    const text = "https://www.facebook.com/LetsMakeStudioCanada/posts/1234567890";
    const p = P({ front: side({ type: "qr", qrKind: "facebook", qrContent: text, color: "#000000" }) });
    expect(decodeQr(matrixPicture(qrMatrix(text, "M").dark, qrMatrix(text, "M").size))).toBe(text);
    const r = generate(p);
    expect(r.info.front.qr!.text).toBe(text);
    expect(r.info.front.qr!.status).toBe("red");
    expect(r.exportable).toBe(false);
    expect(errorsOf(r).join(" ")).toMatch(/too small to print.*Shorten the link/);
    // Nothing was shortened or cropped to make it fit: with the override the geometry still decodes to the full text.
    const forced = { ...p, front: { ...p.front, qrAllowSmall: true } };
    const d = decodeFromExport(forced, "front");
    expect(d.r.exportable).toBe(true);
    expect(d.text).toBe(text);
    expect(warningsOf(d.r).join(" ")).toMatch(/too small/);
  });

  it("status follows the size: L makes bigger squares, the coin is never enlarged", () => {
    const mk = (qrContent: string, qrLevel: "L" | "M") => generate(P({ front: side({ type: "qr", qrContent, qrLevel, color: "#000000" }) }));
    expect(mk("https://example.com", "M").info.front.qr!.status).toBe("yellow");
    expect(mk("https://example.com/shop/sale", "M").info.front.qr!.status).toBe("orange");
    const m = mk("https://example.com/shop/sale", "M"), l = mk("https://example.com/shop/sale", "L");
    expect(l.info.front.qr!.moduleSize).toBeGreaterThan(m.info.front.qr!.moduleSize);
    expect(l.info.width).toBeCloseTo(26.5, 6);
    expect(errorsOf(mk("x".repeat(300), "M")).length).toBeGreaterThan(0);
    const same = generate(P({ front: side({ type: "qr", qrContent: "https://a.co/x", color: "#FFFFFF", bgColor: "#FFFFFF" }) }));
    expect(errorsOf(same).join(" ")).toMatch(/same colour/);
  });

  it("a turned or shrunk code still decodes and still fits", () => {
    for (const patch of [{ rotation: 30 }, { rotation: 90 }, { scale: 0.9, offsetX: 1 }]) {
      const p = P({ front: side({ type: "qr", qrContent: "https://a.co/x", color: "#000000", ...patch }) });
      const d = decodeFromExport(p, "front");
      expect(errorsOf(d.r)).toEqual([]);
      expect(d.text).toBe("https://a.co/x");
      expectContained(d.r, p);
    }
  });
});

describe("9 · front and back together", () => {
  it("keeps a 1.15 mm core between two 0.40 mm inlays", () => {
    const p = P({ front: side({ type: "cart" }), back: side({ type: "text", text: "AB" }) });
    const r = generate(p);
    expect(errorsOf(r)).toEqual([]);
    expect(names(r)).toEqual(["BODY", "FRONT_ICON", "BACK_TEXT"]);
    expect(r.info.core).toBeCloseTo(1.15, 9);
    expect(bounds([part(r, "BACK_TEXT").mesh]).min[2]).toBe(0);
    expect(bounds([part(r, "BACK_TEXT").mesh]).max[2]).toBeCloseTo(0.4, 9);
    expect(r.info.bodyPieces).toBe(1);
    expect(r.info.maxOverlap).toBeLessThan(1e-6);
    expectContained(r, p);
    const sum = r.parts.reduce((a, x) => a + x.volume, 0);
    expect(sum).toBeCloseTo(r.info.volume, 4);
  });

  it("the back reads correctly when the token is flipped over", () => {
    // An L shape: tall bar on the left, foot to the right.
    const L: Ring = [[0, 0], [10, 0], [10, 3], [3, 3], [3, 16], [0, 16]];
    const mk = (which: "front" | "back") => generate(P({ [which]: side({ type: "logo", logo: logo([L]), detail: 0 }) } as Partial<TokenParams>));
    const centroidX = (r: GenerateResult, name: string) => { const V = part(r, name).mesh.positions; let s = 0; for (let i = 0; i < V.length; i += 3) s += V[i]; return s / (V.length / 3); };
    const f = centroidX(mk("front"), "FRONT_ART"), b = centroidX(mk("back"), "BACK_ART");
    expect(f).toBeLessThan(-0.2); // seen from above, the tall bar is on the left
    expect(b).toBeCloseTo(-f, 6); // on the bed side it is mirrored, so flipped over it is on the left again
  });

  it("a QR code on the back decodes in the flipped-over view and not in the see-through view", () => {
    const text = "https://a.co/x";
    const p = P({ front: side({ type: "cart" }), back: side({ type: "qr", qrContent: text, color: "#000000" }) });
    const d = decodeFromExport(p, "back");
    expect(errorsOf(d.r)).toEqual([]);
    expect(d.text).toBe(text);
    // Square by square, the flipped-over view is the code itself; the see-through view is its mirror image.
    const m = qrMatrix(text, "M");
    expect(readModules(d.pic, m.size, d.r.info.back.qr!.moduleSize)).toEqual(Array.from(m.dark));
    expect(readModules(mirrored(d.pic), m.size, d.r.info.back.qr!.moduleSize)).not.toEqual(Array.from(m.dark));
    expect(decodeFromExport(p, "front").text).toBeNull();
  });
});

describe("10 · colours", () => {
  it("exports four colours with a filament slot each", () => {
    const p = P({ bodyColor: "#1A1A1A", front: side({ type: "qr", qrContent: "https://a.co/x", color: "#1A1A1A", bgColor: "#FFFFFF" }), back: side({ type: "logo", logo: { name: "two", source: "svg", layers: [{ hex: "#E53935", rings: [rectRing(20, 20)] }, { hex: "#FFD400", rings: [[[5, 5], [15, 5], [15, 15], [5, 15]]] }] }, logoColours: "original" }) });
    const r = generate(p);
    expect(errorsOf(r)).toEqual([]);
    expect(r.info.colours).toBe(4);
    const file = read3MF(token3MF(r, p, "four"));
    expect(new Set(file.parts.map((x) => x.hex)).size).toBe(4);
    expect(file.objects).toEqual(["token"]);
    expect(file.parts.map((x) => x.name)).toEqual(["BODY", "FRONT_QR_BG", "FRONT_QR", "BACK_ART_1_E53935", "BACK_ART_2_FFD400"]);
    const slots = [...file.settings.matchAll(/<part id="\d+" subtype="normal_part">\s*<metadata key="name" value="([^"]+)"\/>\s*<metadata key="extruder" value="(\d)"\/>/g)].map((m) => `${m[1]}=${m[2]}`);
    expect(slots).toEqual(["BODY=1", "FRONT_QR_BG=2", "FRONT_QR=1", "BACK_ART_1_E53935=3", "BACK_ART_2_FFD400=4"]);
    for (const part of file.parts) expect(validateMesh(part.name, part.mesh).errors).toEqual([]);
  });

  it("refuses a fifth colour", () => {
    const r = generate(P({ bodyColor: "#111111", front: side({ type: "qr", qrContent: "https://a.co/x", color: "#000000", bgColor: "#FFFFFF" }), back: side({ type: "logo", logo: { name: "two", source: "svg", layers: [{ hex: "#E53935", rings: [rectRing(20, 20)] }, { hex: "#FFD400", rings: [[[5, 5], [15, 5], [15, 15], [5, 15]]] }] }, logoColours: "original" }) }));
    expect(errorsOf(r).join(" ")).toMatch(/needs 5 colours; the limit is 4/);
    expect(r.exportable).toBe(false);
  });
});

describe("11–13 · limits and invalid combinations", () => {
  it("thinnest token: inlays shrink to keep a 1 mm core, with a warning", () => {
    const p = P({ coinPreset: "custom", thickness: LIMITS.thickness.min, front: side({ type: "cart" }), back: side({ type: "cart" }) });
    const r = generate(p);
    expect(errorsOf(r)).toEqual([]);
    expect(r.info.inlay).toBeCloseTo(0.2, 9);
    expect(r.info.core).toBeCloseTo(1.0, 9);
    expect(warningsOf(r).join(" ")).toMatch(/Inlay depth lowered from 0\.40 mm to 0\.20 mm/);
    expect(bounds(r.parts.map((x) => x.mesh)).max[2]).toBeCloseTo(1.4, 9);
    // With 0.28 mm layers there is no room for one layer of inlay on each side.
    expect(errorsOf(generate({ ...p, layerHeight: 0.28 })).join(" ")).toMatch(/cannot hold two inlays/);
    expect(errorsOf(generate(P({ coinPreset: "custom", thickness: 1.4 })))).toEqual([]);
  });

  it("largest allowed keyring hole builds; one step more is refused with the limit", () => {
    const ok = generate(P({ holeDiameter: 8.2 }));
    expect(errorsOf(ok)).toEqual([]);
    expect(ok.info.ringWall).toBeCloseTo(2.4, 9);
    const bad = generate(P({ holeDiameter: 8.3 }));
    expect(errorsOf(bad).join(" ")).toMatch(/needs 2\.40 mm.*8\.20 mm or smaller/);
    expect(bad.parts).toEqual([]);
  });

  it("refuses shapes that cannot work, in plain words", () => {
    expect(errorsOf(generate(P({ neckWidth: 12.5 }))).join(" ")).toMatch(/neck .* narrower than the keyring circle/);
    expect(errorsOf(generate(P({ overallLength: 36 }))).join(" ")).toMatch(/keyring hole would sit/);
    expect(errorsOf(generate(P({ coinPreset: "custom", coinDiameter: 18, ringDiameter: 16 }))).join(" ")).toMatch(/4 mm smaller than the coin/);
    expect(errorsOf(generate(P({ chamfer: 0.6, coinPreset: "custom", thickness: 1.4 }))).join(" ")).toMatch(/chamfer .* too big/);
    expect(errorsOf(generate(P({ artworkMargin: 0.6, chamfer: 0.5, front: side({ type: "cart" }) }))).join(" ")).toMatch(/artwork margin/);
    expect(errorsOf(generate(P({ front: side({ type: "text", text: "☃" }) }))).join(" ")).toMatch(/no shape for ☃/);
  });

  it("an empty logo, text or link leaves the side blank instead of failing", () => {
    for (const s of [side({ type: "logo" }), side({ type: "text", text: "  " }), side({ type: "qr", qrContent: "" })]) {
      const r = generate(P({ front: s }));
      expect(errorsOf(r)).toEqual([]);
      expect(names(r)).toEqual(["BODY"]);
      expect(r.info.core).toBeCloseTo(1.95, 9);
    }
  });

  it("every size at its limits either builds cleanly or explains why not", () => {
    const keys = ["coinDiameter", "thickness", "overallLength", "neckWidth", "ringDiameter", "holeDiameter", "chamfer", "artworkMargin", "inlayDepth"] as const;
    let built = 0;
    for (const k of keys) for (const end of ["min", "max"] as const) {
      const r = generate({ ...P({ front: side({ type: "cart" }), back: side({ type: "text", text: "LM" }) }), coinPreset: "custom", [k]: LIMITS[k][end] });
      if (r.parts.length) { built++; expect(r.meshesFailed, `${k} ${end}`).toBe(0); expect(r.info.bodyPieces, `${k} ${end}`).toBe(1); }
      else expect(errorsOf(r).length, `${k} ${end}`).toBeGreaterThan(0);
    }
    expect(built).toBeGreaterThan(8);
  });
});

describe("14 · repeated changes", () => {
  it("stays clean through a long run of changes and gives the same token for the same settings", () => {
    const first = generate(P({ front: side({ type: "cart" }) }));
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const types = ["blank", "cart", "text", "qr", "logo"] as const;
    for (let i = 0; i < 40; i++) {
      const p = P({
        coinPreset: "custom", coinDiameter: 24 + rnd() * 6, thickness: 1.8 + rnd() * 0.8, overallLength: 50 + rnd() * 12, neckWidth: 6 + rnd() * 4,
        front: side({ type: types[i % 5], color: "#101010", qrContent: "https://a.co/" + i, qrAllowSmall: true, logo: sampleLogo(), rotation: rnd() * 360 - 180, scale: 0.5 + rnd() * 0.5, offsetX: rnd() * 6 - 3, offsetY: rnd() * 6 - 3 }),
        back: side({ type: types[(i * 3 + 1) % 5], text: "Z" + i, logo: sampleLogo(), color: "#FFD400" }),
      });
      const r = generate(p);
      expect(errorsOf(r), `run ${i}`).toEqual([]);
      expect(r.info.bodyPieces, `run ${i}`).toBe(1);
      expect(r.info.maxOverlap, `run ${i}`).toBeLessThan(1e-4);
      expectContained(r, p);
      // Flush: artwork tops and the body's top are the very same height.
      const top = (n: string) => bounds([part(r, n).mesh]).max[2];
      for (const x of r.parts) if (x.name.startsWith("FRONT_")) expect(top(x.name), `run ${i}`).toBe(top("BODY"));
    }
    const again = generate(P({ front: side({ type: "cart" }) }));
    expect(Array.from(again.parts[1].mesh.positions)).toEqual(Array.from(first.parts[1].mesh.positions));
  });
});

describe("15 · exports open again at the right size", () => {
  const p = { ...P(), ...DESIGN_PRESETS[2].patch() };

  it("3MF: same parts, colours, size and volume as built; settings reopen", () => {
    const r = generate(p);
    const bytes = token3MF(r, p, "promo");
    const file = read3MF(bytes);
    expect(file.files).toContain("Metadata/cart-token.json");
    expect(file.parts.map((x) => x.name)).toEqual(names(r));
    const b = bounds(file.parts.map((x) => x.mesh));
    expect(b.size[0]).toBeCloseTo(26.5, 6);
    expect(b.size[1]).toBeCloseTo(52, 6);
    expect(b.size[2]).toBeCloseTo(1.95, 6);
    file.parts.forEach((x, i) => { expect(validateMesh(x.name, x.mesh).errors).toEqual([]); expect(volumeOf(x.mesh)).toBeCloseTo(r.parts[i].volume, 4); });
    expect(JSON.stringify(parseRecipe(readProjectFrom3MF(bytes)!))).toBe(JSON.stringify(p));
  });

  it("STL: one closed solid of the whole token; STL ZIP: one file per colour part", () => {
    const r = generate(p);
    const stl = readStl(tokenStl(r, "promo"));
    expect(validateMesh("stl", stl).errors).toEqual([]);
    const b = bounds([stl]);
    expect(b.size[0]).toBeCloseTo(26.5, 4);
    expect(b.size[1]).toBeCloseTo(52, 4);
    expect(b.size[2]).toBeCloseTo(1.95, 4);
    expect(volumeOf(stl)).toBeCloseTo(r.info.volume, 2);
    const zip = unzipSync(tokenStlZip(r, "promo"));
    expect(Object.keys(zip).sort()).toEqual(["README.txt", "token_back_art.stl", "token_body.stl", "token_front_qr.stl", "token_front_qr_bg.stl"]);
    for (const [name, data] of Object.entries(zip)) if (name.endsWith(".stl")) expect(validateMesh(name, readStl(data)).errors).toEqual([]);
  });

  it("calibration set: A, B and C differ only in coin diameter and thickness", () => {
    const zip = unzipSync(calibrationZip(P()));
    expect(Object.keys(zip).sort()).toEqual(["README.txt", "cart-token-calibration.3mf", "sample-a_26.30x1.90.stl", "sample-b_26.50x1.95.stl", "sample-c_26.50x2.00.stl"]);
    const size = (f: string) => bounds([readStl(zip[f])]).size.map((v) => +v.toFixed(3));
    expect(size("sample-a_26.30x1.90.stl")).toEqual([26.3, 52, 1.9]); // same 52 mm length, hole, neck and chamfer as B and C
    expect(size("sample-b_26.50x1.95.stl")).toEqual([26.5, 52, 1.95]);
    expect(size("sample-c_26.50x2.00.stl")).toEqual([26.5, 52, 2]);
    const file = read3MF(zip["cart-token-calibration.3mf"]);
    expect(file.objects).toEqual(["A_26.30x1.90", "B_26.50x1.95", "C_26.50x2.00"]);
    for (const part of file.parts) expect(validateMesh(part.name, part.mesh).errors).toEqual([]);
  });
});

describe("presets and settings files", () => {
  it("all five looks build cleanly at the same coin size", () => {
    for (const preset of DESIGN_PRESETS) {
      const p = { ...P(), ...preset.patch() };
      const r = generate(p);
      expect(errorsOf(r), preset.id).toEqual([]);
      expect(warningsOf(r), preset.id).toEqual([]);
      expect(r.info.width).toBeCloseTo(26.5, 6);
      expect(r.info.thickness).toBeCloseTo(1.95, 6);
      expect(r.info.colours).toBeLessThanOrEqual(4);
      expectContained(r, p);
    }
  });

  it("settings survive a save and load, and junk is dropped or clamped", () => {
    const p = { ...P(), ...DESIGN_PRESETS[2].patch() };
    expect(JSON.stringify(parseRecipe(JSON.stringify(toRecipe(p))))).toBe(JSON.stringify(p));
    const odd = parseRecipe({ params: { coinDiameter: 999, thickness: "x", bodyColor: "red", nonsense: 1, front: { type: "hologram", scale: 9, color: "#abcdef", logo: { layers: "no" } } } });
    expect(odd.coinDiameter).toBe(LIMITS.coinDiameter.max);
    expect(odd.thickness).toBe(1.95);
    expect(odd.bodyColor).toBe(DEFAULT_PARAMS.bodyColor);
    expect(odd.front.type).toBe("blank");
    expect(odd.front.scale).toBe(1);
    expect(odd.front.color).toBe("#ABCDEF");
    expect(odd.front.logo).toBeNull();
    expect(() => parseRecipe("7")).toThrow();
  });
});
