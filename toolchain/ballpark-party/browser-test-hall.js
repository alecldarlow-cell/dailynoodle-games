// Run as browser-test.js (see its header).
// The hall of fame (kept on the TV and on every phone, merged when they meet), the house-record banner and the share card.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||fs.mkdtempSync(path.join(os.tmpdir(),'ntv-hall-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8173,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=false;window.__DGNI=1500;window.__DGNB=60000;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';
  try{navigator.canShare=()=>true;navigator.share=d=>{window.__shared={n:d.files[0].name,size:d.files[0].size,type:d.files[0].type,text:d.text};return Promise.resolve()}}catch(e){}`;
 const mk=async o=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const PH={viewport:{width:390,height:780},hasTouch:true,isMobile:true};
 const newTv=async()=>{const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);return tv};
 let jn=0;const join=async(p,code,nm)=>{await p.goto(BASE+'?v='+(++jn)+'#j='+code);      /* a new address each time: a change of hash alone would not reload the page */
 await sleep(400);if(nm&&await p.evaluate(()=>!document.getElementById('nameI').closest('[hidden]')&&document.getElementById('joinB').offsetParent!==null).catch(()=>false)){await p.fill('#nameI',nm);await p.tap('#joinB')}await sleep(900)};
 const tv=await newTv(),code=(await tv.evaluate(()=>__dg.state())).code,T=()=>tv.evaluate(()=>__dg.state());
 const A=await mk(PH),B=await mk(PH),C=await mk(PH);await join(A,code,'Alec');await join(B,code,'Beth');await join(C,code,'Chris');
 const phall=p=>p.evaluate(()=>(JSON.parse(localStorage.getItem('digi-ballpark-party-v1')||'{}').hall||[]).length);
 // nothing yet
 await B.tap('#hallB');await sleep(600);ok(await tv.evaluate(()=>/Nothing here yet/.test(document.getElementById('tmain').textContent)&&/Hall of fame/.test(document.getElementById('tmid').textContent))&&await A.evaluate(()=>/^Close/.test(document.getElementById('hallB').textContent)),'any phone opens the hall of fame on the TV: empty to begin with, and every phone can close it');
 await A.tap('#hallB');await sleep(600);ok(await tv.evaluate(()=>!!document.querySelector('.lob')),'and closes it');
 // a match goes in; the phones get a copy
 await tv.evaluate(()=>__dg.end(false));await sleep(1200);let st=await tv.evaluate(()=>__dg.hstats()),ev=await tv.evaluate(()=>__dg.hall());
 ok(ev.length===1&&ev[0].k==='g'&&ev[0].g==='bp'&&ev[0].r.length===3&&st.games===1&&st.rec.bp&&st.rec.bp.sc>0,'a finished match is one entry: the game, the three players and their scores (record '+(st.rec.bp&&st.rec.bp.sc)+')');
 await sleep(1500);ok(await phall(A)===1&&await phall(B)===1&&await phall(C)===1,'every phone in the room now holds a copy');
 ok(!(await tv.evaluate(()=>document.getElementById('tlead').classList.contains('on'))),'the first match of a game sets its record quietly');
 // a better match beats the record
 const first=st.rec.bp.sc;await A.tap('#vEnd [data-act="tolobby"]');await sleep(500);await tv.evaluate(()=>__dg.end(true));await sleep(3600);st=await tv.evaluate(()=>__dg.hstats());
 const ban=await tv.evaluate(()=>({on:document.getElementById('tlead').classList.contains('on'),t:document.getElementById('tlead').textContent}));
 ok(st.rec.bp.sc>first&&st.rec.bp.name==='Alec'&&ban.on&&/^New house record! Alec [\d,]+ in Ballpark$/.test(ban.t),'beating it brings up the banner ('+ban.t+')');await tv.screenshot({path:SHOTS+'/tv-record-banner.png'});
 // a night
 await A.tap('#vEnd [data-act="tolobby"]');await sleep(500);await A.tap('#ntRow [data-n="3"]');await sleep(500);await tv.evaluate(()=>__dg.order(['lm','ch','yn']));await sleep(1800);
 for(let g=0;g<3;g++){await tv.evaluate(()=>__dg.end(true));await sleep(900);if(g<2){await B.tap('[data-act="ngo"]');await sleep(1200)}}
 let s=await T();ev=await tv.evaluate(()=>__dg.hall());st=await tv.evaluate(()=>__dg.hstats());const al=st.pl.find(p=>p.name==='Alec');
 ok(s.ph==='nf'&&ev.length===6&&ev.filter(e=>e.k==='n').length===1&&ev[5].k==='n'&&ev[5].won.length===1&&st.nights===1&&al.nights===1&&al.games===5,'a night adds its three games and the night itself: Alec has one night and five games');
 ok(ev.find(e=>e.g==='yn').s===1&&!st.rec.yn&&!!st.rec.lm&&!!st.rec.ch,'Yarn was trimmed to two boards for the night, so it sets no house record; the whole matches do');
 // the share card
 await sleep(1200);ok(await A.evaluate(()=>!document.getElementById('nShare').hidden),'at the end of a night each phone has Share the result');
 const url=await A.evaluate(()=>__dg.card());fs.writeFileSync(SHOTS+'/share-card.png',Buffer.from(url.split(',')[1]||'','base64'));
 const {PNG}=require('pngjs'),png=PNG.sync.read(fs.readFileSync(SHOTS+'/share-card.png'));let dark=0,col=0;for(let i=0;i<png.data.length;i+=4*97){const r=png.data[i],g=png.data[i+1],b=png.data[i+2];if(r<70&&g<70&&b<90)dark++;if(Math.max(r,g,b)-Math.min(r,g,b)>70)col++}
 ok(png.width===1080&&png.height===1350&&dark>40&&col>200,'the card is a 1080 by 1350 picture with writing and the podium on it');
 await A.tap('#nShare');await sleep(900);const sh=await A.evaluate(()=>window.__shared||null);
 ok(sh&&sh.n==='noodle-night.png'&&sh.type==='image/png'&&sh.size>20000&&/^Alec won our Noodle Night\. https:\/\/dailynoodle\.co\.uk\/tv$/.test(sh.text),'Share hands the picture to the phone’s share sheet, with the short link ('+(sh&&Math.round(sh.size/1024))+' KB)');
 // the hall of fame screen
 await C.tap('#nEnd [data-act="tolobby"]');await sleep(600);await C.tap('#hallB');await sleep(800);
 const hof=await tv.evaluate(()=>{const m=document.getElementById('tmain').getBoundingClientRect(),rows=[...document.querySelectorAll('.hof .hrow,.hof .hrec')];return {nights:[...document.querySelectorAll('.hof .hrow .hnm')].map(e=>e.textContent),crowns:document.querySelectorAll('.hof .hrow:first-of-type .hcr .kn').length,recs:[...document.querySelectorAll('.hrec b')].map(e=>e.textContent),fresh:document.querySelectorAll('.hrec.new').length,over:Math.round(Math.max.apply(null,rows.map(e=>e.getBoundingClientRect().bottom))-m.bottom),mid:document.getElementById('tmid').textContent}});
 ok(hof.nights[0]==='Alec'&&hof.crowns===1&&hof.recs.join()==='Ballpark,Like Minds,Charades'&&hof.fresh===1&&hof.over<=0&&/1 night · 5 games so far/.test(hof.mid),'the TV’s hall of fame: Alec first with a crown, a record for each game played whole, tonight’s beaten record marked, all on screen');
 await tv.screenshot({path:SHOTS+'/tv-hall.png'});await A.screenshot({path:SHOTS+'/ph-lobby-hall.png'});
 // a phone carries it to another TV, and a new phone picks it up here
 const tv2=await newTv(),code2=(await tv2.evaluate(()=>__dg.state())).code;ok((await tv2.evaluate(()=>__dg.hall())).length===0,'(a second TV, with nothing in its hall of fame)');
 await join(A,code2);await sleep(2500);const ev2=await tv2.evaluate(()=>__dg.hall()),st2=await tv2.evaluate(()=>__dg.hstats());
 ok(ev2.length===6&&st2.nights===1&&st2.pl.find(p=>p.name==='Alec').games===5&&st2.rec.bp.sc===st.rec.bp.sc,'Alec’s phone joins it and the second TV has the whole hall of fame');
 const D=await mk(PH);await join(D,code,'Dee');await sleep(2500);ok(await phall(D)===6,'a new phone joining the first TV is given it too');
 await tv2.evaluate(()=>__dg.end(true));await sleep(2200);ok((await tv2.evaluate(()=>__dg.hall())).length===7&&await phall(A)===7,'a game on the second TV is added there and on Alec’s phone');
 await join(A,code,'Alec');await sleep(2800);ok((await tv.evaluate(()=>__dg.hall())).length===7&&await phall(B)===7,'and when he comes back, the first TV and the phones still on it catch up');
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
