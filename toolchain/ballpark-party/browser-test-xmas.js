// Run as browser-test.js (see its header).
// Noodle TV in the Christmas season: the switch, the Christmas sets of Like Minds, Sketch and Yarn; and what happens when players drift off.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-xmas-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8136,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=true;window.__DGYT=6000;window.__DGLT=5000;window.__DGST=7000;window.__DGSP=3000;window.__DGGONE=5000;window.__DGNK=0.3;window.__DGNG=1200;window.__DGNE=1500;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const phone=async n=>{const p=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',n);await p.tap('#joinB');await sleep(800);return p};
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);
 let ts=await tv.evaluate(()=>__dg.state());const code=ts.code,X=await tv.evaluate(()=>__dg.xmas());
 ok(X.season&&ts.xm===1&&X.lmx.length===42&&X.skx.length===60&&Object.keys(X.yxm).length>=45,'in season: Christmas is on; 42 questions, 60 things to draw, '+Object.keys(X.yxm).length+' Yarn boards');
 const A=await phone('Alec'),B=await phone('Alec');ts=await tv.evaluate(()=>__dg.state());
 ok(ts.pl[0].name==='Alec'&&ts.pl[1].name==='Alec 2','two players called Alec: the second is “Alec 2”');
 ok(await tv.evaluate(()=>!!document.querySelector('.xtag')&&document.querySelectorAll('#snow .xfl').length===18&&document.querySelectorAll('#xlights .xb').length===32&&document.querySelectorAll('.xhat').length===2&&!!document.querySelector('.xtree'))&&await A.evaluate(()=>{const b=document.getElementById('xmB');return !b.hidden&&b.getAttribute('aria-checked')==='true'}),'the TV has its tag, festoon lights, a hat on the TV, snowflakes and a tree; the phones show the switch, on');
 await tv.screenshot({path:SHOTS+'/tv-home-xmas.png'});await A.screenshot({path:SHOTS+'/ph-lobby-xmas.png'});
 ok(await tv.evaluate(()=>{const go=document.querySelector('.lobgo').getBoundingClientRect(),m=document.getElementById('tmain').getBoundingClientRect();let hit=0;document.querySelectorAll('.tlink,.tpill').forEach(b=>{const q=b.getBoundingClientRect();if(q.width&&q.left<go.right&&q.right>go.left&&q.top<go.bottom&&q.bottom>go.top)hit=1});const ts=document.querySelectorAll('.gt');return go.height>0&&go.bottom<=m.bottom+1&&!hit&&ts.length===11&&[].every.call(ts,t=>t.scrollWidth<=t.clientWidth+1)}),'all eleven games fit the home screen in a Christmas game, with “Everyone in?” in view');
 // Like Minds: Christmas questions
 await A.tap('[data-act="game"][data-k="lm"]');await sleep(400);await A.tap('#startB');await sleep(600);
 let all=true;for(let q=0;q<8;q++){const pr=await tv.evaluate(()=>__dg.prompt());if(X.lmx.indexOf(pr)<0)all=false;if(q===0)await tv.screenshot({path:SHOTS+'/tv-lm-xmas.png'});
  await A.evaluate(()=>__dg.lmans('sprouts'));await B.evaluate(()=>__dg.lmans('Sprout'));await sleep(1900);await A.tap('#lnext');await sleep(450)}
 ts=await tv.evaluate(()=>__dg.state());ok(all&&ts.ph==='end'&&new Set(ts.ids).size===8,'Like Minds asks eight different Christmas questions');
 await sleep(600);await tv.screenshot({path:SHOTS+'/tv-end-xmas.png'});ok(await tv.evaluate(()=>document.querySelectorAll('#snow .xfl').length)===18,'snow on the final scores');
 // Sketch: Christmas things to draw
 await A.tap('#vEnd [data-act="tolobby"]');await sleep(400);await A.tap('[data-act="game"][data-k="sk"]');await sleep(400);await A.tap('#startB');await sleep(600);ts=await tv.evaluate(()=>__dg.state());
 const names=await tv.evaluate(()=>{const s=__dg.state(),w=__dg.words().length,x=__dg.xmas().skx;return s.sk.opts.map(i=>x[i-w])});
 ok(names.every(n=>X.skx.indexOf(n)>=0)&&await tv.evaluate(()=>!document.getElementById('snow')&&!!document.getElementById('xlights')),'Sketch offers three Christmas things ('+names.join(', ')+'); no snow during play, the lights stay up');
 const D=ts.sk.dr===ts.pl[0].id?A:B;await D.screenshot({path:SHOTS+'/ph-sk-xmas.png'});
 await tv.evaluate(()=>__dg.end(true));await sleep(700);
 // Yarn: boards with a Christmas word, worth double
 await A.tap('#vEnd [data-act="tolobby"]');await sleep(400);await A.tap('[data-act="game"][data-k="yn"]');await sleep(400);await A.tap('#startB');await sleep(500);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.ids.every(i=>X.yxm[i]),'Yarn deals three boards hiding Christmas words: '+ts.ids.map(i=>X.yxm[i].join('/')).join(', '));
 for(let k=0;k<40;k++){if(await A.evaluate(()=>__dg.ylive())&&await B.evaluate(()=>__dg.ylive()))break;await sleep(150)}
 const xs=X.yxm[ts.ids[0]],xw=xs[0],star=await tv.evaluate(()=>__dg.ystar());ok(xs.length>=3&&await A.evaluate(w=>__dg.yword(w),xw)&&await B.evaluate(w=>__dg.yword(w),xw),'both players find “'+xw+'”, one of '+xs.length+' Christmas words on the board');
 ok(/Christmas word/.test(await tv.evaluate(()=>document.querySelector('.yhint').textContent))&&/Christmas word/.test(await A.evaluate(()=>document.getElementById('ycur').textContent)),'the TV says how many are hiding; the phone says he found one');
 await sleep(300);await tv.screenshot({path:SHOTS+'/tv-yn-xmas.png'});await A.screenshot({path:SHOTS+'/ph-yn-xmas.png'});
 for(let k=0;k<60;k++){await sleep(250);ts=await tv.evaluate(()=>__dg.state());if(ts.ph==='r')break}
 ok(ts.ph==='r'&&ts.pl[0].p[0]===(xw.length-2)*5&&ts.pl[1].p[0]===(xw.length-2)*5&&new RegExp('Christmas words: .*'+xw,'i').test(await tv.evaluate(()=>document.querySelector('.ylong').textContent)),'it scores five times over for both ('+ts.pl[0].p[0]+' each): Christmas words never cancel, and the TV lists them at the bell');
 await sleep(900);await tv.screenshot({path:SHOTS+'/tv-yn-xmas-r.png'});
 // Name That Carol: only in a Christmas game; fewer notes, more points
 await tv.evaluate(()=>__dg.end(true));await sleep(600);await A.tap('#vEnd [data-act="tolobby"]');await sleep(400);
 const tunes=await tv.evaluate(()=>__dg.tunes());
 ok(tunes.length===23&&new Set(tunes.map(x=>x.n)).size===23&&tunes.every(x=>x.notes>=13&&x.secs>=4&&x.secs<=16&&x.plan.st.length>=3&&x.plan.st[0].c===3),'23 tunes, each 13 notes or more and 4 to 16 seconds, each with three or four clues ('+Math.min.apply(null,tunes.map(x=>x.secs))+' to '+Math.max.apply(null,tunes.map(x=>x.secs))+' s)');
 ok(await A.evaluate(()=>!!document.querySelector('[data-act="game"][data-k="nc"]'))&&/Name That Carol/.test(await tv.evaluate(()=>document.querySelector('.gts').textContent)),'Name That Carol is on the list in a Christmas game');
 await tv.screenshot({path:SHOTS+'/tv-home-nc.png'});
 await A.tap('[data-act="game"][data-k="nc"]');await sleep(400);await A.tap('#startB');await sleep(500);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.game==='nc'&&ts.ids.length===8&&new Set(ts.ids).size===8&&ts.opts.every((o,i)=>o.length===4&&new Set(o).size===4&&o.includes(ts.ids[i])),'eight tunes, each with four different titles including the right one');
 ok(await A.evaluate(()=>[].every.call(document.querySelectorAll('.bob'),b=>b.disabled)),'no guessing before the first note');
 const peak=()=>tv.evaluate(async()=>{let m=0;const d=new Float32Array(2048);for(let k=0;k<6;k++){__an.getFloatTimeDomainData(d);for(let i=0;i<d.length;i++)m=Math.max(m,Math.abs(d[i]));await new Promise(r=>setTimeout(r,25))}return m});
 const waitSt=async n=>{for(let k=0;k<200;k++){const s=await tv.evaluate(()=>__dg.state());if(s.ph!=='q'||s.ncp>=n)return s;await sleep(100)}};
 const want=[[0,100],[1,75],[2,50],[9,25]];let expA=0;
 for(let q=0;q<8;q++){ts=await tv.evaluate(()=>__dg.state());const r=await tv.evaluate(()=>__dg.answer()),nst=tunes[ts.ids[q]].plan.st.length,[stg,pts]=want[q%4],at=Math.min(stg,nst-1);
  ts=await waitSt(at);if(q===1){await sleep(200);await tv.screenshot({path:SHOTS+'/tv-nc-q.png'});await A.screenshot({path:SHOTS+'/ph-nc-q.png'})}
  await A.tap('.bob[data-k="'+r+'"]');await sleep(250);
  if(q===2){ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='q'&&ts.pl[0].lk===1,'Alec has answered; the tune plays on for the other player')}
  if(q<6)await B.tap('.bob[data-k="'+((r+1)%4)+'"]');                      // wrong; in the last two rounds Alec 2 says nothing and the clock ends it
  for(let k=0;k<200;k++){ts=await tv.evaluate(()=>__dg.state());if(ts.ph==='r')break;await sleep(150)}
  const exp=at>=nst-1?25:[100,75,50][at];expA+=exp;
  ok(ts.pl[0].p[q]===exp&&ts.pl[1].p[q]===0,'tune '+(q+1)+' ('+tunes[ts.ids[q]].n+'): right after clue '+(at+1)+' of '+nst+' scores '+ts.pl[0].p[q]+'; '+(q<6?'a wrong guess':'no answer')+' scores nothing');
  if(q===1){await sleep(500);await tv.screenshot({path:SHOTS+'/tv-nc-r.png'});await B.screenshot({path:SHOTS+'/ph-nc-r.png'})}
  // 11 Dec 2026 (Alec: "sometimes the notes persisted when moving to a new song"): the whole tune played at a reveal must stop when the next round opens
  if(q===3){await sleep(2700);const loud=await peak(),c0=await tv.evaluate(()=>__dg.carol());await A.tap('#bnext');await sleep(450);const quiet=await peak(),c1=await tv.evaluate(()=>__dg.carol());
   ok(loud>0.02&&c0.live>4&&c0.game,'(test) the whole tune is sounding after the reveal (level '+loud.toFixed(3)+', '+c0.live+' notes still to come)');
   ok(quiet<0.004&&c1.live===0,'Next: the old tune is cut off before the new round’s first note (level '+quiet.toFixed(4)+', '+c1.live+' notes left)');continue}
  if(q===4){await sleep(700);await A.tap('#bnext');await sleep(900);const quiet=await peak();ok(quiet<0.004,'Next before the whole tune has begun: none of it sounds over the new round (level '+quiet.toFixed(4)+')');continue}
  await sleep(1100);await A.tap('#bnext');await sleep(450)}
 ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='end'&&ts.pl[0].sc===expA&&ts.pl[1].sc===0,'over after eight tunes: '+ts.pl[0].sc+' to '+ts.pl[1].sc);
 await sleep(500);{const c=await tv.evaluate(()=>__dg.carol());ok(c.live===0&&!c.game,'and the last tune does not play on over the result ('+c.live+' notes left)')}
 await A.tap('#vEnd [data-act="tolobby"]');await sleep(400);const C3=await phone('Bridglet');await A.tap('[data-act="game"][data-k="yn"]');await sleep(400);await A.tap('#startB');await sleep(800);
 // 11 Dec 2026 (Alec's photo, "Bottom row cut off"): Yarn for three at Christmas. The column beside the board was taller than the screen and pushed the board's bottom row out of sight.
 {await sleep(4600);const y=await tv.evaluate(()=>{const M=document.getElementById('tmain').getBoundingClientRect(),bot=q=>[].map.call(document.querySelectorAll(q),e=>e.getBoundingClientRect()),t=bot('.ybd .yt'),c=bot('.ycards .tcard');
   return {tiles:t.length,cards:c.length,over:Math.round(Math.max.apply(null,t.concat(c).map(r=>r.bottom))-M.bottom),above:Math.round(M.top-Math.min.apply(null,t.concat(c).map(r=>r.top))),hint:/Christmas words are hiding/.test(document.querySelector('.yhint').textContent),letters:[].every.call(document.querySelectorAll('.ybd .yt'),e=>/^[A-Z]|Qu$/.test(e.textContent))}});
  ok(y.tiles===16&&y.cards===3&&y.hint&&y.letters&&y.over<=0&&y.above<=0,'Yarn for three at Christmas: all sixteen tiles and all three cards are inside the screen ('+(-y.over)+' px to spare at the bottom)');await tv.screenshot({path:SHOTS+'/tv-yarn-3.png'})}
 // everyone walks off mid-game: the TV goes home
 const t0=Date.now();await A.context().close();await B.context().close();await C3.context().close();for(let k=0;k<60;k++){await sleep(500);ts=await tv.evaluate(()=>__dg.state());if(ts.ph==='lobby')break}
 ok(ts.ph==='lobby'&&ts.pl.length===3,'all three phones gone mid-game: after '+Math.round((Date.now()-t0)/1000)+' s the TV is back on its home screen, seats kept');
 // the switch
 const C=await phone('Chloe');await C.tap('#xmB');await sleep(500);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.xm===0&&await C.evaluate(()=>!document.querySelector('[data-act="game"][data-k="nc"]'))&&await tv.evaluate(()=>!document.querySelector('.xtag')&&!document.getElementById('snow')&&!document.getElementById('xlights')&&!document.querySelector('.xhat'))&&await C.evaluate(()=>document.getElementById('xmB').getAttribute('aria-checked')==='false'),'a phone switches Christmas off: the tag, the snow and Name That Carol go');
 const E=await phone('Eve');await C.tap('[data-act="game"][data-k="lm"]');await sleep(400);await C.tap('#startB');await sleep(600);
 ok(X.lmx.indexOf(await tv.evaluate(()=>__dg.prompt()))<0,'and Like Minds is back to its everyday questions');
 // Sketch skips a drawer who is away
 await tv.evaluate(()=>__dg.end(true));await sleep(500);const F=await phone('Fay');await C.tap('#vEnd [data-act="tolobby"]');await sleep(300);
 ts=await tv.evaluate(()=>__dg.state());const here=ts.pl.filter(p=>!p.aw).map(p=>p.name);
 await C.tap('[data-act="game"][data-k="sk"]');await sleep(300);await C.tap('#startB');await sleep(500);ts=await tv.evaluate(()=>__dg.state());
 const drs=[];for(let q=0;q<4;q++){ts=await tv.evaluate(()=>__dg.state());if(ts.ph==='end')break;drs.push(ts.pl.find(p=>p.id===ts.sk.dr).name);await tv.evaluate(()=>{const s=__dg.state();});
  for(let k=0;k<80;k++){await sleep(250);ts=await tv.evaluate(()=>__dg.state());if(ts.ph==='r')break}await sleep(1600);await C.tap('#snext');await sleep(500)}
 ok(drs.length===4&&drs.every(n=>here.indexOf(n)>=0),'Sketch turns go only to players who are there ('+drs.join(', ')+'), never to the two Alecs who left');
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
