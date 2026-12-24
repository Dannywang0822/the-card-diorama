import { serve, launch, ROOT } from './lib.mjs';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';

const outDir = join(ROOT, 'qa/v5');
mkdirSync(outDir, { recursive: true });
const srv = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const issues = [];

const viewports = [
  { name: '320', w: 320, h: 568 },
  { name: '375', w: 375, h: 667 },
  { name: '390', w: 390, h: 844 },
  { name: '844', w: 844, h: 390 },
  { name: '1280', w: 1280, h: 800 },
];

for (const vp of viewports) {
  for (const lang of ['zh', 'en']) {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(srv.url + '/?lang=' + lang, { waitUntil: 'networkidle' });
    await page.waitForSelector('#quickplay', { state: 'visible', timeout: 10000 });
    await page.waitForTimeout(300);

    const check = await page.evaluate((lang) => {
      const res = { truncated: [], small: [], smallFont: [], hOverflow: false, cjk: [], qpRect: null };
      res.hOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
      for (const sel of ['#qp-title', '#qp-meta', '#quickplay small']) {
        const el = document.querySelector(sel);
        if (!el) continue;
        if (el.scrollWidth > el.clientWidth + 1) res.truncated.push(sel);
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < 10.9) res.smallFont.push(sel + ':' + fs);
        if (lang === 'en' && /[\u4e00-\u9fff]/.test(el.textContent || '')) res.cjk.push(sel + ':' + el.textContent);
      }
      for (const sel of ['#qpgo', '#qpshuf']) {
        const el = document.querySelector(sel);
        const r = el.getBoundingClientRect();
        if (r.width < 43.5 || r.height < 43.5) res.small.push(sel + ':' + Math.round(r.width) + 'x' + Math.round(r.height));
        if (lang === 'en' && /[\u4e00-\u9fff]/.test(el.textContent || '')) res.cjk.push(sel + ':' + el.textContent);
      }
      const qp = document.querySelector('#quickplay').getBoundingClientRect();
      res.qpRect = { w: Math.round(qp.width), h: Math.round(qp.height), right: Math.round(qp.right), vw: window.innerWidth };
      if (qp.right > window.innerWidth + 1) res.hOverflow = true;
      return res;
    }, lang);

    if (errs.length || check.truncated.length || check.small.length || check.smallFont.length || check.hOverflow || check.cjk.length) {
      issues.push({ vp: vp.name, lang, errs, check });
    }
    if ((vp.name === '375' && (lang === 'zh' || lang === 'en')) || (vp.name === '320' && lang === 'zh')) {
      await page.screenshot({ path: join(outDir, 'home-' + vp.name + '-' + lang + '.png') });
    }
    if (vp.name === '375' && lang === 'zh') {
      const before = await page.textContent('#qp-title');
      await page.click('#qpshuf');
      await page.waitForTimeout(150);
      const after = await page.textContent('#qp-title');
      if (before === after) issues.push({ vp: '375', lang: 'zh', err: 'qpshuf did not change featured hole' });
      await page.click('#qpgo');
      await page.waitForFunction(() => window.__u18?.view === 'stage' && window.__u18?.state?.phase === 'swing', null, { timeout: 15000 });
      await page.waitForTimeout(800);
      await page.screenshot({ path: join(outDir, 'stage-quickplay-375-zh.png') });
      // Pure strike test!
      await page.evaluate(() => window.__u18.stage.strike(0.5));
      await page.waitForTimeout(1400);
      await page.screenshot({ path: join(outDir, 'stage-unveil-375-zh.png') });
      const st = await page.evaluate(() => window.__u18.state);
      if (!st.unveiled) issues.push({ vp: '375', lang: 'zh', err: 'unveil did not trigger on strike' });
      if (errs.length) issues.push({ vp: '375', lang: 'zh', stageErrs: errs });
    }
    await ctx.close();
  }
}

await browser.close();
srv.close();
console.log(JSON.stringify({ ok: issues.length === 0, issues }, null, 2));
if (issues.length) process.exit(1);
