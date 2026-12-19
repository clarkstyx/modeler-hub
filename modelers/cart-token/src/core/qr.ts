import QRCode from "qrcode";
import type { QrKind, QrLevel } from "./params";

/**
 * Real QR codes from the `qrcode` library (ISO/IEC 18004). The library picks
 * the smallest version that holds the text at the asked error correction.
 * Nothing here shortens, crops or reshapes a code.
 */
export const QUIET_ZONE = 4;

/** Module (square) size limits for a 0.4 mm nozzle. Engineering guesses until a print is scanned. */
export const QR_LIMITS = { green: 0.58, yellow: 0.5, orange: 0.45 } as const;
export type QrStatus = "green" | "yellow" | "orange" | "red";
/** The limits scale with the nozzle: they were chosen for 0.4 mm. */
export function qrStatus(moduleSize: number, nozzle = 0.4): QrStatus {
  const k = nozzle / 0.4;
  if (moduleSize >= QR_LIMITS.green * k) return "green";
  if (moduleSize >= QR_LIMITS.yellow * k) return "yellow";
  if (moduleSize >= QR_LIMITS.orange * k) return "orange";
  return "red";
}

/**
 * The exact text that goes into the code. A bare page or profile name becomes
 * a link; anything already typed as a link is kept as typed.
 */
export function qrPayload(kind: QrKind, content: string): string {
  const s = content.trim();
  if (!s || kind === "text") return s;
  const isLink = /^[a-z][a-z0-9+.-]*:/i.test(s);
  if (isLink) return s;
  const hasDomain = /^[^\s/]+\.[a-z]{2,}(\/|$)/i.test(s);
  if (kind === "facebook" && !hasDomain) return `https://facebook.com/${s.replace(/^@/, "")}`;
  if (kind === "instagram" && !hasDomain) return `https://instagram.com/${s.replace(/^@/, "")}`;
  return `https://${s}`;
}

export interface QrMatrix {
  /** Modules per side, without the quiet zone. */
  size: number;
  version: number;
  level: QrLevel;
  /** Row-major, 1 = dark. Row 0 is the top row. */
  dark: Uint8Array;
}

export function qrMatrix(text: string, level: QrLevel): QrMatrix {
  const qr = QRCode.create(text, { errorCorrectionLevel: level });
  return { size: qr.modules.size, version: qr.version, level, dark: Uint8Array.from(qr.modules.data, (v) => (v ? 1 : 0)) };
}

/** Square size when the code and its quiet zone fill a square `side` mm wide. */
export const qrModuleSize = (side: number, modules: number) => side / (modules + 2 * QUIET_ZONE);
