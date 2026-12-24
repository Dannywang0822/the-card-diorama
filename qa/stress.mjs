// Gameplay robustness, EN canvas text, persistence and FPS under 4x CPU throttle (SwiftShader).
import { chromium } from 'playwright-core';
import path from 'node:path'; import fs from 'node:fs';
const root=path.resolve(import.meta.dirname,'..'), url='file://'+root+'/index.html', out={errors:[]};
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
async function page(q,init){ const c=await b.newContext({viewport:{width:375,height:667},deviceScaleFactor:2,isMobile:true,hasTouch:true}); const p=await c.newPage(); p.on('pageerror',e=>out.errors.push(e.message)); p.on('console',m=>{ if (m.type()==='error') out.errors.push(m.text()); }); if (init) await p.addInitScript(init); await p.goto(url+q); return p; }
const ready=p=>p.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:90000});
const idle=p=>p.waitForFunction(()=>!window.__u18.state.busy,null,{timeout:120000});
// 1) bad swings on every hole, English, collect any CJK painted to a canvas
let p=await page('?lang=en&fast=1',()=>{ window.__cjk=[]; const f=CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText=function(s,...a){ if (/[　-鿿＀-￯]/.test(s)) window.__cjk.push(s); return f.call(this,s,...a); }; });
await ready(p); out.play=[];
for (const [key,us] of [['sawgrass',[0,1,0.5]],['pebble',[1,0,0.5]],['hirono',[0.15,0.9,0.5]],['standrews',[0,0.3,1]]]){
  await p.evaluate(k=>window.__u18.enter(k),key); await idle(p); const log=[];
  for (let i=0;i<16;i++){ const s=await p.evaluate(()=>window.__u18.state); if (s.phase==='done') break; const u=us[Math.min(i,us.length-1)];
    await p.evaluate(([ph,u])=>ph==='putt'?window.__u18.putt(u):window.__u18.swing(u),[s.phase,u]); await idle(p); const n=await p.evaluate(()=>({s:window.__u18.state,m:document.querySelector('#status').textContent})); log.push(n.s.strokes+':'+n.s.lie+':'+n.m); }
  await p.locator('#seal').waitFor({state:'visible',timeout:60000}); out.play.push({key,log});
  await p.locator('#returnb').click(); await idle(p); await p.waitForTimeout(800); }
await p.evaluate(()=>window.__u18.openExport()); const src=await p.locator('#png-img').getAttribute('src'); fs.writeFileSync('/tmp/unveil_en_card.png',Buffer.from(src.split(',')[1],'base64'));
out.enCanvasCJK=await p.evaluate(()=>window.__cjk);
await p.reload(); await ready(p); out.persisted=Object.keys(await p.evaluate(()=>window.__u18.state.results)); await p.context().close();
// 2) performance, 4x CPU throttle
p=await page(''); const cdp=await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
let t0=Date.now(); await p.reload(); await p.waitForFunction(()=>window.__u18?.state.frames>=1,null,{timeout:120000}); out.firstFrameMs=Date.now()-t0; await ready(p); out.allTerrainMs=Date.now()-t0; await p.waitForTimeout(3000);
// interaction fps = rAF loop (needle/tap timing); render fps = 3D redraws while the camera is being orbited
const fps=(orbit)=>p.evaluate(async orbit=>{ const s0=window.__u18.state, t=performance.now(); const c=document.querySelector('#gl'); c.setPointerCapture=()=>{};
  const ev=(type,x)=>c.dispatchEvent(new PointerEvent(type,{pointerId:7,clientX:x,clientY:300,bubbles:true}));
  if (orbit) ev('pointerdown',180); let i=0, id=orbit&&setInterval(()=>ev('pointermove',180+Math.sin(++i/4)*60),50);
  await new Promise(r=>setTimeout(r,6000)); if (orbit){ clearInterval(id); ev('pointercancel',180); }
  const s1=window.__u18.state, dt=(performance.now()-t)/1000; return { raf:+((s1.frames-s0.frames)/dt).toFixed(1), render:+((s1.rendered-s0.rendered)/dt).toFixed(1), pr:s1.pr, lowQ:s1.lowQ }; },orbit);
out.fpsDrawerIdle=await fps(false); t0=Date.now(); await p.evaluate(()=>window.__u18.enter('hirono')); await idle(p); out.pullOutMs=Date.now()-t0; await p.waitForTimeout(2000);
out.fpsStageIdle=await fps(false); out.fpsStageOrbit=await fps(true); out.tris=await p.evaluate(()=>window.__u18.tris());
out.fcpMs=await p.evaluate(()=>Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime));
// 3) real-local-time lighting
await cdp.send('Emulation.setCPUThrottlingRate',{rate:1}); await p.evaluate(()=>window.__u18.leave(false)); await idle(p); await p.locator('#lightb').click(); await p.evaluate(()=>window.__u18.enter('hirono')); await idle(p); await p.waitForTimeout(2500); await p.screenshot({path:root+'/screenshots/v1/qa-realtime-light-hirono.png'});
console.log(JSON.stringify(out)); fs.writeFileSync(root+'/qa/stress.json',JSON.stringify(out,null,1)); await b.close();
