'use strict';
// The balance tools for Sparlings (tools/sparlings/BALANCE.md): the bot harness must pay and buy as the game page does,
// and the targets file must be something the scorecard can read.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const DIR = path.join(__dirname, '..', 'sparlings'), run = (file, args, env) => execFileSync(process.execPath, [path.join(DIR, file), ...args], { env: Object.assign({}, process.env, env || {}), encoding: 'utf8', maxBuffer: 1 << 26 });

test('SPARLINGS-BALANCE-01 the live variant and the pay table match the game page', () => {
  assert.match(run('balance-live-check.js', []), /live settings match the page/);
});

test('SPARLINGS-BALANCE-02 every check in the targets file has a target the scorecard can find', () => {
  const T = JSON.parse(fs.readFileSync(path.join(DIR, 'balance-targets.json'), 'utf8')), ids = new Set();
  assert.ok(T.checks.length >= 10);
  for (const c of T.checks) {
    assert.ok(!ids.has(c.id), 'check id used twice: ' + c.id); ids.add(c.id);
    assert.ok(['at', 'span', 'ranked', 'species'].includes(c.metric), c.id + ': metric');
    assert.ok(['low', 'high', 'both'].includes(c.side), c.id + ': side');
    assert.ok(c.target != null || (c.curve && T.curves[c.curve]) || (c.bar && T.bars[c.bar]), c.id + ': no target');
    if (c.metric === 'at') assert.ok(c.training >= 1 && c.training <= 20, c.id + ': training');
  }
  for (const k in T.curves) { const p = T.curves[k].points; assert.ok(['curve', 'step'].includes(T.curves[k].kind) && T.curves[k].why, k);
    for (let i = 1; i < p.length; i++) assert.ok(p[i][0] > p[i - 1][0], k + ': knots must run forward'); }
});

test('SPARLINGS-BALANCE-03 a bot creature is paid as the page pays: 15 for a first loss, 100 a new rung, 75 for the first belt', () => {
  const rows = JSON.parse(run('balance.js', ['live', 'ok', '1', '3', '0', '1'], { RANK: 'every' }))[0].rows;
  assert.strictEqual(rows.length, 3);
  let coins = 0, rung = 0, bouts = 0, units = 2;
  for (const r of rows) {
    const fought = r.rankN - bouts, won = r.rung - rung;
    assert.strictEqual(fought, 1, 'one ranked bout a training');
    let due = coins + won * 100 + (fought > won ? 15 : 0) + (rung === 0 && r.rung >= 1 ? 75 : 0);
    if (units < 3 && due >= 300) { due -= 300; units = 3; }
    assert.strictEqual(r.units, units, 'training ' + r.t + ': units');
    assert.strictEqual(r.coins, due, 'training ' + r.t + ': coins');
    coins = r.coins; rung = r.rung; bouts = r.rankN;
  }
});

test('SPARLINGS-BALANCE-04 under the over-50% rule a lost ranked bout ends the training\'s bouts', () => {
  const rows = JSON.parse(run('balance.js', ['live', 'ok', '1', '3', '0', '1'], { RANK: 'odds50' }))[0].rows;
  let rung = 0, bouts = 0;
  for (const r of rows) { const fought = r.rankN - bouts, won = r.rung - rung;
    assert.ok(fought <= 4 && fought - won <= 1, 'training ' + r.t + ': ' + fought + ' bouts, ' + won + ' won');
    rung = r.rung; bouts = r.rankN; }
});
