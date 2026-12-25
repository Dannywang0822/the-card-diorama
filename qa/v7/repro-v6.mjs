// reproduce on the live v6 bundle: real tee shots -> putting distance; console/page errors; WebView without DecompressionStream
import { serve, launch, ROOT } from '../lib.mjs';
import { join } from 'node:path';
const s=await serve(join(ROOT,'versions/v6-20261225-0507/taptap-play')), b=await launch();
for (const nods of [false]){
  const ctx=await b.newContext({viewport:{width:390,height:844}}); if (nods) await ctx.addInitScript(()=>{ delete window.DecompressionStream; });
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push('pageerror '+e.message)); p.on('console',m=>{ if (m.type()==='error'||m.type()==='warning') errs.push(m.type()+' '+m.text().slice(0,160)); }); p.on('requestfailed',r=>errs.push('reqfail '+r.url()));
  await p.goto(s.url+'?lang=zh&fast=1'); await p.waitForFunction(()=>window.__u18);
  if (nods){ await p.evaluate(()=>{ window.__u18.play('tpc-sawgrass',17); }); await p.waitForTimeout(5000); const r=await p.evaluate(()=>({view:window.__u18.view,state:window.__u18.state?.key||null,text:document.body.innerText.slice(0,200)})); console.log('NO DecompressionStream:',JSON.stringify(r)); }
  else {
    let n=0; const found=[];
    for (const [slug,h] of [['tpc-sawgrass',1],['tpc-sawgrass',9],['pebble-beach',1],['st-andrews-old-course',2],['hirono-golf-club',1]]){
      await p.evaluate(([a,c])=>window.__u18.play(a,c),[slug,h]); await p.waitForFunction(k=>window.__u18.state?.key===k&&window.__u18.state.phase==='swing'&&window.__u18.state.aim!==undefined,slug+':'+h,{timeout:60000});
      // find a spot on a neighbouring green, then hit a soft wedge from it
      const spot=await p.evaluate(()=>{ const st=window.__u18.stage.debug, pin=st.pin(); for (let x=-120;x<=120;x+=3) for (let z=-300;z<=300;z+=3){ const d=Math.hypot(x-pin[0],z-pin[1]); if (d<150) continue; st.place(x,z); if (window.__u18.state.lie==='green') return {x,z,yd:Math.round(d*1.0936)}; } return null; });
      if (!spot) continue;
      // real shot onto that neighbouring green: start beside it
      await p.evaluate(sp=>{ const st=window.__u18.stage; st.debug.place(sp.x,sp.z); },spot);
      await p.evaluate(()=>window.__u18.stage.strike(0.5)); await p.waitForFunction(()=>['putt','swing','done'].includes(window.__u18.state.phase)&&!window.__u18.state.busy,null,{timeout:60000});
      const st=await p.evaluate(()=>{ const s=window.__u18.state; return {phase:s.phase,lie:s.lie,putt:s.putt&&Math.round(s.putt.d*1.0936),status:document.querySelector('#status').textContent}; });
      found.push({slug,h,from:spot.yd,...st});
      if (st.putt>150) { await p.screenshot({path:join(ROOT,'qa/v7/repro-v6-putt-'+slug+'-'+h+'.png')}); }
    }
    console.log(JSON.stringify(found,null,0).replace(/},/g,'},\n'));
  }
  console.log('errors',nods,[...new Set(errs)].slice(0,12)); await ctx.close();
}
await b.close(); s.close();
