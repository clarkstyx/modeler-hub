import type { Ring, Vec2 } from "../shared/types";

/**
 * Turns a black-and-white grid into outlines: one closed ring around every
 * blob, running along the pixel edges. Outer rings come out counter-clockwise
 * and holes clockwise, with y pointing up (image row 0 is the top).
 */
export function maskToRings(ink: Uint8Array, w: number, h: number): Ring[] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && ink[y * w + x] === 1;
  const W = w + 1;
  const key = (x: number, y: number) => y * W + x;
  const out = new Map<number, number[]>();
  const add = (x0: number, y0: number, x1: number, y1: number) => {
    const k = key(x0, y0);
    const list = out.get(k);
    if (list) list.push(key(x1, y1)); else out.set(k, [key(x1, y1)]);
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      const b = h - y - 1, t = h - y; // this pixel spans b..t in y-up coordinates
      if (!at(x, y + 1)) add(x, b, x + 1, b);
      if (!at(x + 1, y)) add(x + 1, b, x + 1, t);
      if (!at(x, y - 1)) add(x + 1, t, x, t);
      if (!at(x - 1, y)) add(x, t, x, b);
    }
  const rings: Ring[] = [];
  for (const [start, list] of out) {
    while (list.length) {
      const pts: Vec2[] = [];
      let cur = start;
      for (;;) {
        pts.push([cur % W, Math.floor(cur / W)]);
        const next = out.get(cur)!.pop()!;
        cur = next;
        if (cur === start) break;
      }
      const ring: Ring = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
        if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0) ring.push(b);
      }
      if (ring.length >= 4) rings.push(ring);
    }
  }
  return rings;
}

export interface RasterSource { w: number; h: number; gray: Uint8Array; alpha: Uint8Array }

/** Dark, solid pixels become artwork; see-through ones never do. */
export function rasterToMask(src: RasterSource, threshold: number, invert: boolean): Uint8Array {
  const ink = new Uint8Array(src.w * src.h);
  for (let i = 0; i < ink.length; i++) {
    if (src.alpha[i] < 128) continue;
    const dark = src.gray[i] < threshold;
    ink[i] = (invert ? !dark : dark) ? 1 : 0;
  }
  return ink;
}
