const sim=require(__dirname+'/sim.js'),E=sim.E;
const ov=process.argv[2]?JSON.parse(process.argv[2]):{};for(const k in ov)Object.assign(E.SPECIES[k],ov[k]);
const SP=['sp1','sp2','sp3','sp4'],N={sp1:'Ombly',sp2:'Dorbel',sp3:'Kivit',sp4:'Lankit'};
// 1. the same scripted fighters in each body
const body={};SP.forEach(s=>body[s]=E.fighterOf(E.hatch(s,'fire',1)));
const sw={},sn={};SP.forEach(s=>{sw[s]=0;sn[s]=0;});
for(const a of E.LADDER_NAMES)for(const b of E.LADDER_NAMES)for(const x of SP)for(const y of SP){if(x===y)continue;
  for(let k=0;k<12;k++){const w=E.runBout(E.fighterOf(E.hatch(x,'fire',1)),E.fighterOf(E.hatch(y,'fire',1)),E.mix(k,77),E.LADDER[a](),E.LADDER[b]());
    sw[x]+=w.winner===0?1:(w.winner===-1?.5:0);sw[y]+=w.winner===1?1:(w.winner===-1?.5:0);sn[x]++;sn[y]++;}}
// 2. raised creatures: same trainers, each body; ladder wins and bouts against each other
const cs=[];let id=0;for(const style of ['kicker','mixer','blocker','rusher'])for(const care of ['careful','average'])for(let rep=0;rep<3;rep++){id++;
  for(const sp of SP){const c=E.hatch(sp,'fire',E.mix(5,id),{rounds:1e9,evoGens:5});c.bu=5;
    for(let t=0;t<4;t++){const s=E.teachBegin(c,'fire',E.mix(id,t*10),t>0?E.LADDER_NAMES[t%4]:undefined),tr=sim.makeTrainer(style,care,E.mix(id,500+t));while(!s.w.over)E.teachTick(s,tr(s.w));E.teachCommit(s);E.practise(c);}
    cs.push({sp,c,lad:E.measure(c,30).wins});}}
const rw={},rn={},lad={};SP.forEach(s=>{rw[s]=0;rn[s]=0;lad[s]=[];});cs.forEach(x=>lad[x.sp].push(x.lad));
for(const x of cs)for(const y of cs){if(x.sp===y.sp)continue;for(let k=0;k<2;k++){const b=E.battle(x.c,y.c,E.mix(k,9));rw[x.sp]+=b.winner===0?1:(b.winner===-1?.5:0);rw[y.sp]+=b.winner===1?1:(b.winner===-1?.5:0);rn[x.sp]++;rn[y.sp]++;}}
console.log(JSON.stringify(ov));
SP.forEach(s=>console.log(' ',N[s].padEnd(7),'same scripts:',Math.round(100*sw[s]/sn[s])+'%','| raised v raised:',Math.round(100*rw[s]/rn[s])+'%','| ladder wins:',Math.round(lad[s].reduce((a,b)=>a+b)/lad[s].length)+'%'));
