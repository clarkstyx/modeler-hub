import type { FontId } from "../shared/textShapes";
export type { FontId };

/**
 * Every setting of the card stand, in millimetres. The mechanism sizes are
 * design choices checked by the tests (clearances, the four seats, overhangs);
 * nothing has been printed yet: see the hub's docs/PRINT_VALIDATION.md.
 */
export type DecoStyle = "inlay" | "engrave" | "none";
export type IconId = "none" | "heart" | "star" | "paw" | "bolt" | "crown" | "moon" | "svg";

/** ISO/IEC 7810 ID-1, the bank card size. Fixed: the point is that it fits a wallet slot. */
export const CARD = { length: 85.6, width: 53.98, corner: 3.18 } as const;

export interface CardParams {
  // --- what is on the card
  decoStyle: DecoStyle;
  font: FontId;
  line1: string;
  line1Size: number;
  line1X: number;
  line1Y: number;
  line2: string;
  line2Size: number;
  line2X: number;
  line2Y: number;
  icon: IconId;
  iconSize: number;
  iconX: number;
  iconY: number;
  /** How deep the colours (or the engraving) go into the top face. */
  inlayDepth: number;

  // --- the stand
  /** Thickest phone (with its case) the shelf takes. */
  phone: number;
  /** How far the front lip stands above the shelf. */
  lipHeight: number;
  lipWidth: number;
  /** Shallowest and steepest of the four panel angles; the other two are spaced evenly between. */
  angleLow: number;
  angleHigh: number;
  /** Kickstand hinge, measured back from the panel hinge. */
  propPivot: number;

  // --- fit
  thickness: number;
  /** Gap between the moving parts as printed. */
  gap: number;
  /** Clearance around the hinge cones, measured square to the cone. */
  pivotClear: number;
  rail: number;
  arm: number;
  bar: number;
  grooveWidth: number;

  // --- colours
  baseColor: string;
  panelColor: string;
  propColor: string;
  textColor: string;
  iconColor: string;
  layerHeight: number;
}

export const DEFAULT_PARAMS: CardParams = {
  decoStyle: "inlay",
  font: "sans",
  line1: "YOUR NAME",
  line1Size: 6,
  line1X: 8,
  line1Y: 2,
  line2: "POCKET PHONE STAND",
  line2Size: 3,
  line2X: 8,
  line2Y: -8,
  icon: "heart",
  iconSize: 8,
  iconX: -33,
  iconY: 21,
  inlayDepth: 0.6,

  phone: 12,
  lipHeight: 7,
  lipWidth: 30,
  angleLow: 45,
  angleHigh: 75,
  propPivot: 26,

  thickness: 3,
  gap: 0.4,
  pivotClear: 0.3,
  rail: 4.5,
  arm: 4,
  bar: 4.5,
  grooveWidth: 2.4,

  baseColor: "#2E6CAD",
  panelColor: "#2E6CAD",
  propColor: "#2E6CAD",
  textColor: "#FFFFFF",
  iconColor: "#F2B33D",
  layerHeight: 0.2,
};

export const LIMITS = {
  line1Size: { min: 2, max: 14, step: 0.2 },
  line1X: { min: -40, max: 40, step: 0.5 },
  line1Y: { min: -25, max: 25, step: 0.5 },
  line2Size: { min: 2, max: 14, step: 0.2 },
  line2X: { min: -40, max: 40, step: 0.5 },
  line2Y: { min: -25, max: 25, step: 0.5 },
  iconSize: { min: 4, max: 40, step: 0.5 },
  iconX: { min: -40, max: 40, step: 0.5 },
  iconY: { min: -25, max: 25, step: 0.5 },
  inlayDepth: { min: 0.2, max: 1, step: 0.1 },
  phone: { min: 8, max: 14, step: 0.5 },
  lipHeight: { min: 4, max: 10, step: 0.5 },
  lipWidth: { min: 16, max: 38, step: 1 },
  angleLow: { min: 35, max: 60, step: 1 },
  angleHigh: { min: 60, max: 80, step: 1 },
  propPivot: { min: 18, max: 34, step: 0.5 },
  thickness: { min: 2.6, max: 4, step: 0.1 },
  gap: { min: 0.3, max: 0.6, step: 0.05 },
  pivotClear: { min: 0.2, max: 0.45, step: 0.05 },
  rail: { min: 3.5, max: 6, step: 0.5 },
  arm: { min: 3, max: 6, step: 0.5 },
  bar: { min: 3.5, max: 6, step: 0.5 },
  grooveWidth: { min: 1.8, max: 3, step: 0.1 },
  layerHeight: { min: 0.08, max: 0.28, step: 0.02 },
} as const;

export const DECO_LABELS: Record<DecoStyle, string> = {
  inlay: "Colours, flush with the top",
  engrave: "Engraved (one colour)",
  none: "Plain",
};
export const ICON_LABELS: Record<IconId, string> = {
  none: "None",
  heart: "Heart",
  star: "Star",
  paw: "Paw",
  bolt: "Bolt",
  crown: "Crown",
  moon: "Moon",
  svg: "My SVG",
};
export const FONT_LABELS: Record<string, string> = {
  rounded: "Rounded (Optimer)",
  sans: "Sans (Helvetiker)",
  serif: "Serif (Gentilis)",
  droidSans: "Droid Sans",
};

export interface Preset {
  id: string;
  label: string;
  blurb: string;
  set: Partial<CardParams>;
}
export const PRESETS: Preset[] = [
  { id: "name", label: "Name card", blurb: "Name, a small line, an icon", set: { line1: "YOUR NAME", line1Size: 6, line1X: 8, line1Y: 2, line2: "POCKET PHONE STAND", line2Size: 3, line2X: 8, line2Y: -8, icon: "heart", iconSize: 8, iconX: -33, iconY: 21, decoStyle: "inlay" } },
  { id: "initials", label: "Initials", blurb: "Two big letters", set: { line1: "AB", line1Size: 13, line1X: 14, line1Y: 0, line2: "", icon: "star", iconSize: 8, iconX: -33, iconY: 21, decoStyle: "inlay" } },
  { id: "plain", label: "Plain", blurb: "No text, one colour", set: { line1: "", line2: "", icon: "none", decoStyle: "none" } },
];

export const clamp = (v: number, lim: { min: number; max: number }) => Math.min(lim.max, Math.max(lim.min, v));
