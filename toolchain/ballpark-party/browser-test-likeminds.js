// Run as browser-test.js (see its header).
// Noodle TV: a Like Minds match for two (a pair, on the same side), then for three (points for matching).
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-lm-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8132,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=false;window.__DGLT=6000;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const phone=()=>mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);
 let ts=await tv.evaluate(()=>__dg.state());const code=ts.code;
 // the matching rule
 const same=await tv.evaluate(()=>[['Digestive','digestives'],['The Beach','beach'],['fish & chips','Fish and chips!'],['Café','cafe'],['tomatoes','tomato'],['cookie','Cookies'],['berries','berry'],['chocolate','choclate'],['Yorkshire pudding','yorkshire puding'],
   ['cat','cot'],['tea','teal'],['red','bed'],['Father Christmas','Santa'],['ham','jam']].map(p=>__dg.lmSame(p[0],p[1])));
 ok(same.slice(0,9).every(x=>x)&&same.slice(9).every(x=>!x),'matching: case, accents, the, &, plurals and a slip of the thumb match; short or different words do not ('+same.map(x=>x?1:0).join('')+')');
 const pts=await tv.evaluate(()=>[[2,2],[1,2],[2,3],[3,3],[2,4],[3,4],[4,4],[2,6],[6,6],[1,6]].map(p=>__dg.lmPts(p[0],p[1])));
 ok(pts.join()==='100,0,50,100,35,65,100,20,100,0','points for a group of g among n players: '+pts.join(' '));
 const qs=await tv.evaluate(()=>__dg.prompts());ok(qs.length===100&&new Set(qs).size===100&&qs.every(q=>q.length<=52&&!/[.?!]$/.test(q)),'100 different prompts, none over 52 characters');
 const A=await phone(),B=await phone();
 await A.goto(BASE+'#j='+code);await sleep(300);await A.fill('#nameI','Alec');await A.tap('#joinB');await sleep(900);
 await A.tap('[data-act="game"][data-k="lm"]');await sleep(500);
 ok(await A.evaluate(()=>document.getElementById('startB').disabled&&/two or more/.test(document.getElementById('lobSub').textContent))&&/needs two or more/.test(await tv.evaluate(()=>document.querySelector('.lobgo').textContent)),'one player: Start is off and both screens say it needs two');
 await tv.screenshot({path:SHOTS+'/tv-home-lm-1.png'});
 await B.goto(BASE+'#j='+code);await sleep(300);await B.fill('#nameI','Chloe');await B.tap('#joinB');await sleep(900);
 await tv.screenshot({path:SHOTS+'/tv-home-lm.png'});await A.screenshot({path:SHOTS+'/ph-lobby-lm.png'});
 await A.tap('#startB');await sleep(700);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.game==='lm'&&ts.ph==='q'&&ts.ids.length===8&&new Set(ts.ids).size===8,'eight different questions');
 const plan=[['Digestive','digestives',true],['Fish and chips','curry',false],['The seaside','SEASIDE!',true],['red','blue',false],['Father Christmas','Santa','merge'],['tomato','',false],[null,null,false],['Tea','tea',true]];
 let met=0;
 for(let q=0;q<8;q++){const [a,b,exp]=plan[q];ts=await tv.evaluate(()=>__dg.state());
  const pr=await tv.evaluate(()=>__dg.prompt());ok(ts.qi===q&&ts.ph==='q'&&await A.evaluate(()=>document.getElementById('lqT').textContent)===pr,'question '+(q+1)+' is on the TV and the phones: '+pr);
  if(q===0){await A.tap('#lmI');await A.keyboard.type(a,{delay:15});await sleep(200);await tv.screenshot({path:SHOTS+'/tv-lm-q.png'});await A.screenshot({path:SHOTS+'/ph-lm-q.png'});
   await A.keyboard.press('Enter');await sleep(400);ts=await tv.evaluate(()=>__dg.state());ok(ts.pl[0].lk===1&&ts.ph==='q','Alec types and presses Enter: locked in, waiting for Chloe');
   const pubA=await tv.evaluate(()=>JSON.stringify(__dg.pub()));ok(pubA.indexOf('Digestive')<0,'the answer is not sent to the other phones before the reveal');
   await A.screenshot({path:SHOTS+'/ph-lm-locked.png'});await tv.screenshot({path:SHOTS+'/tv-lm-q-locked.png'});
   await B.tap('#lmI');await B.keyboard.type(b,{delay:10});await B.tap('#lmB');await sleep(500)}
  else if(q===5){ // Chloe types nothing: Alec locks, the clock ends it
   await A.evaluate(v=>__dg.lmans(v),a);const t0=Date.now();for(;;){await sleep(300);ts=await tv.evaluate(()=>__dg.state());if(ts.ph==='r'||Date.now()-t0>12000)break}
   ok(ts.ph==='r'&&ts.pl[1].g[q]===null&&ts.pl[0].p[q]===0,'Chloe gives no answer: the clock ends it after '+Math.round((Date.now()-t0)/1000)+' s, no points')}
  else if(q===6){ // both type but neither locks: the drafts count at the bell
   await A.evaluate(()=>__dg.lmtype('Sunday roast'));await B.evaluate(()=>__dg.lmtype('sunday roasts'));const t0=Date.now();for(;;){await sleep(300);ts=await tv.evaluate(()=>__dg.state());if(ts.ph==='r'||Date.now()-t0>12000)break}
   ok(ts.ph==='r'&&ts.pl[0].p[q]===100&&ts.pl[1].p[q]===100,'typed but not locked in: the answers still count at the bell');met++}
  else{await A.evaluate(v=>__dg.lmans(v),a);await sleep(150);await B.evaluate(v=>__dg.lmans(v),b);await sleep(500)}
  ts=await tv.evaluate(()=>__dg.state());
  if(exp===true){ok(ts.ph==='r'&&ts.pl[0].p[q]===100&&ts.pl[1].p[q]===100&&ts.lg.length===1,'“'+a+'” and “'+b+'” match: 100 each');met++}
  else if(exp==='merge'){ok(ts.ph==='r'&&ts.pl[0].p[q]===0&&ts.lg.length===2,'“'+a+'” and “'+b+'” do not match by themselves');
   await sleep(1700);await A.screenshot({path:SHOTS+'/ph-lm-r-miss.png'});await tv.screenshot({path:SHOTS+'/tv-lm-r-miss.png'});
   await A.tap('[data-act="lmsame"]');await sleep(600);ts=await tv.evaluate(()=>__dg.state());
   ok(ts.lg.length===1&&ts.lg[0].m===1&&ts.pl[0].p[q]===100&&ts.pl[1].p[q]===100&&ts.pl[0].sc===ts.pl[1].sc,'Alec says they are the same thing: one group, 100 each');met++;
   await sleep(500);await tv.screenshot({path:SHOTS+'/tv-lm-r-merged.png'});await B.screenshot({path:SHOTS+'/ph-lm-r-merged.png'})}
  else if(q!==5&&q!==6)ok(ts.ph==='r'&&ts.pl[0].p[q]===0&&ts.pl[1].p[q]===0,'“'+a+'” and “'+b+'” do not match: nothing');
  if(q===0){await sleep(900);await tv.screenshot({path:SHOTS+'/tv-lm-r.png'});await A.screenshot({path:SHOTS+'/ph-lm-r.png'})}
  await sleep(1700);await (q%2?A:B).tap('#lnext');await sleep(500)}
 ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='end'&&ts.pl[0].sc===met*100&&ts.pl[1].sc===met*100&&met===5,'over after eight: '+met+' minds met, '+ts.pl[0].sc+' each');
 ok(!ts.pl[0].nw&&!ts.pl[1].nw&&!ts.pl[0].ng,'a pair is on the same side: no win goes on tonight’s tally');
 await sleep(900);await tv.screenshot({path:SHOTS+'/tv-lm-end.png'});await A.screenshot({path:SHOTS+'/ph-lm-end.png'});
 ok(/5 of 8/.test(await tv.evaluate(()=>document.querySelector('.endz').textContent))&&/5 of 8 minds met/.test(await A.evaluate(()=>document.getElementById('eSub').textContent)),'both screens say 5 of 8');
 const ea=await A.evaluate(()=>__ev),ge=(ea.find(e=>e[0]==='game_end')||[])[1]||{},gs=(ea.find(e=>e[0]==='game_start')||[])[1]||{};
 ok(ea.length===2&&ge.game==='ballpark-party'&&ge.mode==='like-minds'&&ge.score===500&&ge.players===2&&ge.win===true&&ge.stars===2&&gs.mode==='like-minds','Alec’s phone: one start, one end, mode like-minds '+JSON.stringify(ge));
 // three players: points for matching some, a win for the top score
 const C=await phone();await C.goto(BASE+'#j='+code);await sleep(300);await C.fill('#nameI','Grandma');await C.tap('#joinB');await sleep(900);
 await A.tap('#vEnd [data-act="start"]');await sleep(700);
 const p3=[['cat','cat','cat'],['cat','cat','dog'],['cat','dog','fish'],['a','a','a'],['a','a','a'],['a','a','a'],['a','a','a'],['b','a','a']];
 for(let q=0;q<8;q++){await A.evaluate(v=>__dg.lmans(v+'bcd'),p3[q][0]);await B.evaluate(v=>__dg.lmans(v+'bcd'),p3[q][1]);await C.evaluate(v=>__dg.lmans(v+'bcd'),p3[q][2]);await sleep(500);
  if(q===2){ // hearts: Alec and Chloe both like Grandma's answer; nobody can heart their own
   await sleep(1600);await A.tap('#lgs .lg:has-text("fishbcd") [data-act="lmfav"]');await B.tap('#lgs .lg:has-text("fishbcd") [data-act="lmfav"]');await C.tap('#lgs .lg:has-text("catbcd") [data-act="lmfav"]');await sleep(600);
   ts=await tv.evaluate(()=>__dg.state());const gf=ts.lg.find(g=>g.t==='fishbcd'),gc=ts.lg.find(g=>g.t==='catbcd');
   ok(gf.h===2&&gf.f===1&&gc.h===1&&!gc.f&&ts.pl[2].p[q]===25&&ts.pl[0].p[q]===0,'hearts: Grandma’s answer has two and is the favourite, +25; Alec’s has one');
   await sleep(400);await tv.screenshot({path:SHOTS+'/tv-lm3-fav.png'});await C.screenshot({path:SHOTS+'/ph-lm3-fav.png'});await A.screenshot({path:SHOTS+'/ph-lm3-fav-a.png'})}
  if(q===1){await sleep(900);await tv.screenshot({path:SHOTS+'/tv-lm3-r.png'});await C.screenshot({path:SHOTS+'/ph-lm3-r.png'})}
  await sleep(1300);await A.tap('#lnext');await sleep(450)}
 ts=await tv.evaluate(()=>__dg.state());
 ok(ts.ph==='end'&&ts.pl[0].sc===100+50+0+400+0&&ts.pl[1].sc===100+50+0+400+50&&ts.pl[2].sc===100+0+25+400+50,'three players: all three 100 each, two of three 50 each, alone 0, the favourite 25 ('+ts.pl.map(p=>p.sc).join(', ')+')');
 ok(ts.pl[1].nw===1&&!ts.pl[0].nw&&ts.pl[2].ng===1,'with three, the top score takes the win on tonight’s tally');
 await sleep(800);await tv.screenshot({path:SHOTS+'/tv-lm3-end.png'});
 // TV reload mid-question keeps the question, the clock and a locked answer
 await A.tap('#vEnd [data-act="start"]');await sleep(700);await A.evaluate(()=>__dg.lmans('marmite'));await sleep(400);const before=await tv.evaluate(()=>__dg.state());
 await tv.reload();await sleep(1500);ts=await tv.evaluate(()=>__dg.state());
 ok(ts.game==='lm'&&ts.ph==='q'&&ts.ids.join()===before.ids.join()&&ts.pl[0].lk===1&&ts.pl[0].la==='marmite'&&ts.hurAt===before.hurAt,'TV reload mid-question keeps the question, the clock and Alec’s answer');
 for(const [w,h] of [[1024,576],[1920,1080]]){await tv.setViewportSize({width:w,height:h});await sleep(400);await tv.screenshot({path:SHOTS+'/tv-lm-q-'+w+'.png'})}
 const off=await A.evaluate(()=>{const o=[];document.querySelectorAll('#game *').forEach(el=>{const b=el.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1))o.push(el.id||el.className)});return o});ok(off.length===0,'phone: nothing off the sides '+off.join(','));
 await tv.evaluate(()=>__dg.end(true));await sleep(900);ts=await tv.evaluate(()=>__dg.state());ok(ts.ph==='end'&&ts.pl.every(p=>p.sc===800),'the TV’s end hook finishes a Like Minds match');
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
