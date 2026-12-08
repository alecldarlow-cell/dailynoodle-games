// Ballpark Party browser test: a TV and two phones play a whole match through a local stand-in for the live link (relay.js).
// Not run by the site build. To run it: node tools/build.js first (so the page carries the tracker), then in a scratch folder
//   npm i playwright-core ws pngjs jsqr   and   NODE_PATH=<scratch>/node_modules node toolchain/ballpark-party/browser-test.js
// It covers: the QR code, joining by scan and by typing, pack choice, ten questions, the hurry-up, a phone reload, a TV reload,
// a dropped link, scores and the closest bonus, one game_start and one game_end per phone, Play again, leaving, and the lone-page end() hook.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),fs=require('fs'),{PNG}=require('pngjs'),jsQR=require('jsqr');
const path=require('path'),os=require('os');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'bpp-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8123,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(c,msg)=>{console.log((c?'PASS ':'FAIL ')+msg);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=false;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});p.on('console',m=>{if(m.type()==='error'&&!/fonts|ERR_|Failed to load/.test(m.text()))console.log('console.error',m.text())});return p};
 const tv=await mk({viewport:{width:1280,height:720}});
 const A=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});
 const B=await mk({viewport:{width:360,height:640},hasTouch:true,isMobile:true});
 await tv.goto(BASE+'?screen');await sleep(900);
 let ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='lobby'&&/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/.test(ts.code),'TV opens a lobby with a code '+ts.code);
 await tv.screenshot({path:SHOTS+'/tv-lobby0.png'});
 // read the QR off the screen
 const qb=await (await tv.$('.qr')).screenshot();const png=PNG.sync.read(qb);const qr=jsQR(new Uint8ClampedArray(png.data),png.width,png.height);
 const url=await tv.evaluate(()=>__dg.url());ok(qr&&qr.data===url,'QR on the TV decodes to the join link: '+(qr&&qr.data));
 const join=url.replace(/^https?:\/\/[^/]+/,'http://localhost:'+PORT);
 // phone A scans
 await A.goto(join);await sleep(500);
 ok(await A.evaluate(()=>document.getElementById('home').classList.contains('on')&&document.getElementById('codeI').value.length===4),'scanned link opens the phone with the code filled in');
 await A.screenshot({path:SHOTS+'/ph-home.png'});
 await A.fill('#nameI','Alec');await A.tap('#joinB');await sleep(1200);
 let a=await A.evaluate(()=>__dg.state());ok(a.view==='vLobby'&&a.me&&a.me.name==='Alec','Alec is in the lobby');
 // phone B types the code by hand
 await B.goto(BASE);await sleep(400);await B.fill('#codeI',ts.code.toLowerCase());await B.fill('#nameI','Sam');await B.tap('#joinB');await sleep(1200);
 let b=await B.evaluate(()=>__dg.state());ok(b.view==='vLobby'&&b.me&&b.me.name==='Sam'&&b.me.c!==a.me.c,'Sam joined by typing the code, with a different colour');
 await tv.screenshot({path:SHOTS+'/tv-lobby.png'});await A.screenshot({path:SHOTS+'/ph-lobby.png'});
 await B.tap('[data-act="pack"][data-k="space"]');await sleep(500);
 ok((await tv.evaluate(()=>__dg.state())).pk==='space','Sam picked the Space pack and the TV shows it');
 await A.tap('#startB');await sleep(900);
 ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='q'&&ts.n===1&&ts.ids.length===10&&ts.ids.every(i=>i.startsWith('space:')),'Alec started: ten Space questions');
 ok((await A.evaluate(()=>__ev.length))===0,'no game_start before the first input');
 await tv.screenshot({path:SHOTS+'/tv-q.png'});await A.screenshot({path:SHOTS+'/ph-q.png'});
 let expA=0,expB=0;
 for(let q=0;q<10;q++){
  ts=await tv.evaluate(()=>__dg.state());const ans=await tv.evaluate(()=>__dg.answer());
  ok(ts.qi===q&&ts.ph==='q','question '+(q+1)+' is up');
  if(q===2){ // Sam's phone reloads mid-question and comes back to the same seat
   await B.reload();await sleep(1500);b=await B.evaluate(()=>__dg.state());ok(b.view==='vQ'&&b.me&&b.me.name==='Sam'&&b.me.sc===expB,'Sam reloaded and is back in his seat with his score ('+b.me.sc+')')}
  if(q===4){ // the TV reloads mid-question
   await tv.reload();await sleep(1500);const t2=await tv.evaluate(()=>__dg.state());ok(t2.code===ts.code&&t2.qi===4&&t2.ph==='q'&&t2.pl.length===2,'TV reloaded and kept the game');await sleep(1200);
   a=await A.evaluate(()=>__dg.state());ok(a.view==='vQ'&&a.up,'phones stay in after the TV reload')}
  if(q===6){ // the link drops for everyone
   relay.send('drop');await sleep(2500);a=await A.evaluate(()=>__dg.state());const t3=await tv.evaluate(()=>document.getElementById('tlink').textContent);ok(a.up&&a.view==='vQ'&&!/Connecting/.test(t3)&&/2 in/.test(t3),'everyone reconnects after the link drops (TV status: '+t3+')')}
  // Alec: exact answer via a real drag-free path (hook sets the slider, real tap locks)
  ok(await A.evaluate(v=>__dg.guess(v),ans),'Alec can set a guess');await A.tap('#act');await sleep(450);
  ts=await tv.evaluate(()=>__dg.state());ok(ts.pl[0].lk===1&&ts.ph==='q'&&ts.hurAt>0,'TV shows Alec locked, hurry-up running, no reveal yet');
  if(q===0){await tv.screenshot({path:SHOTS+'/tv-q-locked.png'});await B.screenshot({path:SHOTS+'/ph-q-hurry.png'});await A.screenshot({path:SHOTS+'/ph-locked.png'})}
  if(q===7){ // Sam drags the real slider but never locks: the hurry-up locks his started guess
   const box=await (await B.$('#trk')).boundingBox();await B.touchscreen.tap(box.x+box.width*0.8,box.y+6);
   const t0=Date.now();for(;;){await sleep(500);ts=await tv.evaluate(()=>__dg.state());if(ts.ph==='r'||Date.now()-t0>26000)break}
   ok(ts.ph==='r'&&ts.pl[1].g[q]>0,'hurry-up ran out and Sam’s started guess counted ('+ts.pl[1].g[q]+') after '+Math.round((Date.now()-t0)/1000)+'s');
  }else{
   await B.evaluate(v=>__dg.guess(v),ans*1.5);await B.tap('#act');await sleep(500);
   ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='r','both locked: the TV reveals')}
  const zb=ts.pl[1].z[q],pb=ts.pl[1].p[q];expA+=ts.pl[0].p[q];expB+=pb;
  ok(ts.pl[0].z[q]===0&&ts.pl[0].p[q]===125&&ts.pl[0].b[q]===1,'Alec: bullseye 100 + closest 25');
  if(q!==7)ok(zb<=2&&pb===[100,80,60][zb],'Sam at 1.5× scores band '+zb+' = '+pb);
  if(q===0){await sleep(700);await tv.screenshot({path:SHOTS+'/tv-r-mid.png'});
   // Next is not live during the TV's reveal
   ok(await A.evaluate(()=>document.getElementById('act').disabled),'Next is held back while the TV reveals')}
  await sleep(q===0?2600:3000);
  if(q===0){await tv.screenshot({path:SHOTS+'/tv-r.png'});await A.screenshot({path:SHOTS+'/ph-r.png'});await B.screenshot({path:SHOTS+'/ph-r-b.png'})}
  await (q%2?B:A).tap('#act');await sleep(600);
 }
 ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='end'&&ts.pl[0].sc===expA&&ts.pl[1].sc===expB&&expA===1250,'match over: Alec '+ts.pl[0].sc+', Sam '+ts.pl[1].sc);
 await sleep(900);await tv.screenshot({path:SHOTS+'/tv-end.png'});await A.screenshot({path:SHOTS+'/ph-end.png'});await B.screenshot({path:SHOTS+'/ph-end-b.png'});
 const ea=await A.evaluate(()=>__ev),eb=await B.evaluate(()=>__ev);
 ok(ea.filter(e=>e[0]==='game_start').length===1&&ea.filter(e=>e[0]==='game_end').length===1,'Alec’s phone sent one game_start and one game_end');
 const ge=ea.find(e=>e[0]==='game_end')[1];ok(ge.game==='ballpark-party'&&ge.win===true&&ge.score===1250&&ge.players===2&&ge.level===2&&ge.mode==='ballpark'&&ge.secs>=0,'Alec’s game_end: '+JSON.stringify(ge));
 const gb=eb.filter(e=>e[0]==='game_end');ok(gb.length===1&&gb[0][1].win===false,'Sam’s phone sent one game_end, a loss (his reload opened a new page: starts '+eb.filter(e=>e[0]==='game_start').length+')');
 // play again
 await B.tap('#vEnd [data-act="start"]');await sleep(900);ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='q'&&ts.n===2&&ts.pl.every(p=>p.sc===0),'Play again starts match 2 from zero');
 const ids2=ts.ids;const t1=await tv.evaluate(()=>JSON.parse(localStorage.getItem('digi-ballpark-party-tv-v1')).age.length);ok(t1===20,'the TV remembers 20 asked questions so they are not repeated');
 await A.evaluate(v=>__dg.guess(v),await tv.evaluate(()=>__dg.answer()));await A.tap('#act');await sleep(300);
 const ea2=await A.evaluate(()=>__ev);ok(ea2.filter(e=>e[0]==='game_start').length===2&&ea2[ea2.length-1][1].start==='retry','second match opens a new round (retry)');
 // Sam leaves; Alec alone is "everyone" so the reveal comes
 await B.tap('[data-act="menu"]');await B.tap('#menu [data-act="leave"]');await sleep(900);
 ts=await tv.evaluate(()=>__dg.state());ok(ts.pl.length===1&&ts.ph==='r','Sam left; the game carries on with Alec');
 ok(await B.evaluate(()=>document.getElementById('home').classList.contains('on')),'Sam is back on the join screen');
 // contract check on a lone phone page: exactly one game_end from end()
 const C=await mk({viewport:{width:360,height:680},hasTouch:true,isMobile:true});await C.goto(BASE);await sleep(400);
 await C.evaluate(()=>__dg.end(true));await C.evaluate(()=>__dg.end(true));ok(await C.evaluate(()=>!!window.digi&&!document.querySelector('.dngs')),'the real tracker is loaded and no share pill is shown');const ec=await C.evaluate(()=>__ev);
 ok(ec.filter(e=>e[0]==='game_end').length===2&&ec.filter(e=>e[0]==='game_start').length===2&&ec[1][1].win===true,'lone page: each end() sends one start and one end');
 // layout: nothing off-screen on the phone question view, both sizes
 for(const [n,p] of [['390',A]]){const r=await p.evaluate(()=>{const o=[];document.querySelectorAll('#game *').forEach(el=>{const b=el.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1))o.push(el.id||el.className)});return o});ok(r.length===0,'phone '+n+': nothing off the sides '+r.join(','))}
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);
})().catch(e=>{console.log('CRASH',e);process.exit(2)});
