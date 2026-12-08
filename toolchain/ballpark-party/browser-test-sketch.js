// Run as browser-test.js (see its header).
// Noodle TV: Sketch. One phone draws, the drawing appears on the TV, the others guess; then with three players.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-sk-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8133,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const ST=14000,SP=4000;
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=false;window.__DGST=${ST};window.__DGSP=${SP};window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const phone=()=>mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);
 let ts=await tv.evaluate(()=>__dg.state());const code=ts.code;const T=()=>tv.evaluate(()=>Object.assign(__dg.state(),{skx:__dg.sk()}));
 const ws=await tv.evaluate(()=>__dg.words());ok(ws.length>=180&&new Set(ws).size===ws.length&&ws.every(w=>w.length<=18&&/^[a-z][a-z -]*$/.test(w)),ws.length+' different things to draw, all short');
 ok(await tv.evaluate(()=>[__dg.skMask('fish and chips',0),__dg.skMask('fish and chips',1),__dg.skMask('flip-flops',2)].join('|'))==='____ ___ _____|f___ ___ _____|f___-f____','blanks keep spaces and hyphens; a letter at half time, another with a quarter left');
 ok(await tv.evaluate(n=>[0,n/2,n,n*2].map(t=>__dg.skGuessPts(t)).join(),ST)==='100,65,30,30','a guess is worth 100 at once, 65 at half time, 30 at the bell');
 const A=await phone(),B=await phone();
 await A.goto(BASE+'#j='+code);await sleep(300);await A.fill('#nameI','Alec');await A.tap('#joinB');await sleep(900);
 await A.tap('[data-act="game"][data-k="sk"]');await sleep(500);
 ok(await A.evaluate(()=>document.getElementById('startB').disabled&&/Sketch needs two/.test(document.getElementById('lobSub').textContent)),'one player: Start is off, Sketch needs two');
 await B.goto(BASE+'#j='+code);await sleep(300);await B.fill('#nameI','Chloe');await B.tap('#joinB');await sleep(900);
 await tv.screenshot({path:SHOTS+'/tv-home-sk.png'});await A.screenshot({path:SHOTS+'/ph-lobby-sk.png'});
 await A.tap('#startB');await sleep(700);ts=await T();const ids=ts.pl.map(p=>p.id),pg=id=>id===ids[0]?A:B,nm=id=>id===ids[0]?'Alec':'Chloe';
 ok(ts.game==='sk'&&ts.ph==='q'&&ts.nr===4&&ts.sk.w===-1&&ts.sk.opts.length===3&&new Set(ts.sk.opts).size===3,'four drawings for two players; '+nm(ts.sk.dr)+' draws first and has three words to choose from');
 let D=pg(ts.sk.dr),G=pg(ids.find(i=>i!==ts.sk.dr));
 ok(await D.evaluate(()=>!document.getElementById('sopts').hidden&&document.querySelectorAll('.sop').length===3)&&await G.evaluate(()=>document.getElementById('sopts').hidden&&document.getElementById('sin').hidden&&/choosing/.test(document.getElementById('sqT').textContent)),'only the drawer sees the three words');
 await tv.screenshot({path:SHOTS+'/tv-sk-pick.png'});await D.screenshot({path:SHOTS+'/ph-sk-pick.png'});await G.screenshot({path:SHOTS+'/ph-sk-wait.png'});
 await D.tap('.sop:nth-child(2)');await sleep(600);ts=await T();const word=ts.skx.word;
 ok(ts.sk.w===ts.sk.opts[1]&&word.length>0&&await tv.evaluate(()=>document.querySelectorAll('.skmask i:not(.sp):not(.pn)').length)===word.replace(/[^a-z]/g,'').length,'the drawer picks the second word ('+word+'): the TV shows '+word.replace(/[^a-z]/g,'').length+' blanks and no letters');
 ok(!/\S/.test(await tv.evaluate(()=>document.querySelector('.skmask').textContent.replace(/[\s-]/g,'')))&&(await tv.evaluate(()=>JSON.stringify(__dg.pub()))).indexOf('"'+word+'"')<0,'the word itself is on neither the TV nor the wire');
 ok(await D.evaluate(w=>document.getElementById('sqT').textContent.toLowerCase()==='draw: '+w&&!document.getElementById('spad').hidden,word)&&await G.evaluate(()=>!document.getElementById('sin').hidden&&document.getElementById('spad').hidden),'the drawer has the pad, the guesser a box to type in');
 // draw with a real pointer: a house
 const box=await D.evaluate(()=>{const r=document.getElementById('skpad').getBoundingClientRect();return [r.left,r.top,r.width]});const at=(x,y)=>[box[0]+box[2]*x,box[1]+box[2]*y];
 const stroke=async pts=>{let p=at(pts[0][0],pts[0][1]);await D.mouse.move(p[0],p[1]);await D.mouse.down();for(const q of pts.slice(1)){p=at(q[0],q[1]);await D.mouse.move(p[0],p[1],{steps:8})}await D.mouse.up();await sleep(120)};
 await stroke([[.25,.8],[.25,.45],[.75,.45],[.75,.8],[.25,.8]]);await sleep(250);ts=await T();
 ok(ts.skx.strokes===1&&ts.skx.pts>15&&ts.skx.ink>500,'a square drawn with a finger is on the TV: 1 stroke, '+ts.skx.pts+' points, '+ts.skx.ink+' pixels of ink');
 await D.tap('.sco:nth-child(2)');await stroke([[.2,.45],[.5,.2],[.8,.45]]);await D.tap('.sco:nth-child(3)');await stroke([[.45,.8],[.45,.62],[.55,.62],[.55,.8]]);await sleep(300);ts=await T();
 ok(ts.skx.strokes===3,'a red roof and a blue door: 3 strokes');await tv.screenshot({path:SHOTS+'/tv-sk-draw.png'});await D.screenshot({path:SHOTS+'/ph-sk-draw.png'});
 await D.tap('[data-act="skundo"]');await sleep(300);ts=await T();ok(ts.skx.strokes===2&&(await D.evaluate(()=>__dg.sk())).strokes===2,'Undo takes the door off both screens');
 await D.tap('[data-act="skclear"]');await sleep(300);ts=await T();ok(ts.skx.strokes===0&&ts.skx.ink===0,'Clear wipes the TV');
 await D.evaluate(()=>__dg.skline([[200,800],[200,450],[800,450],[800,800],[200,800]],0));await D.evaluate(()=>__dg.skline([[150,450],[500,150],[850,450]],1));await sleep(300);ts=await T();
 ok(ts.skx.strokes===2&&ts.skx.pts===8,'two strokes again (through the hook): the TV has every point');
 ok(await G.evaluate(()=>__dg.skline([[1,1],[9,9]]))===false&&(await T()).skx.strokes===2,'a guesser cannot draw');
 // guesses
 await G.tap('#skI');await G.keyboard.type('a potato',{delay:10});await G.tap('#skB');await sleep(400);ts=await T();
 ok(ts.sk.feed.length===1&&ts.sk.feed[0].t==='a potato'&&/potato\?/.test(await tv.evaluate(()=>document.querySelector('.skfeed').textContent))&&ts.ph==='q','a wrong guess shows on the TV');
 await tv.screenshot({path:SHOTS+'/tv-sk-guess.png'});await G.screenshot({path:SHOTS+'/ph-sk-guess.png'});
 await G.tap('#skI');await G.keyboard.type(word.toUpperCase()+'s',{delay:5});await G.keyboard.press('Enter');await sleep(500);ts=await T();
 const gi=ids.indexOf(ids.find(i=>i!==ts.sk.dr)),di=1-gi,gp=ts.pl[gi].p[0],dp=ts.pl[di].p[0];
 ok(ts.ph==='r'&&gp>=30&&gp<=100&&gp%5===0&&dp===Math.round(gp*0.6/5)*5,'the right word (in capitals, with an s) ends the round: guesser +'+gp+', drawer +'+dp);
 await sleep(900);await tv.screenshot({path:SHOTS+'/tv-sk-r.png'});await G.screenshot({path:SHOTS+'/ph-sk-r.png'});await D.screenshot({path:SHOTS+'/ph-sk-r-d.png'});
 ok((await T()).skx.ink>500,'the drawing stays up at the reveal');
 await sleep(900);await G.tap('#snext');await sleep(600);ts=await T();
 // round 2: nobody picks, nobody guesses
 ok(ts.qi===1&&ts.sk.dr!==ids[di]&&ts.sk.w===-1&&ts.skx.strokes===0,'drawing 2: the other player draws, on a clean pad');
 D=pg(ts.sk.dr);G=pg(ids.find(i=>i!==ts.sk.dr));let hs=[];
 for(let k=0;k<110;k++){await sleep(250);ts=await T();if(ts.sk&&ts.sk.w>=0&&hs.indexOf(ts.sk.h)<0){hs.push(ts.sk.h);if(ts.sk.h===2)await tv.screenshot({path:SHOTS+'/tv-sk-hint.png'})}if(ts.ph==='r')break}
 ok(ts.ph==='r'&&ts.sk.w===ts.sk.opts[0]&&hs.join()==='0,1,2','no pick: the first word is taken after '+SP/1000+' s; hints come at half time and a quarter left');
 ok(ts.pl.every(p=>p.p[1]===0)&&/Nobody got it/.test(await tv.evaluate(()=>document.querySelector('.skside').textContent)),'nobody guesses: the bell ends it, no points');
 await sleep(1700);await tv.screenshot({path:SHOTS+'/tv-sk-r-none.png'});await D.tap('#snext');await sleep(500);
 for(let q=2;q<4;q++){ts=await T();D=pg(ts.sk.dr);G=pg(ids.find(i=>i!==ts.sk.dr));await D.evaluate(()=>__dg.skpick(2));await sleep(400);ts=await T();
  await D.evaluate(()=>__dg.skline([[100,100],[900,900]]));await sleep(q===2?2500:200);await G.evaluate(w=>__dg.skguess(w),ts.skx.word);await sleep(500);ts=await T();
  ok(ts.ph==='r'&&ts.pl.every(p=>p.p[q]>0),'drawing '+(q+1)+': picked, drawn and guessed');await sleep(1700);await A.tap('#snext');await sleep(500)}
 ts=await T();const sc=ts.pl.map(p=>p.sc);ok(ts.ph==='end'&&sc[0]===ts.pl[0].p.reduce((a,b)=>a+b,0)&&ts.pl[0].nw+ts.pl[1].nw>=1,'over after four drawings: Alec '+sc[0]+', Chloe '+sc[1]+'; the win is on tonight’s tally');
 await sleep(900);await tv.screenshot({path:SHOTS+'/tv-sk-end.png'});
 const ea=await A.evaluate(()=>__ev),ge=(ea.find(e=>e[0]==='game_end')||[])[1]||{},gs=(ea.find(e=>e[0]==='game_start')||[])[1]||{};
 ok(ea.length===2&&ge.game==='ballpark-party'&&ge.mode==='sketch'&&ge.score===sc[0]&&ge.players===2&&ge.win===(sc[0]>=sc[1])&&gs.mode==='sketch','Alec’s phone: one start, one end, mode sketch '+JSON.stringify(ge));
 // three players
 const C=await phone();await C.goto(BASE+'#j='+code);await sleep(300);await C.fill('#nameI','Grandma');await C.tap('#joinB');await sleep(900);
 await A.tap('#vEnd [data-act="start"]');await sleep(700);ts=await T();const id3=ts.pl.map(p=>p.id),pg3=id=>[A,B,C][id3.indexOf(id)];
 ok(ts.nr===6,'three players: six drawings');
 D=pg3(ts.sk.dr);const gs3=id3.filter(i=>i!==ts.sk.dr);await D.evaluate(()=>__dg.skpick(0));await sleep(400);ts=await T();
 await D.evaluate(()=>__dg.skline([[100,500],[500,100],[900,500],[500,900],[100,500]],2));await sleep(300);
 await pg3(gs3[0]).evaluate(w=>__dg.skguess(w),ts.skx.word);await sleep(500);ts=await T();
 ok(ts.ph==='q'&&Object.keys(ts.sk.got).length===1,'one of two guessers has it: the round goes on');
 await tv.screenshot({path:SHOTS+'/tv-sk3-draw.png'});await pg3(gs3[0]).screenshot({path:SHOTS+'/ph-sk3-got.png'});await D.screenshot({path:SHOTS+'/ph-sk3-draw.png'});
 // the TV reloads mid-drawing: the drawing and the round are kept
 const before=ts;await tv.reload();await sleep(1500);ts=await T();
 ok(ts.ph==='q'&&ts.sk.w===before.sk.w&&ts.skx.strokes===1&&ts.skx.ink>300&&ts.hurAt===before.hurAt&&Object.keys(ts.sk.got).length===1,'TV reload mid-drawing keeps the word, the clock, who has it and the drawing');
 for(let k=0;k<90;k++){await sleep(250);ts=await T();if(ts.ph==='r')break}
 const g0=ts.pl[id3.indexOf(gs3[0])].p[0],g1=ts.pl[id3.indexOf(gs3[1])].p[0],d0=ts.pl[id3.indexOf(before.sk.dr)].p[0];
 ok(ts.ph==='r'&&g0>=85&&g1===0&&d0===Math.round(g0/2*0.6/5)*5,'the bell: the quick guesser +'+g0+', the other 0, the drawer 60% of their average, +'+d0);
 await sleep(800);await tv.screenshot({path:SHOTS+'/tv-sk3-r.png'});
 for(const [w,h] of [[1024,576],[1920,1080]]){await tv.setViewportSize({width:w,height:h});await sleep(400);await tv.screenshot({path:SHOTS+'/tv-sk-r-'+w+'.png'})}
 const off=await D.evaluate(()=>{const o=[];document.querySelectorAll('#game *').forEach(el=>{const b=el.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1))o.push(el.id||el.className)});return o});ok(off.length===0,'phone: nothing off the sides '+off.join(','));
 await tv.evaluate(()=>__dg.end(true));await sleep(900);ts=await T();ok(ts.ph==='end'&&ts.pl.every(p=>p.sc>0),'the TV’s end hook finishes a Sketch match: '+ts.pl.map(p=>p.sc).join(', '));
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
