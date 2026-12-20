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
test('BALLPARK-01: Ballpark plays by the daily Reckon’s rules 2 and its question mix',()=>{
 const s=fs.readFileSync(path.join(ROOT,'reports/2026-10-15-quiz-ballpark.html'),'utf8');
 assert.match(s,/const BAND=\[1\.2,1\.6,2\.2,3\],/,'zones 20% / 60% / 2.2× / 3×');
 assert.match(s,/PTS=\[100,80,60,40,20\],/,'points 100 / 80 / 60 / 40, and 20 for a miss');
 assert.match(s,/CLEAR=600, S2=700, S3=780,/,'stars at 600 / 700 / 780');
 const a=s.indexOf('const PACKS=['),b=s.indexOf('\n];',a),m0=s.indexOf('/* reckon-mix:start'),m1=s.indexOf('/* reckon-mix:end */');
 assert.ok(a>0&&b>a&&m0>b&&m1>m0,'bank, then the mix block');
 const {PACKS,XQ,EASY,EXCLUDE}=new Function(s.slice(a,b+3)+'\n'+s.slice(m0,m1)+'\nreturn {PACKS,XQ,EASY,EXCLUDE}')();
 const valid=id=>{const [k,i]=id.split(':'),p=PACKS.find(x=>x.k===k);return !!(p&&(i[0]==='r'?(XQ[k]||[])[+i.slice(1)]:p.q[+i]))};
 assert.equal(PACKS.length,12);assert.ok(PACKS.every(p=>p.q.length===100),'the packs themselves stay at 100 (the puzzles repo copy matches byte for byte)');
 assert.ok([...EASY].every(valid)&&[...EXCLUDE].every(valid),'every easy or excluded id is a real fact');
 assert.ok(![...EXCLUDE].some(id=>EASY.has(id)),'no fact is both easy and excluded');
 assert.equal(EXCLUDE.size,54);assert.equal(Object.values(XQ).reduce((n,l)=>n+l.length,0),65);assert.equal(EASY.size,372+65);
 for(const k in XQ)for(const f of XQ[k])assert.ok(f.length===5&&typeof f[0]==='string'&&f[0].endsWith('?')&&typeof f[2]==='number'&&f[2]>0&&typeof f[3]==='string',k+': '+f[0]);
 for(const p of PACKS){const n=[...EASY].filter(id=>id.startsWith(p.k+':')).length;assert.ok(n>=24,p.k+' has '+n+' easy facts')}
 assert.match(s,/save\.r!==2\)\{for\(const k in save\.pk\)/,'stars earned on the old marks are kept');
 assert.match(s,/trkE\.addEventListener\('pointerdown'/,'only the track picks a value');assert.doesNotMatch(s,/slz\.addEventListener\('pointerdown'/);
});
test('BALLPARK-02: GIVEN Ballpark\'s "Today\'s Reckon" card WHEN London\'s date is inside or past the last Reckon batch THEN it links to that day\'s Reckon, and hides only after the batch',()=>{
 const s=fs.readFileSync(path.join(ROOT,'reports/2026-10-15-quiz-ballpark.html'),'utf8');
 const a=s.indexOf("const RECKON_FIRST="),b=s.indexOf('function renderBadges(');assert.ok(a>0&&b>a,'card code found');
 const last=s.slice(a,b).match(/const RECKON_LAST='(\d{4}-\d\d-\d\d)';[^\n]*DP·RECK·(\d{4})/);assert.ok(last,'RECKON_LAST names its batch\'s last Reckon');
 const show=day=>{const el={dailyCard:{hidden:null,href:''},dailyStatus:{textContent:''}};
  vm.runInNewContext(s.slice(a,b)+';londonToday=()=>DAY;renderDaily();',{DAY:day,$:id=>el[id],JSON});return el.dailyCard;};
 const n=day=>String(Math.round((Date.parse(day+'T12:00:00Z')-Date.parse('2026-10-20T12:00:00Z'))/864e5)+1).padStart(4,'0');
 assert.equal(n(last[1]),last[2],'the comment\'s Reckon number is RECKON_LAST\'s');
 assert.ok(last[1]>='2028-08-18','runs at least to Reckon 669 (dailynoodle, 18 Aug 2028)');
 for(const day of ['2026-12-20','2028-01-01',last[1]]){const c=show(day);assert.equal(c.hidden,false,day);assert.equal(c.href,'https://dailynoodle.co.uk/reports/'+day+'-quiz-reckon-'+n(day)+'.html',day);}
 const after=new Date(Date.parse(last[1]+'T12:00:00Z')+864e5).toISOString().slice(0,10);
 assert.equal(show(after).hidden,true,'hidden the day after the batch');assert.equal(show('2026-10-19').hidden,true,'hidden before Reckon began');
});
test('PARTY-01: Ballpark Party is built from its source and asks Ballpark’s own questions with Ballpark’s scoring',()=>{
 const bp=require(path.join(ROOT,'toolchain/ballpark-party/build.js'));
 const out=fs.readFileSync(bp.OUT,'utf8'),solo=fs.readFileSync(path.join(ROOT,'reports/2026-10-15-quiz-ballpark.html'),'utf8');
 assert.equal(bp.strip(out),bp.build(),'run node toolchain/ballpark-party/build.js (after any change to its src.html or to Ballpark’s PACKS)');
 assert.ok(out.includes(bp.packs()),'the fact bank is Ballpark’s, byte for byte');
 assert.ok(out.includes(bp.mix()),'Reckon’s easy list, exclusions and extra facts are Ballpark’s copy, byte for byte');
 assert.ok(out.includes(bp.lands()),'the atlas is Borderline’s, byte for byte');
 const yarn=fs.readFileSync(path.join(ROOT,'reports/2026-10-24-quiz-yarn.html'),'utf8'),yb=bp.yarn();
 assert.ok(out.includes(yb)&&yb.startsWith('const DICT={')&&/\nconst LEVELS=\[/.test(yb)&&yb.trimEnd().endsWith('];'),'the word list and boards are Yarn’s, byte for byte');
 assert.ok(/pts=w=>\(w\.length-2\)\*\(w===star\?2:1\)/.test(yarn)&&/const ypts=\(w,star,xs\)=>\(w\.length-2\)\*\(xs&&xs\.indexOf\(w\)>=0\?YXK:w===star\?2:1\)/.test(out),'same points a word as Yarn (and five times over for a Christmas word in a Christmas game)');
 { // the Christmas words Noodle TV says are hidden in Yarn's boards really are there, and are words Yarn accepts
  const {DICT,LEVELS}=new Function(yb+'\nreturn {DICT,LEVELS}')(),un=x=>{const r=[];let prev='';const re=/(\d)([a-z]*)/g;let m;while((m=re.exec(x))){const w=prev.slice(0,+m[1])+m[2];r.push(w);prev=w}return r};
  const words=new Set(un(DICT.M).concat(un(DICT.B))),NB=[];for(let r=0;r<4;r++)for(let c=0;c<4;c++){const o=[];for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const R=r+dr,C=c+dc;if((dr||dc)&&R>=0&&R<4&&C>=0&&C<4)o.push(R*4+C)}NB.push(o)}
  const can=(tiles,w)=>{const go=(i,pos,used)=>{if(!w.startsWith(tiles[i],pos))return false;const p=pos+tiles[i].length;if(p===w.length)return true;return NB[i].some(j=>!(used>>j&1)&&go(j,p,used|1<<j))};for(let i=0;i<16;i++)if(go(i,0,1<<i))return true;return false};
  const m=out.match(/const YXM=\{\},YXK=5;'([^']+)'\.split/);assert.ok(m,'YXM list');const list=m[1].split(' ').map(x=>x.split(':'));
  assert.ok(list.length>=45,'enough Christmas boards for many games ('+list.length+')');
  for(const [i,ws] of list){const L=LEVELS[+i],xs=ws.split(',');assert.ok(L&&L.t.length===16&&xs.length>=3,'board '+i+' has three or more');
   for(const w of xs)assert.ok(words.has(w)&&w.length>=3&&can(L.t.split('').map(c=>c==='q'?'qu':c),w),'board '+i+' hides '+w)}}
 { // Borderline's Christmas traditions: every country is in Borderline's atlas, none is named in its own clue, and the "never offer" lists are real tradition countries
  const DATA=new Function(bp.lands()+'\nreturn DATA')(),names=new Set(DATA.c.map(c=>c[0]));
  const m=out.match(/\nconst BXM=\[\n([\s\S]+?)\];\n/);assert.ok(m,'BXM list');const BXM=new Function('return ['+m[1]+']')(),own=new Set(BXM.map(b=>b[0]));
  assert.ok(BXM.length>=28&&own.size>=25,'enough traditions for several games ('+BXM.length+' from '+own.size+' countries)');
  for(const b of BXM){assert.ok(names.has(b[0]),b[0]+' is in the atlas');assert.ok(b[1].length>=60&&b[1].length<=160,b[0]+': a length that fits the TV ('+b[1].length+')');
   assert.ok(b[1].toLowerCase().indexOf(b[0].toLowerCase())<0,b[0]+' is not named in its own clue');
   const bad=(b[2]||'').split(',').filter(Boolean);for(const x of bad)assert.ok(own.has(x)&&x!==b[0],b[0]+': '+x+' is a tradition country');
   assert.ok(own.size-1-bad.length>=3,b[0]+' still has three wrong answers to offer')}
  assert.ok(/const BXROUNDS=\[1,3,5,7,9\], BXTIME=22000;/.test(out),'every other round, 22 seconds');}
 { // Ballpark's Christmas pack lives only in Noodle TV: the bank's row shape, no clash with the bank, sensible answers, and easy ones to open with
  const m=out.match(/\nconst XPACK=(\{k:'xmas'[\s\S]+?\]\});\nconst APACKS=PACKS\.concat\(\[XPACK\]\);\n'([\d ]+)'\.split\(' '\)\.forEach\(i=>EASY\.add\('xmas:'\+i\)\)/);assert.ok(m,'XPACK block');
  const XP=new Function('return '+m[1])(),easy=m[2].split(' ').map(Number),PACKS=new Function(bp.packs()+'\nreturn PACKS')();
  assert.ok(!PACKS.some(p=>p.k==='xmas')&&!bp.packs().includes('Advent calendar'),'the Christmas pack is not in Ballpark’s bank, so Reckon and the Ballpark game never see it');
  assert.ok(XP.q.length>=30,'three matches without a repeat ('+XP.q.length+')');
  const longest=Math.max(...PACKS.map(p=>Math.max(...p.q.map(f=>f[0].length))));
  XP.q.forEach((f,i)=>{assert.ok(f.length===5&&typeof f[0]==='string'&&/\?$/.test(f[0])&&f[0].length<=longest,'xmas:'+i+' is a question no longer than the bank’s longest');
   assert.ok(typeof f[2]==='number'&&f[2]>0&&isFinite(f[2]),'xmas:'+i+' has a positive answer');assert.ok(typeof f[3]==='string'&&f[3].length>10&&f[3].length<=130,'xmas:'+i+' has a note');
   if(f[4]&2)assert.ok(Number.isInteger(f[2]),'xmas:'+i+' is flagged a whole number and is one')});
  assert.equal(new Set(XP.q.map(f=>f[0])).size,XP.q.length,'no question twice');
  assert.ok(easy.length>=5&&easy.every(i=>i>=0&&i<XP.q.length),'easy ones to open with');
  const days=[1,2,3,4,5,6,7,8,9,10,11,12],gifts=days.reduce((a,d)=>a+d*(d+1)/2,0);assert.equal(XP.q.find(f=>/gifts/.test(f[0]))[2],gifts,'the Twelve Days add up');
  assert.equal(XP.q.find(f=>/birds/.test(f[0]))[2],12*1+11*2+10*3+9*4+7*6+6*7,'and so do the birds');
  assert.equal(XP.q.find(f=>/Philippines/.test(f[0]))[2],Math.round((Date.UTC(2026,11,25)-Date.UTC(2026,8,1))/864e5),'1 September to Christmas Day');
  assert.ok(Math.abs(XP.q.find(f=>/North Pole/.test(f[0]))[2]-(90-51.507)*Math.PI/180*6371)<15,'London to the Pole along the meridian');}
 { // Astro Drop Versus: the TV's small copies of Astro Drop's objects still match Astro Drop, and Astro Drop's Versus mode stays fenced off from ordinary play
  const astro=fs.readFileSync(path.join(ROOT,'reports/2026-11-04-arcade-astro-drop.html'),'utf8'),track=fs.readFileSync(path.join(ROOT,'dn-track.js'),'utf8');
  const tb=astro.match(/\nconst T=\[\n([\s\S]+?)\n\];/);assert.ok(tb,'Astro Drop object table');const names=[...tb[1].matchAll(/^\{n:'([^']+)'/gm)].map(m=>m[1]);
  const arr=(src,re)=>{const m=src.match(re);assert.ok(m,String(re));return new Function('return '+m[1])()};
  assert.deepEqual(arr(out,/const ADN=(\[[^\]]+\]);/),names,'the same eleven objects, in order');
  assert.deepEqual(arr(out,/const ADC=(\[[^\]]+\]);/),arr(astro,/const TC=(\[[^\]]+\]);/),'the same colours');
  assert.ok(/H_F=1\.42,R0=\.05,GROW=1\.2,/.test(astro)&&/const ADH=1\.42, ADR=i=>\.05\*Math\.pow\(1\.2,i\);/.test(out),'the same field and sizes');
  assert.ok(/const ADROUNDS=3, ADTIME=\(window\.__DGTEST===true&&window\.__DGAT\)\|\|90000, ADLEAD=3500,/.test(out)&&out.includes("ADURL='2026-11-04-arcade-astro-drop.html?versus'"),'three rounds of 90 seconds, framing Astro Drop itself');
  assert.ok(astro.includes("const VS=(()=>{try{return window.parent!==window&&/[?&]versus(&|=|$)/.test(location.search)}catch(e){return false}})();"),'Versus only when framed with ?versus');
  for(const fence of ["function persist(){if(VS)return;","function trk(ev,x){if(VS)return;","function snap(){if(VS||","function finish(force){if(VS||","function got(id){if(headless||VS||","layout();show(VS?'vswait':'home');"])assert.ok(astro.includes(fence),'Astro Drop keeps this fence: '+fence);
  assert.ok(/var FRAMED = [\s\S]{0,160}versus/.test(track)&&track.includes('if (BOT || FRAMED || optedOut()) return;'),'the tracker records nothing from a framed game');}
 { // Crazy Golf: tees and cups sit on the green clear of walls and hazards, fewer putts always score more, and every hole can be played:
   // a bot that tries 140 shots a putt and keeps the one ending nearest the cup holes each hole inside four putts
  const core=out.slice(out.indexOf('/* golf-core:start'),out.indexOf('/* golf-core:end */'));assert.ok(core.length>1500,'golf core block');
  const G=new Function(core+'\nreturn {GW,GH,GR,GCUP,GMAXS,GPTS,GHOLES,GMATCH,gShot,gSegs,gIn}')();
  assert.ok(G.GHOLES.length===12&&G.GMATCH===6&&new Set(G.GHOLES.map(h=>h.n)).size===12&&G.GPTS.length===G.GMAXS&&G.GPTS[0]===100&&G.GPTS.every((v,i)=>i===0||v<G.GPTS[i-1])&&G.GPTS[G.GMAXS-1]>0,'twelve holes, six a match; fewer putts always score more');
  let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  const dseg=(q,x,y)=>{const ex=q[2]-q[0],ey=q[3]-q[1],L=ex*ex+ey*ey,u=L?Math.max(0,Math.min(1,((x-q[0])*ex+(y-q[1])*ey)/L)):0;return Math.hypot(x-q[0]-ex*u,y-q[1]-ey*u)};
  const inside=(o,x,y)=>{let c=false;for(let i=0,j=o.length-1;i<o.length;j=i++){const a=o[i],b=o[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
  G.GHOLES.forEach((h,i)=>{const nm='hole '+(i+1)+' ('+h.n+')';assert.ok(h.par>=2&&h.par<=4,nm+' has a par');
   for(const q of [h.cup,h.tee,[h.tee[0],h.tee[1]-8.5],[h.tee[0],h.tee[1]+8.5]]){
    assert.ok(inside(h.out,q[0],q[1])&&q[0]>0&&q[0]<G.GW&&q[1]>0&&q[1]<G.GH,nm+': tee and cup are on the green');
    assert.ok(!(h.water||[]).concat(h.sand||[]).some(e=>G.gIn(e,q[0],q[1]))&&!(h.bump||[]).some(b=>Math.hypot(q[0]-b[0],q[1]-b[1])<b[2]+G.GR+1),nm+': tee and cup are clear of hazards');
    for(const tt of [0,.8,1.7,2.6])assert.ok(G.gSegs(h,tt).every(sg=>dseg(sg,q[0],q[1])>G.GR+1),nm+': tee and cup are clear of the walls')}
   let x=h.tee[0],y=h.tee[1],t=3,done=0;
   for(let st=1;st<=4&&!done;st++){let best=null;for(let k=0;k<140;k++){const r=G.gShot(h,x,y,rnd()*6.2832,.12+rnd()*.88,t),d=r.in?-1:Math.hypot(r.x-h.cup[0],r.y-h.cup[1])+(r.wet?50:0);if(!best||d<best.d)best={d:d,r:r}}
    if(best.r.in)done=st;else{x=best.r.x;y=best.r.y;t+=best.r.secs+1.5}}
   assert.ok(done>0,nm+' can be holed inside four putts')});
  assert.ok(/const GTIME=\(window\.__DGTEST===true&&window\.__DGGT\)\|\|75000, GLEAD=2500, GSOLO=\[300,400,480\];/.test(out),'75 seconds a hole');}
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
