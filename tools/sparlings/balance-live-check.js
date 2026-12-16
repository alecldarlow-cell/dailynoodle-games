'use strict';
// Checks that the `live` variant in balance-variants.js and the coin table in balance.js still describe the game page.
// The engine is read from the page, but the loop around it (starting units, rounds of practice, the part-way step, prices, pay) is mirrored by hand.
const fs = require('fs'), page = fs.readFileSync(__dirname + '/../../reports/2026-12-12-strategy-sparlings.html', 'utf8'), bal = fs.readFileSync(__dirname + '/balance.js', 'utf8');
const V = require('./balance-variants.js').live, bad = [];
const num = n => { const m = new RegExp('\\b' + n + '=([0-9.]+)').exec(page); if (!m) throw new Error('page: no ' + n); return +m[1]; };
const arr = n => { const m = new RegExp('\\b' + n + '=(\\[[0-9.,]+\\])').exec(page); if (!m) throw new Error('page: no ' + n); return JSON.parse(m[1]); };
const same = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push(what + ': the page has ' + JSON.stringify(a) + ', the harness has ' + JSON.stringify(b)); };
same('starting brain units (BRAIN_START, live.startUnits)', num('BRAIN_START'), V.startUnits);
same('copying step (STEP, live.cfg.step)', num('STEP'), V.cfg.step);
same('rounds of practice (GENS, live.cfg.evoGens)', num('GENS'), V.cfg.evoGens);
same('part-way steps (PART, live.search)', arr('PART'), V.search);
const F = arr('FOCUS_COST'), shop = V.shop || [];
same('Focus prices (FOCUS_COST, live.shop)', F, shop.filter(i => i[0] === 'fo').map(i => i[2]));
same('long practice (PRACT, PRACT_COST, live.shop)', [num('PRACT'), num('PRACT_COST')], (shop.find(i => i[0] === 'gens') || []).slice(1));
same('brain unit prices (BRAIN_COST, balance.js)', arr('BRAIN_COST'), JSON.parse(/BRAIN_COST = (\[[0-9, ]+\])/.exec(bal)[1]));
const pay = /var PAY=\{ch:\d+,loss:(\d+),win:(\d+),first:(\d+),belt:(\d+),cup:(\[[0-9,]+\])\}/.exec(page), hp = /const PAY = \{ loss: (\d+), win: (\d+), first: (\d+), belt: (\d+), cup: (\[[0-9, ]+\]) \}/.exec(bal);
if (!pay || !hp) throw new Error('could not read PAY from the page or balance.js');
same('pay (PAY: loss, win, first, belt, cups)', [+pay[1], +pay[2], +pay[3], +pay[4], JSON.parse(pay[5])], [+hp[1], +hp[2], +hp[3], +hp[4], JSON.parse(hp[5])]);
{ const m = /var RIVAL_BODY=(\{[^;]*?\}\}),RIVAL_HP=([0-9.]+);/.exec(page), h = /RIVAL_BODY = (\{.*?\} \}), RIVAL_HP = ([0-9.]+);/.exec(bal); if (!m || !h) throw new Error('could not read RIVAL_BODY and RIVAL_HP');
  const js = t => JSON.stringify(Function('return ' + t)()); same('league rivals\' bodies (RIVAL_BODY)', js(m[1]), js(h[1])); same('league rivals\' health (RIVAL_HP)', +m[2], +h[2]); }
if (!/\bTEACH_SPD=[0-9.]+/.test(page)) bad.push('the page no longer sets TEACH_SPD, which the bot teacher\'s reaction is scaled by');
if (bad.length) { console.error('The `live` settings do not match the game page:\n  ' + bad.join('\n  ') + '\nBring balance-variants.js (live) or balance.js into step, then rerun.'); process.exit(1); }
console.log('live settings match the page');
