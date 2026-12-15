import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gateDecision, isOwnerEmail, isHidden } from '../functions/_lib/access.js';
import { popularList, newList, groupList, countForLevel } from '../src/catalog.js';

const live = { id: 'a', tier: 'maker', status: 'live', category: 'Keychains' };
const free = { id: 'f', tier: 'free', status: 'live', category: 'Keychains' };
const hidden = { id: 'h', tier: 'maker', status: 'hidden', category: 'Toys' };
const hiddenFree = { id: 'hf', tier: 'free', status: 'hidden', category: 'Toys' };
const maker = { level: 1 }, seller = { level: 2 }, owner = { level: 2, owner: true };

test('public modelers: free opens, paid needs the right plan', () => {
  assert.equal(gateDecision({ modeler: free, need: 0, session: null }), 'open');
  assert.equal(gateDecision({ modeler: live, need: 1, session: null }), 'login');
  assert.equal(gateDecision({ modeler: live, need: 1, session: maker }), 'open');
  assert.equal(gateDecision({ modeler: live, need: 2, session: maker }), 'upgrade');
  assert.equal(gateDecision({ modeler: live, need: 2, session: seller }), 'open');
  assert.equal(gateDecision({ modeler: undefined, need: 0, session: owner }), 'missing');
});

test('hidden modelers are missing for everyone but the owner', () => {
  for (const session of [null, maker, seller]) {
    assert.equal(gateDecision({ modeler: hidden, need: 1, session }), 'missing');
    assert.equal(gateDecision({ modeler: hiddenFree, need: 0, session }), 'missing');
  }
  assert.equal(gateDecision({ modeler: hidden, need: 1, session: owner }), 'open');
  assert.equal(gateDecision({ modeler: hiddenFree, need: 0, session: owner }), 'open');
  // craft-show mode never opens a hidden modeler; local dev does
  assert.equal(gateDecision({ modeler: hidden, need: 1, session: null, showing: true }), 'missing');
  assert.equal(gateDecision({ modeler: hidden, need: 1, session: null, devBypass: true }), 'open');
});

test('craft-show mode opens public paid modelers', () => {
  assert.equal(gateDecision({ modeler: live, need: 1, session: null, showing: true }), 'open');
});

test('owner emails: any case, spaces ignored, empty list matches nobody', () => {
  const env = { OWNER_EMAILS: ' Clark@Example.com , second@example.com' };
  assert.equal(isOwnerEmail('clark@example.com', env), true);
  assert.equal(isOwnerEmail(' SECOND@example.com ', env), true);
  assert.equal(isOwnerEmail('other@example.com', env), false);
  assert.equal(isOwnerEmail('', env), false);
  assert.equal(isOwnerEmail('clark@example.com', {}), false);
});

test('home page lists: popular order, new, groups and plan counts skip hidden', () => {
  const all = [
    { ...free, popular: 2 }, { ...live, popular: 1, new: true },
    { ...hidden, popular: 1, new: true }, { id: 'b', tier: 'seller', status: 'live', category: 'Home' },
  ];
  assert.deepEqual(popularList(all).map((m) => m.id), ['a', 'f']);
  assert.deepEqual(newList(all).map((m) => m.id), ['a']);
  assert.deepEqual(groupList(all, { owner: false }).map((g) => g.title), ['Keychains', 'Home']);
  const mine = groupList(all, { owner: true });
  assert.equal(mine.length, 3);
  assert.deepEqual(mine[2].items.map((m) => m.id), ['h']);
  assert.equal(mine[2].hidden, true);
  const levelOf = (t) => ({ free: 0, maker: 1, seller: 2 })[t];
  assert.deepEqual([0, 1, 2].map((l) => countForLevel(all, levelOf, l)), [1, 2, 3]);
  assert.equal(isHidden(hidden), true);
});
