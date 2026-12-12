import { CARD_STYLE_LABELS, DECO_LABELS, DEFAULT_PARAMS, FONT_LABELS, ICON_LABELS, LIMITS, PATTERN_LABELS, TEXT_TURN_LABELS, type CardParams } from "./params";

const CHOICES: Partial<Record<keyof CardParams, string[]>> = {
  decoStyle: Object.keys(DECO_LABELS),
  cardStyle: Object.keys(CARD_STYLE_LABELS),
  pattern: Object.keys(PATTERN_LABELS),
  textTurn: Object.keys(TEXT_TURN_LABELS),
  icon: Object.keys(ICON_LABELS),
  font: Object.keys(FONT_LABELS),
};
const COLOURS: (keyof CardParams)[] = ["baseColor", "panelColor", "propColor", "patternColor", "textColor", "iconColor"];

export interface Recipe {
  app: "card-stand";
  version: 1;
  params: CardParams;
}

export function toRecipe(params: CardParams): Recipe {
  return { app: "card-stand", version: 1, params };
}

/** Tolerant loader: unknown keys dropped, missing ones defaulted, numbers clamped. */
export function parseRecipe(json: string | object): CardParams {
  const raw = typeof json === "string" ? JSON.parse(json) : json;
  if (!raw || typeof raw !== "object") throw new Error("Not a card stand settings file.");
  const r = raw as { params?: Record<string, unknown> };
  const src = (r.params && typeof r.params === "object" ? r.params : raw) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...DEFAULT_PARAMS };
  for (const key of Object.keys(DEFAULT_PARAMS) as (keyof CardParams)[]) {
    const v = src[key];
    const def = DEFAULT_PARAMS[key];
    if (v === undefined || v === null) continue;
    if (typeof def === "number") {
      const n = Number(v);
      if (!Number.isFinite(n)) continue;
      const lim = (LIMITS as Record<string, { min: number; max: number } | undefined>)[key];
      out[key] = lim ? Math.min(lim.max, Math.max(lim.min, n)) : n;
      if (key === "angleCount") out[key] = Math.round(out[key] as number);
    } else if (typeof def === "string" && typeof v === "string") {
      if (COLOURS.includes(key)) { if (/^#[0-9a-f]{6}$/i.test(v)) out[key] = v.toUpperCase(); }
      else if (!CHOICES[key] || CHOICES[key]!.includes(v)) out[key] = key === "line1" || key === "line2" ? v.slice(0, 40) : v;
    }
  }
  return out as unknown as CardParams;
}
