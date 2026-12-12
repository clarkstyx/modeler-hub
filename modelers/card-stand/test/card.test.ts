import { beforeAll, describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { initKernel, withArena, type Manifold } from "../src/shared/kernel";
import { mIntersect } from "../src/shared/shapes";
import { validateMesh } from "../src/shared/mesh";
import { CARD, DEFAULT_PARAMS, LIMITS, PRESETS, type CardParams } from "../src/core/params";
import { derive, LIP_STOP_DEG, solveSeat } from "../src/core/layout";
import { parseRecipe, toRecipe } from "../src/core/recipe";
import { BODIES, bodyOf, buildCard, posed, type BodyId } from "../src/geometry/buildCard";
import { card3MF, cardZip, generate, BED_OFFSET } from "../src/pipeline/generate";
import { readProjectFrom3MF } from "../src/export/threeMF";
import type { Artwork, TriMesh } from "../src/core/types";

beforeAll(() => initKernel().then(() => undefined));
const P = (patch: Partial<CardParams> = {}): CardParams => ({ ...DEFAULT_PARAMS, ...patch });
const overlap = (a: Manifold, b: Manifold) => mIntersect(a, b).volume();
const errorsOf = (p: CardParams, art: Artwork | null = null) => generate(p, art).issues.filter((i) => i.severity === "error").map((i) => i.message);

/** Settings worth building besides the defaults: every preset and the ends of the fit sliders. */
const VARIANTS: [string, Partial<CardParams>][] = [
  ["defaults", {}],
  ...PRESETS.map((pr) => [`preset ${pr.id}`, pr.set] as [string, Partial<CardParams>]),
  ["thin card", { thickness: 2.6, grooveWidth: 2, inlayDepth: 0.4 }],
  ["thick card", { thickness: 4 }],
  ["tight fit", { gap: 0.3, pivotClear: 0.2 }],
  ["loose fit", { gap: 0.6, pivotClear: 0.45 }],
  ["thin phone, low lip", { phone: 8, lipHeight: 4 }],
  ["thick phone, tall lip", { phone: 14, lipHeight: 10 }],
  ["wide angles", { angleLow: 40, angleHigh: 80 }],
  ["engraved", { decoStyle: "engrave" }],
  ["soft corners", { cardStyle: "soft" }],
  ["ticket corners", { cardStyle: "ticket" }],
  ["cut corners", { cardStyle: "cut" }],
  ["three angles", { angleCount: 3 }],
  ["five angles", { angleCount: 5, angleLow: 40, angleHigh: 78 }],
];

describe("layout", () => {
  it("is a bank card and finds a seat for all four angles", () => {
    const l = derive(P());
    expect(l.problems).toEqual([]);
    expect([l.L, l.W]).toEqual([CARD.length, CARD.width]);
    expect(l.stops.map((s) => s.angle)).toEqual([45, 55, 65, 75]);
    expect(derive(P({ angleCount: 3 })).stops.map((s) => s.angle)).toEqual([45, 60, 75]);
    expect(derive(P({ angleCount: 5, angleLow: 40, angleHigh: 80 })).stops.map((s) => s.angle)).toEqual([40, 50, 60, 70, 80]);
    // steeper panel = groove nearer the hinge, kickstand leaning further forward
    for (let i = 1; i < l.stops.length; i++) {
      expect(l.stops[i].s1).toBeLessThan(l.stops[i - 1].s0 - 1.2);
      expect(l.stops[i].prop).toBeGreaterThan(l.stops[i - 1].prop);
    }
    for (const s of l.stops) {
      expect(s.s1 - s.s0).toBeCloseTo(DEFAULT_PARAMS.grooveWidth, 6);
      expect(s.depth).toBeLessThan(l.grooveDepth);
      expect(s.s1).toBeLessThan(l.panel.length - 1.2);
    }
  });

  it("leaves a shelf as deep as the phone between the lip and the panel", () => {
    for (const phone of [8, 12, 14]) {
      const l = derive(P({ phone }));
      for (const s of l.stops) {
        // where the panel's front face meets the shelf
        const t = (s.angle * Math.PI) / 180;
        const face = l.panel.x - (l.T / 2) * Math.tan(t / 2);
        expect(face - l.lip.rearFaceX).toBeGreaterThanOrEqual(phone - 1e-6);
        expect(face - l.lip.rearFaceX).toBeLessThan(phone + 1.2);
      }
    }
  });

  it("the lip stops a little past upright", () => {
    for (const thickness of [2.6, 3, 4]) expect(derive(P({ thickness })).lip.stopDeg).toBeCloseTo(LIP_STOP_DEG, 6);
  });

  it("says so in plain words when the settings cannot work", () => {
    expect(derive(P({ phone: 8, lipHeight: 10 })).problems.join(" ")).toMatch(/lip is too tall/);
    expect(errorsOf(P({ angleLow: 60, angleHigh: 62 })).join(" ")).toMatch(/at least 21°/);
    expect(errorsOf(P({ angleCount: 5, angleLow: 50, angleHigh: 70 })).join(" ")).toMatch(/grooves run/);
    expect(solveSeat(Math.PI / 2, 60, 20, 1.5, 2.4)).toBeNull();
  });
});

describe("as printed", () => {
  for (const [name, patch] of VARIANTS)
    it(`${name}: every part is watertight, on the bed, inside the card, and none touch`, () => {
      const p = P(patch);
      const r = generate(p, null);
      expect(r.issues.filter((i) => i.severity === "error")).toEqual([]);
      expect(r.exportable).toBe(true);
      for (const part of r.parts) {
        const rep = validateMesh(part.name, part.mesh);
        expect(rep.errors, part.name).toEqual([]);
        expect(rep.bbox.min[0]).toBeGreaterThanOrEqual(-1e-6);
        expect(rep.bbox.max[0]).toBeLessThanOrEqual(CARD.length + 1e-6);
        expect(rep.bbox.min[1]).toBeGreaterThanOrEqual(-1e-6);
        expect(rep.bbox.max[1]).toBeLessThanOrEqual(CARD.width + 1e-6);
        expect(rep.bbox.min[2]).toBeGreaterThanOrEqual(-1e-6);
        expect(rep.bbox.max[2]).toBeLessThanOrEqual(p.thickness + 1e-6);
      }
      for (const body of BODIES) expect(validateMesh(body, r.parts.find((x) => x.name === body)!.mesh).bbox.min[2]).toBeCloseTo(0, 6);
      withArena(() => {
        const c = buildCard(p, null);
        const all = [...BODIES.map((b) => c.solids[b]), ...c.inlays.map((i) => i.solid)];
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(overlap(all[i], all[j])).toBeLessThan(1e-3);
        // print-in-place: the moving parts keep their clearance from the base and from each other
        const min = Math.min(p.gap, p.pivotClear) - 0.02;
        for (let i = 0; i < BODIES.length; i++)
          for (let j = i + 1; j < BODIES.length; j++) expect(c.solids[BODIES[i]].minGap(c.solids[BODIES[j]], 1), `${BODIES[i]}–${BODIES[j]}`).toBeGreaterThanOrEqual(min);
      });
    });

  it("prints flat without support: nothing overhangs more than 45° except the short groove bridges", () => {
    const LIMIT = -Math.sin((45.3 * Math.PI) / 180);
    for (const [name, patch] of VARIANTS) {
      const p = P(patch);
      const r = generate(p, null);
      const l = r.layout!;
      for (const part of r.parts) {
        const { positions: V, indices: I } = part.mesh as TriMesh;
        let bad = 0, bridges = 0;
        for (let t = 0; t < I.length; t += 3) {
          const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
          const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2];
          const vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const len = Math.hypot(nx, ny, nz);
          if (len < 1e-12 || nz / len >= LIMIT) continue;
          const zs = [V[a + 2], V[b + 2], V[c + 2]];
          if (Math.max(...zs) < 1e-6) continue; // on the bed
          // an inlay sits on the floor of its pocket
          if (bodyOf(part.name) !== part.name && Math.abs(zs[0] - (p.thickness - p.inlayDepth)) < 1e-6 && nz / len < -0.999) continue;
          // the roof of a groove: flat, at groove depth, bridging the groove's short side
          if (part.name === "PANEL" && nz / len < -0.999 && zs.every((z) => Math.abs(z - l.grooveDepth) < 1e-6)) { bridges += len / 2; continue; }
          bad += len / 2;
        }
        expect(bad, `${name} ${part.name}`).toBeLessThan(1e-3);
        if (part.name === "PANEL") expect(bridges).toBeGreaterThan(100);
      }
      expect(p.grooveWidth).toBeLessThanOrEqual(3);
    }
  });
});

describe("moving", () => {
  const sweep = (from: number, to: number, step: number) => { const out: number[] = []; for (let a = from; a <= to + 1e-9; a += step) out.push(a); return out; };

  for (const [name, patch] of [["defaults", {}], ["thin card", { thickness: 2.6, grooveWidth: 2 }], ["thick card", { thickness: 4 }], ["tight fit", { gap: 0.3, pivotClear: 0.2 }]] as [string, Partial<CardParams>][])
    it(`${name}: lip, panel and kickstand swing up without rubbing the base or dipping below the table`, () => {
      const p = P(patch);
      withArena(() => {
        const c = buildCard(P({ ...patch, decoStyle: "none" }), null), l = c.layout, S = c.solids;
        expect(p.gap).toBe(l.gap);
        const floor = (m: Manifold) => m.boundingBox().min[2];
        for (const a of sweep(0, l.lip.stopDeg - 2, 4)) {
          const m = posed(S.LIP, l.lip, a);
          expect(overlap(m, S.BASE), `lip ${a}`).toBeLessThan(1e-3);
          expect(floor(m)).toBeGreaterThan(-1e-6);
        }
        // …and it does stop: a few degrees further it is into the wall of its window
        expect(overlap(posed(S.LIP, l.lip, l.lip.stopDeg + 4), S.BASE)).toBeGreaterThan(0.2);
        for (const a of sweep(0, 96, 4)) {
          const m = posed(S.PANEL, l.panel, a);
          expect(overlap(m, S.BASE) + overlap(m, S.PROP), `panel ${a}`).toBeLessThan(1e-3);
          expect(floor(m)).toBeGreaterThan(-1e-6);
        }
        const lifted = posed(S.PANEL, l.panel, 96);
        for (const a of sweep(0, Math.max(...l.stops.map((s) => s.prop)) + 4, 4)) {
          const m = posed(S.PROP, l.prop, a);
          expect(overlap(m, S.BASE) + overlap(m, lifted), `kickstand ${a}`).toBeLessThan(1e-3);
          expect(floor(m)).toBeGreaterThan(-1e-6);
        }
      });
    });

  for (const [name, patch] of [["defaults", {}], ["thin card", { thickness: 2.6, grooveWidth: 2 }], ["thick card", { thickness: 4 }], ["wide angles", { angleLow: 40, angleHigh: 80 }], ["hinge forward", { propPivot: 22 }], ["three angles", { angleCount: 3 }], ["five angles", { angleCount: 5, angleLow: 40, angleHigh: 78 }]] as [string, Partial<CardParams>][])
    it(`${name}: at every angle the bar sits in its groove and holds the panel up`, () => {
      withArena(() => {
        const c = buildCard(P({ ...patch, decoStyle: "none" }), null), l = c.layout, S = c.solids;
        expect(l.stops).toHaveLength(P(patch).angleCount);
        const lip = posed(S.LIP, l.lip, l.lip.stopDeg);
        for (const s of l.stops) {
          const panel = posed(S.PANEL, l.panel, s.angle), prop = posed(S.PROP, l.prop, s.prop);
          // seated: touching, not cutting into each other, clear of everything else
          expect(overlap(panel, prop), `${s.angle}°`).toBeLessThan(0.01);
          expect(panel.minGap(prop, 1)).toBeLessThan(0.02);
          expect(overlap(panel, S.BASE) + overlap(prop, S.BASE) + overlap(panel, lip) + overlap(prop, lip)).toBeLessThan(1e-3);
          // held: the panel cannot sink without pushing through the bar…
          expect(overlap(posed(S.PANEL, l.panel, s.angle - 2), prop)).toBeGreaterThan(5);
          // …and the bar cannot slide up the panel out of its groove
          expect(overlap(panel, posed(S.PROP, l.prop, s.prop + 1.5))).toBeGreaterThan(0.5);
          // lifting the panel frees it again
          expect(overlap(posed(S.PANEL, l.panel, s.angle + 6), prop)).toBeLessThan(1e-3);
        }
      });
    });
});

describe("decoration", () => {
  it("cuts the colours flush into the top, inside the parts, never across a gap", () => {
    withArena(() => {
      const p = P();
      const c = buildCard(p, null);
      expect(c.inlays.map((i) => i.name)).toEqual(expect.arrayContaining(["PANEL_TEXT", "BASE_ICON"]));
      for (const inl of c.inlays) {
        const bb = inl.solid.boundingBox();
        expect(bb.max[2]).toBeCloseTo(p.thickness, 6);
        expect(bb.min[2]).toBeCloseTo(p.thickness - p.inlayDepth, 6);
        expect(inl.hex).toBe(inl.name.endsWith("TEXT") ? "#FFFFFF" : "#F28C28");
        // an inlay touches only its own part
        for (const b of BODIES) if (b !== inl.body) expect(inl.solid.minGap(c.solids[b], 1)).toBeGreaterThan(0.3);
        expect(inl.solid.minGap(c.solids[inl.body], 1)).toBeLessThan(1e-6);
      }
    });
  });

  it("splits text that runs over several parts, and drops what lands on a gap", () => {
    withArena(() => {
      const c = buildCard(P({ line1: "WWWWWWWWWW", line1Size: 9, line1X: 0, line1Y: 0, line2: "", icon: "none", pattern: "none" }), null);
      const hit = new Set(c.inlays.map((i) => i.body));
      expect(hit.has("PANEL") && hit.has("BASE")).toBe(true);
    });
  });

  it("engraved keeps one colour; plain leaves the top untouched", () => {
    const inlay = generate(P(), null), eng = generate(P({ decoStyle: "engrave" }), null), plain = generate(P({ decoStyle: "none" }), null);
    expect(eng.parts.map((x) => x.name)).toEqual(BODIES);
    expect(plain.parts.map((x) => x.name)).toEqual(BODIES);
    expect(eng.colours).toEqual(["#1F3A5F"]);
    expect(eng.volume).toBeLessThan(plain.volume - 50);
    expect(inlay.volume).toBeCloseTo(plain.volume, 0);
    expect(inlay.colours).toHaveLength(3);
  });

  it("takes an SVG in its own colours, upright", () => {
    const art: Artwork = {
      name: "flag.svg",
      // SVG y points down: a red block above a green one
      layers: [{ hex: "#CC0000", rings: [[[0, 0], [10, 0], [10, 5], [0, 5]]] }, { hex: "#00AA00", rings: [[[0, 5], [10, 5], [10, 10], [0, 10]]] }],
      bounds: { minX: 0, minY: 0, maxX: 10, maxY: 10 },
    };
    withArena(() => {
      const c = buildCard(P({ icon: "svg", iconSize: 12, iconX: 5, iconY: 14, line1: "", line2: "", pattern: "none" }), art);
      const red = c.inlays.find((i) => i.hex === "#CC0000")!, green = c.inlays.find((i) => i.hex === "#00AA00")!;
      expect(red.body).toBe("PANEL");
      expect(red.solid.boundingBox().min[1]).toBeGreaterThan(green.solid.boundingBox().max[1] - 0.5);
      expect(red.solid.boundingBox().max[0] - red.solid.boundingBox().min[0]).toBeCloseTo(12, 0);
    });
    expect(generate(P({ icon: "svg" }), null).issues.map((i) => i.message).join(" ")).toMatch(/Choose an SVG/);
  });

  it("every pattern builds, stays clear of the text and keeps its strokes printable", () => {
    for (const pattern of ["border", "stripes", "dots", "waves", "rays", "stars", "hex"] as const) {
      const r = generate(P({ pattern }), null);
      expect(r.exportable, pattern).toBe(true);
      expect(r.issues.filter((i) => i.severity !== "info"), pattern).toEqual([]);
      const vol = r.parts.filter((x) => x.name.endsWith("_PATTERN")).reduce((s, x) => s + x.volume, 0);
      expect(vol, pattern).toBeGreaterThan(10);
      withArena(() => {
        const c = buildCard(P({ pattern }), null);
        const text = c.inlays.filter((i) => i.name.endsWith("_TEXT") || i.name.endsWith("_ICON"));
        for (const pat of c.inlays.filter((i) => i.name.endsWith("_PATTERN")))
          for (const t of text) if (t.body === pat.body) expect(pat.solid.minGap(t.solid, 2), `${pattern} ${pat.body}`).toBeGreaterThan(0.4);
      });
    }
  });

  it("upright text is a quarter turn: tall and narrow on the card, reading left to right on the raised panel", () => {
    withArena(() => {
      const along = buildCard(P({ line1: "ALEX", line1Size: 8, line1X: 14, line1Y: 0, line2: "", icon: "none", pattern: "none" }), null).inlays.find((i) => i.name === "PANEL_TEXT")!.solid.boundingBox();
      const up = buildCard(P({ line1: "ALEX", line1Size: 8, line1X: 14, line1Y: 0, line2: "", icon: "none", pattern: "none", textTurn: "upright" }), null).inlays.find((i) => i.name === "PANEL_TEXT")!.solid.boundingBox();
      expect(along.max[0] - along.min[0]).toBeCloseTo(up.max[1] - up.min[1], 1);
      expect(up.max[0] - up.min[0]).toBeCloseTo(8, 0);
    });
  });

  it("every built-in picture builds", () => {
    for (const icon of ["heart", "star", "paw", "bolt", "crown", "moon"] as const) {
      const r = generate(P({ icon, iconSize: 14, iconX: 10, iconY: 0, line1: "", line2: "", pattern: "none" }), null);
      expect(r.exportable, icon).toBe(true);
      expect(r.issues, icon).toEqual([]);
      const part = r.parts.find((x) => x.name === "PANEL_ICON")!;
      expect(part.volume, icon).toBeGreaterThan(14 * 14 * 0.6 * 0.15);
    }
  });
});

describe("files", () => {
  it("3MF: one object, every part on its filament, settings inside, card on the bed", () => {
    const p = P({ line1: "ALEX" });
    const r = generate(p, null);
    const bytes = card3MF(r, p, "card-stand-alex");
    const files = unzipSync(bytes);
    const model = strFromU8(files["3D/3dmodel.model"]);
    for (const name of ["BASE", "LIP", "PANEL", "PROP", "PANEL_PATTERN", "PROP_PATTERN", "PANEL_TEXT", "BASE_ICON"]) expect(model).toContain(`name="${name}"`);
    expect(model.match(/<item /g)).toHaveLength(1);
    const cfg = strFromU8(files["Metadata/model_settings.config"]);
    // filament slots: 1 card, 2 pattern (and the picture, same orange), 3 text
    expect(cfg).toMatch(/PANEL_PATTERN"\/>\s*<metadata key="extruder" value="2"/);
    expect(cfg).toMatch(/PANEL_TEXT"\/>\s*<metadata key="extruder" value="3"/);
    expect(cfg).toMatch(/BASE_ICON"\/>\s*<metadata key="extruder" value="2"/);
    expect(parseRecipe(readProjectFrom3MF(bytes)!)).toEqual(p);
    const xs = [...model.matchAll(/<vertex x="([-\d.]+)"/g)].map((m) => +m[1]);
    expect(Math.min(...xs)).toBeCloseTo(BED_OFFSET.x, 5);
    const zip = unzipSync(cardZip(r, p, "card-stand-alex"));
    expect(Object.keys(zip).sort()).toEqual(["README.txt", "card-stand-alex.3mf", "card-stand-alex.stl", "colours/1-card.stl", "colours/2-pattern-icon.stl", "colours/3-text.stl"]);
    expect(strFromU8(zip["README.txt"])).toMatch(/No supports/);
    expect(strFromU8(zip["README.txt"])).toMatch(/colours\/3-text\.stl {2}#FFFFFF/);
    // binary STL: 84-byte header + 50 bytes a triangle; the colour files add up to the whole card
    const tris = (name: string) => new DataView(zip[name].buffer, zip[name].byteOffset).getUint32(80, true);
    expect(tris("colours/1-card.stl") + tris("colours/2-pattern-icon.stl") + tris("colours/3-text.stl")).toBe(tris("card-stand-alex.stl"));
  });

  it("settings survive a round trip and bad values are clamped or dropped", () => {
    const p = P({ line1: "Zoë", thickness: 3.2, icon: "paw", baseColor: "#112233" });
    expect(parseRecipe(JSON.stringify(toRecipe(p)))).toEqual(p);
    const odd = parseRecipe({ params: { thickness: 99, gap: -1, icon: "dragon", baseColor: "red", line1: "x".repeat(100), nonsense: 1 } });
    expect(odd.thickness).toBe(LIMITS.thickness.max);
    expect(odd.gap).toBe(LIMITS.gap.min);
    expect(odd.icon).toBe(DEFAULT_PARAMS.icon);
    expect(odd.baseColor).toBe(DEFAULT_PARAMS.baseColor);
    expect(odd.line1).toHaveLength(40);
    expect("nonsense" in odd).toBe(false);
  });

  it("refuses to export when the parts would fuse", () => {
    const r = generate(P({ phone: 8, lipHeight: 10 }), null);
    expect(r.exportable).toBe(false);
    expect(() => card3MF(r, P(), "x")).toThrow(/Fix the problems/);
  });
});

export type { BodyId };
