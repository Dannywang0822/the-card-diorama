import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = '/workspace/the-card-diorama/taptap-play';
const outDir = '/workspace/the-card-diorama/qa/v9';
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

  // 1. Home zh + en
  await page.goto(url + '/?lang=zh&fast=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const qpZh = await page.evaluate(() => document.querySelector('#qp-title')?.textContent);
  await page.screenshot({ path: join(outDir, 'home-zh.png') });

  await page.click('.langb');
  await page.waitForTimeout(350);
  const qpEn = await page.evaluate(() => document.querySelector('#qp-title')?.textContent);
  const cjkEn = await page.evaluate(() => {
    const m = document.body.innerText.match(/[\u4e00-\u9fff]+/g);
    return m ? [...new Set(m)] : [];
  });
  await page.screenshot({ path: join(outDir, 'home-en.png') });

  // 2. Start 3-Hole Tour (zh), verify gold sweet-spot & tee view
  await page.click('.langb');
  await page.waitForTimeout(300);
  await page.click('#qpgo');
  await page.waitForFunction(() => window.__u18.view === 'stage' && window.__u18.state && !window.__u18.state.opening, { timeout: 20000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(outDir, 'stage-tee.png') });

  // 3. Pure strike -> flight -> unveiled
  await page.evaluate(() => window.__u18.stage.strike(0.5));
  await page.waitForTimeout(260);
  await page.screenshot({ path: join(outDir, 'stage-flight.png') });
  await page.waitForFunction(() => window.__u18.state && !window.__u18.state.busy, { timeout: 20000 });

  // 4. Putting green -> check no stale callout & brass cup
  await page.evaluate(() => window.__u18.stage.debug.toGreen(5));
  await page.waitForTimeout(450);
  const puttCallout = await page.evaluate(() => document.querySelector('#callout')?.classList.contains('on'));
  await page.screenshot({ path: join(outDir, 'stage-putt.png') });

  // 5. Complete all 3 stops of the World Tour!
  for (let stop = 0; stop < 3; stop++) {
    if (stop > 0) {
      await page.click('#nextb');
      await page.waitForFunction(() => window.__u18.state && !window.__u18.state.opening && window.__u18.state.phase === 'swing', { timeout: 20000 });
      await page.evaluate(() => window.__u18.stage.debug.toGreen(4));
      await page.waitForTimeout(300);
    }
    await page.evaluate(() => { const u = window.__u18.stage.debug.solvePutt(); window.__u18.stage.strike(u); });
    await page.waitForFunction(() => !document.querySelector('#seal').hidden, { timeout: 20000 });
    await page.waitForTimeout(350);
    if (stop === 2) {
      await page.screenshot({ path: join(outDir, 'seal-tour-complete.png') });
    }
  }
  const sealTourFinal = await page.evaluate(() => ({
    tourText: document.querySelector('#seal-tour')?.textContent,
    doneCls: document.querySelector('#seal-tour')?.classList.contains('done'),
    nextText: document.querySelector('#nextb')?.textContent,
  }));

  console.log(JSON.stringify({ qpZh, qpEn, cjkEn, puttCallout, sealTourFinal, errors }, null, 2));
  if (cjkEn.length || puttCallout || !sealTourFinal.doneCls || errors.length) process.exitCode = 1;
} finally {
  await browser.close();
  srv.close();
}
