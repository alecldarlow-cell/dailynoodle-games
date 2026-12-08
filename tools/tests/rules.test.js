'use strict';
// Game rule tests, moved from dailynoodle's tools/tests/unit/rules.test.js on 22 Nov 2026.
const {test}=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const ROOT=path.resolve(__dirname,'../..');
test('CITIES-02: production engine replays seed/moves exactly; illegal moves are atomic',()=>{
 const src=fs.readFileSync(path.join(ROOT,'reports/2026-10-16-strategy-ancient-cities.html'),'utf8');
 const a=src.indexOf('const AC=(function(){'),b=src.indexOf('\n})();',a)+6;assert.ok(a>=0&&b>a);
 const AC=vm.runInNewContext(src.slice(a,b)+'\nAC;',{}, {timeout:5000});
 const project=s=>JSON.stringify([s.scores,s.turn,s.offer,s.moves,s.tiles,s.over]);
 for(const seed of process.env.DN_NIGHTLY?[1,7,42,12345,20261019]:[42,20261019]){
  const s=AC.newMatch(0,seed);assert.equal(project(s),project(AC.newMatch(0,seed)));
  const before=project(s);assert.throws(()=>AC.play(s,99,999,999,0),/illegal move/);assert.equal(project(s),before);
  for(let k=0;k<12&&!s.over;k++){const m=AC.legal(s,s.offer[0])[0];assert.ok(m);AC.play(s,0,m.x,m.y,m.rots[0]);assert.ok(s.scores.every(Number.isFinite));assert.ok(s.scores.every(n=>n>=0));}
  assert.equal(project(s),project(AC.replay(0,seed,undefined,s.moves)));
 }
});
test('GLASS-01: every promised rare find fits over many seeded layouts',()=>{
 const src=fs.readFileSync(path.join(ROOT,'reports/2026-09-28-arcade-sea-glass.html'),'utf8');
 const dims=src.match(/const COLS=[^;]+;/)[0],balance=src.match(/const BAL=\{[^;]+;/)[0];
 const code=src.slice(src.indexOf('function placeFinds('),src.indexOf('/* ---------- end engine ---------- */'));
 const place=vm.runInNewContext(dims+balance+code+'\nplaceFinds;');
 for(let seed=1;seed<=(process.env.DN_NIGHTLY?2000:100);seed++){
  let state=seed;const rng=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const found=place(rng,['a','b','c']);assert.equal(found.length,3,'seed '+seed);
  for(let i=0;i<found.length;i++){const a=found[i];assert.ok(a.r>=6&&a.r<8&&a.c>=0&&a.c<7);for(let j=0;j<i;j++)assert.ok(Math.abs(a.r-found[j].r)+Math.abs(a.c-found[j].c)>=3);}
 }
});
test('STARLANES-01: the Earth & Moon ladder is well formed',()=>{
 const src=fs.readFileSync(path.join(ROOT,'reports/2026-12-04-strategy-starlanes.html'),'utf8');
 const a=src.indexOf('const LEVELS=['),b=src.indexOf('];',a)+2;assert.ok(a>=0&&b>a);
 const LEVELS=vm.runInNewContext("const ALL=['lane','ship','gate','bay'];"+src.slice(a,b)+'\nLEVELS;',{});
 assert.equal(LEVELS.length,8);
 const ITEMS=new Set(['lane','ship','gate','bay']);let firstBelt=-1,firstShop=-1;
 LEVELS.forEach((L,i)=>{
  assert.ok(L.n&&L.tag&&L.text,'level '+(i+1)+' has a name, a tag and intro text');
  assert.equal(L.stars.length,3);assert.ok(L.stars[0]<L.stars[1]&&L.stars[1]<L.stars[2],'level '+(i+1)+' star targets rise');
  if(i)assert.ok(L.stars[2]>LEVELS[i-1].stars[2],'three-star target climbs with the ladder at level '+(i+1));
  assert.ok(L.shapes.length>=2&&L.shapes.every(t=>[0,1,2,3].includes(t)));
  assert.ok(L.start.length>=3&&L.start.length<=L.maxP&&L.start.every(([t])=>L.shapes.includes(t)),'level '+(i+1)+' start ports use its shapes');
  assert.ok(L.maxP===L.start.length||(L.first>0&&L.every>0),'level '+(i+1)+' spawns ports only with a timer');
  assert.ok(L.lanes>=1&&L.lanes<=6&&L.shop.every(k=>ITEMS.has(k)));
  assert.ok(L.pod[0]>=L.pod[1]&&L.pod[1]>0&&L.pod[2]>=0);
  if(L.belt){assert.ok(L.gates>=1,'belt levels start with a gate');if(firstBelt<0)firstBelt=i;}else assert.equal(L.gates,0);
  if(L.shop.length&&firstShop<0)firstShop=i;
  if(i<2)assert.equal(L.over,0,'the first two levels cannot be lost');
 });
 assert.equal(firstBelt,4,'the belt arrives at level 5');assert.equal(firstShop,5,'the shop arrives at level 6');
});
test('PARTY-01: Ballpark Party is built from its source and asks Ballpark’s own questions with Ballpark’s scoring',()=>{
 const bp=require(path.join(ROOT,'toolchain/ballpark-party/build.js'));
 const out=fs.readFileSync(bp.OUT,'utf8'),solo=fs.readFileSync(path.join(ROOT,'reports/2026-10-15-quiz-ballpark.html'),'utf8');
 assert.equal(bp.strip(out),bp.build(),'run node toolchain/ballpark-party/build.js (after any change to its src.html or to Ballpark’s PACKS)');
 assert.ok(out.includes(bp.packs()),'the fact bank is Ballpark’s, byte for byte');
 assert.ok(out.includes(bp.lands()),'the atlas is Borderline’s, byte for byte');
 const yarn=fs.readFileSync(path.join(ROOT,'reports/2026-10-24-quiz-yarn.html'),'utf8'),yb=bp.yarn();
 assert.ok(out.includes(yb)&&yb.startsWith('const DICT={')&&/\nconst LEVELS=\[/.test(yb)&&yb.trimEnd().endsWith('];'),'the word list and boards are Yarn’s, byte for byte');
 assert.ok(/pts=w=>\(w\.length-2\)\*\(w===star\?2:1\)/.test(yarn)&&/const ypts=\(w,star\)=>\(w\.length-2\)\*\(w===star\?2:1\)/.test(out),'same points a word as Yarn');
 assert.ok(/ROUND=90\b/.test(yarn)&&/MINLEN=3\b/.test(yarn)&&/\|\|90000, YLEAD/.test(out)&&/MINLEN=3\b/.test(out),'same 90 seconds and three-letter minimum as Yarn');
 assert.ok(/function gdist\(a,b\)\{[^}]+\}/.test(out)&&fs.readFileSync(path.join(ROOT,'reports/2026-10-05-quiz-borderline.html'),'utf8').includes(out.match(/function gdist\(a,b\)\{[^\n]+\n[^\n]+\}/)[0]),'same nearest-neighbour distance as Borderline');
 const pick=(s,re)=>{const m=s.match(re);assert.ok(m,String(re));return m[1].replace(/\s+/g,'')};
 assert.equal(pick(out,/const BAND=(\[[^\]]+\])/),pick(solo,/const BAND=(\[[^\]]+\])/),'same bands');
 assert.equal(pick(out,/PTS=(\[[^\]]+\])/),pick(solo,/PTS=(\[[^\]]+\])/),'same points');
 assert.equal(pick(out,/const MANT=(\[[^\]]+\])/),pick(solo,/const MANT=(\[[^\]]+\])/),'same slider steps');
 for(const fn of ['function zone(','function ladder(','function mkLo(','function offText(','function fmt(']){
  const cut=s=>{const a=s.indexOf(fn);assert.ok(a>=0,fn);let i=s.indexOf('{',a),d=0;do{if(s[i]==='{')d++;else if(s[i]==='}')d--;i++}while(d>0&&i<s.length);return s.slice(a,i).replace(/\s+/g,'')};
  assert.equal(cut(out),cut(solo),fn+' matches Ballpark');}
 assert.ok(!bp.build().includes('dn-track'+'.js'),'the source never names the tracker file (the site build adds it)');
});
