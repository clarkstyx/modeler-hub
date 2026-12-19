import { HOLE_TO_COIN, MAX_QR_LENGTH, MAX_TEXT_LENGTH, MIN_CORE, MIN_RING_WALL, derive, type SideParams, type TokenParams } from "./params";
import type { Issue } from "./types";
import { missingCharacters } from "../shared/textShapes";
import { solveNeck } from "./outline";
import { qrPayload } from "./qr";

const mm = (v: number) => `${v.toFixed(2)} mm`;

function sideRules(name: string, s: SideParams, issues: Issue[]) {
  if (s.type === "text") {
    const t = s.text.trim();
    if (!t) issues.push({ severity: "info", message: `${name}: no letters yet, so this side stays blank.` });
    if (t.length > MAX_TEXT_LENGTH) issues.push({ severity: "error", message: `${name}: the text is too long (${t.length} letters, at most ${MAX_TEXT_LENGTH}).` });
    const missing = missingCharacters(t, s.font);
    if (missing.length) issues.push({ severity: "error", message: `${name}: the font has no shape for ${missing.join(" ")}. Try another font or remove them.` });
  }
  if (s.type === "qr") {
    const text = qrPayload(s.qrKind, s.qrContent);
    if (!text) issues.push({ severity: "info", message: `${name}: type a link for the QR code. Until then this side stays blank.` });
    if (text.length > MAX_QR_LENGTH) issues.push({ severity: "error", message: `${name}: the QR text is too long (${text.length} characters, at most ${MAX_QR_LENGTH}).` });
  }
  if (s.type === "logo" && !s.logo) issues.push({ severity: "info", message: `${name}: upload an SVG or a picture of your logo. Until then this side stays blank.` });
}

/** Rules checked before any geometry is built. */
export function validateParams(p: TokenParams): Issue[] {
  const issues: Issue[] = [];
  const d = derive(p);
  const err = (message: string) => issues.push({ severity: "error", message });

  if (d.ringWall < MIN_RING_WALL - 1e-9)
    err(`The wall around the keyring hole is ${mm(d.ringWall)}; it needs ${mm(MIN_RING_WALL)}. Make the hole ${mm(d.maxHole)} or smaller, or the keyring circle larger.`);
  if (p.neckWidth > p.ringDiameter - 1)
    err(`The neck (${mm(p.neckWidth)}) must be at least 1 mm narrower than the keyring circle (${mm(p.ringDiameter)}).`);
  if (p.ringDiameter > p.coinDiameter - 4) err("The keyring circle must be at least 4 mm smaller than the coin.");
  const holeGap = d.ringY - p.holeDiameter / 2 - d.coinR;
  if (holeGap < HOLE_TO_COIN - 1e-9)
    err(`The keyring hole would sit ${holeGap < 0 ? "inside" : "too close to"} the coin. Make the token at least ${mm(p.coinDiameter + p.ringDiameter / 2 + p.holeDiameter / 2 + HOLE_TO_COIN)} long.`);
  else if (!solveNeck(d.coinR, d.ringR, d.ringY, p.neckWidth)) err("These sizes do not make a smooth neck. Try a narrower neck or a longer token.");
  if (p.chamfer > p.thickness / 2 - 0.3) err(`The edge chamfer (${mm(p.chamfer)}) is too big for a ${mm(p.thickness)} thick token.`);
  if (d.sides && p.artworkMargin < p.chamfer + 0.4)
    err(`The artwork margin (${mm(p.artworkMargin)}) must be at least ${mm(p.chamfer + 0.4)} so artwork stays clear of the chamfer.`);
  if (d.safeDiameter < 8 && d.sides) err("The safe circle for artwork is under 8 mm. Use a smaller margin or a bigger coin.");

  if (d.sides) {
    if (d.inlay < p.layerHeight - 1e-9)
      err(`A ${mm(p.thickness)} token cannot hold ${d.sides === 2 ? "two inlays" : "an inlay"} of one ${mm(p.layerHeight)} layer and keep a ${mm(MIN_CORE)} solid core. Make it thicker or leave one side blank.`);
    else if (d.inlayReduced)
      issues.push({ severity: "warning", message: `Inlay depth lowered from ${mm(p.inlayDepth)} to ${mm(d.inlay)} so a ${mm(MIN_CORE)} solid core stays in the middle.` });
    const layers = d.inlay / p.layerHeight;
    if (d.inlay >= p.layerHeight && Math.abs(layers - Math.round(layers)) > 0.02) {
      const down = Math.max(1, Math.floor(layers + 1e-6)) * p.layerHeight;
      issues.push({ severity: "info", message: `The ${mm(d.inlay)} inlay is ${layers.toFixed(1)} layers at ${mm(p.layerHeight)}. The slicer rounds that; ${mm(down)} (${Math.round(down / p.layerHeight)} layers) changes colour exactly on a layer.` });
    }
  }
  const tLayers = p.thickness / p.layerHeight;
  if (Math.abs(tLayers - Math.round(tLayers)) > 0.02)
    issues.push({ severity: "info", message: `${mm(p.thickness)} is ${tLayers.toFixed(2)} layers at ${mm(p.layerHeight)}: the slicer will print ${Math.round(tLayers)} layers = ${mm(Math.round(tLayers) * p.layerHeight)}. Check the layer count in the slicer preview.` });

  sideRules("Front", p.front, issues);
  sideRules("Back", p.back, issues);
  return issues;
}

export const hasErrors = (issues: Issue[]) => issues.some((i) => i.severity === "error");
