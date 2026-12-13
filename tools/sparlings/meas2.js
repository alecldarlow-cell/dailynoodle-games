const sim=require(__dirname+'/sim.js'),E=sim.E,fs=require('fs');
const shard=+process.argv[2],refs=require('./g5-refs.json'),pool=[...require('./pool-0.json'),...require('./pool-1.json')];
const R=refs.map(r=>r.snaps.map(s=>{const c=E.hatch(r.sp,r.el,r.seed,{rounds:1e9});E.netFromJSON(c,s.net);c.bu=s.bu;return c;}));
const out=[];pool.forEach((p,i)=>{if(i%2!==shard)return;const rv=E.hatch(p.sp,p.el,p.seed);E.netFromJSON(rv,p.net);rv.adult=true;
  const st=[];for(const t of [1,2,3,5,8])st.push(R.map(rr=>{let w=0;for(let k=0;k<30;k++){const b=E.battle(rv,rr[t-1],90001+k*7919);w+=b.winner===1?1:(b.winner===-1?0.5:0);}return Math.round(w*100/30);}));
  out.push({i,st});});
fs.writeFileSync('m2-'+shard+'.json',JSON.stringify(out));
