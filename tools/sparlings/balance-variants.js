'use strict';
// Variants for balance.js. patches are text swaps on the page's engine; cfg goes to hatch; gate is the page's check after practice.
module.exports = {
  live: { gate: 'rival', startUnits: 2, cfg: { step: 1 } },   // as shipped 13 Dec 2026, 16:05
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
  live_sp2: { gate: 'rival', startUnits: 2, cfg: { step: 1 }, sp: 'sp2' },
  live_sp3: { gate: 'rival', startUnits: 2, cfg: { step: 1 }, sp: 'sp3' },
  live_sp4: { gate: 'rival', startUnits: 2, cfg: { step: 1 }, sp: 'sp4' }
});
