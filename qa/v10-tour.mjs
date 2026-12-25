import { serve, launch, ROOT } from './lib.mjs';
import { join } from 'node:path';
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const out = {};
async function finishHole(page) {
  await page.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase==='swing', null, { timeout: 60000 });
  await page.evaluate(() => window.__u18.stage.debug.toGreen(4));
  await page.waitForTimeout(700);
  for (let i=0;i<7;i++){ const st=await page.evaluate(()=>window.__u18.state.phase); if (st==='done') break; const p=await page.evaluate(()=>window.__u18.debug.solvePutt()); await page.evaluate(p=>window.__u18.stage.strike(p),p); await page.waitForTimeout(2200); }
  await page.waitForSelector('#seal',{state:'visible',timeout:60000});
  await page.waitForTimeout(500);
}
// feed takeover -> tour -> 3 stops
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(s.url + '?lang=zh&mode=ai');
  await page.waitForFunction(() => window.__u18 && window.__u18.demo, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(ROOT, 'qa/v10-inspect/demo-zh.png') });
  await page.evaluate(() => window.__u18.takeover());
  await page.waitForFunction(() => !window.__u18.demo && window.__u18.state && !window.__u18.state.opening, null, { timeout: 60000 });
  await page.waitForTimeout(1200);
  out.take = await page.evaluate(() => ({ sub: document.querySelector('#h-sub').textContent, status: document.querySelector('#status').textContent }));
  await page.screenshot({ path: join(ROOT, 'qa/v10-inspect/takeover-tour-390-zh.png') });
  const stops = [];
  for (let i=0;i<3;i++) {
    await finishHole(page);
    stops.push(await page.evaluate(() => ({ sub: document.querySelector('#h-sub').textContent, tour: document.querySelector('#seal-tour').textContent, next: document.querySelector('#nextb').textContent, days: window.__u18.save.tourDays || null })));
    await page.screenshot({ path: join(ROOT, `qa/v10-inspect/take-seal-${i+1}-390-zh.png`) });
    if (i < 2) await page.click('#nextb');
  }
  out.stops = stops;
  await page.click('#returnb');
  await page.waitForTimeout(800);
  // back may go course or home
  const view = await page.evaluate(() => window.__u18.view);
  if (view !== 'home') { await page.evaluate(() => window.__u18.home()); await page.waitForTimeout(600); }
  out.home = await page.evaluate(() => ({ view: window.__u18.view, meta: document.querySelector('#qp-meta').textContent, kicker: document.querySelector('#quickplay small').textContent }));
  await page.screenshot({ path: join(ROOT, 'qa/v10-inspect/home-after-tour-390-zh.png') });
  await page.click('.langb');
  await page.waitForTimeout(400);
  out.homeEn = await page.evaluate(() => ({ meta: document.querySelector('#qp-meta').textContent, cjk: (document.body.innerText.match(/[\u4e00-\u9fff]+/g)||[]) }));
  await page.screenshot({ path: join(ROOT, 'qa/v10-inspect/home-after-tour-390-en.png') });
  // reload keeps streak
  await page.reload();
  await page.waitForFunction(() => window.__u18);
  await page.waitForTimeout(600);
  out.reload = await page.evaluate(() => ({ meta: document.querySelector('#qp-meta').textContent, days: window.__u18.save.tourDays }));
  await ctx.close();
}
console.log(JSON.stringify({ out, errors }, null, 1));
await browser.close(); s.close();
