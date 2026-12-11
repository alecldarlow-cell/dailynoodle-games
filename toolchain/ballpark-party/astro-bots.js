// Hand-run: bot matches for Astro Drop's versus round, to choose its rules (see SITE.md, 11 Dec 2026). For each setting a careless bot (drops anywhere, fast), a half-careful one
// and a careful one (drops onto a match, a bit slower) play the same seeds. usage: NODE_PATH=/tmp/bp/node_modules node toolchain/ballpark-party/astro-bots.js '[{"lo":3,"drops":35}]' 100
const {chromium}=require('playwright-core'),{fork}=require('child_process');
const ROOT=require('path').resolve(__dirname,'../..'),PORT=8186,URL='http://localhost:'+PORT+'/reports/2026-11-04-arcade-astro-drop.html';
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),SETS=JSON.parse(process.argv[2]),N=+process.argv[3]||40;
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,sd=a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)*(x-m))))};
(async()=>{const relay=fork(ROOT+'/toolchain/ballpark-party/relay.js',[ROOT,PORT],{silent:true});await sleep(700);
 const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const c=await br.newContext({viewport:{width:390,height:780}});await c.addInitScript('window.__DGTEST=true;');const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERROR',e.message));
 await p.goto(URL);await sleep(800);const run=cf=>p.evaluate(([n,cf])=>__dg.vsrun(n,cf),[N,cf]);
 console.log('lo drops secs | careless: score bust% | half-careful: score bust% | careful: score bust% top novas secs | careful beats careless | careful/careless | two careful players differ by');
 for(const s of SETS){const base={lo:s.lo,drops:s.drops,secs:s.secs||90,seed:4321};
  const R=await run(Object.assign({how:'rand',cad:.35},base)),M=await run(Object.assign({how:'mid',skill:.5,cad:.45},base)),S=await run(Object.assign({how:'smart',cad:.6},base)),S2=await run(Object.assign({how:'smart',cad:.6},base));
  const sc=a=>a.map(x=>x.score),bust=a=>Math.round(100*a.filter(x=>x.spills>0).length/a.length),win=sc(S).filter((v,i)=>v>sc(R)[i]).length,diff=mean(sc(S).map((v,i)=>Math.abs(v-sc(S2)[i])/Math.max(1,(v+sc(S2)[i])/2)));
  console.log([s.lo,s.drops,base.secs,'|',Math.round(mean(sc(R))),bust(R)+'%','|',Math.round(mean(sc(M))),bust(M)+'%','|',Math.round(mean(sc(S))),bust(S)+'%',mean(S.map(x=>x.top)).toFixed(1),S.reduce((a,x)=>a+x.novas,0),mean(S.map(x=>x.sec)).toFixed(0),'|',Math.round(100*win/N)+'%','|',(mean(sc(S))/mean(sc(R))).toFixed(2),'|',Math.round(diff*100)+'%'].join(' '))}
 await br.close();relay.kill()})().catch(e=>{console.error(e);process.exit(1)});
