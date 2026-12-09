// Run as browser-test.js (see its header).
// Private lines: each phone sends to the TV alone, on a topic of its own, instead of to the whole room. The local relay counts messages and deliveries as Supabase does.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),http=require('http');
const ROOT=path.resolve(__dirname,'../..'),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8177,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const get=p=>new Promise(res=>http.get('http://localhost:'+PORT+p,r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){res(d)}})}));
const tally=st=>{let room={sent:0,delivered:0,kinds:{}},lines={sent:0,delivered:0,n:0,kinds:{}};Object.keys(st).forEach(t=>{const x=/-u-/.test(t)?lines:room;x.sent+=st[t].sent;x.delivered+=st[t].delivered;if(x===lines)x.n++;Object.keys(st[t].kinds).forEach(k=>{x.kinds[k]=(x.kinds[k]||0)+st[t].kinds[k]})});return {room,lines,total:room.sent+room.delivered+lines.sent+lines.delivered}};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=x=>`window.__DGTEST=true;window.__DGXMAS=false;window.__DGAT=12000;${x||''}window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';`;
 const mk=async(o,x)=>{const c=await br.newContext(o);await c.addInitScript(init(x));await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const PH={viewport:{width:390,height:780},hasTouch:true,isMobile:true},NAMES=['Alec','Beth','Chris','Dee','Ed','Fay'];
 const room=async(x)=>{const tv=await mk({viewport:{width:1280,height:720}},x);await tv.goto(BASE+'?screen#new');await sleep(900);const code=(await tv.evaluate(()=>__dg.state())).code,ph=[];
  for(const nm of NAMES){const p=await mk(PH);await p.goto(BASE+'#j='+code);await sleep(250);await p.fill('#nameI',nm);await p.tap('#joinB');await sleep(450);ph.push(p)}return {tv,ph,code}};
 const astro=async R=>{await R.ph[0].tap('[data-act="game"][data-k="ad"]');await sleep(400);await R.ph[0].tap('#startB');for(let j=0;j<60;j++){await sleep(200);if((await R.tv.evaluate(()=>__dg.state().ph))==='q')break}await sleep(4500);      // past the lead-in: fields are reporting
  await get('/__reset');await sleep(6000);const st=tally(await get('/__stats'));return st};
 // six players, private lines
 const R=await room();await sleep(3200);
 let s=await R.tv.evaluate(()=>__dg.state()),pubU=await R.ph[0].evaluate(()=>__dg.state().S.pl.map(p=>p.u));
 ok(s.pl.length===6&&pubU.length===6&&pubU.every(u=>u===1),'six players in, and the TV has a private line open for each');
 await get('/__reset');await sleep(8200);let idle=tally(await get('/__stats'));
 ok(idle.lines.n===6&&idle.lines.sent>=6&&idle.lines.delivered===idle.lines.sent,'while idle each phone’s messages go on its own line and are delivered once, to the TV ('+idle.lines.sent+' sent, '+idle.lines.delivered+' delivered)');
 ok(!idle.room.kinds.p&&Object.keys(idle.room.kinds).every(k=>k==='s'||k==='hl'||k==='hi'),'only the TV’s broadcasts are on the shared topic ('+JSON.stringify(idle.room.kinds)+')');
 const a=await astro(R);const perSec=+(a.total/6).toFixed(1);
 ok(a.lines.kinds.av>=60&&a.lines.delivered===a.lines.sent&&!a.room.kinds.av,'Astro Drop for six: every field report goes to the TV alone, at full speed ('+a.lines.kinds.av+' in six seconds, '+(a.lines.kinds.av/36).toFixed(1)+' a second from each phone)');
 ok(perSec<60,'which is '+perSec+' messages a second as Supabase counts them, against a limit of 100');
 // the TV reloads mid-round: lines come back
 await R.tv.reload();await sleep(4200);pubU=await R.ph[2].evaluate(()=>__dg.state().S.pl.map(p=>p.u));await get('/__reset');await sleep(3000);const after=tally(await get('/__stats'));
 ok(pubU.every(u=>u===1)&&after.lines.sent>0&&after.lines.delivered===after.lines.sent,'after the TV reloads it opens the lines again and the phones go back to them');
 await R.tv.evaluate(()=>__dg.end(true));await sleep(900);ok((await R.tv.evaluate(()=>__dg.state().ph))==='end','the match still finishes');
 for(const p of [R.tv].concat(R.ph))await p.context().close();
 // the same six players on a TV that opens no lines (an older TV): everything still works on the shared topic, at the slower rates
 const O=await room('window.__DGNOPL=true;');await sleep(2500);pubU=await O.ph[0].evaluate(()=>__dg.state().S.pl.map(p=>p.u));
 ok(pubU.every(u=>!u),'(a TV that opens no private lines, as an older build would not)');
 const b=await astro(O);const perSecOld=+(b.total/6).toFixed(1);
 ok(!b.lines.sent&&b.room.kinds.av>0&&b.room.delivered>b.room.sent*4,'there the phones fall back to the shared topic and each message is delivered to everyone ('+b.room.sent+' sent, '+b.room.delivered+' delivered)');
 ok(b.room.kinds.av<a.lines.kinds.av*0.6&&perSecOld<100,'so they slow down to stay inside the limit ('+b.room.kinds.av+' field reports against '+a.lines.kinds.av+'; '+perSecOld+' a second)');
 await O.tv.evaluate(()=>__dg.end(true));await sleep(900);ok((await O.tv.evaluate(()=>__dg.state().ph))==='end'&&(await O.tv.evaluate(()=>__dg.state().pl.length))===6,'and the game plays to the end');
 console.log('six-player Astro Drop: '+perSec+' a second on private lines at full speed; '+perSecOld+' a second on the shared topic slowed down');
 await br.close();relay.kill();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
