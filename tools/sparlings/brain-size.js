const L=require(__dirname+'/engine-from-page.js');
const E=L.load([['var NI = 21, NH = 12;','var NI = 21, NH = 32;']]),R=E.R;
const evo=+process.argv[2],N=6,P=['rusher','kicker','blocker','boxer'];
function threat(w){const me=w.f[0],t=w.f[1],gap=t.x-me.x;
  if(t.st===E.KICKING){if(t.k<R.kick.start+R.kick.active)return gap<=R.kick.range*1.2?E.BLOCK:E.WAIT;return gap<=R.punch.range?E.PUNCH:(gap<=R.kick.range?E.KICK:E.IN);}
  if(t.st===E.PUNCHING)return t.k<R.punch.start+R.punch.active?E.BLOCK:E.PUNCH;return -1;}
const T={
 counter:w=>{const a=threat(w);if(a>=0)return a;const g=w.f[1].x-w.f[0].x;return g>R.kick.range*1.05?E.IN:(g<=R.punch.range?E.PUNCH:E.BLOCK);},
 allround:w=>{const a=threat(w);if(a>=0)return a;const g=w.f[1].x-w.f[0].x;return g>R.kick.range?E.IN:(g>R.punch.range?E.KICK:E.PUNCH);},
 rush:w=>{const g=w.f[1].x-w.f[0].x;return g>R.kick.range?E.IN:(g>R.punch.range?((w.t|0)%40<14?E.KICK:E.IN):E.PUNCH);}};
for(const tn of Object.keys(T))for(const u of [4,12,24,32]){let a8=0,a16=0,m8=0,m16=0,t0=Date.now();
  for(let rep=0;rep<N;rep++){const c=E.hatch('sp1','fire',E.mix(rep,7),{rounds:1e9,evoGens:evo});c.bu=u;
    for(let t=0;t<16;t++){const s=E.teachBegin(c,'fire',E.mix(rep,t*10),P[t%4]);while(!s.w.over)E.teachTick(s,T[tn](s.w));E.teachCommit(s);E.practise(c);
      if(t===7||t===15){const m=E.measure(c,40);let mm=0;try{const q=E.measureMasters(c,20);mm=q.wins||0;}catch(e){}if(t===7){a8+=m.wins;m8+=mm;}else{a16+=m.wins;m16+=mm;}}}}
  console.log(['evo'+evo,tn,u+'u','ladder8',Math.round(a8/N),'ladder16',Math.round(a16/N),'masters8',Math.round(m8/N),'masters16',Math.round(m16/N),Math.round((Date.now()-t0)/N/16)+'ms'].join(' '));}
