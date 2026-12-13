// Does memory for lessons lift the ceiling? Same teacher, partners in turn, live training settings; only how many decisions it can keep changes.
// node memory.js <style counter|allround>
const E=require(__dirname+'/engine-from-page.js').load(),R=E.R,tn=process.argv[2],N=8,S=16,P=['rusher','kicker','blocker','boxer'];
function threat(w){const me=w.f[0],t=w.f[1],gap=t.x-me.x;
  if(t.st===E.KICKING){if(t.k<R.kick.start+R.kick.active)return gap<=R.kick.range*1.2?E.BLOCK:E.WAIT;return gap<=R.punch.range?E.PUNCH:(gap<=R.kick.range?E.KICK:E.IN);}
  if(t.st===E.PUNCHING)return t.k<R.punch.start+R.punch.active?E.BLOCK:E.PUNCH;return -1;}
const T={counter:w=>{const a=threat(w);if(a>=0)return a;const g=w.f[1].x-w.f[0].x;return g>R.kick.range*1.05?E.IN:(g<=R.punch.range?E.PUNCH:E.BLOCK);},
 allround:w=>{const a=threat(w);if(a>=0)return a;const g=w.f[1].x-w.f[0].x;return g>R.kick.range?E.IN:(g>R.punch.range?E.KICK:E.PUNCH);}};
for(const mem of [150,300,600,1200,2400]){let a8=0,a16=0,dec=0;
  for(let rep=0;rep<N;rep++){const c=E.hatch('sp1','fire',E.mix(rep,7),{rounds:1e9,step:0.3,leash:0.97,maxExamples:mem});c.bu=12;
    for(let t=0;t<S;t++){const s=E.teachBegin(c,'fire',E.mix(rep,t*10),P[t%4]);while(!s.w.over)E.teachTick(s,T[tn](s.w));dec+=s.taught||0;E.teachCommit(s);E.practise(c);if(t===7)a8+=E.measure(c,60).wins;}
    a16+=E.measure(c,60).wins;}
  console.log(tn,'keeps',mem,'decisions (a bout is about',Math.round(dec/N/S),'): ladder after 8 trainings',Math.round(a8/N)+'%, after 16',Math.round(a16/N)+'%');}
