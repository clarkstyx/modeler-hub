import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateFigurine, publicFigurine, cleanBaseName } from '../functions/_lib/figurine.js';

const cfg = JSON.parse(readFileSync(new URL('../figurine.json', import.meta.url), 'utf8'));
const pic = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
const good = { style: 'mini-doll', mode: 'ams', name: 'Claire', front: pic, back: pic, customer: 'Clark', contact: 'clark@example.com' };

test('every style has ONE prompt asking for front and back side by side', () => {
  const pub = publicFigurine(cfg);
  assert.equal(pub.styles.length, cfg.styles.length);
  for (const s of pub.styles) {
    assert.ok(s.prompt.endsWith(cfg.promptEnding), s.id);
    assert.ok(/FRONT view on the left/.test(s.prompt) && /BACK view on the right/.test(s.prompt), s.id);
    assert.ok(['parametric', 'image-to-3d'].includes(cfg.styles.find((x) => x.id === s.id).engine), s.id);
  }
});

test('customer-facing text never uses brand names', () => {
  const text = JSON.stringify(cfg).toLowerCase();
  for (const brand of ['lego', 'pixar', 'disney']) assert.ok(!text.includes(brand), brand);
});

test('a good order becomes an orders-table row with both pictures', () => {
  const v = validateFigurine(good, cfg);
  assert.ok(v.ok, v.error);
  assert.equal(v.order.modeler, 'photo-figurine');
  assert.equal(v.order.screenshot, pic);
  const st = JSON.parse(v.order.settings);
  assert.equal(st.back, pic);
  assert.equal(st.name, 'Claire');
  assert.equal(v.order.fulfil, 'digital');
  assert.equal(validateFigurine({ ...good, mode: 'printed' }, cfg).order.fulfil, 'ship');
});

test('bad orders get a clear message', () => {
  assert.match(validateFigurine({ ...good, style: 'nope' }, cfg).error, /style/);
  assert.match(validateFigurine({ ...good, back: '' }, cfg).error, /BACK/);
  assert.match(validateFigurine({ ...good, front: 'data:text/html;base64,AAAA' }, cfg).error, /FRONT/);
  assert.match(validateFigurine({ ...good, front: 'data:image/jpeg;base64,' + 'A'.repeat(cfg.imageMaxBytes + 10) }, cfg).error, /too big/);
  assert.match(validateFigurine({ ...good, contact: 'x' }, cfg).error, /email/);
  assert.match(validateFigurine({ ...good, mode: 'free' }, cfg).error, /how you want/);
});

test('base names: letters in any language, short, no symbols', () => {
  assert.equal(cleanBaseName('  José  Ann ', 12).name, 'José Ann');
  assert.ok(!cleanBaseName('', 12).ok);
  assert.ok(!cleanBaseName('ABCDEFGHIJKLM', 12).ok);
  assert.ok(!cleanBaseName('<b>hi</b>', 12).ok);
});
