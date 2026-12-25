import { serve, launch, ROOT } from './lib.mjs';
import { join } from 'node:path';
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(s.url + '?lang=en');
await page.waitForFunction(() => window.__u18);
await page.click('#qpgo');
await page.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase==='swing', null, { timeout: 60000 });
await page.evaluate(() => window.__u18.stage.debug.toGreen(5));
await page.waitForTimeout(800);
for (let i=0;i<6;i++){ const st=await page.evaluate(()=>window.__u18.state.phase); if (st==='done') break; const p=await page.evaluate(()=>window.__u18.debug.solvePutt()); await page.evaluate(p=>window.__u18.stage.strike(p),p); await page.waitForTimeout(2500); }
await page.waitForSelector('#seal',{state:'visible',timeout:60000});
await page.waitForTimeout(600);
console.log(await page.evaluate(() => {
  const info = s => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); const c = getComputedStyle(e); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), scrollH: e.scrollHeight, clientH: e.clientHeight, overflow: c.overflowY, padB: c.paddingBottom, maxH: c.maxHeight }; };
  return { seal: info('#seal'), card: info('#seal .card'), next: info('#nextb'), ret: info('#returnb'), replay: info('#replayb') };
}));
await page.evaluate(() => { document.querySelector('#seal .card').scrollTop = 999; });
await page.waitForTimeout(300);
await page.screenshot({ path: join(ROOT, 'qa/v10-inspect/seal1-320-en-scrolled.png') });
await browser.close(); s.close();
