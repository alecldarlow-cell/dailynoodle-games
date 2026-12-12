'use strict';
// Loads the Sparlings engine out of the game page, so the simulation and the tests run the code players get.
const fs = require('node:fs'), path = require('node:path');
const PAGE = path.resolve(__dirname, '../../reports/2026-12-12-strategy-sparlings.html');
function source() {
  const s = fs.readFileSync(PAGE, 'utf8');
  const a = s.indexOf('/* ---------- sparlings engine: start'), b = s.indexOf('/* ---------- sparlings engine: end');
  if (a < 0 || b < a) throw new Error('Sparlings engine markers not found in ' + PAGE);
  return s.slice(s.indexOf('*/', a) + 2, b);
}
// patches: [[from, to], ...] text swaps tried on the engine before it runs, so the simulation can test
// a proposed code change without the game page being edited. Tests call load() with none.
function load(patches) {
  let src = source();
  for (const [from, to] of patches || []) {
    if (!src.includes(from)) throw new Error('patch does not fit the engine in the page: ' + from);
    src = src.replace(from, to);
  }
  const m = { exports: {} };
  new Function('module', 'exports', src)(m, m.exports);
  return m.exports;
}
module.exports = { PAGE, source, load };
