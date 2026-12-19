import { COIN_PRESETS, MAX_COLOURS, MIN_CAP_HEIGHT, derive, type SideParams, type TokenParams } from "../core/params";
import type { Issue, Part, Ring, TriMesh } from "../core/types";
import { circleRing, solveNeck, tokenOutline, type NeckSolution } from "../core/outline";
import { placeArtwork, type Placement } from "../core/fit";
import { QUIET_ZONE, qrMatrix, qrPayload, qrStatus, type QrStatus } from "../core/qr";
import { kernel, track, type CrossSection, type Manifold } from "../shared/kernel";
import { box, cs, csOffset, csRotate, csScale, csSimplify, csSubtract, csTranslate, csUnion, mIntersect, mSubtract, mTranslate, mUnion, prism } from "../shared/shapes";
import { manifoldToMesh } from "../shared/mesh";
import { layoutText } from "../shared/textShapes";
import { cartIconRings } from "./cartIcon";

/** QR squares are pulled in by this much per edge so squares that only touch at a corner stay separate solids. */
const QR_CORNER_GAP = 0.01;
/** Capital-letter height the text is laid out at before it is scaled to fit. */
const TEXT_LAYOUT_CAP = 10;

export interface FaceInfo {
  type: SideParams["type"];
  /** False when the side ends up blank (nothing typed, no logo yet). */
  active: boolean;
  width: number;
  height: number;
  /** Farthest artwork point from the coin's centre. */
  reach: number;
  clamped: boolean;
  capHeight?: number;
  /** Share of the artwork that is thinner than the printable minimum. */
  thinShare?: number;
  qr?: { text: string; version: number; modules: number; level: string; moduleSize: number; side: number; status: QrStatus };
}
export interface TokenInfo {
  length: number;
  width: number;
  thickness: number;
  /** Radius of the side arcs that blend the two circles. */
  neckRadius: number;
  /** Height of the narrowest point of the neck above the coin's centre. */
  neckY: number;
  ringY: number;
  ringWall: number;
  inlay: number;
  core: number;
  safeDiameter: number;
  maxSquare: number;
  colours: number;
  volume: number;
  /** Number of separate solids the body is made of (must be 1). */
  bodyPieces: number;
  /** Largest volume two parts share (must be about 0). */
  maxOverlap: number;
  front: FaceInfo;
  back: FaceInfo;
}
export interface TokenBuild {
  parts: Part[];
  /** The whole token as one plain solid, for a single-colour STL. */
  solid: TriMesh | null;
  issues: Issue[];
  info: TokenInfo;
}

const blankFace = (type: SideParams["type"]): FaceInfo => ({ type, active: false, width: 0, height: 0, reach: 0, clamped: false });
export const EMPTY_INFO: TokenInfo = {
  length: 0, width: 0, thickness: 0, neckRadius: 0, neckY: 0, ringY: 0, ringWall: 0, inlay: 0, core: 0, safeDiameter: 0, maxSquare: 0, colours: 0, volume: 0,
  bodyPieces: 0, maxOverlap: 0, front: blankFace("blank"), back: blankFace("blank"),
};

/**
 * A solid whose side wall is the outline at each of the given heights (inset
 * inwards by the given amount), with flat ends. Joining an outline to an inset
 * copy of itself gives a true sloped chamfer face.
 */
function loft(d: ReturnType<typeof derive>, neck: NeckSolution, levels: [inset: number, z: number][]): Manifold {
  const rings = levels.map(([inset]) => tokenOutline(d.coinR, d.ringR, d.ringY, neck, inset));
  const n = rings[0].length;
  const verts = new Float32Array(n * levels.length * 3);
  rings.forEach((ring, k) => ring.forEach(([x, y], i) => verts.set([x, y, levels[k][1]], (k * n + i) * 3)));
  const tris: number[] = [];
  for (let k = 0; k < levels.length - 1; k++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, lo = k * n, hi = (k + 1) * n;
      tris.push(lo + i, lo + j, hi + j, lo + i, hi + j, hi + i);
    }
  const top = (levels.length - 1) * n;
  for (const [a, b, c] of kernel().triangulate([rings[0]])) tris.push(a, c, b); // bottom face looks down
  for (const [a, b, c] of kernel().triangulate([rings[rings.length - 1]])) tris.push(top + a, top + b, top + c);
  const m = track(new (kernel().Manifold)(new (kernel().Mesh)({ numProp: 3, vertProperties: verts, triVerts: Uint32Array.from(tris) })));
  if (m.status() !== "NoError" || m.isEmpty()) throw new Error("The token outline could not be made into a solid.");
  return m;
}

/**
 * The plain token with a 45° chamfer on both faces and the keyring hole cut
 * right through. The side wall and both chamfer slopes are one lofted solid
 * that runs past the faces; a flat slab then trims it to exactly 0 and the
 * thickness, so the faces are true planes at exact heights.
 */
export function tokenSolid(p: TokenParams): Manifold {
  const d = derive(p);
  const neck = solveNeck(d.coinR, d.ringR, d.ringY, p.neckWidth);
  if (!neck) throw new Error("These sizes do not make a smooth neck.");
  const T = p.thickness, c = p.chamfer, e = 0.5;
  const side = c >= 0.01
    ? loft(d, neck, [[c + e, -e], [0, c], [0, T - c], [c + e, T + e]])
    : prism(cs([tokenOutline(d.coinR, d.ringR, d.ringY, neck)]), -e, T + e);
  const body = mIntersect(side, box(-200, -200, 0, 200, 200, T));
  return mSubtract(body, prism(cs([circleRing(0, d.ringY, p.holeDiameter / 2)]), -1, T + 1));
}

interface Layer { suffix: string; hex: string; shape: CrossSection }
interface Face { layers: Layer[]; info: FaceInfo }

const place = (shape: CrossSection, pl: Placement): CrossSection =>
  csTranslate(csRotate(csScale(csTranslate(shape, -pl.cx, -pl.cy), pl.unit), pl.rotation), pl.dx, pl.dy);

/** Later layers sit on top: each one is cut out of the ones before it. */
function exclusive(layers: Layer[]): Layer[] {
  return layers.map((l, i) => {
    const above = layers.slice(i + 1).map((x) => x.shape);
    return above.length ? { ...l, shape: csSubtract(l.shape, csUnion(above)) } : l;
  }).filter((l) => !l.shape.isEmpty());
}

/** One side's artwork as flat shapes in the coin's frame, seen from that side (x to the right). */
function buildFace(name: string, s: SideParams, p: TokenParams, issues: Issue[]): Face {
  const d = derive(p);
  const info = blankFace(s.type);
  const none: Face = { layers: [], info };
  const minStroke = 1.5 * p.nozzle;

  if (s.type === "qr") {
    const text = qrPayload(s.qrKind, s.qrContent);
    if (!text) return none;
    let m;
    try { m = qrMatrix(text, s.qrLevel); }
    catch { issues.push({ severity: "error", message: `${name}: this is too much text for a QR code. Use a shorter link.` }); return none; }
    const span = m.size + 2 * QUIET_ZONE;
    const h = span / 2;
    // The square that must fit inside the safe circle is the code plus its quiet zone.
    const pl = placeArtwork([[[-h, -h], [h, -h], [h, h], [-h, h]]], d.safeR, s.scale, s.rotation, s.offsetX, s.offsetY)!;
    const rects: Ring[] = [];
    for (let row = 0; row < m.size; row++) {
      const y1 = m.size / 2 - row, y0 = y1 - 1;
      for (let col = 0; col < m.size; col++) {
        if (!m.dark[row * m.size + col]) continue;
        let end = col;
        while (end + 1 < m.size && m.dark[row * m.size + end + 1]) end++;
        const x0 = col - m.size / 2, x1 = end + 1 - m.size / 2;
        rects.push([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
        col = end;
      }
    }
    const squares = track(csScale(cs(rects), pl.unit).offset(-QR_CORNER_GAP, "Miter", 4));
    const dark = csTranslate(csRotate(squares, pl.rotation), pl.dx, pl.dy);
    const status = qrStatus(pl.unit, p.nozzle);
    info.active = true;
    info.width = info.height = span * pl.unit;
    info.reach = pl.reach;
    info.clamped = pl.clamped;
    info.qr = { text, version: m.version, modules: m.size, level: m.level, moduleSize: pl.unit, side: span * pl.unit, status };
    const size = `${pl.unit.toFixed(2)} mm squares (version ${m.version}, ${m.size} × ${m.size})`;
    const shorten = (s.scale < 1 ? "Set Scale back to 1. " : "") + "Shorten the link (a short-link service, no tracking tail, no \"www.\"), pick error correction L, or use a bigger coin area.";
    if (status === "red") issues.push({ severity: s.qrAllowSmall ? "warning" : "error", message: `${name} QR: ${size} are too small to print with a ${p.nozzle} mm nozzle${s.qrAllowSmall ? " (exporting anyway, as asked)" : ", so export is off"}. ${shorten}` });
    else if (status === "orange") issues.push({ severity: "warning", message: `${name} QR: ${size} are at the edge of what a ${p.nozzle} mm nozzle prints. ${shorten}` });
    else if (status === "yellow") issues.push({ severity: "info", message: `${name} QR: ${size} should print, but scan a test print before making many.` });
    if (s.color.toUpperCase() === s.bgColor.toUpperCase()) issues.push({ severity: "error", message: `${name} QR: the squares and the background are the same colour, so it cannot be scanned.` });
    return { layers: exclusive([{ suffix: "QR_BG", hex: s.bgColor, shape: cs([circleRing(0, 0, d.safeR)]) }, { suffix: "QR", hex: s.color, shape: dark }]), info };
  }

  let sources: { hex: string; rings: Ring[] }[] = [];
  if (s.type === "cart") sources = [{ hex: s.color, rings: cartIconRings() }];
  else if (s.type === "text" && s.text.trim()) sources = [{ hex: s.color, rings: layoutText(s.text.trim(), s.font, TEXT_LAYOUT_CAP).rings }];
  else if (s.type === "logo" && s.logo) sources = s.logoColours === "original" ? s.logo.layers : [{ hex: s.color, rings: s.logo.layers.flatMap((l) => l.rings) }];
  const all = sources.flatMap((l) => l.rings);
  // Smoothing a logo can move its edge by a few microns, so logos keep a hair of room.
  const pl = placeArtwork(all, d.safeR - (s.type === "logo" ? 0.01 : 0), s.scale, s.rotation, s.offsetX, s.offsetY);
  if (!pl) return none;

  // Logos can come with several colours; each layer is filled on its own, then the upper ones win.
  const separate = s.type === "logo" && s.logoColours === "original";
  let layers: Layer[] = (separate ? sources : [{ hex: s.color, rings: all }]).map((l, i) => {
    let shape = place(s.type === "logo" && !separate ? csUnion(sources.map((x) => cs(x.rings))) : cs(l.rings), pl);
    if (s.type === "logo" && s.detail > 0) {
      const r = s.detail / 2;
      shape = csSimplify(csOffset(csOffset(csOffset(shape, r), -2 * r), r), s.detail / 4);
    }
    return { suffix: separate ? `ART_${i + 1}_${l.hex.replace("#", "").toUpperCase()}` : s.type === "text" ? "TEXT" : s.type === "cart" ? "ICON" : "ART", hex: l.hex, shape };
  }).filter((l) => !l.shape.isEmpty());
  if (!layers.length) return none;
  layers = exclusive(layers);

  const whole = csUnion(layers.map((l) => l.shape));
  const area = whole.area();
  const kept = csOffset(csOffset(whole, -minStroke / 2 * 0.98), minStroke / 2 * 0.98).area();
  info.active = true;
  info.width = pl.width;
  info.height = pl.height;
  info.reach = pl.reach;
  info.clamped = pl.clamped;
  info.thinShare = area > 0 ? Math.max(0, 1 - kept / area) : 0;
  if (info.thinShare > 0.04)
    issues.push({ severity: "warning", message: `${name}: about ${Math.round(info.thinShare * 100)}% of the artwork is thinner than ${minStroke.toFixed(1)} mm and may not print. Use bolder artwork, fewer details or a larger scale.` });
  if (s.type === "text") {
    info.capHeight = TEXT_LAYOUT_CAP * pl.unit;
    if (info.capHeight < MIN_CAP_HEIGHT) issues.push({ severity: "warning", message: `${name}: the letters are only ${info.capHeight.toFixed(1)} mm tall. Use fewer letters or a larger scale.` });
  }
  if (pl.clamped) issues.push({ severity: "info", message: `${name}: the artwork was moved back so it stays inside the safe circle.` });
  return { layers, info };
}

function toPart(name: string, hex: string, m: Manifold): Part {
  return { name, object: "token", hex: hex.toUpperCase(), mesh: manifoldToMesh(m), volume: m.volume() };
}

/** Settings → colour parts that touch but never overlap. Requires initKernel() and an arena. */
export function buildToken(p: TokenParams): TokenBuild {
  const issues: Issue[] = [];
  const d = derive(p);
  const neck = solveNeck(d.coinR, d.ringR, d.ringY, p.neckWidth)!;
  const T = p.thickness;
  const whole = tokenSolid(p);

  const solids: { name: string; hex: string; m: Manifold }[] = [];
  const pockets: Manifold[] = [];
  const faces: Record<"front" | "back", FaceInfo> = { front: blankFace(p.front.type), back: blankFace(p.back.type) };
  for (const which of ["front", "back"] as const) {
    const s = p[which];
    if (s.type === "blank") continue;
    const label = which === "front" ? "Front" : "Back";
    const face = buildFace(label, s, p, issues);
    faces[which] = face.info;
    if (!face.layers.length) continue;
    // Checked on the finished shapes, not on the settings: nothing may pass the safe circle.
    let reach = 0;
    for (const l of face.layers) for (const ring of l.shape.toPolygons()) for (const [x, y] of ring) reach = Math.max(reach, Math.hypot(x, y));
    face.info.reach = reach;
    if (reach > d.safeR + 1e-4) { issues.push({ severity: "error", message: `${label}: artwork reaches ${(reach - d.safeR).toFixed(3)} mm outside the safe circle.` }); continue; }
    // The back is seen with the token flipped over, so its artwork is mirrored left to right in the print.
    const shapes = face.layers.map((l) => ({ ...l, shape: which === "back" ? track(l.shape.mirror([1, 0])) : l.shape }));
    const [z0, z1] = which === "front" ? [T - d.inlay, T] : [0, d.inlay];
    pockets.push(prism(csUnion(shapes.map((l) => l.shape)), z0, z1));
    for (const l of shapes) solids.push({ name: `${which.toUpperCase()}_${l.suffix}`, hex: l.hex, m: prism(l.shape, z0, z1) });
  }

  const body = pockets.length ? mSubtract(whole, mUnion(pockets)) : whole;
  const all = [{ name: "BODY", hex: p.bodyColor, m: body }, ...solids].filter((x) => !x.m.isEmpty());
  let maxOverlap = 0;
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const v = track(all[i].m.intersect(all[j].m)).volume();
      maxOverlap = Math.max(maxOverlap, v);
      if (v > 0.01) issues.push({ severity: "error", message: `${all[i].name} and ${all[j].name} overlap by ${v.toFixed(3)} mm³.` });
    }
  const bodyPieces = body.decompose().map(track).length;
  if (bodyPieces !== 1) issues.push({ severity: "error", message: `The body came out in ${bodyPieces} separate pieces. Make the artwork smaller or the inlay shallower.` });

  const parts = all.map((x) => toPart(x.name, x.hex, x.m));
  const colours = new Set(parts.map((x) => x.hex)).size;
  if (colours > MAX_COLOURS) issues.push({ severity: "error", message: `This design needs ${colours} colours; the limit is ${MAX_COLOURS}. Reuse a colour (the body colour is free on either side).` });
  if (p.coinPreset !== "custom") {
    const c = COIN_PRESETS[p.coinPreset];
    if (Math.abs(c.coinDiameter - p.coinDiameter) > 1e-6 || Math.abs(c.thickness - p.thickness) > 1e-6)
      issues.push({ severity: "info", message: "Coin size differs from the chosen preset: treat it as a calibration size and test it in a cart." });
  }

  const bb = whole.boundingBox();
  return {
    parts, solid: manifoldToMesh(whole), issues,
    info: {
      length: bb.max[1] - bb.min[1], width: bb.max[0] - bb.min[0], thickness: bb.max[2] - bb.min[2],
      neckRadius: neck.rho, neckY: neck.fy, ringY: d.ringY, ringWall: d.ringWall,
      inlay: pockets.length ? d.inlay : 0, core: T - pockets.length * d.inlay,
      safeDiameter: d.safeDiameter, maxSquare: d.maxSquare, colours, volume: whole.volume(), bodyPieces, maxOverlap,
      front: faces.front, back: faces.back,
    },
  };
}

/** The three blank test tokens of the first print: only the coin diameter and thickness differ. */
export const CALIBRATION = [
  { id: "A", coinDiameter: 26.3, thickness: 1.9 },
  { id: "B", coinDiameter: 26.5, thickness: 1.95 },
  { id: "C", coinDiameter: 26.5, thickness: 2.0 },
] as const;

export function buildCalibration(p: TokenParams): Part[] {
  const parts: Part[] = [];
  let x = 0;
  for (const c of CALIBRATION) {
    const q: TokenParams = { ...p, coinPreset: "custom", coinDiameter: c.coinDiameter, thickness: c.thickness };
    const m = mTranslate(tokenSolid(q), x + c.coinDiameter / 2, 0, 0);
    parts.push({ name: `BLANK_${c.id}`, object: `${c.id}_${c.coinDiameter.toFixed(2)}x${c.thickness.toFixed(2)}`, hex: p.bodyColor.toUpperCase(), mesh: manifoldToMesh(m), volume: m.volume() });
    x += c.coinDiameter + 6;
  }
  return parts;
}

