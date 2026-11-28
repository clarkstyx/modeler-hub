import { strToU8, zipSync } from "fflate";
import { CARD, type CardParams } from "../core/params";
import { derive, type Layout } from "../core/layout";
import type { Artwork, Issue, Part } from "../core/types";
import { hasErrors, validateParams } from "../core/validateParams";
import { toRecipe } from "../core/recipe";
import { withArena } from "../shared/kernel";
import { validateMesh } from "../shared/mesh";
import { mIntersect } from "../shared/shapes";
import { meshToStl, partsToStl } from "../shared/stl";
import { buildThreeMF } from "../export/threeMF";
import { BODIES, buildCard } from "../geometry/buildCard";

/** PLA, g/cm³, for the weight estimate. */
export const PLA_DENSITY = 1.24;
/** Where the card sits on the bed in the exported files (the preview and the tests use card coordinates). */
export const BED_OFFSET = { x: 85, y: 100 };

export interface GenerateResult {
  /** Print pose, card coordinates: x along the card from the phone end, z up from the bed. */
  parts: Part[];
  layout: Layout | null;
  issues: Issue[];
  volume: number;
  grams: number;
  /** Distinct colours, in filament-slot order. */
  colours: string[];
  meshesChecked: number;
  meshesFailed: number;
  exportable: boolean;
  elapsedMs: number;
}

/** Settings (+ SVG) → the validated card. Requires initKernel(). */
export function generate(params: CardParams, art: Artwork | null): GenerateResult {
  const t0 = Date.now();
  const layout = derive(params);
  const issues = validateParams(params, layout);
  const empty = { parts: [], layout: null, volume: 0, grams: 0, colours: [], meshesChecked: 0, meshesFailed: 0, exportable: false };
  if (hasErrors(issues)) return { ...empty, issues, elapsedMs: Date.now() - t0 };
  return withArena(() => {
    const built = buildCard(params, art, layout);
    issues.push(...built.issues);
    let failed = 0;
    for (const part of built.parts) {
      const r = validateMesh(part.name, part.mesh);
      if (!r.ok) { failed++; for (const e of r.errors) issues.push({ severity: "error", message: `${r.name}: ${e}` }); }
    }
    // The four solids print in place: they must not touch anywhere.
    for (let i = 0; i < BODIES.length; i++)
      for (let j = i + 1; j < BODIES.length; j++) {
        const a = built.solids[BODIES[i]], b = built.solids[BODIES[j]];
        if (mIntersect(a, b).volume() > 0.01 || a.minGap(b, 1) < Math.min(params.gap, params.pivotClear) - 0.03)
          issues.push({ severity: "error", message: `${BODIES[i]} and ${BODIES[j]} would print fused together. Widen the gap or the hinge clearance.` });
      }
    const volume = built.parts.reduce((s, p) => s + p.volume, 0);
    const colours: string[] = [];
    for (const p of built.parts) if (!colours.includes(p.hex)) colours.push(p.hex);
    return {
      parts: built.parts, layout, issues, volume, grams: (volume / 1000) * PLA_DENSITY, colours,
      meshesChecked: built.parts.length, meshesFailed: failed, exportable: !hasErrors(issues), elapsedMs: Date.now() - t0,
    };
  });
}

/** The parts moved to their place on the bed, for the files. */
function onBed(parts: Part[]): Part[] {
  return parts.map((p) => {
    const positions = new Float64Array(p.mesh.positions);
    for (let i = 0; i < positions.length; i += 3) { positions[i] += BED_OFFSET.x; positions[i + 1] += BED_OFFSET.y; }
    return { ...p, mesh: { positions, indices: p.mesh.indices } };
  });
}

export function card3MF(result: GenerateResult, params: CardParams, title: string): Uint8Array {
  if (!result.exportable) throw new Error("Fix the problems shown before downloading.");
  return buildThreeMF(onBed(result.parts), { title, project: JSON.stringify(toRecipe(params), null, 2) });
}

export function cardStl(result: GenerateResult, title: string): Uint8Array {
  if (!result.exportable) throw new Error("Fix the problems shown before downloading.");
  return partsToStl(onBed(result.parts), title);
}

export function readme(result: GenerateResult, params: CardParams, title: string): string {
  const angles = result.layout?.stops.map((s) => `${s.angle.toFixed(0)}°`).join(", ") ?? "";
  return (
    `${title}: a phone stand the size of a bank card (${CARD.length} × ${CARD.width} × ${params.thickness} mm).\n\n` +
    `PRINT: flat as placed, top face up. No supports, no brim. 0.2 mm layers, 3 walls, 100 % infill is fine (it is only ${params.thickness} mm thick).\n` +
    `The card is one print with four parts that are ${params.gap} mm apart: do not scale it, and leave "elephant foot compensation" on.\n` +
    (result.colours.length > 1 ? `COLOURS: ${result.colours.length} filaments (${result.colours.join(", ")}). The text and picture are the top ${params.inlayDepth} mm only.\n` : "") +
    `\nAFTER PRINTING: push the three flaps up from underneath to free them (front lip, big panel, kickstand frame). They may click loose the first time.\n\n` +
    `USE: flip the front lip up. Lift the panel, swing the kickstand frame up behind it, and lower the panel until the frame's bar drops into a groove underneath.\n` +
    `${result.layout?.stops.length ?? 0} grooves give ${angles}. For phones up to ${params.phone} mm thick with their case.\n\n` +
    `Not print-tested yet by Valencia Modelers: print one and check the hinges move before making a batch.\n`
  );
}

/** What each colour is called in the STL set: the card itself, then pattern, text and picture. */
function colourName(parts: Part[]): string {
  const kinds = new Set(parts.map((p) => (BODIES.includes(p.name as (typeof BODIES)[number]) ? "card" : p.name.slice(p.name.indexOf("_") + 1).toLowerCase().replace(/_\d+$/, ""))));
  return [...kinds].join("-");
}

/**
 * 3MF + STLs + README. For slicers that take STL only (and for selling the
 * files): one STL of everything, and one STL per colour in the same position,
 * to load together as one object with several parts.
 */
export function cardZip(result: GenerateResult, params: CardParams, title: string): Uint8Array {
  const files: Record<string, Uint8Array> = { [`${title}.3mf`]: card3MF(result, params, title), [`${title}.stl`]: cardStl(result, title) };
  const placed = onBed(result.parts);
  let note = "";
  if (result.colours.length > 1) {
    result.colours.forEach((hex, i) => {
      const group = placed.filter((p) => p.hex === hex);
      const name = `colours/${i + 1}-${colourName(group)}.stl`;
      files[name] = group.length === 1 ? meshToStl(group[0].mesh, title) : partsToStl(group, title);
      note += `  ${name}  ${hex}\n`;
    });
    note = `\nSTL BY COLOUR (folder "colours"): the files share one position. Drag them into the slicer together, answer Yes to ` +
      `"load as a single object with multiple parts", and give each part its filament:\n${note}`;
  }
  files["README.txt"] = strToU8(readme(result, params, title) + note);
  return zipSync(files, { level: 6 });
}

export { withArena };
