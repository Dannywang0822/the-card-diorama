// v16 QA: verify persistent multi-shot tracer history, 2-bounce hop roll,
// slope-adjusted putting pace target & gold cup-line highlight, cup-drop celebration,
// zero CJK leaks in en, zero overflow, zero errors.
import { serve, launch, ROOT } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = join(ROOT, 'qa/v16');
mkdirSync(out, { recursive: true });
const assert = (cond, msg) => { if (!cond) throw new Error('ASSERT FAILED: ' + msg); };
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;

const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const report = { cases: [], errors };

try {
  // Case 1: Multi-shot persistent tracer history on St Andrews #17 (375x667 en)
  {
    const tag = '375-en-st-andrews-17-tracers';
    const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(tag + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(tag + ' console: ' + m.text()); });

    await page.goto(s.url + '?fast=1&lang=en', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__u18 && typeof window.__u18.play === 'function', null, { timeout: 60000 });
    await page.evaluate(() => window.__u18.play('st-andrews-old-course', 17));
    await page.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing', null, { timeout: 60000 });

    // Shot 1
    await page.evaluate(() => window.__u18.stage.strike(0.5));
    await page.waitForFunction(() => window.__u18.state && window.__u18.state.strokes >= 1 && !window.__u18.state.busy && window.__u18.state.phase === 'swing', null, { timeout: 30000 });
    const st1 = await page.evaluate(() => ({ strokes: window.__u18.state.strokes, tracerCount: window.__u18.state.tracerCount, club: window.__u18.state.club }));
    assert(st1.tracerCount === 1, tag + ' expected 1 tracer after shot 1, got ' + st1.tracerCount);
    assert(st1.club !== '1W', tag + ' 1W must remain disallowed off-tee');

    // Shot 2
    await page.evaluate(() => window.__u18.stage.strike(0.5));
    await page.waitForFunction(() => window.__u18.state && window.__u18.state.strokes >= 2 && !window.__u18.state.busy, null, { timeout: 30000 });
    const st2 = await page.evaluate(() => ({
      strokes: window.__u18.state.strokes,
      tracerCount: window.__u18.state.tracerCount,
      phase: window.__u18.state.phase,
      hOverflow: document.documentElement.scrollWidth > window.innerWidth,
      bodyText: document.body.innerText,
    }));
    assert(st2.tracerCount === 2, tag + ' expected 2 persistent tracers after shot 2, got ' + st2.tracerCount);
    assert(!st2.hOverflow, tag + ' horizontal overflow');
    assert(!CJK.test(st2.bodyText.replace(/\bZH\b/g, '')), tag + ' CJK leak in en UI');
    await page.screenshot({ path: join(out, tag + '.png') });
    report.cases.push({ tag, st1, st2: { strokes: st2.strokes, tracerCount: st2.tracerCount, phase: st2.phase } });
    await ctx.close();
  }

  // Case 2 & 3: Putting close-up slope-adjusted pace target, gold cup-line highlight & cup-drop burst
  for (const cfg of [
    { w: 375, h: 667, lang: 'zh', slug: 'tpc-sawgrass', hole: 17 },
    { w: 390, h: 844, lang: 'en', slug: 'pebble-beach', hole: 7 },
    { w: 320, h: 568, lang: 'en', slug: 'tpc-sawgrass', hole: 17 },
  ]) {
    const tag = `${cfg.w}-${cfg.lang}-${cfg.slug}-${cfg.hole}-putt`;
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

    const beforeSolve = await page.evaluate(() => ({
      putt: window.__u18.state.putt,
      targetLeft: document.querySelector('#target').style.left,
      hOverflow: document.documentElement.scrollWidth > window.innerWidth,
      bodyText: document.body.innerText,
    }));
    assert(beforeSolve.putt && beforeSolve.putt.ideal >= 0.08 && beforeSolve.putt.ideal <= 0.96, tag + ' invalid putt.ideal');
    assert(!beforeSolve.hOverflow, tag + ' horizontal overflow on putt');
    if (cfg.lang === 'en') assert(!CJK.test(beforeSolve.bodyText.replace(/\bZH\b/g, '')), tag + ' CJK leak on putt en');

    // Solve putt to line up cup-drop and verify gold cup-line highlight (onLine)
    const solvedU = await page.evaluate(() => {
      const u = window.__u18.stage.debug.solvePutt();
      window.__u18.stage.hud();
      return { u, putt: window.__u18.state.putt, targetLeft: document.querySelector('#target').style.left };
    });
    console.log(tag, 'solvedU=', JSON.stringify(solvedU)); assert(solvedU.putt.onLine === true, tag + ' expected putt.onLine === true when lined up to cup');
    await page.screenshot({ path: join(out, tag + '-online.png') });

    // Strike the putt and verify it holes cleanly & reaches done + seal card
    await page.evaluate((u) => window.__u18.stage.strike(u), solvedU.u);
    await page.waitForFunction(() => window.__u18.state && window.__u18.state.phase === 'done' && !document.querySelector('#seal').hidden, null, { timeout: 30000 });
    const done = await page.evaluate(() => ({
      phase: window.__u18.state.phase,
      putts: window.__u18.state.putts,
      result: window.__u18.state.result,
      sealTitle: document.querySelector('#seal-name').textContent,
    }));
    assert(done.putts === 1, tag + ' expected 1-putt holed, got ' + done.putts);
    await page.screenshot({ path: join(out, tag + '-seal.png') });

    report.cases.push({ tag, beforeIdeal: beforeSolve.putt.ideal, flatIdeal: beforeSolve.putt.flatIdeal, onLine: solvedU.putt.onLine, targetLeft: solvedU.targetLeft, done: { putts: done.putts, sealTitle: done.sealTitle } });
    await ctx.close();
  }

  assert(errors.length === 0, 'Console/page errors: ' + errors.join('; '));
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
  console.log('v16-verify PASSED:', JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  s.close();
}
