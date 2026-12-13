// League calibration: raise creatures the way players do now (one bout as it, then practice, per training)
// and measure each one's chance against every league rival (200 fixed-seed bouts, a draw counts half).
// node league-calib.js <shard> <of>  → writes out-<shard>.json
const path=__dirname+'/';
const sim=require(path+'sim.js'), E=sim.E, fs=require('fs');
const page=fs.readFileSync(__dirname+'/../../reports/2026-12-12-strategy-sparlings.html','utf8');
const i0=page.indexOf("CUPR=[")+5;let d=0,j=i0;for(;j<page.length;j++){if(page[j]=="[")d++;else if(page[j]=="]"){d--;if(!d)break;}}const CUPR=JSON.parse(page.slice(i0,j+1));
const rivals=CUPR.map(o=>{const c=E.hatch(o.sp,o.el,o.seed);E.netFromJSON(c,o.net);c.adult=true;if(o.hp){c.body=Object.assign({},E.SPECIES[o.sp]);c.body.hp=Math.round(c.body.hp*o.hp);}return c;});
function odds(c,r){let w=0;for(let k=0;k<200;k++){const b=E.battle(r,c,90001+k*7919);w+=b.winner===1?1:(b.winner===-1?0.5:0);}return Math.round(w/2);}
const shard=+process.argv[2],of=+process.argv[3],CHECK=[1,2,4,8,12,16],out=[];
const styles=['rusher','kicker','blocker','mixer'],cares=['careful','average','careless'],species=Object.keys(E.SPECIES),els=E.ELEMENTS;
let id=0;
for(const sp of species)for(const care of cares)for(const style of styles){const my=id++;if(my%of!==shard)continue;
  const el=els[my%4],seed=E.mix(7777,my),tseed=E.mix(4242,my);
  const c=E.hatch(sp,el,seed,{rounds:1e9,step:0.3,leash:0.97});c.bu=4;
  const rec={sp,el,care,style,odds:{}};
  for(let t=0;t<=16;t++){
    if(CHECK.includes(t))rec.odds[t]=rivals.map(r=>odds(c,r));
    if(t===16)break;
    
    const s=E.teachBegin(c,el,E.mix(tseed,t*10),t>0?E.LADDER_NAMES[t%4]:undefined);
    const tr=sim.makeTrainer(style,care,E.mix(tseed,500+t));
    while(!s.w.over)E.teachTick(s,tr(s.w));E.teachCommit(s);E.practise(c);
  }
  out.push(rec);process.stderr.write('.');
}
fs.writeFileSync('out-'+shard+'.json',JSON.stringify(out));
