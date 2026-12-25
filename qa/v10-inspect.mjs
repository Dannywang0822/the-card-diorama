
import { serve, launch, ROOT } from './lib.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const out = join(ROOT, 'qa/v10-inspect'); mkdirSync(out, { recursive: true });
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const log = {};
// standalone home -> tour -> first shot
{
  const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const t0 = Date.now();
  await page.goto(s.url + '?lang=zh');
  await page.waitForFunction(() => window.__u18, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(out, 'home-375-zh.png') });
  const t1 = Date.now();
  await page.click('#qpgo');
  await page.waitForFunction(() => window.__u18.view === 'stage' && window.__u18.state && !window.__u18.state.opening, { timeout: 60000 });
  log.tourOpenMs = Date.now() - t1;
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(out, 'tour-tee-375-zh.png') });
  log.tee = await page.evaluate(() => ({ sub: document.querySelector('#h-sub').textContent, status: document.querySelector('#status').textContent, swing: document.querySelector('#swinglabel').textContent, club: document.querySelector('#club-name').textContent }));
  await page.evaluate(() => window.__u18.stage.strike(0.5));
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, 'tour-flight-375-zh.png') });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(out, 'tour-unveil-375-zh.png') });
  await page.waitForFunction(() => window.__u18.state && !window.__u18.state.busy, null, { timeout: 60000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, 'tour-after-shot-375-zh.png') });
  log.after = await page.evaluate(() => ({ phase: window.__u18.state.phase, status: document.querySelector('#status').textContent, callout: document.querySelector('#callout').textContent }));
  await ctx.close();
}
// feed demo + takeover
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('feed pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('feed console: ' + m.text()); });
  await page.setContent('<body style="margin:0"><iframe id="f" src="' + s.url + '?lang=zh" style="border:0;width:390px;height:844px"></iframe></body>');
  const fr = page.frames().find(f => f !== page.mainFrame()) || await new Promise(r => page.on('frameattached', r));
  const frame = () => page.frames().find(f => f.url().includes('127.0.0.1'));
  await page.waitForTimeout(500);
  let f = frame();
  await f.waitForFunction(() => window.__u18, null, { timeout: 60000 });
  const post = async (msg) => { await page.evaluate(m => document.querySelector('#f').contentWindow.postMessage({ __h: 1, ...m }, '*'), msg); };
  await post({ type: 'init', mode: 'ai', muted: true, safe: { top: 100, bottom: 96, right: 0 } });
  await post({ type: 'run', on: true });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: join(out, 'feed-demo-1.8s.png') });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(out, 'feed-demo-4.3s.png') });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(out, 'feed-demo-6.8s.png') });
  log.demo = await f.evaluate(() => ({ demo: window.__u18.demo, phase: window.__u18.state?.phase, take: document.querySelector('#takeb').textContent, takeVis: getComputedStyle(document.querySelector('#takeb')).display }));
  await post({ type: 'mode', mode: 'human' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, 'feed-takeover-0.3s.png') });
  await f.waitForFunction(() => window.__u18.state && !window.__u18.state.opening, null, { timeout: 60000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(out, 'feed-takeover-ready.png') });
  log.take = await f.evaluate(() => ({ demo: window.__u18.demo, phase: window.__u18.state?.phase, sub: document.querySelector('#h-sub').textContent, status: document.querySelector('#status').textContent, swing: document.querySelector('#swinglabel').textContent, mode: document.body.dataset.mode }));
  await ctx.close();
}
console.log(JSON.stringify({ log, errors }, null, 1));
await browser.close(); s.close();
