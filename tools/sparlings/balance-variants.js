'use strict';
// Variants for balance.js. patches are text swaps on the page's engine; cfg goes to hatch; gate is the page's check after practice.
module.exports = {
  live: { gate: 'rival', startUnits: 2, cfg: { step: 1, evoGens: 10 }, search: [0.5, 0.25] },   // as shipped 13 Dec 2026, about 18:20: full copying, 2 units, a part-way step when the whole one would lower the chance, ten rounds of practice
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
Object.assign(module.exports, {
  live_sp2: { gate: 'rival', startUnits: 2, cfg: { step: 1, evoGens: 10 }, search: [0.5, 0.25], sp: 'sp2' },
  live_sp3: { gate: 'rival', startUnits: 2, cfg: { step: 1, evoGens: 10 }, search: [0.5, 0.25], sp: 'sp3' },
  live_sp4: { gate: 'rival', startUnits: 2, cfg: { step: 1, evoGens: 10 }, search: [0.5, 0.25], sp: 'sp4' }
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
