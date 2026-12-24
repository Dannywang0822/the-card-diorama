import { open } from './feed.mjs';
const g=await open({throttle:0});
const nap=ms=>new Promise(r=>setTimeout(r,ms));
console.log('ready at', await g.page.evaluate(()=>log.find(m=>m.type==='ready').at));
let last='';
for (let i=0;i<60;i++){ const st=await g.ev(()=>({d:__u18.demo, ...(__u18.state||{})})); const k=st.key+' '+st.phase+' u='+st.unveiled+' s='+st.strokes;
  if (k!==last){ console.log(i*0.7,k,st.lie,'pr',st.pr); last=k; }
  if ([1,2].includes(i)) await g.shot('demo-blind-'+i);
  if (st.phase==='flight'&&!g.f){ g.f=1; await nap(900); await g.shot('412-zh-demo-midflight'); }
  if (st.phase==='putt'&&!g.p){ g.p=1; await nap(800); await g.shot('412-zh-demo-putt'); }
  if (st.phase==='done'&&!g.s){ g.s=1; await nap(1000); await g.shot('412-zh-demo-seal'); }
  await nap(700); }
await g.send({type:'mode',mode:'human'}); const t=Date.now(); await nap(100); console.log('after takeover', await g.ev(()=>({d:__u18.demo, ...__u18.state})), Date.now()-t);
await nap(900); await g.shot('412-zh-blind-feed-overlay');
console.log(g.errors.slice(0,5), g.external.slice(0,3), await g.page.evaluate(()=>({n:log.length,types:[...new Set(log.map(m=>m.type))],stored:!!window.stored})));
await g.b.close();
