import { zipSync, strToU8 } from "fflate";
import type { TokenParams } from "../core/params";
import type { Issue, Part, TriMesh } from "../core/types";
import { hasErrors, validateParams } from "../core/validateParams";
import { toRecipe } from "../core/recipe";
import { withArena } from "../shared/kernel";
import { validateMesh } from "../shared/mesh";
import { meshToStl, partsToStlZip } from "../shared/stl";
import { buildThreeMF } from "../export/threeMF";
import { CALIBRATION, EMPTY_INFO, buildCalibration, buildToken, type TokenInfo } from "../geometry/buildToken";

export interface GenerateResult {
  parts: Part[];
  solid: TriMesh | null;
  issues: Issue[];
  info: TokenInfo;
  meshesChecked: number;
  meshesFailed: number;
  exportable: boolean;
  elapsedMs: number;
}

function checkParts(parts: Part[], issues: Issue[]) {
  let failed = 0;
  for (const part of parts) {
    const r = validateMesh(part.name, part.mesh);
    if (!r.ok) { failed++; for (const e of r.errors) issues.push({ severity: "error", message: `${r.name}: ${e}` }); }
  }
  return failed;
}

/** Settings → validated parts. Requires initKernel(). */
export function generate(params: TokenParams): GenerateResult {
  const t0 = Date.now();
  const issues = validateParams(params);
  if (hasErrors(issues)) return { parts: [], solid: null, issues, info: EMPTY_INFO, meshesChecked: 0, meshesFailed: 0, exportable: false, elapsedMs: Date.now() - t0 };
  return withArena(() => {
    const built = buildToken(params);
    issues.push(...built.issues);
    const failed = checkParts(built.parts, issues);
    if (built.solid) { const r = validateMesh("TOKEN", built.solid); if (!r.ok) for (const e of r.errors) issues.push({ severity: "error", message: `TOKEN: ${e}` }); }
    return { parts: built.parts, solid: built.solid, issues, info: built.info, meshesChecked: built.parts.length, meshesFailed: failed, exportable: !hasErrors(issues) && built.parts.length > 0, elapsedMs: Date.now() - t0 };
  });
}

export const token3MF = (result: GenerateResult, params: TokenParams, title: string) =>
  buildThreeMF(result.parts, { title, project: JSON.stringify(toRecipe(params)) });

/** One plain solid: the whole token in a single colour, artwork left out. */
export function tokenStl(result: GenerateResult, title: string): Uint8Array {
  if (!result.solid) throw new Error("Nothing to export.");
  return meshToStl(result.solid, title);
}

/** One STL per colour part, all in the same position, for slicers that do not read colour 3MF. */
export const tokenStlZip = (result: GenerateResult, title: string) => partsToStlZip(result.parts, title);

/** Three blank tokens (A, B, C) in one 3MF plus one STL each, to find the size that works in a real cart. */
export function calibrationZip(params: TokenParams): Uint8Array {
  return withArena(() => {
    const parts = buildCalibration(params);
    const issues: Issue[] = [];
    if (checkParts(parts, issues)) throw new Error(issues.map((i) => i.message).join(" "));
    const files: Record<string, Uint8Array> = { "cart-token-calibration.3mf": buildThreeMF(parts, { title: "Cart token calibration" }) };
    for (const part of parts) files[`sample-${part.object.toLowerCase()}.stl`] = meshToStl(part.mesh, part.object);
    files["README.txt"] = strToU8(
      "Cart token calibration\n\nThree blank tokens. Only the coin diameter and the thickness differ:\n\n" +
        CALIBRATION.map((c) => `  Sample ${c.id}: ${c.coinDiameter.toFixed(2)} mm diameter x ${c.thickness.toFixed(2)} mm thick`).join("\n") +
        "\n\nOn the plate they lie left to right as A, B, C. They look the same, so write the letter on each with a marker as you take it off.\n" +
        "Print flat, no supports. Measure each with calipers, then try each in a real cart lock: it should push in, release the chain and come back out.\n" +
        "Nothing here has been tested in a cart yet.\n",
    );
    return zipSync(files, { level: 6 });
  });
}
