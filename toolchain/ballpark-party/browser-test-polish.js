// Run as browser-test.js (see its header).
// The TV show polish of 9 Dec 2026: lobby music and its switch, scores held back at a reveal and counted up, the lead-change flash, the countdown and the fanfare.
// Sounds cannot be heard here: the page logs each note it plays (window.__tones, test only) and this checks the notes.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||fs.mkdtempSync(path.join(os.tmpdir(),'ntv-polish-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8159,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=false;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';`;
 const mk=async o=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);await tv.mouse.click(640,360);      // a click, as on a laptop, so sound may play
 const T=()=>tv.evaluate(()=>__dg.state());const code=(await T()).code;
 const phone=async nm=>{const p=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',nm);await p.tap('#joinB');await sleep(800);return p};
 const A=await phone('Alec'),B=await phone('Beth');
 const mus=()=>tv.evaluate(()=>(window.__tones||[]).filter(t=>t[2]==='pad'||t[2]==='hat'||(t[2]==='pluck'&&t[3]===0.03)).length),tones=()=>tv.evaluate(()=>(window.__tones||[]).slice());
 // lobby music
 await sleep(2600);let m1=await mus();const bass=await tv.evaluate(()=>(window.__tones||[]).filter(t=>t[2]==='bass').length),kit=await tv.evaluate(()=>['kick','snare','hat','pad','pluck'].every(k=>(window.__tones||[]).some(t=>t[2]===k)));
 ok(m1>=12&&bass>=1&&kit&&await tv.evaluate(()=>(window.__tones||[]).filter(t=>t[2]==='pad'||t[2]==='hat'||t[2]==='pluck').every(t=>t[3]<=0.06)),'on the home screen the TV plays a soft loop: kick, brushed snare, hats, bass, a pad and broken chords ('+m1+' notes in the first few seconds, all quiet)');
 ok(await A.evaluate(()=>{const b=document.getElementById('muB');return b&&!b.hidden&&b.getAttribute('aria-checked')==='true'&&b.getBoundingClientRect().right<=innerWidth}),'the phone’s lobby has a TV music switch, on');
 await A.tap('#muB');await sleep(1300);const m2=await mus();await sleep(1600);const m3=await mus();
 ok((await T()).mu===0&&m3===m2&&await B.evaluate(()=>document.getElementById('muB').getAttribute('aria-checked')==='false'),'any phone turns it off: the music stops and every phone shows the switch off');
 await B.tap('#muB');await sleep(1600);const m4=await mus();ok(m4>m3,'and back on');
 await A.screenshot({path:SHOTS+'/ph-lobby-music.png'});
 // a game: no music; scores wait at the reveal, then count up
 await A.tap('#startB');await sleep(1500);let ts=await T();ok(ts.ph==='q'&&ts.game==='bp','Ballpark starts');
 const m5=await mus();await sleep(1500);ok(await mus()<=m5+3,'the music stops when a game starts');
 const round=async(ga,gb)=>{const a=await tv.evaluate(()=>__dg.answer());await B.evaluate(v=>__dg.guess(v),a*gb);await B.tap('#act');await A.evaluate(v=>__dg.guess(v),a*ga);await A.tap('#act');for(let j=0;j<40;j++){await sleep(100);ts=await T();if(ts.ph==='r')break}};
 const chips=()=>tv.evaluate(()=>[...document.querySelectorAll('#tsc .tscp')].map(e=>({id:e.dataset.id,t:e.querySelector('b').textContent,add:(e.querySelector('.tadd')||{}).textContent||'',lead:e.classList.contains('lead')})));
 await round(1.12,1);await sleep(900);let c=await chips();const sc=()=>tv.evaluate(()=>__dg.state().pl.map(p=>p.sc));let s1=await sc();
 ok(ts.ph==='r'&&s1[1]>0&&c.every(x=>x.t==='0'&&!x.add),'at the reveal the scores along the top wait while the guesses land (Alec '+s1[0]+', Beth '+s1[1]+' not shown yet)');
 await tv.screenshot({path:SHOTS+'/tv-reveal-held.png'});
 await sleep(2600);c=await chips();await tv.screenshot({path:SHOTS+'/tv-reveal-counted.png'});await sleep(900);const c2=await chips();
 ok(c2[0].t===String(s1[0])&&c2[1].t===String(s1[1])&&c.some(x=>/^\+\d/.test(x.add)),'then they count up to the new scores, with what each player gained ('+c.map(x=>x.add||'nothing').join(', ')+')');
 ok(!(await tv.evaluate(()=>document.getElementById('tlead').classList.contains('on'))),'no lead flash after the first question: someone has to be overtaken');
 let tn=await tones();ok(tn.filter(t=>t[2]==='pluck'&&t[0]>=700&&t[0]<=1200&&t[3]===0.12).length>=5,'blips as the scores count up');
 // second question: Alec overtakes Beth
 await sleep(1200);await A.tap('#act');for(let j=0;j<40;j++){await sleep(100);ts=await T();if(ts.ph==='q'&&ts.qi===1)break}
 await round(1,40);await sleep(4200);const lead=await tv.evaluate(()=>({on:document.getElementById('tlead').classList.contains('on'),t:document.getElementById('tlead').textContent,r:document.getElementById('tlead').getBoundingClientRect().top}));s1=await sc();c=await chips();
 ok(s1[0]>s1[1]&&lead.on&&lead.t==='Alec takes the lead'&&lead.r>=0&&c[0].lead&&!c[1].lead,'Alec goes in front ('+s1.join(' v ')+'): the TV says "Alec takes the lead" and rings his score');
 await tv.screenshot({path:SHOTS+'/tv-lead-flash.png'});
 tn=await tones();ok(tn.some(t=>t[2]==='brass'&&t[0]===1319&&t[3]===0.17)&&tn.some(t=>t[2]==='crash'),'with a rising brass sting and a cymbal');
 // third question: one locks in, and the last five seconds tick down
 await sleep(1500);await A.tap('#act');for(let j=0;j<40;j++){await sleep(100);ts=await T();if(ts.ph==='q'&&ts.qi===2)break}
 const a3=await tv.evaluate(()=>__dg.answer());await B.evaluate(v=>__dg.guess(v),a3);await B.tap('#act');const n0=(await tones()).length;
 for(let j=0;j<230;j++){await sleep(100);ts=await T();if(ts.ph==='r')break}tn=(await tones()).slice(n0).filter(t=>t[2]==='block');
 ok(ts.ph==='r'&&tn.filter(t=>t[0]===990).length>=2&&tn.filter(t=>t[0]===1320).length>=5&&tn.some(t=>t[0]===1760),'the last five seconds of a round tick down: single ticks at five and four, double at three, two and one, and a last pip');
 // the fanfare
 const n1=(await tones()).length;await tv.evaluate(()=>__dg.end(true));await sleep(700);tn=(await tones()).slice(n1);
 ok((await T()).ph==='end'&&tn.some(t=>t[2]==='bell'&&t[0]===2093)&&tn.filter(t=>t[1]===0.62&&t[2]==='brass').length===4&&tn.some(t=>t[2]==='crash'),'the win fanfare runs up on brass, holds a chord with a crash and adds a sparkle of bells');
 await sleep(1500);const m6=await mus();await sleep(1500);ok(await mus()<=m6+1,'no music over the final scores');
 await A.tap('#vEnd [data-act="tolobby"]');await sleep(2200);ok(await mus()>m6+5,'and it comes back on the home screen');
 // the sound check: every sound by name, on the phone or on the TV
 await A.tap('#vLobby [data-act="sck"]');await sleep(500);const rows=await A.evaluate(()=>({open:!document.getElementById('sck').hidden,n:document.querySelectorAll('#sckL .sckr').length,tv:document.querySelectorAll('#sckL [data-sck^="t:"]').length,ph:document.querySelectorAll('#sckL [data-sck^="p:"]').length}));
 ok(rows.open&&rows.n===18&&rows.tv===18&&rows.ph===18,'the phone’s Sound check lists eighteen sounds, each to play on the phone or on the TV');await A.screenshot({path:SHOTS+'/ph-sound-check.png'});
 const n2=(await tones()).length;await A.tap('#sckL [data-sck="t:finale"]');await sleep(700);tn=(await tones()).slice(n2);ok(tn.filter(t=>t[2]==='snare').length>40&&tn.some(t=>t[2]==='crash'&&t[1]===6.2),'TV plays the podium’s drum rolls and crash when asked');
 await A.tap('#sckL [data-sck="p:bull"]');await sleep(400);ok(await A.evaluate(()=>(window.__tones||[]).some(t=>t[2]==='bell'&&t[0]===1319)),'Phone plays the bullseye on the phone');
 await A.tap('#sckL [data-sck="p:musicx"]');await sleep(400);ok(await A.evaluate(()=>(window.__tones||[]).some(t=>t[2]==='sleigh')&&(window.__tones||[]).filter(t=>t[2]==='bell'&&t[3]===0.04).length>8),'the Christmas music has its tune on bells, with sleigh bells');
 await A.tap('#sck [data-sck="x"]');await sleep(300);ok(await A.evaluate(()=>document.getElementById('sck').hidden),'and it closes');
 // 11 Dec 2026: a long sound must not carry on under the next thing (the carols were one case; the podium's eight seconds of fanfare under a new game was the same fault)
 {const peak=()=>tv.evaluate(async()=>{let m=0;const d=new Float32Array(2048);for(let k=0;k<8;k++){__an.getFloatTimeDomainData(d);for(let i=0;i<d.length;i++)m=Math.max(m,Math.abs(d[i]));await new Promise(r=>setTimeout(r,25))}return m});
  await tv.evaluate(()=>__dg.sfx('finale'));await sleep(1300);const loud=await peak(),c0=await tv.evaluate(()=>window.__cuts||0);
  await A.tap('[data-act="game"][data-k="bp"]');await sleep(300);await A.tap('#startB');await sleep(1700);const quiet=await peak(),c1=await tv.evaluate(()=>window.__cuts||0);
  ok(loud>0.02,'(test) the podium fanfare is sounding on the TV (level '+loud.toFixed(3)+')');
  ok(c1>c0&&quiet<loud*0.2,'starting a game cuts it off: '+quiet.toFixed(4)+' a second and a half into the game, where it used to play on for six more')}
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
