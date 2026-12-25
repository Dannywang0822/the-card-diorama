import { serve, launch, ROOT } from './lib.mjs';
import { join } from 'node:path';
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
for (const [w,h,lang] of [[320,568,'zh'],[320,568,'en'],[390,844,'en'],[375,667,'en']]) {
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(s.url + '?lang='+lang);
await page.waitForFunction(() => window.__u18);
await page.click('#qpgo');
await page.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase==='swing', null, { timeout: 60000 });
await page.waitForTimeout(1500);
await page.screenshot({ path: join(ROOT, `qa/v10-inspect/vp-tee-${w}-${lang}.png`) });
console.log(w, lang, await page.evaluate(() => { const r = s => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), Math.round(b.height)]; }; return { stage: r('#stage'), gap: r('#gap'), tray: r('#tray'), chips: r('#chips'), canvas: r('#gl'), status: document.querySelector('#status').textContent }; }));
await ctx.close();
}
await browser.close(); s.close();
