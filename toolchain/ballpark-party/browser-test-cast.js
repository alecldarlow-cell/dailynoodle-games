// Noodle TV: the Cast receiver (?tv) and the Start on the TV button, against stand-ins for Google's two Cast scripts.
// Run as browser-test.js (see its header). Real casting can only be tested on a registered Chromecast.
const {chromium}=require('playwright-core'),{fork}=require('child_process');
const path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'bpp-cast-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8126,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const RX=`window.__rx={};window.cast={framework:{system:{MessageType:{JSON:'JSON'},EventType:{SENDER_CONNECTED:'senderconnected',READY:'ready'}},
 CastReceiverOptions:function(){},CastReceiverContext:{getInstance(){return{sendCustomMessage(ns,id,d){(__rx.sent=__rx.sent||[]).push([ns,id,d])},addCustomMessageListener(ns,f){__rx.ns=ns;__rx.msg=f},
 addEventListener(t,f){(__rx.ev=__rx.ev||{})[t]=f},start(o){__rx.opts=o;setTimeout(()=>__rx.ev.ready({}),50)},stop(){__rx.stopped=(__rx.stopped||0)+1}}}}}};`;
const TX=`window.chrome=window.chrome||{};chrome.cast={AutoJoinPolicy:{ORIGIN_SCOPED:'origin_scoped'}};window.__tx={};
 (function(){let L={},cur=null;const mk=(mute,old)=>({addMessageListener(ns,f){L[ns]=f},sendMessage(ns,m){__tx.sentNs=ns;(__tx.sent=__tx.sent||[]).push(m);
   if(!mute&&(old||__tx.sent.length>=2))setTimeout(()=>L[ns]&&L[ns](ns,JSON.stringify(old?{t:'room',code:'OLDD'}:{t:'room',code:window.__MOCKCODE,b:'zzzzz'})),30);return Promise.resolve()}}),sess=mk(false);
 window.cast={framework:{CastContextEventType:{SESSION_STATE_CHANGED:'sessionstatechanged'},SessionState:{SESSION_STARTED:'SESSION_STARTED',SESSION_RESUMED:'SESSION_RESUMED'},
  CastContext:{getInstance(){return{setOptions(o){__tx.opts=o},addEventListener(t,f){__tx.on=f},getCurrentSession(){return cur},endCurrentSession(stop){__tx.ended=(__tx.ended||0)+1;__tx.endStop=stop;cur=null},
   requestSession(){__tx.req=(__tx.req||0)+1;if(window.__CASTFAIL)return Promise.reject(window.__CASTFAIL);return new Promise(r=>setTimeout(()=>{cur=sess;__tx.on({sessionState:'SESSION_STARTED',session:sess});r()},100))}}}}}};
 setTimeout(()=>{window.__onGCastApiAvailable&&window.__onGCastApiAvailable(true);if(window.__CASTRESUME||window.__CASTOLD){cur=mk(!window.__CASTOLD,!!window.__CASTOLD);__tx.on({sessionState:'SESSION_RESUMED',session:cur})}},50)})();`;      // __CASTRESUME: Chrome rejoins a TV left running, and that TV never answers
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=false;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o,stub)=>{const c=await br.newContext(o);await c.addInitScript(init);const reqs=[];
  await c.route(/gstatic\.com\/(cast|cv)\//,r=>{reqs.push(r.request().url());const u=r.request().url();if(stub&&/caf_receiver/.test(u))return r.fulfill({contentType:'text/javascript',body:RX});if(stub&&/cast_sender/.test(u))return r.fulfill({contentType:'text/javascript',body:TX});return r.abort()});
  const p=await c.newPage();p.reqs=reqs;p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 // the Chromecast
 const tv=await mk({viewport:{width:1280,height:720}},true);await tv.goto(BASE+'?tv');await sleep(1000);
 const code=(await tv.evaluate(()=>__dg.state())).code;
 const rx=await tv.evaluate(()=>({o:__rx.opts,ns:__rx.ns,pill:document.getElementById('tpill').hidden,v:!!document.getElementById('awk'),playing:document.getElementById('awk')&&!document.getElementById('awk').paused}));
 ok(tv.reqs.some(u=>/caf_receiver\/v3\/cast_receiver_framework\.js/.test(u)),'?tv loads the Cast receiver framework');
 ok(rx.o&&rx.o.disableIdleTimeout===true&&rx.o.skipPlayersLoad===true&&rx.o.customNamespaces['urn:x-cast:uk.co.dailynoodle.tv']==='JSON'&&rx.ns==='urn:x-cast:uk.co.dailynoodle.tv','receiver starts as a non-media app with the Noodle TV message channel');
 ok(rx.pill&&!rx.v,'on the Chromecast: corner buttons hidden, no keep-awake video unless asked for');
 await tv.evaluate(()=>__rx.msg({senderId:'s1',data:{t:'hello'}}));const sent=await tv.evaluate(()=>__rx.sent);
 ok(sent&&sent[0][1]==='s1'&&sent[0][2].t==='room'&&sent[0][2].code===code,'asked for the room, the TV answers with its code '+code);
 await tv.screenshot({path:SHOTS+'/cast-tv.png'});
 // a laptop screen (?screen) must not load the receiver
 const lap=await mk({viewport:{width:1280,height:720}},true);await lap.goto(BASE+'?screen#new');await sleep(700);
 ok(!lap.reqs.some(u=>/caf_receiver/.test(u))&&(await lap.evaluate(()=>__dg.mode))==='tv'&&!(await lap.evaluate(()=>document.getElementById('tpill').hidden)),'?screen is the TV without Cast, corner buttons shown');
 // the phone that casts
 const A=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true},true);await A.addInitScript(c=>{window.__MOCKCODE=c},code);await A.goto(BASE);await sleep(600);
 ok(await A.evaluate(()=>!document.getElementById('castB').hidden),'Start on the TV shows once Chrome says casting is available');
 await A.screenshot({path:SHOTS+'/cast-home.png'});
 const tx=await A.evaluate(()=>__tx.opts);ok(tx.receiverApplicationId==='33DA3C4D','sender uses the Noodle TV app ID');
 await A.fill('#nameI','Alec');await A.tap('#castB');await sleep(400);
 ok(await A.evaluate(()=>document.getElementById('jerr').textContent==='Starting on the TV…'),'shows Starting on the TV…');
 await sleep(2600);const a=await A.evaluate(()=>__dg.state());
 ok(a.room===code&&a.view==='vLobby'&&a.me&&a.me.name==='Alec','the casting phone got the code from the TV and is in the lobby as Alec');
 ok((await A.evaluate(()=>__tx.req))===1,'one cast request');
 ok(await A.evaluate(()=>__tx.sent.every(m=>m.t==='hello'&&/^[0-9a-f]{5}$/.test(m.b))),'the phone tells the TV which build it is on');
 // 9 Dec 2026: the Chromecast had been left running since the night before. Chrome rejoined that old TV, it never answered, and every tap asked the same dead TV again.
 const D=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true},true);await D.addInitScript(c=>{window.__MOCKCODE=c;window.__CASTRESUME=true},code);await D.goto(BASE);await sleep(4800);
 await D.fill('#nameI','Dan');await D.tap('#castB');await sleep(2600);let d=await D.evaluate(()=>({tx:{ended:__tx.ended,stop:__tx.endStop,req:__tx.req},st:__dg.state()}));
 ok(d.tx.ended===1&&d.tx.stop===true&&d.tx.req===1,'a TV left running that stays silent is stopped and started afresh in the one tap');
 ok(d.st.room===code&&d.st.view==='vLobby','and the phone is in the lobby of the fresh TV');
 const E=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true},true);await E.addInitScript(c=>{window.__MOCKCODE=c;window.__CASTRESUME=true},code);await E.goto(BASE);await sleep(700);
 await E.fill('#nameI','Eve');await E.tap('#castB');await sleep(10500);d=await E.evaluate(()=>({tx:{ended:__tx.ended,req:__tx.req},msg:document.getElementById('jerr').textContent}));
 ok(/^The TV didn’t answer\. Tap Start on the TV again/.test(d.msg)&&!d.tx.ended&&!d.tx.req,'tapped straight away, a silent TV gets ten seconds and then the phone says to tap again');
 await E.tap('#castB');await sleep(2600);d=await E.evaluate(()=>({tx:{ended:__tx.ended,req:__tx.req},st:__dg.state()}));
 ok(d.tx.ended===1&&d.tx.req===1&&d.st.room===code&&d.st.view==='vLobby','the second tap stops it, starts afresh and gets in');
 // 10 Dec 2026: and a TV left running that does answer, with a room code but no build stamp (every build before 9 Dec), must not be joined: it would put an old game on the TV
 const G=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true},true);await G.addInitScript(c=>{window.__MOCKCODE=c;window.__CASTOLD=true},code);await G.goto(BASE);await sleep(1800);
 d=await G.evaluate(()=>({tx:{ended:__tx.ended,stop:__tx.endStop,req:__tx.req},st:__dg.state(),code:document.getElementById('codeI').value}));
 ok(d.tx.ended===1&&d.tx.stop===true&&!d.tx.req&&!d.st.room&&d.code!=='OLDD','an old TV that answers with no build stamp is closed, and its room code is not used');
 await G.fill('#nameI','Gus');await G.tap('#castB');await sleep(2600);d=await G.evaluate(()=>({tx:{ended:__tx.ended,req:__tx.req},st:__dg.state()}));
 ok(d.tx.req===1&&d.st.room===code&&d.st.view==='vLobby','and Start on the TV then starts today’s copy and gets in');
 // the Chromecast closes itself rather than sit there: for a phone on a newer build when nobody is playing, and when no phone has spoken for a while
 const mkTv=async extra=>{const p=await mk({viewport:{width:1280,height:720}},true);await p.addInitScript(extra);await p.goto(BASE+'?tv#new');await sleep(1900);return p};
 const tv2=await mkTv('window.__DGCO=1500;');const b2=await tv2.evaluate(()=>document.getElementById('tlink').textContent.match(/\b[0-9a-f]{5}\b/)[0]);
 await tv2.evaluate(b=>__rx.msg({senderId:'s1',data:{t:'hello',b}}),b2);await sleep(900);
 ok(await tv2.evaluate(()=>__rx.sent.length===1&&__rx.sent[0][2].t==='room'&&/^[0-9a-f]{5}$/.test(__rx.sent[0][2].b)&&!__rx.stopped),'a phone on the same build gets the room, and the TV says which build it is on');
 await tv2.evaluate(()=>__rx.msg({senderId:'s2',data:{t:'hello',b:'00000'}}));await sleep(1000);
 ok(await tv2.evaluate(()=>__rx.sent.length===2&&__rx.sent[1][1]==='s2'&&__rx.sent[1][2].t==='stale'&&__rx.stopped===1),'a phone on another build, nobody playing: the TV says it is stale and closes, so the next cast loads the new one');
 const tv3=await mkTv('window.__DGCO=1500;window.__DGCI=6500;');const code3=(await tv3.evaluate(()=>__dg.state())).code;
 const F=await mk({viewport:{width:360,height:640},hasTouch:true,isMobile:true},false);await F.goto(BASE);await F.fill('#codeI',code3);await F.fill('#nameI','Fay');await F.tap('#joinB');await sleep(1500);
 await tv3.evaluate(()=>__rx.msg({senderId:'s3',data:{t:'hello',b:'00000'}}));await sleep(9000);      // phones speak every four seconds
 ok(await tv3.evaluate(()=>__rx.sent.length===1&&__rx.sent[0][2].t==='room'&&!__rx.stopped),'with someone in the room the TV is left alone: another build still gets the room, and it does not close while a phone is there');
 await F.context().close();await sleep(8500);
 ok(await tv3.evaluate(()=>__rx.stopped===1),'once no phone has spoken for the idle time, the Chromecast closes Noodle TV');
 const lap2=await mk({viewport:{width:1280,height:720}},true);await lap2.addInitScript('window.__DGCI=1500;');await lap2.goto(BASE+'?screen#new');await sleep(3200);
 ok(await lap2.evaluate(()=>!!document.getElementById('tmain').innerHTML&&__dg.mode==='tv'),'a laptop screen (?screen) never closes itself');
 // a phone where casting is refused
 const B=await mk({viewport:{width:360,height:640},hasTouch:true,isMobile:true},true);await B.addInitScript(()=>{window.__CASTFAIL='session_error'});await B.goto(BASE);await sleep(500);await B.tap('#castB');await sleep(400);
 ok(await B.evaluate(()=>document.getElementById('jerr').textContent)==='Couldn’t start it on that TV.','a refused cast says so and stays on the join screen');
 // a browser with no Cast (script blocked): no button, joining by code still works
 const C=await mk({viewport:{width:360,height:640},hasTouch:true,isMobile:true},false);await C.goto(BASE);await sleep(500);
 ok(await C.evaluate(()=>document.getElementById('castB').hidden&&document.getElementById('castOr').hidden),'no Cast available: no button');
 await C.fill('#codeI',code);await C.fill('#nameI','Chloe');await C.tap('#joinB');await sleep(1200);
 ok((await C.evaluate(()=>__dg.state())).view==='vLobby','Chloe joins by code');
 await C.screenshot({path:SHOTS+'/cast-nohome.png'});
 await br.close();relay.kill();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
