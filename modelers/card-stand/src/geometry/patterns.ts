import { CARD, type CardStyle, type PatternId } from "../core/params";
import type { Ring } from "../core/types";
import { type CrossSection } from "../shared/kernel";
import { cs, csIntersect, csOffset, csSubtract, csUnion, rect, rectRing } from "../shared/shapes";

/**
 * The card's outline. Every style keeps the bank-card footprint; only the
 * corners change, and never by more than the rails and bars can spare.
 */
export function cardOutline(style: CardStyle): CrossSection {
  const L = CARD.length, W = CARD.width;
  if (style === "soft") return rect(0, 0, L, W, 6.5);
  if (style === "cut") {
    const c = 3.6;
    return cs([[[c, 0], [L - c, 0], [L, c], [L, W - c], [L - c, W], [c, W], [0, W - c], [0, c]]]);
  }
  if (style === "ticket") {
    const r = 3.2;
    return csSubtract(rect(0, 0, L, W), csUnion([[0, 0], [L, 0], [L, W], [0, W]].map(([x, y]) => cs([circle(x, y, r, 48)]))));
  }
  return rect(0, 0, L, W, CARD.corner);
}

function circle(cx: number, cy: number, r: number, n = 24): Ring {
  return Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as [number, number]; });
}
function star(cx: number, cy: number, r: number, turn: number): Ring {
  return Array.from({ length: 10 }, (_, i) => { const a = turn + Math.PI / 2 + (Math.PI * i) / 5, q = i % 2 ? r * 0.45 : r; return [cx + q * Math.cos(a), cy + q * Math.sin(a)] as [number, number]; });
}
/** Small repeatable random numbers, so a pattern is the same every time it is built. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * A decorative layer across the whole card, in card coordinates, before it is
 * cut to the parts. Every stroke is at least 0.8 mm so it prints with a 0.4 mm nozzle.
 */
export function patternSection(id: PatternId, card: CrossSection): CrossSection {
  const L = CARD.length, W = CARD.width;
  let shape: CrossSection;
  switch (id) {
    case "border":
      shape = csSubtract(csOffset(card, -1.3), csOffset(card, -2.2));
      break;
    case "stripes":
      // one wide and one narrow stripe along the card, low down like a racing stripe
      shape = csUnion([rect(-1, 5.6, L + 1, 8.4), rect(-1, 9.8, L + 1, 10.8)]);
      break;
    case "dots": {
      const rings: Ring[] = [];
      const pitch = 6.4;
      for (let j = 0, y = 2.6; y < W; y += pitch * 0.866, j++)
        for (let x = (j % 2 ? pitch / 2 : 0) + 2.2; x < L; x += pitch) rings.push(circle(x, y, 1.15));
      shape = cs(rings);
      break;
    }
    case "waves": {
      const rings: Ring[] = [];
      const band = (y0: number, thick: number, amp: number, phase: number) => {
        const top: Ring = [], bottom: Ring = [];
        for (let x = -1; x <= L + 1; x += 0.5) {
          const y = y0 + amp * Math.sin((2 * Math.PI * x) / 21 + phase);
          bottom.push([x, y]);
          top.push([x, y + thick]);
        }
        rings.push([...bottom, ...top.reverse()]);
      };
      band(3.4, 2.4, 1.3, 0);
      band(8.2, 1.8, 1.3, 1.1);
      band(12.4, 1.2, 1.3, 2.2);
      shape = cs(rings);
      break;
    }
    case "rays": {
      // a rising sun in the phone-end corner: alternate wedges, starting clear of the corner
      const rings: Ring[] = [];
      const far = 140, n = 9, span = Math.PI / 2 / n;
      for (let i = 0; i < n; i += 2) {
        const a0 = i * span + span * 0.08, a1 = (i + 1) * span - span * 0.08;
        rings.push([[0, 0], [far * Math.cos(a0), far * Math.sin(a0)], [far * Math.cos(a1), far * Math.sin(a1)]]);
      }
      shape = csSubtract(cs(rings), cs([circle(0, 0, 13, 64)]));
      break;
    }
    case "stars": {
      const rand = rng(7);
      const placed: [number, number, number][] = [];
      for (let tries = 0; tries < 400 && placed.length < 26; tries++) {
        const r = 1.5 + rand() * 1.7, x = 3 + rand() * (L - 6), y = 3 + rand() * (W - 6);
        if (placed.every(([px, py, pr]) => Math.hypot(px - x, py - y) > pr + r + 2.2)) placed.push([x, y, r]);
      }
      shape = cs(placed.map(([x, y, r], i) => star(x, y, r, (i * 0.7) % 1.2)));
      break;
    }
    case "hex": {
      // the lines of a honeycomb: the card minus slightly shrunken cells
      const R = 4.6, line = 0.9, cells: Ring[] = [];
      const inner = R - line / 2 / Math.cos(Math.PI / 6);
      for (let j = -1, y = 0; y < W + R; y += R * 1.5, j++)
        for (let x = (j % 2 ? 0 : (Math.sqrt(3) * R) / 2) - R; x < L + R; x += Math.sqrt(3) * R)
          cells.push(Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 6 + (Math.PI * k) / 3; return [x + inner * Math.cos(a), y + inner * Math.sin(a)] as [number, number]; }));
      shape = csSubtract(cs([rectRing(0, 0, L, W, [0, 0, 0, 0])]), cs(cells));
      break;
    }
    default:
      return cs([]);
  }
  return csIntersect(shape, card);
}
