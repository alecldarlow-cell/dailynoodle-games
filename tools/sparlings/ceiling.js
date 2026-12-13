// Is the ceiling the brain or the teacher? A stronger teacher (the Grand Master's own script) with small and large brains and memories.
// node ceiling.js <teacher: boxer|mboxer|mkicker>
const E=require(__dirname+'/engine-from-page.js').load(),tn=process.argv[2],N=8,S=16,P=['rusher','kicker','blocker','boxer'];
for(const [u,mem] of [[4,150],[4,2400],[12,150],[12,2400]]){let a4=0,a8=0,a16=0,tw=0,tb=0,lk=0;
  for(let rep=0;rep<N;rep++){const c=E.hatch('sp1','fire',E.mix(rep,7),{rounds:1e9,step:0.3,leash:0.97,maxExamples:mem});c.bu=u;
    for(let t=0;t<S;t++){const s=E.teachBegin(c,'fire',E.mix(rep,t*10),P[t%4]),pol=E.LADDER[tn](),r=E.rng(E.mix(rep,900+t));while(!s.w.over)E.teachTick(s,pol(s.w,0,r));tb++;if(s.w.winner===0)tw++;E.teachCommit(s);E.practise(c);
      if(t===3)a4+=E.measure(c,60).wins;if(t===7)a8+=E.measure(c,60).wins;}
    a16+=E.measure(c,60).wins;lk+=E.likeness(c);}
  console.log('teacher',tn,'(won',Math.round(100*tw/tb)+'% of its bouts)',u,'units, keeps',mem,': ladder after 4 / 8 / 16 trainings',Math.round(a4/N),'/',Math.round(a8/N),'/',Math.round(a16/N),' copies the teacher',Math.round(100*lk/N)+'%');}
