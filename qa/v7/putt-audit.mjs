// v7 putting audit over ALL 180 holes. Part 1: exhaustive rules on a 1.5 m grid of every model (pure game code).
// Part 2 (--play): the real game in Chrome plays every hole, good and bad swings, and records every putt it offers.
// node qa/v7/putt-audit.mjs  ->  qa/v7/putt-audit.json
import { build } from 'esbuild';
import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, ROOT } from '../lib.mjs';
import { chromium } from 'playwright-core';
// software GL with a CPU 2D canvas: this audit checks rules, not pixels
const launch=()=>chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-accelerated-2d-canvas']});
const YD=1.0936, mod=join(ROOT,'qa/v7/.rules.mjs');
await build({ stdin:{ contents:"export * from './src/data.js'; export { makeLie } from './src/terrain.js'; export * from './src/rules.js';", resolveDir:ROOT }, bundle:true, format:'esm', platform:'node', alias:{'@courses':join(ROOT,'data/src')}, loader:{'.json':'json'}, outfile:mod, logLevel:'warning' });
const G=await import(mod);
const grid={ holes:0, maxPuttYd:0, maxPuttAt:'', nan:0, holesWhereV6AllowedPuttsOver55yd:0, v6MaxPuttYd:0, pinNotGreen:0, short200Putts:0, bunkerWaterPutts:0, foreignGreenCells:0, par:{3:0,4:0,5:0} };
for (const c of G.COURSES){ const data=JSON.parse(readFileSync(join(ROOT,'data/src/courses',c.slug+'.json')));
  for (let n=1;n<=18;n++){ const h=G.makeHole(c.slug,data,n), pin=h.line.at(-1), lie=G.makeLie(h), at=p=>Math.abs(p[0])>h.halfW-1||Math.abs(p[1])>h.halfL-1?'ob':lie(...p);
    grid.holes++; grid.par[h.par]++; if (lie(...pin)!=='green') grid.pinNotGreen++; let foreignFar=false;
    for (let x=-h.halfW;x<=h.halfW;x+=1.5) for (let z=-h.halfL;z<=h.halfL;z+=1.5){ const p=[x,z], l=at(p), d=Math.hypot(x-pin[0],z-pin[1]);
      if (!Number.isFinite(d)) grid.nan++;
      if (h.features.some(f=>f.k==='green'&&!f.main) && l==='fairway' && d*YD>55 && !foreignFar) { const g=h.features.filter(f=>f.k==='green'&&!f.main); if (g.some(f=>G.greenGap([{...f,main:1}],p)<2)){ foreignFar=true; grid.foreignGreenCells++; } }
      if (!G.puttable(h.features,pin,p,l)) continue;
      if (d*YD>grid.maxPuttYd){ grid.maxPuttYd=+(d*YD).toFixed(1); grid.maxPuttAt=h.key; }
      if (l==='bunker'||l==='water') grid.bunkerWaterPutts++;
      }
    // the v6 rule: any green polygon in the model (also the neighbours') started a putt
    let v6=0; for (const f of h.features) if (f.k==='green'&&!f.open) for (const r of f.r) for (const p of r) if (Math.abs(p[0])<h.halfW-1&&Math.abs(p[1])<h.halfL-1) v6=Math.max(v6,Math.hypot(p[0]-pin[0],p[1]-pin[1])*YD);
    if (v6>55) grid.holesWhereV6AllowedPuttsOver55yd++; grid.v6MaxPuttYd=Math.max(grid.v6MaxPuttYd,Math.round(v6));
    // 200 yd short of the pin, along the routing: never a putt
    const q=[pin[0],pin[1]+200/YD]; if (G.puttable(h.features,pin,q,at(q))) grid.short200Putts++;
  } }
const out={ grid };
if (!process.argv.includes('--grid')){
  const s=await serve(join(ROOT,'taptap-play')), b=await launch();
  const play={ holes:0, shots:0, approaches:0, shortGameAfter200:0, puttsOffered:0, maxPuttYd:0, maxPuttAt:'', over55:0, nan:0, offGreenPutt:0, puttNotAtBall:0, returnedToChip:0, multiShotPar45:0, finished:0, pickups:0, stuck:[], errors:[], byPar:{} };
  const only=process.env.ONLY?.split(',');
  const worker=async list=>{ const p=await b.newPage({viewport:{width:320,height:480}});
    await p.addInitScript(()=>{ for (const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) WebGL2RenderingContext.prototype[k]=()=>{}; });   // rules only, no pixels
    p.on('pageerror',e=>play.errors.push(e.message)); p.on('console',m=>{ if (m.type()==='error') play.errors.push(m.text()); });
    await p.goto(s.url+'?lang=zh&fast=1'); await p.waitForFunction(()=>window.__u18);
    const idle=()=>p.waitForFunction(()=>{ const s=window.__u18.state; return s.phase==='done'||(['swing','putt'].includes(s.phase)&&!s.busy&&!s.opening); },null,{timeout:90000,polling:50});
    for (const [slug,n,i] of list){ const key=slug+':'+n;
      try{
        await p.evaluate(([a,c])=>window.__u18.play(a,c),[slug,n]); await p.waitForFunction(k=>window.__u18.state?.key===k&&window.__u18.state.opening===false&&window.__u18.state.phase==='swing',key,{timeout:90000,polling:50});
        const par=await p.evaluate(()=>window.__u18.debug.hole().par); let fullShots=0, putted=false;
        // every third hole starts with badly mistimed swings so short, bunker, water and OB lies are exercised
        for (let k=0;k<16;k++){ await idle(); const st=await p.evaluate(()=>{ const s=window.__u18.state, d=window.__u18.debug, pin=d.pin(); return { phase:s.phase, lie:s.lie, ydPin:Math.hypot(s.ball[0]-pin[0],s.ball[1]-pin[1])*1.0936, putt:s.putt&&s.putt.d*1.0936, ok:d.puttable(s.ball[0],s.ball[1]), slope:document.querySelector('#slope').textContent, strokes:s.strokes, pickup:s.result&&s.result.strokes>=d.hole().par+5 }; });
          if (st.phase==='done'){ play.finished++; if (st.pickup) play.pickups++; break; }
          if (st.phase==='putt'){ putted=true; play.puttsOffered++; const y=st.putt; if (!Number.isFinite(y)) play.nan++; else if (y>play.maxPuttYd){ play.maxPuttYd=+y.toFixed(1); play.maxPuttAt=key; }
            if (y>55) play.over55++; if (!st.ok) play.offGreenPutt++; if (Math.abs(y-st.ydPin)>0.5) play.puttNotAtBall++; if (/NaN|undefined/.test(st.slope)) play.nan++;
            const bad=(i+k)%4===0; await p.evaluate(bad=>window.__u18.stage.strike(bad?0.98:window.__u18.debug.solvePutt()),bad); }
          else { fullShots++; play.shots++; if (st.strokes>0){ play.approaches++; if (putted) play.returnedToChip++; if (st.ydPin>150) play.shortGameAfter200++; }
            const u=i%3===0&&k<2?[0.12,0.9][k]:0.5; await p.evaluate(u=>window.__u18.stage.strike(u),u); }
          if (k===15) play.stuck.push(key);
        }
        play.holes++; if (par>3&&fullShots>1) play.multiShotPar45++; play.byPar[par]=(play.byPar[par]||0)+1;
      }catch(e){ play.stuck.push(key+' '+e.message.slice(0,90)); }
    }
    await p.close(); };
  const all=[]; let i=0; for (const c of G.COURSES) for (let n=1;n<=18;n++){ if (!only||only.includes(c.slug+':'+n)) all.push([c.slug,n,i]); i++; }
  const W=+process.env.WORKERS||3; await Promise.all([...Array(W)].map((_,w)=>worker(all.filter((_,j)=>j%W===w))));
  play.errors=[...new Set(play.errors)].slice(0,10); out.play=play; await b.close(); s.close();
}
writeFileSync(join(ROOT,'qa/v7/putt-audit.json'),JSON.stringify(out,null,1)); console.log(JSON.stringify(out));
