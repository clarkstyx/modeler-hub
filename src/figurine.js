// Photo figurine order page (/figurine/).
// 1 pick a style → 2 copy ONE ChatGPT prompt (it makes one picture: front left, back right)
// → 3 upload it (we split it into FRONT + BACK here, or the customer uploads two pictures)
// → 4 name + print mode → send.
// Pictures are split and made smaller here in the browser, so orders stay small.
import cfgFile from '../figurine.json';
import { publicFigurine, cleanBaseName } from '../functions/_lib/figurine.js';

const $ = (sel) => document.querySelector(sel);
const state = { style: null, mode: null, front: null, back: null, sending: false };
const clientKey = crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : String(Date.now()) + Math.random().toString(36).slice(2);
let cfg = publicFigurine(cfgFile);

/** Shrink a picture (File, ImageBitmap or canvas) to a JPEG data URL under maxBytes. */
async function shrink(source, maxBytes) {
  const bitmap = source instanceof Blob ? await createImageBitmap(source) : source;
  for (const side of [1024, 900, 768, 640]) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // transparent PNGs get a white background, like the prompts ask
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const q of [0.88, 0.8, 0.7, 0.6]) {
      const url = canvas.toDataURL('image/jpeg', q);
      if (url.length <= maxBytes) return url;
    }
  }
  throw new Error('That picture is too large. Try a smaller one.');
}

/**
 * Split one "front left, back right" picture into two pictures.
 * Finds the widest white gap near the middle, then trims the white around each figure.
 * Returns { front, back, clean } where clean = false means no clear gap was found.
 */
function splitPicture(bitmap) {
  const W = Math.min(1400, bitmap.width);
  const k = W / bitmap.width;
  const H = Math.max(1, Math.round(bitmap.height * k));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(bitmap, 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;
  // "ink" = anything that is not near-white background
  const ink = new Uint8Array(W * H);
  const colInk = new Uint32Array(W);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const hi = Math.max(px[i], px[i + 1], px[i + 2]);
      const lo = Math.min(px[i], px[i + 1], px[i + 2]);
      if (hi < 232 || hi - lo > 28) { ink[y * W + x] = 1; colInk[x]++; }
    }
  }
  const empty = Math.max(2, H * 0.004);
  let best = null;
  let runStart = -1;
  for (let x = Math.floor(W * 0.25); x <= Math.ceil(W * 0.75); x++) {
    const isEmpty = x < Math.ceil(W * 0.75) && colInk[x] <= empty;
    if (isEmpty && runStart < 0) runStart = x;
    if (!isEmpty && runStart >= 0) {
      if (!best || x - runStart > best.len) best = { start: runStart, len: x - runStart };
      runStart = -1;
    }
  }
  const clean = !!best && best.len >= W * 0.01;
  const cut = clean ? best.start + Math.floor(best.len / 2) : Math.floor(W / 2);
  const crop = (x0, x1) => {
    let minX = x1, maxX = x0, minY = H, maxY = 0;
    for (let y = 0; y < H; y++) {
      for (let x = x0; x < x1; x++) {
        if (ink[y * W + x]) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
      }
    }
    if (maxX <= minX || maxY <= minY) { minX = x0; maxX = x1 - 1; minY = 0; maxY = H - 1; }
    const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04);
    minX = Math.max(x0, minX - pad); maxX = Math.min(x1 - 1, maxX + pad);
    minY = Math.max(0, minY - pad); maxY = Math.min(H - 1, maxY + pad);
    // cut from the full-size picture, not the small analysis copy
    const sx = minX / k, sy = minY / k, sw = (maxX - minX + 1) / k, sh = (maxY - minY + 1) / k;
    const out = document.createElement('canvas');
    out.width = Math.round(sw); out.height = Math.round(sh);
    const o = out.getContext('2d');
    o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height);
    o.drawImage(bitmap, sx, sy, sw, sh, 0, 0, out.width, out.height);
    return out;
  };
  return { front: crop(0, cut), back: crop(cut, W), clean };
}

function renderStyles() {
  const box = $('[data-styles]');
  box.innerHTML = '';
  for (const s of cfg.styles) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tile style-tile' + (state.style?.id === s.id ? ' selected' : '');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', state.style?.id === s.id ? 'true' : 'false');
    b.innerHTML = `<span class="emoji">${s.emoji}</span><span><h3>${s.label}</h3><p>${s.blurb}</p></span>`;
    b.addEventListener('click', () => pickStyle(s));
    box.appendChild(b);
  }
}

function pickStyle(s) {
  state.style = s;
  renderStyles();
  $('[data-prompt]').textContent = s.prompt;
  $('[data-tip]').textContent = s.tip ? `Tip: ${s.tip}` : '';
  for (const sel of ['[data-step-prompts]', '[data-step-upload]', '[data-step-details]']) $(sel).hidden = false;
  $('[data-step-prompts]').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderModes() {
  const box = $('[data-modes]');
  box.innerHTML = '';
  for (const m of cfg.printModes) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mode' + (state.mode === m.id ? ' selected' : '');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', state.mode === m.id ? 'true' : 'false');
    b.innerHTML = `<b>${m.label}</b><span class="muted small">${m.blurb}</span>`;
    b.addEventListener('click', () => { state.mode = m.id; renderModes(); });
    box.appendChild(b);
  }
}

async function copy() {
  const text = state.style.prompt;
  const btn = $('[data-copy]');
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copied!';
  } catch {
    // older phones: select the text so a long-press copies it
    const range = document.createRange();
    range.selectNodeContents($('[data-prompt]'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    btn.textContent = 'Selected: copy it';
  }
  setTimeout(() => { btn.textContent = 'Copy'; }, 1800);
}

async function onFile(which, input) {
  const file = input.files?.[0];
  if (!file) return;
  const slot = document.querySelector(`[data-slot="${which}"]`);
  slot.classList.add('busy');
  try {
    state[which] = await shrink(file, cfg.imageMaxBytes || 450000);
    const img = slot.querySelector('img');
    img.src = state[which];
    img.hidden = false;
    slot.classList.add('filled');
    slot.querySelector('.slot-label').innerHTML = `<b>${which.toUpperCase()}</b><br />tap to change`;
    showError('');
  } catch (e) {
    state[which] = null;
    showError(e.message);
  } finally {
    slot.classList.remove('busy');
  }
}

/** One picture with both views: split it and show the two halves to check. */
async function onBoth(input) {
  const file = input.files?.[0];
  if (!file) return;
  const slot = document.querySelector('[data-slot="both"]');
  slot.classList.add('busy');
  try {
    const bitmap = await createImageBitmap(file);
    const parts = splitPicture(bitmap);
    const max = cfg.imageMaxBytes || 450000;
    state.front = await shrink(parts.front, max);
    state.back = await shrink(parts.back, max);
    const img = slot.querySelector('img');
    img.src = URL.createObjectURL(file);
    img.hidden = false;
    slot.classList.add('filled');
    slot.querySelector('.slot-label').innerHTML = '<b>Your picture</b><br />tap to change';
    showSplit(!parts.clean);
    showError('');
  } catch (e) {
    state.front = state.back = null;
    $('[data-split]').hidden = true;
    showError(e.message || 'Could not read that picture. Try a JPG or PNG.');
  } finally {
    slot.classList.remove('busy');
  }
}

function showSplit(warn) {
  $('[data-split-front]').src = state.front;
  $('[data-split-back]').src = state.back;
  $('[data-split]').hidden = false;
  $('[data-split-warn]').hidden = !warn;
}

function swap() {
  [state.front, state.back] = [state.back, state.front];
  showSplit(!$('[data-split-warn]').hidden);
}

/** Switch between "one picture" and "two separate pictures". */
function toggleTwo(ev) {
  ev.preventDefault();
  const two = $('[data-two]').hidden;
  $('[data-two]').hidden = !two;
  $('[data-one]').hidden = two;
  $('[data-split]').hidden = true;
  state.front = state.back = null;
  for (const slot of document.querySelectorAll('.slot')) {
    slot.classList.remove('filled');
    const img = slot.querySelector('img'); img.hidden = true; img.removeAttribute('src');
    slot.querySelector('input').value = '';
  }
  document.querySelector('[data-slot="both"] .slot-label').innerHTML = '<b>Your picture</b><br />front + back side by side · tap to choose';
  for (const w of ['front', 'back']) document.querySelector(`[data-slot="${w}"] .slot-label`).innerHTML = `<b>${w.toUpperCase()}</b><br />tap to choose`;
  ev.target.textContent = two ? 'I have one picture with both views' : 'I have two separate pictures instead';
}

function showError(msg) {
  const el = $('[data-error]');
  el.textContent = msg;
  el.hidden = !msg;
}

async function submit(ev) {
  ev.preventDefault();
  if (state.sending) return;
  if (!state.style) return showError('Pick a style first.');
  if (!state.front || !state.back) return showError('Upload your picture (front and back).');
  const name = cleanBaseName($('[data-name]').value, cfg.nameMax);
  if (!name.ok) return showError(name.error);
  if (!state.mode) return showError('Pick how you want it: a file or printed by us.');
  const body = {
    style: state.style.id,
    mode: state.mode,
    name: name.name,
    front: state.front,
    back: state.back,
    customer: $('[data-customer]').value,
    contact: $('[data-contact]').value,
    notes: $('[data-notes]').value,
    clientKey,
  };
  state.sending = true;
  const btn = $('[data-submit]');
  btn.disabled = true;
  btn.textContent = 'Sending…';
  try {
    const res = await fetch('/api/figurine', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({ ok: false, error: 'The server did not answer. Please try again.' }));
    if (!out.ok) throw new Error(out.error || 'Something went wrong. Please try again.');
    $('[data-form]').hidden = true;
    $('[data-done]').hidden = false;
    $('[data-number]').textContent = out.number;
    $('[data-done-after]').textContent = out.afterOrder || cfg.afterOrder || '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (e) {
    showError(e.message);
  } finally {
    state.sending = false;
    btn.disabled = false;
    btn.textContent = 'Send my figure request';
  }
}

async function init() {
  $('[data-name]').maxLength = cfg.nameMax;
  $('[data-after]').textContent = cfg.afterOrder || '';
  renderStyles();
  renderModes();
  $('[data-copy]').addEventListener('click', copy);
  $('[data-file="both"]').addEventListener('change', (e) => onBoth(e.target));
  for (const w of ['front', 'back']) document.querySelector(`[data-file="${w}"]`).addEventListener('change', (e) => onFile(w, e.target));
  $('[data-swap]').addEventListener('click', swap);
  $('[data-toggle-two]').addEventListener('click', toggleTwo);
  $('[data-form]').addEventListener('submit', submit);
  // Ask the server whether ordering is open (hidden = owner only). Plain `npm run dev` has no
  // server functions: then everything stays usable and the send step explains the error.
  try {
    const res = await fetch('/api/figurine');
    if (res.ok) {
      const live = await res.json();
      cfg = { ...cfg, ...live };
      if (live.status === 'hidden' && live.owner) $('[data-hidden-note]').hidden = false;
      if (!live.canOrder) {
        $('[data-closed-note]').hidden = false;
        $('[data-submit]').disabled = true;
      }
    }
  } catch { /* offline / dev server */ }
}

init();
