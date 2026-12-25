import { serve, launch, ROOT } from './lib.mjs';
import { join } from 'node:path';
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
for (const [w,h,lang] of [[375,667,'zh'],[320,568,'en']]) {
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(s.url + '?lang='+lang);
await page.waitForFunction(() => window.__u18);
await page.click('#qpgo');
await page.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase==='swing', null, { timeout: 60000 });
await page.waitForTimeout(600);
await page.screenshot({ path: join(ROOT, `qa/v10-inspect/tee-${w}-${lang}.png`) });
await page.evaluate(() => window.__u18.stage.debug.toGreen(5));
await page.waitForTimeout(800);
for (let i=0;i<6;i++){ const st=await page.evaluate(()=>window.__u18.state.phase); if (st==='done') break; const p=await page.evaluate(()=>window.__u18.debug.solvePutt()); await page.evaluate(p=>window.__u18.stage.strike(p),p); await page.waitForTimeout(2500); }
await page.waitForSelector('#seal',{state:'visible',timeout:60000});
await page.waitForTimeout(800);
await page.screenshot({ path: join(ROOT, `qa/v10-inspect/seal1-${w}-${lang}.png`) });
console.log(w, lang, await page.evaluate(() => ({ tour: document.querySelector('#seal-tour').textContent, next: document.querySelector('#nextb').textContent, save: JSON.stringify(window.__u18.save).slice(0,300) })));
await ctx.close();
}
await browser.close(); s.close();
