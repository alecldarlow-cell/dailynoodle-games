// A player who trains once then competes once, each cycle. 48 bot creatures x 40 runs. Chances from the bot table (stages 1,2,3,5,8 trainings).
const ch=require('./chosen4.json');const ST=[1,2,3,5,8];
const chance=(r,ref,t)=>{let k=0;while(k<4&&ST[k+1]<=t)k++;return ch[r].st[k][ref]/100;};
let seed=1;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const PAY={loss:5,win:20,first:40,belt:30,cup:[150,300,600]},BRAIN=[60,80,100,130,160,200,250,300];
const res={r4:[],r8:[],r12:[],c20:[],c40:[],brainFull:[],egg1:[]};
for(let ref=0;ref<48;ref++)for(let run=0;run<40;run++){let coins=0,earned=0,rung=0,t=0,belts=0,cups=[0,0,0],hit={},bu=0;
  for(let cyc=1;cyc<=150;cyc++){t++;if(belts<5&&rnd()<0.6){belts++;coins+=30;earned+=30;}
    const top=rung>=12,r=Math.min(11,rung),p=chance(r,ref,Math.min(8,t));
    if(rnd()<p){const g=PAY.win+(top?0:PAY.first);coins+=g;earned+=g;if(!top)rung++;}else{coins+=5;earned+=5;}
    for(let k=0;k<3;k++)if(!cups[k]&&rung>=4*(k+1)){let q=1;for(let j=0;j<4;j++)q*=chance(k*4+j,ref,Math.min(8,t));if(rnd()<1-Math.pow(1-q,3)){cups[k]=1;coins+=PAY.cup[k];earned+=PAY.cup[k];}}
    if(rung>=4&&!hit.r4)hit.r4=cyc;if(rung>=8&&!hit.r8)hit.r8=cyc;if(rung>=12&&!hit.r12)hit.r12=cyc;
    if(earned>=300&&!hit.egg1)hit.egg1=cyc;if(earned>=1280&&!hit.bf)hit.bf=cyc;
    if(cyc===20)res.c20.push(earned);if(cyc===40)res.c40.push(earned);}
  res.r4.push(hit.r4||999);res.r8.push(hit.r8||999);res.r12.push(hit.r12||999);res.egg1.push(hit.egg1||999);res.brainFull.push(hit.bf||999);}
const q=(a,p)=>{a=[...a].sort((x,y)=>x-y);const v=a[Math.floor(p*(a.length-1))];return v===999?'150+':v;};
for(const k in res)console.log(k.padEnd(10),'quarter',q(res[k],.25),'median',q(res[k],.5),'three-quarters',q(res[k],.75));
