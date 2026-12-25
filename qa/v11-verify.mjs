// v11: the feed demo must move within ~1 s of ready, and the Fog-Hood unveil must be visible before the demo cuts to the green.
import { serve, launch, ROOT } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const out = join(ROOT, 'qa/v11'); mkdirSync(out, { recursive: true });
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const result = { viewports: {}, takeover: null, laterHoles: [], errors };

async function feedPage(w, h, lang) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(w + ' pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(w + ' console: ' + m.text()); });
  await page.setContent('<body style="margin:0;background:#fff"><iframe id="f" src="' + s.url + '?lang=' + lang + '" style="border:0;width:' + w + 'px;height:' + h + 'px"></iframe></body>');
  const frame = () => page.frames().find(f => f.url().includes('127.0.0.1'));
  const tLoad = Date.now();
  let f;
  while (!(f = frame()) && Date.now() - tLoad < 15000) await page.waitForTimeout(30);
  await f.waitForFunction(() => window.__u18, null, { timeout: 60000 });
  const post = async (msg) => { await page.evaluate(m => document.querySelector('#f').contentWindow.postMessage({ __h: 1, ...m }, '*'), msg); };
  await post({ type: 'init', mode: 'ai', muted: true, safe: { top: h >= 740 ? 100 : h >= 640 ? 76 : 52, bottom: h >= 740 ? 96 : 76, right: 0 } });
  await post({ type: 'run', on: true });
  await f.waitForFunction(() => !document.querySelector('#splash') && window.__u18.demo && window.__u18.state && !window.__u18.state.opening, null, { timeout: 60000 });
  return { ctx, page, f, post };
}

function diffPct(a, b) {
  const py = `
from PIL import Image, ImageChops
import sys
a=Image.open(sys.argv[1]).convert('RGB')
b=Image.open(sys.argv[2]).convert('RGB')
w,h=a.size
# play area: below the title, above the tray
box=(0,int(h*0.12),w,int(h*0.72))
d=ImageChops.difference(a.crop(box), b.crop(box))
px=list(d.getdata())
changed=sum(1 for p in px if max(p)>18)
print(round(100*changed/len(px),2))
`;
  return Number(execFileSync('python3', ['-c', py, a, b], { encoding: 'utf8' }).trim());
}

for (const [w, h, lang] of [[320, 568, 'zh'], [375, 667, 'en'], [390, 844, 'zh']]) {
  const { ctx, page, f } = await feedPage(w, h, lang);
  const readyAt = Date.now();
  await f.evaluate(() => {
    window.__tl = [];
    const t0 = performance.now();
    const tick = () => {
      const st = window.__u18.state;
      window.__tl.push({ at: Math.round(performance.now() - t0), phase: st.phase, unveiled: !!st.unveiled, putt: !!st.putt, aim: +(st.aim || 0).toFixed(3), needle: document.querySelector('#needle')?.style.left || '', key: st.key, demo: window.__u18.demo });
      if (performance.now() - t0 < 16000) requestAnimationFrame(tick);
    };
    tick();
  });
  const shots = [0, 250, 500, 800, 1000, 1600, 2200, 3000, 4200];
  const files = {};
  for (const ms of shots) {
    const wait = readyAt + ms - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    const name = `demo-${w}-${lang}-${String(ms).padStart(4, '0')}.png`;
    await page.screenshot({ path: join(out, name), clip: { x: 0, y: 0, width: w, height: h } });
    files[ms] = join(out, name);
  }
  await page.waitForTimeout(Math.max(0, readyAt + 9000 - Date.now()));
  const tl = await f.evaluate(() => window.__tl);
  const first = (pred) => { const r = tl.find(pred); return r ? r.at : null; };
  const motion = {};
  for (const ms of shots) if (ms) motion[ms] = diffPct(files[0], files[ms]);
  const keys = [...new Set(tl.map(r => r.key))];
  result.viewports[w + 'x' + h + '-' + lang] = {
    swingMs: first(r => r.phase === 'flight'),
    unveilFlagMs: first(r => r.unveiled),
    puttMs: first(r => r.putt || r.phase === 'putt'),
    aimAtReady: tl[0]?.aim,
    needleAtReady: tl[0]?.needle,
    aimEarly: tl.filter(r => r.at <= 1000).map(r => r.aim).filter((v, i, a) => a.indexOf(v) === i).slice(0, 8),
    needleEarly: tl.filter(r => r.at <= 1000).map(r => r.needle).filter((v, i, a) => a.indexOf(v) === i).slice(0, 8),
    playAreaChangePct: motion,
    holesSeen: keys,
    demoStill: tl.at(-1)?.demo,
  };
  await ctx.close();
}

// takeover during the demo starts a fresh Daily 3-Hole World Tour on the watched hole
{
  const { ctx, page, f, post } = await feedPage(390, 844, 'zh');
  await page.waitForTimeout(700);
  const before = await f.evaluate(() => ({ demo: window.__u18.demo, key: window.__u18.state.key }));
  await post({ type: 'mode', mode: 'human' });
  await f.waitForFunction(() => !window.__u18.demo && window.__u18.state && !window.__u18.state.opening, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  const after = await f.evaluate(() => ({ demo: window.__u18.demo, key: window.__u18.state.key, phase: window.__u18.state.phase, strokes: window.__u18.state.strokes, sub: document.querySelector('#h-sub').textContent, status: document.querySelector('#status').textContent }));
  await page.screenshot({ path: join(out, 'takeover-390-zh.png'), clip: { x: 0, y: 0, width: 390, height: 844 } });
  result.takeover = { before, after };
  await ctx.close();
}

// later demo holes: unveil flag must precede the putting cut
{
  const { ctx, page, f } = await feedPage(390, 844, 'en');
  await f.evaluate(() => {
    window.__holes = [];
    const seen = new Map();
    const t0 = performance.now();
    const tick = () => {
      const st = window.__u18.state;
      if (st && st.key) {
        let h = seen.get(st.key);
        if (!h) { h = { key: st.key, start: Math.round(performance.now() - t0), unveil: null, putt: null, flight: null }; seen.set(st.key, h); window.__holes.push(h); }
        const at = Math.round(performance.now() - t0);
        if (h.flight == null && st.phase === 'flight') h.flight = at;
        if (h.unveil == null && st.unveiled) h.unveil = at;
        if (h.putt == null && (st.putt || st.phase === 'putt')) h.putt = at;
      }
      if (performance.now() - t0 < 48000) requestAnimationFrame(tick);
    };
    tick();
  });
  await page.waitForTimeout(46000);
  result.laterHoles = await f.evaluate(() => window.__holes);
  await page.screenshot({ path: join(out, 'demo-later-390-en.png'), clip: { x: 0, y: 0, width: 390, height: 844 } });
  await ctx.close();
}

writeFileSync(join(out, 'v11-verify.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close(); s.close();
