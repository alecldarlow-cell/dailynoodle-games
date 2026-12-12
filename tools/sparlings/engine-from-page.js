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
function load() {
  const m = { exports: {} };
  new Function('module', 'exports', source())(m, m.exports);
  return m.exports;
}
module.exports = { PAGE, source, load };
