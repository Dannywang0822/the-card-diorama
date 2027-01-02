import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = '/workspace/the-card-diorama';
const MIME = { '.html':'text/html;charset=utf-8', '.js':'text/javascript;charset=utf-8', '.css':'text/css', '.json':'application/json', '.webp':'image/webp' };

const hostHtml = `<!doctype html><html><body style="margin:0;overflow:hidden;background:#000">
<iframe id="g" src="/index.html" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>
<script>
window.__send = d => document.getElementById('g').contentWindow.postMessage({ __h: 1, ...d }, '*');
</script></body></html>`;

const srv = await new Promise(res => {
  const s = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname === '/__host.html') { r.writeHead(200, {'content-type':'text/html;charset=utf-8'}); r.end(hostHtml); return; }
    let p = decodeURIComponent(u.pathname);
    if (p.endsWith('/')) p += 'index.html';
    try {
      const b = await readFile(join(ROOT, 'taptap-play', p));
      r.writeHead(200, { 'content-type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' });
      r.end(b);
    } catch { r.writeHead(404); r.end(); }
  });
  s.listen(0, '127.0.0.1', () => res({ url: 'http://127.0.0.1:' + s.address().port, close: () => s.close() }));
});

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist'],
});

try {
  const ctx = await browser.newContext({ viewport: { width: 600, height: 800 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(srv.url + '/__host.html', { waitUntil: 'networkidle' });
  const frame = page.frameLocator('#g');
  await page.evaluate(() => {
    window.__send({ type: 'init', mode: 'ai', muted: true, safe: { top: 0, bottom: 0, right: 0 } });
    window.__send({ type: 'run', on: true });
  });
  await frame.locator('#stage:not([hidden])').waitFor({ timeout: 15000 });
  const childFrame = page.frames().find(f => f.url().includes('/index.html'));
  await childFrame.addStyleTag({ content: '#stage > *, #home, #splash, #tapdot, #demo-cta, #callout { opacity: 0 !important; visibility: hidden !important; }' });
  // Capture right when the golden ball arc is ~75% across the turquoise island water toward the flag!
  await page.waitForTimeout(1650);
  const dioramaBuf = await page.screenshot({ type: 'png' });

  const compPage = await ctx.newPage();
  await compPage.setViewportSize({ width: 600, height: 800 });
  const b64 = dioramaBuf.toString('base64');
  await compPage.setContent(`<!doctype html><html><body style="margin:0;overflow:hidden">
<canvas id="c" width="600" height="800"></canvas>
<script>
const c = document.getElementById('c'), x = c.getContext('2d');
const img = new Image();
img.onload = () => {
  // 1. Bright sunlit emerald-teal gradient backdrop
  const bg = x.createRadialGradient(300, 440, 60, 300, 420, 560);
  bg.addColorStop(0, '#2A6B52');
  bg.addColorStop(0.55, '#1B4B39');
  bg.addColorStop(1, '#0F2E22');
  x.fillStyle = bg;
  x.fillRect(0, 0, 600, 800);

  // Warm sunlight halo behind the diorama
  const sun = x.createRadialGradient(300, 445, 30, 300, 445, 300);
  sun.addColorStop(0, 'rgba(255, 236, 174, 0.36)');
  sun.addColorStop(0.6, 'rgba(92, 198, 160, 0.14)');
  sun.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = sun;
  x.fillRect(0, 0, 600, 800);

  // 2. Large unobstructed 3D diorama cropped tight & brightened
  x.save();
  x.beginPath();
  x.roundRect(22, 182, 556, 518, 22);
  x.clip();
  x.filter = 'brightness(1.26) contrast(1.12) saturate(1.24)';
  // Source is 1200x1600 (2x DPR). Crop snugly around the diorama so it dominates the cover!
  x.drawImage(img, 140, 290, 920, 960, 22, 182, 556, 518);
  x.filter = 'none';
  const edge = x.createLinearGradient(0, 182, 0, 700);
  edge.addColorStop(0, 'rgba(20,56,43,0.42)');
  edge.addColorStop(0.10, 'rgba(20,56,43,0)');
  edge.addColorStop(0.88, 'rgba(15,46,34,0)');
  edge.addColorStop(1, 'rgba(15,46,34,0.62)');
  x.fillStyle = edge;
  x.fillRect(22, 182, 556, 518);
  x.restore();

  // Brass inner border around diorama window
  x.strokeStyle = 'rgba(232, 200, 122, 0.60)';
  x.lineWidth = 1.5;
  x.beginPath();
  x.roundRect(22, 182, 556, 518, 22);
  x.stroke();

  // 3. Outer museum brass frame
  x.strokeStyle = 'rgba(222, 188, 112, 0.70)';
  x.lineWidth = 2;
  x.strokeRect(12, 12, 576, 776);
  x.strokeStyle = 'rgba(222, 188, 112, 0.25)';
  x.lineWidth = 1;
  x.strokeRect(18, 18, 564, 764);

  // 4. Crisp high-contrast title at top
  x.textAlign = 'center';
  x.shadowColor = 'rgba(0,0,0,0.45)';
  x.shadowBlur = 12;
  x.fillStyle = '#FFF9EA';
  x.font = '700 72px "Noto Serif CJK SC", "Songti SC", Georgia, serif';
  x.fillText('掀 雾 一 杆', 300, 102);

  x.shadowBlur = 6;
  x.fillStyle = '#EED084';
  x.font = '600 24px Georgia, serif';
  x.fillText('U N V E I L   1 8', 300, 142);

  // Brass divider with vermilion seal dot
  x.shadowBlur = 0;
  x.strokeStyle = 'rgba(238, 208, 132, 0.72)';
  x.lineWidth = 1.5;
  x.beginPath(); x.moveTo(190, 162); x.lineTo(284, 162); x.stroke();
  x.beginPath(); x.moveTo(316, 162); x.lineTo(410, 162); x.stroke();
  x.fillStyle = '#D94B38';
  x.beginPath(); x.arc(300, 162, 4.5, 0, Math.PI * 2); x.fill();

  // 5. Bottom hook + credits
  x.fillStyle = '#FAF0D6';
  x.font = '600 22px "Noto Serif CJK SC", "Songti SC", Georgia, serif';
  x.fillText('十座世界名场 · 3D 微缩沙盘 · 一杆上果岭', 300, 738);

  x.fillStyle = 'rgba(236, 216, 172, 0.80)';
  x.font = '500 13px Georgia, sans-serif';
  x.fillText('GOLFCORE · OPENSTREETMAP', 300, 766);

  window.__coverDataUrl = c.toDataURL('image/webp', 0.90);
};
img.src = 'data:image/png;base64,' + ${JSON.stringify(b64)};
</script></body></html>`);
  await compPage.waitForFunction(() => !!window.__coverDataUrl, { timeout: 10000 });
  const dataUrl = await compPage.evaluate(() => window.__coverDataUrl);
  const outBuf = Buffer.from(dataUrl.split(',')[1], 'base64');
  await writeFile(join(ROOT, 'taptap-play/cover.webp'), outBuf);
  console.log('cover.webp written:', outBuf.length, 'bytes');
} finally {
  await browser.close();
  srv.close();
}
