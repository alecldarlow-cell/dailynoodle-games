// Soak test (not part of the suite): a TV and N phones doing random things across every game. Reports page errors, console errors, rounds that do not move on and blank screens.
// NODE_PATH=... node soak.js [phones=4] [seconds=240] [seed=1] [christmas 1|0] [first game index]. TRACE=1 prints each change of state.
// A "TV CLIP" of a few pixels at a reveal is the result cards sliding in, not a fault; browser-test-review.js checks the settled screens.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),fs=require('fs');
const path=require('path'),os=require('os'),ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-soak-')),PORT=8150,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const N=+process.argv[2]||4,SECS=+process.argv[3]||240,SEED=+process.argv[4]||1,XM=process.argv[5]!=='0';
let seed=SEED*7919;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},pick=a=>a[Math.floor(rnd()*a.length)];
const issues=[];const note=(k,m)=>{const s=k+': '+m;if(!issues.includes(s)){issues.push(s);console.log('!! '+s)}};
(async()=>{const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=${XM};window.__DGYT=9000;window.__DGLT=9000;window.__DGST=9000;window.__DGSP=4000;window.__DGNK=4;window.__DGNG=300;window.__DGNE=5000;window.__DGCW=9000;window.__DGCV=7000;window.__DGAT=9000;window.__DGAD=8;window.__DGGT=10000;window.__DGHT=8000;window.__DGHL=1500;window.__DGPT=9000;window.__DGPA=3000;window.__DGNI=3000;window.__DGNB=6000;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';`;
 const mk=async(o,nm)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();
  p.on('pageerror',e=>note('PAGEERROR '+nm,(e.message||'')+' @ '+String(e.stack||'').split('\n')[1]));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::ERR|WebSocket|favicon|navigator\.vibrate/.test(m.text()))note('console.error '+nm,m.text().slice(0,200))});return p};
 const tv=await mk({viewport:{width:1280,height:720}},'TV');await tv.goto(BASE+'?screen#new');await sleep(900);const code=(await tv.evaluate(()=>__dg.state())).code;
 const names=['Alec','Chloe','Sam','Evelyn-Rose','Fay','Gus'],ph=[];
 for(let i=0;i<N;i++){const p=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true},names[i]);await p.goto(BASE+'#j='+code);await sleep(250);await p.fill('#nameI',names[i]).catch(()=>{});await p.tap('#joinB').catch(()=>{});await sleep(400);ph.push(p)}
 const games=['bp','bl','yn','lm','sk','ch','ps','ad','gf'].concat(XM?['nc','cj']:[]);let gi=+process.argv[6]||0,lastKey='',lastAt=Date.now(),seen={},t0=Date.now(),acts=0,tvReloads=0;
 // one random action on a phone
 const act=async(p,i)=>{const r=rnd();
  const st=await p.evaluate(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>4&&r.height>4&&e.offsetParent!==null&&!e.disabled&&getComputedStyle(e).visibility!=='hidden'};
    const q=s=>[...document.querySelectorAll(s)].filter(vis);const lay=document.getElementById('adlay');
    return {join:!!q('#joinB').length,ad:!!(lay&&lay.classList.contains('on')),pads:q('#gpad:not(.off),#skpad,.ybd,#ybd').map(e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.width,b.height]}),
      btn:q('#game button,#game [data-act]').filter(e=>!/^(leave|menu|tfs|thap|tsnd|resume)$/.test(e.dataset.act||'')&&e.id!=='menuB').length,inp:q('#game input[type=text],#game textarea,#game input:not([type])').length,blank:document.getElementById('game')&&!document.getElementById('game').hidden&&![...document.querySelectorAll('#game .mid')].some(e=>!e.hidden)}}).catch(()=>null);
  if(!st)return;if(st.blank)note('BLANK '+names[i],'no view showing in the game screen');
  if(st.join){await p.fill('#nameI',names[i]).catch(()=>{});await p.tap('#joinB').catch(()=>{});return}
  if(r<0.012){await p.reload().catch(()=>{});await sleep(500);return}
  if(r<0.02){await p.context().setOffline(true);await sleep(1500+rnd()*2500);await p.context().setOffline(false);return}
  if(st.ad){await p.touchscreen.tap(40+rnd()*310,300+rnd()*100).catch(()=>{});return}
  if(st.pads.length&&rnd()<0.6){const b=pick(st.pads),x0=b[0]+b[2]*(.2+rnd()*.6),y0=b[1]+b[3]*(.2+rnd()*.6),x1=b[0]+b[2]*(.1+rnd()*.8),y1=b[1]+b[3]*(.1+rnd()*.8);
    await p.mouse.move(x0,y0);await p.mouse.down();for(let k=1;k<=4;k++){await p.mouse.move(x0+(x1-x0)*k/4,y0+(y1-y0)*k/4)}await p.mouse.up();return}
  if(st.inp&&rnd()<0.5){await p.evaluate(w=>{const vis=e=>e.offsetParent!==null&&!e.disabled;const el=[...document.querySelectorAll('#game input[type=text],#game textarea,#game input:not([type])')].filter(vis)[0];if(!el)return;el.value=w;el.dispatchEvent(new Event('input',{bubbles:true}))},pick(['dog','snow','a cat','tree','holly','x','Rudolph','sausage roll','the moon','42'])).catch(()=>{});return}
  if(st.btn){await p.evaluate(k=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>4&&r.height>4&&e.offsetParent!==null&&!e.disabled};
    const els=[...document.querySelectorAll('#game button,#game [data-act]')].filter(vis).filter(e=>!/^(leave|menu|tfs|thap|tsnd|resume|game|xm|pack|tolobby|plus|minus|start)$/.test(e.dataset.act||'')&&e.id!=='menuB');if(els.length)els[Math.floor(k*els.length)].click()},rnd()).catch(()=>{})}};
 while(Date.now()-t0<SECS*1000){
  const ts=await tv.evaluate(()=>{const s=__dg.state();const m=document.getElementById('tmain'),q=m.querySelector('.qz');let clip=0;if(q){const mb=m.getBoundingClientRect();q.querySelectorAll('.trow,.grow,.arow,.tfoot,.lrow,.tcard,.gch,.acard').forEach(e=>{const r=e.getBoundingClientRect();if(r.height&&r.bottom>mb.bottom+2)clip=Math.max(clip,Math.round(r.bottom-mb.bottom))})}
    return {ph:s.ph,game:s.game,n:s.n,qi:s.qi,pl:s.pl.length,aw:s.pl.filter(p=>p.aw).length,empty:!m.textContent.trim()&&!m.querySelector('canvas,svg'),clip:clip,sub:s.ncp||(s.cj&&s.cj.st)||(s.sk&&s.sk.st)||(s.ps&&s.ps.st)||''}}).catch(()=>null);
  if(ts){const key=[ts.ph,ts.game,ts.n,ts.qi,ts.sub].join('|');if(key!==lastKey){if(process.env.TRACE)console.log(((Date.now()-t0)/1000).toFixed(1)+' '+key);lastKey=key;lastAt=Date.now()}
   seen[ts.game+':'+ts.ph]=(seen[ts.game+':'+ts.ph]||0)+1;
   if(ts.empty)note('TV EMPTY',key);if(ts.clip&&ts.clip===global.lastClip&&key===global.lastClipKey)note('TV CLIP '+ts.game+' '+ts.ph+' players '+ts.pl,ts.clip+'px below the main area');global.lastClip=ts.clip;global.lastClipKey=key;
   if(Date.now()-lastAt>45000){note('STUCK',key+' for 45 s with '+ts.pl+' players ('+ts.aw+' away)');await tv.screenshot({path:SHOTS+'/stuck-'+issues.length+'.png'});for(let i=0;i<N;i++)await ph[i].screenshot({path:SHOTS+'/stuck-'+issues.length+'-p'+i+'.png'}).catch(()=>{});lastAt=Date.now();await tv.evaluate(()=>__dg.end(true)).catch(()=>{})}
   // in the lobby or at the end: one phone picks the next game and starts it
   if(ts.ph==='lobby'||ts.ph==='end'){const p=ph[Math.floor(rnd()*N)],g=games[gi%games.length];
    const did=await p.evaluate(g=>{const v=id=>{const e=document.getElementById(id);return e&&!e.hidden};if(v('vEnd')){const b=document.querySelector('#vEnd [data-act="tolobby"]');if(b){b.click();return 'lobby'}}
      if(v('vLobby')){const t=document.querySelector('[data-act="game"][data-k="'+g+'"]');if(t){t.click();return 'pick'}}return ''},g).catch(()=>'');
    if(did==='pick'){await sleep(500);const ok=await p.evaluate(()=>{const b=document.getElementById('startB');if(b&&!b.disabled&&b.offsetParent){b.click();return true}return false}).catch(()=>false);if(ok)gi++}
    await sleep(400)}
   if(rnd()<0.004&&tvReloads<3){tvReloads++;console.log('   (TV reload during '+key+')');await tv.reload().catch(()=>{});await sleep(1200)}}
  for(let i=0;i<N;i++){await act(ph[i],i);acts++}
  await sleep(120)}
 console.log('ran '+SECS+' s, '+N+' phones, seed '+SEED+', xmas '+XM+': '+acts+' actions, '+gi+' matches started, '+tvReloads+' TV reloads');console.log('seen: '+Object.keys(seen).sort().join(' '));
 console.log(issues.length?issues.length+' ISSUES':'NO ISSUES');await br.close();relay.kill();process.exit(0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
