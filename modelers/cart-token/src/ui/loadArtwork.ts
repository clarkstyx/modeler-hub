import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import type { LogoArt } from "../core/params";
import type { Ring } from "../core/types";
import { maskToRings, rasterToMask, type RasterSource } from "../core/trace";

function signedArea(r: Ring): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return a / 2;
}
/** Outer rings one way round, holes the other, so "Positive" filling works. */
const wound = (r: Ring, outer: boolean): Ring => ((outer ? signedArea(r) >= 0 : signedArea(r) <= 0) ? r : r.slice().reverse());

function hexOf(fill: string, fallback: string): string {
  const m = fill.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return `#${fallback.toUpperCase()}`;
  return `#${(m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1]).toUpperCase()}`;
}

/**
 * SVG → one set of outlines per fill colour, in drawing order (same approach as
 * the Cookie Cutter and the box modeler). Runs on the main thread because the
 * SVG parser needs the DOM. y is flipped so up is up.
 */
export function parseSvgLogo(text: string, name: string): LogoArt {
  const data = new SVGLoader().parse(text);
  const layers: LogoArt["layers"] = [];
  for (const path of data.paths) {
    const style = path.userData?.style as { fill?: string; fillOpacity?: number } | undefined;
    const fill = style?.fill;
    if (!fill || fill === "none" || (style?.fillOpacity ?? 1) === 0) continue;
    const hex = hexOf(fill, path.color.getHexString());
    const rings: Ring[] = [];
    for (const shape of SVGLoader.createShapes(path)) {
      const { shape: outline, holes } = shape.extractPoints(12);
      const o: Ring = outline.map((p) => [p.x, -p.y]);
      if (o.length >= 3) rings.push(wound(o, true));
      for (const h of holes) {
        const r: Ring = h.map((p) => [p.x, -p.y]);
        if (r.length >= 3) rings.push(wound(r, false));
      }
    }
    if (!rings.length) continue;
    const prev = layers[layers.length - 1];
    if (prev && prev.hex === hex) prev.rings.push(...rings);
    else layers.push({ hex, rings });
  }
  if (!layers.length) throw new Error("No filled shapes found in this SVG. Outline-only drawings need their paths filled.");
  return { name, source: "svg", layers };
}

const MAX_PIXELS = 360;

/** Reads a PNG/JPG/WebP into brightness and see-through values, shrunk to at most 360 pixels a side. */
export async function loadRaster(file: File): Promise<RasterSource & { suggestThreshold: number; suggestInvert: boolean }> {
  const bitmap = await createImageBitmap(file);
  const k = Math.min(1, MAX_PIXELS / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * k)), h = Math.max(1, Math.round(bitmap.height * k));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const gray = new Uint8Array(w * h), alpha = new Uint8Array(w * h);
  let clear = 0, edge = 0, edgeDark = 0;
  for (let i = 0; i < w * h; i++) {
    gray[i] = Math.round(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]);
    alpha[i] = px[i * 4 + 3];
    if (alpha[i] < 128) clear++;
    const x = i % w, y = (i - x) / w;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { edge++; if (alpha[i] >= 128 && gray[i] < 128) edgeDark++; }
  }
  // A see-through background: everything solid is the logo. A dark border: the logo is the light part.
  const transparent = clear > w * h * 0.02;
  return { w, h, gray, alpha, suggestThreshold: transparent ? 255 : 128, suggestInvert: !transparent && edgeDark > edge / 2 };
}

/** Picture → one-colour outlines, by brightness. Nothing is cropped: the whole traced shape is scaled to fit later. */
export function rasterToLogo(src: RasterSource, threshold: number, invert: boolean, name: string): LogoArt {
  const rings = maskToRings(rasterToMask(src, threshold, invert), src.w, src.h);
  if (!rings.length) throw new Error("Nothing left of the picture at this threshold. Move the threshold slider or tick Invert.");
  return { name, source: "image", layers: [{ hex: "#000000", rings }] };
}
