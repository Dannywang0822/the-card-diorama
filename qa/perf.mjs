// 4x CPU throttle, SwiftShader, 375x667@2x. node qa/perf.mjs [dir] [v1]
import { serve, launch, ROOT } from './lib.mjs';
import { join } from 'node:path';
const dir=process.argv[2]||join(ROOT,'taptap-play'), v1=process.argv[3]==='v1';
const s=await serve(dir), b=await launch(), ctx=await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:2,hasTouch:true,isMobile:true}), p=await ctx.newPage();
const cdp=await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate',{rate:4}); await cdp.send('Network.enable');
if (process.env.TIER) await ctx.addInitScript(t=>{ window.__tier=t; },process.env.TIER);
let bytes=0; const reqs=[]; cdp.on('Network.loadingFinished',e=>bytes+=e.encodedDataLength); p.on('request',r=>reqs.push(r.url().replace(s.url,'')));
const t0=Date.now(); await p.goto(s.url+'?lang=zh'); await p.waitForFunction(()=>window.__u18,null,{timeout:60000}); if (v1) await p.evaluate(()=>window.__u18.ready);
const out={ readyMs:Date.now()-t0 }; await p.waitForTimeout(3000); out.initialBytes=bytes; out.initialRequests=reqs.length;
out.fcpMs=await p.evaluate(()=>Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0));
const rate=async(ms=6000)=>p.evaluate(async ms=>{ const r0=window.__u18.state.rendered; let n=0, on=true; const f=()=>{ n++; if (on) requestAnimationFrame(f); }; requestAnimationFrame(f); const t=performance.now(); await new Promise(r=>setTimeout(r,ms)); on=false; const s=(performance.now()-t)/1000; return { raf:+(n/s).toFixed(1), renders:+((window.__u18.state.rendered-r0)/s).toFixed(1) }; },ms);
const t1=Date.now();
if (v1) await p.evaluate(()=>window.__u18.enter('sawgrass')); else { await p.evaluate(()=>window.__u18.play('tpc-sawgrass',17)); await p.waitForFunction(()=>window.__u18.state.phase==='swing',null,{timeout:90000}); }
await p.waitForTimeout(v1?500:100); out.enterMs=Date.now()-t1; await p.waitForTimeout(7000);
out.holeIdle=await rate();
// continuous motion: flight + camera
await p.evaluate(v1=>{ v1?window.__u18.swing(0.5):window.__u18.stage.strike(0.5); },v1); out.flight=await rate(2500);
await p.waitForTimeout(12000);
if (!v1){ await p.evaluate(()=>window.__u18.debug.toGreen(7)); await p.waitForTimeout(5000); out.puttingIdle=await rate(); const st=await p.evaluate(()=>window.__u18.state); out.pixelRatio=st.pr; }
else out.pixelRatio=await p.evaluate(()=>window.__u18.state.pr);
console.log(JSON.stringify(out)); await b.close(); s.close();
