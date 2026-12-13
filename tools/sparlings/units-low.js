// Would starting with fewer brain units make them matter? Ladder wins by units, live training settings. node units-low.js <teacher: mboxer|boxer|counter>
const E=require(__dirname+'/engine-from-page.js').load(),R=E.R,tn=process.argv[2],N=8,S=16,P=['rusher','kicker','blocker','boxer'];
function counter(w){const me=w.f[0],t=w.f[1],gap=t.x-me.x;
  if(t.st===E.KICKING){if(t.k<R.kick.start+R.kick.active)return gap<=R.kick.range*1.2?E.BLOCK:E.WAIT;return gap<=R.punch.range?E.PUNCH:(gap<=R.kick.range?E.KICK:E.IN);}
  if(t.st===E.PUNCHING)return t.k<R.punch.start+R.punch.active?E.BLOCK:E.PUNCH;
  return gap>R.kick.range*1.05?E.IN:(gap<=R.punch.range?E.PUNCH:E.BLOCK);}
for(const u of [1,2,3,4,6,12]){let a4=0,a8=0,a16=0,lk=0;
  for(let rep=0;rep<N;rep++){const c=E.hatch('sp1','fire',E.mix(rep,7),{rounds:1e9,step:0.3,leash:0.97});c.bu=u;
    for(let t=0;t<S;t++){const s=E.teachBegin(c,'fire',E.mix(rep,t*10),P[t%4]),pol=tn==='counter'?null:E.LADDER[tn](),r=E.rng(E.mix(rep,900+t));while(!s.w.over)E.teachTick(s,pol?pol(s.w,0,r):counter(s.w));E.teachCommit(s);E.practise(c);
      if(t===3)a4+=E.measure(c,60).wins;if(t===7)a8+=E.measure(c,60).wins;}
    a16+=E.measure(c,60).wins;lk+=E.likeness(c);}
  console.log('teacher',tn,'units',u,'(working:',E.unitsOn(E.hatch('sp1','fire',1,{rounds:1e9})), 'default): ladder after 4 / 8 / 16 trainings',Math.round(a4/N),'/',Math.round(a8/N),'/',Math.round(a16/N),' copies the teacher',Math.round(100*lk/N)+'%');}
