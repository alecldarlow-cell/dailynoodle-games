// Run as browser-test.js (see its header).
// Noodle TV at Christmas: Cracker Jokes. Write a punchline, then pick the real one out of the line-up.
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),os=require('os'),fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),SHOTS=fs.mkdtempSync(path.join(os.tmpdir(),'ntv-cj-')),CHROME=process.env.CHROME||'/usr/bin/google-chrome',PORT=8138,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:CHROME,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=true;window.__DGCW=5000;window.__DGCV=5000;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';window.__ev=[];for(const k of ['game_start','game_end'])document.addEventListener('dn:'+k,e=>window.__ev.push([k,e.detail]));`;
 const mk=async(o)=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);fails++});return p};
 const phone=async n=>{const p=await mk({viewport:{width:390,height:780},hasTouch:true,isMobile:true});await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',n);await p.tap('#joinB');await sleep(800);return p};
 const tv=await mk({viewport:{width:1280,height:720}});await tv.goto(BASE+'?screen#new');await sleep(900);
 let ts=await tv.evaluate(()=>__dg.state());const code=ts.code;const T=()=>tv.evaluate(()=>__dg.state());
 const jokes=await tv.evaluate(()=>__dg.jokes());ok(jokes.length===42&&new Set(jokes.map(j=>j[0])).size===42&&jokes.every(j=>j[0].endsWith('?')&&j[0].length<=58&&j[1].length<=40&&j[1].length>=3),'42 jokes, every question and punchline short enough for the screens');
 const A=await phone('Alec');await A.tap('[data-act="game"][data-k="cj"]');await sleep(400);
 ok(await A.evaluate(()=>document.getElementById('startB').disabled&&/Cracker Jokes needs two/.test(document.getElementById('lobSub').textContent)),'one player: Start is off, Cracker Jokes needs two');
 const B=await phone('Chloe');await tv.screenshot({path:SHOTS+'/tv-home-cj.png'});await A.tap('#startB');await sleep(600);ts=await T();
 ok(ts.game==='cj'&&ts.ph==='q'&&ts.ids.length===6&&new Set(ts.ids).size===6&&ts.cj.st==='w','six different jokes; the first is up for writing');
 const joke=()=>tv.evaluate(()=>__dg.joke()),idx=async who=>{const c=await tv.evaluate(()=>__dg.cj()),s=await T();return {c:c,real:c.opts.findIndex(o=>o.real),of:n=>c.opts.findIndex(o=>!o.real&&o.ids.indexOf(s.pl[n].id)>=0)}};
 const toVote=async()=>{for(let k=0;k<80;k++){const s=await T();if(s.ph!=='q'||s.cj.st==='v')return s;await sleep(150)}},toRev=async()=>{for(let k=0;k<80;k++){const s=await T();if(s.ph==='r')return s;await sleep(150)}};
 // joke 1: both write; Alec spots the real one, Chloe falls for Alec's
 let J=await joke();ok(await A.evaluate(q=>document.getElementById('lqT').textContent===q&&document.getElementById('lmI').maxLength===40,J[0]),'the question is on the phones, with room for 40 characters: '+J[0]);
 await A.tap('#lmI');await A.keyboard.type('A very plausible pun',{delay:8});await sleep(150);await tv.screenshot({path:SHOTS+'/tv-cj-w.png'});await A.screenshot({path:SHOTS+'/ph-cj-w.png'});await A.keyboard.press('Enter');
 await B.evaluate(()=>__dg.lmans('Something silly'));ts=await toVote();await sleep(400);
 let x=await idx();ok(ts.cj.st==='v'&&x.c.opts.length===3&&x.real>=0&&x.of(0)>=0&&x.of(1)>=0,'both written: a line-up of three, the two punchlines and the real one');
 const wire=await tv.evaluate(()=>JSON.stringify(__dg.pub().cj));ok(wire.indexOf('real')<0&&wire.indexOf('"ids"')<0,'the line-up goes to the phones without saying which is real or whose is whose');
 ok(await A.evaluate(k=>{const b=document.querySelectorAll('.lgo');return b.length===3&&b[k].disabled&&[].filter.call(b,z=>!z.disabled).length===2},x.of(0)),'Alec cannot pick his own');
 await tv.screenshot({path:SHOTS+'/tv-cj-v.png'});await A.screenshot({path:SHOTS+'/ph-cj-v.png'});
 // 11 Dec 2026 (Alec: "when the answers come up on the screen for the cracker game they kind of flick or reorder. Think a bug"): a pick must not bring the answers in again
 const look=()=>tv.evaluate(()=>({still:document.querySelector('.lz').classList.contains('still'),t:[].map.call(document.querySelectorAll('.cjo .cjt'),e=>e.textContent),an:[].map.call(document.querySelectorAll('.cjo'),e=>getComputedStyle(e).animationName+'/'+getComputedStyle(e).opacity)}));
 const l0=await look();await A.tap('.lgo[data-k="'+x.real+'"]');await sleep(250);const l1=await look();
 ok(!l0.still&&l0.an.every(z=>/^up\//.test(z)),'(test) the answers come in one after another the first time ('+l0.an.join(' ')+')');
 ok(l1.still&&l1.an.every(z=>z==='none/1')&&l1.t.join('|')===l0.t.join('|'),'when Alec picks, the answers stay put: no second entrance, same order ('+l1.an.join(' ')+')');
 await B.tap('.lgo[data-k="'+x.of(0)+'"]');ts=await toRev();
 ok(ts.pl[0].p[0]===175&&ts.pl[1].p[0]===0,'Alec spots the real one (100) and his fooled Chloe (75): 175 to 0');
 await sleep(900);await tv.screenshot({path:SHOTS+'/tv-cj-r.png'});await A.screenshot({path:SHOTS+'/ph-cj-r.png'});await B.screenshot({path:SHOTS+'/ph-cj-r-b.png'});
 ok(/The real one/.test(await tv.evaluate(()=>document.querySelector('.cjo.real').textContent))&&/fooled\s*Chloe/.test(await tv.evaluate(()=>document.querySelector('.cjos').textContent)),'the TV marks the real one and says who fooled whom');
 await sleep(900);await A.tap('#lnext');await sleep(500);
 // joke 2: Alec writes the real punchline himself
 J=await joke();await A.evaluate(a=>__dg.lmans(a.toUpperCase()),J[1]);await B.evaluate(()=>__dg.lmans('No idea at all'));ts=await toVote();await sleep(400);x=await idx();
 ok(ts.pl[0].cr===1&&ts.pl[0].lk===1&&x.c.opts.length===2&&/real punchline/.test(await A.evaluate(()=>document.getElementById('lmsg').textContent)),'Alec writes the real punchline: he has his 100 and sits the vote out');
 await B.tap('.lgo[data-k="'+x.real+'"]');ts=await toRev();ok(ts.pl[0].p[1]===100&&ts.pl[1].p[1]===100,'Chloe can only pick the real one: 100 each');
 await sleep(1700);await B.tap('#lnext');await sleep(500);
 // joke 3: nobody writes anything
 ts=await toRev();ok(ts.ph==='r'&&ts.pl.every(p=>p.p[2]===0)&&ts.cj.opts.length===1,'nobody writes: the clock ends it, the TV just tells the joke');
 await sleep(1700);await A.tap('#lnext');await sleep(500);
 // joke 4: the same punchline from both
 await A.evaluate(()=>__dg.lmans('Tinsel'));await B.evaluate(()=>__dg.lmans('tinsels'));ts=await toVote();await sleep(400);x=await idx();
 ok(x.c.opts.length===2&&x.of(0)===x.of(1),'the same punchline twice is one line in the line-up');
 await A.tap('.lgo[data-k="'+x.real+'"]');await B.tap('.lgo[data-k="'+x.real+'"]');ts=await toRev();ok(ts.pl[0].p[3]===100&&ts.pl[1].p[3]===100,'and both pick the real one: 100 each');
 await sleep(1700);await A.tap('#lnext');await sleep(500);
 // joke 5: Alec falls for Chloe's, Chloe does not pick
 await A.evaluate(()=>__dg.lmans('Mine'));await B.evaluate(()=>__dg.lmans('A convincing one'));ts=await toVote();await sleep(400);x=await idx();
 await A.tap('.lgo[data-k="'+x.of(1)+'"]');ts=await toRev();ok(ts.pl[0].p[4]===0&&ts.pl[1].p[4]===75,'Alec falls for Chloe’s and Chloe never picks: 0 to 75');
 await sleep(1700);await A.tap('#lnext');await sleep(500);
 // a TV reload in the middle of a vote keeps the line-up and the pick
 await A.evaluate(()=>__dg.lmans('First'));await B.evaluate(()=>__dg.lmans('Second'));ts=await toVote();await sleep(400);x=await idx();await A.tap('.lgo[data-k="'+x.real+'"]');await sleep(300);const before=await T();
 await tv.reload();await sleep(1500);ts=await T();
 ok(ts.cj.st==='v'&&JSON.stringify(ts.cj.opts.map(o=>o.t))===JSON.stringify(before.cj.opts.map(o=>o.t))&&Object.keys(ts.cj.votes).length===1&&ts.hurAt===before.hurAt,'TV reload mid-vote keeps the line-up, Alec’s pick and the clock');
 await B.tap('.lgo[data-k="'+x.real+'"]');ts=await toRev();await sleep(1700);await A.tap('#lnext');await sleep(600);ts=await T();
 const sc=ts.pl.map(p=>p.sc);ok(ts.ph==='end'&&sc[0]===175+100+0+100+0+100&&sc[1]===0+100+0+100+75+100,'over after six jokes: Alec '+sc[0]+', Chloe '+sc[1]);
 await sleep(800);await tv.screenshot({path:SHOTS+'/tv-cj-end.png'});
 const ea=await A.evaluate(()=>__ev),ge=(ea.find(e=>e[0]==='game_end')||[])[1]||{},gs=(ea.find(e=>e[0]==='game_start')||[])[1]||{};
 ok(ea.length===2&&ge.mode==='cracker-jokes'&&ge.score===sc[0]&&ge.players===2&&ge.win===true&&gs.mode==='cracker-jokes','Alec’s phone: one start, one end, mode cracker-jokes '+JSON.stringify(ge));
 // three players: a heart for the funniest
 const C=await phone('Grandma');await A.tap('#vEnd [data-act="start"]');await sleep(600);
 await A.evaluate(()=>__dg.lmans('The funny one'));await B.evaluate(()=>__dg.lmans('The dull one'));await C.evaluate(()=>__dg.lmans('The odd one'));ts=await toVote();await sleep(400);x=await idx();
 await A.tap('.lgo[data-k="'+x.real+'"]');await B.tap('.lgo[data-k="'+x.of(0)+'"]');await C.tap('.lgo[data-k="'+x.of(0)+'"]');ts=await toRev();
 ok(ts.pl[0].p[0]===100+150&&ts.pl[1].p[0]===0&&ts.pl[2].p[0]===0,'three players: Alec spots the real one and fools two, 250');
 await sleep(1700);await B.tap('[data-act="cjh"][data-k="'+x.of(0)+'"]');await C.tap('[data-act="cjh"][data-k="'+x.of(0)+'"]');await A.tap('[data-act="cjh"][data-k="'+x.of(1)+'"]');await sleep(600);ts=await T();
 ok(ts.pl[0].p[0]===275&&ts.pl[1].p[0]===0&&ts.cj.opts[x.of(0)].h===2&&ts.cj.opts[x.of(0)].f===1&&await A.evaluate(()=>document.querySelectorAll('[data-act="cjh"]').length)===2,'hearts: two for Alec’s makes it the funniest, +25; nobody can heart their own or the real one');
 await sleep(500);await tv.screenshot({path:SHOTS+'/tv-cj3-r.png'});await B.screenshot({path:SHOTS+'/ph-cj3-r.png'});
 for(const [w,h] of [[1024,576],[1920,1080]]){await tv.setViewportSize({width:w,height:h});await sleep(400);await tv.screenshot({path:SHOTS+'/tv-cj-r-'+w+'.png'})}
 const off=await A.evaluate(()=>{const o=[];document.querySelectorAll('#game *').forEach(el=>{const b=el.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1))o.push(el.id||el.className)});return o});ok(off.length===0,'phone: nothing off the sides '+off.join(','));
 await tv.evaluate(()=>__dg.end(true));await sleep(900);ts=await T();ok(ts.ph==='end'&&ts.pl[0].sc>ts.pl[1].sc,'the TV’s end hook finishes a Cracker Jokes match: '+ts.pl.map(p=>p.sc).join(', '));
 await br.close();relay.kill();console.log('screenshots in '+SHOTS);console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
