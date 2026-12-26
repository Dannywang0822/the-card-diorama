import { serve, launch, ROOT } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const out = join(ROOT, 'qa/v18');
mkdirSync(out, { recursive: true });
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const report = { cases: [], errors };
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;

for (const cfg of [
  { w: 375, h: 667, lang: 'zh' },
  { w: 320, h: 568, lang: 'en' },
  { w: 390, h: 844, lang: 'en' },
]) {
  const tag = `${cfg.w}-${cfg.lang}`;
  const ctx = await browser.newContext({ viewport: { width: cfg.w, height: cfg.h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(tag + ' pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(tag + ' console: ' + m.text()); });
  await page.goto(s.url + '?mode=ai&lang=' + cfg.lang, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__u18 && window.__u18.state && window.__u18.state.phase === 'flight', null, { timeout: 60000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(out, tag + '-demo-flight.png') });
  const flight = await page.evaluate(() => ({ phase: window.__u18.state.phase, splash: !!document.querySelector('#splash'), tracers: window.__u18.state.tracerCount }));

  await page.evaluate(() => window.__u18.takeover());
  await page.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing' && window.__u18.state.strokes === 0, null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, tag + '-takeover.png') });
  const takeover = await page.evaluate(() => {
    const sub = document.querySelector('#h-sub');
    const r = sub.getBoundingClientRect();
    return { sub: sub.textContent, subH: Math.round(r.height), lines: Math.round(r.height / parseFloat(getComputedStyle(sub).lineHeight || '16')), hOverflow: document.documentElement.scrollWidth > innerWidth, text: document.body.innerText };
  });
  await ctx.close();

  // shot 2 club rule on par 4
  const ctx2 = await browser.newContext({ viewport: { width: cfg.w, height: cfg.h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page2 = await ctx2.newPage();
  page2.on('pageerror', e => errors.push(tag + ' p2 pageerror: ' + e.message));
  page2.on('console', m => { if (m.type() === 'error') errors.push(tag + ' p2 console: ' + m.text()); });
  await page2.goto(s.url + '?fast=1&lang=' + cfg.lang, { waitUntil: 'domcontentloaded' });
  await page2.waitForFunction(() => window.__u18 && typeof window.__u18.play === 'function', null, { timeout: 60000 });
  await page2.evaluate(() => window.__u18.play('st-andrews-old-course', 17));
  await page2.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing', null, { timeout: 60000 });
  const teeClub = await page2.evaluate(() => window.__u18.state.club);
  await page2.evaluate(() => window.__u18.stage.strike(0.5));
  await page2.waitForFunction(() => window.__u18.state && window.__u18.state.strokes >= 1 && window.__u18.state.phase === 'swing' && !window.__u18.state.busy, null, { timeout: 60000 });
  await page2.waitForTimeout(400);
  const beforeStep = await page2.evaluate(() => ({ club: window.__u18.state.club, lie: window.__u18.state.lie, status: document.querySelector('#status')?.textContent, strokes: window.__u18.state.strokes }));
  await page2.evaluate(() => { window.__u18.stage.stepClub(-1); window.__u18.stage.stepClub(-1); window.__u18.stage.stepClub(-1); });
  const afterStep = await page2.evaluate(() => ({ club: window.__u18.state.club, lie: window.__u18.state.lie }));
  await page2.screenshot({ path: join(out, tag + '-shot2.png') });
  const body = await page2.evaluate(() => document.body.innerText);
  report.cases.push({ tag, flight, takeover, teeClub, beforeStep, afterStep, cjkInEn: cfg.lang === 'en' ? CJK.test(body.replace(/\bZH\b/g, '')) : false });
  await ctx2.close();
}
await browser.close();
s.close();
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
