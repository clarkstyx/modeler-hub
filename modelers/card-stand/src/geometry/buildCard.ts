import { CARD, type CardParams } from "../core/params";
import { CONE_ASPECT, CONE_SEGMENTS, derive, type Layout, type Pivot } from "../core/layout";
import type { Artwork, Issue, Part, Ring } from "../core/types";
import { kernel, track, type CrossSection, type Manifold } from "../shared/kernel";
import { manifoldToMesh } from "../shared/mesh";
import { box, cs, csIntersect, csOffset, csOpening, csRotate, csSimplify, csSubtract, csTranslate, csUnion, mSubtract, mUnion, prism, rect, rectRing } from "../shared/shapes";
import { layoutText } from "../shared/textShapes";
import { iconRings } from "./icons";
import { cardOutline, patternSection } from "./patterns";

export type BodyId = "BASE" | "LIP" | "PANEL" | "PROP";
export const BODIES: BodyId[] = ["BASE", "LIP", "PANEL", "PROP"];
/**
 * Colour outlines are tidied in 2D to this tolerance (font curves leave near-coincident points).
 * The solids are never simplified in 3D: Manifold.simplify moved the hinge cones (9 mm³ on the panel).
 */
export const OUTLINE_TOLERANCE = 1e-3;
/** Colour is kept this far from every edge of a part, so the walls around an inlay print solid. */
export const INLAY_MARGIN = 0.6;
/** Strokes thinner than this are dropped from the colours (they would not print). */
export const MIN_STROKE = 0.4;
export const MAX_ART_COLOURS = 3;

/** A polygon in the x–z plane swept along y from y0 to y1. */
function xzPrism(points: [number, number][], y0: number, y1: number): Manifold {
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) area += (points[j][0] - points[i][0]) * (points[j][1] + points[i][1]);
  const ring = area / 2 >= 0 ? points : points.slice().reverse();
  const solid = track(kernel().Manifold.extrude(cs([ring as Ring]), y1 - y0));
  // extrude runs along +z; turning it 90° about x lays that along −y, with the polygon's second axis up.
  return track(track(solid.rotate([90, 0, 0])).translate([0, y1, 0]));
}

/**
 * The hinge end of a moving part is an arrow whose point is on the hinge line:
 * both faces are 45°, so it prints without support, turns inside its own
 * radius and never dips below the bed plane (the table) when the part swings up.
 * These are the two wedges that cut a square end to that arrow; they run right across the card.
 */
function noseCuts(pv: Pivot, T: number, W: number): Manifold {
  const tip = pv.x - pv.z;
  const below = xzPrism([[pv.x + 1, -1], [tip - 1, pv.z + 1], [tip - 1, -1]], -1, W + 1);
  const above = xzPrism([[tip - 1, pv.z - 1], [pv.x + T - 2 * pv.z + 1, T + 1], [tip - 1, T + 1]], -1, W + 1);
  return mUnion([below, above]);
}
/** Where the flat top of a moving part begins (the arrow's upper face ends here). */
const topStart = (pv: Pivot, T: number) => pv.x + (T - 2 * pv.z);

/** How far a hinge cone is sunk into its part, so the two join as one solid with no shared face. */
const CONE_SINK = 0.05;
/** A cone on the hinge line, base at y = `face`, pointing along `dir` (±1). */
function cone(pv: Pivot, face: number, dir: 1 | -1, radius: number, sink = 0): Manifold {
  const r = radius + sink / CONE_ASPECT;
  const c = track(kernel().Manifold.cylinder(r * CONE_ASPECT, r, 0, CONE_SEGMENTS));
  // cylinder runs along +z; −90° about x points it along +y, +90° along −y.
  return track(track(c.rotate([dir === 1 ? -90 : 90, 0, 0])).translate([pv.x, face - dir * sink, pv.z]));
}
/** The two cones a part turns on, trimmed by the arrow's faces so nothing sticks out past the hinge end. */
function pivotCones(pv: Pivot, T: number, W: number): Manifold {
  return mSubtract(mUnion([cone(pv, pv.y0, -1, pv.r, CONE_SINK), cone(pv, pv.y1, 1, pv.r, CONE_SINK)]), noseCuts(pv, T, W));
}
/** The cone-shaped holes in the base, `grow` bigger all round. */
function sockets(pv: Pivot, grow: number): Manifold[] {
  return [cone(pv, pv.y0, -1, pv.r + grow), cone(pv, pv.y1, 1, pv.r + grow)];
}
/** How much bigger a socket's radius is than its cone's, for `clear` mm between the two surfaces. */
export const socketGrow = (clear: number) => clear / Math.cos(Math.atan(1 / CONE_ASPECT));

interface Outlines {
  base: CrossSection;
  lip: CrossSection;
  panel: CrossSection;
  prop: CrossSection;
}

/** The flat outline of each part, hinge end included (it is cut to an arrow in 3D). */
function outlines(lay: Layout, p: CardParams): Outlines {
  const g = lay.gap, { lip, panel, prop } = lay;
  const rr = 1.2;
  const lipS = cs([rectRing(lip.noseX, lip.y0, lip.endX, lip.y1, [0, rr, rr, 0])]);
  const panelS = csUnion([
    rect(panel.noseX, panel.wideY0, panel.shoulderX, panel.wideY1),
    cs([rectRing(panel.x, panel.narrowY0, panel.topX, panel.narrowY1, [0, rr, rr, 0])]),
  ]);
  const propS = csUnion([
    rect(prop.noseX, prop.y0, prop.barX1 - rr, prop.armY0in),
    rect(prop.noseX, prop.armY1in, prop.barX1 - rr, prop.y1),
    cs([rectRing(prop.barX0, prop.y0, prop.barX1, prop.y1, [0, rr, rr, 0])]),
  ]);
  const pocket = cs([rectRing(lay.shelfWallX, lay.railY0, lay.rearBarX, lay.railY1, [0, rr + g, rr + g, 0])]);
  const window = cs([rectRing(lip.windowX0, lip.y0 - g, lip.windowX1, lip.y1 + g, [0, rr + g, rr + g, 0])]);
  const card = cardOutline(p.cardStyle);
  return { base: csSubtract(csSubtract(card, pocket), window), lip: lipS, panel: panelS, prop: propS };
}

export interface Bodies {
  solids: Record<BodyId, Manifold>;
  /** Top-face area of each part that may carry colour. */
  faces: Record<BodyId, CrossSection>;
}

/** The four solids in the print pose, before any decoration. Requires an open arena. */
export function buildBodies(p: CardParams, lay: Layout): Bodies {
  const T = lay.T, { lip, panel, prop } = lay;
  const o = outlines(lay, p);
  const grow = socketGrow(p.pivotClear);

  const W = lay.W;
  const part = (outline: CrossSection, pv: Pivot) => mUnion([mSubtract(prism(outline, 0, T), noseCuts(pv, T, W)), pivotCones(pv, T, W)]);
  const lipM = part(o.lip, lip);
  let panelM = part(o.panel, panel);
  for (const s of lay.stops) panelM = mSubtract(panelM, box(panel.x + s.s0, panel.wideY0 - 1, -1, panel.x + s.s1, panel.wideY1 + 1, lay.grooveDepth));
  const propM = part(o.prop, prop);
  const baseM = mSubtract(prism(o.base, 0, T), mUnion([...sockets(lip, grow), ...sockets(panel, grow), ...sockets(prop, grow)]));

  // Colour stays off the hinge ends (their tops slope) and clear of the sockets, which reach the top face at the wall.
  const m = INLAY_MARGIN;
  const keep = (pv: Pivot) => csUnion([rect(pv.x - 2.4, pv.y0 - lay.gap - 1.6, pv.x + 2.4, pv.y0), rect(pv.x - 2.4, pv.y1, pv.x + 2.4, pv.y1 + lay.gap + 1.6)]);
  const flat = (outline: CrossSection, pv: Pivot) => csSubtract(csOffset(outline, -m), rect(pv.x - pv.z - 1, -1, topStart(pv, T) + m, W + 1));
  const faces: Record<BodyId, CrossSection> = {
    BASE: csSubtract(csOffset(o.base, -m), csUnion([keep(lip), keep(panel), keep(prop)])),
    LIP: flat(o.lip, lip),
    PANEL: flat(o.panel, panel),
    PROP: flat(o.prop, prop),
  };
  return { solids: { BASE: baseM, LIP: lipM, PANEL: panelM, PROP: propM }, faces };
}

export interface DecoLayer {
  /** TEXT, ICON or ART_n. */
  name: string;
  hex: string;
  section: CrossSection;
}

const ringsToSection = (rings: Ring[], fill: "Positive" | "NonZero" | "EvenOdd" = "Positive") => cs(rings, fill);

/** Colour stays this far clear of the text and picture, so a pattern never crowds them. */
export const PATTERN_HALO = 0.9;

/** Pattern, text, icon and SVG artwork in card coordinates, one layer per colour, later layers on top. */
export function buildDeco(p: CardParams, art: Artwork | null, issues: Issue[]): DecoLayer[] {
  if (p.decoStyle === "none") return [];
  const cx = CARD.length / 2, cy = CARD.width / 2;
  const layers: DecoLayer[] = [];
  const text: CrossSection[] = [];
  for (const [value, size, x, y] of [[p.line1, p.line1Size, p.line1X, p.line1Y], [p.line2, p.line2Size, p.line2X, p.line2Y]] as [string, number, number, number][]) {
    if (!value.trim()) continue;
    const block = layoutText(value, p.font, size);
    if (!block.rings.length) continue;
    // Upright: a quarter turn, so the line reads left to right on the panel when it stands up.
    const flat = ringsToSection(block.rings);
    text.push(csTranslate(p.textTurn === "upright" ? csRotate(flat, -90) : flat, cx + x, cy + y));
  }
  if (text.length) layers.push({ name: "TEXT", hex: p.textColor.toUpperCase(), section: csUnion(text) });

  if (p.icon === "svg") {
    if (!art) issues.push({ severity: "info", message: "Choose an SVG file to use as the picture." });
    else {
      const b = art.bounds, w = b.maxX - b.minX, h = b.maxY - b.minY;
      const s = p.iconSize / Math.max(w, h, 1e-6);
      const mx = (b.minX + b.maxX) / 2, my = (b.minY + b.maxY) / 2;
      const used = art.layers.slice(0, MAX_ART_COLOURS);
      if (art.layers.length > MAX_ART_COLOURS) issues.push({ severity: "warning", message: `This SVG has ${art.layers.length} colours; the first ${MAX_ART_COLOURS} are used.` });
      used.forEach((layer, i) => {
        // SVG y points down; flipping it reverses the rings, so fill by NonZero.
        const rings = layer.rings.map((r) => r.map(([x, y]) => [cx + p.iconX + (x - mx) * s, cy + p.iconY - (y - my) * s] as [number, number]));
        layers.push({ name: `ART_${i + 1}`, hex: layer.hex.toUpperCase(), section: ringsToSection(rings, "NonZero") });
      });
    }
  } else if (p.icon !== "none") {
    const rings = iconRings(p.icon).map((r) => r.map(([x, y]) => [cx + p.iconX + x * p.iconSize, cy + p.iconY + y * p.iconSize] as [number, number]));
    layers.push({ name: "ICON", hex: p.iconColor.toUpperCase(), section: ringsToSection(rings) });
  }
  if (p.pattern !== "none") {
    const pattern = patternSection(p.pattern, cardOutline(p.cardStyle));
    const over = layers.length ? csOffset(csUnion(layers.map((l) => l.section)), PATTERN_HALO) : null;
    layers.unshift({ name: "PATTERN", hex: p.patternColor.toUpperCase(), section: over ? csSubtract(pattern, over) : pattern });
  }
  // Later layers win where they overlap, so no two colours share space.
  for (let i = 0; i < layers.length; i++)
    for (let j = i + 1; j < layers.length; j++) layers[i].section = csSubtract(layers[i].section, layers[j].section);
  return layers;
}

export interface Inlay {
  body: BodyId;
  name: string;
  hex: string;
  solid: Manifold;
}

export interface CardBuild {
  layout: Layout;
  solids: Record<BodyId, Manifold>;
  inlays: Inlay[];
  parts: Part[];
  issues: Issue[];
}

export const OBJECT_NAME = "CARD_STAND";

export function bodyHex(p: CardParams, body: BodyId): string {
  return (body === "BASE" ? p.baseColor : body === "PANEL" ? p.panelColor : p.propColor).toUpperCase();
}

/** The whole card in the print pose: four solids, plus the colour inlays cut flush into their tops. Requires an open arena. */
export function buildCard(p: CardParams, art: Artwork | null, layout: Layout = derive(p)): CardBuild {
  const issues: Issue[] = [];
  const T = layout.T;
  const { solids, faces } = buildBodies(p, layout);
  const deco = buildDeco(p, art, issues);
  const inlays: Inlay[] = [];
  const depth = Math.min(p.inlayDepth, T - 0.6);
  let lost = false;
  for (const body of BODIES) {
    const cuts: CrossSection[] = [];
    for (const layer of deco) {
      const hit = csIntersect(layer.section, faces[body]);
      if (hit.isEmpty()) continue;
      const kept = csSimplify(csOpening(hit, MIN_STROKE / 2), OUTLINE_TOLERANCE);
      // A pattern always loses slivers where it meets a gap; only text and pictures are worth a warning.
      if (layer.name !== "PATTERN" && kept.area() < hit.area() * 0.93) lost = true;
      if (kept.isEmpty()) continue;
      cuts.push(kept);
      if (p.decoStyle === "inlay") {
        const solid = prism(kept, T - depth, T);
        if (!solid.isEmpty()) inlays.push({ body, name: `${body}_${layer.name}`, hex: layer.hex, solid });
      }
    }
    if (cuts.length) solids[body] = mSubtract(solids[body], prism(csUnion(cuts), T - depth, T + 1));
  }
  if (lost) issues.push({ severity: "warning", message: "Some of the text or picture is too thin to print and was left out: make it bigger." });
  if (deco.length && !inlays.length && p.decoStyle === "inlay") issues.push({ severity: "warning", message: "The text and picture are off the card or on a hinge: move them." });

  // Filament slots follow the layers (text before picture), not the parts.
  const order = deco.map((d) => d.name);
  inlays.sort((a, b) => order.indexOf(a.name.slice(a.body.length + 1)) - order.indexOf(b.name.slice(b.body.length + 1)) || BODIES.indexOf(a.body) - BODIES.indexOf(b.body));
  const parts: Part[] = [];
  for (const body of BODIES) parts.push({ name: body, object: OBJECT_NAME, hex: bodyHex(p, body), mesh: manifoldToMesh(solids[body]), volume: solids[body].volume() });
  for (const inl of inlays) parts.push({ name: inl.name, object: OBJECT_NAME, hex: inl.hex, mesh: manifoldToMesh(inl.solid), volume: inl.solid.volume() });
  return { layout, solids, inlays, parts, issues };
}

/** A part swung up about its hinge line by `degrees` (0 = as printed). */
export function posed(m: Manifold, pv: { x: number; z: number }, degrees: number): Manifold {
  if (!degrees) return m;
  return track(track(track(m.translate([-pv.x, 0, -pv.z])).rotate([0, -degrees, 0])).translate([pv.x, 0, pv.z]));
}
export const bodyOf = (partName: string): BodyId => (BODIES.find((b) => partName === b || partName.startsWith(`${b}_`)) ?? "BASE");
