'use strict';
// The Sparlings balance scorecard: reads balance.js output, measures it against balance-targets.json, and prints a table.
// How to run and tune: BALANCE.md beside this file.
//
//   node balance-score.js [--variant live] [--in /tmp/bal] [--base <variant>] [--write] [--dash <dir>]
//
//   --variant  the settings being scored (a key of balance-variants.js; its runs must be in --in). Default: live.
//   --base     the "Last" column comes from this variant's runs in --in. Default: the committed balance-latest.json.
//   --write    save the scorecard as balance-latest.json and balance-latest.md (do this only for `live`, after the game matches it).
//   --note     with --write: a few words naming this run; the next run shows them over its "last" column.
//   --dash     also write the dashboard's five data files there (balance-runs, ranked, gaps, targets, species).
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const IN = arg('in', process.env.BAL_OUT || '/tmp/bal'), VARIANT = arg('variant', 'live'), BASE = arg('base', null), HERE = __dirname;
const TG = JSON.parse(fs.readFileSync(path.join(HERE, 'balance-targets.json'), 'utf8'));
const avg = a => a.reduce((x, y) => x + y, 0) / a.length, r1 = x => Math.round(x * 10) / 10;
const has = n => fs.existsSync(path.join(IN, n + '-0.json')) && fs.existsSync(path.join(IN, n + '-1.json'));
const load = n => [...JSON.parse(fs.readFileSync(path.join(IN, n + '-0.json'), 'utf8')), ...JSON.parse(fs.readFileSync(path.join(IN, n + '-1.json'), 'utf8'))];
const SKILL = { good: 'Good', ok: 'Average', poor: 'Sloppy' }, SPN = { sp2: 'Dorbel', sp3: 'Kivit', sp4: 'Lankit' }, E = 'Every training', O = 'Over 50%';

// ---- one summarised row per training, and one ranked row per line ----
function summarise(variant, setting) {
  const rows = [], ranked = [], lines = [];
  for (const rule of [E, O]) {
    for (const s in SKILL) lines.push([(rule === O ? 'o50-' : '') + variant + '-' + s, rule, SKILL[s], 'Ombly']);
    if (rule === E) for (const sp in SPN) lines.push([variant + '_' + sp + '-ok', rule, 'Average', SPN[sp]]);
  }
  for (const [file, rule, teacher, species] of lines) {
    if (!has(file)) continue;
    let d; try { d = load(file); } catch (e) { console.error('skipped ' + file + ': not complete (still running?)'); continue; }
    const T = d[0].rows.length, heldAt = t => avg(d.map(c => c.rows[t].held ? 1 : 0));
    for (let t = 0; t < T; t++) { const R = d.map(c => c.rows[t]);
      rows.push({ rank_rule: rule, setting, teacher, species, training: t + 1, ladder_pct: r1(avg(R.map(r => r.wins))), kicker: r1(avg(R.map(r => r.per[2]))), blocker: r1(avg(R.map(r => r.per[3]))),
        rung: r1(avg(R.map(r => Math.min(12, r.rung)))), league_done_pct: Math.round(100 * avg(R.map(r => r.rung >= 12 ? 1 : 0))), units: r1(avg(R.map(r => r.units))), upgrades: r1(avg(R.map(r => r.shop || 0))), cups: r1(avg(R.map(r => r.cups || 0))),
        coins: Math.round(avg(R.map(r => r.coins))), held_pct: Math.round(100 * avg(R.map(r => r.held ? 1 : 0))), held_avg3: Math.round(100 * avg([t - 1, t, t + 1].filter(k => k >= 0 && k < T).map(heldAt))), creatures: d.length }); }
    if (species !== 'Ombly') continue;
    const every = rule === E, last = T - 1, bouts = c => every ? T : c.rows[last].rankN, wins = c => every ? Math.max(c.rows[last].rankW || 0, c.rows[last].rung) : c.rows[last].rankW;
    const idle = c => { if (every) return 0; let n = 0, p = 0; for (const r of c.rows) { if (r.rankN === p) n++; p = r.rankN; } return n / T; };
    ranked.push({ rank_rule: rule, setting, teacher, bouts: r1(avg(d.map(bouts))), win_pct: Math.round(100 * avg(d.map(wins)) / avg(d.map(bouts))), idle_pct: Math.round(100 * avg(d.map(idle))),
      first_bout: every ? 1 : r1(avg(d.map(c => { const i = c.rows.findIndex(r => r.rankN > 0); return i < 0 ? T + 1 : i + 1; }))), creatures: d.length });
  }
  return { rows, ranked };
}
// species.js prints "  Ombly   same scripts: 52% | raised v raised: 54% | ladder wins: 57%"
function speciesFrom(file) {
  if (!fs.existsSync(file)) return null; const out = {};
  for (const m of fs.readFileSync(file, 'utf8').matchAll(/^\s*(\w+)\s+same scripts:\s*(\d+)% \| raised v raised:\s*(\d+)%/gm)) out[m[1]] = { same_scripts_pct: +m[2], raised_v_raised_pct: +m[3] };
  return Object.keys(out).length ? out : null;
}

// ---- targets ----
function expand(c) { const out = [], p = c.points;
  for (let t = 1; t <= 20; t++) { if (c.kind === 'step') { let v = p[0][1]; for (const q of p) if (q[0] <= t) v = q[1]; out.push(v); continue; }
    let i = 0; while (i < p.length - 1 && p[i + 1][0] <= t) i++; const a = p[i], b = p[Math.min(i + 1, p.length - 1)]; out.push(a === b || t <= a[0] ? a[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0])); }
  return out; }
const CURVE = {}; for (const k in TG.curves) CURVE[k] = expand(TG.curves[k]);
function targetOf(ch) { if (ch.target != null) return ch.target; if (ch.curve) return r1(CURVE[ch.curve][ch.training - 1]); if (ch.bar) return TG.bars[ch.bar].value; throw new Error('check ' + ch.id + ' has no target'); }
function valueOf(ch, S, sp) {
  const rule = ch.rule || E, pick = r => r.rank_rule === rule && r.teacher === ch.teacher && r.species === 'Ombly';
  if (ch.metric === 'at') { const r = S.rows.find(r => pick(r) && r.training === ch.training); return r ? r[ch.field] : null; }
  if (ch.metric === 'span') { const a = S.rows.filter(r => pick(r) && r.training >= ch.from && r.training <= ch.to); return a.length ? Math.round(avg(a.map(r => r[ch.field]))) : null; }
  if (ch.metric === 'ranked') { const r = S.ranked.find(r => r.rank_rule === rule && r.teacher === ch.teacher); return r ? r[ch.field] : null; }
  if (ch.metric === 'species') return sp && sp[ch.name] ? sp[ch.name][ch.field] : null;
  throw new Error('check ' + ch.id + ': unknown metric ' + ch.metric);
}
function statusOf(ch, now, target) {
  if (now == null) return 'not run';
  const gap = now - target, ok = ch.ok != null ? ch.ok : 0.12 * Math.max(1, Math.abs(target)), near = ch.near != null ? ch.near : 0.4 * Math.max(1, Math.abs(target));
  if ((ch.side === 'low' && gap <= 0) || (ch.side === 'high' && gap >= 0)) return 'on target';
  return Math.abs(gap) <= ok ? 'on target' : (Math.abs(gap) <= near ? 'close' : 'off');
}

// ---- score ----
const S = summarise(VARIANT, 'After');
if (!S.rows.length) { console.error('No runs for variant "' + VARIANT + '" in ' + IN + '. Run: bash balance-all.sh'); process.exit(1); }
const latestFile = path.join(HERE, 'balance-latest.json'), prev = fs.existsSync(latestFile) ? JSON.parse(fs.readFileSync(latestFile, 'utf8')) : null;
const spNow = speciesFrom(path.join(IN, 'species-' + VARIANT + '.txt')) || (prev && prev.species) || null;
const B = BASE ? summarise(BASE, 'Base') : null, lastLabel = BASE ? BASE : (prev ? (prev.note || 'last (' + prev.date + ')') : 'last'), NOTE = arg('note', null);
const checks = TG.checks.map(ch => { const target = targetOf(ch), now = valueOf(ch, S, spNow);
  const was = B ? valueOf(ch, B, null) : (prev && prev.checks.find(c => c.id === ch.id) || {}).now;
  return { id: ch.id, label: ch.label, was: was == null ? null : was, now, target, gap: now == null ? null : r1(now - target), status: statusOf(ch, now, target) }; });
const n = S.rows[0].creatures, count = s => checks.filter(c => c.status === s).length;
const pad = (v, w) => String(v == null ? '-' : v).padStart(w);
console.log('Sparlings balance scorecard · variant ' + VARIANT + ' · ' + n + ' creatures a line · ' + count('on target') + ' on target, ' + count('close') + ' close, ' + count('off') + ' off' + (count('not run') ? ', ' + count('not run') + ' not run' : ''));
console.log('Measure'.padEnd(68) + pad(lastLabel.slice(0, 17), 18) + pad('now', 8) + pad('target', 8) + '  status');
for (const c of checks) console.log(c.label.padEnd(68) + pad(c.was, 18) + pad(c.now, 8) + pad(c.target, 8) + '  ' + c.status);
if (n < 24) console.log('Note: under 24 creatures a line the league and ranked figures swing by 10 points or more between runs. Decide on 24.');

const date = new Date().toISOString().slice(0, 10);
if (arg('write', false)) {
  if (VARIANT !== 'live') { console.error('--write is for the live settings only: make the game match first, set `live` in balance-variants.js, rerun.'); process.exit(1); }
  fs.writeFileSync(latestFile, JSON.stringify({ date, variant: VARIANT, creatures: n, trainings: 20, note: NOTE === true ? null : NOTE, last: lastLabel, checks, species: spNow, ranked: S.ranked }, null, 1));
  const icon = { 'on target': 'on target', close: 'close', off: '**off**', 'not run': 'not run' };
  fs.writeFileSync(path.join(HERE, 'balance-latest.md'), '# Sparlings balance scorecard, ' + date + '\n\nVariant `' + VARIANT + '`, ' + n + ' bot creatures a line, 20 trainings. ' + count('on target') + ' on target, ' + count('close') + ' close, ' + count('off') + ' off. Written by `balance-score.js --write`; the targets are in `balance-targets.json`; how to rerun is in `BALANCE.md`.\n\n| Measure | ' + lastLabel + ' | Now | Target | Status |\n|---|---|---|---|---|\n' +
    checks.map(c => '| ' + c.label + ' | ' + (c.was == null ? '' : c.was) + ' | ' + (c.now == null ? '' : c.now) + ' | ' + c.target + ' | ' + icon[c.status] + ' |').join('\n') + '\n');
  console.log('Saved balance-latest.json and balance-latest.md');
}

// ---- the dashboard's data files ----
const DASH = arg('dash', null);
if (DASH) {
  fs.mkdirSync(DASH, { recursive: true });
  const H = JSON.parse(fs.readFileSync(path.join(HERE, 'balance-history.json'), 'utf8')), code = f => ({ label: f, value: fs.readFileSync(path.join(HERE, f), 'utf8'), type: 'code', lang: 'javascript' });
  const meta = [{ label: 'Repo', value: 'alecldarlow-cell/dailynoodle-games, tools/sparlings (BALANCE.md says how to rerun)' }, { label: 'Run', value: n + ' bot creatures per line, 20 trainings, ' + date + '. After = variant `' + VARIANT + '` of balance-variants.js. ' + H.about + ' Ranked rule: one bout every training, or bouts only while the chance shown is over 50% (up to 4 a training; RANK=odds50).' }, code('balance.js'), code('balance-variants.js')];
  fs.writeFileSync(path.join(DASH, 'balance-runs.json'), JSON.stringify({ rows: S.rows.concat(H.rows), meta }));
  fs.writeFileSync(path.join(DASH, 'ranked.json'), JSON.stringify({ rows: S.ranked.concat(H.ranked), meta }));
  const trows = []; for (const k in CURVE) CURVE[k].forEach((v, i) => trows.push({ chart: k, training: i + 1, value: r1(v), why: TG.curves[k].why }));
  for (const k in TG.bars) trows.push({ chart: k, training: 0, value: TG.bars[k].value, why: TG.bars[k].why });
  fs.writeFileSync(path.join(DASH, 'targets.json'), JSON.stringify({ rows: trows, meta: [{ label: 'What these are', value: TG.about }, { label: 'Basis', value: Object.values(TG.basis).join(' ') }, { label: 'balance-targets.json', value: JSON.stringify(TG, null, 1), type: 'code', lang: 'json' }] }));
  fs.writeFileSync(path.join(DASH, 'gaps.json'), JSON.stringify({ rows: checks.map(c => ({ metric: c.label, was: c.was, now: c.now, target: c.target, gap: c.gap, status: c.status })), meta: [code('balance-score.js'), { label: 'Was', value: lastLabel }] }));
  const sp = ['Ombly', 'Dorbel', 'Kivit', 'Lankit'].map(name => { const o = S.rows.find(r => r.rank_rule === E && r.teacher === 'Average' && r.species === name && r.training === 20) || {}; const q = (spNow || {})[name] || {};
    return { species: name, same_scripts_pct: q.same_scripts_pct, raised_v_raised_pct: q.raised_v_raised_pct, ladder_t20_pct: o.ladder_pct, kicker_t20: o.kicker, rung_t20: o.rung }; });
  fs.writeFileSync(path.join(DASH, 'species.json'), JSON.stringify({ rows: sp, meta: [code('species.js'), { label: 'Ladder, Kicker and rung columns', value: 'from balance-runs, average teacher, training 20' }] }));
  console.log('Dashboard data written to ' + DASH);
}
