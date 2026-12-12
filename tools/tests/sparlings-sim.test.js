'use strict';
// Sparlings fighter simulation: the scripted trainers and the study's own sums (tools/sparlings/sim.js).
const test = require('node:test');
const assert = require('node:assert');
const S = require('../sparlings/sim.js');
const { load } = require('../sparlings/engine-from-page.js');
const E = S.E;

test('GIVEN the scripted trainers', async (t) => {
  await t.test('THEN there are six styles at three levels of care', () => {
    assert.deepStrictEqual(S.STYLE_NAMES, ['rusher', 'kicker', 'blocker', 'evader', 'breaker', 'mixer']);
    assert.deepStrictEqual(S.CARE_NAMES, ['careful', 'average', 'careless']);
  });
  await t.test('WHEN any of them fights on either side THEN every press is one of the six actions and the bout ends', () => {
    const plain = { body: E.PLAIN, element: 'fire' };
    for (const style of S.STYLE_NAMES) for (const care of S.CARE_NAMES) {
      const a = S.makeTrainer(style, care, 1, 0), b = S.makeTrainer('mixer', 'average', 2, 1);
      const w = E.newWorld(plain, plain), rand = E.rng(3);
      while (!w.over) {
        const x = a(w), y = b(w);
        assert.ok(Number.isInteger(x) && x >= 0 && x < E.NA, style + ' pressed ' + x);
        E.step(w, x, y, rand);
      }
      assert.ok(w.t <= E.R.ticks);
    }
  });
  await t.test('WHEN the same trainer plays the same bout twice THEN it presses the same things', () => {
    const plain = { body: E.PLAIN, element: 'fire' }, log = [];
    for (let n = 0; n < 2; n++) {
      const a = S.makeTrainer('evader', 'careless', 9, 0), b = S.makeTrainer('breaker', 'careful', 8, 1), w = E.newWorld(plain, plain), rand = E.rng(5), seq = [];
      while (!w.over) { const x = a(w); seq.push(x); E.step(w, x, b(w), rand); }
      log.push(seq.join(''));
    }
    assert.strictEqual(log[0], log[1]);
  });
  await t.test('WHEN a careless trainer plays THEN about a third of its presses are random', () => {
    assert.ok(S.CARE.careless.slip >= 0.3 && S.CARE.careless.slip <= 0.36);
    assert.ok(S.CARE.careless.react > S.CARE.average.react && S.CARE.average.react > S.CARE.careful.react);
  });
});

test('GIVEN a creature raised by a scripted trainer', async (t) => {
  const o = { species: 'sp1', element: 'water', seed: 11, tseed: 12, style: 'blocker', care: 'careful', cfg: { evoGens: 2 }, drill: true };
  const a = S.raise(o), b = S.raise(o);
  await t.test('THEN it is an adult with a card, and raising it again gives the same creature', () => {
    assert.ok(a.adult && a.card);
    assert.deepStrictEqual(Array.from(a.net.w1), Array.from(b.net.w1));
    assert.deepStrictEqual(a.card, b.card);
  });
  await t.test('THEN its fingerprint is a set of chances that each add up to one', () => {
    const fp = S.fingerprint(a);
    assert.strictEqual(fp.length % E.NA, 0);
    for (let i = 0; i < fp.length; i += E.NA) assert.ok(Math.abs(fp.slice(i, i + E.NA).reduce((s, x) => s + x, 0) - 1) < 0.01);
  });
  await t.test('THEN packing and unpacking it gives a creature that fights the same bout', () => {
    const c = S.unpack({ species: 'sp1', element: 'water', seed: 11, net: S.pack(a) });
    const w1 = E.battle(a, b, 4), w2 = E.battle(c, b, 4);
    assert.strictEqual(w1.t, w2.t); assert.strictEqual(w1.f[0].hp, w2.f[0].hp);
  });
});

test('GIVEN the study\'s tools', async (t) => {
  await t.test('WHEN a number is tried with --set THEN it changes, and an unknown name is refused', () => {
    const was = E.R.kick.rec, done = S.applySets('R.kick.rec=' + (was + 1));
    assert.strictEqual(E.R.kick.rec, was + 1); assert.strictEqual(done[0].from, was);
    E.R.kick.rec = was;
    assert.throws(() => S.applySets('R.kick.nothing=1'));
  });
  await t.test('THEN every proposed code change still fits the engine in the game page', () => {
    for (const name of Object.keys(S.PATCHES)) assert.doesNotThrow(() => load(S.PATCHES[name]), name);
    assert.throws(() => load([['this text is not in the engine', '']]));
  });
  await t.test('WHEN fingerprints differ by style THEN creatures are matched to their own style', () => {
    const recs = [];
    for (let i = 0; i < 40; i++) { const a = (i >> 1) % 2; recs.push({ style: a ? 'a' : 'b', care: 'careful', fp: a ? [0.9 + (i % 5) / 100, 0.1] : [0.1, 0.9 - (i % 5) / 100] }); }
    const m = S.matchStyles(recs);
    assert.strictEqual(m.right, m.n);
  });
});
