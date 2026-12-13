'use strict';
// Summary of balance.js output: per training, mean wins of 16 against each dummy, ladder %, share held, rung, units, coins.
const fs = require('fs'), files = process.argv.slice(2, -1), label = process.argv[process.argv.length - 1];
const d = files.flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const T = d[0].rows.length, avg = a => a.reduce((x, y) => x + y, 0) / a.length;
console.log(label, '· creatures', d.length, '· teacher won', Math.round(100 * avg(d.map(c => c.teach))) + '%');
console.log('t   dum rus kic blo all | ladder | held | rung units | stuck<4/16 on kic/blo');
for (const t of [1, 2, 3, 4, 6, 8, 10, 12, 14, 16].filter(x => x <= T)) {
  const rows = d.map(c => c.rows[t - 1]), per = [0, 1, 2, 3, 4].map(k => avg(rows.map(r => r.per[k])).toFixed(1).padStart(4));
  const stuck = rows.filter(r => r.per[2] < 4 || r.per[3] < 4).length;
  console.log(String(t).padEnd(3), per.join(''), '|', String(Math.round(avg(rows.map(r => r.wins)))).padStart(5), ' |', String(Math.round(100 * avg(rows.map(r => r.held ? 1 : 0)))).padStart(3) + '%', '|', avg(rows.map(r => r.rung)).toFixed(1).padStart(4), avg(rows.map(r => r.units)).toFixed(1).padStart(4), '|', stuck + '/' + d.length);
}
