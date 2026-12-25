// v15 QA: verify 3D parabolic wind-curved aim arc, landing-lie ring color & status readout,
// single-line #c-elev chip at 320/375/390 in zh & en, zero CJK leaks, zero overflow, zero errors.
import { serve, launch, ROOT } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = join(ROOT, 'qa/v15');
mkdirSync(out, { recursive: true });
const assert = (cond, msg) => { if (!cond) throw new Error('ASSERT FAILED: ' + msg); };
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;

const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const report = { cases: [], errors };

try {
  for (const cfg of [
    { w: 320, h: 568, lang: 'en', slug: 'tpc-sawgrass', hole: 17 },
    { w: 375, h: 667, lang: 'zh', slug: 'tpc-sawgrass', hole: 17 },
    { w: 375, h: 667, lang: 'en', slug: 'st-andrews-old-course', hole: 17 },
    { w: 390, h: 844, lang: 'zh', slug: 'augusta-national-gc', hole: 13 },
  ]) {
    const tag = `${cfg.w}-${cfg.lang}-${cfg.slug}-${cfg.hole}`;
    const ctx = await browser.newContext({ viewport: { width: cfg.w, height: cfg.h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(tag + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(tag + ' console: ' + m.text()); });

    await page.goto(s.url + '?fast=1&lang=' + cfg.lang, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__u18 && typeof window.__u18.play === 'function', null, { timeout: 60000 });
    await page.evaluate(({ slug, hole }) => window.__u18.play(slug, hole), cfg);
    await page.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing', null, { timeout: 60000 });

    const before = await page.evaluate(() => {
      const elev = document.querySelector('#c-elev');
      const r = elev.getBoundingClientRect();
      return {
        mode: window.__u18.state.mode,
        aimApex: window.__u18.state.aimApex,
        aimLie: window.__u18.state.aimLie,
        elevText: elev.textContent,
        elevH: Math.round(r.height),
        hOverflow: document.documentElement.scrollWidth > window.innerWidth,
        bodyText: document.body.innerText,
      };
    });
    assert(before.mode === 'club', tag + ' default mode should be club');
    assert(before.aimApex >= 0.35, tag + ' expected 3D parabolic aimApex >= 0.35, got ' + before.aimApex);
    assert(typeof before.aimLie === 'string' && before.aimLie.length > 0, tag + ' expected aimLie in club mode');
    assert(before.elevH <= 46, tag + ' #c-elev wrapped! height=' + before.elevH + ' text=' + before.elevText);
    assert(!before.hOverflow, tag + ' horizontal overflow detected');
    if (cfg.lang === 'en') {
      assert(!CJK.test(before.bodyText.replace(/\bZH\b/g, '')), tag + ' CJK leak in en UI');
    }

    // Nudge aim right 3x and verify live landing-lie readout in #status
    for (let i = 0; i < 3; i++) await page.click('#aim-r');
    const afterAim = await page.evaluate(() => ({
      aimLie: window.__u18.state.aimLie,
      status: document.querySelector('#status').textContent,
    }));
    const expectedPrefix = cfg.lang === 'zh' ? '落点：' : 'Landing: ';
    assert(afterAim.status.includes(expectedPrefix), tag + ' status missing landing readout: ' + afterAim.status);
    if (cfg.lang === 'en') assert(!CJK.test(afterAim.status), tag + ' CJK leak in status: ' + afterAim.status);

    await page.screenshot({ path: join(out, tag + '-arc.png') });

    // On St Andrews #17, also test shot 2 #c-elev single-line wrap fix
    let shot2Elev = null;
    if (cfg.slug === 'st-andrews-old-course') {
      await page.evaluate(() => window.__u18.stage.strike(0.5));
      await page.waitForFunction(() => window.__u18.state && window.__u18.state.phase === 'swing' && window.__u18.state.strokes >= 1 && !window.__u18.state.busy, null, { timeout: 30000 });
      shot2Elev = await page.evaluate(() => {
        const elev = document.querySelector('#c-elev');
        return { text: elev.textContent, h: Math.round(elev.getBoundingClientRect().height), aimLie: window.__u18.state.aimLie, aimApex: window.__u18.state.aimApex };
      });
      assert(shot2Elev.h <= 46, tag + ' shot2 #c-elev wrapped! height=' + shot2Elev.h + ' text=' + shot2Elev.text);
      await page.screenshot({ path: join(out, tag + '-shot2.png') });
    }

    report.cases.push({ tag, before: { aimApex: before.aimApex, aimLie: before.aimLie, elevText: before.elevText, elevH: before.elevH }, afterAim, shot2Elev });
    await ctx.close();
  }

  assert(errors.length === 0, 'Console/page errors: ' + errors.join('; '));
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log('v15-verify PASSED:', JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  s.close();
}
