import { serve, launch, ROOT } from './lib.mjs';
import { join } from 'node:path';
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(s.url + '?lang=zh');
await page.waitForFunction(() => window.__u18);
await page.waitForTimeout(800);
await page.evaluate(() => { window.__lt = []; const l = document.querySelector('#loading'); new MutationObserver(() => window.__lt.push([Math.round(performance.now()), l.hidden])).observe(l, { attributes: true }); window.__t0 = performance.now(); });
await page.click('#qpgo');
for (const ms of [200, 400, 800, 1500, 2500, 4000]) { await page.waitForTimeout(ms === 200 ? 200 : ms - (ms === 400 ? 200 : ms === 800 ? 400 : ms === 1500 ? 800 : ms === 2500 ? 1500 : 2500)); const st = await page.evaluate(() => ({ hidden: document.querySelector('#loading').hidden, opening: window.__u18.state?.opening, lt: window.__lt })); console.log(ms, JSON.stringify(st)); if (ms === 4000) await page.screenshot({ path: join(ROOT, 'qa/v10-inspect/tour-tee-late.png') }); }
await browser.close(); s.close();
