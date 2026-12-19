import type { Ring, Vec2 } from "../shared/types";

/**
 * The token's outline: a big coin circle at the origin, a small keyring circle
 * above it, and on each side one inward-curving arc that touches both circles
 * at a tangent. Three arcs per side, no corners anywhere.
 */
export interface NeckSolution {
  /** Radius of the side arc. */
  rho: number;
  /** Centre of the right-hand side arc (the left one is mirrored). */
  fx: number;
  fy: number;
}

/**
 * Finds the side arc that touches the coin circle (radius R at the origin) and
 * the keyring circle (radius r at height cy) and leaves a neck `w` wide at its
 * narrowest. Returns null when no such arc exists.
 */
export function solveNeck(R: number, r: number, cy: number, w: number): NeckSolution | null {
  if (!(R > 0 && r > 0 && cy > 0 && w > 0) || w >= 2 * r || w >= 2 * R) return null;
  const h = w / 2;
  const fyOf = (rho: number) => (cy * cy + (R - r) * (R + r + 2 * rho)) / (2 * cy);
  const f = (rho: number) => (h + rho) ** 2 + fyOf(rho) ** 2 - (R + rho) ** 2;
  // f is positive for a tiny arc, dips below zero, and rises again for a huge one:
  // the first crossing is the arc that curves inwards between the circles.
  let lo = 0.05, hi = 0;
  if (!(f(lo) > 0)) return null;
  for (let rho = lo * 1.05; rho < 500; rho *= 1.05) {
    if (f(rho) <= 0) { hi = rho; break; }
    lo = rho;
  }
  if (!hi) return null;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid; else hi = mid;
  }
  const rho = (lo + hi) / 2;
  const fy = fyOf(rho);
  if (!(fy > 0 && fy < cy)) return null;
  return { rho, fx: h + rho, fy };
}

/** Segments for an arc so the flat chords stay within 0.004 mm of the true curve. */
function arcSegments(radius: number, sweep: number): number {
  const step = 2 * Math.acos(Math.max(-1, 1 - 0.004 / Math.max(radius, 0.2)));
  return Math.max(4, Math.ceil(Math.abs(sweep) / step));
}

/**
 * Outline points, counter-clockwise, exactly mirrored left and right. `inset`
 * moves the whole outline inwards by that much and keeps the same number of
 * points in the same order, so two outlines can be joined into a chamfer.
 */
export function tokenOutline(R: number, r: number, cy: number, neck: NeckSolution, inset = 0): Ring {
  const { rho, fx, fy } = neck;
  const a1 = Math.atan2(fy, fx); // where the coin circle meets the side arc
  const a2 = Math.atan2(fy - cy, fx); // where the keyring circle meets it
  const half: Vec2[] = [];
  const arc = (cx: number, cyy: number, rad: number, nominal: number, from: number, to: number, skipFirst: boolean) => {
    const n = arcSegments(nominal, to - from);
    for (let i = skipFirst ? 1 : 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      half.push([cx + rad * Math.cos(a), cyy + rad * Math.sin(a)]);
    }
  };
  arc(0, 0, R - inset, R, -Math.PI / 2, 0, false);
  arc(0, 0, R - inset, R, 0, a1, true); // a point exactly at the coin's widest place
  half[half.length - 1 - arcSegments(R, a1)] = [R - inset, 0];
  arc(fx, fy, rho + inset, rho, a1 + Math.PI, Math.atan2(cy - fy, -fx), true);
  arc(0, cy, r - inset, r, a2, Math.PI / 2, true);
  half[0][0] = 0;
  half[half.length - 1][0] = 0;
  const ring: Ring = half.slice();
  for (let i = half.length - 2; i >= 1; i--) ring.push([-half[i][0], half[i][1]]);
  return ring;
}

export function circleRing(cx: number, cy: number, radius: number): Ring {
  const n = Math.max(24, arcSegments(radius, 2 * Math.PI));
  const ring: Ring = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n;
    ring.push([cx + radius * Math.cos(a), cy + radius * Math.sin(a)]);
  }
  return ring;
}
