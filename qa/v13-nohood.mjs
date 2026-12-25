// v13: verify the glass/acrylic hood is gone everywhere (feed demo, takeover, flight, landing, putting, seal, drawer, home).
import { serve, launch, ROOT } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const out = join(ROOT, 'qa/v13-nohood'); mkdirSync(out, { recursive: true });
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const result = { shots: {}, checks: [], errors };
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
const HOODWORDS = /雾罩|霧罩|罩|hood|BLIND|VEIL LIFTED|Fog-Hood/i;

async function feedPage(w, h, lang) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(w + lang + ' pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(w + lang + ' console: ' + m.text()); });
  const reqs = [];
  page.on('response', r => { if (/data\/courses\//.test(r.url())) reqs.push(r.url().split('/').pop() + ' ' + r.status()); });
  await page.setContent('<body style="margin:0;background:#fff"><iframe id="f" src="' + s.url + '?lang=' + lang + '" style="border:0;width:' + w + 'px;height:' + h + 'px"></iframe></body>');
  const frame = () => page.frames().find(f => f.url().includes('127.0.0.1'));
  let f; const t0 = Date.now();
  while (!(f = frame()) && Date.now() - t0 < 15000) await page.waitForTimeout(30);
  await f.waitForFunction(() => window.__u18, null, { timeout: 60000 });
  const post = async (msg) => { await page.evaluate(m => document.querySelector('#f').contentWindow.postMessage({ __h: 1, ...m }, '*'), msg); };
  await post({ type: 'init', mode: 'ai', muted: true, safe: { top: h >= 740 ? 100 : h >= 640 ? 76 : 52, bottom: h >= 740 ? 96 : 76, right: 0 } });
  await post({ type: 'run', on: true });
  await f.waitForFunction(() => !document.querySelector('#splash') && window.__u18.demo && window.__u18.state && !window.__u18.state.opening, null, { timeout: 60000 });
  const shot = (name) => page.locator('#f').screenshot({ path: join(out, name) });
  return { ctx, page, f, post, shot, reqs };
}

const probe = (f) => f.evaluate(() => {
  const vis = el => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return !el.hidden && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity !== 0 && r.width > 0 && r.height > 0; };
  const texts = [...document.querySelectorAll('body *')].filter(el => el.children.length === 0 && vis(el) && el.textContent.trim()).map(el => el.textContent.trim());
  const small = [...document.querySelectorAll('button, [role=button], a')].filter(vis).filter(b => { const r = b.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(b => (b.id || b.className) + ' ' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height));
  const fonts = [...document.querySelectorAll('body *')].filter(el => el.children.length === 0 && vis(el) && el.textContent.trim()).filter(el => parseFloat(getComputedStyle(el).fontSize) < 11).map(el => (el.id || el.className || el.tagName) + ' ' + getComputedStyle(el).fontSize + ' ' + el.textContent.trim().slice(0, 20));
  const st = window.__u18.state || {};
  const scene = window.__u18.stage;
  return { view: window.__u18.view, demo: window.__u18.demo, phase: st.phase, key: st.key, texts, small, fonts,
    scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, lang: document.documentElement.lang,
    callout: (() => { const e = document.querySelector('#callout'); return e && e.classList.contains('on') ? e.textContent.trim() : null; })() };
});

function record(tag, p, lang) {
  const issues = [];
  if (p.scrollW > p.innerW + 1) issues.push('hOverflow ' + p.scrollW + '>' + p.innerW);
  if (p.small.length) issues.push('small ' + JSON.stringify(p.small));
  if (p.fonts.length) issues.push('fonts ' + JSON.stringify(p.fonts));
  const hoodText = p.texts.filter(t => HOODWORDS.test(t) && !/掀雾一杆|掀霧一桿/.test(t));
  if (hoodText.length) issues.push('hoodWords ' + JSON.stringify(hoodText));
  if (lang === 'en') { const cjk = p.texts.filter(t => CJK.test(t)); if (cjk.length) issues.push('cjk ' + JSON.stringify(cjk)); }
  result.shots[tag] = { view: p.view, phase: p.phase, key: p.key, callout: p.callout, issues };
}

for (const [w, h, lang] of [[320, 568, 'zh'], [320, 568, 'en'], [375, 667, 'zh'], [375, 667, 'en'], [390, 844, 'zh'], [390, 844, 'en']]) {
  const tag = w + '-' + lang;
  const { ctx, page, f, post, shot, reqs } = await feedPage(w, h, lang);
  await page.waitForTimeout(900);
  await shot(tag + '-0-demo.png'); record(tag + '-demo', await probe(f), lang);
  await post({ type: 'mode', mode: 'human' });
  await f.waitForFunction(() => !window.__u18.demo && window.__u18.state && !window.__u18.state.opening, null, { timeout: 60000 });
  await page.waitForTimeout(900);
  await shot(tag + '-1-takeover.png'); record(tag + '-takeover', await probe(f), lang);
  await f.evaluate(() => { window.__u18.stage.strike(0.5); });
  const t0 = Date.now();
  for (const ms of [900, 2200, 4200]) {
    const wait = t0 + ms - Date.now(); if (wait > 0) await page.waitForTimeout(wait);
    await shot(tag + '-2-shot-' + String(ms).padStart(4, '0') + '.png'); record(tag + '-shot' + ms, await probe(f), lang);
  }
  for (let i = 0; i < 6; i++) {
    const st = await f.evaluate(() => ({ phase: window.__u18.state.phase, seal: !document.querySelector('#seal').hidden }));
    if (st.seal) break;
    if (st.phase === 'putt') {
      await shot(tag + '-3-putt' + i + '.png'); record(tag + '-putt' + i, await probe(f), lang);
      const p = await f.evaluate(() => window.__u18.debug.solvePutt());
      await f.evaluate(p => { window.__u18.stage.strike(p); }, p);
    } else if (st.phase === 'swing') {
      await f.evaluate(() => { window.__u18.stage.strike(0.5); });
    } else { await page.waitForTimeout(500); continue; }
    await page.waitForTimeout(3800);
  }
  await page.waitForTimeout(1200);
  await shot(tag + '-5-end.png'); record(tag + '-end', await probe(f), lang);
  // back to the drawer / home and capture model-box thumbnails
  await f.evaluate(() => { const b = document.querySelector('#backb'); if (b) b.click(); });
  await page.waitForTimeout(1500);
  await shot(tag + '-6-after-back.png'); record(tag + '-back', await probe(f), lang);
  await f.evaluate(() => window.__u18.home && window.__u18.home());
  await page.waitForTimeout(1500);
  await shot(tag + '-7-home.png'); record(tag + '-home', await probe(f), lang);
  result.shots[tag + '-courseRequests'] = reqs;
  await ctx.close();
}

// another iconic hole: Augusta National, opened directly from the drawer
for (const [slug, n, lang] of [['augusta-national-gc', 12, 'zh'], ['augusta-national-gc', 12, 'en'], ['augusta-national-gc', 13, 'zh']]) {
  const tag = 'augusta-' + n + '-' + lang;
  const { ctx, page, f, post, shot } = await feedPage(390, 844, lang);
  await post({ type: 'mode', mode: 'human' });
  await f.waitForFunction(() => !window.__u18.demo && window.__u18.state && !window.__u18.state.opening, null, { timeout: 60000 });
  await page.waitForTimeout(600);
  await f.evaluate(([slug, n]) => window.__u18.play(slug, n), [slug, n]);
  await f.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && String(window.__u18.state.key || '').includes('augusta'), null, { timeout: 60000 });
  await page.waitForTimeout(1200);
  await shot(tag + '-tee.png'); record(tag + '-tee', await probe(f), lang);
  await ctx.close();
}

result.checks.push({ name: 'no console errors', ok: errors.length === 0, value: errors });
const bad = Object.entries(result.shots).filter(([k, v]) => v && v.issues && v.issues.length);
result.checks.push({ name: 'no layout/text issues', ok: bad.length === 0, value: bad.map(([k, v]) => [k, v.issues]) });
result.ok = result.checks.every(c => c.ok);
writeFileSync(join(out, 'verify.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ ok: result.ok, checks: result.checks, keys: Object.fromEntries(Object.entries(result.shots).map(([k, v]) => [k, v && v.key !== undefined ? [v.view, v.phase, v.key, v.callout] : v])) }, null, 1));
await browser.close(); s.close();
