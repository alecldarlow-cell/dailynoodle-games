'use strict';
// Sparlings engine tests (the real-time fighter). The engine is read out of the game page.
const test = require('node:test');
const assert = require('node:assert');
const { load, source } = require('../sparlings/engine-from-page.js');
const E = load();
const mid = () => 0.5; // luck factor of exactly 1
const plain = (el) => ({ body: E.PLAIN, element: el || 'fire' });
const world = (gap) => { const w = E.newWorld(plain(), plain()); w.f[0].x = 50 - gap / 2; w.f[1].x = 50 + gap / 2; return w; };
const run = (w, a0, a1, n) => { for (let i = 0; i < n && !w.over; i++) E.step(w, typeof a0 === 'function' ? a0(i) : a0, typeof a1 === 'function' ? a1(i) : a1, mid); return w; };
const once = (a) => (i) => (i === 0 ? a : E.WAIT);

function raise(species, element, seed, teacher, cfg) {
  const c = E.hatch(species, element, seed, cfg);
  while (!c.adult) {
    for (let b = 0; b < 2; b++) {
      const s = E.teachBegin(c, element, E.mix(seed, c.round * 10 + b)), pol = E.LADDER[teacher](), r = E.rng(E.mix(seed, 900 + c.round * 10 + b));
      while (!s.w.over) E.teachTick(s, pol(s.w, 0, r));
      E.teachCommit(s);
    }
    E.practise(c);
  }
  return c;
}

test('GIVEN the engine source', async (t) => {
  await t.test('THEN it uses no clock, no built-in random source and no inexact maths', () => {
    const src = source();
    for (const banned of ['Math.random', 'Math.exp', 'Math.tanh', 'Math.pow', 'Math.sqrt', 'Math.log', 'Math.sin', 'Math.cos', 'Date', 'performance']) {
      assert.ok(!src.includes(banned), banned + ' found in the Sparlings engine');
    }
  });
});

test('GIVEN two fighters in punching range', async (t) => {
  const P = E.R.punch, K = E.R.kick;
  await t.test('WHEN one punches a waiting fighter THEN the punch lands after its wind-up and staggers them', () => {
    const w = world(14); run(w, once(E.PUNCH), E.WAIT, P.start);
    assert.strictEqual(w.f[1].hp, 100, 'nothing lands during the wind-up');
    run(w, E.WAIT, E.WAIT, 1);
    assert.strictEqual(w.f[1].hp, 100 - P.dmg);
    assert.strictEqual(w.f[1].st, E.HIT);
  });
  await t.test('WHEN the other fighter is blocking THEN no health is lost and the guard wears down', () => {
    const w = world(14); run(w, once(E.PUNCH), E.BLOCK, P.start + 1);
    assert.strictEqual(w.f[1].hp, 100);
    assert.ok(w.f[1].guard < E.R.guardMax);
    assert.strictEqual(w.f[1].st, E.BSTUN);
  });
  await t.test('WHEN a punch meets a kick THEN the quicker punch lands first, as a counter, and stops the kick', () => {
    const w = world(14); run(w, once(E.PUNCH), once(E.KICK), K.start + K.active + 2);
    assert.strictEqual(w.f[0].hp, 100, 'the kick never lands');
    assert.strictEqual(w.f[1].hp, 100 - P.dmg * E.R.counter);
    assert.strictEqual(w.f[0].counters, 1);
  });
  await t.test('WHEN a fighter blocks every attack THEN its guard breaks and it is left stunned', () => {
    const w = world(14); let broke = false;
    for (let i = 0; i < 200 && !broke; i++) { E.step(w, E.KICK, E.BLOCK, mid); if (w.f[1].st === E.BROKEN) broke = true; if (w.f[1].x - w.f[0].x > E.R.kick.range) w.f[1].x = w.f[0].x + 14; }
    assert.ok(broke);
  });
});

test('GIVEN two fighters out of punching range', async (t) => {
  await t.test('WHEN one punches THEN it misses, and a kick from there still reaches', () => {
    let w = world(E.R.punch.range + 4); run(w, once(E.PUNCH), E.WAIT, 12);
    assert.strictEqual(w.f[1].hp, 100);
    w = world(E.R.punch.range + 4); run(w, once(E.KICK), E.WAIT, 12);
    assert.strictEqual(w.f[1].hp, 100 - E.R.kick.dmg);
  });
  await t.test('WHEN a kick misses THEN the kicker can be punished before it recovers', () => {
    const w = world(E.R.kick.range + 6);
    run(w, once(E.KICK), E.WAIT, E.R.kick.start + E.R.kick.active); // whiffed
    w.f[1].x = w.f[0].x + 12;                                         // the other fighter is now in close
    run(w, E.WAIT, once(E.PUNCH), E.R.punch.start + 1);
    assert.strictEqual(w.f[0].hp, 100 - E.R.punch.dmg * E.R.counter);
  });
  await t.test('WHEN they walk THEN they never pass through each other or the walls', () => {
    const w = E.newWorld(plain(), plain()); run(w, E.IN, E.IN, 80);
    assert.ok(w.f[1].x - w.f[0].x >= E.R.minGap - 1e-9);
    const v = E.newWorld(plain(), plain()); run(v, E.OUT, E.OUT, 200);
    assert.ok(v.f[0].x >= E.R.wall - 1e-9 && v.f[1].x <= E.R.arena - E.R.wall + 1e-9);
  });
});

test('GIVEN a bout', async (t) => {
  await t.test('WHEN nobody attacks THEN it ends on time as a draw', () => {
    const w = E.runBout(plain(), plain(), 1, () => E.WAIT, () => E.WAIT);
    assert.ok(w.over && w.t === E.R.ticks && w.winner === -1 && !w.ko);
  });
  await t.test('WHEN it is run twice from one seed THEN it plays out identically', () => {
    const a = E.runBout(plain(), plain('water'), 99, E.LADDER.boxer(), E.LADDER.turtle());
    const b = E.runBout(plain(), plain('water'), 99, E.LADDER.boxer(), E.LADDER.turtle());
    assert.deepStrictEqual([a.t, a.winner, a.f[0].hp, a.f[1].hp], [b.t, b.winner, b.f[0].hp, b.f[1].hp]);
  });
  await t.test('WHEN the ladder fighters meet THEN each rung beats the one below it', () => {
    const wins = (x, y) => { let n = 0; for (let s = 0; s < 60; s++) if (E.runBout(plain(), plain(), s, E.LADDER[x](), E.LADDER[y]()).winner === 0) n += 1; return n; };
    assert.ok(wins('swinger', 'dummy') > 45);
    assert.ok(wins('turtle', 'swinger') > 45);
    assert.ok(wins('boxer', 'turtle') > 45);
  });
  await t.test('WHEN the fighters have different elements THEN it changes nothing (elements return later as special moves)', () => {
    const a = E.newWorld(plain('water'), plain('fire')), b = E.newWorld(plain('fire'), plain('water'));
    for (const w of [a, b]) { w.f[0].x = 43; w.f[1].x = 57; run(w, once(E.PUNCH), E.WAIT, 5); }
    assert.strictEqual(a.f[1].hp, b.f[1].hp);
  });
  await t.test('WHEN the species are compared THEN no body is at least as good as another on every score', () => {
    const k = ['hp', 'hit', 'speed', 'reach', 'guard'], sp = Object.values(E.SPECIES);
    for (const x of sp) for (const y of sp) if (x !== y) assert.ok(k.some((f) => x[f] > y[f]), x.name + ' is no better than ' + y.name + ' on anything');
  });
});

test('GIVEN a creature', async (t) => {
  const good = raise('sp1', 'fire', 7, 'boxer'), poor = raise('sp1', 'fire', 7, 'dummy');

  await t.test('WHEN the same egg hatches twice THEN it is the same creature, and another egg is not', () => {
    assert.deepStrictEqual(E.netToJSON(E.hatch('sp1', 'fire', 5)), E.netToJSON(E.hatch('sp1', 'fire', 5)));
    assert.notDeepStrictEqual(E.netToJSON(E.hatch('sp1', 'fire', 5)), E.netToJSON(E.hatch('sp1', 'fire', 6)));
  });
  await t.test('WHEN a bout is left part-way THEN it teaches nothing', () => {
    const c = E.hatch('sp1', 'fire', 3), s = E.teachBegin(c, 'fire', 1);
    for (let i = 0; i < 60; i++) E.teachTick(s, E.IN);
    assert.strictEqual(c.nEx, 0);
    E.teachCommit(s);
    assert.ok(c.nEx > 0);
  });
  await t.test('WHEN it has finished its rounds THEN it is an adult with a card and learns no more', () => {
    assert.ok(good.adult && good.card);
    for (const k of ['power', 'guard', 'cunning', 'nerve', 'pace']) assert.ok(good.card.stats[k] >= 0 && good.card.stats[k] <= 100, k);
    assert.throws(() => E.teachBegin(good, 'fire', 1), /adult/);
  });
  await t.test('WHEN its teacher was a strong fighter THEN it beats the ladder far more often than one taught by a weak fighter', () => {
    assert.ok(good.card.rating >= poor.card.rating + 20, good.card.rating + ' against ' + poor.card.rating);
    assert.ok(good.card.rating >= 50, 'rating ' + good.card.rating);
  });
  await t.test('WHEN it is raised again in the same way THEN the result is identical', () => {
    const again = raise('sp1', 'fire', 7, 'boxer');
    assert.deepStrictEqual(E.netToJSON(again), E.netToJSON(good));
    assert.deepStrictEqual(again.card, good.card);
  });
  await t.test('WHEN it practises THEN it stays close to how it was taught', () => {
    const c = E.hatch('sp2', 'water', 11), s = E.teachBegin(c, 'water', 2), pol = E.LADDER.boxer(), r = E.rng(5);
    while (!s.w.over) E.teachTick(s, pol(s.w, 0, r));
    E.teachCommit(s); E.learn(c, c.cfg.passes);
    const before = E.likeness(c);
    const st = E.polishBegin(c); for (let g = 0; g < c.cfg.polishGens; g++) E.polishOnce(c, st);
    assert.ok(E.likeness(c) >= before * c.cfg.leash - 1e-9);
  });
  await t.test('WHEN its network is saved and loaded THEN it fights the same bout', () => {
    const copy = E.netFromJSON(E.hatch('sp1', 'fire', 7), JSON.parse(JSON.stringify(E.netToJSON(good))));
    const a = E.battle(good, poor, 4), b = E.battle(copy, poor, 4);
    assert.deepStrictEqual([a.t, a.winner], [b.t, b.winner]);
  });
});
