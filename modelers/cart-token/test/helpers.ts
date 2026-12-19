import { deflateSync } from "node:zlib";
import { strFromU8, unzipSync } from "fflate";
import jsQR from "jsqr";
import type { TriMesh } from "../src/core/types";

export interface FilePart { name: string; hex: string; mesh: TriMesh }

/** Reads the meshes and colours back out of a 3MF file, the way a slicer would. */
export function read3MF(bytes: Uint8Array): { parts: FilePart[]; objects: string[]; files: string[]; settings: string } {
  const files = unzipSync(bytes);
  const xml = strFromU8(files["3D/3dmodel.model"]);
  const colours = new Map<string, string>();
  for (const m of xml.matchAll(/<m:colorgroup id="(\d+)"><m:color color="(#[0-9A-F]{6})FF"\/>/g)) colours.set(m[1], m[2]);
  const parts: FilePart[] = [];
  for (const m of xml.matchAll(/<object id="\d+" type="model" name="([^"]+)" pid="(\d+)" pindex="0"><mesh><vertices>(.*?)<\/vertices><triangles>(.*?)<\/triangles>/gs)) {
    const pos: number[] = [];
    for (const v of m[3].matchAll(/x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)) pos.push(+v[1], +v[2], +v[3]);
    const idx: number[] = [];
    for (const t of m[4].matchAll(/v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)) idx.push(+t[1], +t[2], +t[3]);
    parts.push({ name: m[1], hex: colours.get(m[2])!, mesh: { positions: Float64Array.from(pos), indices: Uint32Array.from(idx) } });
  }
  const objects = [...xml.matchAll(/<object id="\d+" type="model" name="([^"]+)"><components>/g)].map((m) => m[1]);
  return { parts, objects, files: Object.keys(files), settings: strFromU8(files["Metadata/model_settings.config"]) };
}

/** Reads a binary STL into a welded mesh (STL stores loose triangles in 32-bit numbers). */
export function readStl(bytes: Uint8Array): TriMesh {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const nt = dv.getUint32(80, true);
  const seen = new Map<string, number>();
  const pos: number[] = [];
  const idx: number[] = [];
  for (let t = 0; t < nt; t++)
    for (let k = 0; k < 3; k++) {
      const o = 84 + t * 50 + 12 + k * 12;
      const p = [dv.getFloat32(o, true), dv.getFloat32(o + 4, true), dv.getFloat32(o + 8, true)];
      const key = p.join(",");
      let i = seen.get(key);
      if (i === undefined) { i = pos.length / 3; seen.set(key, i); pos.push(...p); }
      idx.push(i);
    }
  return { positions: Float64Array.from(pos), indices: Uint32Array.from(idx) };
}

export function bounds(meshes: TriMesh[]) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const m of meshes) for (let i = 0; i < m.positions.length; i++) { const k = i % 3, v = m.positions[i]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
  return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
}

export function volumeOf(m: TriMesh): number {
  const P = m.positions, I = m.indices;
  let v = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]);
  }
  return v / 6;
}

export interface Picture { width: number; height: number; data: Uint8ClampedArray; pxPerMm: number }

/**
 * A straight-on (orthographic) picture of one face, drawn from the triangles
 * that lie in that face's plane and nothing else. "front" looks down on the
 * top face; "back" looks at the bottom face with the token flipped over, the
 * way a person holding it would see it.
 */
export function renderFace(parts: FilePart[], face: "front" | "back", thickness: number, pxPerMm = 30, halfSize = 14.5): Picture {
  const size = Math.round(halfSize * 2 * pxPerMm);
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  const z = face === "front" ? thickness : 0;
  for (const part of parts) {
    const rgb = [1, 3, 5].map((i) => parseInt(part.hex.slice(i, i + 2), 16));
    const P = part.mesh.positions, I = part.mesh.indices;
    for (let t = 0; t < I.length; t += 3) {
      const v = [I[t], I[t + 1], I[t + 2]];
      if (!v.every((i) => Math.abs(P[i * 3 + 2] - z) < 1e-6)) continue;
      // Picture coordinates: x to the right (mirrored for the back), y down.
      const pts = v.map((i) => [((face === "front" ? P[i * 3] : -P[i * 3]) + halfSize) * pxPerMm, (halfSize - P[i * 3 + 1]) * pxPerMm]);
      const [a, b, c] = pts;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(area) < 1e-12) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(size - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(size - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5, py = y + 0.5;
          const w0 = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
          const w1 = ((c[0] - b[0]) * (py - b[1]) - (c[1] - b[1]) * (px - b[0])) / area;
          const w2 = ((a[0] - c[0]) * (py - c[1]) - (a[1] - c[1]) * (px - c[0])) / area;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          data.set(rgb, (y * size + x) * 4);
        }
    }
  }
  return { width: size, height: size, data, pxPerMm };
}

/** Independent QR reader (jsQR, not the library that made the code). Returns the decoded text or null. */
export function decodeQr(pic: { width: number; height: number; data: Uint8ClampedArray }): string | null {
  return jsQR(pic.data, pic.width, pic.height, { inversionAttempts: "dontInvert" })?.data ?? null;
}

/** Flips a picture left to right. */
export function mirrored(pic: Picture): Picture {
  const data = new Uint8ClampedArray(pic.data.length);
  for (let y = 0; y < pic.height; y++)
    for (let x = 0; x < pic.width; x++) data.set(pic.data.subarray((y * pic.width + x) * 4, (y * pic.width + x) * 4 + 4), (y * pic.width + (pic.width - 1 - x)) * 4);
  return { ...pic, data };
}

export function toPng(pic: { width: number; height: number; data: Uint8ClampedArray }): Uint8Array {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf: Uint8Array) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, body: Uint8Array) => {
    const out = new Uint8Array(12 + body.length);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, body.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(body, 8);
    dv.setUint32(8 + body.length, crc(out.subarray(4, 8 + body.length)));
    return out;
  };
  const head = new Uint8Array(13);
  const hv = new DataView(head.buffer);
  hv.setUint32(0, pic.width); hv.setUint32(4, pic.height);
  head.set([8, 6, 0, 0, 0], 8);
  const raw = new Uint8Array(pic.height * (pic.width * 4 + 1));
  for (let y = 0; y < pic.height; y++) raw.set(pic.data.subarray(y * pic.width * 4, (y + 1) * pic.width * 4), y * (pic.width * 4 + 1) + 1);
  const parts = [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** A plain picture of a QR matrix (with its quiet zone), for checking the code before any geometry exists. */
export function matrixPicture(dark: Uint8Array, size: number, px = 8, quiet = 4): Picture {
  const n = (size + 2 * quiet) * px;
  const data = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (dark[r * size + c])
    for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) data.set([0, 0, 0], (((r + quiet) * px + y) * n + (c + quiet) * px + x) * 4);
  return { width: n, height: n, data, pxPerMm: px };
}

/** Reads each QR square's colour at its centre from a straight-on picture of an unturned, centred code: 1 = dark. */
export function readModules(pic: Picture, size: number, moduleSize: number): number[] {
  const out: number[] = [];
  for (let row = 0; row < size; row++)
    for (let col = 0; col < size; col++) {
      const x = Math.floor(pic.width / 2 + (col - size / 2 + 0.5) * moduleSize * pic.pxPerMm);
      const y = Math.floor(pic.height / 2 + (row - size / 2 + 0.5) * moduleSize * pic.pxPerMm);
      const i = (y * pic.width + x) * 4;
      out.push(pic.data[i] + pic.data[i + 1] + pic.data[i + 2] < 384 ? 1 : 0);
    }
  return out;
}
