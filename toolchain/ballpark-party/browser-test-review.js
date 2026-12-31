// Run as browser-test.js (see its header).
// Regressions from the 9 Dec 2026 review: things a soak test and a look at every screen turned up.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-review-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8153,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const bp=require(path.join(ROOT,'toolchain/ballpark-party/build.js')),PACKS=new Function(bp.packs()+'\nreturn PACKS')();
let LONG='',n=0;PACKS.forEach(p=>p.q.forEach((f,i)=>{if(f[0].length>n){n=f[0].length;LONG=p.k+':'+i}}));
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=true;window.__DGAT=14000;window.__DGAD=8;window.__DGGT=20000;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);
 ok(await tv.evaluate(()=>{const e=document.querySelector('.codeh');return !!e&&/Go to dailynoodle\.co\.uk\/tv on your phone and type this code/.test(e.textContent)&&e.getBoundingClientRect().bottom<=innerHeight}),'the TV tells people without a camera to go to dailynoodle.co.uk/tv');
 const T=()=>tv.evaluate(()=>__dg.state());let ts=await T();const code=ts.code;
 const first=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await first.goto(BASE+'#j='+code);await sleep(400);
 ok(await first.evaluate(()=>/Nine games/.test(document.body.textContent)&&/What you need:/.test(document.body.textContent)&&/Astro Drop \(merge planets\) and Crazy Golf/.test(document.body.textContent)&&!/Five games so far/.test(document.body.textContent)),'the join page says what you need and lists all eight games');
 await first.fill('#nameI','Alec');await first.tap('#joinB');await sleep(800);
 const phone=async nm=>{const p=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',nm);await p.tap('#joinB');await sleep(800);return p};
 const A=first,B=await phone('Evelyn-Rose'),C=await phone('Christopher');      // long names: the widest cards
 // the phone's lobby: nine games at Christmas, and Start still on the first screen
 const lob=await A.evaluate(()=>{const b=document.getElementById('startB').getBoundingClientRect(),s=document.getElementById('lobSub').getBoundingClientRect();return {tiles:document.querySelectorAll('#gms .gm').length,start:Math.round(b.bottom),sub:Math.round(s.bottom),h:innerHeight,wide:[].some.call(document.querySelectorAll('#gms .gm'),t=>t.scrollWidth>t.clientWidth+1)}});
 ok(lob.tiles===11&&lob.start<=lob.h&&!lob.wide,'eleven games in the phone’s lobby and Start is on the first screen (its bottom edge at '+lob.start+' of '+lob.h+')');
 await A.screenshot({path:SHOTS+'/ph-lobby-9.png'});
 await A.tap('[data-act="game"][data-k="bl"]');await sleep(400);ok(await A.evaluate(()=>/^Name the country from its outline/.test(document.getElementById('lobSub').textContent)),'what the chosen game is shows under Start');
 await A.tap('[data-act="game"][data-k="bp"]');await sleep(400);
 // Ballpark's reveal with three players and the longest question: all three result cards on screen, with Christmas on and off
 const cardsFit=()=>tv.evaluate(()=>{const m=document.getElementById('tmain').getBoundingClientRect(),c=[...document.querySelectorAll('.trow .tcard')];return {n:c.length,over:Math.round(Math.max.apply(null,c.map(e=>e.getBoundingClientRect().bottom))-m.bottom),side:Math.round(Math.max.apply(null,c.map(e=>Math.max(m.left-e.getBoundingClientRect().left,e.getBoundingClientRect().right-m.right)))),rows:new Set(c.map(e=>Math.round(e.getBoundingClientRect().top))).size}});
 for(const xm of [true,false]){
  if(!xm){await A.tap('#xmB');await sleep(500)}
  await A.tap('#startB');await sleep(1300);ok(await tv.evaluate(id=>__dg.ask(id),LONG),'(test) the longest question, '+n+' letters'+(xm?', Christmas on':', Christmas off'));await sleep(500);
  let k=0;for(const p of [A,B,C]){const sel=k%2?'[data-act="plus"]':'[data-act="minus"]';for(let t=0;t<k*9+3;t++)await p.tap(sel).catch(()=>{});await p.tap('#act');await sleep(100);k++}
  for(let j=0;j<60;j++){await sleep(200);ts=await T();if(ts.ph==='r')break}await sleep(4500);const f=await cardsFit();
  ok(ts.ph==='r'&&f.n===3&&f.over<=0&&f.side<=0,'all three result cards are on screen at the reveal ('+(f.over<=0?-f.over+' px to spare':f.over+' px off the bottom')+', '+f.rows+' row'+(f.rows>1?'s':'')+')');
  await tv.screenshot({path:SHOTS+'/tv-bp-long-'+(xm?'xmas':'plain')+'.png'});
  await tv.evaluate(()=>__dg.end(true));await sleep(900);
  if(xm){const hit=await tv.evaluate(()=>{const x=document.querySelector('.xman'),f=document.getElementById('tfoot');if(!x||!f)return -1;const r=document.createRange();r.selectNodeContents(f);const a=x.getBoundingClientRect(),b=r.getBoundingClientRect();return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top?1:0});
   ok(hit===0,'on the Christmas end screen the snowman stands clear of the line at the bottom');await tv.screenshot({path:SHOTS+'/tv-end-xmas.png'})}
  ok(await tv.evaluate(()=>document.querySelectorAll('.conf').length>0),'confetti on the end screen');
  await A.tap('#vEnd [data-act="tolobby"]');await sleep(600);
  ok(await tv.evaluate(()=>document.querySelectorAll('.conf').length===0),'and none left over once the TV is back on the home screen')}
 // Crazy Golf: the TV reloads while a ball is rolling; the player can still putt afterwards
 const pull=async(p,a,pw)=>{const r=await p.evaluate(()=>{const b=document.getElementById('gpad').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2,z:Math.min(b.width,b.height)}}),L=12+pw*r.z*0.38;await p.mouse.move(r.x,r.y);await p.mouse.down();for(let q=1;q<=5;q++){await p.mouse.move(r.x-Math.cos(a)*L*q/5,r.y-Math.sin(a)*L*q/5);await sleep(30)}await sleep(120);await p.mouse.up()};
 await A.tap('[data-act="game"][data-k="gf"]');await sleep(500);await A.tap('#startB');await sleep(3300);
 await pull(A,0.5,0.9);await sleep(350);ts=await T();ok(ts.pl[0].gn===1&&ts.pl[0].gm===1,'Alec’s ball is rolling');
 await tv.reload();await sleep(1800);ts=await T();
 ok(ts.ph==='q'&&ts.pl[0].gn===1&&ts.pl[0].gm===0&&await A.evaluate(()=>!document.getElementById('gpad').classList.contains('off')),'the TV reloads mid-roll: his putt still counts and his pad is live again');
 await pull(A,0,0.3);await sleep(600);ts=await T();ok(ts.pl[0].gn===2,'and he can putt again');
 await tv.evaluate(()=>__dg.end(true));await sleep(900);await A.tap('#vEnd [data-act="tolobby"]');await sleep(600);
 // Astro Drop Versus: the phone's link drops for a few seconds mid-round; the game on the phone plays on
 const fr=p=>p.frames().find(f=>/astro-drop\.html\?versus/.test(f.url()));
 await A.tap('[data-act="game"][data-k="ad"]');await sleep(1600);await A.tap('#startB');await sleep(4600);
 await A.touchscreen.tap(120,330);await sleep(450);await A.touchscreen.tap(250,330);await sleep(600);
 await A.context().setOffline(true);await sleep(2600);
 let g=await fr(A).evaluate(()=>__dg.state());const n0=g.n;
 ok(g.state==='play'&&await A.evaluate(()=>document.getElementById('adlay').classList.contains('on')),'Alec’s phone loses the link mid-round: Astro Drop is still on his screen and still running');
 await A.touchscreen.tap(180,330);await sleep(700);g=await fr(A).evaluate(()=>__dg.state());ok(g.n===n0+1||g.score>0,'and he can keep dropping');
 await A.context().setOffline(false);await sleep(3200);ts=await T();g=await fr(A).evaluate(()=>__dg.state());
 ok(ts.ph==='q'&&ts.pl[0].lk===0&&g.state==='play'&&await A.evaluate(()=>document.getElementById('adlay').classList.contains('on')),'the link comes back: his round has not been ended for him');
 for(let j=0;j<80;j++){await sleep(250);ts=await T();if(ts.ph==='r')break}g=await fr(A).evaluate(()=>__dg.state());
 ok(ts.ph==='r'&&ts.pl[0].p[0]===Math.round(g.score),'at time, his full score counts ('+ts.pl[0].p[0]+')');
 // big scores get a comma
 await sleep(1400);await A.tap('#anext');await sleep(4800);await tv.evaluate(()=>__dg.end(true));await sleep(900);ts=await T();
 ok(ts.pl[0].sc>=1500&&await tv.evaluate(()=>/\d,\d\d\d/.test(document.getElementById("tmain").textContent))&&/\d,\d\d\d/.test(await A.evaluate(()=>document.getElementById('eS').textContent)),'a score over a thousand is written with its comma on the TV and the phone');
 await tv.screenshot({path:SHOTS+'/tv-end-big.png'});
 // 10 Dec 2026: the iPhone note, and a room code after "?" (what a short link passes on)
 {const c=await br.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await c.addInitScript("window.__DGTEST=true;window.__DGXMAS=false;window.__DGIOS=true;window.__DGWS='ws://localhost:"+PORT+"/realtime/v1/websocket?vsn=1.0.0';");await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();
  await p.goto(BASE);await sleep(2200);ok(await p.evaluate(()=>!document.getElementById('iosH').hidden&&document.getElementById('castB').hidden&&/can’t put Noodle TV on the telly from here/.test(document.getElementById('iosH').textContent)),'on an iPhone, where the TV cannot be started, the join page says so and what to do instead');
  await p.goto(BASE.replace('.html','.html?via=share&j=wxyz'));await sleep(900);ok(await p.evaluate(()=>document.getElementById('codeI').value==='WXYZ'),'a room code after "?" in the address fills in the code, as one after "#" does');await c.close()}
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
