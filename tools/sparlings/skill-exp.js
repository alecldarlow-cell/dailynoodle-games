// Does how well you fight show in the creature? Careful v careless trainers, same eggs, under practice variants.
// node skill-exp.js <variant> → mean ladder wins after 1 and 5 trainings, by care
const sim=require(__dirname+'/sim.js'),E=sim.E;
const V={default:{},copyonly:{sigma:0,evoGens:1,champLike:2},leash99:{leash:0.99},gens5:{evoGens:5},nopractice:null,combo:{leash:0.99,evoGens:5}};
const v=process.argv[2],cfg=Object.assign({rounds:1e9},V[v]||{});
const res={careful:[[],[]],careless:[[],[]],trainerWin:{careful:0,careless:0,n:0}};
let id=0;
for(const sp of Object.keys(E.SPECIES))for(const style of ['rusher','kicker','blocker','mixer'])for(let rep=0;rep<2;rep++){id++;
  for(const care of ['careful','careless']){const el=E.ELEMENTS[id%4],c=E.hatch(sp,el,E.mix(123,id),cfg);c.bu=4;
    for(let t=0;t<5;t++){const s=E.teachBegin(c,el,E.mix(id,t*10),t>0?E.LADDER_NAMES[t%4]:undefined),tr=sim.makeTrainer(style,care,E.mix(id,500+t));
      while(!s.w.over)E.teachTick(s,tr(s.w));E.teachCommit(s);if(s.w.winner===0)res.trainerWin[care]++;
      if(V[v]!==null)E.practise(c);else if(E.learn)E.learn(c);
      if(t===0||t===4)res[care][t?1:0].push(E.measure(c,40).wins);}
  }res.trainerWin.n+=5;}
const mean=a=>(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1);
console.log(v.padEnd(11),'ladder wins after 1 / 5 trainings — careful',mean(res.careful[0]),'/',mean(res.careful[1]),' careless',mean(res.careless[0]),'/',mean(res.careless[1]),' | trainer won its bouts: careful',Math.round(100*res.trainerWin.careful/res.trainerWin.n)+'%, careless',Math.round(100*res.trainerWin.careless/res.trainerWin.n)+'%');
