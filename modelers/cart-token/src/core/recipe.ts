import { ART_LABELS, COIN_PRESETS, DEFAULT_PARAMS, DEFAULT_SIDE, FONT_LABELS, LIMITS, MAX_QR_LENGTH, MAX_TEXT_LENGTH, QR_KIND_LABELS, SIDE_LIMITS, type LogoArt, type SideParams, type TokenParams } from "./params";

export interface Recipe { app: "cart-token"; version: 1; params: TokenParams }
export const toRecipe = (params: TokenParams): Recipe => ({ app: "cart-token", version: 1, params });

const CHOICES: Record<string, string[]> = {
  coinPreset: [...Object.keys(COIN_PRESETS), "custom"],
  type: Object.keys(ART_LABELS),
  font: Object.keys(FONT_LABELS),
  qrKind: Object.keys(QR_KIND_LABELS),
  qrLevel: ["L", "M"],
  logoColours: ["single", "original"],
};
const TEXT_MAX: Record<string, number> = { text: MAX_TEXT_LENGTH, qrContent: MAX_QR_LENGTH };
const HEX = /^#[0-9a-fA-F]{6}$/;

function parseLogo(v: unknown): LogoArt | null {
  const raw = v as Partial<LogoArt> | null;
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.layers)) return null;
  const layers: LogoArt["layers"] = [];
  for (const l of raw.layers) {
    if (!l || !Array.isArray(l.rings)) continue;
    const rings = l.rings
      .filter((r) => Array.isArray(r) && r.length >= 3)
      .map((r) => r.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map((p) => [Number(p[0]), Number(p[1])] as [number, number]))
      .filter((r) => r.length >= 3);
    if (rings.length) layers.push({ hex: typeof l.hex === "string" && HEX.test(l.hex) ? l.hex.toUpperCase() : "#000000", rings });
  }
  if (!layers.length) return null;
  return { name: typeof raw.name === "string" ? raw.name.slice(0, 80) : "logo", source: raw.source === "svg" || raw.source === "image" ? raw.source : "sample", layers };
}

/** Copies known keys from `src` over `def`: wrong types dropped, numbers clamped, choices checked. */
function tolerant<T extends object>(def: T, src: Record<string, unknown>, limits: Record<string, { min: number; max: number } | undefined>): T {
  const out = { ...def } as Record<string, unknown>;
  for (const key of Object.keys(def)) {
    const v = src[key];
    const d = (def as Record<string, unknown>)[key];
    if (v === undefined || v === null || key === "front" || key === "back" || key === "logo") continue;
    if (typeof d === "number") {
      const n = Number(v);
      if (!Number.isFinite(n)) continue;
      const lim = limits[key];
      out[key] = lim ? Math.min(lim.max, Math.max(lim.min, n)) : n;
    } else if (typeof d === "boolean") out[key] = Boolean(v);
    else if (typeof d === "string" && typeof v === "string") {
      if (/color$/i.test(key)) { if (HEX.test(v)) out[key] = v.toUpperCase(); }
      else if (CHOICES[key]) { if (CHOICES[key].includes(v)) out[key] = v; }
      else out[key] = v.slice(0, TEXT_MAX[key] ?? 200);
    }
  }
  return out as T;
}

function parseSide(v: unknown): SideParams {
  const src = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return { ...tolerant(DEFAULT_SIDE, src, SIDE_LIMITS), logo: parseLogo(src.logo) };
}

/** Tolerant loader: unknown keys dropped, missing ones defaulted, numbers clamped. */
export function parseRecipe(json: string | object): TokenParams {
  const raw = typeof json === "string" ? JSON.parse(json) : json;
  if (!raw || typeof raw !== "object") throw new Error("Not a cart token settings file.");
  const r = raw as { params?: Record<string, unknown> };
  const src = (r.params && typeof r.params === "object" ? r.params : raw) as Record<string, unknown>;
  const base = tolerant(DEFAULT_PARAMS, src, LIMITS);
  return { ...base, front: src.front ? parseSide(src.front) : { ...DEFAULT_PARAMS.front }, back: parseSide(src.back) };
}
