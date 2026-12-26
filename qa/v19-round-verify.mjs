import { serve, launch, ROOT } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = join(ROOT, 'qa/v19');
mkdirSync(out, { recursive: true });
const s = await serve(join(ROOT, 'taptap-play'));
const browser = await launch();
const errors = [];
const cases = [];
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
const HOOD_RE = /雾罩盲打|雾罩已掀|VEIL LIFTED|Fog-Hood/i;

const hostHtml = (iframeSrc) => `<!doctype html><html><body style="margin:0;overflow:hidden;background:#000">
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

  await page.setContent(hostHtml(s.url + '?fast=1&lang=' + cfg.lang));
  const fr = page.frameLocator('#g');
  const frame = await page.waitForFunction(() => document.getElementById('g').contentWindow).then(() => page.frames().find(f => f !== page.mainFrame()));

  // Send host init (ai mode) + run
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__sendHost({ type: 'init', mode: 'ai', muted: true, safe: { top: 52, bottom: 20, right: 0 } });
    window.__sendHost({ type: 'run', on: true });
  });

  await frame.waitForFunction(() => window.__u18 && window.__u18.state && window.__u18.state.phase, null, { timeout: 60000 });
  await page.waitForTimeout(600);
  const demoMsgs = await page.evaluate(() => window.__msgs.slice());
  const demoRounds = demoMsgs.filter(m => m.type === 'round').length;
  const demoStores = demoMsgs.filter(m => m.type === 'store').length;

  // Host takeover -> human mode
  await page.evaluate(() => {
    window.__msgs.length = 0;
    window.__sendHost({ type: 'mode', mode: 'human' });
  });
  await frame.waitForFunction(() => window.__u18 && !window.__u18.demo && window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing', null, { timeout: 60000 });
  await page.waitForTimeout(300);

  // Trigger real pointerdown & keydown -> verify activity messages
  const swingBtn = fr.locator('#swingb');
  const btnBox = await swingBtn.boundingBox();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);

  const layout = await frame.evaluate(() => ({
    hOverflow: document.documentElement.scrollWidth > window.innerWidth,
    bodyText: document.body.innerText,
    swingH: Math.round(document.getElementById('swingb')?.getBoundingClientRect().height || 0),
    swingW: Math.round(document.getElementById('swingb')?.getBoundingClientRect().width || 0),
  }));

  // Complete current hole (par 3 tpc-sawgrass:17 or finish via swings/putts)
  let guard = 0;
  while (guard++ < 18) {
    const st = await frame.evaluate(() => ({
      phase: window.__u18.state?.phase,
      busy: window.__u18.state?.busy,
      sealHidden: document.getElementById('seal')?.hidden
    }));
    if (!st.sealHidden) break;
    if (!st.busy && st.phase === 'swing') {
      await swingBtn.tap();
    } else if (!st.busy && st.phase === 'putt') {
      await swingBtn.tap();
    }
    await page.waitForTimeout(450);
  }
  await frame.waitForFunction(() => !document.getElementById('seal')?.hidden, null, { timeout: 30000 });
  await page.waitForTimeout(600);

  const humanMsgs = await page.evaluate(() => window.__msgs.slice());
  const roundMsgs = humanMsgs.filter(m => m.type === 'round');
  const activityMsgs = humanMsgs.filter(m => m.type === 'activity');
  const stateWithResult = humanMsgs.filter(m => m.type === 'state' && m.resultVisible === true);

  // Test 1W tee-only rule on par 4
  let teeClub = null, shot2Club = null, shot2Lie = null;
  if (cfg.w === 375 && cfg.lang === 'zh') {
    await frame.evaluate(() => window.__u18.play('st-andrews-old-course', 17));
    await frame.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing' && window.__u18.state.strokes === 0, null, { timeout: 60000 });
    teeClub = await frame.evaluate(() => window.__u18.state.club);
    await frame.evaluate(() => window.__u18.stage.strike(0.5));
    await frame.waitForFunction(() => window.__u18.state && window.__u18.state.strokes >= 1 && window.__u18.state.phase === 'swing' && !window.__u18.state.busy, null, { timeout: 60000 });
    await frame.evaluate(() => { window.__u18.stage.stepClub(-1); window.__u18.stage.stepClub(-1); window.__u18.stage.stepClub(-1); });
    const s2 = await frame.evaluate(() => ({ club: window.__u18.state.club, lie: window.__u18.state.lie }));
    shot2Club = s2.club; shot2Lie = s2.lie;
  }

  const cjkInEn = cfg.lang === 'en' ? CJK.test(layout.bodyText.replace(/\bZH\b/g, '')) : false;
  const hoodLeak = HOOD_RE.test(layout.bodyText);

  cases.push({
    tag,
    demoRounds,
    demoStores,
    activityCount: activityMsgs.length,
    roundMsgs: roundMsgs.map(m => ({ score: m.score })),
    stateResultVisibleCount: stateWithResult.length,
    hOverflow: layout.hOverflow,
    swingBox: { w: layout.swingW, h: layout.swingH },
    cjkInEn,
    hoodLeak,
    ...(teeClub ? { teeClub, shot2Club, shot2Lie } : {})
  });
  await ctx.close();
}

await browser.close();
s.close();
const report = { ok: errors.length === 0 && cases.every(c => c.demoRounds === 0 && c.demoStores === 0 && c.roundMsgs.length >= 1 && Number.isFinite(c.roundMsgs[0].score) && c.roundMsgs[0].score >= 0 && c.activityCount >= 1 && c.stateResultVisibleCount >= 1 && !c.hOverflow && !c.cjkInEn && !c.hoodLeak && c.swingBox.h >= 44 && (!c.shot2Club || c.shot2Club !== '1W')), errors, cases };
writeFileSync(join(out, 'round-verify.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
