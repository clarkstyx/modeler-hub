// Photo figurine orders: the customer picks a style, makes ONE picture (front on the left, back on
// the right) with our ChatGPT prompt and uploads it; the page splits it into a FRONT and a BACK. We store the order in the same D1 orders table as the craft
// show, so it shows up on /orders/. Pure functions so `npm test` can run them in Node.

const LIMITS = { customer: 80, contact: 120, notes: 1000, name: 40, clientKey: 64 };
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const validContact = (s) => EMAIL.test(s) || s.replace(/\D/g, '').length >= 7;
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/** What the page needs: styles with ready-to-copy prompts, print modes, and whether it is public. */
export function publicFigurine(cfg) {
  return {
    status: cfg.status,
    item: cfg.item,
    nameMax: cfg.nameMax,
    imageMaxBytes: cfg.imageMaxBytes,
    afterOrder: cfg.afterOrder,
    printModes: cfg.printModes.map(({ id, label, blurb }) => ({ id, label, blurb })),
    styles: cfg.styles.map((s) => ({
      id: s.id,
      label: s.label,
      emoji: s.emoji,
      blurb: s.blurb,
      tip: s.tip,
      prompt: `${s.prompt}\n\n${cfg.promptEnding}`,
    })),
  };
}

/** A name for the base: letters (any language), digits, space, dash, apostrophe. */
export function cleanBaseName(raw, max) {
  const s = str(raw, 200).replace(/\s+/g, ' ');
  if (!s) return { ok: false, error: 'Type the name for the base.' };
  if (s.length > max) return { ok: false, error: `The base fits up to ${max} letters.` };
  if (!/^[\p{L}\p{N} '\-]+$/u.test(s)) return { ok: false, error: 'Use letters, numbers, spaces, - or \' in the name.' };
  return { ok: true, name: s };
}

function checkImage(v, max, which) {
  if (typeof v !== 'string' || !v) return { ok: false, error: `Upload the ${which} picture.` };
  if (!DATA_URL.test(v)) return { ok: false, error: `The ${which} picture must be a JPG, PNG or WebP image.` };
  if (v.length > max) return { ok: false, error: `The ${which} picture is too big. Try a smaller one.` };
  return { ok: true };
}

/**
 * Checks a figurine order from the page. Returns { ok: true, order } (columns of the orders
 * table) or { ok: false, error } with a message the customer can act on.
 */
export function validateFigurine(body, cfg) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Send the order as JSON.' };
  const style = cfg.styles.find((s) => s.id === body.style);
  if (!style) return { ok: false, error: 'Pick a style.' };
  const mode = cfg.printModes.find((m) => m.id === body.mode);
  if (!mode) return { ok: false, error: 'Pick how you want it (file or printed).' };
  const base = cleanBaseName(body.name, Math.min(cfg.nameMax || 12, LIMITS.name));
  if (!base.ok) return base;
  const max = Number(cfg.imageMaxBytes) || 450_000;
  for (const [key, which] of [['front', 'FRONT'], ['back', 'BACK']]) {
    const c = checkImage(body[key], max, which);
    if (!c.ok) return c;
  }
  const customer = str(body.customer, LIMITS.customer);
  if (!customer) return { ok: false, error: 'Please type your name so we can find your order.' };
  const contact = str(body.contact, LIMITS.contact);
  if (!validContact(contact)) return { ok: false, error: 'Please leave an email address or a phone number so we can send your preview.' };
  const clientKey = str(body.clientKey, LIMITS.clientKey).replace(/[^A-Za-z0-9_-]/g, '');
  return {
    ok: true,
    order: {
      client_key: clientKey || null,
      modeler: 'photo-figurine',
      preset: `photo-figurine:${style.id}:${mode.id}:${style.engine}`,
      item: `${cfg.item} · ${style.label}`,
      option: `${mode.label} · name "${base.name}"`,
      qty: 1,
      unit_cad: 0,            // priced by hand: the customer gets a preview + price before paying
      total_cad: 0,
      customer,
      contact,
      fulfil: mode.fulfil === 'ship' ? 'ship' : 'digital',
      notes: str(body.notes, LIMITS.notes),
      page_url: '/figurine/',
      settings: JSON.stringify({ kind: 'photo-figurine', version: 1, style: style.id, engine: style.engine, mode: mode.id, name: base.name, back: body.back }),
      screenshot: body.front,
      shot_status: 'saved',
    },
  };
}
