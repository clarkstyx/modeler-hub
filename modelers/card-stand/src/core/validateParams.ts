import type { CardParams } from "./params";
import type { Layout } from "./layout";
import type { Issue } from "./types";

/** Rules checked before any geometry is built. Errors block export. */
export function validateParams(p: CardParams, layout: Layout): Issue[] {
  const issues: Issue[] = [];
  const err = (message: string) => issues.push({ severity: "error", message });
  const warn = (message: string) => issues.push({ severity: "warning", message });
  for (const m of layout.problems) err(m);
  const need = 7 * (Math.round(p.angleCount) - 1);
  if (p.angleHigh - p.angleLow < need) err(`With ${Math.round(p.angleCount)} angles the steepest must be at least ${need}° above the shallowest (7° a step), or the grooves run together.`);
  if (p.decoStyle !== "none" && p.inlayDepth < 2 * p.layerHeight - 1e-9) warn(`The colours are thinner than two layers (${(2 * p.layerHeight).toFixed(2)} mm): the body colour may show through.`);
  if (p.gap < 0.35) warn("Under 0.35 mm between the parts they can fuse on some printers. Print one to check before making many.");
  if (p.thickness > 3.2) warn("Over about 3 mm the card is a tight fit in most wallet slots.");
  const colours = new Set([p.baseColor, p.panelColor, p.propColor].map((c) => c.toUpperCase()));
  if (colours.size > 1) issues.push({ severity: "info", message: "Parts in different colours print side by side on every layer: that needs a multi-colour printer and many filament swaps." });
  return issues;
}

export const hasErrors = (issues: Issue[]) => issues.some((i) => i.severity === "error");
