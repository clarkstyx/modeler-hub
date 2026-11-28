import type { FontId } from "../shared/textShapes";
export type { FontId };

/**
 * Every setting of the card stand, in millimetres. The mechanism sizes are
 * design choices checked by the tests (clearances, the four seats, overhangs);
 * nothing has been printed yet: see the hub's docs/PRINT_VALIDATION.md.
 */
export type DecoStyle = "inlay" | "engrave" | "none";
export type CardStyle = "classic" | "soft" | "ticket" | "cut";
export type PatternId = "none" | "border" | "stripes" | "dots" | "waves" | "rays" | "stars" | "hex";
export type TextTurn = "along" | "upright";
export type IconId = "none" | "heart" | "star" | "paw" | "bolt" | "crown" | "moon" | "svg";

/** ISO/IEC 7810 ID-1, the bank card size. Fixed: the point is that it fits a wallet slot. */
export const CARD = { length: 85.6, width: 53.98, corner: 3.18 } as const;

export interface CardParams {
  // --- what is on the card
  /** The outline of the card: only the four corners change, the footprint stays a bank card. */
  cardStyle: CardStyle;
  decoStyle: DecoStyle;
  /** A pattern under the text and picture. It keeps clear of both. */
  pattern: PatternId;
  /** Along the card, or turned so it reads upright on the panel when the stand is open. */
  textTurn: TextTurn;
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
  /** How many grooves (angles) there are between the two. */
  angleCount: number;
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
  patternColor: string;
  textColor: string;
  iconColor: string;
  layerHeight: number;
}

export const DEFAULT_PARAMS: CardParams = {
  cardStyle: "classic",
  decoStyle: "inlay",
  pattern: "stripes",
  textTurn: "along",
  font: "sans",
  line1: "YOUR NAME",
  line1Size: 6,
  line1X: 8,
  line1Y: 4,
  line2: "POCKET PHONE STAND",
  line2Size: 3,
  line2X: 8,
  line2Y: -5,
  icon: "star",
  iconSize: 8,
  iconX: -33,
  iconY: 21,
  inlayDepth: 0.6,

  phone: 12,
  lipHeight: 7,
  lipWidth: 30,
  angleLow: 45,
  angleHigh: 75,
  angleCount: 4,
  propPivot: 26,

  thickness: 3,
  gap: 0.4,
  pivotClear: 0.3,
  rail: 4.5,
  arm: 4,
  bar: 4.5,
  grooveWidth: 2.4,

  baseColor: "#1F3A5F",
  panelColor: "#1F3A5F",
  propColor: "#1F3A5F",
  patternColor: "#F28C28",
  textColor: "#FFFFFF",
  iconColor: "#F28C28",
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
  angleCount: { min: 3, max: 5, step: 1 },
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
export const CARD_STYLE_LABELS: Record<CardStyle, string> = {
  classic: "Classic (bank card corners)",
  soft: "Soft (big round corners)",
  ticket: "Ticket (scooped corners)",
  cut: "Cut corners",
};
export const PATTERN_LABELS: Record<PatternId, string> = {
  none: "None",
  border: "Border line",
  stripes: "Racing stripes",
  dots: "Polka dots",
  waves: "Waves",
  rays: "Sunburst",
  stars: "Starry",
  hex: "Honeycomb",
};
export const TEXT_TURN_LABELS: Record<TextTurn, string> = {
  along: "Along the card",
  upright: "Upright when the stand is open",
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
const one = (c: string) => ({ baseColor: c, panelColor: c, propColor: c });
const NAME = { line1: "YOUR NAME", line1Size: 6, line1X: 8, line1Y: 4, line2: "POCKET PHONE STAND", line2Size: 3, line2X: 8, line2Y: -5, textTurn: "along" as TextTurn, font: "sans" };
const CORNER = { iconSize: 8, iconX: -33, iconY: 21 };
/** Ready-made looks. Each sets the whole design (shape, pattern, text, picture, colours), never the fit. */
export const PRESETS: Preset[] = [
  { id: "racer", label: "Racer", blurb: "Navy, orange stripes", set: { ...NAME, ...CORNER, ...one("#1F3A5F"), cardStyle: "classic", decoStyle: "inlay", pattern: "stripes", patternColor: "#F28C28", textColor: "#FFFFFF", icon: "star", iconColor: "#F28C28" } },
  { id: "polka", label: "Polka", blurb: "Pink, white dots", set: { ...NAME, ...CORNER, ...one("#F28CB1"), cardStyle: "soft", decoStyle: "inlay", pattern: "dots", patternColor: "#FFFFFF", textColor: "#3D2C4E", icon: "heart", iconColor: "#3D2C4E" } },
  { id: "night", label: "Night sky", blurb: "Stars and a moon", set: { ...NAME, ...CORNER, ...one("#1B2A49"), cardStyle: "classic", decoStyle: "inlay", pattern: "stars", patternColor: "#F2C14E", textColor: "#FFFFFF", icon: "moon", iconColor: "#F2C14E" } },
  { id: "beach", label: "Beach", blurb: "Teal with waves", set: { ...NAME, ...one("#2A9D8F"), cardStyle: "soft", decoStyle: "inlay", pattern: "waves", patternColor: "#FFFFFF", textColor: "#FFFFFF", icon: "none", line1Y: 8, line2Y: -1 } },
  { id: "sunburst", label: "Sunburst", blurb: "Orange rays, a crown", set: { ...NAME, ...CORNER, ...one("#F4A261"), cardStyle: "cut", decoStyle: "inlay", pattern: "rays", patternColor: "#FFD9A0", textColor: "#4A2C17", icon: "crown", iconColor: "#4A2C17" } },
  { id: "honey", label: "Honeycomb", blurb: "Yellow and black", set: { ...NAME, ...one("#F2B33D"), cardStyle: "cut", decoStyle: "inlay", pattern: "hex", patternColor: "#2B2B2B", textColor: "#2B2B2B", icon: "none" } },
  { id: "ticket", label: "Ticket", blurb: "Border, scooped corners", set: { ...NAME, ...CORNER, ...one("#B23A48"), cardStyle: "ticket", decoStyle: "inlay", pattern: "border", patternColor: "#F6E7C1", textColor: "#F6E7C1", icon: "star", iconColor: "#F6E7C1" } },
  { id: "desk", label: "Desk name", blurb: "Name reads upright", set: { ...one("#2B2D42"), cardStyle: "classic", decoStyle: "inlay", pattern: "border", patternColor: "#EDF2F4", textColor: "#EDF2F4", textTurn: "upright", font: "sans", line1: "ALEX", line1Size: 9, line1X: 14, line1Y: 0, line2: "", icon: "none" } },
  { id: "initials", label: "Initials", blurb: "Two big letters", set: { ...one("#3A7D44"), cardStyle: "soft", decoStyle: "inlay", pattern: "border", patternColor: "#FFFFFF", textColor: "#FFFFFF", textTurn: "along", font: "rounded", line1: "AB", line1Size: 13, line1X: 14, line1Y: 0, line2: "", icon: "none" } },
  { id: "engraved", label: "One colour", blurb: "Engraved, any printer", set: { ...NAME, ...CORNER, ...one("#6C8EAD"), cardStyle: "classic", decoStyle: "engrave", pattern: "stripes", icon: "star" } },
  { id: "plain", label: "Plain", blurb: "Nothing on it", set: { ...one("#2E6CAD"), cardStyle: "classic", decoStyle: "none", pattern: "none", line1: "", line2: "", icon: "none" } },
];

export const clamp = (v: number, lim: { min: number; max: number }) => Math.min(lim.max, Math.max(lim.min, v));
