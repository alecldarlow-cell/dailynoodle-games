const pool=[...require('./pool-0.json'),...require('./pool-1.json')];
const m=[...require('./m2-0.json'),...require('./m2-1.json')].sort((a,b)=>a.i-b.i);
const q=(v,p)=>[...v].sort((a,b)=>a-b)[Math.floor(p*(v.length-1))],mean=v=>v.reduce((a,b)=>a+b,0)/v.length;
m.forEach(x=>{x.p=pool[x.i];x.mean=x.st.map(mean);x.p25=x.st.map(v=>q(v,.25));x.med=x.st.map(v=>q(v,.5));x.stuck=x.st.map(v=>v.filter(z=>z<10).length);});
const sty=p=>['rusher','kicker','blocker'].includes(p.style)?p.style:(p.care==='careful'?'sharp':'soft');
// stage index: 0=1 training,1=2,2=3,3=5,4=8. Rung i should be about a coin-flip (mean ~50, few stuck) at its own stage.
const stageOf=i=>[0,0,1,1,2,2,3,3,3,4,4,4][i],T=i=>[62,52,58,50,55,48,55,48,42,50,43,36][i];
const used=new Set(),ch=[];
for(let i=0;i<12;i++){const s=stageOf(i);let b=null;
  for(const x of m){if(used.has(x.i))continue;let c=i<8?Math.abs(x.mean[s]-T(i))+3*x.stuck[Math.min(4,s+1)]+(i<6?0.4*Math.max(0,35-x.p25[Math.min(4,s+1)]):0):Math.abs(x.mean[4]-[57,52,46,42][i-8])+3*x.stuck[4]+1.5*x.stuck[3];
    const pv=ch[ch.length-1];if(pv){if(sty(pv.p)===sty(x.p))c+=5;if(pv.p.sp===x.p.sp)c+=5;if(x.mean[4]>pv.mean[4]+3)c+=(i<8?15:40);}
    if(ch.filter(y=>y.p.sp===x.p.sp).length>=4)c+=8;
    if(!b||c<b.c)b={x,c};}
  used.add(b.x.i);ch.push(b.x);}
const names=['Mopsy','Tuck','Bramble','Scrap','Pepper','Jinx','Clove','Rook','Ember','Onyx','Vesper','Titan'],SPN={sp1:'Ombly',sp2:'Dorbel',sp3:'Kivit',sp4:'Lankit'};
console.log('rung name     style    body    mean chance after 1/2/3/5/8 | lower quartile | creatures stuck under 10% (of 48)');
ch.forEach((x,i)=>console.log(String(i+1).padStart(2),names[i].padEnd(8),sty(x.p).padEnd(8),SPN[x.p.sp].padEnd(7),x.mean.map(v=>String(Math.round(v)).padStart(3)).join(' '),' | ',x.p25.map(v=>String(v).padStart(3)).join(' '),' | ',x.stuck.join(' ')));
require('fs').writeFileSync('chosen5.json',JSON.stringify(ch.map((x,i)=>({name:names[i],cup:Math.floor(i/4),sp:x.p.sp,el:x.p.el,seed:x.p.seed,style:sty(x.p),net:x.p.net,st:x.st}))));
