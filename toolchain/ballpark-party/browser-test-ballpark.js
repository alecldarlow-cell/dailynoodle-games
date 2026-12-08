// Run as browser-test.js (after node tools/build.js: it serves _site so the tracker is in).
// Ballpark the game on Reckon's rules: scoring, stars kept, the easy mix, the slider's dead zone.
const {chromium}=require('playwright-core'),{fork}=require('child_process');
const path=require('path'),ROOT=path.resolve(__dirname,'../..'),PORT=8131,BASE='http://localhost:'+PORT+'/reports/2026-10-15-quiz-ballpark.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{const relay=fork(ROOT+'/toolchain/ballpark-party/relay.js',[ROOT+'/_site',PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const mk=async(saveJson)=>{const c=await br.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true});
  await c.addInitScript(`window.__DGTEST=true;window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`+(saveJson?`if(!localStorage.getItem('digi-ballpark-v1'))localStorage.setItem('digi-ballpark-v1',${JSON.stringify(saveJson)});`:''));
  const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});await p.goto(BASE);await sleep(700);return p};
 // 1. an old save keeps its stars and its open packs
 const old=JSON.stringify({v:1,pk:{earth:{b:450,n:3},space:{b:530,s:2,n:2},places:{b:380,n:1}},snd:false,hap:false,rm:null,fs:false,tip:9,age:{},cur:null});
 let p=await mk(old);let st=await p.evaluate(()=>__dg.state());
 ok(st.save.pk.earth.s===1&&st.save.pk.space.s===2&&!st.save.pk.places.s&&st.save.r===2,'old save: Earth keeps 1 star (best 450), Space 2 (best 530), Places none (best 380)');
 const tiles=await p.evaluate(()=>[].map.call(document.querySelectorAll('#packs .pack'),e=>(e.classList.contains('locked')?'LOCKED ':'')+e.textContent.replace(/\s+/g,' ').trim()));
 ok(tiles.filter(t=>!/LOCKED/.test(t)).length===3&&/best 450/.test(tiles.join('|')),'three packs still open: '+tiles.slice(0,4).join(' | '));
 await p.screenshot({path:'/tmp/tb-home-old.png'});
 // 2. fresh player: the rounds of the first pack
 p=await mk(JSON.stringify({v:1,pk:{},snd:false,hap:false,rm:null,fs:false,tip:9,age:{},cur:null}));
 const info=await p.evaluate(()=>__dg.rules());
 ok(info.easy===437&&info.out===54&&info.extra===65&&info.band.join()==='1.2,1.6,2.2,3'&&info.pts.join()==='100,80,60,40,20'&&info.marks.join()==='600,700,780','rules: '+JSON.stringify(info));
 await p.tap('#playB');await sleep(500);st=await p.evaluate(()=>__dg.state());
 ok(st.R&&st.R.ids.length===10,'a round of ten on '+st.R.k);
 // scoring of each band through the real slider and Lock in
 const tries=[[1,100],[1.5,80],[2.1,60],[0.36,40],[1,100],[1,100],[1,100],[1,100],[1,100]];let exp=0,got=[];
 // slider dead zone on question 1: the labels do nothing, the track does
 const before=(await p.evaluate(()=>__dg.state())).R.cur;
 const lab=await p.evaluate(()=>{const r=document.getElementById('labs').getBoundingClientRect();return [r.left+r.width*0.8,r.top+r.height*0.7]});
 await p.mouse.move(lab[0],lab[1]);await p.mouse.down();await p.mouse.up();await sleep(100);
 const act=await p.evaluate(()=>{const r=document.getElementById('act').getBoundingClientRect();return [r.left+r.width*0.85,r.top-4]});
 await p.mouse.move(act[0],act[1]);await p.mouse.down();await p.mouse.up();await sleep(100);
 let cur=(await p.evaluate(()=>__dg.state())).R.cur;ok(cur===before,'pressing the labels or just above Lock in does not move the guess ('+before+' → '+cur+')');
 const trk=await p.evaluate(()=>{const r=document.getElementById('trk').getBoundingClientRect();return [r.left+r.width*0.8,r.top+r.height/2,r.left+r.width*0.3]});
 await p.mouse.move(trk[0],trk[1]);await p.mouse.down();await p.mouse.move(trk[2],trk[1]+14,{steps:5});await p.mouse.up();await sleep(100);
 cur=(await p.evaluate(()=>__dg.state())).R.cur;ok(cur!==before&&cur!=null,'dragging the track does');
 // q1: push far out for a miss
 const a0=await p.evaluate(()=>__dg.answer());await p.evaluate(a=>{const s=__dg.state(),lo=s.R.lo[0],up=lo+2-Math.log10(a);__dg.guess(up>1?Math.pow(10,lo+2):Math.pow(10,lo))},a0);await p.evaluate(()=>__dg.lock());await sleep(150);
 st=await p.evaluate(()=>__dg.state());const z0=st.R.z[0];got.push(z0);exp+=[100,80,60,40,20][z0];await p.screenshot({path:'/tmp/tb-miss.png'});
 ok(z0===4&&await p.evaluate(()=>document.getElementById('fbP').textContent)==='+20','a miss still scores 20');
 await p.evaluate(()=>__dg.next());await sleep(150);
 for(const [m,pt] of tries){const a=await p.evaluate(()=>__dg.answer());await p.evaluate(v=>__dg.guess(v),a*m);await p.evaluate(()=>__dg.lock());await sleep(120);
  st=await p.evaluate(()=>__dg.state());const i=st.R?st.R.z.length-1:-1,z=st.R.z[i],g=st.R.g[i],r=Math.max(g/a,a/g),want=r<=1.2?0:r<=1.6?1:r<=2.2?2:r<=3?3:4;
  if(z!==want)ok(false,'zone for ×'+r.toFixed(2)+' is '+z+', expected '+want);got.push(z);exp+=[100,80,60,40,20][z];
  if(i===2)await p.screenshot({path:'/tmp/tb-reveal.png'});
  await p.evaluate(()=>__dg.next());await sleep(150)}
 st=await p.evaluate(()=>__dg.state());
 ok(st.scr==='end'&&st.last.s===exp,'round over: zones '+got.join('')+' score '+st.last.s+' (expected '+exp+')');
 const ev=await p.evaluate(()=>__ev);const ge=ev.filter(e=>e[0]==='game_end');ok(ge.length===1&&ge[0][1].score===exp&&ge[0][1].win===(exp>=600)&&ge[0][1].stars===(exp>=780?3:exp>=700?2:exp>=600?1:0),'one game_end '+JSON.stringify(ge[0]&&ge[0][1]));
 await p.screenshot({path:'/tmp/tb-end.png'});
 // 3. the mix across a whole pack, and the tour, by the real picker
 const all3={v:1,pk:{},snd:false,hap:false,rm:null,fs:false,tip:9,age:{},cur:null};for(const k of ['earth','space','places','body','build','animals','food','sport','science','britain','everyday','weather'])all3.pk[k]={b:900,s:3,n:1};
 p=await mk(JSON.stringify(all3));
 const mix=await p.evaluate(()=>{const out={},names=__dg.facts().map(x=>x.k).concat(['tour']);
  names.forEach((k,pi)=>{const runs=__dg.pickRun(pi,14),seen=new Set(),rows=[];let rep=-1,bad=0,noOpen=0;
   runs.forEach((ids,r)=>{if(ids.length!==10||new Set(ids).size!==10)bad++;if(ids.some(id=>__dg.isOut(id)||!__dg.validId(id)))bad++;if(!__dg.isEasy(ids[0]))noOpen++;
    if(rep<0&&ids.some(id=>seen.has(id)))rep=r;ids.forEach(id=>seen.add(id));rows.push(ids.filter(id=>__dg.isEasy(id)).length)});
   out[k]={easy:rows.join(''),firstRepeatRound:rep+1,bad:bad,noOpen:noOpen,seen:seen.size}});return out});
 for(const k in mix){const m=mix[k];console.log('  '+k.padEnd(9)+' easy a round '+m.easy+'  first repeat in round '+m.firstRepeatRound+'  asked '+m.seen);if(m.bad||m.noOpen)ok(false,k+' bad '+m.bad+' no easy opener '+m.noOpen)}
 ok(Object.values(mix).every(m=>!m.bad&&!m.noOpen),'every round: ten different valid facts, none excluded, an easy opener');
 await br.close();relay.kill();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
