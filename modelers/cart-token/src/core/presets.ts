import { DEFAULT_SIDE, type LogoArt, type SideParams, type TokenParams } from "./params";
import type { Ring } from "../shared/types";

/** A stand-in logo (a star in a ring) so the logo presets show something before an upload. */
export function sampleLogo(): LogoArt {
  const circle = (r: number, cw: boolean): Ring => {
    const ring: Ring = [];
    for (let i = 0; i < 96; i++) { const a = ((cw ? -i : i) / 96) * 2 * Math.PI; ring.push([r * Math.cos(a), r * Math.sin(a)]); }
    return ring;
  };
  const star: Ring = [];
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5; const r = i % 2 ? 2.9 : 7; star.push([r * Math.cos(a), r * Math.sin(a)]); }
  return { name: "Sample logo (upload yours)", source: "sample", layers: [{ hex: "#FFFFFF", rings: [circle(10, false), circle(8.4, true), star] }] };
}

const side = (patch: Partial<SideParams>): SideParams => ({ ...DEFAULT_SIDE, ...patch });

export interface DesignPreset { id: string; label: string; blurb: string; patch: () => Pick<TokenParams, "bodyColor" | "front" | "back"> }

/** Ready-made looks. They change colours and artwork only, never the coin's size. */
export const DESIGN_PRESETS: DesignPreset[] = [
  { id: "classic", label: "01 Classic", blurb: "Purple, white cart", patch: () => ({ bodyColor: "#6A2DB8", front: side({ type: "cart", color: "#FFFFFF" }), back: side({}) }) },
  { id: "minimal", label: "02 Minimal", blurb: "Black, white cart", patch: () => ({ bodyColor: "#1A1A1A", front: side({ type: "cart", color: "#FFFFFF" }), back: side({}) }) },
  {
    id: "promo", label: "03 Business promo", blurb: "QR front, logo back",
    patch: () => ({ bodyColor: "#1A1A1A", front: side({ type: "qr", color: "#1A1A1A", bgColor: "#FFFFFF", qrContent: "https://example.com" }), back: side({ type: "logo", color: "#FFFFFF", logo: sampleLogo() }) }),
  },
  { id: "personal", label: "04 Personalized", blurb: "Initials, cart back", patch: () => ({ bodyColor: "#A7C7E7", front: side({ type: "text", text: "AB", color: "#FFFFFF" }), back: side({ type: "cart", color: "#FFFFFF" }) }) },
  { id: "brand", label: "05 Custom brand", blurb: "Your logo and colour", patch: () => ({ bodyColor: "#0F766E", front: side({ type: "logo", color: "#FFFFFF", logo: sampleLogo() }), back: side({}) }) },
];
