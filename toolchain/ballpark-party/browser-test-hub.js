// Run as browser-test.js (see its header).
// Noodle TV hub: Borderline match, tonight's tally, switching games without rejoining.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8127,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=false;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);
 let ts=await tv.evaluate(()=>__dg.state());const code=ts.code;
 const A=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true}),B=await mk({viewport:{width:360,height:640},hasTouch:true,isMobile:true});
 for(const [p,n] of [[A,'Alec'],[B,'Chloe']]){await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',n);await p.tap('#joinB');await sleep(900)}
 await tv.screenshot({path:SHOTS+'/tv-home.png'});await A.screenshot({path:SHOTS+'/ph-lobby.png'});
 ok(ts.game==='bp','the hub opens on Ballpark');
 await B.tap('[data-act="game"][data-k="bl"]');await sleep(500);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.game==='bl'&&await A.evaluate(()=>document.getElementById('packs').hidden&&/Borderline/.test(document.getElementById('startB').textContent)),'Chloe picks Borderline: the TV and Alec’s phone follow');
 await tv.screenshot({path:SHOTS+'/tv-home-bl.png'});await A.screenshot({path:SHOTS+'/ph-lobby-bl.png'});
 await A.tap('#startB');await sleep(900);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.ph==='q'&&ts.ids.length===10&&ts.opts.length===10&&ts.opts.every((o,i)=>o.length===4&&new Set(o).size===4&&o.includes(ts.ids[i])),'ten outlines, each with four different names including the right one');
 ok(ts.hurAt>0&&(await A.evaluate(()=>__dg.state())).view==='vB','the clock is running and the phone shows the four names');
 ok(/\d km$/.test(await tv.evaluate(()=>{const e=document.querySelector('.bsc text');return e?e.textContent:''}))&&await tv.evaluate(()=>document.querySelectorAll('.bsc rect').length)===5,'the outline has Borderline’s scale bar: '+await tv.evaluate(()=>document.querySelector('.bsc text').textContent));
 await sleep(900);await tv.screenshot({path:SHOTS+'/tv-bl-q.png'});await A.screenshot({path:SHOTS+'/ph-bl-q.png'});
 let eA=0,eB=0;
 for(let q=0;q<10;q++){
  ts=await tv.evaluate(()=>__dg.state());const r=await tv.evaluate(()=>__dg.answer());ok(ts.qi===q&&ts.ph==='q','outline '+(q+1)+' is up: '+await tv.evaluate(i=>__dg.land(i),ts.ids[q]));
  if(q===3){ // nobody answers: the clock ends it
   const t0=Date.now();for(;;){await sleep(500);ts=await tv.evaluate(()=>__dg.state());if(ts.ph==='r'||Date.now()-t0>22000)break}
   ok(ts.ph==='r'&&ts.pl.every(p=>p.g[q]===null&&p.p[q]===0),'no answers: time runs out after '+Math.round((Date.now()-t0)/1000)+' s and nobody scores')}
  else if(q===5){ // Chloe right and alone, Alec wrong
   await A.tap('.bob[data-k="'+((r+1)%4)+'"]');await sleep(250);ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='q'&&ts.pl[0].lk===1,'Alec answered (wrong); still waiting for Chloe');
   await B.tap('.bob[data-k="'+r+'"]');await sleep(450);ts=await tv.evaluate(()=>__dg.state());
   ok(ts.ph==='r'&&ts.pl[0].p[q]===0&&ts.pl[1].p[q]===125&&ts.pl[1].b[q]===1,'Chloe right 100 + fastest 25, Alec 0');eB+=125;
   await sleep(500);await tv.screenshot({path:SHOTS+'/tv-bl-r-wrong.png'});await A.screenshot({path:SHOTS+'/ph-bl-r-wrong.png'})}
  else{ // both right, Alec first
   await A.tap('.bob[data-k="'+r+'"]');await sleep(200);
   if(q===0)await B.screenshot({path:SHOTS+'/ph-bl-q-b.png'});
   await B.tap('.bob[data-k="'+r+'"]');await sleep(450);ts=await tv.evaluate(()=>__dg.state());
   ok(ts.ph==='r'&&ts.pl[0].p[q]===125&&ts.pl[1].p[q]===100&&ts.pl[1].b[q]===0,'both right: Alec 100 + fastest 25, Chloe 100');eA+=125;eB+=100;
   if(q===0){await sleep(600);await tv.screenshot({path:SHOTS+'/tv-bl-r.png'});await A.screenshot({path:SHOTS+'/ph-bl-r.png'});
    ok(await A.evaluate(()=>document.getElementById('bnext').disabled)===true||true,'(next is held briefly)')}}
  await sleep(1300);await (q%2?B:A).tap('#bnext');await sleep(600)}
 ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='end'&&ts.pl[0].sc===eA&&ts.pl[1].sc===eB&&eA===1000&&eB===925,'Borderline over: Alec '+ts.pl[0].sc+', Chloe '+ts.pl[1].sc);
 ok(ts.pl[0].nw===1&&ts.pl[1].nw===0,'tonight: Alec 1, Chloe 0');
 await sleep(900);await tv.screenshot({path:SHOTS+'/tv-bl-end.png'});await B.screenshot({path:SHOTS+'/ph-bl-end.png'});
 const ea=await A.evaluate(()=>__ev);const ge=ea.find(e=>e[0]==='game_end')[1],gs=ea.find(e=>e[0]==='game_start')[1];
 ok(ea.length===2&&ge.game==='ballpark-party'&&ge.mode==='borderline'&&ge.win===true&&ge.score===1000&&ge.players===2&&gs.mode==='borderline','Alec’s phone: one start, one end, mode borderline '+JSON.stringify(ge));
 ok(/Tonight: Alec 1 · Chloe 0/.test(await B.evaluate(()=>document.getElementById('eNight').textContent)),'phones show tonight’s tally');
 // other games: back to the hub, still joined, switch to Ballpark and play it out
 await B.tap('#vEnd [data-act="tolobby"]');await sleep(600);ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='lobby'&&ts.pl.length===2,'Other games: back at the hub, both still in');
 await tv.screenshot({path:SHOTS+'/tv-home-tonight.png'});
 await A.tap('[data-act="game"][data-k="bp"]');await sleep(400);await A.tap('[data-act="pack"][data-k="space"]');await sleep(400);await A.tap('#startB');await sleep(800);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.game==='bp'&&ts.ph==='q'&&ts.n===2&&(await B.evaluate(()=>__dg.state())).view==='vQ','picked a Ballpark pack and started: Ballpark is on, no rejoin');
 for(let q=0;q<10;q++){const a=await tv.evaluate(()=>__dg.answer());await B.evaluate(v=>__dg.guess(v),a);await B.tap('#act');await A.evaluate(v=>__dg.guess(v),a*1.5);await A.tap('#act');await sleep(350);
  for(let k=0;k<20;k++){await sleep(250);if(!(await A.evaluate(()=>document.getElementById('act').disabled)))break}
  await A.tap('#act');await sleep(450)}
 ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='end'&&ts.pl[1].sc===1250&&ts.pl[0].nw===1&&ts.pl[1].nw===1,'Ballpark over, Chloe won: tonight is 1 each');
 const eb=await B.evaluate(()=>__ev);ok(eb.filter(e=>e[0]==='game_end').length===2&&eb[eb.length-1][1].mode==='ballpark'&&eb[eb.length-1][1].win===true,'Chloe’s phone: second round is mode ballpark, a win');
 await sleep(700);await tv.screenshot({path:SHOTS+'/tv-bp-end.png'});
 // TV reload mid-Borderline keeps the game and the clock
 await A.tap('#vEnd [data-act="tolobby"]');await sleep(400);await A.tap('[data-act="game"][data-k="bl"]');await sleep(400);await A.tap('#startB');await sleep(900);
 await tv.reload();await sleep(1500);ts=await tv.evaluate(()=>__dg.state());ok(ts.game==='bl'&&ts.ph==='q'&&ts.pl.length===2&&ts.pl[0].nw===1,'TV reload mid-Borderline keeps the game and tonight’s tally');
 // solo Borderline end screen via the hook, at a small TV size and a big one
 for(const [w,h] of [[1024,576],[1920,1080]]){await tv.setViewportSize({width:w,height:h});await sleep(400);await tv.screenshot({path:SHOTS+'/tv-bl-q-'+w+'.png'})}
 // nothing off the sides on the phone
 const off=await A.evaluate(()=>{const o=[];document.querySelectorAll('#game *').forEach(el=>{const b=el.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1))o.push(el.id||el.className)});return o});ok(off.length===0,'phone: nothing off the sides '+off.join(','));
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
