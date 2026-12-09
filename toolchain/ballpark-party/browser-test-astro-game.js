// Run as browser-test.js (see its header).
// Astro Drop itself: ordinary play still works and saves; framed with ?versus (as Noodle TV frames it) it plays a timed seeded run and saves nothing.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),fs=require('fs'),os=require('os');
const path=require('path'),ROOT=path.resolve(__dirname,'../..'),PORT=8143,BASE='http://localhost:'+PORT+'/reports/2026-11-04-arcade-astro-drop.html';
const SHOTS=fs.mkdtempSync(require('path').join(os.tmpdir(),'astro-game-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const ctx=await br.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await ctx.addInitScript('window.__DGTEST=true');
 const posts=[];await ctx.route(/supabase\.co/,r=>{posts.push(r.request().postData()||'');r.fulfill({status:200,body:'{}'})});
 const p=await ctx.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});
 // 1. ordinary play
 await p.goto(BASE);await sleep(1200);
 ok(await p.evaluate(()=>!document.getElementById('home').hidden&&__dg.state().state==='home'),'opened normally: the home screen');
 await p.tap('#play');await sleep(600);let st=await p.evaluate(()=>__dg.state());ok(st.state==='play'&&st.mode==='free','Play starts a free run');
 for(let i=0;i<6;i++){await p.touchscreen.tap(60+i*50,300);await sleep(450)}st=await p.evaluate(()=>__dg.state());ok(st.n>=7,'drops land ('+st.n+' objects)');
 await p.evaluate(()=>__dg.end(true));await sleep(3500);st=await p.evaluate(()=>__dg.state());
 const sv=await p.evaluate(()=>JSON.parse(localStorage.getItem('digi-astro-drop-v1')));ok(sv&&sv.runs===1,'the run is saved (runs '+(sv&&sv.runs)+')');
 await p.screenshot({path:SHOTS+'/astro-end.png'});
 // 2. framed with ?versus
 const before=await p.evaluate(()=>localStorage.getItem('digi-astro-drop-v1'));
 await p.goto('http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html?x');await sleep(300);
 await p.evaluate(u=>{document.body.innerHTML='<iframe id="f" src="'+u+'?versus" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>';window.msgs=[];addEventListener('message',e=>{if(e.data&&e.data.ad)window.msgs.push(e.data)})},BASE);
 await sleep(1800);ok(await p.evaluate(()=>msgs.some(m=>m.k==='ready')),'framed: the game says it is ready');
 const fr=p.frames().find(f=>/versus/.test(f.url()));
 ok(await fr.evaluate(()=>document.getElementById('home').hidden&&document.getElementById('hud').hidden),'no home screen in the frame');
 await p.evaluate(()=>document.getElementById('f').contentWindow.postMessage({ad:'go',seed:12345,secs:6,snd:0,vib:0},location.origin));await sleep(500);
 st=await fr.evaluate(()=>__dg.state());ok(st.state==='play'&&st.mode==='vs','go starts a versus run');const first=[st.cur,st.nxt];
 ok(await fr.evaluate(()=>document.getElementById('best').textContent)==='0:06'||await fr.evaluate(()=>document.getElementById('best').textContent)==='0:05','the clock shows where Best was');
 for(let i=0;i<6;i++){await p.touchscreen.tap(60+i*50,300);await sleep(420)}await p.screenshot({path:SHOTS+'/astro-vs.png'});
 await sleep(4200);const ms=await p.evaluate(()=>msgs);const ticks=ms.filter(m=>m.k==='tick'),end=ms.find(m=>m.k==='end');
 ok(ticks.length>=8&&ticks.some(t=>t.b.length>=28&&t.b.length%4===0),'ticks arrive about every 0.4 s with the objects ('+ticks.length+')');
 ok(end&&typeof end.sc==='number'&&end.top>=0,'time up: the final score is reported ('+(end&&end.sc)+')');
 st=await fr.evaluate(()=>__dg.state());ok(st.state==='vsdone','and the field stops');
 ok(await p.evaluate(()=>localStorage.getItem('digi-astro-drop-v1'))===before,'nothing was saved from the frame');
 // same seed, same drops
 await p.evaluate(()=>{window.msgs=[];document.getElementById('f').contentWindow.postMessage({ad:'go',seed:12345,secs:30,snd:0,vib:0,base:400},location.origin)});await sleep(400);
 st=await fr.evaluate(()=>__dg.state());ok(st.cur===first[0]&&st.nxt===first[1]&&st.score===400,'the same seed gives the same drops; a rejoining player keeps their score');
 // a drop budget: taps beyond it do nothing, and the run ends once the field has settled
 await p.evaluate(()=>{window.msgs=[];document.getElementById('f').contentWindow.postMessage({ad:'go',seed:777,secs:30,drops:3,snd:0,vib:0},location.origin)});await sleep(500);
 for(let i=0;i<6;i++){await p.touchscreen.tap(60+i*50,300);await sleep(420)}st=await fr.evaluate(()=>__dg.state());ok(st.n<=10&&/0 to drop/.test(await fr.evaluate(()=>document.getElementById('best').textContent)),'three drops allowed: six taps drop three objects');
 await sleep(3200);st=await fr.evaluate(()=>__dg.state());ok(st.state==='vsdone'&&(await p.evaluate(()=>msgs)).some(m=>m.k==='end'&&m.dl===0),'and the run ends by itself once they have settled, well before the clock');
 await p.evaluate(()=>{window.msgs=[];document.getElementById('f').contentWindow.postMessage({ad:'go',seed:12345,secs:30,snd:0,vib:0,base:400},location.origin)});await sleep(400);
 // overflow clears the field and play goes on
 await fr.evaluate(()=>{for(let i=0;i<9;i++)__dg.fill()});await sleep(6500);st=await fr.evaluate(()=>__dg.state());
 ok(st.state==='play','after an overflow the run goes on ('+st.n+' objects left)');await p.screenshot({path:SHOTS+'/astro-vs-spill.png'});
 await p.evaluate(()=>document.getElementById('f').contentWindow.postMessage({ad:'stop'},location.origin));await sleep(300);
 ok((await p.evaluate(()=>msgs)).some(m=>m.k==='end'&&m.sp>=1),'stop ends the run early and reports it, overflow counted');
 const views=posts.filter(b=>/astro-drop/.test(b)&&/page_view|game_/.test(b));console.log('tracker posts seen:',posts.length);
 await br.close();relay.kill();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
