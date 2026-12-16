'use strict';
// Variants for balance.js. patches are text swaps on the page's engine; cfg goes to hatch; gate is the page's check after practice.
module.exports = {
  live: { gate: 'rival', startUnits: 2, keepOut: true, cfg: { step: 1, evoGens: 10 }, search: [0.5, 0.25], shop: [['fo', 1, 600], ['gens', 15, 800], ['fo', 2, 1200], ['fo', 3, 1800]] },   // as shipped 16 Dec 2026: tougher teaching Rusher (in the page's engine), league rivals at 110% health (RIVAL_HP), upgrades 4,400
  live1213: { gate: 'rival', startUnits: 2, rivalHp: 1, cfg: { step: 1, evoGens: 10 }, search: [0.5, 0.25], shop: [['fo', 1, 400], ['gens', 15, 400], ['fo', 2, 600], ['fo', 3, 800]] },   // as shipped 13 Dec 2026, about 19:20 (its Rusher and Dorbel are in the page's engine, so this is not exact): full copying, 2 units, the part-way step, ten rounds of practice, and Focus 1 to 3 and long practice bought in that order once the brain is full
  v1820: { gate: 'rival', startUnits: 2, cfg: { step: 1, evoGens: 10 }, search: [0.5, 0.25] },   // as shipped about 18:20: the same without the upgrades
  v1705: { gate: 'rival', startUnits: 2, cfg: { step: 1 }, search: [0.5, 0.25] },   // as shipped about 17:05: the same with five rounds
  v1605: { gate: 'rival', startUnits: 2, cfg: { step: 1 } },   // as shipped at 16:05, without the part-way step
  before: { gate: 'rival' },   // 30% step, 1 unit at hatching (until 13 Dec 2026, 16:05)
  nogate: { gate: 'none' },
  broad: { gate: 'broad' },
  step1: { gate: 'rival', cfg: { step: 1 } },
  step6: { gate: 'rival', cfg: { step: 0.6 } },
  units4: { gate: 'rival', startUnits: 4 },
  units4nog: { gate: 'none', startUnits: 4 },
  units4step1: { gate: 'rival', startUnits: 4, cfg: { step: 1 } }
};
Object.assign(module.exports, {
  u1s1b: { gate: 'broad', cfg: { step: 1 } },
  u2s1b: { gate: 'broad', startUnits: 2, cfg: { step: 1 } },
  u4s1b: { gate: 'broad', startUnits: 4, cfg: { step: 1 } },
  u4s1n: { gate: 'none', startUnits: 4, cfg: { step: 1 } }
});
Object.assign(module.exports, {
  u2s1r: { gate: 'rival', startUnits: 2, cfg: { step: 1 } },
  u2s1b_sp2: { gate: 'broad', startUnits: 2, cfg: { step: 1 }, sp: 'sp2' },
  u2s1b_sp3: { gate: 'broad', startUnits: 2, cfg: { step: 1 }, sp: 'sp3' },
  u2s1b_sp4: { gate: 'broad', startUnits: 2, cfg: { step: 1 }, sp: 'sp4' }
});
const LK = "sp4: { name: 'Lankit', hp: 85, hit: 0.85,";
Object.assign(module.exports, {
  sp4a: { gate: 'broad', startUnits: 2, cfg: { step: 1 }, sp: 'sp4', patches: [[LK, "sp4: { name: 'Lankit', hp: 92, hit: 0.88,"]] },
  sp4b: { gate: 'broad', startUnits: 2, cfg: { step: 1 }, sp: 'sp4', patches: [[LK, "sp4: { name: 'Lankit', hp: 90, hit: 0.92,"]] }
});
// ---- round two (13 Dec 2026, about 16:35): candidates against the targets ----
const JUDGE = [["st.bestScore = ladder(c, cfg.evoBouts, salt, { names: rivalsOf(c) }).score + 0.5;", "st.bestScore = ladder(c, cfg.evoBouts, salt, { names: rivalsOf(c) }).score + (c.judge ? c.judge(c, salt) : 0) + 0.5;"],
  ["{ s = ladder(c, cfg.evoBouts, salt, { names: rivalsOf(c) }).score; if (s > st.bestScore)", "{ s = ladder(c, cfg.evoBouts, salt, { names: rivalsOf(c) }).score + (c.judge ? c.judge(c, salt) : 0); if (s > st.bestScore)"]];
const FOCUS = [["function rivalsOf(c) { return c.ms && c.ms.length ? LADDER_NAMES.concat(c.ms) : LADDER_NAMES; }", "function rivalsOf(c) { var n = c.ms && c.ms.length ? LADDER_NAMES.concat(c.ms) : LADDER_NAMES; return c.focus ? n.concat([c.focus, c.focus]) : n; }"]];
const L = { gate: 'rival', startUnits: 2, cfg: { step: 1 } }, mk = (o) => Object.assign({}, L, o, { cfg: Object.assign({}, L.cfg, o.cfg || {}) });
Object.assign(module.exports, {
  search: mk({ search: [0.5, 0.25] }),
  judge: mk({ judge: 10, patches: JUDGE }),
  judgesearch: mk({ judge: 10, patches: JUDGE, search: [0.5, 0.25] }),
  focus: mk({ focus: 1, patches: FOCUS }),
  mem300: mk({ cfg: { maxExamples: 300 } }),
  mem600: mk({ cfg: { maxExamples: 600 } }),
  mem1200: mk({ cfg: { maxExamples: 1200 } }),
  gens10: mk({ cfg: { evoGens: 10 } })
});

const FRESH = [["      for (i = 0; i < n; i++) trainStep(c, c.xs, order[i] * NI, c.ys[order[i]]);", "      for (i = 0; i < n; i++) trainStep(c, c.xs, order[i] * NI, c.ys[order[i]]);\n      if (c.fresh) for (i = 0; i < c.fresh * c.freshW; i++) { j = (c.exAt - 1 - (i % c.fresh) + 2 * c.cfg.maxExamples) % c.cfg.maxExamples; trainStep(c, c.xs, j * NI, c.ys[j]); }"]];
Object.assign(module.exports, {
  search3: mk({ search: [0.75, 0.5, 0.25] }),
  fresh1: mk({ fresh: 1, patches: FRESH }),
  fresh3: mk({ fresh: 3, patches: FRESH }),
  searchfresh1: mk({ search: [0.5, 0.25], fresh: 1, patches: FRESH }),
  searchfresh3: mk({ search: [0.5, 0.25], fresh: 3, patches: FRESH })
});
Object.assign(module.exports, { gens10search: mk({ search: [0.5, 0.25], cfg: { evoGens: 10 } }) });

Object.assign(module.exports, { drop: mk({ search: [0.5, 0.25], drop: 1 }), dropnosearch: mk({ drop: 1 }) });
// ---- round three (about 17:35): Kivit's body, and ten rounds of practice across skills ----
const KV = "sp3: { name: 'Kivit', hp: 90, hit: 0.96,";
Object.assign(module.exports, {
  sp3a: mk({ search: [0.5, 0.25], sp: 'sp3', patches: [[KV, "sp3: { name: 'Kivit', hp: 94, hit: 0.98,"]] }),
  sp3b: mk({ search: [0.5, 0.25], sp: 'sp3', patches: [[KV, "sp3: { name: 'Kivit', hp: 96, hit: 1,"]] })
});
Object.assign(module.exports, { tire4: mk({ search: [0.5, 0.25], tire: 0.04, tireCap: 0.2 }), tire6: mk({ search: [0.5, 0.25], tire: 0.06, tireCap: 0.3 }) });
Object.assign(module.exports, { live_k: mk({ search: [0.5, 0.25], patches: [[KV, "sp3: { name: 'Kivit', hp: 94, hit: 0.98,"]] }) });   // Ombly against a league whose three Kivit rivals have the retuned body

// ---- round four (about 18:40): permanent upgrades Alec asked about: more practice rounds, and Focus ----
// Focus: the chance of each move is its score times a share of (score / best score), so the favourite takes more of the choices. 1: half-way to squared, 2: squared, 3: cubed.
const FOCUSP = [];   // Focus is in the page's engine since about 19:20 (c.fo), so no patch is needed
const L10 = { gate: 'rival', startUnits: 2, cfg: { step: 1, evoGens: 10 }, search: [0.5, 0.25] }, mk10 = (o) => Object.assign({}, L10, o, { cfg: Object.assign({}, L10.cfg, o.cfg || {}) });
Object.assign(module.exports, {
  gens15: mk10({ cfg: { evoGens: 15 } }), gens20: mk10({ cfg: { evoGens: 20 } }),
  focus1: mk10({ fo: 1, patches: FOCUSP }), focus2: mk10({ fo: 2, patches: FOCUSP }), focus3: mk10({ fo: 3, patches: FOCUSP }),
  focus2g5: mk10({ fo: 2, patches: FOCUSP, cfg: { evoGens: 5 } })
});
// the upgrades as a shop on a five-round base: ten rounds of practice, then Focus 1 to 3
const SHOP5 = { gate: 'rival', startUnits: 2, cfg: { step: 1, evoGens: 5 }, search: [0.5, 0.25], patches: FOCUSP };
Object.assign(module.exports, {
  shopA: Object.assign({}, SHOP5, { shop: [['gens', 10, 400], ['fo', 1, 400], ['fo', 2, 600], ['fo', 3, 800]] }),
  shopB: Object.assign({}, SHOP5, { shop: [['fo', 1, 300], ['gens', 10, 400], ['fo', 2, 500], ['fo', 3, 700]] })
});
Object.assign(module.exports, {   // the same shop on the ten-round base that is live: Focus 1, fifteen rounds, Focus 2, Focus 3
  shopC: Object.assign({}, SHOP5, { cfg: { step: 1, evoGens: 10 }, shop: [['fo', 1, 400], ['gens', 15, 400], ['fo', 2, 600], ['fo', 3, 800]] })
});
module.exports.fullspeed = Object.assign({}, module.exports.live, { teachSpd: 1 });   // live, with the bouts you fight shown at full speed as before 19:36 on 13 Dec 2026 (the teacher is 4, 6, 8 ticks late, not 3, 4, 5)

// ---- 16 Dec 2026: the league for two-thirds speed, and upgrade prices against cup prizes ----
const LIVE = module.exports.live1213, mkL = (o) => Object.assign({}, LIVE, o, { cfg: Object.assign({}, LIVE.cfg, o.cfg || {}) });
const SHOP_UP = [['fo', 1, 600], ['gens', 15, 800], ['fo', 2, 1200], ['fo', 3, 1800]];   // 4,400 in all (live 2,200)
Object.assign(module.exports, {
  shopup: mkL({ shop: SHOP_UP }),
  hp110: mkL({ rivalHp: 1.1 }), hp120: mkL({ rivalHp: 1.2 }),
  ramp: mkL({ rivalHp: [1, 1.04, 1.08, 1.12, 1.12, 1.14, 1.16, 1.18, 1.18, 1.2, 1.22, 1.24] }),
  hp110up: mkL({ rivalHp: 1.1, shop: SHOP_UP }), hp120up: mkL({ rivalHp: 1.2, shop: SHOP_UP }),
  rampup: mkL({ rivalHp: [1, 1.04, 1.08, 1.12, 1.12, 1.14, 1.16, 1.18, 1.18, 1.2, 1.22, 1.24], shop: SHOP_UP })
});
// ---- 16 Dec 2026: fight depth (Piers: "I was just bashing"): holding Punch beat the Rusher every time. A tougher Rusher in the bouts the
// player fights (hp 140, hit 1.2; the measured ladder keeps the plain body), and a teacher who keeps it out with kicks, as the tip says ----
const FV = require('./fight-variants.js'), TRUSH = FV.teachBody(FV.RB2(140, 1.2));
Object.assign(module.exports, {
  keep: mkL({ keepOut: true }),
  trush: mkL({ keepOut: true, patches: TRUSH }),
  trushup: mkL({ keepOut: true, patches: TRUSH, shop: SHOP_UP }),
  trushhp110up: mkL({ keepOut: true, patches: TRUSH, shop: SHOP_UP, rivalHp: 1.1 }),
  trushhp120up: mkL({ keepOut: true, patches: TRUSH, shop: SHOP_UP, rivalHp: 1.2 })
});
