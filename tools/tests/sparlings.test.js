'use strict';
// Sparlings engine tests. The engine is read out of the game page.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { load, source } = require('../sparlings/engine-from-page.js');
const E = load();

const { STRIKE, GUARD, CHARGE, SPECIAL } = E;
const mid = () => 0.5; // luck factor of exactly 1

const always = (m) => (st, side) => (E.legal(st, side)[m] ? m : STRIKE);
const chargeThenSpecial = (st, side) => (st.en[side] >= 1 ? SPECIAL : CHARGE);

// Scripted trainers for the learning tests.
const aggressive = (st, side, rand) => E.pick([8, 1, 1, 4], E.legal(st, side), rand);
const defensive = (st, side, rand) => E.pick([1, 8, 2, 1], E.legal(st, side), rand);

function raise(species, element, seed, trainer, cfg) {
  const c = E.hatch(species, element, seed, cfg);
  let b = 0;
  while (!c.adult) {
    E.sparWith(c, E.ELEMENTS[b % 4], E.mix(seed, 50 + b), trainer);
    b += 1;
  }
  return c;
}

function strikeShare(c, bouts) {
  let strikes = 0, turns = 0;
  for (let i = 0; i < bouts; i++) {
    const st = E.runBout(E.fighterOf(c), { body: E.PLAIN, element: c.element }, 900 + i,
      E.creaturePolicy(c), E.BENCH.wildcard);
    for (const row of st.log) { turns += 1; if (row[0] === STRIKE) strikes += 1; }
  }
  return strikes / turns;
}

test('GIVEN the engine source', async (t) => {
  await t.test('THEN it uses no clock, no Math.random and no inexact maths', () => {
    const src = source();
    for (const banned of ['Math.random', 'Math.exp', 'Math.tanh', 'Math.pow', 'Math.sqrt',
      'Math.log', 'Math.sin', 'Math.cos', 'Date', 'performance']) {
      assert.ok(!src.includes(banned), banned + ' found in the Sparlings engine');
    }
  });
});

test('GIVEN a seed', async (t) => {
  await t.test('WHEN random numbers are drawn THEN the same seed gives the same run in [0, 1)', () => {
    const a = E.rng(42), b = E.rng(42), c = E.rng(43);
    let differs = false;
    for (let i = 0; i < 1000; i++) {
      const x = a();
      assert.strictEqual(x, b());
      assert.ok(x >= 0 && x < 1);
      if (x !== c()) differs = true;
    }
    assert.ok(differs);
  });

  await t.test('WHEN an egg hatches THEN the same seed gives the same network and another seed does not', () => {
    const a = E.hatch('sp1', 'fire', 7), b = E.hatch('sp1', 'fire', 7), c = E.hatch('sp1', 'fire', 8);
    assert.deepStrictEqual(E.netToJSON(a), E.netToJSON(b));
    assert.notDeepStrictEqual(E.netToJSON(a), E.netToJSON(c));
  });
});

test('GIVEN the element ring', async (t) => {
  await t.test('THEN each element is strong against the next and even against its opposite', () => {
    assert.strictEqual(E.matchup('water', 'fire'), 1);
    assert.strictEqual(E.matchup('fire', 'air'), 1);
    assert.strictEqual(E.matchup('air', 'earth'), 1);
    assert.strictEqual(E.matchup('earth', 'water'), 1);
    assert.strictEqual(E.matchup('fire', 'water'), -1);
    assert.strictEqual(E.matchup('fire', 'earth'), 0);
    assert.strictEqual(E.matchup('water', 'air'), 0);
    for (const e of E.ELEMENTS) assert.strictEqual(E.matchup(e, e), 0);
  });
});

test('GIVEN two fighters with plain bodies and even elements', async (t) => {
  const fresh = (en0, en1) => {
    const st = E.newState(E.PLAIN, 'fire', E.PLAIN, 'earth');
    st.en[0] = en0 || 0; st.en[1] = en1 || 0;
    return st;
  };
  const R = E.RULES;

  await t.test('WHEN both Strike THEN both take a strike', () => {
    const st = E.step(fresh(), STRIKE, STRIKE, mid);
    assert.strictEqual(st.hp[0], 20 - R.strike);
    assert.strictEqual(st.hp[1], 20 - R.strike);
  });
  await t.test('WHEN Strike meets Guard THEN the strike is blocked and the striker takes a counter', () => {
    const st = E.step(fresh(), STRIKE, GUARD, mid);
    assert.strictEqual(st.hp[1], 20);
    assert.strictEqual(st.hp[0], 20 - R.counter);
    assert.deepStrictEqual(st.won, [0, 1]);
  });
  await t.test('WHEN Strike meets Charge THEN the strike lands for extra and the charge completes', () => {
    const st = E.step(fresh(), STRIKE, CHARGE, mid);
    assert.strictEqual(st.hp[1], 20 - R.strikeOnCharge);
    assert.strictEqual(st.hp[0], 20);
    assert.strictEqual(st.en[1], 1);
  });
  await t.test('WHEN both Guard THEN nothing happens', () => {
    const st = E.step(fresh(), GUARD, GUARD, mid);
    assert.deepStrictEqual(st.hp, [20, 20]);
  });
  await t.test('WHEN Guard meets Charge THEN the charger gains energy unopposed', () => {
    const st = E.step(fresh(), GUARD, CHARGE, mid);
    assert.deepStrictEqual(st.hp, [20, 20]);
    assert.strictEqual(st.en[1], 1);
    assert.deepStrictEqual(st.won, [0, 1]);
  });
  await t.test('WHEN both Charge THEN both gain energy, up to the cap', () => {
    const st = fresh(R.maxEnergy, 0);
    E.step(st, CHARGE, CHARGE, mid);
    assert.deepStrictEqual(st.en, [R.maxEnergy, 1]);
  });
  await t.test('WHEN Special meets Guard THEN the guard is broken at full damage', () => {
    const st = E.step(fresh(1, 0), SPECIAL, GUARD, mid);
    assert.strictEqual(st.hp[1], 20 - R.special);
    assert.strictEqual(st.hp[0], 20);
    assert.strictEqual(st.en[0], 0);
  });
  await t.test('WHEN Special meets Strike THEN the strike stops it and the energy is spent', () => {
    const st = E.step(fresh(1, 0), SPECIAL, STRIKE, mid);
    assert.strictEqual(st.hp[1], 20);
    assert.strictEqual(st.hp[0], 20 - R.strike);
    assert.strictEqual(st.en[0], 0);
    assert.deepStrictEqual(st.won, [0, 1]);
  });
  await t.test('WHEN Special meets Charge THEN the special lands', () => {
    const st = E.step(fresh(1, 0), SPECIAL, CHARGE, mid);
    assert.strictEqual(st.hp[1], 20 - R.special);
  });
  await t.test('WHEN both use a Special THEN both land', () => {
    const st = E.step(fresh(1, 1), SPECIAL, SPECIAL, mid);
    assert.strictEqual(st.hp[0], 20 - R.special);
    assert.strictEqual(st.hp[1], 20 - R.special);
  });
  await t.test('WHEN a Special is used without energy THEN it is refused', () => {
    assert.throws(() => E.step(fresh(), SPECIAL, GUARD, mid), /illegal/);
  });
});

test('GIVEN elements that are not even', async (t) => {
  await t.test('WHEN a Special lands THEN it does more to the element it beats and less to the one that beats it', () => {
    const strong = E.newState(E.PLAIN, 'water', E.PLAIN, 'fire'); strong.en[0] = 1;
    const weak = E.newState(E.PLAIN, 'fire', E.PLAIN, 'water'); weak.en[0] = 1;
    E.step(strong, SPECIAL, GUARD, mid);
    E.step(weak, SPECIAL, GUARD, mid);
    assert.strictEqual(strong.hp[1], 20 - E.RULES.special * E.RULES.strong);
    assert.strictEqual(weak.hp[1], 20 - E.RULES.special * E.RULES.weak);
  });
});

test('GIVEN a bout', async (t) => {
  const f = { body: E.PLAIN, element: 'fire' }, g = { body: E.PLAIN, element: 'earth' };

  await t.test('WHEN any two fighters meet THEN it ends within the turn limit', () => {
    for (let s = 0; s < 200; s++) {
      const st = E.runBout(f, g, s, E.BENCH.wildcard, E.BENCH.turtle);
      assert.ok(st.over && st.turn <= E.RULES.maxTurns);
    }
  });
  await t.test('WHEN it is run twice from one seed THEN the replay is identical', () => {
    const a = E.runBout(f, g, 99, E.BENCH.reader, E.BENCH.charger);
    const b = E.runBout(f, g, 99, E.BENCH.reader, E.BENCH.charger);
    assert.deepStrictEqual(a.log, b.log);
  });
  await t.test('WHEN luck is drawn THEN damage stays within the agreed band', () => {
    for (let s = 0; s < 200; s++) {
      const st = E.newState(E.PLAIN, 'fire', E.PLAIN, 'earth');
      E.step(st, STRIKE, CHARGE, E.rng(s));
      const d = 20 - st.hp[1];
      assert.ok(d >= E.RULES.strikeOnCharge * (1 - E.RULES.luck) - 1e-9);
      assert.ok(d <= E.RULES.strikeOnCharge * (1 + E.RULES.luck) + 1e-9);
    }
  });
});

test('GIVEN fighters that each use one tactic', async (t) => {
  const f = { body: E.PLAIN, element: 'fire' }, g = { body: E.PLAIN, element: 'earth' };
  const wins = (p0, p1) => {
    let w = 0;
    for (let s = 0; s < 100; s++) if (E.runBout(f, g, s, p0, p1).winner === 0) w += 1;
    return w;
  };
  await t.test('THEN they beat each other in a cycle, so no single tactic is best', () => {
    assert.ok(wins(always(GUARD), always(STRIKE)) > 90, 'Guard beats Strike');
    assert.ok(wins(chargeThenSpecial, always(GUARD)) > 90, 'Charge then Special beats Guard');
    assert.ok(wins(always(STRIKE), chargeThenSpecial) > 90, 'Strike beats Charge then Special');
  });
});

test('GIVEN a creature raised by sparring', async (t) => {
  const hot = raise('sp1', 'fire', 11, aggressive);
  const cool = raise('sp1', 'fire', 11, defensive);

  await t.test('THEN it is an adult with a card after the training budget', () => {
    assert.strictEqual(hot.record.length, E.DEFAULTS.budgetBouts);
    assert.ok(hot.adult && hot.card);
    for (const k of ['power', 'guard', 'cunning', 'nerve', 'pace']) {
      assert.ok(hot.card.stats[k] >= 0 && hot.card.stats[k] <= 100, k);
    }
  });
  await t.test('THEN an adult no longer learns', () => {
    assert.throws(() => E.sparBegin(hot, 'fire', 1), /adult/);
  });
  await t.test('WHEN the trainer was aggressive THEN it strikes more than one whose trainer was defensive', () => {
    const a = strikeShare(hot, 40), b = strikeShare(cool, 40);
    assert.ok(a > b + 0.15, 'strike share ' + a.toFixed(2) + ' vs ' + b.toFixed(2));
  });
  await t.test('WHEN the same egg is trained differently THEN the cards differ', () => {
    assert.notDeepStrictEqual(hot.card.stats, cool.card.stats);
  });
  await t.test('WHEN it is rebuilt from its record THEN the network and the card are identical', () => {
    const r = E.toRecord(hot);
    const again = E.rebuild(r.species, r.element, r.hatchSeed, JSON.parse(JSON.stringify(r.record)));
    assert.deepStrictEqual(E.netToJSON(again), E.netToJSON(hot));
    assert.deepStrictEqual(again.card, hot.card);
  });
  await t.test('WHEN its network is saved to JSON and loaded THEN nothing changes', () => {
    const j = E.netToJSON(hot);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(j)), j);
  });
  await t.test('WHEN the weigh-in is repeated THEN the card is the same', () => {
    assert.deepStrictEqual(E.weighIn(hot), hot.card);
  });
  await t.test('WHEN two adults battle twice from one seed THEN the battle is identical', () => {
    const a = E.battle(hot, cool, 5), b = E.battle(hot, cool, 5);
    assert.deepStrictEqual(a.log, b.log);
    assert.strictEqual(a.winner, b.winner);
  });
  await t.test('WHEN it has no energy THEN it never chooses a Special', () => {
    const st = E.newState(E.SPECIES.sp1, 'fire', E.PLAIN, 'earth');
    const r = E.rng(3);
    for (let i = 0; i < 500; i++) assert.notStrictEqual(E.chooseMove(hot, st, 0, r), SPECIAL);
  });
});
