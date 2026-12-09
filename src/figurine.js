// Photo figurine order page (/figurine/).
// 1 pick a style → 2 copy the two ChatGPT prompts → 3 upload FRONT + BACK → 4 name + print mode → send.
// Pictures are made smaller here in the browser before they are sent, so orders stay small.
import cfgFile from '../figurine.json';
import { publicFigurine, cleanBaseName } from '../functions/_lib/figurine.js';

const $ = (sel) => document.querySelector(sel);
const state = { style: null, mode: null, front: null, back: null, sending: false };
const clientKey = crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : String(Date.now()) + Math.random().toString(36).slice(2);
let cfg = publicFigurine(cfgFile);

/** Shrink a picture to a JPEG data URL under maxBytes (long side 1024 px, then smaller if needed). */
async function shrink(file, maxBytes) {
  const bitmap = await createImageBitmap(file);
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
  $('[data-prompt-front]').textContent = s.promptFront;
  $('[data-prompt-back]').textContent = s.promptBack;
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

async function copy(which) {
  const text = which === 'front' ? state.style.promptFront : state.style.promptBack;
  const btn = document.querySelector(`[data-copy="${which}"]`);
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = 'Copied!';
  } catch {
    // older phones: select the text so a long-press copies it
    const range = document.createRange();
    range.selectNodeContents($(`[data-prompt-${which}]`));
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

function showError(msg) {
  const el = $('[data-error]');
  el.textContent = msg;
  el.hidden = !msg;
}

async function submit(ev) {
  ev.preventDefault();
  if (state.sending) return;
  if (!state.style) return showError('Pick a style first.');
  if (!state.front || !state.back) return showError('Upload both the FRONT and the BACK picture.');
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
  for (const w of ['front', 'back']) {
    document.querySelector(`[data-copy="${w}"]`).addEventListener('click', () => copy(w));
    document.querySelector(`[data-file="${w}"]`).addEventListener('change', (e) => onFile(w, e.target));
  }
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
