// v12: after feed takeover on a short phone, the Fog-Hood diorama must stay large enough to read,
// and the BLIND label plus brass plaque must not be buried under the wind chips or the status pill.
import { serve, launch, ROOT } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const out = join(ROOT, 'qa/v12'); mkdirSync(out, { recursive: true });
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const result = { shots: {}, checks: [], errors };

async function feedPage(w, h, lang) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(w + lang + ' pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(w + lang + ' console: ' + m.text()); });
  await page.setContent('<body style="margin:0;background:#fff"><iframe id="f" src="' + s.url + '?lang=' + lang + '" style="border:0;width:' + w + 'px;height:' + h + 'px"></iframe></body>');
  const frame = () => page.frames().find(f => f.url().includes('127.0.0.1'));
  let f; const t0 = Date.now();
  while (!(f = frame()) && Date.now() - t0 < 15000) await page.waitForTimeout(30);
  await f.waitForFunction(() => window.__u18, null, { timeout: 60000 });
  const post = async (msg) => { await page.evaluate(m => document.querySelector('#f').contentWindow.postMessage({ __h: 1, ...m }, '*'), msg); };
  await post({ type: 'init', mode: 'ai', muted: true, safe: { top: h >= 740 ? 100 : h >= 640 ? 76 : 52, bottom: h >= 740 ? 96 : 76, right: 0 } });
  await post({ type: 'run', on: true });
  await f.waitForFunction(() => !document.querySelector('#splash') && window.__u18.demo && window.__u18.state && !window.__u18.state.opening, null, { timeout: 60000 });
  return { ctx, page, f, post };
}

function plaqueWidth(path) {
  const py = `
from PIL import Image
import sys
im=Image.open(sys.argv[1]).convert('RGB')
w,h=im.size
px=im.load()
rows=[]
for y in range(int(h*0.15), int(h*0.72)):
    browns=[]
    for x in range(int(w*0.15), int(w*0.85)):
        r,g,b=px[x,y]
        if r>80 and r>g+12 and r>b+20 and g<160 and b<110:
            browns.append(x)
    if len(browns)>8:
        rows.append((y, min(browns), max(browns)))
best=[]; cur=[rows[0]] if rows else []
for rec in rows[1:]:
    if rec[0]<=cur[-1][0]+3: cur.append(rec)
    else:
        if len(cur)>len(best): best=cur
        cur=[rec]
if cur and len(cur)>len(best): best=cur
if not best:
    print('0')
else:
    left=min(r[1] for r in best); right=max(r[2] for r in best)
    print(round((right-left+1)/2,1))
`;
  return Number(execFileSync('python3', ['-c', py, path], { encoding: 'utf8' }).trim());
}

for (const [w, h, lang] of [[320, 568, 'en'], [320, 568, 'zh'], [375, 667, 'zh'], [375, 667, 'en'], [390, 844, 'en'], [390, 844, 'zh']]) {
  const { ctx, page, f, post } = await feedPage(w, h, lang);
  await page.waitForTimeout(700);
  const demoPath = join(out, 'demo-' + w + '-' + lang + '.png');
  await page.locator('#f').screenshot({ path: demoPath });
  await post({ type: 'mode', mode: 'human' });
  await f.waitForFunction(() => !window.__u18.demo && window.__u18.state && !window.__u18.state.opening, null, { timeout: 60000 });
  await page.waitForTimeout(900);
  const takePath = join(out, 'take-' + w + '-' + lang + '.png');
  await page.locator('#f').screenshot({ path: takePath });
  const info = await f.evaluate(() => {
    const box = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width), left: Math.round(b.left), right: Math.round(b.right) }; };
    const small = [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && (r.height < 43.5 || r.width < 43.5); }).map(b => b.id || b.className);
    const fonts = [...document.querySelectorAll('button, #status, #h-sub, #h-title, #swinglabel')].filter(el => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; return parseFloat(getComputedStyle(el).fontSize) < 11; }).map(el => el.id || el.className);
    return {
      demo: window.__u18.demo,
      sub: document.querySelector('#h-sub').textContent,
      title: document.querySelector('#h-title').textContent,
      header: box('#stage>header'), chips: box('#chips'), gap: box('#gap'), tray: box('#tray'), status: box('#status'),
      scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
      small, fonts,
      phase: window.__u18.state.phase,
    };
  });
  const demoW = plaqueWidth(demoPath);
  const takeW = plaqueWidth(takePath);
  result.shots[w + '-' + lang] = { demoPlaque: demoW, takePlaque: takeW, ...info };
  await f.evaluate(() => window.__u18.stage.strike(0.5));
  await page.waitForTimeout(1500);
  await page.locator('#f').screenshot({ path: join(out, 'flight-' + w + '-' + lang + '.png') });
  await page.waitForTimeout(2200);
  await page.locator('#f').screenshot({ path: join(out, 'land-' + w + '-' + lang + '.png') });
  await ctx.close();
}

const t320 = result.shots['320-en'];
const t320z = result.shots['320-zh'];
result.checks.push({ name: '320 en takeover plaque wider than v11 ~113', ok: t320.takePlaque >= 136, value: t320.takePlaque });
result.checks.push({ name: '320 zh takeover plaque wider than v11 ~113', ok: t320z.takePlaque >= 136, value: t320z.takePlaque });
result.checks.push({ name: '320 takeover gap recovered vs v11 170', ok: t320.gap.h >= 180, value: t320.gap.h });
result.checks.push({ name: 'tour label present', ok: /Tour/.test(t320.sub) && /巡回/.test(t320z.sub), value: [t320.sub, t320z.sub] });
for (const [k, v] of Object.entries(result.shots)) {
  result.checks.push({ name: k + ' no horizontal overflow', ok: v.scrollW <= v.innerW + 1, value: [v.scrollW, v.innerW] });
  result.checks.push({ name: k + ' tap targets', ok: v.small.length === 0, value: v.small });
  result.checks.push({ name: k + ' fonts', ok: v.fonts.length === 0, value: v.fonts });
}
result.checks.push({ name: 'no console errors', ok: errors.length === 0, value: errors });
result.ok = result.checks.every(c => c.ok);
writeFileSync(join(out, 'verify.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ ok: result.ok, checks: result.checks, plaques: Object.fromEntries(Object.entries(result.shots).map(([k, v]) => [k, { demo: v.demoPlaque, take: v.takePlaque, gap: v.gap.h, tray: v.tray.h }])) }, null, 2));
await browser.close(); s.close();
if (!result.ok) process.exit(1);
