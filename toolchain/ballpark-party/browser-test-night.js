// Run as browser-test.js (see its header).
// Noodle Night: several games back to back, points for places, the table between games, the podium.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||fs.mkdtempSync(path.join(os.tmpdir(),'ntv-night-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8157,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=x=>`window.__DGTEST=true;window.__DGXMAS=${x};window.__DGNI=2500;window.__DGNB=7000;window.__DGAT=14000;window.__DGGT=20000;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o,x)=>{const c=await br.newContext(o);await c.addInitScript(init(!!x));await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const PH={viewport:{width:390,height:780},hasTouch:true,isMobile:true};
 const room=async(n,x,vp)=>{const tv=await mk({viewport:vp||{width:1280,height:720}},x);await tv.goto(BASE+'?screen#new');await sleep(900);const code=(await tv.evaluate(()=>__dg.state())).code,ph=[];
  for(const nm of ['Alec','Evelyn-Rose','Chris','Sam','Jo','Maximilian'].slice(0,n)){const p=await mk(PH,x);await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',nm);await p.tap('#joinB');await sleep(700);ph.push(p)}return {tv,ph,T:()=>tv.evaluate(()=>__dg.state())}};
 const fits=tv=>tv.evaluate(()=>{const m=document.getElementById('tmain').getBoundingClientRect(),f=document.getElementById('tfoot').getBoundingClientRect(),els=[...document.querySelectorAll('.nrow,.nnext,.nord li,.nst,.nawc,.nwin,.nh')];
   return {n:els.length,over:Math.round(Math.max.apply(null,els.map(e=>e.getBoundingClientRect().bottom))-Math.min(m.bottom,f.top)),side:Math.round(Math.max.apply(null,els.map(e=>Math.max(m.left-e.getBoundingClientRect().left,e.getBoundingClientRect().right-m.right)))),clip:els.filter(e=>e.scrollWidth>e.clientWidth+1).length}});

 // ---- three players, a short night ----
 const R=await room(3,false),{tv,ph,T}=R,[A,B,C]=ph;
 const lob=await A.evaluate(()=>{const r=document.getElementById('ntRow').getBoundingClientRect(),b=document.getElementById('startB').getBoundingClientRect();return {row:r.height>30&&r.right<=innerWidth,btns:document.querySelectorAll('#ntRow .ntb:not(:disabled)').length,start:Math.round(b.bottom),h:innerHeight}});
 ok(lob.row&&lob.btns===4&&lob.start<=lob.h,'the phone’s lobby offers Noodle Night at three lengths or your own pick, and Start is still on the first screen ('+lob.start+' of '+lob.h+', '+lob.btns+' buttons, row '+lob.row+')');
 await A.screenshot({path:SHOTS+'/ph-lobby-night.png'});
 ok(await tv.evaluate(()=>__dg.rounds('gf',1)===4&&__dg.rounds('yn',1)===2&&__dg.rounds('ad',1)===2&&__dg.rounds('gf',0)===6&&__dg.rounds('yn',0)===3&&__dg.rounds('bp',1)===10&&__dg.rounds('ps',1)===5&&__dg.rounds('ps',0)===7),'in a night the three longest matches are trimmed (golf 4 holes, Yarn 2 boards, Astro Drop 2 rounds); the rest are whole');
 await A.tap('#ntRow [data-n="3"]');await sleep(700);let s=await T(),nt=await tv.evaluate(()=>__dg.state().nt);
 const cat=k=>['bp','bl','nc'].indexOf(k)>=0?0:['ad','gf'].indexOf(k)>=0?2:1;
 ok(s.ph==='nt'&&nt&&nt.len===3&&nt.i===0&&new Set(nt.ord.map(cat)).size===3,'a short night: three games, one quiz, one of words or pictures, one arcade ('+(nt&&nt.ord.join(', '))+')');
 let f=await fits(tv);ok(f.n>=5&&f.over<=0&&f.side<=0,'the TV shows tonight’s running order and the first game, all on screen');await tv.screenshot({path:SHOTS+'/tv-night-intro.png'});
 ok(await A.evaluate(()=>__dg.state().view==='vN'&&/^Noodle Night$/.test(document.getElementById('nT').textContent)&&/^First: /.test(document.getElementById('nNext').textContent)),'phones show the night starting and what is first');
 await tv.evaluate(()=>__dg.order(['bp','lm','gf']));await sleep(300);nt=await tv.evaluate(()=>__dg.state().nt);      // (test) a known order from here, Ballpark first
 await A.screenshot({path:SHOTS+'/ph-night-intro.png'});
 for(let j=0;j<30;j++){await sleep(200);s=await T();if(s.ph==='q')break}ok(s.ph==='q'&&s.game===nt.ord[0],'the first game starts by itself after the countdown');await sleep(1300);
 for(const p of ph){await p.tap('[data-act="plus"]');await p.tap('#act');await sleep(150)}await sleep(300);      // everyone guesses once, so the round is under way on each phone
 await tv.evaluate(()=>__dg.end(true));await sleep(900);s=await T();nt=await tv.evaluate(()=>__dg.state().nt);
 const np=()=>tv.evaluate(()=>__dg.state().pl.map(p=>[p.name,p.np||0,p.nd||0,p.nw||0,p.kn||0]));let P=await np();
 ok(s.ph==='nt'&&nt.i===1&&P[0][1]===10&&P.every(p=>p[1]>0&&p[1]<=10)&&P.every(p=>p[3]===0),'a game ends on the table: 10 points for winning it, fewer for the rest, and no game win counted on tonight’s tally ('+P.map(p=>p[0]+' '+p[1]).join(', ')+')');
 await sleep(4600);f=await fits(tv);ok(f.n>=5&&f.over<=0&&f.side<=0&&f.clip===0,'the table, three rows and the next game, all on screen');await tv.screenshot({path:SHOTS+'/tv-night-table.png'});
 ok(await tv.evaluate(()=>[...document.querySelectorAll('.npts')].map(e=>+e.textContent).join()===__dg.state().pl.slice().sort((a,b)=>b.np-a.np).map(p=>p.np).join()),'the points on the table have counted up to the new totals');
 ok(await A.evaluate(()=>/^1st place · \+10$/.test(document.getElementById('nT').textContent)&&document.getElementById('nS').textContent==='10'&&document.querySelectorAll('#nRes li').length===3),'the winner’s phone: 1st place, +10, and the table');
 await A.screenshot({path:SHOTS+'/ph-night-table.png'});
 let ev=await A.evaluate(()=>__ev.map(e=>e[0]+':'+e[1].mode));ok(ev.join()==='game_start:ballpark,game_end:ballpark','that game was tracked as one start and one end ('+ev.join(' ')+')');
 // pause, skip, start now
 await B.tap('[data-act="npz"]');await sleep(500);ok((await tv.evaluate(()=>__dg.state().nt.pz))>0&&await tv.evaluate(()=>/^Paused/.test(document.getElementById('tfoot').textContent)),'any phone can pause the night');
 await sleep(4000);s=await T();ok(s.ph==='nt','and it stays paused past the countdown');
 const was=nt.ord[1];await C.tap('[data-act="nskip"]');await sleep(500);nt=await tv.evaluate(()=>__dg.state().nt);
 ok(nt.ord[1]!==was&&nt.ord.indexOf(was)<0&&new Set(nt.ord).size===3&&!nt.pz&&nt.ord[1]!=='bp','Skip this game swaps the next game for one not in tonight’s order ('+was+' to '+nt.ord[1]+')');
 await A.tap('[data-act="ngo"]');await sleep(1200);s=await T();ok(s.ph==='q'&&s.game===nt.ord[1],'Start now starts it');
 await tv.evaluate(()=>__dg.end(true));await sleep(900);nt=await tv.evaluate(()=>__dg.state().nt);
 ok(nt.i===2&&await tv.evaluate(()=>/DOUBLE POINTS/.test(document.querySelector('.nnext').textContent)),'before the last game the TV says it is worth double');
 await A.tap('[data-act="ngo"]');await sleep(1200);await tv.evaluate(()=>__dg.end(true));await sleep(900);s=await T();P=await np();nt=await tv.evaluate(()=>__dg.state().nt);
 ok(s.ph==='nf'&&P[0][1]===40&&P[0][4]===1&&P[0][3]===1&&P.slice(1).every(p=>p[4]===0&&p[3]===0),'the night ends on the podium: 10 + 10 + 20 for the winner, a crown, and one win on tonight’s tally');
 ok(nt.aw&&nt.aw.length>=2&&nt.aw.every(a=>a.t&&a.d&&P.some(()=>true)),'awards from the night ('+(nt.aw||[]).map(a=>a.t).join(', ')+')');
 await sleep(9300);f=await fits(tv);const pod=await tv.evaluate(()=>({st:document.querySelectorAll('.nst').length,crown:document.querySelectorAll('.nst .kn').length,win:document.querySelector('.nwin').textContent,conf:document.querySelectorAll('.conf').length,aw:document.querySelectorAll('.nawc').length}));
 ok(pod.st===3&&pod.crown===1&&/^Alec wins the night!$/.test(pod.win)&&pod.conf>0&&pod.aw===nt.aw.length&&f.over<=0&&f.side<=0,'the podium: three steps, one crown, the winner’s name, confetti and the awards, all on screen');await tv.screenshot({path:SHOTS+'/tv-night-finale.png'});
 ok(await A.evaluate(()=>document.getElementById('nT').textContent==='You win the night!'&&!document.getElementById('nEnd').hidden&&document.getElementById('nCtl').hidden)&&await B.evaluate(()=>/^(2nd|3rd) place$/.test(document.getElementById('nT').textContent)),'phones show where each player finished');
 await A.screenshot({path:SHOTS+'/ph-night-finale.png'});
 ev=await B.evaluate(()=>__ev.map(e=>e[0]));ok(ev.join()==='game_start,game_end','and the games nobody touched on their phone sent nothing: never an end without a start');
 await B.tap('#nAgain');await sleep(700);P=await np();nt=await tv.evaluate(()=>__dg.state().nt);ok(nt&&nt.i===0&&nt.len===3&&P.every(p=>p[1]===0)&&P[0][4]===1,'Another night starts a new one of the same length: points back to nought, the crown kept');
 await C.tap('#nCtl2 [data-act="tolobby"]');await sleep(700);s=await T();
 ok(s.ph==='lobby'&&!(await tv.evaluate(()=>__dg.state().nt))&&await tv.evaluate(()=>document.querySelectorAll('.lobpl .tpl .kn').length===1)&&await A.evaluate(()=>document.querySelectorAll('#who .kn').length===1),'End the night goes back to the home screen, where last night’s winner wears the crown on the TV and the phones');
 await tv.screenshot({path:SHOTS+'/tv-home-crown.png'});
 // an ordinary game afterwards is untouched
 await A.tap('[data-act="game"][data-k="gf"]');await sleep(300);await A.tap('#startB');await sleep(1500);ok(await tv.evaluate(()=>/of 6/.test(document.getElementById('tmid').textContent)),'outside a night Crazy Golf is the full six holes');
 await tv.evaluate(()=>__dg.end(true));await sleep(800);s=await T();ok(s.ph==='end','and ends on its own final scores');
 for(const p of [tv].concat(ph))await p.context().close();

 // ---- a night of your own choosing (10 Dec 2026) ----
 const RP=await room(3,false),PA=RP.ph[0];
 const narrow=await mk({viewport:{width:360,height:640},hasTouch:true,isMobile:true},false);await narrow.goto(BASE+'#j='+(await RP.tv.evaluate(()=>__dg.state())).code);await sleep(300);await narrow.fill('#nameI','Nat');await narrow.tap('#joinB');await sleep(900);
 ok(await narrow.evaluate(()=>{const r=document.getElementById('ntRow'),bs=[...r.querySelectorAll('.ntb')];return bs.length===4&&bs.every(b=>b.getBoundingClientRect().right<=innerWidth-8&&b.getBoundingClientRect().top===bs[0].getBoundingClientRect().top)&&r.scrollWidth<=r.clientWidth+1}),'on a 360-wide phone the night row still fits on one line with its four buttons');
 await narrow.screenshot({path:SHOTS+'/ph-lobby-360.png'});
 await PA.tap('#ntRow [data-act="npk"]');await sleep(400);
 ok(await PA.evaluate(()=>!document.getElementById('npk').hidden&&document.querySelectorAll('#npkL .npr').length===9&&document.getElementById('npkGo').disabled),'Pick opens a sheet of the nine games, and you cannot start with fewer than two');
 for(const g of ['ch','bp','gf']){await PA.tap('#npkL [data-npk="g:'+g+'"]');await sleep(150)}
 ok(await PA.evaluate(()=>[...document.querySelectorAll('#npkL .npr.on span')].map(e=>e.textContent).join('|')==='2|1|3 · double'&&/^Start the night · 3 games$/.test(document.getElementById('npkGo').textContent)),'tapped games are numbered in the order tapped, the last marked double');
 await PA.screenshot({path:SHOTS+'/ph-night-pick.png'});
 await PA.tap('#npkL [data-npk="g:bp"]');await sleep(150);await PA.tap('#npkL [data-npk="g:yn"]');await sleep(150);await PA.tap('#npkGo');await sleep(700);nt=await RP.tv.evaluate(()=>__dg.state().nt);
 ok(nt&&nt.ord.join()==='ch,gf,yn'&&nt.len===3&&await PA.evaluate(()=>document.getElementById('npk').hidden),'untapping one and adding another, then Start: the TV plays exactly those, in that order ('+(nt&&nt.ord.join(' '))+')');
 await sleep(3600);nt=await RP.tv.evaluate(()=>__dg.state());await RP.ph[1].tap('#game .top [data-act="menu"]');await sleep(300);
 ok(nt.ph==='q'&&await RP.ph[1].evaluate(()=>!document.getElementById('mQuit').hidden&&document.getElementById('mQuit').textContent==='End the night'),'in the middle of a night’s game the menu offers End the night');
 await RP.ph[1].tap('#mQuit');await sleep(900);nt=await RP.tv.evaluate(()=>__dg.state());ok(nt.ph==='lobby'&&!nt.nt&&await PA.evaluate(()=>__dg.state().view==='vLobby'),'and that ends the night for everyone');
 for(const p of [RP.tv,narrow].concat(RP.ph))await p.context().close();
 // ---- two players: no Like Minds, and a long night brings a game round again ----
 const R2=await room(2,false);await R2.tv.evaluate(()=>__dg.night(7));await sleep(500);nt=await R2.tv.evaluate(()=>__dg.state().nt);
 ok(nt&&nt.len===7&&nt.ord.indexOf('lm')<0&&nt.ord.every((k,i)=>i===0||k!==nt.ord[i-1])&&new Set(nt.ord).size===7,'a long night for two: seven different games, none of them Like Minds ('+(nt&&nt.ord.join(' '))+')');
 f=await fits(R2.tv);ok(f.over<=0&&f.side<=0,'seven games in the running order fit the TV');
 await R2.ph[0].tap('#nCtl2 [data-act="tolobby"]');await sleep(600);await R2.ph[0].tap('#ntRow [data-act="npk"]');await sleep(300);ok(await R2.ph[0].evaluate(()=>{const b=document.querySelector('#npkL [data-npk="g:lm"]');return b.disabled&&/needs three/.test(b.textContent)}),'with two players Like Minds cannot be picked for a night');await R2.tv.screenshot({path:SHOTS+'/tv-night-intro-7.png'});
 await R2.ph[1].context().close();await R2.tv.evaluate(()=>{const s=__dg.state();});
 for(const p of [R2.tv,R2.ph[0]])await p.context().close();

 // ---- six players at Christmas on a small TV: everything still fits, and a Christmas game is in ----
 const R6=await room(6,true,{width:1024,height:576});await R6.ph[0].tap('#ntRow [data-n="5"]');await sleep(700);nt=await R6.tv.evaluate(()=>__dg.state().nt);
 ok(nt&&nt.len===5&&(nt.ord.indexOf('nc')>=0||nt.ord.indexOf('cj')>=0),'a Christmas night of five has a Christmas game in it ('+(nt&&nt.ord.join(' '))+')');
 f=await fits(R6.tv);ok(f.over<=0&&f.side<=0,'Christmas running order fits a 1024 by 576 TV');await R6.tv.screenshot({path:SHOTS+'/tv-night-intro-xmas.png'});
 await R6.tv.evaluate(()=>__dg.end(true));await sleep(5600);f=await fits(R6.tv);ok(f.n>=8&&f.over<=0&&f.side<=0&&f.clip<=1,'six rows fit the table at Christmas on the small TV ('+(-f.over)+' px to spare)');await R6.tv.screenshot({path:SHOTS+'/tv-night-table-6-xmas.png'});
 P=await R6.tv.evaluate(()=>__dg.state().pl.map(p=>p.np).sort((a,b)=>b-a));ok(P[0]===10&&P[P.length-1]>=1,'six players all score from a game ('+P.join(' ')+')');
 for(let g=1;g<5;g++){await R6.ph[1].tap('[data-act="ngo"]');await sleep(1200);await R6.tv.evaluate(w=>__dg.end(w),g%2===0);await sleep(900)}
 s=await R6.T();ok(s.ph==='nf','five games later, the podium');await sleep(9300);f=await fits(R6.tv);ok(f.over<=0&&f.side<=0,'the podium and awards fit at Christmas on the small TV');await R6.tv.screenshot({path:SHOTS+'/tv-night-finale-6-xmas.png'});
 ok(await R6.tv.evaluate(()=>/^\d(th|rd|nd) .* · \d(th|rd|nd) .* · \dth \S+ \d+$/.test(document.getElementById('tfoot').textContent)),'fourth to sixth are named along the bottom');
 await R6.ph[3].screenshot({path:SHOTS+'/ph-night-finale-other.png'});
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
