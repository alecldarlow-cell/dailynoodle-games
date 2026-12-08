// Noodle TV: the Cast receiver (?tv) and the Start on the TV button, against stand-ins for Google's two Cast scripts.
// Run as browser-test.js (see its header). Real casting can only be tested on a registered Chromecast.
const {chromium}=require('playwright-core'),{fork}=require('child_process');
const path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'bpp-cast-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8126,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const RX=`window.__rx={};window.cast={framework:{system:{MessageType:{JSON:'JSON'},EventType:{SENDER_CONNECTED:'senderconnected',READY:'ready'}},
 CastReceiverOptions:function(){},CastReceiverContext:{getInstance(){return{sendCustomMessage(ns,id,d){(__rx.sent=__rx.sent||[]).push([ns,id,d])},addCustomMessageListener(ns,f){__rx.ns=ns;__rx.msg=f},
 addEventListener(t,f){(__rx.ev=__rx.ev||{})[t]=f},start(o){__rx.opts=o;setTimeout(()=>__rx.ev.ready({}),50)}}}}}};`;
const TX=`window.chrome=window.chrome||{};chrome.cast={AutoJoinPolicy:{ORIGIN_SCOPED:'origin_scoped'}};window.__tx={};
 (function(){let L={},cur=null;const sess={addMessageListener(ns,f){L[ns]=f},sendMessage(ns,m){__tx.sentNs=ns;(__tx.sent=__tx.sent||[]).push(m);
   if(__tx.sent.length>=2)setTimeout(()=>L[ns]&&L[ns](ns,JSON.stringify({t:'room',code:window.__MOCKCODE})),30);return Promise.resolve()}};
 window.cast={framework:{CastContextEventType:{SESSION_STATE_CHANGED:'sessionstatechanged'},SessionState:{SESSION_STARTED:'SESSION_STARTED',SESSION_RESUMED:'SESSION_RESUMED'},
  CastContext:{getInstance(){return{setOptions(o){__tx.opts=o},addEventListener(t,f){__tx.on=f},getCurrentSession(){return cur},
   requestSession(){__tx.req=(__tx.req||0)+1;if(window.__CASTFAIL)return Promise.reject(window.__CASTFAIL);return new Promise(r=>setTimeout(()=>{cur=sess;__tx.on({sessionState:'SESSION_STARTED',session:sess});r()},100))}}}}}};
 setTimeout(()=>window.__onGCastApiAvailable&&window.__onGCastApiAvailable(true),50)})();`;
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
