// Shared page script: fills the brand + nav, renders the modeler cards on the
// home page, and shows who is logged in (asks /api/me, which only exists on
// Cloudflare Pages).
//
// Local preview: on your own computer with no login server (`npm run dev` or
// `npm run preview`) there is no gate at all, so every modeler opens and the
// login button is hidden. Same with `npm run pages:dev` and DEV_BYPASS=1.
import manifest from '../modelers.json';
import { isHidden, popularList, newList, groupList, countForLevel } from './catalog.js';

// Pictures of each modeler's 3D preview, made by `npm run health` (src/thumbs/<id>.jpg).
const thumbFiles = import.meta.glob('./thumbs/*.jpg', { eager: true, query: '?url', import: 'default' });
const thumbs = Object.fromEntries(Object.entries(thumbFiles).map(([path, url]) => [path.split('/').pop().replace('.jpg', ''), url]));

const { site, tiers, modelers } = manifest;
const levelOf = (tier) => (tiers[tier] || tiers.free).level;

export function fillChrome() {
  document.querySelectorAll('[data-site-name]').forEach((el) => { el.textContent = site.name; });
  document.querySelectorAll('[data-patreon]').forEach((el) => { el.href = site.patreonUrl; });
  document.querySelectorAll('[data-makerworld]').forEach((el) => { el.href = site.makerworldProfile; });
  document.querySelectorAll('[data-etsy]').forEach((el) => { if (site.etsyUrl) el.href = site.etsyUrl; else (el.closest('[data-etsy-line]') || el).remove(); });
  document.querySelectorAll('[data-email]').forEach((el) => { el.textContent = site.contactEmail; el.href = 'mailto:' + site.contactEmail; });
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
}

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const LOCAL_PREVIEW = { loggedIn: true, name: 'Local preview', level: 2, dev: true, owner: true };

export async function whoAmI() {
  try {
    const res = await fetch('/api/me', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(res.status);
    return await res.json();
  } catch (_) {
    // No /api/me means no Pages Functions, so no gate. Only trust that on your own machine.
    return LOCAL_HOSTS.includes(location.hostname) ? LOCAL_PREVIEW : { loggedIn: false, level: 0 };
  }
}

export function renderAccount(me) {
  const slot = document.querySelector('[data-account]');
  if (!slot) return;
  if (me.dev) {
    slot.innerHTML = `<span class="who" title="Running on this computer: every modeler is unlocked and login is off.">Local preview · all unlocked</span>`;
  } else if (me.loggedIn) {
    const tierName = Object.values(tiers).find((t) => t.level === me.level)?.label || 'Member';
    const manage = me.via === 'stripe' ? `<a href="/api/portal" title="Change card, switch plan or cancel">Manage</a> ` : '';
    slot.innerHTML = `<span class="who">Hi <b></b> · ${tierName}</span> ${manage}<a class="btn" href="/auth/logout">Log out</a>`;
    slot.querySelector('b').textContent = me.name || 'there';
  } else {
    slot.innerHTML = `<a class="btn" href="/login/?next=${encodeURIComponent(location.pathname)}">Log in</a>`;
  }
}

// A modeler can have a short clip: "video" in modelers.json is either a file
// in public/media/ (e.g. "/media/name-keychain.mp4") or a YouTube link.
function youtubeId(url) {
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1);
    if (!/(^|\.)youtube\.com$/.test(u.hostname)) return null;
    if (u.pathname.startsWith('/shorts/')) return u.pathname.split('/')[2];
    return u.searchParams.get('v');
  } catch (_) {
    return null;
  }
}

let player;
/** Opens the clip in a pop-up window over the page. */
export function watch(m) {
  if (!player) {
    player = document.createElement('dialog');
    player.className = 'player';
    player.innerHTML = `<div class="player-head"><b></b><button class="btn" type="button">Close</button></div><div class="player-body"></div>`;
    player.querySelector('button').addEventListener('click', () => player.close());
    player.addEventListener('click', (e) => { if (e.target === player) player.close(); });
    player.addEventListener('close', () => { player.querySelector('.player-body').innerHTML = ''; });
    document.body.appendChild(player);
  }
  player.querySelector('b').textContent = m.name;
  const body = player.querySelector('.player-body');
  const yt = youtubeId(m.video);
  let el;
  if (yt) {
    el = document.createElement('iframe');
    el.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}?autoplay=1&rel=0`;
    el.allow = 'autoplay; encrypted-media; picture-in-picture';
    el.allowFullscreen = true;
  } else {
    el = document.createElement('video');
    el.src = m.video;
    el.controls = el.autoplay = el.loop = el.muted = el.playsInline = true;
  }
  el.title = `${m.name}: how it works`;
  body.replaceChildren(el);
  player.showModal();
}

function card(m, me) {
  const need = levelOf(m.tier);
  const unlocked = need === 0 || me.owner || (me.loggedIn && me.level >= need);
  const el = document.createElement('article');
  el.className = 'card' + (unlocked ? '' : ' locked') + (isHidden(m) ? ' not-public' : '');
  const next = encodeURIComponent('/m/' + m.id + '/');
  const href = unlocked ? `/m/${m.id}/` : `/pricing/?next=${next}`;
  const open = unlocked
    ? `<a class="btn primary" href="${href}">Try it</a>`
    : `<a class="btn primary" href="${href}">${me.loggedIn ? 'Upgrade to' : 'Get'} ${tiers[m.tier].label}</a>`;
  const clip = m.video ? `<button class="btn watch" type="button">▶ Watch</button>` : '';
  const mw = m.makerworld ? `<a class="mw" href="${m.makerworld}" target="_blank" rel="noopener">Free version on MakerWorld ↗</a>` : '';
  const pills = [
    isHidden(m) ? '<span class="pill off">Hidden</span>' : '',
    m.new && !isHidden(m) ? '<span class="pill new">New</span>' : '',
    `<span class="pill ${m.tier}">${tiers[m.tier].label}</span>`,
  ].join('');
  // The card picture: "picture" in modelers.json (your own photo, or false for none), else the
  // automatic preview picture, else a plain tile with the category name.
  const src = typeof m.picture === 'string' ? m.picture : m.picture === false ? '' : thumbs[m.id];
  const picture = src
    ? `<a class="thumb" href="${href}" tabindex="-1" aria-hidden="true"><img src="${src}" alt="" loading="lazy" width="640" height="400" /></a>`
    : `<a class="thumb none" href="${href}" tabindex="-1" aria-hidden="true"><span></span></a>`;
  el.innerHTML = `${picture}
    <div class="head"><h3></h3><span class="pills">${pills}</span></div>
    <p></p>
    <div class="foot">${clip}${open}${mw}</div>`;
  el.querySelector('h3').textContent = m.name;
  el.querySelector('p').textContent = m.tagline;
  const tile = el.querySelector('.thumb.none span');
  if (tile) tile.textContent = levelOf(m.tier) === 2 ? 'Add your own picture' : m.category;
  el.querySelector('.watch')?.addEventListener('click', () => watch(m));
  return el;
}

/** A sideways row of cards with a heading: "Most popular" and "Just added". */
function strip(selector, pill, title, list, me) {
  const root = document.querySelector(selector);
  if (!root) return;
  root.hidden = !list.length;
  if (!list.length) return;
  root.innerHTML = `<div class="new-head">${pill}<h2></h2></div><div class="new-row"></div>`;
  root.querySelector('h2').textContent = title;
  const row = root.querySelector('.new-row');
  for (const m of list) row.appendChild(card(m, me));
}

/** "Most popular": modelers with a "popular" rank in modelers.json, 1 first. */
export const renderPopular = (me) => strip('[data-popular]', '<span class="pill hot">★</span>', 'Most popular', popularList(modelers), me);
/** "Just added": every public modeler marked "new": true in modelers.json. */
export const renderNew = (me) => strip('[data-new]', '<span class="pill new">New</span>', 'Just added', newList(modelers), me);

export function renderCards(me) {
  const root = document.querySelector('[data-cards]');
  if (!root) return;
  root.innerHTML = '';
  for (const g of groupList(modelers, me)) {
    const sec = document.createElement('section');
    sec.className = 'group' + (g.hidden ? ' not-public' : '');
    sec.innerHTML = `<h2></h2><div class="grid"></div>`;
    sec.querySelector('h2').textContent = g.title;
    const grid = sec.querySelector('.grid');
    for (const m of g.items) grid.appendChild(card(m, me));
    root.appendChild(sec);
  }
}

// The plan cards. Names, prices and bullet points live in modelers.json
// ("tiers"), so changing them there changes the page. The amount really charged
// is set on the Stripe price: keep the two the same.
const patreonLive = () => site.patreonUrl && !site.patreonUrl.includes('REPLACE_ME');

export function renderTiers() {
  const root = document.querySelector('[data-tiers]');
  if (!root) return;
  const next = new URLSearchParams(location.search).get('next');
  const count = (tier) => countForLevel(modelers, levelOf, levelOf(tier));
  root.innerHTML = '';
  for (const [id, t] of Object.entries(tiers)) {
    const paid = t.level > 0;
    const el = document.createElement('div');
    el.className = 'tier' + (t.featured ? ' hot' : '');
    el.dataset.tier = id;
    const checkout = `/api/checkout?plan=${id}` + (next ? `&next=${encodeURIComponent(next)}` : '');
    el.innerHTML = `
      <h3></h3>
      <div class="price">$${Number(t.price) || 0}${paid ? ' <small>/ month</small>' : ''}</div>
      <ul><li>${count(id)} modelers</li></ul>
      ${paid
        ? `<a class="btn primary" data-checkout href="${checkout}">Choose ${t.label}</a>`
        : `<a class="btn" href="/#modelers">Browse</a>`}
      ${paid && patreonLive() ? `<a class="alt" data-patreon href="#" target="_blank" rel="noopener">or join on Patreon</a>` : ''}`;
    el.querySelector('h3').textContent = t.label;
    const list = el.querySelector('ul');
    for (const line of t.perks || [t.blurb]) {
      const li = document.createElement('li');
      li.textContent = line;
      list.appendChild(li);
    }
    root.appendChild(el);
  }
  fillChrome();
}

/** Marks the plan a member already has. On your own computer there is no payment server, so the button says so. */
export function markPlans(me) {
  document.querySelectorAll('.tier[data-tier]').forEach((el) => {
    const t = tiers[el.dataset.tier];
    const btn = el.querySelector('[data-checkout]');
    if (!btn) return;
    if (me.dev) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        btn.textContent = 'Checkout runs on the live site';
      });
    } else if (me.loggedIn && me.level >= t.level) {
      btn.outerHTML = `<span class="btn current">${me.level === t.level ? 'Your plan ✓' : 'Included in your plan'}</span>`;
    }
  });
}

export async function boot() {
  fillChrome();
  renderTiers();
  const me = await whoAmI();
  renderAccount(me);
  markPlans(me);
  renderPopular(me);
  renderNew(me);
  renderCards(me);
}
