// Training curve: ladder wins after each training, by teaching style and brain units. node curve.js <units>
const E=require(__dirname+'/engine-from-page.js').load(),R=E.R,u=+process.argv[2]||4,N=6,S=16,P=['rusher','kicker','blocker','boxer'];
function threat(w){const me=w.f[0],t=w.f[1],gap=t.x-me.x;
  if(t.st===E.KICKING){if(t.k<R.kick.start+R.kick.active)return gap<=R.kick.range*1.2?E.BLOCK:E.WAIT;return gap<=R.punch.range?E.PUNCH:(gap<=R.kick.range?E.KICK:E.IN);}
  if(t.st===E.PUNCHING)return t.k<R.punch.start+R.punch.active?E.BLOCK:E.PUNCH;return -1;}
const T={
 counter:w=>{const a=threat(w);if(a>=0)return a;const g=w.f[1].x-w.f[0].x;return g>R.kick.range*1.05?E.IN:(g<=R.punch.range?E.PUNCH:E.BLOCK);},
 allround:w=>{const a=threat(w);if(a>=0)return a;const g=w.f[1].x-w.f[0].x;return g>R.kick.range?E.IN:(g>R.punch.range?E.KICK:E.PUNCH);},
 rush:w=>{const g=w.f[1].x-w.f[0].x;return g>R.kick.range?E.IN:(g>R.punch.range?((w.t|0)%40<14?E.KICK:E.IN):E.PUNCH);}};
for(const tn of Object.keys(T)){const a=new Array(S+1).fill(0);
  for(let rep=0;rep<N;rep++){const c=E.hatch('sp1','fire',E.mix(rep,7),{rounds:1e9});c.bu=u;a[0]+=E.measure(c,40).wins;
    for(let t=0;t<S;t++){const s=E.teachBegin(c,'fire',E.mix(rep,t*10),P[t%4]);while(!s.w.over)E.teachTick(s,T[tn](s.w));E.teachCommit(s);E.practise(c);a[t+1]+=E.measure(c,40).wins;}}
  console.log(u+'u',tn,a.map(x=>Math.round(x/N)).join(','));}
