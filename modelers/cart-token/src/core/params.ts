import type { FontId } from "../shared/textShapes";
import type { Ring } from "../shared/types";
export type { FontId };

/**
 * Every setting of the cart token, in millimetres. The token prints flat: the
 * back face on the bed, the front face up. Artwork is a flush inlay, so the
 * outside of the token is the same size whatever is on it.
 */
export type ArtType = "blank" | "cart" | "logo" | "qr" | "text";
export type QrKind = "website" | "facebook" | "instagram" | "url" | "text";
export type QrLevel = "L" | "M";
export type LogoColours = "single" | "original";

/** Uploaded artwork, already flattened to outlines (y up, any unit: it is scaled to fit). */
export interface LogoArt {
  name: string;
  source: "svg" | "image" | "sample";
  layers: { hex: string; rings: Ring[] }[];
}

export interface SideParams {
  type: ArtType;
  /** Colour of the icon, the letters, a one-colour logo or the QR squares. */
  color: string;
  /** Colour of the round patch behind a QR code. */
  bgColor: string;
  text: string;
  font: FontId;
  qrKind: QrKind;
  qrContent: string;
  qrLevel: QrLevel;
  /** Lets a QR code with squares under 0.45 mm be exported anyway. */
  qrAllowSmall: boolean;
  logo: LogoArt | null;
  logoColours: LogoColours;
  /** Picture uploads: pixels darker than this (0-255) become artwork. */
  threshold: number;
  invert: boolean;
  /** Smooths away details smaller than this. */
  detail: number;
  /** 1 = as large as fits inside the safe circle. */
  scale: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
}

export interface TokenParams {
  coinPreset: CoinPresetId;
  coinDiameter: number;
  thickness: number;
  overallLength: number;
  neckWidth: number;
  ringDiameter: number;
  holeDiameter: number;
  chamfer: number;
  bodyColor: string;
  front: SideParams;
  back: SideParams;
  nozzle: number;
  layerHeight: number;
  artworkMargin: number;
  inlayDepth: number;
}

/**
 * Coin sizes the token can stand in for. `verified` stays false until a printed
 * token has been tried in a real cart lock; add other countries' coins here.
 */
export interface CoinPreset { label: string; coinDiameter: number; thickness: number; note: string; verified: boolean }
export const COIN_PRESETS = {
  loonie: { label: "Canadian loonie (26.50 × 1.95 mm)", coinDiameter: 26.5, thickness: 1.95, note: "Nominal size of the Canadian one-dollar coin.", verified: false },
  loonie200: { label: "Loonie test, 2.00 mm thick (0.20 mm layers)", coinDiameter: 26.5, thickness: 2.0, note: "Ten whole 0.20 mm layers, to compare with the 1.95 mm nominal size.", verified: false },
} as const satisfies Record<string, CoinPreset>;
export type CoinPresetId = keyof typeof COIN_PRESETS | "custom";

export const DEFAULT_SIDE: SideParams = {
  type: "blank",
  color: "#FFFFFF",
  bgColor: "#FFFFFF",
  text: "AB",
  font: "rounded",
  qrKind: "website",
  qrContent: "https://example.com",
  qrLevel: "M",
  qrAllowSmall: false,
  logo: null,
  logoColours: "single",
  threshold: 128,
  invert: false,
  detail: 0.1,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
};

export const DEFAULT_PARAMS: TokenParams = {
  coinPreset: "loonie",
  coinDiameter: 26.5,
  thickness: 1.95,
  overallLength: 52,
  neckWidth: 8,
  ringDiameter: 13,
  holeDiameter: 5.5,
  chamfer: 0.25,
  bodyColor: "#6A2DB8",
  front: { ...DEFAULT_SIDE, type: "cart" },
  back: { ...DEFAULT_SIDE },
  nozzle: 0.4,
  layerHeight: 0.2,
  artworkMargin: 1,
  inlayDepth: 0.4,
};

export const LIMITS = {
  coinDiameter: { min: 18, max: 34, step: 0.05 },
  thickness: { min: 1.4, max: 3.2, step: 0.05 },
  overallLength: { min: 36, max: 80, step: 0.5 },
  neckWidth: { min: 4, max: 16, step: 0.5 },
  ringDiameter: { min: 9, max: 20, step: 0.5 },
  holeDiameter: { min: 3, max: 12, step: 0.1 },
  chamfer: { min: 0, max: 0.6, step: 0.05 },
  nozzle: { min: 0.2, max: 0.8, step: 0.2 },
  layerHeight: { min: 0.08, max: 0.28, step: 0.04 },
  artworkMargin: { min: 0.6, max: 4, step: 0.1 },
  inlayDepth: { min: 0.16, max: 0.8, step: 0.04 },
} as const;
export const SIDE_LIMITS = {
  scale: { min: 0.2, max: 1, step: 0.01 },
  offsetX: { min: -12, max: 12, step: 0.1 },
  offsetY: { min: -12, max: 12, step: 0.1 },
  rotation: { min: -180, max: 180, step: 1 },
  threshold: { min: 1, max: 255, step: 1 },
  detail: { min: 0, max: 0.4, step: 0.05 },
} as const;

/** Plastic that must stay around the keyring hole. */
export const MIN_RING_WALL = 2.4;
/** Solid plastic that must stay between a front and a back inlay. */
export const MIN_CORE = 1.0;
/** The keyring hole stays at least this far from the coin's edge. */
export const HOLE_TO_COIN = 1.0;
export const MAX_COLOURS = 4;
export const MAX_TEXT_LENGTH = 12;
export const MAX_QR_LENGTH = 300;
/** Smallest letter height worth printing as an inlay. */
export const MIN_CAP_HEIGHT = 3;

export const FONT_LABELS: Record<string, string> = { rounded: "Rounded", sans: "Sans", serif: "Serif", droidSans: "Droid Sans" };
export const ART_LABELS: Record<ArtType, string> = { blank: "Blank", cart: "Shopping cart icon", logo: "Custom logo", qr: "QR code", text: "Text or initials" };
export const QR_KIND_LABELS: Record<QrKind, string> = { website: "Website", facebook: "Facebook page", instagram: "Instagram profile", url: "Other link", text: "Plain text" };

/** Sizes worked out from the settings, shown in the app and used by the geometry. */
export function derive(p: TokenParams) {
  const coinR = p.coinDiameter / 2;
  const ringR = p.ringDiameter / 2;
  /** Height of the keyring circle's centre above the coin's centre. */
  const ringY = p.overallLength - coinR - ringR;
  const safeDiameter = p.coinDiameter - 2 * p.artworkMargin;
  const sides = (p.front.type !== "blank" ? 1 : 0) + (p.back.type !== "blank" ? 1 : 0);
  /** Inlays share what is left above the solid core. */
  const inlay = sides ? Math.min(p.inlayDepth, (p.thickness - MIN_CORE) / sides) : 0;
  return {
    coinR, ringR, ringY, safeDiameter,
    safeR: safeDiameter / 2,
    maxSquare: safeDiameter / Math.SQRT2,
    ringWall: (p.ringDiameter - p.holeDiameter) / 2,
    maxHole: p.ringDiameter - 2 * MIN_RING_WALL,
    sides, inlay,
    inlayReduced: sides > 0 && inlay < p.inlayDepth - 1e-9,
    core: p.thickness - sides * Math.max(0, inlay),
  };
}
