// Smoke + screenshot pass. Usage: node qa/shot.mjs  (needs /usr/bin/google-chrome)
import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
const root=path.resolve(import.meta.dirname,'..'), out=path.join(root,'screenshots/v1'); fs.mkdirSync(out,{recursive:true});
const url='file://'+root+'/index.html';
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
const errors=[], report={};
async function open(w,h,lang='zh',dsf=2){ const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:dsf,hasTouch:w<900,isMobile:w<900});
  const p=await ctx.newPage(); p.on('pageerror',e=>errors.push(e.message)); p.on('console',m=>{ if (m.type()==='error'||m.type()==='warning') errors.push(m.type()+': '+m.text()); });
  p.on('request',r=>{ if (/^https?:/.test(r.url())) errors.push('external request '+r.url()); });
  await p.goto(url+'?lang='+lang); await p.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:60000}); await p.waitForTimeout(1800); return p; }
const shot=(p,n)=>p.screenshot({path:path.join(out,n+'.png')});
const idle=(p,fn='s=>!s.busy')=>p.waitForFunction(fn=>{ const s=window.__u18.state; return eval(fn)(s); },fn,{timeout:90000});
const overflow=async(p,tag)=>{ report[tag]=await p.evaluate(()=>{ const bad=[], small=[], tap=[];
  for (const el of document.querySelectorAll('body *')){ const r=el.getBoundingClientRect(), cs=getComputedStyle(el); if (!r.width||!r.height||el.closest('[hidden]')||el.closest('svg')) continue;
    if (r.left<-1||r.right>innerWidth+1) bad.push((el.id||el.className||el.tagName)+':'+Math.round(r.left)+'-'+Math.round(r.right));
    if ([...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()) && parseFloat(cs.fontSize)<11) small.push(el.id||el.className);
    if (el.matches('button,a') && (r.width<43.5||r.height<43.5)) tap.push((el.id||el.className)+':'+Math.round(r.width)+'x'+Math.round(r.height)); }
  return { sw:document.documentElement.scrollWidth, iw:innerWidth, outside:bad, small, tap }; }); };
const cjk=p=>p.evaluate(()=>{ const hits=[]; const s=document.title+' '+document.body.innerText+' '+[...document.querySelectorAll('[aria-label],[title],[alt]')].map(e=>(e.getAttribute('aria-label')||'')+(e.title||'')+(e.alt||'')).join(' ')+' '+document.body.textContent.replace(/\s+/g,' '); return (s.match(/[\u3000-\u9fff\uff00-\uffef]/g)||[]).join(''); });
const only=process.argv[2];
// drawer + island green flow
let p=await open(390,844); await shot(p,'v1-390-zh-drawer'); await overflow(p,'390-drawer');
report.lies=await p.evaluate(()=>window.__u18.lies());
if (only==='drawer'){ console.log(JSON.stringify({report,errors})); await browser.close(); process.exit(0); }
await p.context().close();
p=await open(375,667);
async function pull(key){ await p.locator('#tag-'+key).click(); await idle(p,"s=>!s.busy&&s.mode==='stage'"); await p.waitForTimeout(1600); }
await pull('sawgrass'); await shot(p,'v1-375-zh-blindshot'); await overflow(p,'375-blind');
await p.evaluate(()=>{ Math.random=()=>0.5; window.__u18.swing(0.5); }); await idle(p,"s=>!s.busy&&s.phase!=='flight'"); await p.waitForTimeout(1800); await shot(p,'v1-375-zh-unveiled'); report.sawgrassShot=await p.evaluate(()=>window.__u18.state);
async function holeOut(){ for (let i=0;i<14;i++){ const s=await p.evaluate(()=>window.__u18.state); if (s.phase==='done') break; await p.evaluate(ph=>ph==='putt'?window.__u18.putt(0.5):window.__u18.swing(0.5),s.phase); await idle(p); } await p.locator('#seal').waitFor({state:'visible',timeout:60000}); await p.waitForTimeout(900); }
await holeOut(); await shot(p,'v1-375-zh-waxseal'); await overflow(p,'375-seal');
await p.locator('#returnb').click(); await idle(p,"s=>!s.busy&&s.mode==='drawer'"); await p.waitForTimeout(900); await shot(p,'v1-375-zh-return-flight'); await p.waitForTimeout(3500);
for (const k of ['standrews','hirono','pebble']){ await pull(k); if (k!=='pebble') { await shot(p,'qa-blind-'+k); } await p.evaluate(()=>{ window.__u18.swing(0.5); }); await idle(p,"s=>!s.busy&&s.phase!=='flight'"); await p.waitForTimeout(2200); await shot(p,'v1-375-zh-'+k);
  if (await p.evaluate(()=>window.__u18.state.phase==='putt')){ await shot(p,'qa-putt-'+k); }
  await holeOut(); await p.locator('#returnb').click(); await idle(p,"s=>!s.busy&&s.mode==='drawer'"); await p.waitForTimeout(3500); }
await shot(p,'v1-375-zh-drawer-sealed');
report.results=await p.evaluate(()=>window.__u18.state.results);
await p.locator('#exportb').click(); await p.waitForTimeout(500);
const data=await p.locator('#png-img').getAttribute('src'); fs.writeFileSync(path.join(out,'v1-scorecard-export.png'),Buffer.from(data.split(',')[1],'base64'));
const [dl]=await Promise.all([p.waitForEvent('download',{timeout:10000}),p.locator('#png-dl').click()]); report.download=dl.suggestedFilename();
await p.context().close();
// english
p=await open(390,844,'en'); await shot(p,'v1-390-en-drawer'); report.en={drawer:await cjk(p)}; await overflow(p,'390-en');
await p.locator('#infob').click(); report.en.about=await cjk(p); await overflow(p,'390-en-about'); await shot(p,'qa-en-about'); await p.locator('#about [data-close]').click();
await p.locator('#tag-pebble').click(); await idle(p,"s=>!s.busy&&s.mode==='stage'"); await p.waitForTimeout(1600); report.en.stage=await cjk(p); await shot(p,'qa-en-stage'); await overflow(p,'390-en-stage');
report.aerial=await p.evaluate(()=>window.__u18.holes.map(h=>h.url));
await p.context().close();
for (const [w,h,n] of [[320,568,'v1-320-zh-small'],[1280,800,'v1-1280-zh-desktop']]){ p=await open(w,h,'zh',w<900?2:1); await shot(p,n); await overflow(p,w+'-drawer'); await p.locator('#tag-pebble').click(); await idle(p,"s=>!s.busy&&s.mode==='stage'"); await p.waitForTimeout(1600); await shot(p,n+'-stage'); await overflow(p,w+'-stage'); report['aerial'+w]=await p.locator('#aerial').getAttribute('href'); await p.context().close(); }
report.errors=errors;
fs.writeFileSync(path.join(root,'qa/report.json'),JSON.stringify(report,null,1));
console.log(JSON.stringify(report));
await browser.close();
