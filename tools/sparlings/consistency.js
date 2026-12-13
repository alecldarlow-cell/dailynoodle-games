// Does a consistent teacher raise a better creature? A counter teacher with a share of random presses (noise) held for `hold` ticks,
// creature raised by copying only, or by copying then practice. node consistency.js <mode copy|prac> 
const E=require(__dirname+'/engine-from-page.js').load(),R=E.R,mode=process.argv[2],N=6,S=8,P=['rusher','kicker','blocker','boxer'],A=[E.IN,E.OUT,E.PUNCH,E.KICK,E.BLOCK,E.WAIT];
function good(w){const me=w.f[0],t=w.f[1],gap=t.x-me.x;
  if(t.st===E.KICKING){if(t.k<R.kick.start+R.kick.active)return gap<=R.kick.range*1.2?E.BLOCK:E.WAIT;return gap<=R.punch.range?E.PUNCH:(gap<=R.kick.range?E.KICK:E.IN);}
  if(t.st===E.PUNCHING)return t.k<R.punch.start+R.punch.active?E.BLOCK:E.PUNCH;
  return gap>R.kick.range*1.05?E.IN:(gap<=R.punch.range?E.PUNCH:E.BLOCK);}
for(const hold of [5,14])for(const share of [0,0.2,0.4,0.6]){let lad=0,tw=0,tb=0,bad=0,tk=0;const start=share/(hold*(1-share)+1e-9); // chance a tick starts a wrong press, so `share` of all ticks are wrong
  for(let rep=0;rep<N;rep++){const c=E.hatch('sp1','fire',E.mix(rep,7),{rounds:1e9});c.bu=4;const rnd=E.rng(E.mix(rep,555));let h=0,act=0;
    for(let t=0;t<S;t++){const s=E.teachBegin(c,'fire',E.mix(rep,t*10),P[t%4]);
      while(!s.w.over){if(h>0)h--;else if(rnd()<start){act=A[Math.floor(rnd()*6)];h=hold;}tk++;if(h>0)bad++;E.teachTick(s,h>0?act:good(s.w));}
      tb++;if(s.w.winner===0)tw++;E.teachCommit(s);if(mode==='copy'){E.learn(c,c.cfg.passes);c.round++;}else E.practise(c);}
    lad+=E.measure(c,60).wins;}
  console.log(mode,'wrong press lasts',(hold/20).toFixed(2)+'s, wrong',Math.round(100*bad/tk)+'% of the time: teacher won',Math.round(100*tw/tb)+'%, creature ladder',Math.round(lad/N)+'%');}
