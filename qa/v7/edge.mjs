// v7 edge paths in the real bundle: old WebView, rolled-off putt -> chip, 200 yd short, hole-switch GPU memory, context loss, demo takeover
import { serve, launch, ROOT } from '../lib.mjs';
import { join } from 'node:path';
const s=await serve(join(ROOT,'taptap-play')), b=await launch(), ctx=await b.newContext({viewport:{width:390,height:844}});
await ctx.addInitScript(()=>{ delete window.DecompressionStream; });
const p=await ctx.newPage(), errs=[]; p.on('pageerror',e=>errs.push('pageerror '+e.message)); p.on('console',m=>{ if (['error','warning'].includes(m.type())) errs.push(m.type()+' '+m.text().slice(0,150)); }); p.on('requestfailed',r=>errs.push('reqfail '+r.url())); p.on('response',r=>{ if (r.status()>=400) errs.push('http '+r.status()+' '+r.url()); });
await p.goto(s.url+'?lang=zh&fast=1'); await p.waitForFunction(()=>window.__u18);
const st=()=>p.evaluate(()=>window.__u18.state);
const idle=()=>p.waitForFunction(()=>{ const s=window.__u18.state; return s.phase==='done'||(['swing','putt'].includes(s.phase)&&!s.busy&&!s.opening); },null,{timeout:90000,polling:100});
const open=async(c,n)=>{ await p.evaluate(([c,n])=>window.__u18.play(c,n),[c,n]); await p.waitForFunction(k=>window.__u18.state?.key===k&&window.__u18.state.opening===false,c+':'+n,{timeout:90000}); await idle(); };
const out={};
// 200 yd short on a par 5: must stay a full shot, never a putt
await open('augusta-national-gc',15); await p.evaluate(()=>window.__u18.stage.strike(0.5)); await idle(); { const s2=await st(); out.afterTee={phase:s2.phase,club:s2.club,status:await p.textContent('#status')}; }
// long putt struck far too hard runs off the green -> back to a chip from where it stopped
out.rolledOff=null;
for (const [c,n] of [['pebble-beach',7],['royal-melbourne-golf-club',2],['st-andrews-old-course',9],['the-clearwater-bay-golf-country-club',5],['cape-kidnappers-golf-course',3],['royal-county-down-golf-course',4],['augusta-national-gc',12],['cypress-point',16],['hirono-golf-club',4],['pebble-beach',8]]){
  await open(c,n); await p.evaluate(()=>window.__u18.debug.toGreen(34)); await idle(); if ((await st()).phase!=='putt') continue;
  for (let k=0;k<3;k++){ await p.evaluate(()=>window.__u18.stage.strike(1)); await idle(); const s2=await st(); if (s2.phase!=='putt') break; }
  const s3=await st(); if (s3.phase==='swing'&&s3.lie!=='water'){ out.rolledOff={hole:c+':'+n,strokes:s3.strokes,status:await p.textContent('#status'),puttui:await p.isHidden('#puttui')}; await p.waitForTimeout(1500); await p.screenshot({path:join(ROOT,'qa/v7/rolled-off.png')});
    for (let k=0;k<8;k++){ const s4=await st(); if (s4.phase==='done') break; await p.evaluate(()=>window.__u18.stage.strike(window.__u18.state.phase==='putt'?window.__u18.debug.solvePutt():0.5)); await idle(); } out.rolledOff.end=(await st()).phase; break; } }
// GPU memory across hole switches
const mem=[]; for (let i=0;i<14;i++){ await open(i%2?'royal-melbourne-golf-club':'st-andrews-old-course',1+i); await p.waitForTimeout(1200); const s2=await st(); mem.push([s2.geometries,s2.textures,s2.programs]); } out.memory=mem;
// lost GPU context comes back and keeps playing
await p.evaluate(async()=>{ const g=document.querySelector('#gl').getContext('webgl2'), x=g.getExtension('WEBGL_lose_context'); x.loseContext(); await new Promise(r=>setTimeout(r,700)); x.restoreContext(); });
await p.waitForTimeout(1500); await p.evaluate(()=>window.__u18.stage.strike(0.5)); await idle(); out.afterContextLoss=(await st()).phase; await p.screenshot({path:join(ROOT,'qa/v7/context-restored.png')});
await p.evaluate(()=>window.__u18.home()); await p.waitForTimeout(1500); out.tabs=await p.locator('#tabs button').allTextContents(); out.cards=await p.locator('#grid button').count();
// demo then takeover
await p.goto(s.url+'?lang=zh&mode=ai'); await p.waitForFunction(()=>window.__u18?.demo); const seen=new Set(); for (let i=0;i<50;i++){ await p.waitForTimeout(1000); const s2=await st(); if (s2) seen.add(s2.key+' '+s2.phase+(s2.putt?' '+(s2.putt.d*1.0936).toFixed(1)+'yd':'')); }
out.demo=[...seen]; await p.mouse.click(200,400); await p.waitForTimeout(6000); { const s2=await st(); out.takeover={demo:await p.evaluate(()=>window.__u18.demo),phase:s2.phase,key:s2.key}; }
out.errors=[...new Set(errs)]; console.log(JSON.stringify(out,null,1)); await b.close(); s.close();
