import { serve, launch, ROOT } from './lib.mjs';
import { join } from 'node:path';
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
for (const [w,h,lang] of [[320,568,'en'],[320,568,'zh'],[844,390,'zh']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(s.url + '?lang='+lang);
  await page.waitForFunction(() => window.__u18);
  await page.click('#qpgo');
  await page.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase==='swing', null, { timeout: 60000 });
  await page.waitForTimeout(800);
  if (w>h) await page.screenshot({ path: join(ROOT, `qa/v10-inspect/land-tee-${w}-${lang}.png`) });
  await page.evaluate(() => window.__u18.stage.debug.toGreen(5));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(ROOT, `qa/v10-inspect/putt-${w}x${h}-${lang}.png`) });
  console.log(w,h,lang, await page.evaluate(() => { const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom)]; }; return { gap: r('#gap'), tray: r('#tray'), phase: window.__u18.state.phase }; }));
  await ctx.close();
}
await browser.close(); s.close();
