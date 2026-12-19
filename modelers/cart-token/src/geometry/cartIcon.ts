import type { Ring, Vec2 } from "../shared/types";

/** A line with round ends as a closed outline. */
function stroke(a: Vec2, b: Vec2, width: number): Ring {
  const hw = width / 2;
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const ring: Ring = [];
  const N = 10;
  for (let i = 0; i <= N; i++) { const s = t - Math.PI / 2 + (Math.PI * i) / N; ring.push([b[0] + hw * Math.cos(s), b[1] + hw * Math.sin(s)]); }
  for (let i = 0; i <= N; i++) { const s = t + Math.PI / 2 + (Math.PI * i) / N; ring.push([a[0] + hw * Math.cos(s), a[1] + hw * Math.sin(s)]); }
  return ring;
}
function disc(c: Vec2, r: number): Ring {
  const ring: Ring = [];
  for (let i = 0; i < 32; i++) { const s = (2 * Math.PI * i) / 32; ring.push([c[0] + r * Math.cos(s), c[1] + r * Math.sin(s)]); }
  return ring;
}

/**
 * The shopping cart icon, drawn here from plain thick lines: a handle, a
 * basket with a 3 × 2 grid, an undercarriage and two wheels. Units are
 * arbitrary (about 20 wide); the token scales it to fit. Every ring is
 * counter-clockwise and they overlap, so fill them with the "Positive" rule.
 */
export function cartIconRings(): Ring[] {
  const W = 1.3;
  const handleEnd: Vec2 = [-7.8, 7.5];
  const chassis: Vec2 = [-4.2, -5];
  const onLeft = (y: number): Vec2 => [handleEnd[0] + ((handleEnd[1] - y) / (handleEnd[1] - chassis[1])) * (chassis[0] - handleEnd[0]), y];
  const top = 5, mid = 1.6, bottom = -1.8;
  const tr: Vec2 = [9.5, top], br: Vec2 = [7.5, bottom];
  const onRight = (y: number): Vec2 => [tr[0] + ((top - y) / (top - bottom)) * (br[0] - tr[0]), y];
  return [
    stroke([-10.6, 7.5], handleEnd, W),
    stroke(handleEnd, chassis, W),
    stroke(chassis, [7.2, -5], W),
    stroke(onLeft(top), tr, W),
    stroke(tr, br, W),
    stroke(br, onLeft(bottom), W),
    stroke(onLeft(mid), onRight(mid), W),
    stroke([-1.2, top], [-1.2, bottom], W),
    stroke([4, top], [4, bottom], W),
    disc([-2.6, -8.4], 1.6),
    disc([5.6, -8.4], 1.6),
  ];
}
