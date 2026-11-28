/**
 * Export validation: the presets, every card shape with every pattern, every picture, every font with the whole
 * alphabet, and the ends of the fit sliders are built headlessly; every part
 * must be watertight and the four solids must not touch. Writes out/*.3mf
 * (and one STL) for a look in the slicer.
 *
 *   npm run validate
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import { initKernel } from "../src/shared/kernel";
import { CARD_STYLE_LABELS, DEFAULT_PARAMS, FONT_LABELS, ICON_LABELS, PATTERN_LABELS, PRESETS, type CardParams, type CardStyle, type IconId, type PatternId } from "../src/core/params";
import { card3MF, cardStl, generate } from "../src/pipeline/generate";

await initKernel();
mkdirSync("out", { recursive: true });
const P = (patch: Partial<CardParams>): CardParams => ({ ...DEFAULT_PARAMS, ...patch });

const cases: [string, CardParams][] = [["default", P({})]];
for (const pr of PRESETS) cases.push([`preset-${pr.id}`, P(pr.set)]);
for (const icon of Object.keys(ICON_LABELS) as IconId[]) if (icon !== "none" && icon !== "svg") cases.push([`icon-${icon}`, P({ icon, iconSize: 14, iconX: 10, iconY: 12 })]);
for (const style of Object.keys(CARD_STYLE_LABELS) as CardStyle[])
  for (const pattern of Object.keys(PATTERN_LABELS) as PatternId[]) if (pattern !== "none") cases.push([`${style}-${pattern}`, P({ cardStyle: style, pattern })]);
for (const font of Object.keys(FONT_LABELS)) {
  cases.push([`font-${font}-upper`, P({ font, line1: "ABCDEFGHIJKLM", line2: "NOPQRSTUVWXYZ", line1Size: 5, line2Size: 5, line1X: 0, line2X: 0 })]);
  cases.push([`font-${font}-lower`, P({ font, line1: "abcdefghijklm", line2: "nopqrstuvwxyz 0123456789", line1Size: 5, line2Size: 4, line1X: 0, line2X: 0 })]);
}
cases.push(
  ["engraved", P({ decoStyle: "engrave" })],
  ["upright-name", P({ textTurn: "upright", line1: "ALEXANDER", line1Size: 5, line1X: 14, line1Y: 0, line2: "" })],
  ["three-angles", P({ angleCount: 3 })],
  ["five-angles", P({ angleCount: 5, angleLow: 40, angleHigh: 78 })],
  ["two-tone", P({ panelColor: "#F2B33D", propColor: "#FFFFFF" })],
  ["text-everywhere", P({ line1: "WWWWWWWWWWWW", line1Size: 12, line1X: 0, line1Y: 8, line2: "MMMMMMMMMMMM", line2Size: 12, line2X: 0, line2Y: -10, icon: "none" })],
  ["thin-2.6", P({ thickness: 2.6, grooveWidth: 2, inlayDepth: 0.4 })],
  ["thick-4", P({ thickness: 4 })],
  ["tight-fit", P({ gap: 0.3, pivotClear: 0.2 })],
  ["loose-fit", P({ gap: 0.6, pivotClear: 0.45 })],
  ["phone-8-lip-4", P({ phone: 8, lipHeight: 4 })],
  ["phone-14-lip-10", P({ phone: 14, lipHeight: 10 })],
  ["angles-40-80", P({ angleLow: 40, angleHigh: 80 })],
  ["angles-50-72", P({ angleLow: 50, angleHigh: 72 })],
  ["narrow-rails", P({ rail: 3.5, arm: 3, bar: 3.5 })],
  ["wide-rails", P({ rail: 6, arm: 6, bar: 6 })],
);

let failed = false;
for (const [name, p] of cases) {
  const r = generate(p, null);
  const errors = r.issues.filter((i) => i.severity === "error").map((i) => i.message);
  const ok = errors.length === 0 && r.meshesFailed === 0 && r.exportable;
  if (!ok) failed = true;
  const notes = r.issues.filter((i) => i.severity === "warning").map((i) => i.message);
  console.log(`${ok ? "ok  " : "FAIL"} ${name.padEnd(22)} ${r.parts.length} parts, ${r.colours.length} colour(s), ${r.grams.toFixed(1)} g, ${r.elapsedMs} ms${notes.length ? "  ⚠ " + notes.length : ""}${errors.length ? "  " + errors.slice(0, 3).join(" | ") : ""}`);
  if (!ok) continue;
  const bytes = card3MF(r, p, name);
  const model = strFromU8(unzipSync(bytes)["3D/3dmodel.model"]);
  if ((model.match(/<item /g) ?? []).length !== 1) { console.log("     3MF should hold one object"); failed = true; }
  writeFileSync(`out/${name}.3mf`, bytes);
  if (name === "default") writeFileSync(`out/${name}.stl`, cardStl(r, name));
}
console.log(failed ? "\nSome cases FAILED." : `\nAll ${cases.length} cases passed. 3MF files are in out/.`);
process.exit(failed ? 1 : 0);
