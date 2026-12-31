// Run as browser-test.js (see its header).
// Petty Serious: vote in secret, say how one other player voted, then the verdict, the objection and the note for the record.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||fs.mkdtempSync(path.join(os.tmpdir(),'ntv-petty-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8181,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const mk=async(o,x,extra)=>{const c=await br.newContext(o);await c.addInitScript(`window.__DGTEST=true;window.__DGXMAS=${!!x};${extra||''}window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`);
  await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const PH={viewport:{width:360,height:660},hasTouch:true,isMobile:true};
 const room=async(names,x,vp,extra)=>{const tv=await mk({viewport:vp||{width:1280,height:720}},x,extra);await tv.goto(BASE+'?screen#new');await sleep(900);const code=(await tv.evaluate(()=>__dg.state())).code,ph={};
  for(const nm of names){const p=await mk(PH,x,extra);await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',nm);await p.tap('#joinB');await sleep(600);ph[nm]=p}return {tv,ph,T:()=>tv.evaluate(()=>__dg.state()),close:async()=>{for(const p of [tv].concat(Object.values(ph)))await p.context().close()}}};
 const fits=tv=>tv.evaluate(()=>{const m=document.getElementById('tmain').getBoundingClientRect(),z=document.querySelector('.pst').getBoundingClientRect(),els=[...document.querySelectorAll('.pst .psn,.pst .psb,.pst .psans span,.pst .psst,.pst .tcard,.pst .psc,.pst .psob')];
   return Math.max(Math.round(z.bottom-m.bottom),Math.round(Math.max.apply(null,els.map(e=>{const r=e.getBoundingClientRect();return Math.max(r.bottom-z.bottom,r.right-z.right,z.left-r.left,z.top-r.top)}))))});
 const vis=(p,id)=>p.evaluate(i=>!document.getElementById(i).hidden,id);
 const until=async(T,f,ms)=>{const t=Date.now();let s;while(Date.now()-t<(ms||6000)){s=await T();if(f(s))return s;await sleep(100)}return s};
 // the bank
 const R1=await room(['Solo'],false);await R1.ph.Solo.tap('[data-act="game"][data-k="ps"]');await sleep(400);
 ok(await R1.ph.Solo.evaluate(()=>document.getElementById('startB').disabled&&/needs two or more/.test(document.getElementById('lobSub').textContent)),'it needs two: one player cannot start');
 const cs=await R1.tv.evaluate(()=>({c:__dg.cases(),n:__dg.casesets(),tiles:document.querySelectorAll('.gts .gt').length}));
 ok(cs.n[0]>=55&&cs.n[1]>=6&&cs.tiles===9,cs.n[0]+' everyday cases and '+cs.n[1]+' for Christmas; nine games on the TV’s home screen');
 ok(cs.c.every(c=>c.length>=11&&c.length<=12&&c[1].length<=80&&c[2].length<=22&&c[3].length<=22&&c[5].length===2&&c[6].length===2&&/^[ab]$/.test(c[9])&&c[10].indexOf('{x}')===0)&&new Set(cs.c.map(c=>c[0])).size===cs.c.length,'every case is whole, short enough and different');
 await R1.close();
 // three players, played by tapping
 const R=await room(['Alec','Beth','Chris'],false),{tv,ph,T}=R,A=ph.Alec,nm=Object.keys(ph);await A.tap('[data-act="game"][data-k="ps"]');await sleep(300);
 ok(await A.evaluate(()=>document.getElementById('startB').textContent==='Start · Petty Serious'),'the phone can start it');await A.tap('#startB');await sleep(700);let s=await T();
 ok(s.ph==='q'&&s.game==='ps'&&s.ids.length===7&&new Set(s.ids).size===7&&s.ids.every(i=>i<cs.n[0]),'seven different everyday cases');
 const id=n=>s.pl.find(p=>p.name===n).id,name=i=>(s.pl.find(p=>p.id===i)||{}).name,tg=n=>name(s.ps.t[id(n)]);
 ok(nm.every(n=>tg(n)&&tg(n)!==n)&&new Set(nm.map(tg)).size===3,'everyone has one other person to read, and nobody has the same one');
 await tv.screenshot({path:SHOTS+'/tv-q.png'});await A.screenshot({path:SHOTS+'/ph-vote.png'});ok(await fits(tv)<=1,'the case fits the TV');
 await A.tap('#pO .pv:nth-child(1)');await A.tap('#pO .pv:nth-child(1)').catch(()=>{});await sleep(300);s=await T();
 ok(s.pl[0].pv===0&&!s.pl[0].lk&&s.pl[0].cg==null,'a double tap is only a vote, not a guess as well');
 ok(await A.evaluate(t=>document.getElementById('pA').textContent==='How did '+t+' vote?',tg('Alec')),'then the phone asks how '+tg('Alec')+' voted');await A.screenshot({path:SHOTS+'/ph-guess.png'});
 ok(await ph.Beth.evaluate(()=>{const p=__dg.state().S.pl[0];return p.pv===1&&!('cg' in p)&&JSON.stringify(__dg.state().S).indexOf('"o":0')<0}),'other phones are told that Alec has voted, not which way');
 const pat={Alec:0,Beth:0,Chris:1};await sleep(300);
 await A.tap('#pO .pv:nth-child('+(pat[tg('Alec')]+1)+')');                                              // right
 for(const n of ['Beth','Chris']){await ph[n].tap('#pO .pv:nth-child('+(pat[n]+1)+')');await sleep(550);const t=pat[tg(n)];await ph[n].tap('#pO .pv:nth-child('+((n==='Beth'?t:1-t)+1)+')')}      // Beth right, Chris wrong
 s=await until(T,x=>x.ph==='r');const P=n=>s.pl.find(p=>p.name===n).p[0];
 ok(s.ph==='r'&&s.ps.o===0&&P('Alec')===125&&P('Beth')===125&&P('Chris')===0,'two votes to one: 25 for the winning side and 100 for knowing your player ('+nm.map(P).join(', ')+')');
 await sleep(200);await A.evaluate(()=>document.getElementById('pnext').click());await sleep(300);s=await T();ok(s.ps.st===0&&await A.evaluate(()=>document.getElementById('pnext').disabled),'the objection cannot be raised before the verdict has been read out');
 await sleep(2300);ok(await fits(tv)<=1,'the verdict fits');await tv.screenshot({path:SHOTS+'/tv-verdict.png'});await A.screenshot({path:SHOTS+'/ph-verdict.png'});
 ok(await A.evaluate(()=>document.getElementById('pnext').textContent==='Objection!'),'the phone’s button is Objection!');
 await Promise.all([A,ph.Beth].map(p=>p.evaluate(()=>document.getElementById('pnext').click())));await sleep(500);s=await T();ok(s.ph==='r'&&s.ps.st===1&&s.qi===0,'two people object at once: one objection, and nothing is skipped');
 const side=cs.c[s.ids[0]][9]==='a'?0:1,x=s.ps.x;ok(s.pl.find(p=>p.id===x).g[0]===side,'the accused really did vote that way');
 await sleep(4600);ok(await tv.evaluate(n=>/Objection!/.test(document.querySelector('.pss').textContent)&&document.querySelector('.pss').textContent.indexOf('Let the record show '+n)>0,name(x)),'the TV has the objection and names '+name(x));
 ok(await fits(tv)<=1,'the objection fits');await tv.screenshot({path:SHOTS+'/tv-objection.png'});
 await ph.Chris.tap('#pnext');await sleep(700);s=await T();ok(s.ph==='q'&&s.qi===1&&tg('Alec')&&s.pl.every(p=>p.pv==null),'the next case, with nobody’s vote carried over');
 // a phone that reloads after voting is asked for the guess; one that never answers is not waited for past the bell
 await A.tap('#pO .pv:nth-child(2)');await sleep(500);await A.reload();await sleep(2600);ok(await A.evaluate(()=>/^How did .* vote\?$/.test(document.getElementById('pA').textContent)&&!document.getElementById('pA').hidden),'a phone reloaded after its vote goes straight to the guess');
 for(let q=1;q<6;q++){await tv.evaluate(()=>{__dg.end(true,true)});await sleep(150);if(q<6){await tv.evaluate(()=>__dg.object());}s=await T();if(s.ph==='r'){await sleep(1700);await A.tap('#pnext');await sleep(700);s=await T()}}
 ok(s.ph==='q'&&s.qi===6,'on to the last case');ok(await tv.evaluate(()=>/double points/.test(document.getElementById('tmid').textContent)),'which counts double');
 await tv.evaluate(()=>__dg.end(true,true));await sleep(300);s=await T();ok(s.pl[0].p[6]===200||s.pl[0].p[6]===250,'and pays double ('+s.pl[0].p[6]+')');
 await tv.evaluate(()=>__dg.object());await sleep(1800);await A.tap('#pnext');await sleep(1800);s=await T();ok(s.ph==='end','the match ends');
 ok(await tv.evaluate(()=>{const b=document.querySelector('.psfp b');return !!b&&/PETTY TRIAL$|COURT TOLD$/.test(b.textContent)}),'with tomorrow’s front page: '+await tv.evaluate(()=>__dg.page()));await tv.screenshot({path:SHOTS+'/tv-end.png'});
 const ev=await ph.Beth.evaluate(()=>__ev.map(e=>e[0]+':'+e[1].mode));ok(ev.join()==='game_start:petty-serious,game_end:petty-serious','tracked as one start and one end, mode petty-serious');await R.close();
 // two players, short clock: the bell counts a vote with no guess; the objection comes by itself; a TV reload keeps the votes
 const Q=await room(['Alec','Chloe'],false,null,'window.__DGPT=6000;window.__DGPA=1500;');await Q.ph.Alec.tap('[data-act="game"][data-k="ps"]');await sleep(300);await Q.ph.Alec.tap('#startB');await sleep(500);
 await Q.ph.Alec.tap('#pO .pv:nth-child(1)');await sleep(500);await Q.tv.reload();await sleep(1200);s=await Q.T();ok(s.ph==='q'&&s.pl[0].pv===0,'the TV reloads mid-case and still has the vote');
 s=await until(Q.T,x=>x.ph==='r',9000);ok(s.ph==='r'&&s.pl[0].g[0]===0&&s.pl[0].p[0]===25&&s.pl[1].g[0]===null&&s.pl[1].p[0]===0,'at the bell a vote counts without a guess, and no vote scores nothing');
 s=await until(Q.T,x=>x.ps.st===1,6000);ok(s.ps.st===1&&s.ph==='r','nobody presses: the objection comes by itself, and waits there');await Q.close();
 // three players and one drops out before voting: whoever had to read them gets somebody else, and nobody waits. A vote changes the cards and nothing else
 const D=await room(['Alec','Beth','Chris'],false);await D.ph.Alec.tap('[data-act="game"][data-k="ps"]');await sleep(300);await D.ph.Alec.tap('#startB');await sleep(600);s=await D.T();
 const cid=s.pl[2].id,rd=s.pl.find(p=>s.ps.t[p.id]===cid),other=s.pl.find(p=>p.id!==cid&&p.id!==rd.id);await D.tv.evaluate(()=>{document.querySelector('.pst').__same=1});
 await D.ph[rd.name].tap('#pO .pv:nth-child(1)');await sleep(500);ok(await D.tv.evaluate(()=>document.querySelector('.pst').__same===1&&/Voted/.test(document.querySelector('.pst .trow').textContent)),'a vote updates the cards without redrawing the courtroom');
 await D.ph.Chris.close();s=await until(D.T,x=>x.pl[2].aw&&x.ps.t[rd.id]!==cid,16000);ok(s.pl[2].aw===1&&s.ps.t[rd.id]===other.id,'Chris’s phone dies before voting: '+rd.name+' is asked about '+other.name+' instead');
 await sleep(400);await D.ph[rd.name].tap('#pO .pv:nth-child(1)');await D.ph[other.name].tap('#pO .pv:nth-child(1)');await sleep(550);await D.ph[other.name].tap('#pO .pv:nth-child(1)').catch(()=>{});s=await until(D.T,x=>x.ph==='r',3000);
 ok(s.ph==='r'&&s.pl.find(p=>p.id===rd.id).p[0]===125,'and the case ends without waiting for Chris');await D.close();
 // six long names on a small TV at Christmas, every case at its longest
 const X=await room(['Alec','EvelynRose','Chris','Sam','Jo','Maximilian'],true,{width:1024,height:576});await X.ph.Alec.tap('[data-act="game"][data-k="ps"]');await sleep(400);await X.tv.screenshot({path:SHOTS+'/tv-home-xmas.png'});
 ok(await X.tv.evaluate(()=>{const g=document.querySelector('.lobgo').getBoundingClientRect(),m=document.getElementById('tmain').getBoundingClientRect();return document.querySelectorAll('.gts .gt').length===11&&g.bottom<=m.bottom+1}),'eleven games at Christmas still fit the home screen');
 await X.ph.Alec.tap('#startB');await sleep(500);s=await X.T();ok(s.ids.filter(i=>i>=cs.n[0]).length===3,'a Christmas match has three Christmas cases in it');
 let worst=-99,wn='';const len=cs.c.map((c,i)=>[i,c[1].length+c[4].length]).sort((a,b)=>b[1]-a[1]).slice(0,3).map(q=>q[0]),lenR=cs.c.map((c,i)=>[i,c[8].length+c[10].length+(c[11]||'').length*2]).sort((a,b)=>b[1]-a[1]).slice(0,3).map(q=>q[0]);
 for(const i of len){await X.tv.evaluate(k=>__dg.kase(k),i);await sleep(450);const f=await fits(X.tv);if(f>worst){worst=f;wn=cs.c[i][0]}}ok(worst<=1,'the wordiest cases fit a small TV with six players ('+wn+', '+worst+')');await X.tv.screenshot({path:SHOTS+'/tv-q-xmas6.png'});
 for(const i of lenR){await X.tv.evaluate(k=>{__dg.kase(k);__dg.end(true,true)},i);await sleep(3000);let f=await fits(X.tv);if(f>worst){worst=f;wn=cs.c[i][0]+' verdict'}await X.tv.screenshot({path:SHOTS+'/tv-verdict-xmas6.png'});await X.tv.evaluate(()=>__dg.object());await sleep(4600);f=await fits(X.tv);if(f>worst){worst=f;wn=cs.c[i][0]+' objection'}await X.tv.screenshot({path:SHOTS+'/tv-objection-xmas6.png'});await X.ph.Alec.tap('#pnext');await sleep(700)}
 ok(worst<=1,'and so do their reveals ('+wn+', '+worst+')');
 await X.close();await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
