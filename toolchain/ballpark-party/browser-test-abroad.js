// Run as browser-test.js (see its header).
// Borderline at Christmas ("Christmas abroad"): every other round is a tradition, and the answer is the country it comes from.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-abroad-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8139,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=true;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const phone=async n=>{const p=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',n);await p.tap('#joinB');await sleep(800);return p};
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);
 const T=()=>tv.evaluate(()=>__dg.state());let ts=await T();const code=ts.code,X=await tv.evaluate(()=>__dg.xmas());
 ok(X.bxm.length>=28&&X.bxm.every(b=>b.ci>=0&&b.t.length>60&&b.t.length<170),X.bxm.length+' traditions, every country in the atlas, every text a readable length');
 ok(X.bxm.every(b=>b.t.toLowerCase().indexOf(b.n.toLowerCase())<0),'no tradition gives its own country away by name');
 const A=await phone('Alec'),B=await phone('Chloe');
 await A.tap('[data-act="game"][data-k="bl"]');await sleep(400);await A.tap('#startB');await sleep(900);ts=await T();
 ok(ts.game==='bl'&&ts.xq.length===10&&[1,3,5,7,9].every(q=>ts.xq[q]>=0)&&[0,2,4,6,8].every(q=>ts.xq[q]===-1),'a Christmas game: rounds 2, 4, 6, 8 and 10 are traditions, the rest are outlines');
 ok(new Set(ts.ids).size===10,'ten different countries in the match');
 ok([1,3,5,7,9].every(q=>{const b=X.bxm[ts.xq[q]],o=ts.opts[q],bad=b.x?b.x.split(','):[];return b.ci===ts.ids[q]&&o.length===4&&new Set(o).size===4&&o.indexOf(b.ci)>=0&&o.every(ci=>X.bxm.some(y=>y.ci===ci))&&o.every(ci=>ci===b.ci||bad.indexOf(X.bxm.find(y=>y.ci===ci).n)<0)}),'each tradition has its own country and three other tradition countries, never one that shares the custom');
 ok(ts.tot===16500&&await tv.evaluate(()=>!!document.querySelector('.bmap svg .bland')&&!document.querySelector('.bxm')&&document.getElementById('bq').textContent==='Which country is this?'),'round 1 is an outline, 15 seconds');
 let r=await tv.evaluate(()=>__dg.answer());await A.tap('.bob[data-k="'+r+'"]');await sleep(200);await B.tap('.bob[data-k="'+r+'"]');await sleep(1500);
 ok(await A.evaluate(()=>document.getElementById('bnext').textContent)==='Next tradition','the phone says a tradition is next');
 await A.tap('#bnext');await sleep(700);ts=await T();
 const b=X.bxm[ts.xq[1]];
 ok(ts.qi===1&&ts.ph==='q'&&ts.tot===23500,'round 2: 22 seconds, because there is reading to do');
 ok(await tv.evaluate(t=>document.querySelector('.bxm p').textContent===t&&!document.querySelector('.bmap svg')&&document.getElementById('bq').textContent==='Whose Christmas is this?'&&/Tradition 2 of 10/.test(document.getElementById('tmid').textContent),b.t),'the TV shows the tradition, not an outline');
 ok(await A.evaluate(t=>{const q=document.getElementById('bqT');return q.textContent===t&&q.classList.contains('bxq')},b.t)&&await A.evaluate(()=>document.querySelectorAll('.bob').length)===4,'the phone has the tradition too, and four countries');
 const fits=await tv.evaluate(()=>{const m=document.querySelector('.bmap'),p=document.querySelector('.bxm');return p.scrollHeight<=m.clientHeight+1&&p.scrollWidth<=m.clientWidth+1});ok(fits,'the tradition fits its panel on the TV');
 await tv.screenshot({path:SHOTS+'/tv-tradition.png'});await A.screenshot({path:SHOTS+'/ph-tradition.png'});
 r=await tv.evaluate(()=>__dg.answer());await A.tap('.bob[data-k="'+((r+1)%4)+'"]');await sleep(250);await B.tap('.bob[data-k="'+r+'"]');await sleep(1600);ts=await T();
 ok(ts.ph==='r'&&ts.pl[0].p[1]===0&&ts.pl[1].p[1]===125,'Alec wrong, Chloe right and fastest: 0 to 125');
 ok(await tv.evaluate(n=>!!document.querySelector('.bmap.bxr svg .bland')&&!!document.querySelector('.bmap.bxr p')&&document.getElementById('bq').textContent===n,b.n)&&await A.evaluate(n=>{const q=document.getElementById('bqT');return q.textContent==='It’s '+n+'.'&&!q.classList.contains('bxq')},b.n),'the reveal draws the country and names it, with the tradition underneath');
 await tv.screenshot({path:SHOTS+'/tv-tradition-reveal.png'});await A.screenshot({path:SHOTS+'/ph-tradition-reveal.png'});
 // the longest tradition must fit too
 const longest=X.bxm.reduce((a,y,i)=>y.t.length>X.bxm[a].t.length?i:a,0);
 await A.tap('#bnext');await sleep(700);await tv.evaluate(()=>{});
 r=await tv.evaluate(()=>__dg.answer());await A.tap('.bob[data-k="'+r+'"]');await B.tap('.bob[data-k="'+r+'"]');await sleep(1500);await A.tap('#bnext');await sleep(700);
 ok(await tv.evaluate(i=>__dg.tradition(i),longest),'(test) put the longest tradition on the TV');await sleep(500);
 ok(await tv.evaluate(()=>{const m=document.querySelector('.bmap'),p=document.querySelector('.bxm');return !!p&&p.scrollHeight<=m.clientHeight+1}),'the longest tradition ('+X.bxm[longest].t.length+' letters) fits its panel');
 await tv.screenshot({path:SHOTS+'/tv-tradition-long.png'});await A.screenshot({path:SHOTS+'/ph-tradition-long.png'});
 ok(await A.evaluate(()=>{const v=document.getElementById('vB');return v.scrollHeight<=v.clientHeight+2}),'and the phone screen does not need to scroll');
 // a reload mid-round keeps the tradition
 await tv.reload();await sleep(1200);ts=await T();ok(ts.ph==='q'&&ts.xq[3]===longest&&await tv.evaluate(()=>!!document.querySelector('.bxm p')),'the TV reloads into the same tradition');
 // finish; then with Christmas off there are no traditions
 await tv.evaluate(()=>__dg.end(true));await sleep(600);await A.tap('[data-act="tolobby"]');await sleep(400);await A.tap('#xmB');await sleep(500);await A.tap('[data-act="game"][data-k="bl"]');await sleep(300);await A.tap('#startB');await sleep(800);ts=await T();
 ok(ts.xm===0&&ts.xq.every(x=>x===-1)&&ts.tot===16500,'with Christmas switched off, Borderline is ten outlines again');
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
