'use strict';
/* Sparlings fighter simulation: the balance study for the real-time fighter.
 *
 *   node sim.js run --per 72 --shard 0/2 --out a.json   raise a population (styles x care x species) and measure each creature
 *                                                       (--drill no leaves out the drill bout in trainings two to six)
 *   node sim.js league a.json b.json --out league.json  league bouts, careful v careless, one-trick fighters
 *   node sim.js egg --groups 150 --out egg.json         same training on different eggs, same egg with different trainers
 *   node sim.js report a.json b.json league.json egg.json   judge against the thresholds (markdown)
 *
 * Any command takes --set to try numbers without touching the game page, for example
 *   --set R.kick.dmg=11,SPECIES.sp2.hp=92,DEFAULTS.leash=0.9
 *
 * The engine is loaded out of the game page, so this runs the code players get.
 * Thresholds: claude/creature/fighter-thresholds.md in the Noodle Games project (approved 12 Dec 2026).
 *
 * Threshold 3 compares each creature with a twin whose practice only copies its trainer (no breeding, no champion).
 *
 * Scripted trainers stand in for players. A trainer has a style (what it tries to do)
 * and a level of care (how late it sees things and how often it presses something at random).
 */
const fs = require('node:fs');

// Proposed changes to the engine's code (not just its numbers), tried with --patch name,name.
const PATCHES = {
  // The creature leans harder on its favourite action, so it is less of a ditherer.
  sharpen: [['out[k] = q * c.net.temper[k] + c.cfg.floor;', 'out[k] = q * q * c.net.temper[k] + c.cfg.floor;']]
};
function argv(name, dflt) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : dflt;
}
const PATCHED = require.main === module && argv('patch') ? String(argv('patch')).split(',') : (process.env.SPARLINGS_PATCH ? process.env.SPARLINGS_PATCH.split(',') : []);
const E = require('./engine-from-page.js').load([].concat(...PATCHED.map((n) => { if (!PATCHES[n]) throw new Error('unknown patch ' + n); return PATCHES[n]; })));
const { WAIT, IN, OUT, PUNCH, KICK, BLOCK, R } = E;
const NA = E.NA, NI = E.NI;

/* ---------- trying numbers ---------- */

// --names Ombly,Dorbel,Kivit,Lankit relabels sp1..sp4 (the page still carries working names).
function applyNames(spec) {
  if (spec) String(spec).split(',').forEach((n, i) => { const k = 'sp' + (i + 1); if (E.SPECIES[k]) E.SPECIES[k].name = n; });
  return Object.keys(E.SPECIES).map((k) => E.SPECIES[k].name);
}
function applySets(spec) {
  const done = [];
  if (!spec) return done;
  for (const part of String(spec).split(',')) {
    const [path, val] = part.split('=');
    const keys = path.trim().split('.');
    let o = E;
    for (let i = 0; i < keys.length - 1; i++) { o = o[keys[i]]; if (o == null) throw new Error('no such number: ' + path); }
    const k = keys[keys.length - 1];
    if (typeof o[k] !== 'number') throw new Error('no such number: ' + path);
    done.push({ path: path.trim(), from: o[k], to: Number(val) });
    o[k] = Number(val);
  }
  return done;
}

/* ---------- scripted trainers ---------- */

const attacking = (t) => (t.st === E.PUNCHING && t.k < R.punch.start + R.punch.active) || (t.st === E.KICKING && t.k < R.kick.start + R.kick.active);
const recovering = (t) => (t.st === E.PUNCHING || t.st === E.KICKING) && !attacking(t);
const reeling = (t) => t.st === E.HIT || t.st === E.BROKEN;
const guarding = (t) => (t.st === E.FREE && t.act === BLOCK) || t.st === E.BSTUN;

// Each style: (gap, me, them as seen, u in 0..1) -> action. The trainer plays a plain body.
const STYLES = {
  // Walks straight in and swings. No defence.
  rusher(gap, me, them, u) {
    const P = R.punch.range;
    if (gap > P) return IN;
    return u < 0.8 ? PUNCH : (u < 0.92 ? KICK : IN);
  },
  // Holds the distance where only a kick reaches.
  kicker(gap, me, them, u) {
    const P = R.punch.range, K = R.kick.range;
    if (gap > K) return u < 0.85 ? IN : WAIT;
    if (gap > P + 2) return u < 0.75 ? KICK : (u < 0.9 ? WAIT : OUT);
    return u < 0.7 ? OUT : PUNCH;
  },
  // Waits behind a block and hits back while the other fighter recovers.
  blocker(gap, me, them, u) {
    const P = R.punch.range, K = R.kick.range;
    if (recovering(them) || reeling(them)) return gap <= P ? PUNCH : (gap <= K ? KICK : IN);
    if (me.st === E.BSTUN) return gap <= P + 2 ? PUNCH : KICK; // it has just blocked: hit back at once
    if (me.guard < 30) return OUT;
    if (attacking(them)) return gap <= K + 4 ? BLOCK : WAIT;
    if (gap > K) return u < 0.5 ? IN : WAIT;
    if (gap <= P) return u < 0.3 ? PUNCH : BLOCK;
    return u < 0.7 ? BLOCK : (u < 0.85 ? IN : WAIT);
  },
  // Steps back out of an attack, then steps in to punish the miss.
  evader(gap, me, them, u) {
    const P = R.punch.range, K = R.kick.range;
    if (recovering(them) || reeling(them)) return gap <= P ? PUNCH : (gap <= K ? KICK : IN);
    if (attacking(them)) return gap <= K + 4 ? OUT : WAIT;
    if (gap > K + 5) return IN;
    if (gap > K) return u < 0.5 ? WAIT : (u < 0.8 ? IN : OUT);
    if (gap > P) return u < 0.35 ? KICK : (u < 0.7 ? OUT : WAIT);
    return u < 0.6 ? OUT : PUNCH;
  },
  // Gets in close and keeps hitting, block or no block, to break the guard.
  breaker(gap, me, them, u) {
    const P = R.punch.range, K = R.kick.range;
    if (them.st === E.BROKEN) return gap <= K ? KICK : IN;
    if (them.st === E.KICKING && attacking(them) && gap > P && gap <= K + 3) return BLOCK; // walks through a kick behind its guard
    if (guarding(them)) return gap <= P ? (u < 0.75 ? PUNCH : KICK) : (gap <= K ? (u < 0.5 ? KICK : IN) : IN);
    if (gap > P) return gap <= K && u < 0.25 ? KICK : IN;
    return u < 0.7 ? PUNCH : (u < 0.9 ? KICK : BLOCK);
  },
  // A bit of everything, sensibly.
  mixer(gap, me, them, u) {
    const P = R.punch.range, K = R.kick.range;
    if (recovering(them) || reeling(them)) return gap <= P ? PUNCH : (gap <= K ? KICK : IN);
    if (me.st === E.BSTUN) return u < 0.7 ? (gap <= P + 2 ? PUNCH : KICK) : BLOCK;
    if (attacking(them) && gap <= K + 2) return u < 0.5 ? BLOCK : (u < 0.8 ? OUT : PUNCH);
    if (guarding(them) && gap <= K) return u < 0.5 ? KICK : (u < 0.8 ? WAIT : OUT);
    if (gap > K) return u < 0.75 ? IN : WAIT;
    if (gap > P) return u < 0.35 ? KICK : (u < 0.7 ? IN : (u < 0.85 ? OUT : BLOCK));
    return u < 0.5 ? PUNCH : (u < 0.65 ? KICK : (u < 0.85 ? BLOCK : OUT));
  }
};
const STYLE_NAMES = Object.keys(STYLES);

// react: ticks before it sees what the other fighter does (20 ticks a second). slip: share of presses that are random.
const CARE = {
  careful: { react: 4, slip: 0.04, beat: 3 },
  average: { react: 6, slip: 0.15, beat: 3 },
  careless: { react: 9, slip: 0.33, beat: 4 }
};
const CARE_NAMES = Object.keys(CARE);
const SPECIES_NAMES = Object.keys(E.SPECIES);

// A trainer plays fighter 0 (the left), as the player does. Call it once every tick.
// (side 1 is for the simulation's own checks of what the rules reward.)
function makeTrainer(style, care, seed, side) {
  const cfg = CARE[care], fn = STYLES[style], rand = E.rng(seed >>> 0), buf = [], s = side || 0;
  let held = WAIT;
  return function (w) {
    const o = w.f[1 - s];
    buf.push({ x: o.x, st: o.st, k: o.k, act: o.act, guard: o.guard, hp: o.hp });
    if (buf.length > cfg.react + 1) buf.shift();
    if (w.t % cfg.beat === 0) {
      const them = buf[0], me = w.f[s], u = rand(), v = rand(), r = rand();
      let gap = s === 0 ? them.x - me.x : me.x - them.x;
      if (gap < R.minGap) gap = R.minGap;
      held = v < cfg.slip ? Math.floor(r * NA) : fn(gap, me, them, u);
    }
    return held;
  };
}

/* ---------- raising a creature ---------- */

// Practice with the breeding switched off: no changed copies, and last training's champion never carries over.
const COPY_ONLY = { sigma: 0, evoGens: 1, champLike: 2 };


function nextRival(c) {
  const m = E.measure(c, 40);
  for (let k = 0; k < E.LADDER_NAMES.length; k++) if (m.per[k] * 2 <= m.perN[k]) return E.LADDER_NAMES[k];
  return E.LADDER_NAMES[E.LADDER_NAMES.length - 1];
}
// o = { species, element, seed (the egg), tseed (the trainer's hand), style, care, cfg, bouts, drill, track }
function raise(o) {
  const c = E.hatch(o.species, o.element, o.seed, o.cfg), bouts = o.bouts || 2, info = { hist: [], trainerWins: 0, teachBouts: 0 };
  while (!c.adult) {
    for (let b = 0; b < bouts; b++) {
      // from the second training the last bout is a drill: the trainer fights the first ladder rival the creature has not beaten
      const rival = o.drill && c.round > 0 && b === bouts - 1 ? nextRival(c) : null;
      const s = E.teachBegin(c, o.element, E.mix(o.tseed, c.round * 10 + b), rival || undefined);
      const tr = makeTrainer(o.style, o.care, E.mix(o.tseed, 500 + c.round * 10 + b));
      while (!s.w.over) E.teachTick(s, tr(s.w));
      E.teachCommit(s);
      info.teachBouts += 1;
      if (s.w.winner === 0) info.trainerWins += 1;
    }
    E.practise(c);
    if (o.track) { const m = E.measure(c, 80); info.hist.push([m.wins, m.like]); }
  }
  c.info = info;
  return c;
}

/* ---------- how it fights: a fingerprint ---------- */

// Fixed situations taken from bouts between the ladder's scripted fighters.
let PROBES = null, NPROBE = 48;
function probes() {
  if (PROBES) return PROBES;
  const xs = new Float64Array(NPROBE * NI), names = E.LADDER_NAMES, plain = { body: E.PLAIN, element: 'fire' };
  let n = 0, b = 0;
  while (n < NPROBE) {
    const w = E.newWorld(plain, plain), rand = E.rng(E.mix(0xF16, b));
    const p0 = E.LADDER[names[b % 4]](), p1 = E.LADDER[names[(b >> 2) % 4]]();
    while (!w.over && n < NPROBE) {
      E.step(w, p0(w, 0, rand), p1(w, 1, rand), rand);
      if (w.t % 41 === 17) { E.featuresInto(w, w.t % 2, xs, n * NI); n += 1; }
    }
    b += 1;
  }
  PROBES = xs;
  return xs;
}
function fingerprint(c) {
  const xs = probes(), out = new Array(NPROBE * NA), p = new Float64Array(NA);
  for (let i = 0; i < NPROBE; i++) {
    E.chancesAt(c, xs, i * NI, p);
    for (let k = 0; k < NA; k++) out[i * NA + k] = Math.round(p[k] * 1000) / 1000;
  }
  return out;
}

const HOLD_SALT = 0xB0B0; // ladder bouts that practice never saw
function heldOut(c, bouts) { const r = E.ladder(c, bouts, HOLD_SALT); return 100 * r.wins / r.n; }

/* ---------- saving creatures between commands ---------- */

function pack(c) {
  const n = c.net;
  return { w1: Array.from(n.w1), b1: Array.from(n.b1), w2: Array.from(n.w2), b2: Array.from(n.b2), temper: Array.from(n.temper) };
}
function unpack(rec) {
  const c = E.hatch(rec.species, rec.element, rec.seed);
  E.netFromJSON(c, rec.net);
  c.adult = true;
  return c;
}

/* ---------- command line ---------- */

const arg = argv;
function files() {
  return process.argv.slice(3).filter((f, i, a) => !f.startsWith('--') && !(i > 0 && a[i - 1].startsWith('--')));
}

function cmdRun() {
  const per = Number(arg('per', 4)), bouts = Number(arg('bouts', 2)), hold = Number(arg('hold', 200)), drill = arg('drill', 'yes') !== 'no';
  const [shard, shards] = String(arg('shard', '0/1')).split('/').map(Number);
  const sets = applySets(arg('set')), names = applyNames(arg('names')), out = arg('out', 'run.json'), list = [], t0 = Date.now();
  let id = 0;
  for (const style of STYLE_NAMES) for (const care of CARE_NAMES) for (const species of SPECIES_NAMES) for (let i = 0; i < per; i++, id++) {
    if (id % shards !== shard) continue;
    const o = { species, element: E.ELEMENTS[id % 4], seed: E.mix(0xE66, id), tseed: E.mix(0x7EA, id), style, care, bouts, drill };
    const c = raise(Object.assign({ track: true }, o));
    const twin = raise(Object.assign({ cfg: COPY_ONLY }, o)); // the same upbringing, but practice only copies the trainer
    list.push({ id, species, element: o.element, seed: o.seed, style, care, card: c.card, like: Math.round(1000 * E.likeness(c)) / 10,
      hist: c.info.hist, trainerWins: c.info.trainerWins / c.info.teachBouts, examples: c.nEx,
      acts: E.measure(c, 80).acts, hold: heldOut(c, hold), holdCopy: heldOut(twin, hold), likeCopy: Math.round(1000 * E.likeness(twin)) / 10,
      fp: fingerprint(c), net: pack(c) });
    if (list.length % 50 === 0) process.stderr.write(`shard ${shard}: ${list.length} raised, ${Math.round((Date.now() - t0) / 1000)}s\n`);
  }
  fs.writeFileSync(out, JSON.stringify({ kind: 'run', sets, patches: PATCHED, names, per, bouts, drill, hold, creatures: list }));
  process.stderr.write(`shard ${shard}: wrote ${list.length} creatures to ${out} in ${Math.round((Date.now() - t0) / 1000)}s\n`);
}

// One-trick fighters for threshold 5. Like a creature, they choose every few ticks and hold the choice.
const beat = (fn) => () => { let held = WAIT; return (w) => { if (w.t % R.decide === 0) held = fn(w.f[1].x - w.f[0].x); return held; }; };
const TRICKS = {
  'only punches': beat((g) => (g > R.punch.range ? IN : PUNCH)),
  'only kicks': beat((g) => (g > R.kick.range ? IN : KICK)),
  'only blocks': beat(() => BLOCK),
  'only backs away': beat(() => OUT)
};

// A battle between two adults that also counts the punches and kicks that land.
function fight(a, b, seed, tally) {
  const w = E.newWorld(E.fighterOf(a), E.fighterOf(b)), rand = E.rng(E.mix(seed >>> 0, 3)), pa = E.policyOf(a), pb = E.policyOf(b);
  while (!w.over) {
    E.step(w, pa(w, 0, rand), pb(w, 1, rand), rand);
    for (const e of w.ev) tally[e.t === 'hit' ? (e.kick ? 1 : 0) : 2] += 1;
  }
  return w;
}

function cmdLeague() {
  const sets = applySets(arg('set')), per = Number(arg('per', 20)), out = arg('out', 'league.json');
  const recs = [].concat(...files().map((f) => JSON.parse(fs.readFileSync(f, 'utf8')).creatures));
  const cs = recs.map(unpack), n = cs.length, rand = E.rng(0x1EA6);
  const L = { kind: 'league', sets, n, bouts: 0, ko: 0, draws: 0, ticks: 0, left: 0, hist: new Array(11).fill(0),
    landed: [0, 0, 0], by: { style: {}, care: {}, species: {}, element: {} }, vs: {}, spVs: {}, pts: new Array(n).fill(0), played: new Array(n).fill(0) };
  const add = (o, k, pts) => { const e = o[k] || (o[k] = [0, 0]); e[0] += pts; e[1] += 1; };
  for (let i = 0; i < n; i++) for (let b = 0; b < per; b++) {
    let j = Math.floor(rand() * (n - 1)); if (j >= i) j += 1;
    const l = b % 2 ? j : i, r = b % 2 ? i : j, w = fight(cs[l], cs[r], E.mix(0xBA77, L.bouts), L.landed);
    const pl = w.winner === 0 ? 1 : (w.winner === -1 ? 0.5 : 0);
    L.bouts += 1; L.ticks += w.t; L.left += pl; L.hist[Math.min(10, Math.floor(10 * w.t / R.ticks))] += 1;
    if (w.ko) L.ko += 1; if (w.winner === -1) L.draws += 1;
    for (const [me, them, pts] of [[l, r, pl], [r, l, 1 - pl]]) {
      const a = recs[me], o = recs[them];
      add(L.by.style, a.style, pts); add(L.by.care, a.care, pts); add(L.by.species, a.species, pts); add(L.by.element, a.element, pts);
      add(L.vs, a.style + '>' + o.style, pts); add(L.spVs, a.species + '>' + o.species, pts);
      L.pts[me] += pts; L.played[me] += 1;
    }
  }
  // Threshold 2: careful against careless, same style and species.
  L.care = {};
  const duels = Number(arg('duels', 700));
  for (const style of STYLE_NAMES) {
    const res = { careless: [0, 0], average: [0, 0] };
    for (const other of ['careless', 'average']) for (let d = 0; d < duels; d++) {
      const sp = SPECIES_NAMES[d % SPECIES_NAMES.length];
      const A = recs.map((r, i) => i).filter((i) => recs[i].style === style && recs[i].species === sp && recs[i].care === 'careful');
      const B = recs.map((r, i) => i).filter((i) => recs[i].style === style && recs[i].species === sp && recs[i].care === other);
      if (!A.length || !B.length) continue;
      const a = A[Math.floor(rand() * A.length)], b = B[Math.floor(rand() * B.length)];
      for (let side = 0; side < 2; side++) {
        const w = side ? E.battle(cs[b], cs[a], E.mix(0xCA7E, d * 2 + side)) : E.battle(cs[a], cs[b], E.mix(0xCA7E, d * 2 + side));
        const mine = side ? 1 : 0;
        res[other][0] += w.winner === mine ? 1 : (w.winner === -1 ? 0.5 : 0); res[other][1] += 1;
      }
    }
    L.care[style] = res;
  }
  // Threshold 5: one-trick fighters against a sample of adults.
  L.tricks = {};
  const sample = Math.min(n, Number(arg('sample', 1500)));
  for (const name of Object.keys(TRICKS)) {
    let pts = 0, k = 0;
    for (let q = 0; q < sample; q++) {
      const i = Math.floor(rand() * n), c = cs[i], f = E.fighterOf(c), bot = { body: E.PLAIN, element: c.element };
      const w0 = E.runBout(bot, f, E.mix(0x7121, q), TRICKS[name](), E.policyOf(c));
      const w1 = E.runBout(f, bot, E.mix(0x7122, q), E.policyOf(c), TRICKS[name]());
      pts += (w0.winner === 0 ? 1 : (w0.winner === -1 ? 0.5 : 0)) + (w1.winner === 1 ? 1 : (w1.winner === -1 ? 0.5 : 0)); k += 2;
    }
    L.tricks[name] = [pts, k];
  }
  fs.writeFileSync(out, JSON.stringify(L));
  process.stderr.write(`league: ${L.bouts} bouts among ${n} creatures, wrote ${out}\n`);
}

function cmdEgg() {
  const sets = applySets(arg('set')), groups = Number(arg('groups', 40)), out = arg('out', 'egg.json'), bouts = Number(arg('bouts', 2));
  const [shard, shards] = String(arg('shard', '0/1')).split('/').map(Number);
  const KEYS = ['power', 'guard', 'cunning', 'nerve', 'pace'], res = { kind: 'egg', sets, groups: 0, egg: [0, 0, 0, 0, 0], trainer: [0, 0, 0, 0, 0], noise: [0, 0, 0, 0, 0], nE: 0, nT: 0, nN: 0 };
  const stats = (c) => KEYS.map((k) => c.card.stats[k]);
  const pairs = (list, into) => { let n = 0; for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) { for (let k = 0; k < 5; k++) into[k] += Math.abs(list[a][k] - list[b][k]); n += 1; } return n; };
  for (let g = 0; g < groups; g++) {
    if (g % shards !== shard) continue;
    const species = SPECIES_NAMES[g % 4], element = E.ELEMENTS[(g >> 2) % 4], style = STYLE_NAMES[g % 6], care = CARE_NAMES[(g >> 1) % 3];
    const tseed = E.mix(0x7EA2, g), egg0 = E.mix(0xE662, g * 10);
    // the same trainer and the same hand on four different eggs
    const same = [];
    for (let e = 0; e < 4; e++) same.push(raise({ species, element, seed: E.mix(0xE662, g * 10 + e), tseed, style, care, bouts, drill: true }));
    res.nE += pairs(same.map(stats), res.egg);
    // the same egg with three other trainers (other styles), beside the first one
    const diff = [stats(same[0])];
    for (let t = 1; t < 4; t++) diff.push(stats(raise({ species, element, seed: egg0, tseed: E.mix(tseed, t), style: STYLE_NAMES[(g + t * 2 - 1) % 6], care, bouts, drill: true })));
    res.nT += pairs(diff, res.trainer);
    // how much a card would move if the weigh-in were run again on other bouts
    const c = same[0], r = E.ladder(c, 80, 0xA11), b = E.ladder(c, 40, 0xA12, { startHp: [1, 0.6] });
    const pct = (x) => Math.round(100 * (x < 0 ? 0 : (x > 1 ? 1 : x)));
    const again = [pct(r.dealt / r.n), pct(1 - r.taken / r.n), pct(r.hits ? r.counters / r.hits : 0), pct(b.wins / b.n), pct(r.wins ? 1.4 * r.pace / r.wins : 0)];
    for (let k = 0; k < 5; k++) res.noise[k] += Math.abs(again[k] - stats(c)[k]);
    res.nN += 1; res.groups += 1;
    if (res.groups % 10 === 0) process.stderr.write(`egg ${shard}: ${res.groups} groups\n`);
  }
  fs.writeFileSync(out, JSON.stringify(res));
}

/* ---------- the report ---------- */

function quantile(sorted, q) {
  const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}
const pc = (x, d) => (100 * x).toFixed(d == null ? 1 : d) + '%';
const rate = (e) => e[0] / e[1];

// Nearest average fingerprint, learned on one half of the creatures and tested on the other.
function matchStyles(recs) {
  const D = recs[0].fp.length, result = { right: 0, n: 0, byCare: {}, byStyle: {} };
  for (let fold = 0; fold < 2; fold++) {
    const cen = {}, cnt = {};
    recs.forEach((r, i) => {
      if (i % 2 === fold) return;
      const c = cen[r.style] || (cen[r.style] = new Float64Array(D));
      for (let d = 0; d < D; d++) c[d] += r.fp[d];
      cnt[r.style] = (cnt[r.style] || 0) + 1;
    });
    recs.forEach((r, i) => {
      if (i % 2 !== fold) return;
      let best = null, bd = Infinity;
      for (const s of Object.keys(cen)) {
        let dist = 0;
        for (let d = 0; d < D; d++) { const x = r.fp[d] - cen[s][d] / cnt[s]; dist += x * x; }
        if (dist < bd) { bd = dist; best = s; }
      }
      const ok = best === r.style ? 1 : 0;
      result.right += ok; result.n += 1;
      const a = result.byCare[r.care] || (result.byCare[r.care] = [0, 0]); a[0] += ok; a[1] += 1;
      const b = result.byStyle[r.style] || (result.byStyle[r.style] = [0, 0]); b[0] += ok; b[1] += 1;
    });
  }
  return result;
}

function cmdReport() {
  const data = files().map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  const recs = [].concat(...data.filter((d) => d.kind === 'run').map((d) => d.creatures)).sort((a, b) => a.id - b.id);
  applyNames((data.find((d) => d.names) || {}).names);
  const L = data.find((d) => d.kind === 'league');
  const eggs = data.filter((d) => d.kind === 'egg');
  const KEYS = ['power', 'guard', 'cunning', 'nerve', 'pace'], out = [], rows = [];
  const say = (s) => out.push(s);
  const verdict = (n, name, result, pass) => rows.push(`| ${n} | ${name} | ${result} | ${pass == null ? 'Not run' : (pass ? 'Pass' : 'Fail')} |`);
  const sets = ((data[0].sets || []).map((s) => `${s.path} ${s.from} to ${s.to}`).concat((data[0].patches || []).map((p) => 'code change "' + p + '"'))).join('; ') || 'none (the game page as it stands)';
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const by = (key, f) => { const m = {}; for (const r of recs) (m[r[key]] || (m[r[key]] = [])).push(f(r)); return m; };

  // 1
  const m1 = matchStyles(recs);
  verdict(1, 'At least 8 in 10 creatures can be matched to their trainer\'s style', `${pc(m1.right / m1.n)} (${CARE_NAMES.map((c) => c + ' ' + pc(rate(m1.byCare[c]), 0)).join(', ')}; chance is 16.7%)`, m1.right / m1.n >= 0.8);
  // 2
  let t2 = null;
  if (L) {
    const tot = [0, 0]; for (const s of STYLE_NAMES) { tot[0] += L.care[s].careless[0]; tot[1] += L.care[s].careless[1]; }
    t2 = rate(tot);
    verdict(2, 'A carefully raised creature beats a carelessly raised one of the same style in at least 65% of bouts', `${pc(t2)} (${STYLE_NAMES.map((s) => s + ' ' + pc(rate(L.care[s].careless), 0)).join(', ')})`, t2 >= 0.65);
  } else verdict(2, 'Careful beats careless at least 65%', '', null);
  // 3
  const lift = recs.map((r) => r.hold - r.holdCopy), up = lift.filter((x) => x > 0).length / lift.length;
  verdict(3, 'Practice beyond copying lifts ladder wins by at least 10 points, at least 3 in 4 creatures improve, and 1 still holds', `${mean(lift).toFixed(1)} points on average (copying only ${mean(recs.map((r) => r.holdCopy)).toFixed(1)}%, full practice ${mean(recs.map((r) => r.hold)).toFixed(1)}%); ${pc(up)} improve`, mean(lift) >= 10 && up >= 0.75 && m1.right / m1.n >= 0.8);
  // 4
  if (L) {
    const wr = STYLE_NAMES.map((s) => [s, rate(L.by.style[s])]).sort((a, b) => b[1] - a[1]);
    const noLoss = STYLE_NAMES.filter((s) => !STYLE_NAMES.some((o) => o !== s && rate(L.vs[s + '>' + o]) < 0.5));
    verdict(4, 'No style wins more than 60%, and every style loses to at least one other', wr.map((x) => x[0] + ' ' + pc(x[1])).join(', ') + (noLoss.length ? `. No losing match-up: ${noLoss.join(', ')}` : '. Every style has a losing match-up'), wr[0][1] <= 0.6 && !noLoss.length);
    const tr = Object.keys(L.tricks).map((k) => [k, rate(L.tricks[k])]);
    verdict(5, 'A one-trick fighter wins under 35% against league adults', tr.map((x) => x[0] + ' ' + pc(x[1])).join(', '), tr.every((x) => x[1] < 0.35));
    const sp = SPECIES_NAMES.map((s) => [E.SPECIES[s].name, rate(L.by.species[s])]);
    verdict(6, 'Each species wins between 42% and 58%', sp.map((x) => x[0] + ' ' + pc(x[1])).join(', '), sp.every((x) => x[1] >= 0.42 && x[1] <= 0.58));
    const ko = L.ko / L.bouts, dr = L.draws / L.bouts, clock = L.ticks / L.bouts / R.ticks;
    verdict(7, 'At least half end in a knockout, under 1 in 20 are draws, the average bout uses 30% to 80% of the clock', `knockouts ${pc(ko)}, draws ${pc(dr)}, clock used ${pc(clock)}`, ko >= 0.5 && dr < 0.05 && clock >= 0.3 && clock <= 0.8);
  } else for (const n of [4, 5, 6, 7]) verdict(n, '(needs the league)', '', null);
  // 8
  const spread = KEYS.map((k) => { const v = recs.map((r) => r.card.stats[k]).sort((a, b) => a - b); return [k, quantile(v, 0.1), quantile(v, 0.9), quantile(v, 0.75)]; });
  const allTop = recs.filter((r) => spread.every((s) => r.card.stats[s[0]] >= s[3])).length / recs.length;
  verdict(8, 'The middle 80% span at least 20 points on each stat, and under 2 in 100 are top-quarter on all five', spread.map((s) => `${s[0]} ${Math.round(s[1])}-${Math.round(s[2])} (${Math.round(s[2] - s[1])})`).join(', ') + `; top quarter on all five ${pc(allTop, 2)}`, spread.every((s) => s[2] - s[1] >= 20) && allTop < 0.02);
  // 9
  if (eggs.length) {
    const sum = (key, nk) => KEYS.map((k, i) => eggs.reduce((s, e) => s + e[key][i], 0) / eggs.reduce((s, e) => s + e[nk], 0));
    const eg = sum('egg', 'nE'), tr = sum('trainer', 'nT'), no = sum('noise', 'nN'), ratio = mean(eg) / mean(tr);
    verdict(9, 'Different eggs move each stat by at least 5 points, and by less than half what a different trainer does', `egg ${KEYS.map((k, i) => k + ' ' + eg[i].toFixed(1)).join(', ')}; trainer ${KEYS.map((k, i) => k + ' ' + tr[i].toFixed(1)).join(', ')}; average ${mean(eg).toFixed(1)} against ${mean(tr).toFixed(1)} (ratio ${ratio.toFixed(2)}); re-weighing alone moves a stat ${mean(no).toFixed(1)}`, eg.every((x) => x >= 5) && ratio < 0.5);
  } else verdict(9, '(needs the egg study)', '', null);

  say(`# Sparlings fighter: simulation numbers\n`);
  say(`${recs.length} creatures${L ? `, ${L.bouts} league bouts` : ''}${eggs.length ? `, ${eggs.reduce((s, e) => s + e.groups, 0)} egg groups` : ''}. Numbers changed for this run: ${sets}.\n`);
  say(`**${rows.filter((r) => / Pass \|$/.test(r)).length} of ${rows.filter((r) => !/Not run/.test(r)).length} passed**\n`);
  say('| # | Threshold | Result | Verdict |\n|---|---|---|---|'); rows.forEach(say);

  say('\n## Detail\n');
  say('Matched to its trainer, by style: ' + STYLE_NAMES.map((s) => s + ' ' + pc(rate(m1.byStyle[s]), 0)).join(', ') + '.');
  const g = (key, f, names, d) => names.map((n) => n + ' ' + mean(by(key, f)[n] || [0]).toFixed(d == null ? 1 : d)).join(', ');
  say('\nLadder wins on bouts practice never saw, full practice (copying only), by style: ' + STYLE_NAMES.map((s) => `${s} ${mean(by('style', (r) => r.hold)[s]).toFixed(0)}% (${mean(by('style', (r) => r.holdCopy)[s]).toFixed(0)}%)`).join(', ') + '.');
  say('By care: ' + CARE_NAMES.map((s) => `${s} ${mean(by('care', (r) => r.hold)[s]).toFixed(0)}% (${mean(by('care', (r) => r.holdCopy)[s]).toFixed(0)}%)`).join(', ') + '.');
  say('\n"Fights like you", full practice (copying only): ' + CARE_NAMES.map((s) => `${s} ${mean(by('care', (r) => r.like)[s]).toFixed(0)}% (${mean(by('care', (r) => r.likeCopy)[s]).toFixed(0)}%)`).join(', ') + '.');
  say('The trainer won this share of its teaching bouts: ' + g('care', (r) => 100 * r.trainerWins, CARE_NAMES, 0) + ' (percent).');
  say('Decisions taught by adulthood: ' + g('style', (r) => r.examples, STYLE_NAMES, 0) + '.');
  const rounds = recs[0].hist.length, hw = [], fell = [0, 0];
  for (let i = 0; i < rounds; i++) hw.push(mean(recs.map((r) => r.hist[i][0])).toFixed(0));
  for (const r of recs) for (let i = 1; i < rounds; i++) { fell[1] += 1; if (r.hist[i][0] < r.hist[i - 1][0]) fell[0] += 1; }
  say(`\nLadder wins the player is shown, by round: ${hw.join(', ')}. The number falls from one round to the next ${pc(rate(fell), 0)} of the time.`);
  say('\nCard stats, average by species: ' + SPECIES_NAMES.map((s) => `${E.SPECIES[s].name} ${KEYS.map((k) => k[0].toUpperCase() + mean(by('species', (r) => r.card.stats[k])[s]).toFixed(0)).join(' ')}`).join('; ') + '.');
  if (L) {
    say('\nLeague win rate by care: ' + CARE_NAMES.map((c) => c + ' ' + pc(rate(L.by.care[c]))).join(', ') + '. Careful against average, same style: ' + STYLE_NAMES.map((s) => s + ' ' + pc(rate(L.care[s].average), 0)).join(', ') + '.');
    say('By element: ' + E.ELEMENTS.map((c) => c + ' ' + pc(rate(L.by.element[c]))).join(', ') + `. The fighter on the left wins ${pc(L.left / L.bouts)}.`);
    say('Bout length (tenths of the clock): ' + L.hist.map((x) => pc(x / L.bouts, 0)).join(' ') + '.');
    if (L.landed && recs[0].acts) {
      const kd = L.landed[1] * R.kick.dmg, pd = L.landed[0] * R.punch.dmg, edges = [0, 0.2, 0.4, 0.6, 0.8, 1.01], labels = ['under 20% kicks', '20-40%', '40-60%', '60-80%', 'over 80% kicks'];
      say(`\nKick against punch: in league bouts ${L.landed[1]} kicks and ${L.landed[0]} punches landed, so kicks did about ${pc(kd / (kd + pd), 0)} of the damage (${L.landed[2]} attacks were blocked). League win rate by how much of a creature's attacking is kicks: ` +
        labels.map((n, b) => { const g = recs.map((r, i) => [r.acts[4] / Math.max(1, r.acts[3] + r.acts[4]), L.pts[i] / L.played[i]]).filter((x) => x[0] >= edges[b] && x[0] < edges[b + 1]); return `${n} ${g.length ? pc(mean(g.map((x) => x[1]))) : '-'} (${g.length} creatures)`; }).join(', ') + '.');
    }
    say('\nStyle against style (row beats column):\n\n| | ' + STYLE_NAMES.join(' | ') + ' |\n|---|' + STYLE_NAMES.map(() => '---').join('|') + '|');
    for (const a of STYLE_NAMES) say(`| ${a} | ` + STYLE_NAMES.map((b) => (a === b ? '-' : pc(rate(L.vs[a + '>' + b]), 0))).join(' | ') + ' |');
    say('\nSpecies against species (row beats column):\n\n| | ' + SPECIES_NAMES.map((s) => E.SPECIES[s].name).join(' | ') + ' |\n|---|' + SPECIES_NAMES.map(() => '---').join('|') + '|');
    for (const a of SPECIES_NAMES) say(`| ${E.SPECIES[a].name} | ` + SPECIES_NAMES.map((b) => (a === b ? '-' : pc(rate(L.spVs[a + '>' + b]), 0))).join(' | ') + ' |');
  }
  console.log(out.join('\n'));
}

module.exports = { E, PATCHES, COPY_ONLY, STYLES, STYLE_NAMES, CARE, CARE_NAMES, TRICKS, makeTrainer, raise, fingerprint, heldOut, matchStyles, applySets, pack, unpack };

if (require.main === module) {
  const cmd = process.argv[2];
  if (cmd === 'run') cmdRun();
  else if (cmd === 'league') cmdLeague();
  else if (cmd === 'egg') cmdEgg();
  else if (cmd === 'report') cmdReport();
  else { console.error('usage: node sim.js run|league|egg|report (see the top of this file)'); process.exit(1); }
}
