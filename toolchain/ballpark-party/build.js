#!/usr/bin/env node
'use strict';
// Builds reports/2026-12-08-quiz-ballpark-party.html (Noodle TV) from src.html, Ballpark's fact bank, Borderline's atlas, the QR library,
// the keep-awake clip and the thumbnail. Run it after any change to src.html, to Ballpark's PACKS or to Borderline's DATA line:
//   node toolchain/ballpark-party/build.js          writes the game file
//   node toolchain/ballpark-party/build.js --check  exits 1 if the game file is out of date
const fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'../..'),OUT=path.join(ROOT,'reports/2026-12-08-quiz-ballpark-party.html');
function packs(){const s=fs.readFileSync(path.join(ROOT,'reports/2026-10-15-quiz-ballpark.html'),'utf8');
  const a=s.indexOf('const PACKS=['),b=s.indexOf('\n];',a);if(a<0||b<0)throw Error('Ballpark PACKS block not found');return s.slice(a,b+3)}
function mix(){const s=fs.readFileSync(path.join(ROOT,'reports/2026-10-15-quiz-ballpark.html'),'utf8');
  const a=s.indexOf('/* reckon-mix:start'),e=s.indexOf('/* reckon-mix:end */',a);if(a<0||e<0)throw Error('Ballpark reckon-mix block not found');return s.slice(a,e+20)}
function lands(){const s=fs.readFileSync(path.join(ROOT,'reports/2026-10-05-quiz-borderline.html'),'utf8');
  const a=s.indexOf('\nconst DATA={'),e=s.indexOf('\n',a+1);if(a<0||e<0)throw Error('Borderline DATA line not found');return s.slice(a+1,e)}
function yarn(){const s=fs.readFileSync(path.join(ROOT,'reports/2026-10-24-quiz-yarn.html'),'utf8');
  const a=s.indexOf('\nconst DICT={'),e=s.indexOf('\nconst NOCLOCK=',a);if(a<0||e<0)throw Error('Yarn DICT and LEVELS not found');return s.slice(a+1,e)}
function build(){let s=fs.readFileSync(path.join(__dirname,'src.html'),'utf8');
  const put=(mark,text)=>{if(s.split(mark).length!==2)throw Error('marker '+mark+' must appear once');s=s.replace(mark,()=>text)};
  put('@@THUMB@@',Buffer.from(fs.readFileSync(path.join(__dirname,'thumb.svg'),'utf8').trim()).toString('base64'));
  put('@@AWAKE@@',fs.readFileSync(path.join(__dirname,'awake.mp4.b64'),'utf8').trim());
  put('/*@@QR@@*/',fs.readFileSync(path.join(__dirname,'qr.min.js'),'utf8').trim());
  put('/*@@PACKS@@*/',packs()+'\n'+mix());
  put('/*@@BLDATA@@*/',lands());
  put('/*@@YARN@@*/',yarn());
  put('@@BUILD@@',require('node:crypto').createHash('sha1').update(s).digest('hex').slice(0,5));     // a short stamp of this exact build
  return s}
// The published file also carries lines the site build adds (the tracker tag and the link-preview block): ignore those when comparing.
const strip=s=>s.replace(/<script src="\.\.\/dn-track\.js" defer><\/script>\n?/,'').replace(/<!-- og:start[\s\S]*?<!-- og:end -->\n?/,'');
module.exports={build,packs,mix,lands,yarn,strip,OUT};
if(require.main===module){const s=build();
  if(process.argv.includes('--check')){const cur=fs.existsSync(OUT)?strip(fs.readFileSync(OUT,'utf8')):'';
    if(cur!==s){console.error('ballpark-party is out of date: run node toolchain/ballpark-party/build.js');process.exit(1)}console.log('ballpark-party: up to date')}
  else{fs.writeFileSync(OUT,s);console.log('wrote '+path.relative(ROOT,OUT)+' ('+s.length+' bytes)')}}
