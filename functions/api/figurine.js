// GET  /api/figurine   the page's styles, prompts and print options (+ whether you may order yet)
// POST /api/figurine   a customer sends their style, name and FRONT + BACK pictures
//
// Orders land in the same D1 "orders" table as the craft show, so they appear on /orders/
// (front picture as the preview, back picture + choices in "Saved settings").
// While figurine.json says "status": "hidden", only the owner can send an order.
import cfg from '../../figurine.json';
import { publicFigurine, validateFigurine } from '../_lib/figurine.js';
import { ordersDb, noDbResponse, isOwner, orderNumber, ipHash } from '../_lib/orders.js';

const RATE = { window: 10 * 60 * 1000, max: 4 };
const MAX_BODY = 1_200_000; // two pictures of up to ~450 KB each, plus the form

const owner = async (request, env) => env.DEV_BYPASS === '1' || (await isOwner(request, env));

export async function onRequestGet({ request, env }) {
  const isOwnerNow = await owner(request, env);
  return Response.json({ ...publicFigurine(cfg), canOrder: cfg.status !== 'hidden' || isOwnerNow, owner: isOwnerNow });
}

export async function onRequestPost({ request, env }) {
  if (cfg.status === 'hidden' && !(await owner(request, env))) {
    return Response.json({ ok: false, error: 'Photo figurines are coming soon.' }, { status: 403 });
  }
  if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY) {
    return Response.json({ ok: false, error: 'The pictures are too big. Try smaller ones.' }, { status: 413 });
  }
  let body;
  try { body = await request.json(); } catch { return Response.json({ ok: false, error: 'Send the order as JSON.' }, { status: 400 }); }
  const v = validateFigurine(body, cfg);
  if (!v.ok) return Response.json(v, { status: 400 });
  const db = await ordersDb(env);
  if (!db) return noDbResponse();
  const o = v.order;

  // Same browser retrying the same order (lost connection, double tap): hand back the first one.
  if (o.client_key) {
    const dup = await db.prepare('SELECT id FROM orders WHERE client_key = ?').bind(o.client_key).first();
    if (dup) return Response.json({ ok: true, id: dup.id, number: orderNumber(dup.id), duplicate: true, afterOrder: cfg.afterOrder });
  }
  const ip = await ipHash(request);
  if (ip) {
    const since = new Date(Date.now() - RATE.window).toISOString();
    const n = await db.prepare("SELECT COUNT(*) AS n FROM orders WHERE ip_hash = ? AND created_at > ? AND modeler = 'photo-figurine'").bind(ip, since).first('n');
    if (n >= RATE.max) return Response.json({ ok: false, error: 'Too many orders from this connection. Please try again later.' }, { status: 429 });
  }
  const now = new Date().toISOString();
  const r = await db
    .prepare(`INSERT INTO orders (created_at, client_key, modeler, preset, item, option, qty, unit_cad, total_cad, customer, contact, fulfil, notes, page_url, settings, screenshot, shot_status, user_agent, ip_hash)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(now, o.client_key, o.modeler, o.preset, o.item, o.option, o.qty, o.unit_cad, o.total_cad, o.customer, o.contact, o.fulfil, o.notes, o.page_url, o.settings, o.screenshot, o.shot_status, (request.headers.get('User-Agent') || '').slice(0, 300), ip)
    .run();
  const id = r.meta?.last_row_id;
  return Response.json({ ok: true, id, number: orderNumber(id), afterOrder: cfg.afterOrder }, { status: 201 });
}
