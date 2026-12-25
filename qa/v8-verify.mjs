import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = '/workspace/the-card-diorama/taptap-play';
const outDir = '/workspace/the-card-diorama/qa/v8';
mkdirSync(outDir, { recursive: true });
const MIME = { '.html':'text/html;charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png' };
const srv = createServer((req, res) => {
  const u = (req.url || '/').split('?')[0];
  const f = join(root, u === '/' ? 'index.html' : u);
  if (!existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + srv.address().port;

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox','--disable-setuid-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']
});
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  // 1. Home zh (verify default mode = club & 3-Hole Tour banner)
  await page.goto(url + '/?lang=zh&fast=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  const modeDefault = await page.evaluate(() => window.__u18.save.mode);
  const qpZh = await page.evaluate(() => ({ kicker: document.querySelector('#quickplay small')?.textContent, title: document.querySelector('#qp-title')?.textContent, meta: document.querySelector('#qp-meta')?.textContent, btn: document.querySelector('#qpgo')?.textContent }));
  await page.screenshot({ path: join(outDir, 'home-zh.png') });

  // 2. Home en (check zero CJK in EN)
  await page.click('.langb');
  await page.waitForTimeout(400);
  const cjkEn = await page.evaluate(() => {
    const txt = document.body.innerText;
    const m = txt.match(/[\u4e00-\u9fff]+/g);
    return m ? [...new Set(m)] : [];
  });
  await page.screenshot({ path: join(outDir, 'home-en.png') });

  // Back to zh and start 3-Hole Tour!
  await page.click('.langb');
  await page.waitForTimeout(300);
  await page.click('#qpgo');
  await page.waitForFunction(() => window.__u18.view === 'stage' && window.__u18.state && !window.__u18.state.opening, { timeout: 20000 });
  await page.waitForTimeout(600);
  const hSub = await page.evaluate(() => document.querySelector('#h-sub')?.textContent);
  await page.screenshot({ path: join(outDir, 'stage-club-tour1.png') });

  // Pure strike!
  await page.evaluate(() => { window.__u18.stage.strike(0.5); });
  await page.waitForTimeout(180);
  const calloutText = await page.evaluate(() => ({ text: document.querySelector('#callout')?.textContent, on: document.querySelector('#callout')?.classList.contains('on') }));
  await page.screenshot({ path: join(outDir, 'stage-pure-callout.png') });

  // Wait for flight/putt or move to green and hole out to inspect Tour Seal card
  await page.waitForFunction(() => window.__u18.state && !window.__u18.state.busy, { timeout: 15000 });
  if (await page.evaluate(() => window.__u18.state.phase === 'swing')) {
    await page.evaluate(() => window.__u18.debug.toGreen(5.2));
    await page.waitForTimeout(500);
  }
  if (await page.evaluate(() => window.__u18.state.phase === 'putt')) {
    await page.screenshot({ path: join(outDir, 'stage-putt.png') });
    await page.evaluate(() => { const u = window.__u18.debug.solvePutt(); window.__u18.stage.strike(u); });
  }
  await page.waitForFunction(() => !document.querySelector('#seal').hidden, { timeout: 15000 });
  await page.waitForTimeout(300);
  const sealTour = await page.evaluate(() => ({ tour: document.querySelector('#seal-tour')?.textContent, next: document.querySelector('#nextb')?.textContent }));
  await page.screenshot({ path: join(outDir, 'seal-tour1.png') });

  // Advance to Tour Stop 2!
  await page.click('#nextb');
  await page.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && document.querySelector('#seal').hidden, { timeout: 20000 });
  await page.waitForTimeout(400);
  const hSub2 = await page.evaluate(() => document.querySelector('#h-sub')?.textContent);

  console.log(JSON.stringify({ ok: errors.length === 0 && cjkEn.length === 0 && modeDefault === 'club', modeDefault, qpZh, cjkEn, hSub, calloutText, sealTour, hSub2, errors }, null, 2));
} finally {
  await browser.close();
  srv.close();
}
