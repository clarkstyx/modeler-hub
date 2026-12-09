// Opens every built modeler in a hidden browser and reports which ones are healthy.
// It also saves a picture of each modeler's 3D preview for the cards on the home page.
//
//   npm run health              # every modeler that is built in public/m/
//   npm run health clicker box-modeler
//
// For each modeler it checks: the page opens, a 3D preview appears, nothing crashes
// (page errors), nothing is missing (failed downloads), and the preview is not blank.
// Results go to the screen, health-report.json and docs/MODELER_STATUS.md. Pictures go to
// src/thumbs/<id>.jpg, except for a modeler with its own "picture" in modelers.json.
//
// Needs Playwright with Chromium. Claude Code cloud sessions have it; on your own
// computer run `npx playwright install chromium` once.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4391;
const BASE = `http://localhost:${PORT}`;
const manifest = JSON.parse(readFileSync(join(ROOT, 'modelers.json'), 'utf8'));
const wanted = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const noThumbs = process.argv.includes('--no-thumbs');

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch (_) {
  console.error('Playwright is not installed here. Run: npm i -D playwright && npx playwright install chromium');
  process.exit(2);
}

const built = (id) => existsSync(join(ROOT, 'public', 'm', id, 'index.html'));
const list = manifest.modelers.filter((m) => (wanted.length ? wanted.includes(m.id) : true));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function startServer() {
  const child = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(BASE + '/')).ok) return child; } catch (_) { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('The preview server did not start.');
}

// Runs inside the page before the modeler starts: makes every 3D canvas keep its last
// drawn picture, so it can be read back at any moment.
const KEEP_PICTURE = () => {
  const orig = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, opts) {
    if (/webgl/.test(type)) opts = { ...(opts || {}), preserveDrawingBuffer: true };
    return orig.call(this, type, opts);
  };
};

// Runs inside the page: a 640x400 picture of the middle of the biggest canvas, plus how
// much the colours vary (a flat, empty preview scores close to 0).
const SNAP = () => {
  const all = [...document.querySelectorAll('canvas')].filter((c) => c.width > 200 && c.height > 150);
  if (!all.length) return null;
  const c = all.sort((x, y) => y.width * y.height - x.width * x.height)[0];
  const w = Math.min(c.width, c.height * 1.6), h = w / 1.6;
  const out = document.createElement('canvas');
  out.width = 640; out.height = 400;
  const g = out.getContext('2d');
  g.fillStyle = getComputedStyle(c.parentElement || document.body).backgroundColor || '#15171b';
  if (/rgba\(0, 0, 0, 0\)|transparent/.test(g.fillStyle)) g.fillStyle = '#15171b';
  g.fillRect(0, 0, 640, 400);
  g.drawImage(c, (c.width - w) / 2, (c.height - h) / 2, w, h, 0, 0, 640, 400);
  const px = g.getImageData(0, 0, 640, 400).data;
  let n = 0, sum = 0, sq = 0;
  for (let i = 0; i < px.length; i += 4 * 97) { const v = px[i] + px[i + 1] + px[i + 2]; n++; sum += v; sq += v * v; }
  return { jpeg: out.toDataURL('image/jpeg', 0.84), spread: Math.sqrt(sq / n - (sum / n) ** 2) };
};

async function check(browser, m) {
  const r = { id: m.id, name: m.name, status: m.status, built: built(m.id), ok: false, problems: [], warnings: [] };
  if (!r.built) { r.problems.push('not built (run: npm run pull ' + m.id + ')'); return r; }
  const page = await browser.newPage({ viewport: { width: 1560, height: 800 }, deviceScaleFactor: 1 });
  await page.addInitScript(KEEP_PICTURE);
  page.on('pageerror', (e) => r.problems.push('crash: ' + String(e.message).slice(0, 160)));
  page.on('console', (msg) => { if (msg.type() === 'error') r.warnings.push('console: ' + msg.text().slice(0, 140)); });
  page.on('requestfailed', (q) => { if (!q.url().startsWith('data:')) r.warnings.push('failed download: ' + q.url().replace(BASE, '').slice(0, 100)); });
  page.on('response', (res) => {
    const url = res.url().replace(BASE, '');
    if (res.status() >= 400) return r.problems.push(`missing file (${res.status()}): ` + url.slice(0, 100));
    // A file asked for by its full address ("/patterns/x.png") gets the hub's home page
    // instead when the modeler runs under /m/<id>/. It "works" (200) but is the wrong thing.
    const kind = res.request().resourceType();
    const type = res.headers()['content-type'] || '';
    if (kind !== 'document' && type.includes('text/html') && /\.[a-z0-9]{2,5}($|\?)/i.test(url) && !/\.html?($|\?)/i.test(url))
      r.problems.push('wrong address for a file (it is asked for from the site root, not from the modeler folder): ' + url.slice(0, 100));
  });
  const t0 = Date.now();
  try {
    await page.goto(`${BASE}/m/${m.id}/`, { waitUntil: 'load', timeout: 45000 });
    const canvas = page.locator('canvas').first();
    await canvas.waitFor({ state: 'visible', timeout: 30000 }).catch(() => r.problems.push('no 3D preview appeared within 30 seconds'));
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    // Wait until the picture stops changing (the first model can take a while to build).
    const EMPTY = 4;
    const settle = async (tries) => {
      let snap = null, last = '';
      for (let i = 0; i < tries; i++) {
        await sleep(1500);
        snap = await page.evaluate(SNAP).catch(() => null);
        const same = snap && snap.jpeg === last;
        last = snap ? snap.jpeg : '';
        // A still, non-empty picture is done. An empty one gets the full wait: it may still be building.
        const busy = await page.getByText(/\b(building|loading|generating)\b/i).filter({ visible: true }).count().catch(() => 0);
        if (same && i >= 1 && snap.spread >= EMPTY && !busy) break;
      }
      return snap;
    };
    let snap = await settle(12);
    // Modelers that start from a picture are empty until one is added. If the page offers a
    // sample, use it, so the health check and the card picture show a real model.
    r.startsEmpty = Boolean(snap && snap.spread < EMPTY);
    if (r.startsEmpty) {
      const sample = page.getByText(/sample/i).filter({ visible: true }).first();
      if (await sample.count()) {
        await sample.click({ timeout: 3000 }).catch(() => {});
        snap = await settle(14);
      }
    }
    r.needsPicture = (await page.locator('input[type=file]').count()) > 0;
    r.loadSeconds = +((Date.now() - t0) / 1000).toFixed(1);
    r.title = await page.title();
    r.controls = await page.locator('input, select, textarea, button').count();
    if (r.controls < 3) r.problems.push('almost no controls on the page');
    if (!snap) r.warnings.push('could not take a picture of the 3D preview');
    else if (snap.spread < EMPTY) {
      // Empty on purpose (waiting for the visitor's picture) is not a fault, but worth knowing.
      if (r.needsPicture) r.warnings.push('starts with an empty preview until a picture is added (no sample to show)');
      else r.problems.push('the 3D preview looks empty');
    }
    else if (!noThumbs && m.picture === undefined) { // "picture" in modelers.json = Clark chose the card picture himself
      const file = join(ROOT, 'src', 'thumbs', m.id + '.jpg');
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(snap.jpeg.split(',')[1], 'base64'));
      r.thumb = true;
    }
    if (snap && snap.spread >= EMPTY && r.startsEmpty) r.warnings.push('starts with an empty preview; the picture shows its built-in sample');
  } catch (e) {
    r.problems.push('did not open: ' + String(e.message).split('\n')[0].slice(0, 160));
  }
  await page.close();
  r.problems = [...new Set(r.problems)];
  r.warnings = [...new Set(r.warnings)].slice(0, 6);
  r.ok = r.problems.length === 0;
  return r;
}

const server = await startServer();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const results = [];
try {
  for (const m of list) {
    const r = await check(browser, m);
    results.push(r);
    console.log(`${r.ok ? 'ok  ' : 'BAD '} ${m.id.padEnd(22)} ${r.loadSeconds ? r.loadSeconds + 's' : ''}`);
    for (const p of r.problems) console.log('       ✗ ' + p);
    for (const w of r.warnings) console.log('       · ' + w);
  }
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch (_) { /* already gone */ }
}
const bad = results.filter((r) => !r.ok);
writeFileSync(join(ROOT, 'health-report.json'), JSON.stringify({ checked: new Date().toISOString(), results }, null, 2) + '\n');

// A page Clark can read on GitHub: one row per modeler. Only rewritten on a full run.
if (!wanted.length) {
  const tier = (m) => (manifest.tiers[m.tier] || {}).label || m.tier;
  const byId = Object.fromEntries(results.map((r) => [r.id, r]));
  const row = (m) => {
    const r = byId[m.id];
    const state = !r.built ? 'not built' : r.ok ? 'opens fine' : 'PROBLEM';
    const notes = [...r.problems, ...r.warnings.map((w) => '(minor) ' + w)].join('; ').replace(/\|/g, '/') || '';
    return `| ${m.name} | ${tier(m)} | ${m.status === 'hidden' ? 'hidden' : 'on the site'} | ${state} | ${r.loadSeconds ?? ''} | ${notes} |`;
  };
  const md = [
    '# Modeler status',
    '',
    `Written by \`npm run health\` on ${new Date().toISOString().slice(0, 10)}. Do not edit by hand: run the command again.`,
    '',
    'This only shows whether each modeler **opens and draws its preview** on the site. It cannot tell whether',
    'the print comes out well: that still needs a real print (see `docs/PRINT_VALIDATION.md`).',
    '',
    `**${results.length - bad.length} of ${results.length} open without problems.**`,
    '',
    '| Modeler | Plan | Shown | Health check | Seconds to open | Notes |',
    '|---|---|---|---|---|---|',
    ...list.map(row),
    '',
  ].join('\n');
  writeFileSync(join(ROOT, 'docs', 'MODELER_STATUS.md'), md);
}
console.log(`\n${results.length - bad.length} healthy, ${bad.length} with problems. Details: health-report.json`);
process.exit(bad.length ? 1 : 0);
