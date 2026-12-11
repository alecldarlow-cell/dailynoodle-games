// Hand-run QA: every game's question and reveal on the TV and on two phones, measured for anything off screen and saved as contact sheets.
// usage: NODE_PATH=/tmp/bp/node_modules node toolchain/ballpark-party/qa-shots.js <xmas 0|1> <tv width> <tv height> <players> <phone width> <phone height> <out dir>
const {chromium}=require('playwright-core'),{fork}=require('child_process'),path=require('path'),fs=require('fs'),{PNG}=require('pngjs');
const [X,W,H,N,PW,PHh,OUT]=[+process.argv[2]||0,+process.argv[3]||1280,+process.argv[4]||720,+process.argv[5]||3,+process.argv[6]||390,+process.argv[7]||780,process.argv[8]||'/tmp/qa'];
const ROOT=path.resolve(__dirname,'../..'),PORT=8167+X,BASE='http://localhost:'+PORT+'/reports/2026-12-08-quiz-ballpark-party.html',tag=(X?'x':'p')+W+'n'+N;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));fs.mkdirSync(OUT,{recursive:true});let bad=0;
const sheet=(name,imgs,cols)=>{if(!imgs.length)return;const w=imgs[0].width,h=imgs[0].height,rows=Math.ceil(imgs.length/cols),o=new PNG({width:cols*(w+6),height:rows*(h+6)});o.data.fill(255);imgs.forEach((p,k)=>PNG.bitblt(p,o,0,0,Math.min(w,p.width),Math.min(h,p.height),(k%cols)*(w+6),Math.floor(k/cols)*(h+6)));fs.writeFileSync(path.join(OUT,name+'.png'),PNG.sync.write(o))};
// anything inside the TV's main area that pokes out of the screen, runs under the footer, or is cut off by its own box
const tvCheck=()=>{const tv=document.getElementById('tv'),m=document.getElementById('tmain'),f=document.getElementById('tfoot').getBoundingClientRect(),fr=document.createRange();fr.selectNodeContents(document.getElementById('tfoot'));const ft=fr.getBoundingClientRect(),floor=ft.height?ft.top:innerHeight,out=[];
  m.querySelectorAll('*').forEach(e=>{const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0||e.closest('.conf'))return;const r=e.getBoundingClientRect();if(!r.width||!r.height)return;
    const leaf=!e.children.length||/^(svg|canvas)$/i.test(e.tagName);if(!leaf)return;const M=m.getBoundingClientRect(),clip=getComputedStyle(m).overflow!=='visible',o=Math.max(r.bottom-floor,r.right-innerWidth,-r.left,-r.top,clip?r.bottom-M.bottom:0,clip?M.top-r.top:0);      /* 11 Dec 2026: also what the main area itself cuts off (Yarn's bottom row at Christmas was inside the screen but outside this box) */
    if(o>1.5)out.push((e.className&&e.className.baseVal!==undefined?'svg':e.className||e.tagName)+' off by '+Math.round(o));
    else if(e.scrollWidth>e.clientWidth+1&&cs.overflow!=='visible'&&cs.textOverflow!=='ellipsis')out.push((e.className||e.tagName)+' clipped')});
  return [...new Set(out)].slice(0,6)};
const phCheck=()=>{const out=[],g=document.getElementById('game');if(document.documentElement.scrollWidth>innerWidth+1)out.push('page wider than the phone');
  g.querySelectorAll('button,.big,.sub,.es,b,span,p,li').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height||e.closest('[hidden]'))return;if(r.right>innerWidth+1||r.left<-1)out.push((e.id||e.className||e.tagName)+' off the side');
    else if(e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2)out.push((e.id||e.className)+' text clipped')});
  const v=[...g.querySelectorAll('.mid')].find(e=>!e.hidden);if(v&&v.scrollHeight>v.clientHeight+2)out.push('scrolls '+(v.scrollHeight-v.clientHeight)+' px');return [...new Set(out)].slice(0,5)};
(async()=>{
 const relay=fork(__dirname+'/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
 const init=`window.__DGTEST=true;window.__DGXMAS=${!!X};window.__DGSP=1500;window.__DGWS='ws://localhost:${PORT}/realtime/v1/websocket?vsn=1.0.0';`;
 const mk=async o=>{const c=await br.newContext(o);await c.addInitScript(init);await c.route(/gstatic\.com\/(cast|cv)\//,r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERROR',e.message);bad++});return p};
 const tv=await mk({viewport:{width:W,height:H}});await tv.goto(BASE+'?screen#new');await sleep(900);const code=(await tv.evaluate(()=>__dg.state())).code,ph=[];
 for(const nm of ['Alec','Evelyn-Rose','Chris','Sam','Jo','Maximilian'].slice(0,N)){const p=await mk({viewport:{width:PW,height:PHh},hasTouch:true,isMobile:true});await p.goto(BASE+'#j='+code);await sleep(300);await p.fill('#nameI',nm);await p.tap('#joinB');await sleep(500);ph.push(p)}
 const A=ph[0],B=ph[1]||ph[0],S={tq:[],tr:[],pq:[],pr:[],te:[]},shot=async p=>PNG.sync.read(await p.screenshot());
 const note=async(what,p,fn)=>{const o=await p.evaluate(fn);if(o.length){bad++;console.log('  '+what+': '+o.join('; '))}};
 /* 11 Dec 2026: a screen redrawn for a small change must not play its entrances again (Cracker Jokes' answers "flick"). After each TV screen has settled, one player is marked
    away (the commonest harmless redraw) and anything that then starts animating, other than a loop, is reported. */
 const running=()=>tv.evaluate(()=>document.getAnimations().filter(a=>a.animationName&&a.playState==='running'&&a.effect&&a.effect.getComputedTiming().iterations!==Infinity&&a.effect.target&&document.getElementById('tv').contains(a.effect.target)).map(a=>{const e=a.effect.target,c=e.className&&e.className.baseVal!=null?e.className.baseVal:e.className;return a.animationName+' on '+(e.id?'#'+e.id:'.'+String(c).trim().split(/\s+/).slice(0,2).join('.'))}));
 const flick=async what=>{const b=[...new Set(await running())];await tv.evaluate(()=>__dg.away(0,true));await sleep(170);const a=[...new Set(await running())].filter(x=>b.indexOf(x)<0);await sleep(900);
  if(a.length){bad++;console.log('  '+what+' REPLAYS on a redraw: '+a.slice(0,9).join(', '))}else if(b.length)console.log('  ('+what+': still settling when checked: '+b.slice(0,3).join(', ')+')')};
 await sleep(800);S.te.push(await shot(tv));await note('TV home',tv,tvCheck);await note('phone lobby',A,phCheck);S.pq.push(await shot(A));
 const games=['bp','bl','yn','lm','sk','ch','ad','gf'].concat(X?['nc','cj']:[]);
 for(const g of games){console.log(tag,g);
  await A.tap('[data-act="game"][data-k="'+g+'"]').catch(()=>{});await sleep(350);await A.tap('#startB');
  for(let j=0;j<40;j++){await sleep(150);if((await tv.evaluate(()=>__dg.state().ph))==='q')break}await sleep(5200);
  S.tq.push(await shot(tv));await note(g+' TV question',tv,tvCheck);await flick(g+' TV question');S.pq.push(await shot(A));await note(g+' phone question',A,phCheck);if(B!==A){S.pq.push(await shot(B));await note(g+' phone 2 question',B,phCheck)}
  await tv.evaluate(()=>__dg.end(true,true));await sleep(5200);
  S.tr.push(await shot(tv));await note(g+' TV reveal',tv,tvCheck);await flick(g+' TV reveal');S.pr.push(await shot(A));await note(g+' phone reveal',A,phCheck);if(B!==A){S.pr.push(await shot(B));await note(g+' phone 2 reveal',B,phCheck)}
  await tv.evaluate(()=>__dg.end(false));await sleep(4200);S.te.push(await shot(tv));await note(g+' TV final scores',tv,tvCheck);await flick(g+' TV final scores');if(g==='bp'||g==='ch'){S.pr.push(await shot(A));await note(g+' phone final scores',A,phCheck)}
  await A.tap('#vEnd [data-act="tolobby"]').catch(()=>{});await sleep(700)}
 sheet(tag+'-tv-question',S.tq,W>1300?2:3);sheet(tag+'-tv-reveal',S.tr,W>1300?2:3);sheet(tag+'-tv-ends',S.te,W>1300?2:3);sheet(tag+'-ph-question',S.pq,6);sheet(tag+'-ph-reveal',S.pr,6);
 await br.close();relay.kill();console.log(tag,bad?bad+' things to look at':'nothing off screen');process.exit(0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
