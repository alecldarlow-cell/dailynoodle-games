'use strict';
// Fight-depth study for Sparlings: human-like players against the five practice partners, on the live rules and on variants.
// node fight-study.js <variant> [bouts]   (variants in fight-variants.js; prints one JSON line: win %, seconds, share of the partner's attacks blocked)
const VARS = require('./fight-variants.js');
const vname = process.argv[2] || 'live', N = +(process.argv[3] || 300);
const V = VARS[vname]; if (!V) throw new Error('unknown variant ' + vname);
const E = require('./engine-from-page.js').load(V.patches || []), R = E.R;
const SPD = +(process.env.SPD || 1);   // SPD=0.67: the bout shown at two-thirds speed, as the game has since 13 Dec 2026 19:36, so the same person is fewer ticks late
const sk = (late, slip, held) => ({ lag: Math.round(late * 20 * SPD), slip, hold: Math.max(2, 2 * Math.round(held * 10 * SPD)) });
const SK = { good: sk(0.2, 0.04, 0.3), ok: sk(0.3, 0.1, 0.4), poor: sk(0.4, 0.22, 0.5) };

// The careful player: balance.js's teacher, unchanged (blocks what it sees coming, hits back when the rival is stuck, punches a guard).
function careful(skill, seed) {
  const SKILL = SK[skill], hist = [], r = E.rng(seed); let held = E.WAIT, slipLeft = 0, slipAct = E.WAIT;
  return function (w) {
    const t = w.f[1]; hist.push({ x: t.x, st: t.st, k: t.k, act: t.act, guard: t.guard, ext: t.ext || 0 });
    if (hist.length > SKILL.lag + 1) hist.shift();
    if (w.t % 2) return held;
    if (slipLeft > 0) { slipLeft -= 2; return held = slipAct; }
    if (r() < SKILL.slip / 4) { slipLeft = SKILL.hold; slipAct = [E.IN, E.OUT, E.PUNCH, E.KICK, E.BLOCK, E.WAIT][Math.floor(r() * 6)]; return held = slipAct; }
    const v = hist[0], gap = v.x - w.f[0].x, near = gap <= R.punch.range * 0.95, mid = gap <= R.kick.range * 0.95;
    if (v.st === E.KICKING || v.st === E.PUNCHING) {
      const m = v.st === E.KICKING ? R.kick : R.punch;
      if (v.k < m.start + m.active) return held = v.st === E.PUNCHING && near && !V.blockPunch ? E.PUNCH : (gap <= m.range * 1.25 ? E.BLOCK : E.WAIT);
      return held = near ? E.PUNCH : (mid && (v.st === E.KICKING || v.ext) ? E.KICK : E.IN);
    }
    if (v.st === E.BROKEN) return held = near ? E.PUNCH : (mid ? E.KICK : E.IN);
    if (v.st === E.HIT) return held = near ? E.PUNCH : E.IN;
    if (v.act === E.BLOCK || v.st === E.BSTUN) return held = near ? E.PUNCH : E.IN;
    if (!mid) return held = E.IN;
    if (!near) return held = r() < 0.5 ? E.IN : E.BLOCK;
    return held = r() < 0.6 ? E.PUNCH : E.BLOCK;
  };
}
// The masher: a new random button about three times a second, never looking at the rival.
function masher(seed) { const r = E.rng(seed); let held = E.WAIT, left = 0;
  return function () { if (left-- > 0) return held; left = 4 + Math.floor(r() * 5); return held = [E.IN, E.IN, E.PUNCH, E.PUNCH, E.KICK, E.BLOCK][Math.floor(r() * 6)]; }; }
// Punch spam: walk in, punch, never stop.
function puncher() { return function (w) { return (w.f[1].x - w.f[0].x) <= R.punch.range * 0.95 ? E.PUNCH : E.IN; }; }
// "Bashing block": holds Block most of the time, pokes now and then (what today's visitor did against the Kicker).
function turtle(seed) { const r = E.rng(seed); let held = E.BLOCK, left = 0;
  return function (w) { if (left-- > 0) return held; left = 6 + Math.floor(r() * 8); const near = (w.f[1].x - w.f[0].x) <= R.punch.range * 0.95; return held = r() < 0.75 ? E.BLOCK : (near ? E.PUNCH : E.IN); }; }

function tapper(seed) { const hist = []; const W = (R.pb && R.pb.win) || 8, REST = (R.pb && R.pb.rest) || 8;
  return function (w) { const t = w.f[1]; hist.push({ x: t.x, st: t.st, k: t.k, ext: t.ext || 0 }); if (hist.length > 7) hist.shift();
    const v = hist[0], gap = v.x - w.f[0].x, busy = v.st === E.KICKING || v.st === E.PUNCHING, m = v.st === E.KICKING ? R.kick : R.punch;
    if ((busy && v.k >= m.start + m.active && v.ext) || v.st === E.BROKEN) return gap <= R.punch.range * 0.95 ? E.PUNCH : (gap <= R.kick.range * 0.95 ? E.KICK : E.IN);
    return (w.t % (W + REST)) < W ? E.BLOCK : E.WAIT; }; }
// A person mashing Punch whenever the rival looks close, and walking in otherwise, with an average player's reaction (not the zero-lag punch spam above)
function lazyPunch(seed) { const lag = SK.ok.lag, hist = [];
  return function (w) { hist.push(w.f[1].x); if (hist.length > lag + 1) hist.shift(); return (hist[0] - w.f[0].x) <= R.punch.range * 1.1 ? E.PUNCH : E.IN; }; }
// The Rusher's lesson as a person would play it: kick when it walks into kicking range, step back if it gets close, block a punch seen coming
function keepOut(skill) { return function (seed) { const lag = SK[skill].lag, hist = [];
  return function (w) { const t = w.f[1]; hist.push({ x: t.x, st: t.st, k: t.k }); if (hist.length > lag + 1) hist.shift(); const v = hist[0], gap = v.x - w.f[0].x;
    if (v.st === E.PUNCHING && v.k < R.punch.start + R.punch.active && gap <= R.punch.range * 1.2) return E.BLOCK;
    if (gap <= R.kick.range * 0.95 && gap > R.punch.range * 0.8) return E.KICK;
    if (gap <= R.punch.range * 0.8) return w.f[0].x > R.wall + 3 ? E.OUT : E.PUNCH;
    return E.WAIT; }; }; }
const PLAYERS = { 'keep-out good': keepOut('good'), 'keep-out ok': keepOut('ok'), 'keep-out poor': keepOut('poor'), 'punch masher': lazyPunch, 'block tapper': tapper, 'careful good': s => careful('good', s), 'careful ok': s => careful('ok', s), 'careful poor': s => careful('poor', s), 'turtle': turtle, 'punch spam': puncher, 'masher': masher };
const PARTNERS = (process.env.PARTNERS || 'dummy,rusher,kicker,blocker,boxer').split(',');
const out = {};
for (const pn of Object.keys(PLAYERS)) {
  out[pn] = {};
  for (const partner of PARTNERS) {
    let wins = 0, secs = 0, blk = 0, got = 0, parry = 0, kBlk = 0, kGot = 0;
    for (let i = 0; i < N; i++) {
      const seed = E.mix(7000 + i, PARTNERS.indexOf(partner)), c = E.hatch('sp1', 'air', E.mix(i, 99), { rounds: 1e9 });
      const s = E.teachBegin(c, 'air', seed, partner), pol = PLAYERS[pn](E.mix(seed, 5));
      let kb0 = 0, kl0 = 0;
      while (!s.w.over) { E.teachTick(s, pol(s.w)); for (const e of s.w.ev) if (e.t === 'parry' && e.s === 0) parry++; }
      const me = s.w.f[0], them = s.w.f[1];
      wins += s.w.winner === 0 ? 1 : (s.w.winner === -1 ? 0.5 : 0); secs += s.w.t / E.TPS;
      blk += them.bk[0] + them.bk[1]; got += them.ld[0] + them.ld[1]; kBlk += them.bk[1]; kGot += them.ld[1];
    }
    out[pn][partner] = { win: Math.round(100 * wins / N), secs: +(secs / N).toFixed(1), blocked: blk + got ? Math.round(100 * blk / (blk + got)) : null, kicksBlocked: kBlk + kGot ? Math.round(100 * kBlk / (kBlk + kGot)) : null, parry: +(parry / N).toFixed(1) };
  }
}
process.stdout.write(JSON.stringify({ variant: vname, n: N, out }) + '\n');
