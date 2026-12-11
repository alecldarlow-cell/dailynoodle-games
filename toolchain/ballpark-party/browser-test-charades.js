// Run as browser-test.js (see its header).
// Charades: one player acts what their phone shows, taps who got it or passes; the TV never shows the thing until the turn is over.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||fs.mkdtempSync(path.join(os.tmpdir(),'ntv-charades-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8161,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=x=>`window.__DGTEST=true;window.__DGXMAS=${x};window.__DGHT=9000;window.__DGHL=1600;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o,x)=>{const c=await br.newContext(o);await c.addInitScript(init(!!x));await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const PH={viewport:{width:390,height:780},hasTouch:true,isMobile:true};
 const room=async(names,x,vp)=>{const tv=await mk({viewport:vp||{width:1280,height:720}},x);await tv.goto(BASE+'?screen#new');await sleep(900);const code=(await tv.evaluate(()=>__dg.state())).code,ph={};
  for(const nm of names){const p=await mk(PH,x);await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',nm);await p.tap('#joinB');await sleep(700);ph[nm]=p}return {tv,ph,T:()=>tv.evaluate(()=>__dg.state())}};
 const fits=tv=>tv.evaluate(()=>{const m=document.getElementById('tmain').getBoundingClientRect(),f=document.getElementById('tfoot').getBoundingClientRect(),els=[...document.querySelectorAll('.lq,.lclk,.chg,.chh,.chi,.skp,.chmarq,.chtick,.dial')];
   return {n:els.length,over:Math.round(Math.max.apply(null,els.map(e=>e.getBoundingClientRect().bottom))-Math.min(m.bottom,f.top)),side:Math.round(Math.max.apply(null,els.map(e=>Math.max(m.left-e.getBoundingClientRect().left,e.getBoundingClientRect().right-m.right))))}});
 // one player: cannot start
 const R1=await room(['Solo'],false);await R1.ph.Solo.tap('[data-act="game"][data-k="ch"]');await sleep(400);
 ok(await R1.ph.Solo.evaluate(()=>document.getElementById('startB').disabled&&/needs two or more/.test(document.getElementById('lobSub').textContent))&&await R1.tv.evaluate(()=>/Charades needs two or more players/.test(document.querySelector('.lobgo').textContent)),'Charades needs two: one player cannot start it, and both screens say so');
 ok(await R1.tv.evaluate(()=>{const s=__dg.chsets();return s[0]>=150&&s[1]>=40&&document.querySelectorAll('.gts .gt').length===8}),'152 things to act and 40 for Christmas; eight games on the TV’s home screen');
 await R1.tv.screenshot({path:SHOTS+'/tv-home-8.png'});for(const p of [R1.tv,R1.ph.Solo])await p.context().close();
 // three players
 const {tv,ph,T}=await room(['Alec','Beth','Chris'],false);const A=ph.Alec;
 await A.tap('[data-act="game"][data-k="ch"]');await sleep(300);ok(await A.evaluate(()=>/^Start · Charades$/.test(document.getElementById('startB').textContent)&&/act out what your phone shows/.test(document.getElementById('lobSub').textContent)&&document.getElementById('packs').hidden),'the phone’s lobby explains Charades, and Ballpark’s packs are only shown for Ballpark');
 await A.screenshot({path:SHOTS+'/ph-lobby-charades.png'});
 await A.tap('#startB');await sleep(700);let s=await T();const who=id=>s.pl.find(p=>p.id===id).name;
 ok(s.ph==='q'&&s.game==='ch'&&s.nr===6&&s.ch&&s.ch.done.length===0,'a match for three is six turns, everyone acting twice');
 let actor=who(s.ch.dr),others=Object.keys(ph).filter(n=>n!==actor),word=await tv.evaluate(()=>__dg.chword());
 ok(await tv.evaluate(n=>document.querySelector('.chmarq small').textContent==='UP NEXT'&&document.querySelector('.chmarq b').textContent===n&&/^Get ready/.test(document.querySelector('.chtick').textContent),actor)&&!(await tv.evaluate(w=>document.getElementById('tv').textContent.indexOf(w)>=0,word)),'the TV says who is up and does not show the thing ('+actor+': '+word+')');
 ok(await ph[actor].evaluate(w=>!document.getElementById('hCard').hidden&&document.getElementById('hW').textContent===w&&document.getElementById('hCat').textContent.length>2&&document.getElementById('hWho').hidden,word),'the actor’s phone shows it while they get ready, with no buttons yet');
 ok(await ph[others[0]].evaluate(w=>document.getElementById('hCard').hidden&&document.getElementById('game').textContent.indexOf(w)<0,word),'nobody else’s phone shows it');
 await ph[actor].screenshot({path:SHOTS+'/ph-charades-ready.png'});
 await sleep(1700);ok(await tv.evaluate(n=>document.querySelector('.chmarq small').textContent==='NOW ACTING'&&document.querySelector('.chmarq b').textContent===n&&/^It’s (a|an|something) /.test(document.querySelector('.chtick').textContent)&&+document.getElementById('lclk').textContent>=7&&parseFloat(document.querySelector('.dial').style.getPropertyValue('--p'))>50,actor),'the clock starts, its ring starts to drain, and the TV gives the kind of thing ('+await tv.evaluate(()=>document.querySelector('.chtick').textContent)+')');
 ok(await ph[actor].evaluate(()=>document.querySelectorAll('#hWho .chb').length===2&&!document.getElementById('hPass').hidden),'the actor now has a button for each other player, and Pass');
 await ph[actor].screenshot({path:SHOTS+'/ph-charades-acting.png'});await ph[others[0]].screenshot({path:SHOTS+'/ph-charades-guessing.png'});
 await ph[actor].tap('#hWho .chb:nth-child(1)');await sleep(700);s=await T();const w2=await tv.evaluate(()=>__dg.chword());
 ok(s.ch.done.length===1&&who(s.ch.done[0].by)===others[0]&&w2!==word&&await ph[actor].evaluate(w=>document.getElementById('hW').textContent===w,w2),others[0]+' got it: counted, and the next thing is on the actor’s phone');
 await ph[actor].tap('#hPass');await sleep(700);s=await T();ok(s.ch.done.length===2&&s.ch.done[1].by===null,'Pass moves on without a point');
 await ph[actor].tap('#hWho .chb:nth-child(2)');await sleep(700);await ph[actor].tap('#hWho .chb:nth-child(1)');await sleep(600);s=await T();
 ok(s.ch.done.length===4&&await tv.evaluate(()=>document.querySelectorAll('.chgot .chg').length===4&&document.querySelectorAll('.chgot .chg.got').length===3),'the TV shows who has got one, turn by turn');
 let f=await fits(tv);ok(f.over<=0&&f.side<=0,'the acting screen fits the TV');await tv.screenshot({path:SHOTS+'/tv-charades-acting.png'});
 ok(await ph[others[1]].evaluate(()=>(__ev||[]).filter(e=>e[0]==='game_start').length===1&&__ev[0][1].mode==='charades'),'a guesser who never touched their phone is still counted as playing (one game_start, mode charades)');
 for(let j=0;j<120;j++){await sleep(100);s=await T();if(s.ph==='r')break}await sleep(600);const P=nm=>s.pl.find(p=>p.name===nm).sc;
 ok(s.ph==='r'&&P(actor)===150&&P(others[0])===200&&P(others[1])===100,'time up: 100 for each one guessed, 50 to the actor for each one anybody got ('+actor+' '+P(actor)+', '+others[0]+' '+P(others[0])+', '+others[1]+' '+P(others[1])+')');
 ok(await tv.evaluate(()=>document.querySelectorAll('.chi').length===5&&document.querySelectorAll('.chi.got').length===3&&document.querySelectorAll('.chi.out').length===1&&/acted 3 that were guessed/.test(document.querySelector('.chh').textContent)),'now the TV lists what was acted: three guessed, one passed, one out of time');
 f=await fits(tv);ok(f.over<=0&&f.side<=0,'and it fits');await sleep(3000);await tv.screenshot({path:SHOTS+'/tv-charades-reveal.png'});
 ok(await ph[others[0]].evaluate(()=>/ acted 5 · 3 guessed$/.test(document.getElementById('hT').textContent)&&document.querySelectorAll('#hRes li').length===5&&/^You scored 200/.test(document.getElementById('hSub').textContent)),'phones list the turn and what you scored');
 await ph[others[0]].screenshot({path:SHOTS+'/ph-charades-reveal.png'});
 await ph[others[1]].tap('#hNext');await sleep(900);s=await T();ok(s.ph==='q'&&s.qi===1&&who(s.ch.dr)!==actor,'Next turn: someone else acts');
 await tv.evaluate(()=>__dg.end(true));await sleep(900);s=await T();
 ok(s.ph==='end'&&s.pl[0].sc>=Math.max(s.pl[1].sc,s.pl[2].sc),'the match ends on the final scores');
 const ev=await A.evaluate(()=>__ev.map(e=>e[0]+':'+e[1].mode));ok(ev.join()==='game_start:charades,game_end:charades','tracked as one start and one end, mode charades');
 for(const p of [tv].concat(Object.values(ph)))await p.context().close();
 // Christmas on a small TV: Christmas things only
 const X=await room(['Alec','Beth','Chris'],true,{width:1024,height:576});await X.ph.Alec.tap('[data-act="game"][data-k="ch"]');await sleep(300);await X.ph.Alec.tap('#startB');await sleep(2500);s=await X.T();
 const xa=s.pl.find(p=>p.id===s.ch.dr).name;ok(await X.ph[xa].evaluate(()=>document.getElementById('hCat').textContent==='Christmas')&&await X.tv.evaluate(()=>/something Christmassy/.test(document.querySelector('.chtick').textContent)),'in a Christmas game the things are Christmas ones ('+await X.tv.evaluate(()=>__dg.chword())+')');
 for(let k=0;k<7;k++){await X.ph[xa].tap(k%3===2?'#hPass':'#hWho .chb:nth-child('+(1+k%2)+')').catch(()=>{});await sleep(500)}
 f=await fits(X.tv);ok(f.over<=0&&f.side<=0,'acting screen fits a small TV at Christmas');await X.tv.screenshot({path:SHOTS+'/tv-charades-acting-xmas.png'});
 for(let j=0;j<120;j++){await sleep(100);s=await X.T();if(s.ph==='r')break}await sleep(3500);f=await fits(X.tv);ok(s.ph==='r'&&f.over<=0&&f.side<=0,'a busy turn’s list fits a small TV at Christmas ('+s.ch.done.length+' things)');await X.tv.screenshot({path:SHOTS+'/tv-charades-reveal-xmas.png'});
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
