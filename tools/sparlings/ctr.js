const sim=require(__dirname+'/sim.js'),E=sim.E,R=E.R;
const cfgX=process.argv[2]?JSON.parse(process.argv[2]):{};
function teacher(w){const me=w.f[0],t=w.f[1],gap=t.x-me.x;
  if(t.st===E.KICKING){const k=t.k;if(k<R.kick.start+R.kick.active)return gap<=R.kick.range*1.2?E.BLOCK:E.WAIT; // their kick is coming: block
    return gap<=R.punch.range?E.PUNCH:(gap<=R.kick.range?E.KICK:E.IN);} // they are stuck: hit
  if(t.st===E.PUNCHING)return t.k<R.punch.start+R.punch.active?E.BLOCK:E.PUNCH;
  return gap>R.kick.range*1.05?E.IN:E.BLOCK;}
function run(units,bouts,practise){let out=[];for(let rep=0;rep<6;rep++){const c=E.hatch('sp1','fire',E.mix(rep,3),Object.assign({rounds:1e9},cfgX));c.bu=units;let pc=0;
  for(let t=0;t<3;t++){for(let b=0;b<bouts;b++){const s=E.teachBegin(c,'fire',E.mix(rep,t*10+b),'kicker');while(!s.w.over)E.teachTick(s,teacher(s.w));E.teachCommit(s);if(t===0&&b===0)pc=s.w.f[0].counters;}
    if(practise)E.practise(c);else{E.learn(c);c.round++;}}
  const m=E.measure(c,40);out.push([pc,m.skills.counters,m.per[2]+'/'+m.perN[2],m.wins]);}
  return out.map(x=>x.join(' ')).join(' | ');}
console.log('per creature: teacher counters in bout 1, creature Counters skill, wins v Kicker, ladder %');
console.log('4 units, 1 bout,  copy only :',run(4,1,false));
console.log('4 units, 1 bout,  practice  :',run(4,1,true));


console.log('12 units,3 bouts, practice  :',run(12,3,true));
