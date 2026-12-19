import type { Ring, Vec2 } from "../shared/types";

/**
 * Artwork placement. All artwork lives in the coin's own frame: (0,0) is the
 * centre of the big circle, never the centre of the whole token. Artwork is
 * scaled so its farthest point touches the safe circle at scale 1 (for a
 * square that gives a side of safe diameter / √2), then turned and moved, and
 * a move that would push any point outside is shortened until it fits.
 */
export interface Placement {
  /** Millimetres per artwork unit. */
  unit: number;
  rotation: number;
  dx: number;
  dy: number;
  /** Centre of the artwork's bounding box, in artwork units. */
  cx: number;
  cy: number;
  /** True when the asked move was shortened to stay inside the circle. */
  clamped: boolean;
  /** Size of the placed artwork before turning. */
  width: number;
  height: number;
  /** Farthest placed point from the coin's centre. */
  reach: number;
}

export function placeArtwork(rings: Ring[], safeR: number, scale: number, rotationDeg: number, dx: number, dy: number): Placement | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const ring of rings) for (const [x, y] of ring) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX) || maxX - minX <= 0 || maxY - minY <= 0) return null;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  let far = 0;
  for (const ring of rings) for (const [x, y] of ring) far = Math.max(far, Math.hypot(x - cx, y - cy));
  const limit = safeR - 1e-6;
  const unit = (limit / far) * Math.min(1, Math.max(0.01, scale));
  const a = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  const turned: Vec2[] = [];
  for (const ring of rings) for (const [x, y] of ring) {
    const px = (x - cx) * unit, py = (y - cy) * unit;
    turned.push([px * cos - py * sin, px * sin + py * cos]);
  }
  const reachAt = (t: number) => {
    let m = 0;
    for (const [x, y] of turned) m = Math.max(m, Math.hypot(x + dx * t, y + dy * t));
    return m;
  };
  let t = 1;
  if (reachAt(1) > limit) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (reachAt(mid) > limit) hi = mid; else lo = mid; }
    t = lo;
  }
  return { unit, rotation: rotationDeg, dx: dx * t, dy: dy * t, cx, cy, clamped: t < 1, width: (maxX - minX) * unit, height: (maxY - minY) * unit, reach: reachAt(t) };
}

export function applyPlacement(rings: Ring[], p: Placement): Ring[] {
  const a = (p.rotation * Math.PI) / 180;
  const cos = Math.cos(a), sin = Math.sin(a);
  return rings.map((ring) => ring.map(([x, y]) => {
    const px = (x - p.cx) * p.unit, py = (y - p.cy) * p.unit;
    return [px * cos - py * sin + p.dx, px * sin + py * cos + p.dy] as Vec2;
  }));
}
