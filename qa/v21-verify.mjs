// v21: first-shot HUD simplification after takeover + v19 host round delivery checks.
import { serve, launch, ROOT } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = join(ROOT, 'qa/v21');
mkdirSync(out, { recursive: true });
// Serve the bundle plus a same-origin /__host.html wrapper. (page.setContent left the emulated
// viewport at 980x1740 in this Chrome, so the host page is loaded with goto instead.)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
const MIME={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css','.json':'application/json','.webp':'image/webp'};
const hostHtml = (iframeSrc) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"></head><body style="margin:0;overflow:hidden;background:#000">
<iframe id="g" src="${iframeSrc}" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>
<script>
window.__msgs = [];
window.addEventListener('message', e => {
  const d = e.data;
  if (d && d.__g === 1) window.__msgs.push({ t: Date.now(), ...d });
});
window.__sendHost = d => {
  document.getElementById('g').contentWindow.postMessage({ __h: 1, ...d }, '*');
};
</script></body></html>`;
const s = await new Promise(res => { const srv = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/__host.html') { r.writeHead(200, {'content-type': 'text/html;charset=utf-8'}); r.end(hostHtml('/index.html' + u.search)); return; }
  let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join(ROOT, 'taptap-play', p)); r.writeHead(200, {'content-type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream'}); r.end(b); } catch { r.writeHead(404); r.end(); }
}); srv.listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + srv.address().port, close: () => srv.close() })); });
const browser = await launch();
const errors = [];
const cases = [];
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
const HOOD_RE = /雾罩盲打|雾罩已掀|VEIL LIFTED|Fog-Hood|\bBLIND\b/i;



const probe = () => {
  const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || el.hidden) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const box = (sel) => { const el = document.querySelector(sel); if (!vis(el)) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
  const small = [];
  for (const el of document.querySelectorAll('#stage button, #stage a, #seal:not([hidden]) button')) {
    if (!vis(el) || el.closest('[hidden]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 44 || r.height < 44) small.push((el.id || el.className) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  const st = window.__u18.state;
  return {
    demo: window.__u18.demo, phase: st.phase, strokes: st.strokes, club: st.club, lie: st.lie,
    strats: vis(document.querySelector('#swingui .strats')),
    bag: vis(document.getElementById('bagb')),
    elev: vis(document.getElementById('c-elev')),
    wind: vis(document.getElementById('c-windbox')),
    aimL: box('#aim-l'), aimR: box('#aim-r'), clubName: vis(document.getElementById('club-name')), clubText: document.getElementById('club-name').textContent,
    clubPrev: vis(document.getElementById('club-prev')),
    swing: box('#swingb'),
    small,
    hOverflow: document.documentElement.scrollWidth > window.innerWidth || document.body.scrollWidth > window.innerWidth,
    bodyText: document.body.innerText,
    sealBest: vis(document.getElementById('seal-best')),
    sealBestText: document.getElementById('seal-best')?.textContent || '',
    sealOverflow: (() => { const c = document.querySelector('#seal:not([hidden]) .card'); return c ? (c.scrollWidth > c.clientWidth || c.scrollHeight > window.innerHeight + 2) : false; })(),
    canvases: document.querySelectorAll('canvas').length,
  };
};

for (const cfg of [
  { w: 320, h: 568, lang: 'zh' },
  { w: 320, h: 568, lang: 'en' },
  { w: 375, h: 667, lang: 'zh' },
  { w: 375, h: 667, lang: 'en' },
  { w: 390, h: 844, lang: 'zh' },
  { w: 390, h: 844, lang: 'en' },
]) {
  const tag = `${cfg.w}-${cfg.lang}`;
  const ctx = await browser.newContext({ viewport: { width: cfg.w, height: cfg.h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(tag + ' pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(tag + ' console: ' + m.text()); });

  await page.goto(s.url + '/__host.html?fast=1&lang=' + cfg.lang);
  const vp = await page.evaluate(() => [innerWidth, innerHeight]);
  if (vp[0] !== cfg.w || vp[1] !== cfg.h) errors.push(tag + ' viewport mismatch ' + vp.join('x'));
  const fr = page.frameLocator('#g');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__sendHost({ type: 'init', mode: 'ai', muted: true, safe: { top: 52, bottom: 20, right: 0 } });
    window.__sendHost({ type: 'run', on: true });
  });
  let frame = null;
  for (let i = 0; i < 100 && !frame; i++) { frame = page.frames().find(f => f !== page.mainFrame()); if (!frame) await page.waitForTimeout(100); }
  await frame.waitForFunction(() => window.__u18 && window.__u18.state && window.__u18.state.phase, null, { timeout: 60000 });
  await page.waitForTimeout(900);
  const demo = await frame.evaluate(probe);
  await page.screenshot({ path: join(out, `${tag}-demo.png`) });
  const demoMsgs = await page.evaluate(() => window.__msgs.slice());
  const demoRounds = demoMsgs.filter(m => m.type === 'round').length;
  const demoStores = demoMsgs.filter(m => m.type === 'store').length;

  await page.evaluate(() => { window.__msgs.length = 0; window.__sendHost({ type: 'mode', mode: 'human' }); });
  await frame.waitForFunction(() => window.__u18 && !window.__u18.demo && window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing', null, { timeout: 60000 });
  await page.waitForTimeout(250);
  const takeover = await frame.evaluate(probe);
  await page.screenshot({ path: join(out, `${tag}-takeover.png`) });

  const swingBtn = fr.locator('#swingb');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);

  // first human strike
  await swingBtn.tap();
  await frame.waitForFunction(() => window.__u18.state && window.__u18.state.strokes >= 1, null, { timeout: 20000 });
  await page.waitForTimeout(300);
  const flight = await frame.evaluate(probe);
  await page.screenshot({ path: join(out, `${tag}-after-strike.png`) });

  // wait until next decision point (shot 2 swing or putt)
  await frame.waitForFunction(() => { const st = window.__u18.state; return st && (['swing','putt'].includes(st.phase) && st.strokes >= 1 || !document.getElementById('seal').hidden); }, null, { timeout: 60000 });
  await page.waitForTimeout(400);
  const shot2 = await frame.evaluate(probe);
  await page.screenshot({ path: join(out, `${tag}-shot2.png`) });

  let guard = 0;
  while (guard++ < 24) {
    const st = await frame.evaluate(() => ({ phase: window.__u18.state?.phase, sealHidden: document.getElementById('seal')?.hidden }));
    if (!st.sealHidden) break;
    if (st.phase === 'swing' || st.phase === 'putt') await swingBtn.tap().catch(() => {});
    await page.waitForTimeout(450);
  }
  await frame.waitForFunction(() => !document.getElementById('seal')?.hidden, null, { timeout: 30000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(out, `${tag}-seal.png`) });
  const seal = await frame.evaluate(probe);

  const humanMsgs = await page.evaluate(() => window.__msgs.slice());
  const roundMsgs = humanMsgs.filter(m => m.type === 'round');
  const activityMsgs = humanMsgs.filter(m => m.type === 'activity');
  const stateWithResult = humanMsgs.filter(m => m.type === 'state' && m.resultVisible === true);

  // v21: instant replay via Stage.rematch (< 500ms, no loading overlay)
  const tReplay0 = Date.now();
  await frame.evaluate(() => { document.getElementById('replayb').click(); });
  await frame.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing' && window.__u18.state.strokes === 0 && document.getElementById('seal').hidden, null, { timeout: 10000 });
  const replayMs = Date.now() - tReplay0;
  const replayLoading = await frame.evaluate(() => !document.getElementById('loading').hidden);
  const replay = await frame.evaluate(probe);

  // reopen seal by finishing or directly via nextHole after instant replay? Let's test nextHole directly via __u18 or play again:
  // Actually let's click #nextb by finishing the replayed hole OR testing #replayb on 390/375/320 after clicking nextHole?
  // Better: test #replayb first, then open seal? No, after replay we're on shot 1 of the same hole. Let's call #nextb directly from replay state (still in tour!)
  await frame.evaluate(() => { document.getElementById('nextb').click(); });
  await frame.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing' && window.__u18.state.strokes === 0 && document.getElementById('seal').hidden, null, { timeout: 60000 });
  await page.waitForTimeout(500);
  const nextHole = await frame.evaluate(probe);
  await page.screenshot({ path: join(out, `${tag}-nexthole.png`) });

  // par 4 tee-only 1W
  let tee = null;
  if (cfg.w === 375 && cfg.lang === 'zh') {
    await frame.evaluate(() => window.__u18.play('st-andrews-old-course', 17));
    await frame.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing' && window.__u18.state.strokes === 0, null, { timeout: 60000 });
    await page.waitForTimeout(400);
    const t0 = await frame.evaluate(probe);
    await page.screenshot({ path: join(out, `${tag}-par4-tee.png`) });
    await frame.evaluate(() => window.__u18.stage.strike(0.5));
    await frame.waitForFunction(() => window.__u18.state && window.__u18.state.strokes >= 1 && window.__u18.state.phase === 'swing' && !window.__u18.state.busy, null, { timeout: 60000 }).catch(() => {});
    await frame.evaluate(() => { window.__u18.stage.stepClub(-1); window.__u18.stage.stepClub(-1); window.__u18.stage.stepClub(-1); });
    const t1 = await frame.evaluate(probe);
    await page.screenshot({ path: join(out, `${tag}-par4-shot2.png`) });
    tee = { teeClub: t0.club, teeLie: t0.lie, teeHud: { strats: t0.strats, bag: t0.bag, elev: t0.elev }, shot2Club: t1.club, shot2Lie: t1.lie, shot2Hud: { strats: t1.strats, bag: t1.bag, elev: t1.elev, phase: t1.phase } };
  }

  const texts = [demo, takeover, flight, shot2, seal, replay, nextHole].map(x => x.bodyText).join('\n');
  const cjkInEn = cfg.lang === 'en' ? CJK.test(texts.replace(/\bZH\b/g, '')) : false;
  const hoodLeak = HOOD_RE.test(texts);
  const strip = (x) => { const { bodyText, ...r } = x; return r; };
  cases.push({
    tag, demoRounds, demoStores,
    activityCount: activityMsgs.length,
    roundMsgs: roundMsgs.map(m => ({ score: m.score })),
    stateResultVisibleCount: stateWithResult.length,
    replayMs, replayLoading, demo: strip(demo), takeover: strip(takeover), flight: strip(flight), shot2: strip(shot2), seal: strip(seal), replay: strip(replay), nextHole: strip(nextHole),
    cjkInEn, hoodLeak, ...(tee ? { tee } : {}),
  });
  await ctx.close();
}

await browser.close();
s.close();
const clean = (x) => !x.strats && !x.bag && !x.elev && x.wind && x.clubName && x.aimL && x.aimR && x.swing && x.swing.h >= 44 && x.swing.w >= 44;
const full = (x) => x.phase === 'putt' ? x.elev : (x.strats && x.bag && x.elev);
const checks = cases.map(c => ({
  tag: c.tag,
  takeoverClean: clean(c.takeover) && c.takeover.strokes === 0 && !c.takeover.demo,
  // putting hides the strategy row and bag by design (putting UI), so on the green only the elevation chip must be back
  restoredAfterStrike: c.flight.strokes >= 1 && c.flight.elev && (['putt','rolling'].includes(c.flight.phase) || (c.flight.strats && c.flight.bag)),
  shot2Full: full(c.shot2),
  nextHoleClean: clean(c.nextHole),
  demoElevKept: c.demo.elev,
  rounds: c.demoRounds === 0 && c.demoStores === 0 && c.roundMsgs.length >= 1 && Number.isFinite(c.roundMsgs[0].score) && c.roundMsgs[0].score >= 0 && c.activityCount >= 1 && c.stateResultVisibleCount >= 1,
  sealBestOk: c.seal.sealBest && c.seal.sealBestText.length > 0 && !c.seal.sealOverflow,
  instantReplayOk: c.replayMs < 600 && !c.replayLoading && clean(c.replay) && c.replay.strokes === 0,
  layout: [c.demo, c.takeover, c.flight, c.shot2, c.seal, c.replay, c.nextHole].every(x => !x.hOverflow && x.small.length === 0),
  text: !c.cjkInEn && !c.hoodLeak,
  tee: !c.tee || (c.tee.teeClub === '1W' && c.tee.shot2Club !== '1W'),
}));
const report = { ok: errors.length === 0 && checks.every(k => Object.entries(k).every(([key, v]) => key === 'tag' || v === true)), errors, checks, cases };
writeFileSync(join(out, 'verify.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, errors, checks }, null, 2));
for (const c of cases) console.log(c.tag, JSON.stringify({ tk: c.takeover, fl: { phase: c.flight.phase, s: c.flight.strats, b: c.flight.bag, e: c.flight.elev }, s2: { phase: c.shot2.phase, strokes: c.shot2.strokes, s: c.shot2.strats, b: c.shot2.bag, e: c.shot2.elev }, nh: { phase: c.nextHole.phase, s: c.nextHole.strats, b: c.nextHole.bag, e: c.nextHole.elev, club: c.nextHole.clubText }, demo: { elev: c.demo.elev, strats: c.demo.strats }, tee: c.tee }));
if (!report.ok) process.exit(1);
