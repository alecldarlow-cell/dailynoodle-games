const pool=[...require('./pool-0.json'),...require('./pool-1.json')];
const m=[...require('./meas-0.json'),...require('./meas-1.json')].sort((a,b)=>a.i-b.i);m.forEach(x=>x.p=pool[x.i]);
const sty=p=>['rusher','kicker','blocker'].includes(p.style)?p.style:(p.care==='careful'?'sharp':'soft');
const used=new Set(),chosen=[];
for(let i=0;i<12;i++){const T1=70-i*(55/11),T8=97-i*(52/11);let b=null;
  for(const x of m){if(used.has(x.i))continue;const s=x.byStage,mid=(s[2]+s[3]+s[4])/3;
    let c=Math.abs(s[0]-T1)+Math.abs(s[7]-T8)+0.5*Math.abs(mid-(T1+T8)/2);
    const prev=chosen[chosen.length-1];if(prev&&sty(prev.p)===sty(x.p))c+=6;if(prev&&prev.p.sp===x.p.sp)c+=7;if(chosen.filter(y=>y.p.sp===x.p.sp).length>=4)c+=10;if(prev&&(s[0]>prev.byStage[0]||s[7]>prev.byStage[7]))c+=25;
    if(!b||c<b.c)b={x,c};}
  used.add(b.x.i);chosen.push(b.x);}
const names=['Mopsy','Tuck','Bramble','Scrap','Pepper','Jinx','Clove','Rook','Ember','Onyx','Vesper','Titan'];
console.log('rung name    style    body  chance after 1 / 3 / 5 / 8 trainings');
const SPN={sp1:'Ombly',sp2:'Dorbel',sp3:'Kivit',sp4:'Lankit'};
chosen.forEach((x,i)=>console.log(String(i+1).padStart(2),names[i].padEnd(8),sty(x.p).padEnd(8),SPN[x.p.sp].padEnd(7),[1,3,5,8].map(s=>String(x.byStage[s-1]).padStart(3)+'%').join(' ')));
require('fs').writeFileSync('chosen.json',JSON.stringify(chosen.map((x,i)=>({name:names[i],cup:Math.floor(i/4),sp:x.p.sp,el:x.p.el,seed:x.p.seed,style:sty(x.p),net:x.p.net,byStage:x.byStage}))));
