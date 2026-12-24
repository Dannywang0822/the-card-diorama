// Mini TapTap host with the real phone's chrome drawn over the frame (status bar + feed tabs on top, action pill at the bottom).
import { serve, launch, ROOT } from '../lib.mjs';
import { join } from 'node:path';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import http from 'node:http';
const out=join(ROOT,'screenshots/v3'); mkdirSync(out,{recursive:true});
const s=await serve(join(ROOT,'taptap-play'));
export const TOP=108, BOT=92;
const hostHtml=(safe,mode)=>`<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;overflow:hidden;background:#000}iframe{border:0;width:100%;height:100%}
#t,#b{position:fixed;left:0;right:0;pointer-events:none;color:#fff;font:600 15px sans-serif}#t{top:0;height:${TOP}px;background:linear-gradient(rgba(0,0,0,.75),rgba(0,0,0,.35))}
#t span{position:absolute}#b{bottom:0;height:${BOT}px}#p{position:absolute;right:14px;left:38%;bottom:40px;height:50px;border-radius:25px;background:rgba(20,20,22,.78);display:flex;justify-content:space-around;align-items:center;font-size:20px}</style>
<iframe id=f allow=autoplay></iframe><div id=t><span style="left:20px;top:10px">17:27</span><span style="right:20px;top:10px">5G ▮ 32%</span><span style="left:14px;top:52px;font-size:24px">✕</span><span style="left:66px;top:56px">❚❚</span><span style="left:36%;top:56px">推荐 发现 玩过</span><span style="right:18px;top:54px;width:36px;height:36px;border-radius:18px;background:#888"></span></div><div id=b><div id=p><i>♡</i><i>○</i><i>⚑</i><i>⇧</i><i>⌄</i></div></div>
<script>window.log=[];const f=document.getElementById('f');window.send=m=>f.contentWindow.postMessage(Object.assign({__h:1},m),'*');
addEventListener('message',e=>{if(e.data&&e.data.__g===1){const d=Object.assign({at:Math.round(performance.now())},e.data);log.push(d);if(d.type==='store')window.stored=d.data}});
f.onload=()=>{send({type:'init',mode:'${mode}',safe:${JSON.stringify(safe)},muted:false,seed:1});send({type:'run',on:true,visit:'qa'})};f.src='/g/index.html';</script>`;
export async function open({w=412,h=915,dpr=2.625,mode='ai',safe={top:52,bottom:76,right:0},lang='zh',chrome=true,throttle=0,tier='hi'}={}){
  const b=await launch(); const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,isMobile:true,hasTouch:true,locale:lang==='zh'?'zh-CN':'en-US'});
  const page=await ctx.newPage(); const errors=[], external=[];
  page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{ if (m.type()==='error'&&!/favicon|404/.test(m.text())) errors.push(m.text()); });
  await ctx.route('**/*',async route=>{ const u=new URL(route.request().url()); if (u.hostname!=='qa.local'){ external.push(u.href); return route.abort(); }
    if (u.pathname==='/') return route.fulfill({contentType:'text/html; charset=utf-8',body:hostHtml(safe,mode)});
    const p=u.pathname.replace(/^\/g\//,''); try{ const body=readFileSync(join(ROOT,'taptap-play',decodeURIComponent(p))); const ct=p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'text/javascript; charset=utf-8':p.endsWith('.css')?'text/css':p.endsWith('.json')?'application/json':'application/octet-stream'; return route.fulfill({contentType:ct,body}); }catch{ return route.fulfill({status:404,body:''}); } });
  if (throttle){ const c=await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate',{rate:throttle}); }
  if (tier) await ctx.addInitScript(t=>{ window.__tier=t; },tier);
  await page.goto('http://qa.local/'); if (!chrome) await page.addStyleTag({content:'#t,#b{display:none}'});
  const frame=()=>page.frames()[1];
  await page.waitForFunction(()=>window.log.some(m=>m.type==='ready'),null,{timeout:90000});
  return { b, page, errors, external, frame, ev:(fn,a)=>frame().evaluate(fn,a), shot:n=>page.screenshot({path:join(out,n+'.png')}), send:m=>page.evaluate(m=>window.send(m),m) };
}
