'use strict';
// The same careful player, with the fight shown slower. Nothing in the engine changes: a slower clock only means the
// player's reaction (fixed in real seconds) covers fewer ticks. node fight-speed.js [bouts]
const E = require('./engine-from-page.js').load([]), R = E.R, N = +(process.argv[2] || 400);
const HUMAN = { good: { lag: 0.2, slip: 0.04, hold: 0.3 }, ok: { lag: 0.3, slip: 0.1, hold: 0.4 }, poor: { lag: 0.4, slip: 0.22, hold: 0.5 } };   // seconds; balance.js's 4/6/8 ticks and 6/8/10 ticks at full speed
function careful(h, speed, seed) {
  const tps = E.TPS * speed, lag = Math.max(1, Math.round(h.lag * tps)), holdT = Math.max(1, Math.round(h.hold * tps)), perTick = Math.min(1, 10 / tps);   // ten thumb decisions a real second
  const hist = [], r = E.rng(seed); let held = E.WAIT, slipLeft = 0, slipAct = E.WAIT, acc = 0;
  return function (w) {
    const t = w.f[1]; hist.push({ x: t.x, st: t.st, k: t.k, act: t.act, ext: t.ext || 0 });
    if (hist.length > lag + 1) hist.shift();
    if (slipLeft > 0) { slipLeft--; return held = slipAct; }
    acc += perTick; if (acc < 1) return held; acc -= 1;
    if (r() < h.slip / 4) { slipLeft = holdT; slipAct = [E.IN, E.OUT, E.PUNCH, E.KICK, E.BLOCK, E.WAIT][Math.floor(r() * 6)]; return held = slipAct; }
    const v = hist[0], gap = v.x - w.f[0].x, near = gap <= R.punch.range * 0.95, mid = gap <= R.kick.range * 0.95;
    if (v.st === E.KICKING || v.st === E.PUNCHING) {
      const m = v.st === E.KICKING ? R.kick : R.punch;
      if (v.k < m.start + m.active) return held = v.st === E.PUNCHING && near ? E.PUNCH : (gap <= m.range * 1.25 ? E.BLOCK : E.WAIT);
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
const PARTNERS = ['dummy', 'rusher', 'kicker', 'blocker', 'boxer'], rows = [];
for (const speed of [1, 0.8, 0.67, 0.5]) for (const sk of ['good', 'ok', 'poor']) {
  const row = { speed, sk, lagTicks: Math.max(1, Math.round(HUMAN[sk].lag * E.TPS * speed)) };
  for (const partner of PARTNERS) {
    let wins = 0, ticks = 0, kb = 0, kl = 0, pun = 0, opens = 0;
    for (let i = 0; i < N; i++) {
      const seed = E.mix(7000 + i, PARTNERS.indexOf(partner)), c = E.hatch('sp1', 'air', E.mix(i, 99), { rounds: 1e9 });
      const s = E.teachBegin(c, 'air', seed, partner), pol = careful(HUMAN[sk], speed, E.mix(seed, 5));
      while (!s.w.over) E.teachTick(s, pol(s.w));
      wins += s.w.winner === 0 ? 1 : (s.w.winner === -1 ? 0.5 : 0); ticks += s.w.t;
      kb += s.w.f[1].bk[1]; kl += s.w.f[1].ld[1]; pun += s.w.f[0].pun;
    }
    row[partner] = { win: Math.round(100 * wins / N), secs: +(ticks / N / (E.TPS * speed)).toFixed(1), kicksBlocked: kb + kl ? Math.round(100 * kb / (kb + kl)) : null, punish: +(pun / N).toFixed(1) };
  }
  rows.push(row);
}
console.log('speed  player lag | ' + PARTNERS.map(p => (p + '              ').slice(0, 22)).join(''));
for (const r of rows) console.log((r.speed + 'x    ').slice(0, 6), (r.sk + '    ').slice(0, 5), ('  ' + r.lagTicks).slice(-2), ' | ' + PARTNERS.map(p => { const o = r[p]; return ((o.win + '% ' + o.secs + 's kb' + o.kicksBlocked + ' pun' + o.punish) + '                    ').slice(0, 22); }).join(''));
