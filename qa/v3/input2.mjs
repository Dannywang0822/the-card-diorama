import { open } from './feed.mjs';
const g=await open({w:390,h:844,dpr:3,tier:null,chrome:false});
const nap=ms=>new Promise(r=>setTimeout(r,ms));
await nap(4000); await g.send({type:'run',on:false}); await nap(300); await g.send({type:'run',on:true}); await nap(100); await g.send({type:'mode',mode:'human'}); await nap(Number(process.env.GAP||120));
for (let i=0;i<3;i++){ const r=await g.ev(async i=>{ const gl=document.querySelector('#gl'); const t0=performance.now(); const long=[];
 gl.dispatchEvent(new PointerEvent('pointerdown',{clientX:150+i*30,clientY:380,pointerId:1,bubbles:true})); const h=performance.now()-t0; const r0=__u18.state.rendered;
 await new Promise(res=>{ const f=()=>__u18.state.rendered>r0?requestAnimationFrame(res):requestAnimationFrame(f); requestAnimationFrame(f); }); gl.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1})); return {handler:Math.round(h), frame:Math.round(performance.now()-t0)}; },i); console.log(r); await nap(800); }
const fps=await g.ev(async()=>{ const a=performance.now(); let n=0; while (performance.now()-a<2000){ await new Promise(r=>requestAnimationFrame(r)); n++; } return n/2; }); console.log('raf',fps);
await g.b.close(); process.exit(0);
