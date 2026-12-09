// Local stand-in for Supabase Realtime (broadcast only) plus a static file server, for browser-test.js.
// Minimal stand-in for Supabase Realtime (Phoenix protocol v1, broadcast only) + static file server for the repo.
const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const ROOT=process.argv[2],PORT=+process.argv[3]||8123;
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
let stats={};      // per topic: messages sent to it and deliveries made from it (what Supabase counts), for browser-test-lines.js
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/__stats'){r.writeHead(200,{'content-type':'application/json'});r.end(JSON.stringify(stats));return}if(p==='/__reset'){stats={};r.writeHead(200);r.end('ok');return}if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);r.end('no');return}r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(fs.readFileSync(f))});
const wss=new WebSocketServer({server:srv,path:'/realtime/v1/websocket'});
let down=false,count=0;
wss.on('connection',ws=>{ws.topics=new Set();
  ws.on('message',d=>{if(down)return;let m;try{m=JSON.parse(d)}catch(e){return}count++;
    if(m.event==='phx_join'){if(!m.payload||!m.payload.config||m.join_ref==null){ws.send(JSON.stringify({topic:m.topic,event:'phx_reply',ref:m.ref,payload:{status:'error',response:{}}}));return}
      ws.topics.add(m.topic);ws.send(JSON.stringify({topic:m.topic,event:'phx_reply',ref:m.ref,join_ref:m.join_ref,payload:{status:'ok',response:{postgres_changes:[]}}}))}
    else if(m.event==='heartbeat')ws.send(JSON.stringify({topic:'phoenix',event:'phx_reply',ref:m.ref,payload:{status:'ok',response:{}}}));
    else if(m.event==='broadcast'&&ws.topics.has(m.topic)&&m.payload&&m.payload.type==='broadcast'){
      const st=stats[m.topic]||(stats[m.topic]={sent:0,delivered:0,kinds:{}});st.sent++;const k=m.payload.payload&&m.payload.payload.t;st.kinds[k]=(st.kinds[k]||0)+1;
      for(const c of wss.clients)if(c!==ws&&c.readyState===1&&c.topics.has(m.topic)){st.delivered++;c.send(JSON.stringify({topic:m.topic,event:'broadcast',ref:null,payload:{type:'broadcast',event:m.payload.event,payload:m.payload.payload,meta:{id:'x'}}}))}}
    else if(m.event==='phx_leave'){ws.topics.delete(m.topic);ws.send(JSON.stringify({topic:m.topic,event:'phx_reply',ref:m.ref,payload:{status:'ok',response:{}}}))}})});
srv.listen(PORT,()=>console.log('up '+PORT));
process.on('message',m=>{if(m==='drop'){for(const c of wss.clients)c.terminate()}});
