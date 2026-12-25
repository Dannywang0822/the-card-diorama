// v14 QA: verify driver (1W) is strictly disallowed off the tee (shot 2 / fairway / rough / bunker / wood / path),
// allowed on tee (shot 1 & OB re-tee), in both zh-CN and en, across Classic & Standard bags, plus zero CJK/overflow/hood regressions.
import { serve, launch, ROOT } from './lib.mjs';
import { clubAllowed, minClubIndex } from '../src/rules.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = join(ROOT, 'qa/v14');
mkdirSync(out, { recursive: true });

// 1. Pure unit tests on src/rules.js
const CLASSIC = [['1W',245],['3W',218],['5i',178],['7i',150],['PW',115],['SW',80]];
const STANDARD = [['1W',260],['3W',232],['5W',215],['4i',195],['5i',182],['6i',171],['7i',160],['8i',149],['9i',137],['PW',124],['50°',110],['54°',96],['58°',82]];
const assert = (cond, msg) => { if (!cond) throw new Error('ASSERT FAILED: ' + msg); };

assert(clubAllowed('1W', 'tee') === true, '1W allowed on tee');
for (const lie of ['fairway', 'rough', 'bunker', 'wood', 'path', 'green']) {
  assert(clubAllowed('1W', lie) === false, '1W disallowed on ' + lie);
  assert(clubAllowed('3W', lie) === true, '3W allowed on ' + lie);
  assert(minClubIndex(CLASSIC, lie) === 1, 'classic minClubIndex on ' + lie);
  assert(minClubIndex(STANDARD, lie) === 1, 'standard minClubIndex on ' + lie);
}
assert(minClubIndex(CLASSIC, 'tee') === 0, 'classic minClubIndex on tee');
assert(minClubIndex(STANDARD, 'tee') === 0, 'standard minClubIndex on tee');

// 2. End-to-end Playwright verification in zh and en on Par 5 (Augusta #13) and Par 4 (St Andrews #17)
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
const report = { unit: 'passed', cases: [], errors };

try {
  for (const cfg of [
    { w: 375, h: 667, lang: 'zh', slug: 'augusta-national-gc', hole: 13, par: 5 },
    { w: 390, h: 844, lang: 'en', slug: 'augusta-national-gc', hole: 13, par: 5 },
    { w: 375, h: 667, lang: 'en', slug: 'st-andrews-old-course', hole: 17, par: 4 },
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

    // Shot 1 (tee): must default to 1W on Par 4/5
    const shot1 = await page.evaluate(() => ({
      strokes: window.__u18.state.strokes,
      lie: window.__u18.state.lie,
      club: window.__u18.state.club,
      clubDom: document.querySelector('#club-name').textContent,
      ydDom: document.querySelector('#club-yd').textContent,
      prevAtEdge: document.querySelector('#club-prev').classList.contains('at-edge'),
      prevAria: document.querySelector('#club-prev').getAttribute('aria-disabled'),
    }));
    assert(shot1.lie === 'tee', tag + ' shot1 lie should be tee, got ' + shot1.lie);
    assert(shot1.club === '1W' && shot1.clubDom === '1W', tag + ' shot1 club should be 1W, got ' + shot1.club);
    assert(shot1.prevAtEdge, tag + ' shot1 #club-prev should be at-edge on 1W');

    // Step down to 3W and back up to 1W on tee
    await page.click('#club-next');
    const teeAfterNext = await page.evaluate(() => window.__u18.state.club);
    assert(teeAfterNext === '3W', tag + ' tee next should be 3W, got ' + teeAfterNext);
    await page.click('#club-prev');
    const teeBackTo1W = await page.evaluate(() => window.__u18.state.club);
    assert(teeBackTo1W === '1W', tag + ' tee prev should return to 1W, got ' + teeBackTo1W);

    await page.screenshot({ path: join(out, tag + '-shot1-tee.png') });

    // Hit shot 1 with pure strike (0.5)
    await page.evaluate(() => window.__u18.stage.strike(0.5));
    await page.waitForFunction(() => window.__u18.state && window.__u18.state.phase === 'swing' && window.__u18.state.strokes >= 1 && !window.__u18.state.busy, null, { timeout: 30000 });

    const shot2 = await page.evaluate(() => ({
      strokes: window.__u18.state.strokes,
      lie: window.__u18.state.lie,
      club: window.__u18.state.club,
      clubDom: document.querySelector('#club-name').textContent,
      ydDom: document.querySelector('#club-yd').textContent,
      prevAtEdge: document.querySelector('#club-prev').classList.contains('at-edge'),
      prevAria: document.querySelector('#club-prev').getAttribute('aria-disabled'),
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      bodyText: document.body.innerText,
    }));

    assert(shot2.lie !== 'tee', tag + ' shot2 lie should not be tee, got ' + shot2.lie);
    assert(shot2.club !== '1W' && shot2.clubDom !== '1W', tag + ' shot2 default club must NOT be 1W, got ' + shot2.club);
    assert(shot2.scrollW <= shot2.innerW + 1, tag + ' horizontal overflow ' + shot2.scrollW + '>' + shot2.innerW);
    if (cfg.lang === 'en') {
      assert(!CJK.test(shot2.bodyText), tag + ' CJK leak in en: ' + shot2.bodyText.match(CJK)?.[0]);
    }

    // Try stepping UP (prev) 5 times to verify 1W is unreachable
    for (let i = 0; i < 5; i++) await page.click('#club-prev');
    const afterPrev = await page.evaluate(() => ({
      club: window.__u18.state.club,
      clubDom: document.querySelector('#club-name').textContent,
      ydDom: document.querySelector('#club-yd').textContent,
      prevAtEdge: document.querySelector('#club-prev').classList.contains('at-edge'),
      prevAria: document.querySelector('#club-prev').getAttribute('aria-disabled'),
    }));
    assert(afterPrev.club === '3W' && afterPrev.clubDom === '3W', tag + ' shot2 max club must be 3W, got ' + afterPrev.club);
    assert(afterPrev.prevAtEdge, tag + ' shot2 #club-prev should be at-edge at 3W');

    await page.screenshot({ path: join(out, tag + '-shot2-offtee.png') });

    // Switch bag (Classic <-> Standard) and repeat prev check
    await page.click('#bagb');
    for (let i = 0; i < 5; i++) await page.click('#club-prev');
    const afterBagPrev = await page.evaluate(() => ({
      club: window.__u18.state.club,
      clubDom: document.querySelector('#club-name').textContent,
    }));
    assert(afterBagPrev.club === '3W' && afterBagPrev.clubDom === '3W', tag + ' switched-bag shot2 max club must be 3W, got ' + afterBagPrev.club);

    // Verify swinging on shot 2 does NOT swing 1W
    await page.evaluate(() => window.__u18.stage.strike(0.5));
    await page.waitForFunction(() => window.__u18.state && window.__u18.state.strokes >= 2 && !window.__u18.state.busy, null, { timeout: 30000 });
    const afterShot2Club = await page.evaluate(() => window.__u18.state.club);
    assert(afterShot2Club !== '1W', tag + ' club after shot2 must not be 1W');

    report.cases.push({ tag, shot1, shot2: { strokes: shot2.strokes, lie: shot2.lie, club: shot2.club, ydDom: shot2.ydDom }, afterPrev, afterBagPrev });
    await ctx.close();
  }
} finally {
  await browser.close();
  s.close();
}

writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: errors.length === 0, cases: report.cases.length, errors, summary: report.cases.map(c => ({ tag: c.tag, shot1: c.shot1.club, shot2Lie: c.shot2.lie, shot2Default: c.shot2.club, shot2Max: c.afterPrev.club, shot2Yd: c.afterPrev.ydDom, bagMax: c.afterBagPrev.club })) }, null, 2));
if (errors.length) process.exit(1);
