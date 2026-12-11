// Run as browser-test.js (see its header).
// Crazy Golf on Noodle TV: the hole and the balls on the TV, each phone a putter (pull back, let go), everyone putting at once.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-golf-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8147,FILE='/reports/2026-12-08-quiz-ballpark-party.html',BASE='http://localhost:'+PORT+FILE,GT=20000;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const out=fs.readFileSync(path.join(ROOT,FILE),'utf8'),G=new Function(out.slice(out.indexOf('/* golf-core:start'),out.indexOf('/* golf-core:end */'))+'\nreturn {GHOLES,gShot,GPTS,GMAXS,GR}')();
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=false;window.__DGGT=${GT};window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const phone=async n=>{const p=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',n);await p.tap('#joinB');await sleep(800);return p};
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);
 const T=()=>tv.evaluate(()=>__dg.state()),GO=()=>tv.evaluate(()=>__dg.golf());let ts=await T();const code=ts.code;
 const A=await phone('Alec'),B=await phone('Chloe');
 // a putt, as a finger would make it: press on the pad, pull back opposite to the shot, let go. hold: stop before letting go.
 const pull=async(p,a,pw,hold)=>{const r=await p.evaluate(()=>{const b=document.getElementById('gpad').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2,z:Math.min(b.width,b.height)}}),L=12+pw*r.z*0.38;
  await p.mouse.move(r.x,r.y);await p.mouse.down();for(let k=1;k<=6;k++){await p.mouse.move(r.x-Math.cos(a)*L*k/6,r.y-Math.sin(a)*L*k/6);await sleep(40)}if(hold)return;await sleep(140);await p.mouse.up()};
 const solve=(h,b,t)=>{const d=Math.atan2(h.cup[1]-b.y,h.cup[0]-b.x);for(let k=0;k<4000;k++){const a=d+(Math.random()-.5)*(k<800?0.02:1.6),p=0.2+Math.random()*0.8;if(G.gShot(h,b.x,b.y,a,p,t).in&&G.gShot(h,b.x,b.y,a+0.004,p*1.01,t).in&&G.gShot(h,b.x,b.y,a-0.004,p*0.99,t).in)return {a,p}}return null};
 ok(await tv.evaluate(()=>/Crazy Golf/.test(document.getElementById('tmain').textContent)),'the TV’s home screen lists Crazy Golf');
 await A.tap('[data-act="game"][data-k="gf"]');await sleep(600);
 ok(await A.evaluate(()=>/Start · Crazy Golf/.test(document.getElementById('startB').textContent)&&/Six holes/.test(document.getElementById('lobSub').textContent)),'a phone picks Crazy Golf');
 await tv.screenshot({path:SHOTS+'/tv-home.png'});await A.tap('#startB');await sleep(700);ts=await T();let go=await GO();
 ok(ts.ph==='q'&&ts.ids.length===6&&ts.ids[0]===0&&new Set(ts.ids).size===6&&ts.ids.every(i=>i>=0&&i<12)&&ts.tot===GT&&go.lead,'six of the twelve holes, the Opener first ('+ts.ids.join(' ')+'); a moment to look at the hole first');
 ok(await A.evaluate(()=>document.getElementById('gtip').textContent==='Get ready…'&&document.getElementById('gpad').classList.contains('off')&&/Hole 1 · The Opener/.test(document.getElementById('gT').textContent)),'the phone waits, pad greyed out');
 await tv.screenshot({path:SHOTS+'/tv-lead.png'});await sleep(2300);go=await GO();
 const h0=G.GHOLES[0],ba=go.balls[0],bb=go.balls[1];
 ok(go.balls.length===2&&Math.abs(ba.x-h0.tee[0])<.01&&Math.abs(bb.x-h0.tee[0])<.01&&Math.abs(ba.y-bb.y)>3&&!ba.mv,'both balls are on the tee, side by side');
 ok(await A.evaluate(()=>/Pull back and let go/.test(document.getElementById('gtip').textContent)&&!document.getElementById('gpad').classList.contains('off')),'then the pad comes alive');
 await A.screenshot({path:SHOTS+'/ph-pad.png'});
 // Alec holes it in one: the aim shows on the TV while he pulls back
 const s1=solve(h0,ba,go.t+1);ok(!!s1,'(test) a hole in one exists from Alec’s tee spot');
 await pull(A,s1.a,s1.p,true);await sleep(350);go=await GO();
 ok(go.aim.length===1&&await A.evaluate(()=>/% power\. Let go to putt/.test(document.getElementById('gtip').textContent)&&document.getElementById('gah').getAttribute('points')!==''),'while Alec pulls back, the TV shows where he is aiming and his phone shows the power');
 // 11 Dec 2026 (Alec: "there are decent delays in showing the arrows on screen"): the aim reaches the TV about twenty times a second for two players, was at most six
 {const r=await A.evaluate(()=>{const b=document.getElementById('gpad').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2,z:Math.min(b.width,b.height)}}),L=12+s1.p*r.z*0.38,ex=r.x-Math.cos(s1.a)*L,ey=r.y-Math.sin(s1.a)*L;
  await tv.evaluate(()=>{window.__gaN=0});const t0=Date.now();for(let k=0;k<30;k++){await A.mouse.move(ex+Math.cos(k*.6)*9,ey+Math.sin(k*.6)*9);await sleep(28)}const secs=(Date.now()-t0)/1000,n=await tv.evaluate(()=>window.__gaN);
  await A.mouse.move(ex,ey);await sleep(120);
  ok(n/secs>=11&&n/secs<=22,'while he moves his thumb the TV hears his aim '+(n/secs).toFixed(1)+' times a second ('+n+' in '+secs.toFixed(2)+' s)');
  const sm=await tv.evaluate(()=>new Promise(res=>{const id=Object.keys(__dg.golfAim())[0],o=[];let k=0;const f=()=>{const a=__dg.golfAim()[id];if(a)o.push(a.sa);if(++k<12)requestAnimationFrame(f);else res(o)};requestAnimationFrame(f)}));
  ok(sm.length>=10&&sm.every(v=>typeof v==='number'&&isFinite(v)),'and the arrow on the TV is eased from one message to the next ('+sm.length+' frames drawn)')}
 await tv.screenshot({path:SHOTS+'/tv-aim.png'});await A.screenshot({path:SHOTS+'/ph-aim.png'});
 await A.mouse.up();await sleep(450);ts=await T();go=await GO();
 ok(ts.pl[0].gn===1&&ts.pl[0].gm===1&&go.balls[0].mv===1&&go.aim.length===0,'he lets go: one putt counted, the ball is rolling on the TV');
 ok(await A.evaluate(()=>document.getElementById('gtip').textContent==='Rolling…'&&document.getElementById('gpad').classList.contains('off')),'his phone says Rolling');
 await tv.screenshot({path:SHOTS+'/tv-roll.png'});
 // meanwhile Chloe putts too soft, then again: everyone plays at once
 await pull(B,0,0.12);await sleep(300);ts=await T();ok(ts.pl[1].gn===1,'Chloe putts while Alec’s ball is still rolling');
 for(let k=0;k<40;k++){await sleep(200);ts=await T();if(ts.pl[0].gh&&!ts.pl[1].gm)break}go=await GO();
 ok(ts.pl[0].gh===1&&ts.pl[0].gn===1&&go.balls[0].in===1,'Alec’s ball drops: a hole in one');
 ok(ts.pl[1].gh===0&&ts.pl[1].gm===0&&go.balls[1].x>bb.x+2&&go.balls[1].x<h0.cup[0]-20,'Chloe’s soft putt stops well short ('+go.balls[1].x.toFixed(0)+' of the way to '+h0.cup[0]+')');
 ok(await A.evaluate(()=>/Hole in one! Eyes on the TV/.test(document.getElementById('gtip').textContent))&&await tv.evaluate(()=>/Hole in one!/.test(document.querySelector('.gch').textContent)&&/Putt 2/.test(document.querySelectorAll('.gch')[1].textContent)),'phone and TV both say so; Chloe’s chip says Putt 2');
 await tv.screenshot({path:SHOTS+'/tv-in.png'});
 const s2=solve(h0,go.balls[1],go.t+1);await pull(B,s2.a,s2.p);for(let k=0;k<50;k++){await sleep(200);ts=await T();if(ts.ph==='r')break}
 ok(ts.ph==='r'&&ts.pl[0].p[0]===100&&ts.pl[1].g[0]===2&&ts.pl[1].p[0]===80,'Chloe holes her second: the hole ends as soon as both are in, 100 to 80');
 await sleep(500);ok(await tv.evaluate(()=>document.querySelectorAll('.gch.win').length===1&&/\+100/.test(document.querySelector('.gch.win').textContent)&&/In 2/.test(document.querySelectorAll('.gch')[1].textContent))&&await B.evaluate(()=>!document.getElementById('gfb').hidden&&document.getElementById('gfV').textContent==='In 2'&&document.getElementById('gfL').textContent==='Par.'&&document.querySelectorAll('#gres li').length===2&&document.getElementById('gnext').textContent==='Next hole'),'the TV and the phones show the hole’s result');
 await tv.screenshot({path:SHOTS+'/tv-reveal.png'});await B.screenshot({path:SHOTS+'/ph-reveal.png'});
 // every hole, drawn
 await sleep(1300);await A.tap('#gnext');await sleep(3000);ts=await T();ok(ts.qi===1&&ts.ph==='q'&&ts.pl.every(p=>p.gn===0&&p.gh===0),'hole 2: everyone back on the tee with no putts');
 for(let i=1;i<6;i++){await tv.evaluate(i=>__dg.ghole(i),i);await sleep(500);await tv.screenshot({path:SHOTS+'/tv-hole'+(i+1)+'.png'})}
 // the Water Hole: a ball in the water comes back to where it was hit from, and the putt counts
 go=await GO();const h5=G.GHOLES[5];await pull(A,Math.atan2(h5.cup[1]-go.balls[0].y,h5.cup[0]-go.balls[0].x),0.5);await sleep(1300);await tv.screenshot({path:SHOTS+'/tv-splash.png'});
 for(let k=0;k<30;k++){await sleep(200);ts=await T();if(!ts.pl[0].gm)break}const g2=await GO();
 ok(ts.pl[0].gn===1&&!ts.pl[0].gh&&Math.abs(g2.balls[0].x-go.balls[0].x)<.01&&Math.abs(g2.balls[0].y-go.balls[0].y)<.01,'Alec putts into the water: the ball comes back to where he hit it from, one putt gone');
 // six putts and you pick up
 for(let k=0;k<6;k++){await pull(B,Math.PI,0.1);for(let j=0;j<25;j++){await sleep(160);ts=await T();if(ts.pl[1].gn===k+1&&!ts.pl[1].gm)break}}
 await sleep(1100);ts=await T();ok(ts.pl[1].gn===6&&!ts.pl[1].gh&&ts.pl[1].lk===1,'Chloe takes six putts without holing: she has picked up');
 ok(await B.evaluate(()=>document.getElementById('gtip').textContent==='Six putts: picked up.'&&document.getElementById('gpad').classList.contains('off'))&&await tv.evaluate(()=>/Picked up/.test(document.querySelectorAll('.gch')[1].textContent)),'her phone and the TV say so');
 // a TV reload mid-hole keeps the putts
 await tv.reload();await sleep(1500);ts=await T();ok(ts.ph==='q'&&ts.pl[0].gn===1&&ts.pl[1].gn===6&&await tv.evaluate(()=>!!document.getElementById('gcv')),'the TV reloads into the same hole with the putts kept');
 for(let k=0;k<110;k++){await sleep(250);ts=await T();if(ts.ph==='r')break}
 ok(ts.ph==='r'&&ts.pl[0].p[1]===0&&ts.pl[1].p[1]===0&&ts.pl[0].g[1]===null,'time runs out with nobody in: no points for the hole');
 await tv.evaluate(()=>__dg.end(true));await sleep(900);ts=await T();
 ok(ts.ph==='end'&&ts.pl.every(p=>p.sc===p.p.reduce((a,b)=>a+b,0))&&await tv.evaluate(()=>/wins|tie/i.test(document.getElementById('tmain').textContent)),'after six holes the points add up and the TV names the winner');
 await tv.screenshot({path:SHOTS+'/tv-end.png'});await A.screenshot({path:SHOTS+'/ph-end.png'});
 const ea=await A.evaluate(()=>__ev),ge=(ea.filter(e=>e[0]==='game_end').pop()||[])[1]||{};
 ok(ea.filter(e=>e[0]==='game_start').length===1&&ea.filter(e=>e[0]==='game_end').length===1&&ge.game==='ballpark-party'&&ge.mode==='crazy-golf'&&ge.players===2&&ge.score===ts.pl[0].sc,'Alec’s phone sends one game_start and one game_end: mode crazy-golf, his points');
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
