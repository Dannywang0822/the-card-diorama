// v13: drawer (home grid) model-box thumbnails and the course drawer thumbnail, zh + en.
import { serve, launch, ROOT } from './lib.mjs';
import { join } from 'node:path';
const out = join(ROOT, 'qa/v13-nohood');
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
for (const [w, h, lang] of [[375, 667, 'zh'], [375, 667, 'en'], [320, 568, 'zh'], [390, 844, 'en']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setContent('<body style="margin:0"><iframe id="f" src="' + s.url + '?lang=' + lang + '" style="border:0;width:' + w + 'px;height:' + h + 'px"></iframe></body>');
  let f; const t0 = Date.now();
  while (!(f = page.frames().find(fr => fr.url().includes('127.0.0.1'))) && Date.now() - t0 < 15000) await page.waitForTimeout(30);
  await f.waitForFunction(() => window.__u18, null, { timeout: 60000 });
  const post = async (msg) => { await page.evaluate(m => document.querySelector('#f').contentWindow.postMessage({ __h: 1, ...m }, '*'), msg); };
  await post({ type: 'init', mode: 'ai', muted: true, safe: { top: h >= 740 ? 100 : h >= 640 ? 76 : 52, bottom: h >= 740 ? 96 : 76, right: 0 } });
  await post({ type: 'run', on: true });
  await f.waitForFunction(() => !document.querySelector('#splash') && window.__u18.demo && window.__u18.state && !window.__u18.state.opening, null, { timeout: 60000 });
  await post({ type: 'mode', mode: 'human' });
  await f.waitForFunction(() => !window.__u18.demo, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await f.evaluate(() => window.__u18.home());
  await page.waitForTimeout(800);
  await f.evaluate(() => { const sc = document.querySelector('#scroll'); sc.scrollTop = sc.scrollHeight; });
  await page.waitForTimeout(2500);
  await page.locator('#f').screenshot({ path: join(out, 'drawer-grid-' + w + '-' + lang + '.png') });
  await f.evaluate(() => window.__u18.openCourse('tpc-sawgrass'));
  await page.waitForTimeout(2000);
  await page.locator('#f').screenshot({ path: join(out, 'drawer-course-' + w + '-' + lang + '.png') });
  const txt = await f.evaluate(() => document.querySelector('#course').innerText);
  console.log(w, lang, 'course cjk:', /[\u3400-\u9fff]/.test(txt), 'hood words:', /雾罩|hood|BLIND/i.test(txt));
  await ctx.close();
}
console.log('errors', JSON.stringify(errors));
await browser.close(); s.close();
