// Run as browser-test.js (see its header).
// Astro Drop Versus on Noodle TV: the real Astro Drop framed on each phone, timed rounds on the TV's seed, every field drawn small on the TV.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-astro-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8144,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html',AT=12000,AD=6;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=false;window.__DGAT=${AT};window.__DGAD=${AD};window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const phone=async n=>{const p=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',n);await p.tap('#joinB');await sleep(800);return p};
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);
 const T=()=>tv.evaluate(()=>__dg.state());let ts=await T();const code=ts.code;
 const A=await phone('Alec'),B=await phone('Chloe');
 const fr=p=>p.frames().find(f=>/astro-drop\.html\?versus/.test(f.url())),G=p=>fr(p).evaluate(()=>__dg.state());
 const drops=async(p,xs)=>{for(const x of xs){await p.touchscreen.tap(x,330);await sleep(380)}};
 const savedBefore=await A.evaluate(()=>localStorage.getItem('digi-astro-drop-v1'));
 ok(await tv.evaluate(()=>/Astro Drop/.test(document.getElementById('tmain').textContent)),'the TV’s home screen lists Astro Drop');
 await A.tap('[data-act="game"][data-k="ad"]');await sleep(700);ts=await T();
 ok(ts.game==='ad'&&await A.evaluate(()=>/Start · Astro Drop/.test(document.getElementById('startB').textContent)&&/6 objects to drop in 90 seconds/.test(document.getElementById('lobSub').textContent)),'a phone picks Astro Drop');
 await sleep(900);ok(!!fr(A)&&await A.evaluate(()=>!document.getElementById('adlay').classList.contains('on')),'the game is loaded behind the lobby, out of sight');
 await A.screenshot({path:SHOTS+'/ph-lobby.png'});await tv.screenshot({path:SHOTS+'/tv-home.png'});
 await A.tap('#startB');await sleep(900);ts=await T();
 ok(ts.ph==='q'&&ts.ids.length===3&&ts.tot===AT&&new Set(ts.ids).size===3,'a match is three rounds, each on its own seed');
 ok(await tv.evaluate(()=>/^[1-4]$/.test(document.getElementById('aclk').textContent)&&document.querySelectorAll('.acard').length===2)&&await A.evaluate(()=>/^[1-4]$/.test(document.getElementById('aleadN').textContent)&&!document.getElementById('adlay').classList.contains('on')),'a count-in on the TV and the phones, with a card for each player');
 await tv.screenshot({path:SHOTS+'/tv-lead.png'});await A.screenshot({path:SHOTS+'/ph-lead.png'});
 await sleep(3300);let ga=await G(A),gb=await G(B);
 ok(ga.state==='play'&&ga.mode==='vs'&&gb.state==='play'&&await A.evaluate(()=>document.getElementById('adlay').classList.contains('on')),'then Astro Drop itself, full screen on each phone');
 ok(ga.cur===gb.cur&&ga.nxt===gb.nxt,'both phones are given the same objects ('+ga.cur+', then '+ga.nxt+')');
 ok(/ · 6 to drop$/.test(await fr(A).evaluate(()=>document.getElementById('best').textContent)),'the game shows the clock and how many objects are left to drop');
 await Promise.all([drops(A,[60,120,200,280,330,90,180,250]),drops(B,[200,200])]);await sleep(700);
 ga=await G(A);gb=await G(B);let av=await tv.evaluate(()=>__dg.ad());ts=await T();
 ok(ga.n<=7+6&&/ · 0 to drop$/.test(await fr(A).evaluate(()=>document.getElementById('best').textContent))&&/ · 4 to drop$/.test(await fr(B).evaluate(()=>document.getElementById('best').textContent)),'Alec tapped eight times but only his six objects fell; Chloe has four left');
 const ia=ts.pl[0].id,ib=ts.pl[1].id,va=av.find(x=>x.id===ia),vb=av.find(x=>x.id===ib);
 ok(await tv.evaluate(()=>__dg.adart())>=2,'the TV draws the fields in Astro Drop’s own art ('+await tv.evaluate(()=>__dg.adart())+' sprites made)');await tv.screenshot({path:SHOTS+'/tv-art.png'});
 ok(va&&vb&&va.n>=2&&vb.n>=2&&Math.abs(va.sc-ga.score)<=120,'the TV has both fields ('+(va&&va.n)+' and '+(vb&&vb.n)+' objects) and Alec’s score as it climbs ('+(va&&va.sc)+')');
 const ink=await tv.evaluate(()=>[].map.call(document.querySelectorAll('.acard canvas'),cv=>{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>200)n++;return n}));
 ok(ink.length===2&&ink.every(n=>n>300),'and draws them ('+ink.join(', ')+' solid pixels)');
 ok(await tv.evaluate(()=>/^0:0\d$/.test(document.getElementById('aclk').textContent)&&/4 to drop/.test(document.querySelectorAll('.acard .aft')[1].textContent)),'the clock runs on the TV, which shows how many each has left');
 await tv.screenshot({path:SHOTS+'/tv-play.png'});await B.screenshot({path:SHOTS+'/ph-play.png'});
 await sleep(2600);ga=await G(A);ts=await T();ok(ga.state==='vsdone'&&ts.ph==='q'&&ts.pl[0].lk===1&&ts.pl[1].lk===0&&await A.evaluate(()=>!document.getElementById('adlay').classList.contains('on')&&/All dropped/.test(document.getElementById('aleadT').textContent))&&await tv.evaluate(()=>/All dropped/.test(document.querySelector('.acard .aft').textContent)),'Alec’s field settles and his round is over early; he waits for Chloe');
 await A.screenshot({path:SHOTS+'/ph-done.png'});
 for(let k=0;k<60;k++){await sleep(250);ts=await T();if(ts.ph==='r')break}
 ga=await G(A);gb=await G(B);
 ok(ts.ph==='r'&&ts.pl[0].p[0]===Math.round(ga.score)&&ts.pl[1].p[0]===Math.round(gb.score)&&gb.state==='vsdone','time: each phone’s own Astro Drop score is the round’s score ('+ts.pl[0].p[0]+' to '+ts.pl[1].p[0]+')');
 await sleep(500);
 ok(await tv.evaluate(()=>document.getElementById('aclk').textContent==='Time!'&&document.querySelectorAll('.acard.win').length>=1&&/Biggest: |No merges/.test(document.querySelector('.acard .aft').textContent)),'the TV names the round’s winner and each player’s biggest object');
 ok(await A.evaluate(()=>!document.getElementById('adlay').classList.contains('on')&&!document.getElementById('afb').hidden&&document.querySelectorAll('#ares li').length===2&&!document.getElementById('anext').hidden&&document.getElementById('anext').textContent==='Next round'),'the phone goes back to Noodle TV with the round’s scores and Next round');
 await tv.screenshot({path:SHOTS+'/tv-reveal.png'});await A.screenshot({path:SHOTS+'/ph-reveal.png'});
 const r1=[ts.pl[0].p[0],ts.pl[1].p[0]];
 // round 2: nobody drops anything; Chloe reloads her phone half way
 await sleep(1300);await A.tap('#anext');await sleep(4300);ga=await G(A);ts=await T();
 ok(ts.qi===1&&ts.ph==='q'&&ga.state==='play'&&ga.score===0,'round 2 starts from an empty score on a fresh field');
 await drops(B,[200,200,200,210]);await sleep(900);gb=await G(B);const mid=Math.round(gb.score);
 await B.reload();await sleep(3000);gb=await G(B).catch(()=>null);
 console.log('   after reload:',gb&&gb.score,await fr(B).evaluate(()=>document.getElementById('best').textContent));ok(gb&&gb.state==='play'&&gb.mode==='vs'&&gb.score>0&&gb.score>=mid-150&&/ · 2 to drop$/.test(await fr(B).evaluate(()=>document.getElementById('best').textContent)),'Chloe reloads mid-round: she is back in the round with her score ('+mid+' before, '+(gb&&Math.round(gb.score))+' after) and the two drops she had left');
 for(let k=0;k<60;k++){await sleep(250);ts=await T();if(ts.ph==='r')break}
 ok(ts.ph==='r'&&ts.pl[0].p[1]===0&&ts.pl[0].g[1]===-1,'Alec dropped nothing: no score, no merges');
 ok(ts.pl[0].sc===r1[0]&&ts.pl[1].sc===r1[1]+ts.pl[1].p[1],'scores add up across rounds');
 // round 3: Alec's phone goes quiet before the end (its final never arrives): the TV uses the last score it heard
 await sleep(1300);await B.tap('#anext');await sleep(4300);await drops(A,[60,120,200,280]);await sleep(600);ga=await G(A);const heard=(await tv.evaluate(()=>__dg.ad())).find(x=>x.id===ia);
 await A.context().setOffline(true);for(let k=0;k<80;k++){await sleep(250);ts=await T();if(ts.ph==='r')break}
 ok(ts.ph==='r'&&heard&&ts.pl[0].p[2]>=heard.sc&&ts.pl[0].p[2]<=Math.round(ga.score)+400,'a phone that drops off near the end keeps the last score the TV heard ('+ts.pl[0].p[2]+'; phase '+ts.ph+', heard '+(heard?heard.sc:'nothing')+', phone had '+Math.round(ga.score)+')');
 await A.context().setOffline(false);await sleep(2500);
 await B.tap('#anext').catch(()=>{});await sleep(900);ts=await T();
 ok(ts.ph==='end'&&ts.pl.every(p=>p.sc===p.p.reduce((a,b)=>a+b,0)),'after three rounds: final scores are the three rounds added up');
 ok(await tv.evaluate(()=>/wins|tie/i.test(document.getElementById('tmain').textContent)),'the TV names the winner');
 await tv.screenshot({path:SHOTS+'/tv-end.png'});await B.screenshot({path:SHOTS+'/ph-end.png'});
 const eb=await B.evaluate(()=>__ev),ge=(eb.filter(e=>e[0]==='game_end').pop()||[])[1]||{};
 ok(eb.filter(e=>e[0]==='game_end').length===1&&ge.game==='ballpark-party'&&ge.mode==='astro-drop'&&ge.players===2&&ge.score===ts.pl[1].sc&&typeof ge.busts==='number'&&ge.rounds===3,'Chloe’s phone sends one game_end: mode astro-drop, her total, and how often she went bust ('+ge.busts+' in '+ge.rounds+' rounds)');
 ok((await fr(B).evaluate(()=>window.__ev)).length===0,'the framed game tracks nothing itself');
 ok(await A.evaluate(()=>localStorage.getItem('digi-astro-drop-v1'))===savedBefore,'and saves nothing to Astro Drop’s own save');
 // a second match: when everyone has used their drops the round ends without waiting for the clock
 await B.tap('#vEnd [data-act="start"]');await sleep(4600);const t0=Date.now();await Promise.all([drops(A,[60,120,200,280,330,90,180]),drops(B,[200,120,280,60,330,150,250])]);
 for(let k=0;k<40;k++){await sleep(250);ts=await T();if(ts.ph==='r')break}
 ok(ts.ph==='r'&&ts.n>=1&&Date.now()-t0<AT-2000,'both players use all six objects: the round is over in '+((Date.now()-t0)/1000).toFixed(1)+' s, not the full '+AT/1000);
 await tv.evaluate(()=>__dg.end(true));await sleep(700);ts=await T();ok(ts.ph==='end','(test) finish the second match');
 // a way out (10 Dec 2026; Alec: "There's no way I can see to exit a game and go back to main screen. This was the case on astro drop")
 await B.tap('#vEnd [data-act="start"]');await sleep(4800);
 // 11 Dec 2026: a field going over the line is shown on the TV and counted
 {await fr(B).evaluate(()=>__dg.spill());await sleep(1000);const av2=await tv.evaluate(()=>__dg.ad()),t2=await T(),vb2=av2.find(x=>x.id===t2.pl[1].id);
  ok(!!vb2&&vb2.sp===1&&vb2.bust&&av2.filter(x=>x.sp>0).length===1,'Chloe’s field goes over the line: the TV hears of her bust, and only hers');
  ok(await tv.evaluate(()=>{const t=[].map.call(document.querySelectorAll('.acard .aft'),e=>e.textContent);return t.filter(x=>/ · bust$/.test(x)).length===1}),'and says so under her field');await tv.screenshot({path:SHOTS+'/tv-bust.png'});
  ok(await tv.evaluate(()=>(window.__tones||[]).some(t=>t[2]==='bust')),'with a thud')}
 ok(await A.evaluate(()=>{const b=document.querySelector('#adlay .adm').getBoundingClientRect(),e=document.elementFromPoint(b.left+20,b.top+20);return document.getElementById('adlay').classList.contains('on')&&b.width>=40&&b.top>=0&&b.right<=innerWidth&&!!e&&!!e.closest('.adm')}),'during Astro Drop the phone has a menu button over the game');
 await A.screenshot({path:SHOTS+'/ph-menu-button.png'});await A.tap('#adlay .adm');await sleep(400);
 ok(await A.evaluate(()=>{const m=document.getElementById('menu'),q=document.getElementById('mQuit'),r=q.getBoundingClientRect();return !m.hidden&&!q.hidden&&q.textContent==='End this game'&&document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===q}),'its menu opens above the game and offers End this game');
 await A.screenshot({path:SHOTS+'/ph-menu.png'});await A.tap('#mQuit');await sleep(1000);ts=await T();
 ok(ts.ph==='lobby'&&await A.evaluate(()=>__dg.state().view==='vLobby'&&!document.getElementById('adlay').classList.contains('on')&&document.getElementById('menu').hidden)&&await B.evaluate(()=>__dg.state().view==='vLobby'&&!document.getElementById('adlay').classList.contains('on')),'End this game: the TV and both phones are back at the list of games');
 await tv.screenshot({path:SHOTS+'/tv-after-quit.png'});
 await A.tap('[data-act="game"][data-k="bp"]');await sleep(600);await A.tap('#startB');await sleep(1500);ts=await T();
 ok(ts.ph==='q'&&ts.game==='bp','another game starts from there (Ballpark)');
 await B.tap('#game .top [data-act="menu"]');await sleep(300);ok(await B.evaluate(()=>!document.getElementById('mQuit').hidden&&document.getElementById('mQuit').textContent==='End this game'),'any game’s menu has End this game');
 await B.tap('#mQuit');await sleep(900);ts=await T();ok(ts.ph==='lobby'&&await A.evaluate(()=>__dg.state().view==='vLobby'),'and it works in the middle of a Ballpark question too');
 await B.tap('#game .top [data-act="menu"]');await sleep(300);ok(await B.evaluate(()=>document.getElementById('mQuit').hidden&&/Leave the room/.test(document.getElementById('mLeave').textContent)),'in the lobby the menu only offers to leave the room');
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
