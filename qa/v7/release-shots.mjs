// v7 release shots: home zh/en, blind tee shot, approach after a real tee shot, real putting distance, demo mid-flight, achievements.
import { serve, launch, ROOT } from '../lib.mjs';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { open } from '../v3/feed.mjs';
const out=join(ROOT,'screenshots/v7-release'); mkdirSync(out,{recursive:true});
const s=await serve(join(ROOT,'taptap-play')), b=await launch(), errs=[];
async function page(lang){ const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}); await ctx.addInitScript(()=>{ window.__tier='hi'; });
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message)); await p.goto(s.url+'?lang='+lang); await p.waitForFunction(()=>window.__u18,null,{timeout:60000}); await p.waitForTimeout(1500); return p; }
const nap=(p,ms)=>p.waitForTimeout(ms), shot=(p,n)=>p.screenshot({path:join(out,n+'.png')});
const wait=(p,ph)=>p.waitForFunction(ph=>{ const s=window.__u18.state; return ph.includes(s.phase)&&!s.busy; },ph,{timeout:120000,polling:200});
for (const lang of ['zh','en']){ const p=await page(lang); await shot(p,'390-'+lang+'-home'); await p.context().close(); }
const p=await page('zh');
await p.evaluate(()=>window.__u18.play('pebble-beach',6)); await wait(p,['swing']); await nap(p,2500); await shot(p,'390-zh-blind-par5');
await p.evaluate(()=>window.__u18.stage.strike(0.5)); await nap(p,1500); await wait(p,['swing','putt','done']); await nap(p,2500);
console.log('after tee', JSON.stringify(await p.evaluate(()=>({ph:window.__u18.state.phase,strokes:window.__u18.state.strokes,head:document.body.innerText.slice(0,300)}))));
await shot(p,'390-zh-approach-after-tee');
for (let i=0;i<4;i++){ const ph=await p.evaluate(()=>window.__u18.state.phase); if (ph!=='swing') break; await p.evaluate(()=>window.__u18.stage.strike(0.5)); await nap(p,1500); await wait(p,['swing','putt','done']); }
if (await p.evaluate(()=>window.__u18.state.phase)!=='putt'){ await p.evaluate(()=>window.__u18.debug.toGreen(8)); }
await wait(p,['putt']); await nap(p,3000); console.log('putt', JSON.stringify(await p.evaluate(()=>document.body.innerText.slice(0,400)))); await shot(p,'390-zh-putting');
for (let i=0;i<6;i++){ if (await p.evaluate(()=>window.__u18.state.phase)==='done') break; const u=await p.evaluate(()=>window.__u18.debug.solvePutt()); await p.evaluate(u=>window.__u18.stage.strike(u),u); await wait(p,['putt','done']); }
await p.waitForSelector('#seal',{state:'visible',timeout:60000}); await nap(p,3500);
await p.click('#returnb'); await nap(p,800); await p.evaluate(()=>window.__u18.home()); await nap(p,800); await p.click('#achb'); await nap(p,800); await shot(p,'390-zh-achievements');
await p.context().close(); await b.close(); s.close();
const g=await open({w:390,h:844,dpr:2,chrome:true});
await g.frame().waitForFunction(()=>window.__u18.demo&&window.__u18.state.phase==='flight',null,{timeout:120000,polling:100});
await g.page.waitForTimeout(500); await g.page.screenshot({path:join(out,'390-zh-demo-midflight.png')});
errs.push(...g.errors); await g.b.close();
console.log('errors',errs); process.exit(0);
