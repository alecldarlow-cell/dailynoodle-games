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

// ---- 16 Dec 2026: holding Punch beats the Rusher every time (better than careful play), so its lesson (kick it as it walks in) never has to be learnt ----
// A tougher Rusher: the practice bots get a body of their own (BOT_BODY), the Rusher one that wins a punch-for-punch trade, so only keeping it out works.
const botBody = (o) => [
  ["var PLAIN = { name: 'Plain', hp: 100, hit: 1, speed: 1, reach: 1, guard: 1 };", "var PLAIN = { name: 'Plain', hp: 100, hit: 1, speed: 1, reach: 1, guard: 1 }; var BOT_BODY = " + JSON.stringify(o) + "; function botBody(n) { return BOT_BODY[n] || PLAIN; }"],
  ["rival ? { body: PLAIN, element: partner }", "rival ? { body: botBody(rival), element: partner }"],
  ["w = runBout({ body: PLAIN, element: ELEMENTS[(i >> 2) % 4] }", "w = runBout({ body: botBody(name), element: ELEMENTS[(i >> 2) % 4] }"]
];
const RB = (hp, hit) => ({ rusher: { name: 'Rusher', hp, hit, speed: 1, reach: 1, guard: 1 } });
Object.assign(module.exports, {
  botBody, RB,
  rush130: { patches: botBody(RB(130, 1.1)) },
  rush150: { patches: botBody(RB(150, 1.2)) },
  rush170: { patches: botBody(RB(170, 1.3)) }
});
Object.assign(module.exports, { rush140: { patches: botBody(RB(140, 1.15)) }, rush140b: { patches: botBody(RB(140, 1.2)) } });
// Teaching bouts only: the Rusher (and the sharper Rusher used from training 3) is tougher in the bouts the player fights, while the
// practice ladder a creature is measured and evolved on keeps the plain body, so no league or ladder figure moves.
const teachBody = (o) => botBody(o).slice(0, 2);
const RB2 = (hp, hit) => ({ rusher: { name: 'Rusher', hp, hit, speed: 1, reach: 1, guard: 1 }, srusher: { name: 'Rusher', hp, hit, speed: 1, reach: 1, guard: 1 } });
Object.assign(module.exports, { teachBody, RB2, trush140: { patches: teachBody(RB2(140, 1.2)) }, trush150: { patches: teachBody(RB2(150, 1.2)) } });
