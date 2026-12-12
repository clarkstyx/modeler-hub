import type { Ring } from "../core/types";
import type { IconId } from "../core/params";

/** Built-in icons as filled rings inside the unit square (−0.5…0.5), y up, outlines counter-clockwise. Drawn here, not traced. */
const circle = (cx: number, cy: number, rx: number, ry = rx, n = 40): Ring =>
  Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as [number, number]; });

function fit(rings: Ring[]): Ring[] {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const r of rings) for (const [x, y] of r) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  const s = 1 / Math.max(maxX - minX, maxY - minY), cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  // Every icon is made of solid outlines: wind them all counter-clockwise so they fill.
  return rings.map((r) => {
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
    const out = r.map(([x, y]) => [(x - cx) * s, (y - cy) * s] as [number, number]);
    return a >= 0 ? out : out.reverse();
  });
}

function heart(): Ring[] {
  const r: Ring = [];
  for (let i = 0; i < 96; i++) {
    const t = (2 * Math.PI * i) / 96;
    r.push([16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]);
  }
  return [r.reverse()];
}
function star(): Ring[] {
  const r: Ring = [];
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (Math.PI * i) / 5, rad = i % 2 ? 0.46 : 1; r.push([rad * Math.cos(a), rad * Math.sin(a)]); }
  return [r];
}
function paw(): Ring[] {
  return [circle(0, -0.22, 0.34, 0.27), circle(-0.36, 0.1, 0.13, 0.17), circle(-0.13, 0.3, 0.13, 0.18), circle(0.13, 0.3, 0.13, 0.18), circle(0.36, 0.1, 0.13, 0.17)];
}
function bolt(): Ring[] {
  return [[[0.12, 0.5], [-0.3, -0.06], [-0.04, -0.06], [-0.16, -0.5], [0.3, 0.1], [0.03, 0.1], [0.24, 0.5]] as Ring];
}
function crown(): Ring[] {
  return [[[-0.5, -0.32], [0.5, -0.32], [0.5, 0.3], [0.25, 0.02], [0, 0.4], [-0.25, 0.02], [-0.5, 0.3]] as Ring];
}
function moon(): Ring[] {
  // A disc with a smaller disc bitten out of it, as one outline.
  const R = 0.5, r2 = 0.42, d = 0.24, pts: Ring = [];
  const x = (R * R - r2 * r2 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, R * R - x * x));
  const a0 = Math.atan2(y, x), b0 = Math.atan2(y, x - d);
  for (let i = 0; i <= 48; i++) { const a = a0 + ((2 * Math.PI - 2 * a0) * i) / 48; pts.push([R * Math.cos(a), R * Math.sin(a)]); }
  for (let i = 1; i < 32; i++) { const b = -b0 + (2 * b0 * i) / 32; pts.push([d + r2 * Math.cos(-b), r2 * Math.sin(-b)]); }
  return [pts];
}

export function iconRings(id: IconId): Ring[] {
  switch (id) {
    case "heart": return fit(heart());
    case "star": return fit(star());
    case "paw": return fit(paw());
    case "bolt": return fit(bolt());
    case "crown": return fit(crown());
    case "moon": return fit(moon());
    default: return [];
  }
}
