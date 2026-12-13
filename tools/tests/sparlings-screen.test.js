'use strict';
// Sparlings on a real screen: hatch, teach, practise, reload, compete, step back. Runs the page in headless Chrome over the
// DevTools protocol with nothing installed (Node 22 has WebSocket built in). Skipped where no Chrome is found.
const test = require('node:test'), assert = require('node:assert'), http = require('node:http'), fs = require('node:fs'),
  path = require('node:path'), os = require('node:os'), { spawn } = require('node:child_process');
const ROOT = path.resolve(__dirname, '../..'), PAGE = '/reports/2026-12-12-strategy-sparlings.html';
const CHROME = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium'].filter(Boolean).find(p => fs.existsSync(p));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('Sparlings: hatch, train, reload, compete and step back on a phone-sized screen', { skip: !CHROME || typeof WebSocket === 'undefined', timeout: 180000 }, async () => {
  const server = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sparlings-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-sandbox', '--disable-gpu', '--no-first-run', '--mute-audio', '--window-size=390,844', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let ws;
  try {
    const port = await new Promise((res, rej) => { let buf = ''; const t = setTimeout(() => rej(new Error('Chrome did not start')), 30000);
      chrome.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//); if (m) { clearTimeout(t); res(+m[1]); } }); });
    let target; for (let i = 0; i < 50 && !target; i++) { target = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find(t => t.type === 'page'); if (!target) await sleep(100); }
    ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let id = 0; const waiting = new Map(), errors = [];
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); };
    const send = (method, params) => new Promise(res => { const k = ++id; waiting.set(k, res); ws.send(JSON.stringify({ id: k, method, params: params || {} })); });
    const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result.exceptionDetails) throw new Error(expr + ' -> ' + (r.result.exceptionDetails.exception ? r.result.exceptionDetails.exception.description : r.result.exceptionDetails.text)); return r.result.result.value; };
    const until = async (expr, ms, what) => { const t0 = Date.now(); for (;;) { let v = false; try { v = await ev(expr); } catch (e) {} if (v) return v; if (Date.now() - t0 > ms) throw new Error('timed out waiting for ' + (what || expr)); await sleep(200); } };
    const open = async () => { await until('typeof window.__dg === "object" && document.readyState === "complete"', 20000, 'the game to load');   // complete: the tracker script has run, so it cannot replace digi.track after the test has wrapped it
      await ev('(()=>{window.digi=window.digi||{};const o=digi.track;digi.track=function(e,p){__ev.push(e);if(o)return o.apply(this,arguments)};})()'); };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__DGTEST=true;window.__ev=[];' });
    await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + PAGE }); await open();

    // a teaching bout through the real finish path sends exactly one game_end
    await ev('__dg.end(true)');
    assert.strictEqual(await ev('__ev.filter(e=>e==="game_end").length'), 1, 'one game_end for one bout');
    assert.strictEqual(await ev('__dg.save().list.length'), 1, 'a creature was hatched');
    assert.strictEqual(await ev('__dg.save().list[0].bu'), 2, 'it hatches with two brain units');

    // teach, practise, and land on the result screen
    await ev('(()=>{__dg.teachAuto("boxer");__dg.home();})()');
    await ev('document.querySelector("#h-btns [data-act=practise]").click()');
    await until('__dg.view()==="result"', 90000, 'practice to finish');
    assert.ok(await ev('document.querySelector("#r-btns [data-act=rgo]")!==null'), 'the result screen offers Compete');

    // reload: the creature and its training are kept
    await send('Page.reload'); await sleep(300); await open();
    assert.strictEqual(await ev('__dg.view()'), 'home');
    assert.strictEqual(await ev('__dg.save().list.length'), 1);
    assert.ok(/Train/.test(await ev('document.querySelector("#h-btns").innerText')), 'Home offers Train');

    // compete: a ranked bout starts, ends through the real finish path, and sends one game_end
    await ev('document.querySelector("#h-btns [data-act=rank]").click()');
    await until('__dg.view()==="fight"', 5000, 'the ranked bout');
    await ev('__dg.end(true)');
    assert.strictEqual(await ev('__ev.filter(e=>e==="game_end").length'), 1, 'one game_end for the ranked bout');

    // a practice that cannot keep its chance is held, whole and in part: the brain it had is kept and the result says so (13 Dec 2026: the part-way step)
    await ev('(()=>{__dg.home();__dg.teachAuto("boxer");window.__n0=JSON.stringify(__dg.E.netToJSON(__dg.creature()));__dg.practiseNow(false,true,101);})()');
    assert.deepStrictEqual(await ev('(()=>{const p=__dg.pending();return [p.held,p.part,p.o1];})()'), [true, 0, 101], 'held at the chance it had');
    assert.strictEqual(await ev('JSON.stringify(__dg.E.netToJSON(__dg.creature()))===window.__n0'), true, 'the brain is the one it had');
    assert.ok(/Held its form/.test(await ev('document.querySelector("#r-info").innerText')), 'the result says it held its form');
    assert.ok(/Why:/.test(await ev('document.querySelector("#r-info").innerText')), 'and says why');
    // and one that can is never shown a lower chance
    await ev('(()=>{document.querySelector("#r-btns [data-act=rhome]").click();__dg.save().list[0].odds=null;__dg.teachAuto("boxer");__dg.practiseNow(false,true);})()');
    assert.ok(await ev('(()=>{const p=__dg.pending();return p.o0<=100&&p.o1>=p.o0&&(p.part===0||p.part===0.5||p.part===0.25);})()'), 'the chance does not fall');
    await ev('document.querySelector("#r-btns [data-act=rhome]").click()');
    // upgrades for good (13 Dec 2026): locked until the brain is full, then Focus and long practice are bought in the shop and stay with the creature
    await ev('(()=>{const s=__dg.save();s.coins=5000;__dg.home();document.querySelector("#s-home .hnav [data-act=shop]").click();})()');
    assert.strictEqual(await ev('document.querySelector("#sh-body [data-buy=focus]").disabled'), true, 'Focus waits for a full brain');
    for (let k = 0; k < 2; k++) await ev('document.querySelector("#sh-body [data-buy=brain]").click()');
    await ev('document.querySelector("#sh-body [data-buy=focus]").click()');
    await ev('document.querySelector("#sh-body [data-buy=practice]").click()');
    assert.deepStrictEqual(await ev('(()=>{const e=__dg.save().list[0],c=__dg.creature();return [e.bu,e.fo,e.pr,c.fo,c.cfg.evoGens,__dg.save().coins];})()'), [4, 1, 15, 1, 15, 5000 - 300 - 500 - 400 - 400], 'bought, applied and paid for');
    assert.strictEqual(await ev('__dg.chParse(__dg.chCode()).focus'), 1, 'a challenge code carries Focus');
    await send('Page.reload'); await sleep(300); await open();
    assert.deepStrictEqual(await ev('(()=>{const c=__dg.creature();return [c.fo,c.cfg.evoGens];})()'), [1, 15], 'kept after a reload');
    // every screen steps back to the yard
    for (const sel of ['#s-home .mechip', '#s-home .hnav [data-act=shop]', '#s-home [data-act=cups]', '#h-btns [data-act=drill]']) {
      await ev('(()=>{__dg.home();document.querySelector(' + JSON.stringify(sel) + ').click();})()');
      assert.notStrictEqual(await ev('__dg.view()'), 'home', sel + ' opens a screen');
      await ev('history.back()'); await until('__dg.view()==="home"', 3000, 'back from ' + sel);
    }
    // finishing the league (a first win on the last rung) unlocks the next egg free, once (Alec, 13 Dec 2026)
    await ev('(()=>{const s=__dg.save();s.list[0].rung=11;s.eggs=["sp1"];__dg.home();document.querySelector("#h-btns [data-act=rank]").click();})()');
    await ev('window.__ge0=__ev.filter(e=>e==="game_end").length');   // counted from here: a reload earlier in the test starts the list again
    await until('__dg.view()==="fight"', 5000, 'the last ranked bout');
    // the rival is knocked out on the next tick, so the bout ends through the ranked path (poked until it ends: one poke could land before the bout's world was live, and the test then waited on a whole bout)
    await until('(()=>{const f=__dg.fight();if(f&&f.w&&!f.w.over)f.w.f[0].hp=-1;return __ev.filter(e=>e==="game_end").length===window.__ge0+1;})()', 20000, 'the last ranked bout to end');
    assert.deepStrictEqual(await ev('__dg.save().eggs'), ['sp1', 'sp2'], 'Dorbel is unlocked for finishing the league with an Ombly');
    assert.ok(await ev('__ev.includes("egg_free")'), 'egg_free is tracked');
    assert.ok(await ev('document.getElementById("w-egg")!==null'), 'the reward shows the free egg');
    await ev('__dg.home()');
    // a challenge code survives the round trip, a bad one is refused, and the challenge page opens and steps back
    const code = await ev('__dg.chCode()');
    assert.strictEqual(await ev('__dg.chParse(' + JSON.stringify(code) + ').sp'), await ev('__dg.save().list[0].sp'), 'the code carries the creature');
    assert.strictEqual(await ev('__dg.chParse("not.acode")'), null, 'a bad code is refused');
    assert.strictEqual(await ev('__dg.chParse(' + JSON.stringify(code.slice(0, -6)) + ')'), null, 'a cut-off code is refused');
    await ev('(()=>{__dg.chTake(' + JSON.stringify(code) + ');__dg.home();document.querySelector("#h-btns [data-act=ch-open]").click();})()');
    assert.strictEqual(await ev('__dg.view()'), 'ch', 'the challenge page opens');
    await ev('history.back()'); await until('__dg.view()==="home"', 3000, 'back from the challenge page');
    // breeding: two cup winners, pay, and the paid egg is kept if the hatch is backed out of
    await ev('(()=>{var s=__dg.save();s.list[0].cups=[1,0,0];__dg.hatch("sp3","water","Two");s=__dg.save();s.list[1].cups=[1,0,0];__dg.coins(1000);__dg.home();})()');
    await ev('document.querySelector("#s-home .hnav [data-act=shop]").click()');
    await ev('document.querySelector("#sh-body [data-act=breed]").click()');
    assert.strictEqual(await ev('__dg.view()'), 'breed');
    await ev('document.querySelector("#br-body [data-bp=\\"0\\"]").click()'); await ev('document.querySelector("#br-body [data-bp=\\"1\\"]").click()');
    await ev('document.querySelector("#br-body [data-act=breed-pay]").click()');
    assert.strictEqual(await ev('__dg.cross().gen'), 2, 'the egg is second generation');
    assert.strictEqual(await ev('__dg.coins()'), 0, 'breeding costs 1,000 coins');
    assert.strictEqual(await ev('__dg.view()'), 'hatch');
    await ev('history.back()'); await until('__dg.view()==="home"', 3000, 'back from hatching the bred egg');
    assert.ok(await ev('__dg.cross()!==null'), 'the paid egg is still there');
    assert.deepStrictEqual(errors, [], 'no page errors');
  } finally {
    try { if (ws) ws.close(); } catch (e) {}
    chrome.kill('SIGKILL'); server.close(); await sleep(200); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
  }
});
