// Chance against league rungs 1-6 after n trainings, for a practice step. node step-league.js <step>
const E=require(__dirname+'/engine-from-page.js').load(),R=E.R,fs=require('fs'),step=0.3,UN=+process.argv[2],N=6,P=['rusher','kicker','blocker','boxer'];
const page=fs.readFileSync(__dirname+'/../../reports/2026-12-12-strategy-sparlings.html','utf8');
const i0=page.indexOf("CUPR=[")+5;let d=0,j=i0;for(;j<page.length;j++){if(page[j]=="[")d++;else if(page[j]=="]"){d--;if(!d)break;}}const CUPR=JSON.parse(page.slice(i0,j+1));
const rivals=CUPR.slice(0,6).map(o=>{const c=E.hatch(o.sp,o.el,o.seed);E.netFromJSON(c,o.net);c.adult=true;return c;});
function odds(c,r){let w=0;for(let k=0;k<100;k++){const b=E.battle(r,c,90001+k*7919);w+=b.winner===1?1:(b.winner===-1?0.5:0);}return w;}
function threat(w){const me=w.f[0],t=w.f[1],gap=t.x-me.x;
  if(t.st===E.KICKING){if(t.k<R.kick.start+R.kick.active)return gap<=R.kick.range*1.2?E.BLOCK:E.WAIT;return gap<=R.punch.range?E.PUNCH:(gap<=R.kick.range?E.KICK:E.IN);}
  if(t.st===E.PUNCHING)return t.k<R.punch.start+R.punch.active?E.BLOCK:E.PUNCH;return -1;}
const T={counter:w=>{const a=threat(w);if(a>=0)return a;const g=w.f[1].x-w.f[0].x;return g>R.kick.range*1.05?E.IN:(g<=R.punch.range?E.PUNCH:E.BLOCK);},
 allround:w=>{const a=threat(w);if(a>=0)return a;const g=w.f[1].x-w.f[0].x;return g>R.kick.range?E.IN:(g>R.punch.range?E.KICK:E.PUNCH);},
 rush:w=>{const g=w.f[1].x-w.f[0].x;return g>R.kick.range?E.IN:(g>R.punch.range?((w.t|0)%40<14?E.KICK:E.IN):E.PUNCH);}};
const at=[1,2,4,6,8,12],sum=at.map(()=>[0,0,0,0,0,0]);let n=0;
for(const tn of Object.keys(T))for(let rep=0;rep<N;rep++){const c=E.hatch('sp1','fire',E.mix(rep,7),{rounds:1e9,step,leash:0.97});c.bu=UN;n++;
  for(let t=0;t<12;t++){const s=E.teachBegin(c,'fire',E.mix(rep,t*10),P[t%4]);while(!s.w.over)E.teachTick(s,T[tn](s.w));E.teachCommit(s);E.practise(c);
    const k=at.indexOf(t+1);if(k>=0)rivals.forEach((r,i)=>sum[k][i]+=odds(c,r));}}
at.forEach((t,k)=>console.log('units',UN,'after',t,'trainings: chance v rungs 1-6:',sum[k].map(x=>Math.round(x/n)).join(' / ')));
