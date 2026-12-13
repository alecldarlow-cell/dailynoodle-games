// How much the player's skill matters: the same all-round/counter teacher, but a share of its moves are random button presses. node skill-noise.js <noise>
const E=require(__dirname+'/engine-from-page.js').load(),R=E.R,p=+process.argv[2],N=8,S=10,P=['rusher','kicker','blocker','boxer'],A=[E.IN,E.OUT,E.PUNCH,E.KICK,E.BLOCK,E.WAIT];
function good(w){const me=w.f[0],t=w.f[1],gap=t.x-me.x;
  if(t.st===E.KICKING){if(t.k<R.kick.start+R.kick.active)return gap<=R.kick.range*1.2?E.BLOCK:E.WAIT;return gap<=R.punch.range?E.PUNCH:(gap<=R.kick.range?E.KICK:E.IN);}
  if(t.st===E.PUNCHING)return t.k<R.punch.start+R.punch.active?E.BLOCK:E.PUNCH;
  return gap>R.kick.range*1.05?E.IN:(gap<=R.punch.range?E.PUNCH:E.BLOCK);}
const a=new Array(S+1).fill(0);let tw=0,tb=0;
for(let rep=0;rep<N;rep++){const c=E.hatch('sp1','fire',E.mix(rep,7),{rounds:1e9,step:0.3});c.bu=4;const rnd=E.rng(E.mix(rep,555));let hold=0,act=0;a[0]+=E.measure(c,40).wins;
  for(let t=0;t<S;t++){const s=E.teachBegin(c,'fire',E.mix(rep,t*10),P[t%4]);
    while(!s.w.over){if(hold>0){hold--;}else if(rnd()<p/6){act=A[Math.floor(rnd()*6)];hold=5;}else act=-1;E.teachTick(s,act>=0&&hold>0?act:good(s.w));} // a wrong press lasts about a third of a second
    tb++;if(s.w.winner===0)tw++;E.teachCommit(s);E.practise(c);a[t+1]+=E.measure(c,40).wins;}}
console.log('noise',p,'teacher won',Math.round(100*tw/tb)+'% of its bouts; creature ladder %:',a.map(x=>Math.round(x/N)).join(','));
