import { serve, launch, ROOT } from '../lib.mjs';
import { join } from 'node:path';
const s=await serve(join(ROOT,'versions/v6-20261225-0507/taptap-play')), b=await launch();
const p=await b.newPage({viewport:{width:390,height:844}}); p.on('pageerror',e=>console.log('pageerror',e.message));
await p.goto(s.url+'?lang=zh'); await p.waitForFunction(()=>window.__u18);
// organic: real tee shots from the tee, aimed at spots where the v6 lie map says "green" far from the pin
let found=null;
const holes=[]; for (const c of ['st-andrews-old-course','tpc-sawgrass','pebble-beach','hirono-golf-club','augusta-national-gc']) for (let n=1;n<=18;n++) holes.push([c,n]);
for (const [c,n] of holes){
  await p.evaluate(([c,n])=>window.__u18.play(c,n),[c,n]); await p.waitForFunction(k=>window.__u18.state?.key===k,c+':'+n); await p.waitForTimeout(2500);
  const plan=await p.evaluate(()=>{ const st=window.__u18.stage.debug, pin=st.pin(), s=window.__u18.state, t=s.ball.slice(); if (s.club!=='1W') return null;
    let best=null; for (let yd=205;yd<=265&&!best;yd+=6) for (let deg=-25;deg<=25;deg+=2){ const a=s.aim+deg*Math.PI/180, m=yd/1.0936, x=t[0]+Math.sin(a)*m, z=t[1]-Math.cos(a)*m; if (Math.hypot(x-pin[0],z-pin[1])<180) continue;
      let ok=true; for (const [dx,dz] of [[0,0],[5,0],[-5,0],[0,5],[0,-5]]){ st.place(x+dx,z+dz); if (window.__u18.state.lie!=='green'){ ok=false; break; } } if (ok){ best={n:Math.round(deg/2)}; break; } }
    st.place(t[0],t[1]); return best; });
  if (!plan) continue;
  for (let tries=0;tries<4&&!found;tries++){
    if (tries){ await p.evaluate(([c,n])=>window.__u18.play(c,n),[c,n]); await p.waitForTimeout(3000); }
    await p.evaluate(k=>{ for (let i=0;i<Math.abs(k);i++) window.__u18.stage.nudge(Math.sign(k)); window.__u18.stage.strike(0.5); },plan.n);
    await p.waitForFunction(()=>['putt','swing','done'].includes(window.__u18.state.phase)&&!window.__u18.state.busy,null,{timeout:60000});
    const r=await p.evaluate(()=>({phase:window.__u18.state.phase,yd:window.__u18.state.putt&&Math.round(window.__u18.state.putt.d*1.0936),status:document.querySelector('#status').textContent,slope:document.querySelector('#slope').textContent}));
    console.log(c,n,JSON.stringify(r)); if (r.phase==='putt'&&r.yd>100) found=r;
  }
  if (found){ await p.waitForTimeout(2000); await p.screenshot({path:join(ROOT,'qa/v7/repro-v6-200yd-putt.png')}); break; }
}
console.log('FOUND',JSON.stringify(found));
await b.close(); s.close();
