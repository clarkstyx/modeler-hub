import { CARD, type CardParams } from "./params";

/**
 * Every derived size of the card stand, in the print frame:
 * x along the card (0 = front, where the phone sits), y across, z up from the bed.
 *
 * Four solids print flat, side by side, with `gap` between them:
 *   BASE   the frame that stays on the table (front shelf, two rails, rear bar)
 *   LIP    a flap in the shelf that flips up to stop the phone sliding forward
 *   PANEL  the backrest; hinged behind the shelf, leans back onto the kickstand
 *   PROP   the kickstand: two arms beside the panel, a cross bar behind its top end;
 *          hinged on the rails, it swings up and over and its bar corner drops into
 *          one of the grooves under the panel
 * Hinges are 45° cones on the moving part, in cone sockets in the base: nothing
 * bridges, nothing overhangs more than 45°.
 */

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Where the lip stops, past upright, so it leans on its stop and stays up by itself. */
export const LIP_STOP_DEG = 98;
/** The cone is a touch blunter than 45° so its faceted underside never overhangs more than 45°. */
export const CONE_ASPECT = 0.96;
export const CONE_SEGMENTS = 32;
/** The cone stops this far short of the part's top and bottom faces, so its round base never pinches against them. */
export const CONE_INSET = 0.15;
/** Base wall left between the lip window and the panel. */
export const MIN_SHELF_STRIP = 1.6;

export interface Pivot {
  /** Hinge line: x and height above the bed. */
  x: number;
  z: number;
  /** Outer faces of the part at the hinge (cones grow outwards from these). */
  y0: number;
  y1: number;
  /** Cone base radius. */
  r: number;
}

export interface Stop {
  /** Panel angle above the table, degrees. */
  angle: number;
  /** Kickstand angle from its flat position (over 90 = leaning forward), degrees. */
  prop: number;
  /** Groove under the panel, measured from the panel hinge: the bar's end face bears on `s1`. */
  s0: number;
  s1: number;
  /** How far the bar corner reaches into the groove. */
  depth: number;
}

export interface Layout {
  L: number;
  W: number;
  T: number;
  gap: number;
  /** Rails: inner walls. */
  railY0: number;
  railY1: number;
  /** LIP */
  lip: Pivot & { len: number; noseX: number; endX: number; windowX0: number; windowX1: number; stopDeg: number; rearFaceX: number };
  /** PANEL: wide from the nose to the shoulder, then narrow between the arms. */
  panel: Pivot & { noseX: number; shoulderX: number; topX: number; wideY0: number; wideY1: number; narrowY0: number; narrowY1: number; length: number };
  /** PROP */
  prop: Pivot & { noseX: number; barX0: number; barX1: number; armY0in: number; armY1in: number; reach: number };
  /** Wall of the base facing the panel nose. */
  shelfWallX: number;
  rearBarX: number;
  stops: Stop[];
  grooveDepth: number;
  /** Problems found while deriving (empty = fine). */
  problems: string[];
}

/**
 * The seat of the bar in a groove at panel angle `theta` (radians): the bar's
 * top face rests on the hinge-side rim, its end face bears on the far rim.
 * Returns null when the kickstand cannot reach the panel at that angle.
 */
export function solveSeat(theta: number, D: number, reach: number, half: number, grooveW: number): { psi: number; s0: number; s1: number; depth: number } | null {
  const u = [Math.cos(theta), Math.sin(theta)];
  const n = [-Math.sin(theta), Math.cos(theta)];
  // Rim points lie on the panel's back face: P + s·u − half·n, with the prop hinge at P + (D, 0).
  const rimS = (psi: number) => {
    const r = [Math.cos(psi), Math.sin(psi)];
    const m = [-Math.sin(psi), Math.cos(psi)];
    const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1];
    const base = [-D - half * n[0], -half * n[1]];
    const s1 = (reach - dot(base, r)) / dot(u, r); // on the end face
    const s0 = (half - dot(base, m)) / dot(u, m); // on the top face
    return { s0, s1 };
  };
  const f = (psi: number) => { const { s0, s1 } = rimS(psi); return s1 - s0 - grooveW; };
  // The seat lies between "bar parallel to the panel" and "bar square to it".
  let lo = theta + rad(2), hi = theta + rad(88);
  let flo = f(lo), fhi = f(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi)) return null;
  if (flo * fhi > 0) {
    // scan for a sign change
    let found = false;
    const steps = 200;
    let pa = lo, fa = flo;
    for (let i = 1; i <= steps; i++) {
      const pb = lo + ((hi - lo) * i) / steps, fb = f(pb);
      if (Number.isFinite(fb) && fa * fb <= 0) { lo = pa; hi = pb; flo = fa; fhi = fb; found = true; break; }
      pa = pb; fa = fb;
    }
    if (!found) return null;
  }
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2, fm = f(mid);
    if (flo * fm <= 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
  }
  const psi = (lo + hi) / 2;
  const { s0, s1 } = rimS(psi);
  const gamma = psi - theta;
  if (!(s1 > s0) || gamma <= 0 || gamma >= Math.PI / 2) return null;
  return { psi, s0, s1, depth: grooveW * Math.sin(gamma) * Math.cos(gamma) };
}

export function stopAngles(p: CardParams): number[] {
  const lo = Math.min(p.angleLow, p.angleHigh), hi = Math.max(p.angleLow, p.angleHigh);
  const n = Math.max(2, Math.round(p.angleCount));
  return Array.from({ length: n }, (_, i) => lo + ((hi - lo) * i) / (n - 1));
}

export function derive(p: CardParams): Layout {
  const problems: string[] = [];
  const L = CARD.length, W = CARD.width, T = p.thickness, g = p.gap;
  const half = T / 2;
  const frontBar = 3, rearBar = 3;
  const railY0 = p.rail, railY1 = W - p.rail;

  // LIP: the hinge height sets where the flap's top face meets the window wall, i.e. the stop angle.
  const k = Math.tan(rad(LIP_STOP_DEG / 2));
  const lipZ = (T * k - g) / (1 + k);
  const lipX = frontBar + lipZ + g;
  const lipLen = p.lipHeight + (T - lipZ);
  const lipY0 = (W - p.lipWidth) / 2, lipY1 = (W + p.lipWidth) / 2;
  const lip = {
    x: lipX, z: lipZ, y0: lipY0, y1: lipY1, r: lipZ - CONE_INSET,
    len: lipLen, noseX: lipX - lipZ, endX: lipX + lipLen,
    windowX0: frontBar, windowX1: lipX + lipLen + g,
    stopDeg: deg(2 * Math.atan((lipZ + g) / (T - lipZ))),
    rearFaceX: lipX + lipZ,
  };

  // PANEL: its front face meets the shelf about 1 mm ahead of the hinge, whatever the angle.
  const panelX = lip.rearFaceX + p.phone + 1.2;
  const shelfWallX = panelX - half - g;
  if (shelfWallX - lip.windowX1 < MIN_SHELF_STRIP - 1e-9) problems.push("The front lip is too tall for this phone thickness: lower the lip or allow a thicker phone.");
  const barX1 = L - rearBar - g;
  const barX0 = barX1 - p.bar;
  const topX = barX0 - g;
  const wideY0 = railY0 + g, wideY1 = railY1 - g;
  const narrowY0 = wideY0 + p.arm + g, narrowY1 = wideY1 - p.arm - g;
  const propX = panelX + p.propPivot;
  const shoulderX = propX - half - g;
  const panel = { x: panelX, z: half, y0: wideY0, y1: wideY1, r: half - CONE_INSET, noseX: panelX - half, shoulderX, topX, wideY0, wideY1, narrowY0, narrowY1, length: topX - panelX };
  const reach = barX1 - propX;
  const prop = { x: propX, z: half, y0: wideY0, y1: wideY1, r: half - CONE_INSET, noseX: propX - half, barX0, barX1, armY0in: wideY0 + p.arm, armY1in: wideY1 - p.arm, reach };
  if (shoulderX - panelX < 6) problems.push("The kickstand hinge is too close to the panel hinge.");
  if (reach - p.bar < 12) problems.push("The kickstand is too short: move its hinge forward.");
  if (narrowY1 - narrowY0 < 20) problems.push("The rails and kickstand arms leave too little panel: make them narrower.");
  if (lipY0 - railY0 < 3) problems.push("The front lip is too wide for the card.");

  const stops: Stop[] = [];
  for (const angle of stopAngles(p)) {
    const seat = solveSeat(rad(angle), p.propPivot, reach, half, p.grooveWidth);
    if (!seat) { problems.push(`The kickstand cannot hold the panel at ${angle.toFixed(0)}°: change the angles or move its hinge.`); continue; }
    stops.push({ angle, prop: deg(seat.psi), s0: seat.s0, s1: seat.s1, depth: seat.depth });
  }
  const grooveDepth = Math.max(0, ...stops.map((s) => s.depth)) + 0.25;
  const sorted = [...stops].sort((a, b) => a.s0 - b.s0);
  for (let i = 0; i < sorted.length; i++) {
    const s = sorted[i];
    if (s.s1 > panel.length - 1.2) problems.push(`The groove for ${s.angle.toFixed(0)}° falls off the top of the panel: raise the lowest angle or move the kickstand hinge back.`);
    if (s.s0 < 5) problems.push(`The groove for ${s.angle.toFixed(0)}° is on the panel hinge: lower the steepest angle.`);
    if (i > 0 && s.s0 - sorted[i - 1].s1 < 1.2) problems.push("The angles are too close together: the grooves run into each other. Use fewer angles or spread them wider.");
  }
  if (T - grooveDepth - (p.decoStyle === "none" ? 0 : p.inlayDepth) < 0.6) problems.push("The grooves and the colour inlay leave too thin a skin: make the card thicker, the inlay shallower or the grooves narrower.");

  return { L, W, T, gap: g, railY0, railY1, lip, panel, prop, shelfWallX, rearBarX: L - rearBar, stops, grooveDepth, problems: [...new Set(problems)] };
}
