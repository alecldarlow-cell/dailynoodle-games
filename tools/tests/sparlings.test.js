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

test('GIVEN an attack that is blocked', async (t) => {
  const stuck = (act, gap, block) => { const w = world(gap); let n = 0; run(w, once(act), block ? E.BLOCK : E.WAIT, 1); while (w.f[0].st !== E.FREE && n < 60) { E.step(w, E.WAIT, block ? E.BLOCK : E.WAIT, mid); n += 1; } return n + 1; };
  await t.test('WHEN it is a kick THEN the kicker is stuck for longer than after a kick that lands', () => {
    assert.strictEqual(stuck(E.KICK, 20, true) - stuck(E.KICK, 20, false), E.R.kick.brec);
    assert.ok(E.R.kick.brec >= E.R.kick.start);
  });
  await t.test('WHEN it is a punch THEN the puncher is free again before the blocker can hit back', () => {
    assert.strictEqual(stuck(E.PUNCH, 14, true), stuck(E.PUNCH, 14, false));
    assert.ok(E.R.punch.bstun + E.R.punch.start > E.R.punch.active + E.R.punch.rec);
  });
  await t.test('WHEN the blocker looks at the kicker THEN its delayed view carries how long the kicker is stuck', () => {
    const w = world(20); run(w, once(E.KICK), E.BLOCK, E.R.kick.start + 2);
    assert.strictEqual(w.hist[0][w.hist[0].length - 1].ext, E.R.kick.brec);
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
    const a = E.runBout(plain(), plain('water'), 99, E.LADDER.boxer(), E.LADDER.blocker());
    const b = E.runBout(plain(), plain('water'), 99, E.LADDER.boxer(), E.LADDER.blocker());
    assert.deepStrictEqual([a.t, a.winner, a.f[0].hp, a.f[1].hp], [b.t, b.winner, b.f[0].hp, b.f[1].hp]);
  });
  const wins = (x, y, n) => { let w = 0; for (let k = 0; k < n; k++) { const b = k % 2 ? E.runBout(plain(), plain(), k, y(), x()) : E.runBout(plain(), plain(), k, x(), y()); if (b.winner === (k % 2 ? 1 : 0)) w += 1; } return 100 * w / n; };
  const L = E.LADDER;
  await t.test('WHEN the three one-habit dummies meet THEN kicks beat rushing, blocking beats kicks and punches beat blocking', () => {
    assert.ok(wins(L.kicker, L.rusher, 40) > 80);
    assert.ok(wins(L.blocker, L.kicker, 40) > 80);
    assert.ok(wins(L.rusher, L.blocker, 40) > 80);
  });
  await t.test('WHEN the all-rounder meets each dummy THEN it wins, and each one-habit dummy beats the plain Dummy', () => {
    for (const k of ['dummy', 'rusher', 'kicker', 'blocker']) assert.ok(wins(L.boxer, L[k], 40) > 80, k);
    for (const k of ['rusher', 'kicker', 'blocker']) assert.ok(wins(L[k], L.dummy, 40) > 60, k);
  });
  await t.test('WHEN a fighter only ever uses one move THEN it cannot beat every rival', () => {
    const spam = (act, range) => () => (w) => (w.f[1].x - w.f[0].x <= range ? act : E.IN);
    const kick = spam(E.KICK, E.R.kick.range - 1), punch = spam(E.PUNCH, E.R.punch.range - 1), block = () => () => E.BLOCK;
    assert.ok(wins(kick, L.blocker, 40) < 20 && wins(kick, L.boxer, 40) < 20);
    assert.ok(wins(punch, L.kicker, 40) < 20 && wins(punch, L.boxer, 40) < 40);
    assert.ok(wins(block, L.rusher, 40) < 20 && wins(block, L.boxer, 40) < 20);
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

test('GIVEN a brain that grows', async (t) => {
  const chances = (c) => { const w = E.newWorld(plain(), E.fighterOf(c)), x = new Float64Array(E.NI), p = new Float64Array(E.NA); E.featuresInto(w, 1, x, 0); return Array.from(E.chancesAt(c, x, 0, p)); };
  await t.test('WHEN it hatches THEN four hidden units are working, two more with each training, and twelve as an adult', () => {
    const c = E.hatch('sp1', 'fire', 9), seen = [];
    for (let r = 0; r < 6; r++) { c.round = r; seen.push(E.unitsOn(c)); }
    assert.deepStrictEqual(seen, [4, 6, 8, 10, 12, 12]);
    c.adult = true; assert.strictEqual(E.unitsOn(c), 12);
  });
  await t.test('WHEN a unit has not grown THEN nothing about it changes how the creature fights', () => {
    const c = E.hatch('sp1', 'fire', 9), before = chances(c);
    for (let i = 0; i < E.NI; i++) c.net.w1[11 * E.NI + i] += 5;
    assert.deepStrictEqual(chances(c), before);
  });
  await t.test('WHEN new units switch on THEN its behaviour does not jump', () => {
    const c = E.hatch('sp4', 'water', 12), before = chances(c);
    c.round = 1;
    assert.deepStrictEqual(chances(c), before);
  });
  await t.test('WHEN a creature was hatched before the brain grew THEN all twelve units stay on', () => {
    const c = E.hatch('sp1', 'fire', 9); c.grow = false;
    assert.strictEqual(E.unitsOn(c), 12);
  });
});

test('GIVEN a drill', async (t) => {
  await t.test('WHEN the player fights a rival THEN the creature only watches, and still learns from the player', () => {
    const run = (tweak) => { const c = E.hatch('sp1', 'fire', 5); if (tweak) for (let i = 0; i < c.net.w1.length; i++) c.net.w1[i] += 1; const s = E.teachBegin(c, 'fire', 77, 'rusher'), pol = E.LADDER.boxer(), r = E.rng(6); while (!s.w.over) E.teachTick(s, pol(s.w, 0, r)); E.teachCommit(s); return [s.w.t, s.w.winner, c.nEx, s.rival]; };
    const a = run(false), b = run(true);
    assert.deepStrictEqual(a, b, 'the creature\'s own network must not affect a drill');
    assert.ok(a[2] > 0 && a[3] === 'rusher');
  });
  await t.test('WHEN the rival is unknown THEN it is refused', () => {
    assert.throws(() => E.teachBegin(E.hatch('sp1', 'fire', 5), 'fire', 1, 'nobody'), /unknown rival/);
  });
  await t.test('WHEN it is measured THEN its wins are counted against each rival', () => {
    const m = E.measure(E.hatch('sp1', 'fire', 5), 80);
    assert.deepStrictEqual(m.perN, [16, 16, 16, 16, 16]);
    assert.strictEqual(Math.round(100 * m.per.reduce((x, y) => x + y, 0) / 80), m.wins);
    assert.strictEqual(m.beaten, m.per.filter((x) => x > 8).length);
  });
});

test('GIVEN the redesigned teaching (12 Dec 2026)', async (t) => {
  await t.test('WHEN the player teaches THEN they fight in the creature\'s own body, against a plain dummy or the creature itself', () => {
    const c = E.hatch('sp2', 'water', 3), drill = E.teachBegin(c, 'water', 1, 'kicker'), spar = E.teachBegin(c, 'water', 1);
    assert.strictEqual(drill.w.f[0].maxHp, E.SPECIES.sp2.hp);
    assert.strictEqual(drill.w.f[1].maxHp, E.PLAIN.hp);
    // the Rusher the player fights is tougher, so holding Punch no longer beats it (16 Dec 2026); the ladder it is measured on keeps the plain body
    for (const r of ['rusher', 'srusher']) assert.strictEqual(E.teachBegin(c, 'water', 1, r).w.f[1].maxHp, 140, r);
    assert.strictEqual(spar.w.f[0].maxHp, E.SPECIES.sp2.hp);
    assert.strictEqual(spar.w.f[1].maxHp, E.SPECIES.sp2.hp);
  });
  await t.test('WHEN a creature is measured THEN it gets five skills, each from 0 to 100', () => {
    const m = E.measure(E.hatch('sp1', 'fire', 5), 80);
    assert.deepStrictEqual(Object.keys(m.skills), E.SKILLS);
    assert.deepStrictEqual(E.SKILLS, ['punch', 'kick', 'defence', 'movement', 'counters']);
    for (const k of E.SKILLS) assert.ok(Number.isInteger(m.skills[k]) && m.skills[k] >= 0 && m.skills[k] <= 100, k);
  });
  await t.test('WHEN a bout is fought THEN every punch and kick thrown is counted as landed, blocked or missed', () => {
    const w = E.runBout(plain(), plain(), 4, E.LADDER.kicker(), E.LADDER.blocker());
    for (const f of w.f) for (const k of [0, 1]) assert.ok(f.ld[k] + f.bk[k] <= f.th[k]);
    assert.ok(w.f[0].th[1] > 0 && w.f[0].bk[1] > 0 && w.f[1].pun > 0, 'the blocker blocks kicks and hits back while the kicker is stuck');
  });
  await t.test('WHEN the all-rounder is built with other habits THEN the ladder\'s own one is unchanged', () => {
    const before = JSON.stringify(E.T); E.allRounder(Object.assign({}, E.T, { boxBlock: 1 }));
    assert.strictEqual(JSON.stringify(E.T), before);
    assert.ok(E.T.boxBlock < 1 && E.T.boxPunish < 1, 'softened so a well-taught adult beats it about half the time');
  });
});

test('GIVEN the master dummies and the cups (12 Dec 2026)', async (t) => {
  await t.test('THEN there are four masters, each a harder version of a rival, and each fights a full legal bout', () => {
    assert.deepStrictEqual(E.MASTER_NAMES.map((k) => E.MASTER_OF[k]), ['rusher', 'kicker', 'blocker', 'boxer']);
    for (const k of E.MASTER_NAMES) { const w = E.runBout(plain(), plain(), 3, E.LADDER[k](), E.LADDER.boxer()); assert.ok(w.over, k); }
  });
  await t.test('WHEN a master meets the move that beat its plain version THEN it does better than the plain one did', () => {
    const wins = (x, y) => { let n = 0; for (let k = 0; k < 40; k++) if (E.runBout(plain(), plain(), k, x(), y()).winner === 0) n += 1; return n; };
    assert.ok(wins(E.LADDER.mrusher, E.LADDER.kicker) > wins(E.LADDER.rusher, E.LADDER.kicker));
    assert.ok(wins(E.LADDER.mblocker, E.LADDER.rusher) > wins(E.LADDER.blocker, E.LADDER.rusher));
    assert.ok(wins(E.LADDER.mboxer, E.LADDER.blocker) >= wins(E.LADDER.boxer, E.LADDER.blocker) - 4);
  });
  await t.test('WHEN a creature has opened masters THEN practice judges it on them too, and its rating does not', () => {
    const c = E.hatch('sp1', 'fire', 9);
    assert.deepStrictEqual(E.rivalsOf(c), E.LADDER_NAMES);
    c.ms = ['mkicker'];
    assert.deepStrictEqual(E.rivalsOf(c), E.LADDER_NAMES.concat(['mkicker']));
    assert.strictEqual(E.measure(c, 80).perN.length, 5);
    assert.deepStrictEqual(E.measureMasters(c, 64).perN, [16, 16, 16, 16]);
  });
  await t.test('THEN the page carries twelve cup rivals, four to a cup, each with a brain of the engine\'s shape', () => {
    const m = /CUPR=(\[.*?\]),cupRun=/s.exec(require('node:fs').readFileSync(require('../sparlings/engine-from-page.js').PAGE, 'utf8')); assert.ok(m, 'cup rivals in the page');
    const r = JSON.parse(m[1]); assert.strictEqual(r.length, 12);
    r.forEach((o, i) => { assert.strictEqual(o.cup, i >> 2); assert.ok(E.SPECIES[o.sp] && E.ELEMENTS.includes(o.el) && o.name); const c = E.hatch(o.sp, o.el, o.seed); assert.strictEqual(o.net.w1.length, c.net.w1.length); assert.strictEqual(o.net.w2.length, c.net.w2.length); });
    assert.strictEqual(new Set(r.map((o) => o.name)).size, 12);
  });
});

test('GIVEN the part-way step (13 Dec 2026)', async (t) => {
  await t.test('WHEN two brains are blended THEN 0 gives the first, 1 the second and a half sits between, with the egg\'s lean kept', () => {
    const a = E.hatch('sp1', 'fire', 3).net, b = E.hatch('sp1', 'fire', 4).net;
    assert.deepStrictEqual(Array.from(E.blendNet(a, b, 0).w1), Array.from(a.w1));
    const one = E.blendNet(a, b, 1); for (let i = 0; i < b.w2.length; i++) assert.ok(Math.abs(one.w2[i] - b.w2[i]) < 1e-12);
    const h = E.blendNet(a, b, 0.5);
    for (let i = 0; i < 20; i++) assert.ok(Math.abs(h.w1[i] - (a.w1[i] + b.w1[i]) / 2) < 1e-12);
    assert.strictEqual(h.temper, b.temper);
  });
});

test('GIVEN Focus, a bought upgrade (13 Dec 2026)', async (t) => {
  await t.test('WHEN a creature has Focus THEN its favourite move takes more of the choices at each level, the chances still add up to one, and a creature without it is unchanged', () => {
    const c = E.hatch('sp1', 'fire', 21, { rounds: 1e9 }); c.bu = 4;
    for (let k = 0; k < 3; k++) { const s = E.teachBegin(c, 'fire', k, 'kicker'), pol = E.LADDER.boxer(), r = E.rng(k + 1); while (!s.w.over) E.teachTick(s, pol(s.w, 0, r)); E.teachCommit(s); }
    E.learn(c, 40);
    const x = c.xs.slice(0, E.NI), top = [], base = Array.from(E.chancesAt(c, x, 0, new Float64Array(E.NA)));
    for (const fo of [0, 1, 2, 3]) { c.fo = fo; const p = Array.from(E.chancesAt(c, x, 0, new Float64Array(E.NA))); assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-9); top.push(Math.max(...p)); if (!fo) assert.deepStrictEqual(p, base); }
    assert.ok(top[1] > top[0] && top[2] > top[1] && top[3] > top[2], 'the favourite grows: ' + top.map((v) => v.toFixed(3)).join(' '));
    delete c.fo; assert.deepStrictEqual(Array.from(E.chancesAt(c, x, 0, new Float64Array(E.NA))), base);
  });
});

test('GIVEN the quick loop (12 Dec 2026)', async (t) => {
  await t.test('WHEN a creature has bought brain units THEN it works with exactly that many, whatever its age, and never grows up by itself', () => {
    const c = E.hatch('sp1', 'fire', 12, { rounds: 1e9 }); c.bu = 5;
    assert.strictEqual(E.unitsOn(c), 5);
    for (let k = 0; k < 8; k++) { const s = E.teachBegin(c, 'fire', k, 'dummy'), pol = E.LADDER.boxer(), r = E.rng(k + 1); while (!s.w.over) E.teachTick(s, pol(s.w, 0, r)); E.teachCommit(s); E.practise(c); }
    assert.strictEqual(c.round, 8); assert.ok(!c.adult); assert.strictEqual(E.unitsOn(c), 5);
    c.bu = 40; assert.strictEqual(E.unitsOn(c), 12);
    c.card = E.weighIn(c); c.adult = true; c.bu = 7;
    assert.strictEqual(E.unitsOn(c), 7, 'a retired creature keeps the brain it had');
    assert.ok(c.card.rating >= 0 && c.card.rating <= 100);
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
    E.teachCommit(s);
    const st = E.practiceBegin(c);
    while (!E.practiceStep(c, st)) { /* slices */ }
    assert.ok(st.floor > 0 && E.likeness(c) >= st.floor - 1e-9, E.likeness(c) + ' against a floor of ' + st.floor);
    assert.strictEqual(st.gen, c.cfg.evoGens);
  });
  await t.test('WHEN practice is run a slice at a time THEN the creature is always its best version so far between slices', () => {
    const c = E.hatch('sp1', 'air', 21), s = E.teachBegin(c, 'air', 3), pol = E.LADDER.blocker(), r = E.rng(8);
    while (!s.w.over) E.teachTick(s, pol(s.w, 0, r));
    E.teachCommit(s);
    const st = E.practiceBegin(c);
    for (let i = 0; i < 60 && !E.practiceStep(c, st); i++) if (st.stage === 2) assert.strictEqual(c.net, st.best);
  });
  await t.test('WHEN a practice is discarded THEN putting the champion back restores the creature exactly', () => {
    const c = E.hatch('sp3', 'earth', 31), before = JSON.stringify(E.netToJSON(c)), s = E.teachBegin(c, 'earth', 4), pol = E.LADDER.rusher(), r = E.rng(9);
    while (!s.w.over) E.teachTick(s, pol(s.w, 0, r));
    E.teachCommit(s);
    const st = E.practiceBegin(c);
    while (!E.practiceStep(c, st)) { /* slices */ }
    assert.notStrictEqual(JSON.stringify(E.netToJSON(c)), before);
    c.net = st.champ;
    assert.strictEqual(JSON.stringify(E.netToJSON(c)), before);
  });
  await t.test('WHEN its network is saved and loaded THEN it fights the same bout', () => {
    const copy = E.netFromJSON(E.hatch('sp1', 'fire', 7), JSON.parse(JSON.stringify(E.netToJSON(good))));
    copy.adult = true; // as the page does for a saved adult, so all twelve hidden units are on
    const a = E.battle(good, poor, 4), b = E.battle(copy, poor, 4);
    assert.deepStrictEqual([a.t, a.winner], [b.t, b.winner]);
  });
});
