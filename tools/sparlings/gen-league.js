// Re-raise the league. node gen-league.js refs <shard> <of> | pool <shard> <of> | pick
// refs: player-like creatures (quick loop: one bout as it then practice per training, brain units bought over time), snapshot after trainings 1..8
// pool: candidate rivals raised by scripted trainers of every style and care, for 2 to 8 trainings, as adults (all 12 units)
// pick: each candidate's chance of being beaten by refs at each stage; choose 12 that climb from ~50% at stage 1 to ~50% at stage 8
const sim=require(__dirname+'/sim.js'),E=sim.E,fs=require('fs');
const [,,cmd,sh,of]=process.argv,shard=+sh,ofn=+of;
const pack=c=>{const n=c.net;return{w1:Array.from(n.w1),b1:Array.from(n.b1),w2:Array.from(n.w2),b2:Array.from(n.b2),temper:Array.from(n.temper)};};
const BU=[4,4,4,5,5,6,6,7,7];
if(cmd==='refs'){const out=[];let id=0;
  for(const sp of Object.keys(E.SPECIES))for(const care of ['careful','average','careless'])for(const style of ['rusher','kicker','blocker','mixer']){const my=id++;if(my%ofn!==shard)continue;
    const el=E.ELEMENTS[my%4],seed=E.mix(99,my),ts=E.mix(55,my),c=E.hatch(sp,el,seed,{rounds:1e9});c.bu=4;const snaps=[];
    for(let t=0;t<8;t++){const s=E.teachBegin(c,el,E.mix(ts,t*10),t>0?E.LADDER_NAMES[t%4]:undefined),tr=sim.makeTrainer(style,care,E.mix(ts,500+t));
      while(!s.w.over)E.teachTick(s,tr(s.w));E.teachCommit(s);c.bu=BU[t+1];E.practise(c);snaps.push({t:t+1,bu:c.bu,net:pack(c)});}
    out.push({sp,el,seed,care,style,snaps});process.stderr.write('r');}
  fs.writeFileSync('./refs-'+shard+'.json',JSON.stringify(out));}
if(cmd==='pool'){const out=[];let id=0;
  for(const style of sim.STYLE_NAMES)for(const care of sim.CARE_NAMES)for(const rounds of [2,4,6,8])for(let rep=0;rep<2;rep++){const my=id++;if(my%ofn!==shard)continue;
    const sp=Object.keys(E.SPECIES)[(Math.floor(my/2)+rep)%4],el=E.ELEMENTS[(Math.floor(my/8)+rep)%4],seed=E.mix(31337,my);
    const c=sim.raise({species:sp,element:el,seed,tseed:E.mix(808,my),style,care,cfg:{rounds},bouts:1+(my%2),drill:true});
    out.push({sp,el,seed,style,care,rounds,net:pack(c)});process.stderr.write('p');}
  fs.writeFileSync('./pool-'+shard+'.json',JSON.stringify(out));}
if(cmd==='measure'){ // candidate x refs: share of 40 bouts the ref wins, by stage
  const refs=[...require('./refs-0.json'),...require('./refs-1.json')];
  const pool=[...require('./pool-0.json'),...require('./pool-1.json')];
  const R=refs.map(r=>r.snaps.map(s=>{const c=E.hatch(r.sp,r.el,r.seed,{rounds:1e9});E.netFromJSON(c,s.net);c.bu=s.bu;return c;}));
  const out=[];pool.forEach((p,i)=>{if(i%ofn!==shard)return;const rv=E.hatch(p.sp,p.el,p.seed);E.netFromJSON(rv,p.net);rv.adult=true;
    const byStage=[];for(let t=0;t<8;t++){const v=R.map(rr=>{let w=0;for(let k=0;k<40;k++){const b=E.battle(rv,rr[t],90001+k*7919);w+=b.winner===1?1:(b.winner===-1?0.5:0);}return Math.round(w*2.5);}).sort((a,b)=>a-b);byStage.push(v[Math.floor(v.length/2)]);}
    out.push({i,byStage});process.stderr.write('m');});
  fs.writeFileSync('./meas-'+shard+'.json',JSON.stringify(out));}
