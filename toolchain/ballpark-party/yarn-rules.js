// Hand-run: how Yarn's cancelling rule and its alternatives behave as players are added, on the game's real boards with modelled players (see SITE.md, 11 Dec 2026).
// usage: NODE_PATH=/tmp/bp/node_modules node toolchain/ballpark-party/yarn-rules.js (run node tools/build.js first)
const {chromium}=require('playwright-core');
const rnd=(()=>{let s=12345;return ()=>((s=(s*1664525+1013904223)>>>0)/4294967296)})();
(async()=>{const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await br.newPage();
 await p.addInitScript('window.__DGTEST=true;');await p.goto('file://'+require('path').resolve(__dirname,'../../reports')+'/2026-12-08-quiz-ballpark-party.html?screen#new');await p.waitForTimeout(900);
 const boards=await p.evaluate(()=>__dg.yall(90));await br.close();
 const pts=(w,star)=>(w.length-2)*(w===star?2:1);
 // how likely a player of skill k is to find a word: common short words are found by nearly everyone, long and rare ones by few
 const G={3:.42,4:.36,5:.2,6:.1,7:.05},pf=(w,main,k)=>Math.min(.97,k*(G[w.length]||.025)*(main?1:.12));
 const nMain=boards.reduce((a,b)=>a+b.w.filter(x=>x[1]).length,0)/boards.length,nAll=boards.reduce((a,b)=>a+b.w.length,0)/boards.length;
 console.log(boards.length+' boards; words on a board: '+nAll.toFixed(0)+' ('+nMain.toFixed(0)+' common)');
 const RULES={now:(c,n,v)=>c===1?1:0,minus:(c,n,v)=>Math.max(0,v-(c-1))/v,share:(c,n,v)=>Math.floor(v/c)/v,all:(c,n,v)=>c===n&&n>1?0:1};
 const play=(skills,rule)=>{const tot=skills.map(()=>0),raw=skills.map(()=>0),found=skills.map(()=>0);
  for(let r=0;r<3;r++){const B=boards[Math.floor(rnd()*boards.length)];for(const [w,m] of B.w){const who=[];skills.forEach((k,i)=>{if(rnd()<pf(w,m,k))who.push(i)});const v=pts(w,B.star);who.forEach(i=>{raw[i]+=v;found[i]++;tot[i]+=v*RULES[rule](who.length,skills.length,v)})}}
  return {tot,raw,found}};
 const M=4000;
 console.log('\nEqual players (skill 1). Words found a board, raw points over three boards, then what each rule leaves:');
 for(const n of [2,3,4,6]){const line=[];let f=0,rw=0;for(const rule of Object.keys(RULES)){let t=0;for(let i=0;i<M;i++){const o=play(Array(n).fill(1),rule);t+=o.tot[0];if(rule==='now'){f+=o.found[0];rw+=o.raw[0]}}line.push(rule+' '+(t/M).toFixed(0))}
  console.log(' '+n+' players: finds '+(f/M/3).toFixed(1)+' a board, raw '+(rw/M).toFixed(0)+' | '+line.join(' | '))}
 console.log('\nThree players of different strength (1.35, 1.0, 0.65): average score, and how often the strongest wins:');
 for(const rule of Object.keys(RULES)){const s=[0,0,0];let w=0;for(let i=0;i<M;i++){const o=play([1.35,1,.65],rule);o.tot.forEach((v,k)=>s[k]+=v);if(o.tot[0]>o.tot[1]&&o.tot[0]>o.tot[2])w++}
  console.log(' '+rule+': '+s.map(v=>(v/M).toFixed(0)).join(' / ')+'  strongest wins '+Math.round(100*w/M)+'%')}
})().catch(e=>{console.error(e);process.exit(1)});
