'use strict';
// Rule variants for fight-study.js (13 Dec 2026). patches are text swaps on the page's engine, as in balance-variants.js.
// What the study found: a longer kick wind-up (kick8 and up) lets walk-in-and-punch beat the Kicker every time; the perfect block
// (parry) is beaten by tapping Block in rhythm. Neither was shipped. See SITE.md, "Fight feel".
const PUNCH = "punch: { start: 3, active: 2, rec: 5, range: 17, dmg: 7, guard: 14, stun: 6, push: 3, bstun: 5, brec: 0 },";
const KICK = "kick: { start: 6, active: 2, rec: 9, range: 28, dmg: 12, guard: 26, stun: 9, push: 7, bstun: 5, brec: 11 },";
const TICKS = "ticks: 600,        // a bout is 30 seconds";
const kick = (start, dmg) => [KICK, `kick: { start: ${start}, active: 2, rec: 9, range: 28, dmg: ${dmg}, guard: 26, stun: 9, push: 7, bstun: 5, brec: 11 },`];
const punch = (start, dmg) => [PUNCH, `punch: { start: ${start}, active: 2, rec: 5, range: 17, dmg: ${dmg}, guard: 14, stun: 6, push: 3, bstun: 5, brec: 0 },`];
const ticks = n => [TICKS, `ticks: ${n},`];
module.exports = {
  live: {},
  kick8: { patches: [kick(8, 12)] },
  kick10: { patches: [kick(10, 12)] },
  kick12: { patches: [kick(12, 12)] },
  pace: { patches: [kick(6, 8), punch(3, 5), ticks(900)] },
  kick10pace: { patches: [kick(10, 9), punch(3, 5), ticks(900)] },
  PUNCH, KICK, TICKS, kick, punch, ticks
};

// ---- perfect block: a block raised just before the hit lands (not one already held) costs no guard and leaves the attacker reeling ----
const pb = (win, rest, ext, bstun) => [
  ["luck: 0.1,", `luck: 0.1, pb: { win: ${win}, rest: ${rest}, ext: ${ext}, bstun: ${bstun} },`],
  ["var asks = [a0, a1];", "var asks = [a0, a1]; for (s = 0; s < 2; s++) { me = f[s]; if (asks[s] === BLOCK) { me.bh = (me.bh || 0) + 1; if (me.bh === 1) me.bo = me.bq === undefined ? 99 : me.bq; me.bq = 0; } else { me.bh = 0; me.bq = (me.bq === undefined ? 99 : me.bq) + 1; } }"],
  ["them.guard -= m.guard / them.body.guard;", "var perfect = !!R.pb && them.st === FREE && them.bh <= R.pb.win && them.bo >= R.pb.rest; if (!perfect) them.guard -= m.guard / them.body.guard;"],
  ["me.ext = m.brec; // a blocked attack takes longer to recover from, so blocking earns a chance to hit back", "me.ext = perfect ? Math.max(m.brec, R.pb.ext) : m.brec;"],
  ["else { them.st = BSTUN; them.k = 0; them.dur = m.bstun; w.ev.push({ t: 'block', s: o, kick: m === R.kick }); }", "else { them.st = BSTUN; them.k = 0; them.dur = perfect ? R.pb.bstun : m.bstun; w.ev.push({ t: perfect ? 'parry' : 'block', s: o, kick: m === R.kick }); }"]
];
Object.assign(module.exports, {
  pb,
  parry: { patches: pb(8, 8, 6, 2) },
  kick10parry: { patches: [kick(10, 12)].concat(pb(8, 8, 6, 2)) },
  full: { patches: [kick(10, 9), punch(3, 5), ticks(900)].concat(pb(8, 8, 6, 2)) },
  fullK8: { patches: [kick(8, 9), punch(3, 5), ticks(900)].concat(pb(8, 8, 6, 2)) },
  fullBP: { blockPunch: true, patches: [kick(10, 9), punch(3, 5), ticks(900)].concat(pb(8, 8, 6, 2)) }
});
