// Run as browser-test.js (see its header).
// Noodle TV: a Yarn match. Same board on the TV and both phones, words traced on the phones, shared words cancel at the bell.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-yarn-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8128,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const YT=9000;
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=false;window.__DGYT=${YT};window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);
 let ts=await tv.evaluate(()=>__dg.state());const code=ts.code;
 const A=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true}),B=await mk({viewport:{width:360,height:640},hasTouch:true,isMobile:true});
 for(const [p,n] of [[A,'Alec'],[B,'Chloe']]){await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',n);await p.tap('#joinB');await sleep(900)}
 await A.tap('[data-act="game"][data-k="yn"]');await sleep(500);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.game==='yn'&&await B.evaluate(()=>document.getElementById('packs').hidden&&/Yarn/.test(document.getElementById('startB').textContent)),'Alec picks Yarn: the TV and Chloe’s phone follow');
 await tv.screenshot({path:SHOTS+'/tv-home-yn.png'});await B.screenshot({path:SHOTS+'/ph-lobby-yn.png'});
 await B.tap('#startB');await sleep(700);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.ph==='q'&&ts.ids.length===3&&new Set(ts.ids).size===3&&ts.ymax>100,'three different boards, '+ts.ymax+' common-word points between them');
 ok((await A.evaluate(()=>__dg.state())).view==='vY'&&await A.evaluate(()=>document.getElementById('yboard').classList.contains('lead')&&!__dg.ylive()),'count-in: the phone shows the board face down and takes no words');
 await tv.screenshot({path:SHOTS+'/tv-yn-lead.png'});await A.screenshot({path:SHOTS+'/ph-yn-lead.png'});
 ok(await A.evaluate(()=>__dg.yword('zzz'))===false,'no words during the count-in');
 let totA=0,totB=0;
 for(let q=0;q<3;q++){
  for(let k=0;k<40;k++){if(await A.evaluate(()=>__dg.ylive())&&await B.evaluate(()=>__dg.ylive())&&await tv.evaluate(()=>!document.querySelector('.ybd.lead')))break;await sleep(150)}
  ts=await tv.evaluate(()=>__dg.state());const ws=await tv.evaluate(()=>__dg.ywords()),star=await tv.evaluate(()=>__dg.ystar());
  ok(ts.qi===q&&ws.length>20&&ws.includes(star),'board '+(q+1)+': '+ws.length+' words, longest '+star);
  const tvT=await tv.evaluate(()=>[].map.call(document.querySelectorAll('.ybd .yt'),e=>e.textContent).join(',')),phT=await A.evaluate(()=>[].map.call(document.querySelectorAll('.ytile'),e=>e.textContent).join(','));
  ok(tvT===phT&&tvT.split(',').length===16,'the same sixteen letters on the TV and the phone');
  const pts=w=>(w.length-2)*(w===star?2:1);
  // a short word by drag and one by taps on Alec's phone (real pointer input), the rest through the hook
  const short=ws.filter(w=>w.length===4&&w.indexOf('q')<0),w1=short[0],w2=short[1];
  const pathOf=(p,w)=>p.evaluate(w=>{const T=[].map.call(document.querySelectorAll('.ytile'),e=>e.textContent.toLowerCase()),nb=i=>{const r=i>>2,c=i&3,o=[];for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const R=r+a,C=c+b;if((a||b)&&R>=0&&R<4&&C>=0&&C<4)o.push(R*4+C)}return o};
    const go=(i,pos,used)=>{if(!w.startsWith(T[i],pos))return null;const p2=pos+T[i].length;if(p2===w.length)return[i];for(const j of nb(i))if(!used.includes(j)){const r=go(j,p2,used.concat(j));if(r)return[i].concat(r)}return null};
    for(let i=0;i<16;i++){const r=go(i,0,[i]);if(r)return r.map(k=>{const b=document.querySelectorAll('.ytile')[k].getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})}return null},w);
  const p1=await pathOf(A,w1);await A.mouse.move(p1[0][0],p1[0][1]);await A.mouse.down();for(const pt of p1.slice(1))await A.mouse.move(pt[0],pt[1],{steps:6});
  if(q===0)await A.screenshot({path:SHOTS+'/ph-yn-drag.png'});
  await A.mouse.up();await sleep(120);
  ok((await A.evaluate(()=>__dg.yfound())).includes(w1),'Alec drags out "'+w1+'"');
  const p2=await pathOf(A,w2);for(const pt of p2)await A.touchscreen.tap(pt[0],pt[1]);await A.touchscreen.tap(p2[p2.length-1][0],p2[p2.length-1][1]);await sleep(120);
  ok((await A.evaluate(()=>__dg.yfound())).includes(w2),'Alec taps out "'+w2+'" (last letter twice to play it)');
  ok(await A.evaluate(w=>__dg.yword(w),w1)===false&&await A.evaluate(()=>__dg.yword('qzx'))===false,'a repeat and a non-word are turned down');
  const rest=ws.filter(w=>w!==w1&&w!==w2),onlyA=rest.slice(0,2).concat(q===0?[star]:[]).filter((w,i,a)=>a.indexOf(w)===i),both=rest.filter(w=>onlyA.indexOf(w)<0).slice(2,4),onlyB=rest.filter(w=>onlyA.indexOf(w)<0&&both.indexOf(w)<0).slice(4,7);
  for(const w of onlyA.concat(both))ok(await A.evaluate(w=>__dg.yword(w),w),'Alec: '+w);
  for(const w of both.concat(onlyB).concat(q===1?[w1]:[]))ok(await B.evaluate(w=>__dg.yword(w),w),'Chloe: '+w);
  await sleep(600);ts=await tv.evaluate(()=>__dg.pub());
  const nA=2+onlyA.length+both.length,nB=both.length+onlyB.length+(q===1?1:0);
  ok(ts.pl[0].yn===nA&&ts.pl[1].yn===nB&&ts.pl[0].yl.length===q,'the TV counts '+nA+' and '+nB+' words, and shows nobody’s words before the bell');
  if(q===0){await tv.screenshot({path:SHOTS+'/tv-yn-q.png'});await A.screenshot({path:SHOTS+'/ph-yn-q.png'});await B.screenshot({path:SHOTS+'/ph-yn-q-b.png'})}
  for(let k=0;k<120;k++){await sleep(200);ts=await tv.evaluate(()=>__dg.state());if(ts.ph==='r')break}
  const shared=both.concat(q===1?[w1]:[]),eA=[w1,w2].concat(onlyA).filter(w=>shared.indexOf(w)<0).reduce((a,w)=>a+pts(w),0),eB=onlyB.reduce((a,w)=>a+pts(w),0);
  ok(ts.ph==='r'&&ts.pl[0].p[q]===eA&&ts.pl[1].p[q]===eB,'the bell: shared words ('+shared.join(', ')+') score nothing; Alec +'+ts.pl[0].p[q]+' (expected '+eA+'), Chloe +'+ts.pl[1].p[q]+' (expected '+eB+')');
  ok(await A.evaluate(()=>__dg.yword('zzz'))===false&&!(await A.evaluate(()=>__dg.ylive())),'no words after the bell');
  totA+=eA;totB+=eB;
  await sleep(700);
  if(q===0){await tv.screenshot({path:SHOTS+'/tv-yn-r.png'});await A.screenshot({path:SHOTS+'/ph-yn-r.png'});
   ok(await A.evaluate(n=>document.querySelectorAll('#ylist .yw.x').length===n,shared.length),'Alec’s phone strikes out his '+shared.length+' shared words')}
  await sleep(1200);await (q%2?A:B).tap('#ynext');await sleep(500)}
 ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='end'&&ts.pl[0].sc===totA&&ts.pl[1].sc===totB,'Yarn over after three boards: Alec '+ts.pl[0].sc+', Chloe '+ts.pl[1].sc);
 ok(ts.pl[0].nw+ts.pl[1].nw===1,'tonight’s tally has the winner');
 await sleep(900);await tv.screenshot({path:SHOTS+'/tv-yn-end.png'});await A.screenshot({path:SHOTS+'/ph-yn-end.png'});
 const ea=await A.evaluate(()=>__ev),ge=(ea.find(e=>e[0]==='game_end')||[])[1]||{},gs=(ea.find(e=>e[0]==='game_start')||[])[1]||{};
 ok(ea.length===2&&ge.game==='ballpark-party'&&ge.mode==='yarn'&&ge.score===totA&&ge.players===2&&ge.win===(totA>=totB)&&gs.mode==='yarn'&&ge.words>=ge.kept&&ge.kept>=0&&ge.words>0,'Alec’s phone: one start, one end, mode yarn, with how many words he found and how many nobody else did '+JSON.stringify(ge));
 // TV reload mid-board keeps the board, the words and the clock
 await A.tap('#vEnd [data-act="start"]');await sleep(600);for(let k=0;k<40;k++){if(await A.evaluate(()=>__dg.ylive()))break;await sleep(150)}
 const w=(await tv.evaluate(()=>__dg.ywords()))[3];await A.evaluate(w=>__dg.yword(w),w);await sleep(500);const before=await tv.evaluate(()=>__dg.state());
 await tv.reload();await sleep(1600);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.game==='yn'&&ts.ph==='q'&&ts.ids.join()===before.ids.join()&&ts.pl[0].yw.join()===w&&ts.hurAt===before.hurAt,'TV reload mid-board keeps the board, Alec’s word and the clock');
 await tv.screenshot({path:SHOTS+'/tv-yn-reload.png'});
 // phone reload mid-board: the words come back from... nowhere on the phone, but the TV still has them
 for(const [w2,h] of [[1024,576],[1920,1080]]){await tv.setViewportSize({width:w2,height:h});await sleep(400);await tv.screenshot({path:SHOTS+'/tv-yn-q-'+w2+'.png'})}
 const off=await A.evaluate(()=>{const o=[];document.querySelectorAll('#game *').forEach(el=>{const b=el.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1))o.push(el.id||el.className)});return o});ok(off.length===0,'phone: nothing off the sides '+off.join(','));
 // the finish hook on the TV runs the real path
 await tv.evaluate(()=>__dg.end(true));await sleep(900);ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='end'&&ts.pl[0].sc>ts.pl[1].sc,'the TV’s end hook finishes a Yarn match: '+ts.pl[0].sc+' v '+ts.pl[1].sc);
 const ea2=await A.evaluate(()=>__ev);ok(ea2.filter(e=>e[0]==='game_end').length===2,'and Alec’s phone sends exactly one more end');
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
