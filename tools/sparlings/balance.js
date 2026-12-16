'use strict';
// The big balance run (13 Dec 2026, Alec: "I can't get my fox to beat the kicking or blocking bot more than 3/16 with loads of training").
// Raises creatures through the page's own training loop: a human-like teacher (it sees the screen a few tenths of a second late and
// sometimes slips), the partner the creature does worst against, practice, the "never lower the chance" check, one ranked bout a training,
// and coins buying brain units. Variants patch the loop so a proposed change can be measured before the page is edited.
// node balance.js <variant> <teacher skill: good|ok|poor> <creatures> <trainings> [shard shards]
const fs = require('fs');
const variant = process.argv[2] || 'live', skill = process.argv[3] || 'ok', N = +(process.argv[4] || 6), T = +(process.argv[5] || 16);
const shard = +(process.argv[6] || 0), shards = +(process.argv[7] || 1);
const VS = require('./balance-variants.js'), spm = /^(.+)_(sp[234])$/.exec(variant);
const V = VS[variant] || (spm && VS[spm[1]] ? Object.assign({}, VS[spm[1]], { sp: spm[2] }) : null);   // <variant>_sp2, _sp3, _sp4: the same settings in a Dorbel, Kivit or Lankit body
if (!V) throw new Error('unknown variant ' + variant);
const E = require(__dirname + '/engine-from-page.js').load(V.patches || []), R = E.R;
const page = fs.readFileSync(__dirname + '/../../reports/2026-12-12-strategy-sparlings.html', 'utf8');
const i0 = page.indexOf('CUPR=[') + 5; let d = 0, j = i0; for (; j < page.length; j++) { if (page[j] === '[') d++; else if (page[j] === ']') { d--; if (!d) break; } }
const CUPR = JSON.parse(page.slice(i0, j + 1));
const live = [], RIVAL_BODY = { sp3: { hp: 90, hit: 0.96 }, sp2: { hp: 125, reach: 0.92 }, sp4: { hp: 90 } }, RIVAL_HP = 1.1;   // as the page: league rivals keep the body their rung was measured with when a species is retuned
function rival(i) { if (!live[i]) { const o = CUPR[i], c = E.hatch(o.sp, o.el, o.seed); E.netFromJSON(c, o.net); c.adult = true; { c.body = Object.assign({}, E.SPECIES[o.sp], RIVAL_BODY[o.sp] || {}); if (o.hp) c.body.hp = Math.round(c.body.hp * o.hp); c.body.hp = Math.round(c.body.hp * (V.rivalHp == null ? RIVAL_HP : (typeof V.rivalHp === 'number' ? V.rivalHp : V.rivalHp[i]))); } live[i] = c; } return live[i]; }
// V.rivalHp: every league rival fights with that share of its health in place of the page's RIVAL_HP (1 = the league before 16 Dec 2026) (a number, or a list of twelve, one a rung): a proposed retune of the league
// V.tire: a rival that has just beaten this creature comes back a little worn (that share of its health for each loss on the rung, up to V.tireCap), so a weaker trainer needs more bouts, not better luck
const tiredCache = {};
function tired(i, losses) { const cut = V.tire ? Math.min(V.tireCap || 0.2, V.tire * losses) : 0; if (!cut) return rival(i); const k = i + ':' + cut.toFixed(3);
  if (!tiredCache[k]) { const b = rival(i), c = Object.create(b); c.body = Object.assign({}, E.fighterOf(b).body); c.body.hp = Math.round(c.body.hp * (1 - cut)); tiredCache[k] = c; } return tiredCache[k]; }
function odds(c, i, n, losses) { const r = tired(i, losses || 0); let w = 0; for (let k = 0; k < n; k++) { const b = E.battle(r, c, 90001 + k * 7919); w += b.winner === 1 ? 1 : (b.winner === -1 ? 0.5 : 0); } return Math.round(100 * w / n); }

// ---------- a human teacher ----------
// A person reacts in seconds, not ticks: good, average (ok) and sloppy (poor) see the screen 0.2, 0.3 and 0.4 s late, and a slip is a wrong press held 0.3 to 0.5 s.
// The page shows a bout the player fights at TEACH_SPD of full speed (0.67 from 19:36 on 13 Dec 2026; 20 ticks a second at full speed), so the same person is fewer ticks late.
// At full speed: lag 4, 6, 8 ticks. At two-thirds: 3, 4, 5. V.teachSpd overrides what the page says (1 = the game before that change).
const TEACH_SPD = V.teachSpd || +(/\bTEACH_SPD=([0-9.]+)/.exec(page) || [0, 1])[1];
const person = (late, slip, held) => ({ lag: Math.round(late * 20 * TEACH_SPD), slip, hold: Math.max(2, 2 * Math.round(held * 10 * TEACH_SPD)) });
const SKILLS = { good: person(0.2, 0.04, 0.3), ok: person(0.3, 0.1, 0.4), poor: person(0.4, 0.22, 0.5), bad: person(0.45, 0.6, 0.5) };
const SKILL0 = SKILLS[skill === 'erratic' ? 'ok' : skill];   // erratic: an average trainer who plays one bout in three badly (mashing, distracted)
function teacher(seed, partner) {
  const keep = V.keepOut && /rusher$/.test(partner || '');   // V.keepOut: against a Rusher the teacher plays its lesson (kick it as it walks in, step back when it is close), as a player who read the tip would
  const hist = [], r = E.rng(seed), SKILL = skill === 'erratic' && r() < 0.34 ? SKILLS.bad : SKILL0; let held = E.WAIT, slipLeft = 0, slipAct = E.WAIT;
  return function (w) {
    const t = w.f[1]; hist.push({ x: t.x, st: t.st, k: t.k, act: t.act, guard: t.guard, ext: t.ext || 0, mx: w.f[0].x });
    if (hist.length > SKILL.lag + 1) hist.shift();
    if (w.t % 2) return held;                       // a thumb changes its mind about ten times a second
    if (slipLeft > 0) { slipLeft -= 2; return held = slipAct; }
    if (r() < SKILL.slip / 4) { slipLeft = SKILL.hold; slipAct = [E.IN, E.OUT, E.PUNCH, E.KICK, E.BLOCK, E.WAIT][Math.floor(r() * 6)]; return held = slipAct; }
    const v = hist[0], gap = v.x - w.f[0].x, near = gap <= R.punch.range * 0.95, mid = gap <= R.kick.range * 0.95;
    if (keep) {
      if (v.st === E.PUNCHING && v.k < R.punch.start + R.punch.active && gap <= R.punch.range * 1.2) return held = E.BLOCK;
      if (v.st === E.HIT || v.st === E.BROKEN) return held = gap <= R.punch.range * 0.95 ? E.PUNCH : (mid ? E.KICK : E.WAIT);
      if (mid && gap > R.punch.range * 0.8) return held = E.KICK;
      if (gap <= R.punch.range * 0.8) return held = w.f[0].x > R.wall + 3 ? E.OUT : E.PUNCH;
      return held = E.WAIT;
    }
    if (v.st === E.KICKING || v.st === E.PUNCHING) {
      const m = v.st === E.KICKING ? R.kick : R.punch;
      if (v.k < m.start + m.active) return held = v.st === E.PUNCHING && near ? E.PUNCH : (gap <= m.range * 1.25 ? E.BLOCK : E.WAIT);   // a kick is slow enough to see and cover; a punch at close range is too quick, so punch with it
      return held = near ? E.PUNCH : (mid && (v.st === E.KICKING || v.ext) ? E.KICK : E.IN);      // it is stuck: hit back (a kick only into a long opening)
    }
    if (v.st === E.BROKEN) return held = near ? E.PUNCH : (mid ? E.KICK : E.IN);
    if (v.st === E.HIT) return held = near ? E.PUNCH : E.IN;
    if (v.act === E.BLOCK || v.st === E.BSTUN) return held = near ? E.PUNCH : E.IN;               // punch a guard, never kick it
    if (!mid) return held = E.IN;
    if (!near) return held = r() < 0.5 ? E.IN : E.BLOCK;
    return held = r() < 0.6 ? E.PUNCH : E.BLOCK;
  };
}

function blend(a, b, t) { const n = E.copyNet(b); for (const k of ['w1', 'b1', 'w2', 'b2']) for (let q = 0; q < n[k].length; q++) n[k][q] = a[k][q] + t * (b[k][q] - a[k][q]); return n; }
// ---------- the loop ----------
const RANK = process.env.RANK || 'every';
const PAY = { loss: 15, win: 50, first: 50, belt: 75, cup: [375, 750, 1500] }, BRAIN_COST = [150, 300, 500], CUP_TRIES = V.cupTries == null ? 2 : V.cupTries, ODDS_N = V.oddsN || 200;   // as the page measures it
const NAMES = E.LADDER_NAMES;
function raise(rep) {
  const sp = V.sp || 'sp1', el = ['fire', 'water', 'earth', 'air'][rep % 4];
  const c = E.hatch(sp, el, E.mix(rep, 4242), Object.assign({ rounds: 1e9, step: 0.3, leash: 0.97 }, V.cfg || {}));
  c.bu = V.startUnits || 1; c.grow = true;
  if (V.fo) c.fo = V.fo;   // Focus level (needs the focus patch): it leans harder on its favourite move
  let shopAt = 0, lost = 0, part = 0, rankN = 0, rankW = 0, rung = 0, coins = 0, belt = 0, cupN = 0, star = 0, m = E.measure(c, 80), teachWins = 0, teachN = 0;
  const rows = [], cups = [0, 0, 0];
  for (let t = 0; t < T; t++) {
    // partner: Alec's habit, the open dummy it does worst against (the All-rounder opens after training 3)
    const open = NAMES.filter(n => n !== 'boxer' || t >= 3);
    let partner = open[0]; for (const n of open) if (m.per[NAMES.indexOf(n)] < m.per[NAMES.indexOf(partner)]) partner = n;
    if (t === 0) partner = 'dummy';
    const bouts = V.bouts || 2;
    let fresh = 0; const snap = V.drop ? [c.nEx, c.exAt, c.xs.slice(), c.ys.slice()] : null;
    for (let b = 0; b < bouts; b++) {
      const seed = E.mix(rep * 1000 + t, b), s = E.teachBegin(c, el, seed, partner === 'rusher' && t >= 3 ? 'srusher' : partner), pol = teacher(E.mix(seed, 5), partner);
      while (!s.w.over) E.teachTick(s, pol(s.w));
      teachN++; if (s.w.winner === 0) teachWins++;
      fresh += s.taught; E.teachCommit(s);
    }
    const ri = Math.min(CUPR.length - 1, rung), o0 = odds(c, ri, ODDS_N, lost), w0 = m.wins;
    if (V.fresh) { c.fresh = Math.min(fresh, c.nEx); c.freshW = V.fresh; }   // the newest lesson is gone over V.fresh more times in each pass (needs the fresh patch)
    if (V.focus) c.focus = partner;                       // practice is judged twice more on the partner just fought (needs the focus patch)
    if (V.judge) c.judge = (cc, salt) => {                // practice is also judged on V.judge bouts against the next ranked rival (needs the judge patch)
      const r = rival(ri); let sc = 0;
      for (let k = 0; k < V.judge; k++) { const b = E.battle(r, cc, E.mix(salt, 500 + k)); sc += (b.winner === 1 ? 1 : (b.winner === -1 ? 0.5 : 0)) + 0.5 * (b.f[1].hp / b.f[1].maxHp - b.f[0].hp / b.f[0].maxHp); }
      return sc; };
    const st = E.practiceBegin(c);
    while (!E.practiceStep(c, st)) { /* slices */ }
    E.endRound(c);
    let a = E.measure(c, 80), o1 = odds(c, ri, ODDS_N, lost), held = false;
    const likeNew = a.like, tw0 = teachWins;   // how closely the practised brain matches everything it has been shown
    if (V.gate === 'rival' && o1 < o0 && V.search) {       // practice lowered the chance: try part of the way before giving up
      const full = c.net;
      for (const f of V.search) { c.net = blend(st.champ, full, f); const o = odds(c, ri, ODDS_N, lost); if (o >= o0) { o1 = o; a = E.measure(c, 80); part++; break; } c.net = full; }
    }
    if (V.gate === 'rival' && o1 < o0) held = true;
    if (V.gate === 'broad' && (o1 + a.wins) < (o0 + w0) - (V.gateSlack || 0)) held = true;
    if (held) { c.net = st.champ; a = m; o1 = o0; if (snap) { c.nEx = snap[0]; c.exAt = snap[1]; c.xs.set(snap[2]); c.ys.set(snap[3]); } }   // V.drop: a lesson that is held is let go, so it cannot drag on later practices
    m = a;
    // ranked bouts: one a training (RANK=every, the default), or only while the chance shown is over 50% (RANK=odds50, up to 4 a training)
    let lossPaid = false, fought = 0, won = 0;
    for (let k = 0; k < 4; k++) {
      const rj = Math.min(CUPR.length - 1, rung), oj = k === 0 ? o1 : odds(c, rj, ODDS_N, lost);
      if (RANK === 'every' ? k > 0 : oj <= 50) break;
      const b = E.battle(tired(rj, lost), c, E.mix(rep * 77 + t * 5 + k, 31)), win = b.winner === 1;
      fought++; if (win) won++;
      if (win) { coins += PAY.win; if (rung < CUPR.length) { coins += PAY.first; rung++; } lost = 0; } /* at the top of the league it fights the last rival again for the win money only, as the page */ else { if (b.winner === 0) lost++; if (!lossPaid) coins += PAY.loss; lossPaid = true; if (RANK !== 'every') break; }
    }
    rankN += fought; rankW += won;
    if (V.econ === 'bots') { const nb = m.beaten > belt ? m.beaten : belt; if (nb > belt) { coins += PAY.belt * (nb - belt); belt = nb; } }   // the coin model of the runs before 20:00 on 13 Dec 2026: a belt for each bot beaten, no cups
    else {
      // belts and cups as the page pays them: a belt (75) for the first ranked win, rung 6, rung 10 and each cup (leagueBelt, beltUp: one payment a result);
      // a cup opens once all four rivals of its tier are beaten, is free to enter, means beating the four in a row, and pays the first time (375, 750, 1,500).
      // V.cupTries: how many times a training the player enters an open cup (2 unless set).
      const beltUp = () => { const nb = (rung >= 1 ? 1 : 0) + cups[0] + (rung >= 6 ? 1 : 0) + cups[1] + (rung >= 10 ? 1 : 0); let up = nb > belt; if (up) belt = nb; if (cups[2] && !star) { star = 1; up = true; } if (up) coins += PAY.belt; };
      if (won) beltUp();
      for (let k = 0; k < 3; k++) { if (cups[k] || rung < 4 * (k + 1)) continue;
        for (let a = 0; a < CUP_TRIES && !cups[k]; a++) { cupN++; let ok = true;
          for (let i = 0; i < 4 && ok; i++) ok = E.battle(rival(k * 4 + i), c, E.mix(rep * 131 + t * 17 + k * 5 + a, 53 + i)).winner === 1;
          if (ok) { cups[k] = 1; coins += PAY.cup[k]; beltUp(); } } }
    }
    while (c.bu < 4 && coins >= BRAIN_COST[c.bu - 1]) { coins -= BRAIN_COST[c.bu - 1]; c.bu++; }
    // V.shop: permanent upgrades bought in order once the brain is full: ['gens', rounds of practice, price] or ['fo', Focus level, price]
    while (V.shop && c.bu >= 4 && shopAt < V.shop.length && coins >= V.shop[shopAt][2]) { const it = V.shop[shopAt++]; coins -= it[2]; if (it[0] === 'gens') c.cfg.evoGens = it[1]; else c.fo = it[1]; }
    rows.push({ t: t + 1, partner, per: m.per.slice(), wins: m.wins, sk: [m.skills.punch, m.skills.kick, m.skills.defence, m.skills.movement, m.skills.counters], o0, o1, held, rung, units: c.bu, coins, rankN, rankW, part, like: likeNew, shop: shopAt, cups: cups[0] + cups[1] + cups[2], cupN });
  }
  return { rep, rows, teach: teachWins / teachN };
}
const out = [];
for (let rep = shard; rep < N; rep += shards) out.push(raise(rep));
process.stdout.write(JSON.stringify(out));
