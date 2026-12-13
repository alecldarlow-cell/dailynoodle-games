'use strict';
// One line per run against the targets: node balance-sum.js <label> <file>...
const fs = require('fs'), label = process.argv[2], d = process.argv.slice(3).flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const avg = a => a.reduce((x, y) => x + y, 0) / a.length, at = (t, f) => avg(d.map(c => f(c.rows[t - 1]))), f1 = x => x.toFixed(1).padStart(5);
const T = d[0].rows.length, every = d[0].rows[T - 1].rankN === T;
const late = avg(d.map(c => avg(c.rows.slice(10).map(r => r.held ? 1 : 0)))), early = avg(d.map(c => avg(c.rows.slice(0, 10).map(r => r.held ? 1 : 0))));
const wr = avg(d.map(c => c.rows[T - 1].rankW)) / avg(d.map(c => c.rows[T - 1].rankN));
console.log(label.padEnd(18), 'n' + d.length, '| kick t6', f1(at(6, r => r.per[2])), 't10', f1(at(10, r => r.per[2])), 't20', f1(at(20, r => r.per[2])), '| block t6', f1(at(6, r => r.per[3])), '| ladder t8', f1(at(8, r => r.wins)), 't20', f1(at(20, r => r.wins)),
  '| rung t6', f1(at(6, r => Math.min(12, r.rung))), 't12', f1(at(12, r => Math.min(12, r.rung))), 'done', String(Math.round(100 * at(20, r => r.rung >= 12 ? 1 : 0))).padStart(3), '| rankwin', Math.round(100 * wr), '| held t1-10', Math.round(100 * early), 't11-20', Math.round(100 * late), '| part', f1(avg(d.map(c => c.rows[T - 1].part || 0))));
