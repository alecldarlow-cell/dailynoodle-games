'use strict';
/* Sparlings simulation study (plan work package P2).
 *
 *   node sim.js run --per 10000 --shard 0/2 --out shard0.json   raise a population and measure it
 *   node sim.js egg --groups 600 --out egg.json                 same training, different eggs
 *   node sim.js report shard0.json shard1.json egg.json         merge and judge against the thresholds
 *
 * Scripted trainers stand in for players. Each has a style (how it picks moves
 * from what it can see) and a care level (how often it just taps at random).
 */
const fs = require('node:fs');
const E = require('./engine-from-page.js').load();
const { STRIKE, GUARD, CHARGE, SPECIAL } = E;

/* ---------- scripted trainers ---------- */

const STYLES = {
  attacker(st, side) {
    const e = st.en[side], ol = st.last[1 - side][0];
    if (ol === GUARD) return e >= 1 ? [2, 0, 0, 8] : [3, 0.5, 6, 0];
    return e >= 1 ? [5, 0.5, 0, 5] : [7, 1, 1, 0];
  },
  counter(st, side) {
    const e = st.en[side], ol = st.last[1 - side][0];
    if (ol === STRIKE) return [1, 7, 1, 1];
    if (ol === GUARD) return [1, 1, 6, e >= 1 ? 6 : 0];
    if (ol === CHARGE) return [6, 1, 1, 2];
    if (ol === SPECIAL) return [5, 2, 2, 1];
    return [2, 5, 2, 0];
  },
  charger(st, side) {
    const e = st.en[side], ol = st.last[1 - side][0];
    if (e < 1) return ol === STRIKE ? [1, 4, 4, 0] : [1.5, 1.5, 7, 0];
    return [0.5, 4, 0.5, 5]; // charged: guard against the strike that would stop it, or fire
  },
  reader(st, side) {
    const e = st.en[side], ol = st.last[1 - side][0];
    const w = [0.33, 0.33, 0.33, 0.33];
    let m = STRIKE;
    if (ol === STRIKE) m = GUARD;
    else if (ol === GUARD) m = e >= 1 ? SPECIAL : CHARGE;
    w[m] = 9;
    return w;
  },
  mixer() {
    return [3, 2.5, 2.5, 3];
  },
  baiter(st, side) { // expects the opponent to answer its last move, and plays what beats that answer
    const e = st.en[side], me = st.last[side][0];
    if (me === STRIKE) return e >= 1 ? [0.33, 0.33, 1, 9] : [0.33, 0.33, 9, 0];
    if (me === GUARD) return [9, 0.33, 0.33, 0.33];
    if (me === CHARGE || me === SPECIAL) return [0.33, 9, 0.33, 0.33];
    return [9, 0.33, 0.33, 0.33];
  },
  secondguesser(st, side) { // expects a baiter: answers what its opponent is about to do after its last move
    const e = st.en[side], ol = st.last[1 - side][0];
    if (ol === GUARD) return [0.33, 9, 0.33, 0.33];
    if (ol === CHARGE || ol === SPECIAL) return e >= 1 ? [0.33, 0.33, 1, 9] : [0.33, 0.33, 9, 0];
    return [9, 0.33, 0.33, 0.33];
  },
  tactician(st, side) {
    const o = 1 - side;
    const d = st.hp[side] / st.maxHp[side] - st.hp[o] / st.maxHp[o];
    const w = d > 0.15 ? [2, 5, 2, 2] : (d < -0.15 ? [5, 0.5, 2, 6] : [4, 2, 3, 3]);
    if (st.en[o] >= 1) w[0] += 3;
    return w;
  }
};
const STYLE_NAMES = Object.keys(STYLES);
const CARE = { careful: 0.08, careless: 0.5 };
const CARE_NAMES = Object.keys(CARE);

// The chance a trainer gives each move in a state.
function styleChances(style, eps, st, side, out) {
  const w = STYLES[style](st, side), ok = E.legal(st, side);
  let total = 0, nLegal = 0, k;
  for (k = 0; k < 4; k++) if (ok[k]) { total += w[k]; nLegal += 1; }
  for (k = 0; k < 4; k++) out[k] = ok[k] ? (1 - eps) * w[k] / total + eps / nLegal : 0;
  return out;
}

function makeTrainer(style, eps) {
  const p = new Float64Array(4);
  return function (st, side, rand) {
    styleChances(style, eps, st, side, p);
    const u = rand();
    let acc = 0, last = 0, k;
    for (k = 0; k < 4; k++) {
      if (p[k] <= 0) continue;
      last = k; acc += p[k];
      if (u < acc) return k;
    }
    return last;
  };
}

function raise(species, element, seed, style, care, cfg) {
  const c = E.hatch(species, element, seed, cfg);
  const trainer = makeTrainer(style, CARE[care]);
  let b = 0;
  while (!c.adult) {
    E.sparWith(c, E.ELEMENTS[b % 4], E.mix(seed, 50 + b), trainer);
    b += 1;
  }
  c.xs = null; c.ys = null; // the examples are no longer needed
  c.meta = { style, care };
  return c;
}

/* ---------- reference states (for telling whose creature it is) ---------- */

function cloneState(st) {
  return {
    body: st.body, el: st.el.slice(), maxHp: st.maxHp.slice(), hp: st.hp.slice(), en: st.en.slice(),
    last: [st.last[0].slice(), st.last[1].slice()], turn: st.turn, over: false
  };
}

function referenceStates(n) {
  const out = [], r = E.rng(777);
  let s = 0;
  while (out.length < n) {
    const a = E.BENCH[E.BENCH_NAMES[Math.floor(r() * 6)]], b = E.BENCH[E.BENCH_NAMES[Math.floor(r() * 6)]]; // the six unpatterned fighters
    const st = E.newState(E.PLAIN, E.ELEMENTS[Math.floor(r() * 4)], E.PLAIN, E.ELEMENTS[Math.floor(r() * 4)]);
    const rand = E.rng(E.mix(4242, s++));
    while (!st.over) {
      if (r() < 0.25 && out.length < n) out.push({ st: cloneState(st), side: r() < 0.5 ? 0 : 1 });
      E.step(st, a(st, 0, rand), b(st, 1, rand), rand);
    }
  }
  return out;
}

function buildReference(n) {
  const states = referenceStates(n);
  const dist = {}; // dist[style][i] = careful chances in state i
  for (const style of STYLE_NAMES) {
    dist[style] = states.map((s) => Array.from(styleChances(style, CARE.careful, s.st, s.side, new Float64Array(4))));
  }
  return { states, dist };
}

// The style whose moves this creature's chances sit closest to.
function nearestStyle(c, ref) {
  const p = new Float64Array(4);
  const total = {};
  for (const style of STYLE_NAMES) total[style] = 0;
  for (let i = 0; i < ref.states.length; i++) {
    E.moveChances(c, ref.states[i].st, ref.states[i].side, p);
    for (const style of STYLE_NAMES) {
      const q = ref.dist[style][i];
      let tv = 0;
      for (let k = 0; k < 4; k++) tv += Math.abs(p[k] - q[k]);
      total[style] += tv / 2;
    }
  }
  let best = null;
  for (const style of STYLE_NAMES) if (best === null || total[style] < total[best]) best = style;
  return { best, distance: total[c.meta.style] / ref.states.length };
}

/* ---------- run: raise a population and measure it ---------- */

function arg(name, dflt) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : dflt;
}

function cmdRun() {
  const per = Number(arg('per', 400));
  const [shard, shards] = arg('shard', '0/1').split('/').map(Number);
  const leagueBouts = Number(arg('league', 100000));
  const cfg = JSON.parse(arg('cfg', '{}'));
  const species = Object.keys(E.SPECIES);
  const ref = buildReference(300);
  const pop = [];
  const t0 = Date.now();
  for (let si = 0; si < species.length; si++) {
    for (let i = 0; i < per; i++) {
      if (i % shards !== shard) continue;
      const element = E.ELEMENTS[i % 4];
      const style = STYLE_NAMES[Math.floor(i / 4) % STYLE_NAMES.length];
      const care = CARE_NAMES[Math.floor(i / (4 * STYLE_NAMES.length)) % 2];
      const seed = E.mix(si * 1000003 + i, 20261212);
      pop.push(raise(species[si], element, seed, style, care, cfg));
    }
  }
  const raisedMs = Date.now() - t0;

  // 1. whose creature is it?
  const ident = {};
  for (const care of CARE_NAMES) ident[care] = { n: 0, hit: 0, distance: 0 };
  const confusion = {};
  for (const a of STYLE_NAMES) { confusion[a] = {}; for (const b of STYLE_NAMES) confusion[a][b] = 0; }
  for (const c of pop) {
    const r = nearestStyle(c, ref), g = ident[c.meta.care];
    g.n += 1; g.distance += r.distance;
    if (r.best === c.meta.style) g.hit += 1;
    if (c.meta.care === 'careful') confusion[c.meta.style][r.best] += 1;
  }

  // league: random pairs
  const tally = () => ({ n: 0, w: 0 });
  const by = { style: {}, element: {}, species: {}, care: {} };
  const h2h = {};
  for (const a of STYLE_NAMES) { h2h[a] = {}; for (const b of STYLE_NAMES) h2h[a][b] = tally(); }
  const add = (group, key, w) => { const g = group[key] || (group[key] = tally()); g.n += 1; g.w += w; };
  const r = E.rng(E.mix(99, shard));
  let ko = 0, turns = 0;
  for (let b = 0; b < leagueBouts; b++) {
    const a = pop[Math.floor(r() * pop.length)], c = pop[Math.floor(r() * pop.length)];
    if (a === c) continue;
    const st = E.battle(a, c, E.mix(b, 31337 + shard));
    const wa = st.winner === 0 ? 1 : (st.winner === -1 ? 0.5 : 0);
    if (st.ko) ko += 1;
    turns += st.turn;
    add(by.element, a.element, wa); add(by.element, c.element, 1 - wa);
    add(by.species, a.species, wa); add(by.species, c.species, 1 - wa);
    add(by.care, a.meta.care, wa); add(by.care, c.meta.care, 1 - wa);
    if (a.meta.care === 'careful' && c.meta.care === 'careful') {
      add(by.style, a.meta.style, wa); add(by.style, c.meta.style, 1 - wa);
      if (a.meta.style !== c.meta.style) {
        h2h[a.meta.style][c.meta.style].n += 1; h2h[a.meta.style][c.meta.style].w += wa;
        h2h[c.meta.style][a.meta.style].n += 1; h2h[c.meta.style][a.meta.style].w += 1 - wa;
      }
    }
  }

  // 2. careful against careless: same species, element and style
  const cells = {};
  for (const c of pop) {
    const key = c.species + '|' + c.element + '|' + c.meta.style;
    const cell = cells[key] || (cells[key] = { careful: [], careless: [] });
    cell[c.meta.care].push(c);
  }
  const skill = {};
  for (const style of STYLE_NAMES) skill[style] = tally();
  let sb = 0;
  for (const key of Object.keys(cells)) {
    const cell = cells[key], style = key.split('|')[2];
    const m = Math.min(cell.careful.length, cell.careless.length);
    for (let i = 0; i < m; i++) {
      for (let rep = 0; rep < 3; rep++) {
        const st = E.battle(cell.careful[i], cell.careless[(i + rep) % m], E.mix(sb++, 555 + shard));
        skill[style].n += 1;
        skill[style].w += st.winner === 0 ? 1 : (st.winner === -1 ? 0.5 : 0);
      }
    }
  }

  const out = {
    kind: 'run', per, shard, shards, n: pop.length, raisedMs, cfg,
    rules: E.RULES, speciesBodies: E.SPECIES, defaults: E.DEFAULTS,
    ident, confusion, by, h2h, skill,
    league: { bouts: leagueBouts, ko, turns },
    cards: pop.map((c) => [c.species, c.element, c.meta.style, c.meta.care,
      c.card.stats.power, c.card.stats.guard, c.card.stats.cunning, c.card.stats.nerve, c.card.stats.pace, c.card.rating])
  };
  fs.writeFileSync(arg('out', 'run.json'), JSON.stringify(out));
  console.log('shard', shard, 'creatures', pop.length, 'raised in', (raisedMs / 1000).toFixed(1) + 's');
}

/* ---------- egg: the same training on different eggs ---------- */

function cmdEgg() {
  const groups = Number(arg('groups', 600));
  const cfg = JSON.parse(arg('cfg', '{}'));
  const species = Object.keys(E.SPECIES);
  const STATS = ['power', 'guard', 'cunning', 'nerve', 'pace'];
  let sum = 0, n = 0, noise = 0, nn = 0;
  const perStat = STATS.map(() => 0);
  for (let g = 0; g < groups; g++) {
    const sp = species[g % species.length], element = E.ELEMENTS[Math.floor(g / 4) % 4];
    const style = STYLE_NAMES[Math.floor(g / 16) % STYLE_NAMES.length];
    const trainer = makeTrainer(style, CARE.careful);
    const sibs = [];
    for (let k = 0; k < 4; k++) {
      // same trainer, same partners and the same bout seeds; only the egg differs
      const c = E.hatch(sp, element, E.mix(g * 7 + k, 8088), cfg);
      let b = 0;
      while (!c.adult) { E.sparWith(c, E.ELEMENTS[b % 4], E.mix(g, 60 + b), trainer); b += 1; }
      sibs.push(c.card.stats);
      if (k === 0) { // the same creature weighed in again with other seeds: the measure's own noise
        const again = E.weighIn(c, 1).stats;
        STATS.forEach((s) => { noise += Math.abs(again[s] - c.card.stats[s]); });
        nn += 1;
      }
    }
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      STATS.forEach((s, i) => { const d = Math.abs(sibs[a][s] - sibs[b][s]); perStat[i] += d; sum += d; });
      n += 1;
    }
  }
  const out = { kind: 'egg', groups, pairs: n, meanDiff: sum / (n * STATS.length), perStat: perStat.map((x) => x / n), noise: noise / (nn * STATS.length) };
  fs.writeFileSync(arg('out', 'egg.json'), JSON.stringify(out));
  console.log('egg groups', groups, 'mean stat difference', out.meanDiff.toFixed(2), 'weigh-in noise', out.noise.toFixed(2));
}

/* ---------- report ---------- */

function quantile(sorted, q) {
  const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function cmdReport() {
  const files = process.argv.slice(3).filter((f, i, a) => !f.startsWith('--') && !(i > 0 && a[i - 1].startsWith('--')));
  const runs = [], eggs = [];
  for (const f of files) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    (j.kind === 'egg' ? eggs : runs).push(j);
  }
  const merge = (a, b) => { for (const k of Object.keys(b)) { if (!a[k]) a[k] = { n: 0, w: 0 }; a[k].n += b[k].n; a[k].w += b[k].w; } return a; };
  const by = { style: {}, element: {}, species: {}, care: {} }, skill = {}, h2h = {};
  const ident = { careful: { n: 0, hit: 0, distance: 0 }, careless: { n: 0, hit: 0, distance: 0 } };
  const confusion = {};
  let cards = [], ko = 0, turns = 0, bouts = 0;
  for (const r of runs) {
    for (const g of Object.keys(by)) merge(by[g], r.by[g]);
    merge(skill, r.skill);
    for (const a of Object.keys(r.h2h)) { h2h[a] = merge(h2h[a] || {}, r.h2h[a]); }
    for (const c of Object.keys(ident)) { ident[c].n += r.ident[c].n; ident[c].hit += r.ident[c].hit; ident[c].distance += r.ident[c].distance; }
    for (const a of Object.keys(r.confusion)) { confusion[a] = confusion[a] || {}; for (const b of Object.keys(r.confusion[a])) confusion[a][b] = (confusion[a][b] || 0) + r.confusion[a][b]; }
    cards = cards.concat(r.cards);
    ko += r.league.ko; turns += r.league.turns; bouts += r.league.bouts;
  }
  const pct = (g) => 100 * g.w / g.n;
  const res = { n: cards.length };
  const STATS = ['power', 'guard', 'cunning', 'nerve', 'pace'];

  // 1
  const allN = ident.careful.n + ident.careless.n, allHit = ident.careful.hit + ident.careless.hit;
  res.t1 = { all: 100 * allHit / allN, careful: 100 * ident.careful.hit / ident.careful.n, careless: 100 * ident.careless.hit / ident.careless.n };
  // 2
  const sk = Object.keys(skill).reduce((a, k) => ({ n: a.n + skill[k].n, w: a.w + skill[k].w }), { n: 0, w: 0 });
  res.t2 = { all: pct(sk), byStyle: Object.fromEntries(Object.keys(skill).map((k) => [k, pct(skill[k])])) };
  // 3
  res.t3 = {};
  STATS.forEach((s, i) => {
    const v = cards.map((c) => c[4 + i]).sort((a, b) => a - b);
    res.t3[s] = { p10: quantile(v, 0.1), p50: quantile(v, 0.5), p90: quantile(v, 0.9), span: quantile(v, 0.9) - quantile(v, 0.1) };
  });
  // 4
  const q75 = STATS.map((s, i) => quantile(cards.map((c) => c[4 + i]).sort((a, b) => a - b), 0.75));
  const top = cards.filter((c) => STATS.every((s, i) => c[4 + i] >= q75[i] && c[4 + i] > 0)).length;
  res.t4 = { share: 100 * top / cards.length, q75 };
  // correlations
  const corr = (i, j) => {
    const x = cards.map((c) => c[4 + i]), y = cards.map((c) => c[4 + j]);
    const mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length;
    let sxy = 0, sxx = 0, syy = 0;
    for (let k = 0; k < x.length; k++) { sxy += (x[k] - mx) * (y[k] - my); sxx += (x[k] - mx) ** 2; syy += (y[k] - my) ** 2; }
    return sxy / Math.sqrt(sxx * syy);
  };
  res.corr = {};
  for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) res.corr[STATS[i] + '~' + STATS[j]] = corr(i, j);
  // 5
  res.t5 = { byStyle: Object.fromEntries(Object.keys(by.style).map((k) => [k, pct(by.style[k])])), losesTo: {} };
  for (const a of Object.keys(h2h)) {
    let worst = null;
    for (const b of Object.keys(h2h[a])) if (h2h[a][b].n > 0 && (worst === null || pct(h2h[a][b]) < pct(h2h[a][worst]))) worst = b;
    res.t5.losesTo[a] = { style: worst, win: pct(h2h[a][worst]) };
  }
  res.h2h = Object.fromEntries(Object.keys(h2h).map((a) => [a, Object.fromEntries(Object.keys(h2h[a]).filter((b) => h2h[a][b].n > 0).map((b) => [b, Math.round(pct(h2h[a][b]))]))]));
  // 6, 7
  res.t6 = Object.fromEntries(Object.keys(by.element).map((k) => [k, pct(by.element[k])]));
  res.t7 = Object.fromEntries(Object.keys(by.species).map((k) => [k, pct(by.species[k])]));
  res.care = Object.fromEntries(Object.keys(by.care).map((k) => [k, pct(by.care[k])]));
  // 8: different trainers, same species and element, careful
  const groups = {};
  for (const c of cards) if (c[3] === 'careful') (groups[c[0] + '|' + c[1]] = groups[c[0] + '|' + c[1]] || []).push(c);
  const rr = E.rng(4321);
  let dsum = 0, dn = 0;
  for (const key of Object.keys(groups)) {
    const g = groups[key];
    for (let t = 0; t < 4000; t++) {
      const a = g[Math.floor(rr() * g.length)], b = g[Math.floor(rr() * g.length)];
      if (a[2] === b[2]) continue;
      for (let i = 0; i < 5; i++) dsum += Math.abs(a[4 + i] - b[4 + i]);
      dn += 1;
    }
  }
  const dTrainer = dsum / (dn * 5);
  const dEgg = eggs.length ? eggs.reduce((a, e) => a + e.meanDiff * e.pairs, 0) / eggs.reduce((a, e) => a + e.pairs, 0) : null;
  res.t8 = { egg: dEgg, trainer: dTrainer, ratio: dEgg === null ? null : dEgg / dTrainer, noise: eggs.length ? eggs[0].noise : null };
  res.league = { bouts, koShare: 100 * ko / bouts, avgTurns: turns / bouts };
  res.confusion = confusion;
  res.rating = (() => { const v = cards.map((c) => c[9]).sort((a, b) => a - b); return { p10: quantile(v, 0.1), p50: quantile(v, 0.5), p90: quantile(v, 0.9) }; })();

  const rng = (o) => [Math.min(...Object.values(o)), Math.max(...Object.values(o))];
  const pass = {
    t1: res.t1.all >= 80,
    t2: res.t2.all >= 60,
    t3: STATS.every((s) => res.t3[s].span >= 20),
    t4: res.t4.share < 2,
    t5: Math.max(...Object.values(res.t5.byStyle)) <= 60 && Object.values(res.t5.losesTo).every((x) => x.win < 50),
    t6: rng(res.t6)[0] >= 45 && rng(res.t6)[1] <= 55,
    t7: rng(res.t7)[0] >= 42 && rng(res.t7)[1] <= 58,
    t8: dEgg !== null && dEgg >= 5 && dEgg < 0.5 * dTrainer
  };
  res.pass = pass;
  if (arg('json', null)) fs.writeFileSync(arg('json'), JSON.stringify(res, null, 1));
  const f1 = (x) => (x === null ? 'n/a' : x.toFixed(1));
  console.log('creatures', res.n, '| league bouts', bouts, '| KO share', f1(res.league.koShare) + '%', '| avg turns', f1(res.league.avgTurns));
  console.log('1 picture of trainer  all', f1(res.t1.all) + '%', 'careful', f1(res.t1.careful) + '%', 'careless', f1(res.t1.careless) + '%', pass.t1 ? 'PASS' : 'FAIL');
  console.log('2 skill shows         ', f1(res.t2.all) + '%', JSON.stringify(Object.fromEntries(Object.entries(res.t2.byStyle).map(([k, v]) => [k, Math.round(v)]))), pass.t2 ? 'PASS' : 'FAIL');
  console.log('3 stat spans (p10-p90)', STATS.map((s) => s + ' ' + f1(res.t3[s].p10) + '-' + f1(res.t3[s].p90)).join(', '), pass.t3 ? 'PASS' : 'FAIL');
  console.log('4 top quarter on all 5', f1(res.t4.share) + '%', pass.t4 ? 'PASS' : 'FAIL');
  console.log('5 style win rates     ', JSON.stringify(Object.fromEntries(Object.entries(res.t5.byStyle).map(([k, v]) => [k, Math.round(v)]))), pass.t5 ? 'PASS' : 'FAIL');
  console.log('  worst match-up      ', JSON.stringify(Object.fromEntries(Object.entries(res.t5.losesTo).map(([k, v]) => [k, v.style + ' ' + Math.round(v.win)]))));
  console.log('6 elements            ', JSON.stringify(Object.fromEntries(Object.entries(res.t6).map(([k, v]) => [k, +v.toFixed(1)]))), pass.t6 ? 'PASS' : 'FAIL');
  console.log('7 species             ', JSON.stringify(Object.fromEntries(Object.entries(res.t7).map(([k, v]) => [k, +v.toFixed(1)]))), pass.t7 ? 'PASS' : 'FAIL');
  console.log('8 egg', f1(res.t8.egg), 'trainer', f1(res.t8.trainer), 'ratio', res.t8.ratio === null ? 'n/a' : res.t8.ratio.toFixed(2), 'noise', f1(res.t8.noise), pass.t8 ? 'PASS' : 'FAIL');
  console.log('  care league         ', JSON.stringify(Object.fromEntries(Object.entries(res.care).map(([k, v]) => [k, +v.toFixed(1)]))), '| rating p10/p50/p90', res.rating.p10, res.rating.p50, res.rating.p90);
  console.log('  stat correlations   ', JSON.stringify(Object.fromEntries(Object.entries(res.corr).map(([k, v]) => [k, +v.toFixed(2)]))));
  console.log('  head to head        ', JSON.stringify(res.h2h));
}

const cmd = process.argv[2];
if (cmd === 'run') cmdRun();
else if (cmd === 'egg') cmdEgg();
else if (cmd === 'report') cmdReport();
else if (require.main === module) console.log('usage: node sim.js run|egg|report');

module.exports = { STYLES, STYLE_NAMES, CARE, makeTrainer, styleChances, raise };
