// v17 QA: verify Three.js r180 BufferGeometry.setFromPoints Z-kink fix on P.path & aimLine,
// full gold cup-line curve & cup-rim/meter .on-line lock-in feedback,
// putting walnut frame clearance below chips, unclipped rich vermilion wax seal,
// zero CJK leaks in en, zero overflow, zero errors.
import { serve, launch, ROOT } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = join(ROOT, 'qa/v17');
mkdirSync(out, { recursive: true });
const assert = (cond, msg) => { if (!cond) throw new Error('ASSERT FAILED: ' + msg); };
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;

const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const report = { cases: [], errors };

try {
  for (const cfg of [
    { w: 375, h: 667, lang: 'zh', slug: 'tpc-sawgrass', hole: 17 },
    { w: 390, h: 844, lang: 'en', slug: 'pebble-beach', hole: 7 },
    { w: 320, h: 568, lang: 'en', slug: 'tpc-sawgrass', hole: 17 },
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

    // Enter putting green at 6m from pin
    await page.evaluate(() => window.__u18.stage.debug.toGreen(6));
    await page.waitForFunction(() => window.__u18.state && window.__u18.state.phase === 'putt', null, { timeout: 30000 });

    // Nudge aim several times in both directions to stress-test setLinePts buffer replacement
    await page.evaluate(() => {
      window.__u18.stage.nudge(-4);
      window.__u18.stage.nudge(8);
      window.__u18.stage.nudge(-2);
    });
    await page.waitForTimeout(150);

    // Solve putt to lock onto the cup
    const uIdeal = await page.evaluate(() => window.__u18.stage.debug.solvePutt());
    await page.waitForTimeout(220);

    const onLineState = await page.evaluate(() => {
      const sb = document.querySelector('#swingb');
      const ao = document.querySelector('#aimoff');
      return {
        putt: window.__u18.state.putt,
        swingOnLine: sb.classList.contains('on-line'),
        aimOnLine: ao.classList.contains('on-line'),
        hOverflow: document.documentElement.scrollWidth > window.innerWidth,
        bodyText: document.body.innerText,
      };
    });
    assert(onLineState.putt.onLine === true, tag + ' expected putt.onLine true after solvePutt');
    assert(onLineState.swingOnLine === true, tag + ' expected #swingb.on-line true');
    assert(onLineState.aimOnLine === true, tag + ' expected #aimoff.on-line true');
    assert(!onLineState.hOverflow, tag + ' horizontal overflow on putting screen');
    if (cfg.lang === 'en') assert(!CJK.test(onLineState.bodyText.replace(/\bZH\b/g, '')), tag + ' CJK leak in en putting UI');

    await page.screenshot({ path: join(out, tag + '-putt-online.png') });

    // Drain the putt and verify seal card after stamp animation completes
    await page.evaluate(u => window.__u18.stage.strike(u), uIdeal);
    await page.waitForFunction(() => !document.querySelector('#seal').hidden, null, { timeout: 30000 });
    await page.waitForTimeout(550); // let 420ms stamp animation settle

    const sealState = await page.evaluate(() => {
      const card = document.querySelector('#seal .card').getBoundingClientRect();
      const sealc = document.querySelector('#sealc').getBoundingClientRect();
      return {
        strokes: window.__u18.state.strokes,
        putts: window.__u18.state.putts,
        swingOnLineCleared: !document.querySelector('#swingb').classList.contains('on-line'),
        sealTopInsideCard: sealc.top >= card.top - 1,
        sealRect: { top: Math.round(sealc.top), bottom: Math.round(sealc.bottom), w: Math.round(sealc.width) },
        cardTop: Math.round(card.top),
        hOverflow: document.documentElement.scrollWidth > window.innerWidth,
        bodyText: document.body.innerText,
      };
    });
    assert(sealState.putts === 1, tag + ' expected 1-putt hole-out, got ' + sealState.putts);
    assert(sealState.swingOnLineCleared, tag + ' expected #swingb.on-line cleared after hole done');
    assert(sealState.sealTopInsideCard, tag + ' wax seal clipped above card top: ' + JSON.stringify(sealState));
    assert(!sealState.hOverflow, tag + ' horizontal overflow on seal card');
    if (cfg.lang === 'en') assert(!CJK.test(sealState.bodyText.replace(/\bZH\b/g, '')), tag + ' CJK leak in en seal card');

    await page.screenshot({ path: join(out, tag + '-seal.png') });
    report.cases.push({ tag, uIdeal: Number(uIdeal.toFixed(3)), onLine: onLineState.putt.onLine, sealState: { strokes: sealState.strokes, putts: sealState.putts, sealTopInsideCard: sealState.sealTopInsideCard, sealRect: sealState.sealRect, cardTop: sealState.cardTop } });
    await ctx.close();
  }
} finally {
  await browser.close();
  s.close();
}

assert(errors.length === 0, 'Console/page errors: ' + errors.join('; '));
writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log('v17-verify PASSED:', JSON.stringify(report, null, 2));
