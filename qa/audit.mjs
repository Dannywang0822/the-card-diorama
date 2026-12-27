// Overlap / clipping / hit-test audit: every visible control, 4 viewports x zh/en x every UI state.
// node qa/audit.mjs            -> audits the built TapTap bundle
// node qa/audit.mjs --v1 DIR   -> same generic checks on the v1 snapshot (before/after comparison)
import { serve, launch, ROOT } from './lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const v1=process.argv.includes('--v1')?process.argv[process.argv.indexOf('--v1')+1]:null;
const dir=process.argv.includes('--web')?ROOT:v1||join(ROOT,'taptap-play');
const tag=v1?'v1':process.argv.includes('--web')?'web':'taptap';
const VPS=[[320,568,2],[375,667,2],[390,844,3],[412,915,2.625],[1280,720,1],[844,390,3]];
const shots=join(ROOT,process.env.SHOTS||'screenshots/v4'); mkdirSync(shots,{recursive:true});
const s=await serve(dir), browser=await launch();
const HI=()=>{ window.__tier='hi'; };
const report={ tag, states:0, controls:0, clipped:[], overlaps:[], textOverlaps:[], occluded:[], small:[], smallFont:[], hOverflow:[], truncated:[], cjk:[], errors:[], external:[], topBar:[], chrome:[] };

function measure(){ // runs in the page
  const vis=e=>{ for (let n=e;n&&n.nodeType===1;n=n.parentElement){ const c=getComputedStyle(n); if (c.display==='none'||c.visibility==='hidden'||+c.opacity===0) return false; } const r=e.getBoundingClientRect(); return r.width>0.5&&r.height>0.5; };
  const open=s=>{ const e=document.querySelector(s); return e&&vis(e)?e:null; };
  const top=open('#loading')||open('#seal')||open('#export')||open('#about')||open('#achsheet')||open('#info');
  const layers=top?[top]:[...document.body.children].filter(e=>!['SCRIPT','STYLE','CANVAS'].includes(e.tagName)&&!['toast','splash'].includes(e.id)&&vis(e));
  const all=layers.flatMap(l=>[l,...l.querySelectorAll('*')]).filter(vis);
  const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.split(' ')[0]:''))+(e.dataset?.n?'['+e.dataset.n+']':e.dataset?.slug?'['+e.dataset.slug+']':e.dataset?.s?'['+e.dataset.s+']':e.dataset?.tab?'['+e.dataset.tab+']':'');
  const R=r=>({x0:r.left,y0:r.top,x1:r.right,y1:r.bottom});
  const scrollers=e=>{ const a=[]; for (let n=e.parentElement;n&&n!==document.body;n=n.parentElement){ const c=getComputedStyle(n); if (/(auto|scroll)/.test(c.overflowY+c.overflowX)) a.push(n); } return a; };
  const clipOf=e=>{ let c={x0:0,y0:0,x1:innerWidth,y1:innerHeight}; for (const n of scrollers(e)){ const r=n.getBoundingClientRect(); c={x0:Math.max(c.x0,r.left),y0:Math.max(c.y0,r.top),x1:Math.min(c.x1,r.right),y1:Math.min(c.y1,r.bottom)}; } return c; };
  const inter=(a,b)=>({x0:Math.max(a.x0,b.x0),y0:Math.max(a.y0,b.y0),x1:Math.min(a.x1,b.x1),y1:Math.min(a.y1,b.y1)});
  const area=r=>Math.max(0,r.x1-r.x0-1)*Math.max(0,r.y1-r.y0-1);
  const controls=all.filter(e=>e.matches('button,[role=button],a[href],select,input'));
  const texts=all.filter(e=>!e.closest('button,a')&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
  const out={controls:controls.length,clipped:[],overlaps:[],textOverlaps:[],occluded:[],small:[],smallFont:[],hOverflow:[],truncated:[]};
  const sc=[...new Set([...controls,...texts].flatMap(scrollers))];
  for (const f of [0,0.5,1]){ for (const n of sc) n.scrollTop=(n.scrollHeight-n.clientHeight)*f;
    const items=[...controls.map(e=>({e,c:1})),...texts.map(e=>({e,c:0}))].map(o=>({...o,r:inter(R(o.e.getBoundingClientRect()),clipOf(o.e))})).filter(o=>area(o.r)>0);
    for (let i=0;i<items.length;i++) for (let j=i+1;j<items.length;j++){ const a=items[i], b=items[j]; if (a.e.contains(b.e)||b.e.contains(a.e)) continue; if (area(inter(a.r,b.r))>2) (a.c&&b.c?out.overlaps:out.textOverlaps).push(name(a.e)+' x '+name(b.e)); } }
  for (const e of controls){ for (const n of sc) n.scrollTop=0; e.scrollIntoView({block:'nearest',inline:'nearest'});
    const r=R(e.getBoundingClientRect()), c=clipOf(e);
    if (r.x0<c.x0-0.6||r.y0<c.y0-0.6||r.x1>c.x1+0.6||r.y1>c.y1+0.6) out.clipped.push(name(e));
    if (!e.disabled){ const h=document.elementFromPoint((r.x0+r.x1)/2,(r.y0+r.y1)/2); if (!h||!(h===e||e.contains(h))) out.occluded.push(name(e)+' <- '+(h?name(h):'none')); }
    if (r.x1-r.x0<43.5||r.y1-r.y0<43.5) out.small.push(name(e)+' '+Math.round(r.x1-r.x0)+'x'+Math.round(r.y1-r.y0)); }
  for (const n of sc) n.scrollTop=0;
  for (const e of all){ if (![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())) continue; const c=getComputedStyle(e); if (parseFloat(c.fontSize)<11) out.smallFont.push(name(e)+' '+c.fontSize);
    if ((c.textOverflow==='ellipsis'&&e.scrollWidth>e.clientWidth+1)||(c.webkitLineClamp!=='none'&&e.scrollHeight>e.clientHeight+2)) out.truncated.push(name(e)); }
  if (document.documentElement.scrollWidth>innerWidth) out.hOverflow.push('document');
  for (const e of all){ const r=e.getBoundingClientRect(); if (r.right>innerWidth+0.6||r.left<-0.6) out.hOverflow.push(name(e)); else if (e.scrollWidth>e.clientWidth+1&&/(auto|scroll)/.test(getComputedStyle(e).overflowX)) out.hOverflow.push(name(e)+' scrolls-x'); }
  out.topBar=controls.filter(e=>!e.closest('#scroll,.scroll,.card')&&e.getBoundingClientRect().top<51.5).map(name);
  const ch=window.__chrome; out.chrome=[];
  if (ch) for (const e of controls){ const sc2=scrollers(e); for (const n of sc2) n.scrollTop=n.scrollHeight; e.scrollIntoView({block:'nearest'}); const r=inter(R(e.getBoundingClientRect()),clipOf(e)); if (r.y0<ch.top||r.y1>innerHeight-ch.bottom) out.chrome.push(name(e)+' '+Math.round(r.y0)+'-'+Math.round(r.y1)); for (const n of sc2) n.scrollTop=0; }
  return out;
}

const cjk=/[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
async function run([w,h,dpr],lang,safe,feed){
  const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,hasTouch:w<900,isMobile:w<900});
  if (process.env.TIER!=='soft') await ctx.addInitScript(HI); const page=await ctx.newPage(); const key=w+'x'+h+(safe?'-safe':'')+(feed?'-feed':'')+' '+lang;
  page.on('pageerror',e=>report.errors.push(key+' '+e.message)); page.on('console',m=>{ if (m.type()==='error'&&!/Failed to load resource/.test(m.text())) report.errors.push(key+' '+m.text().slice(0,160)); });
  page.on('request',q=>{ const u=q.url(); if (!u.startsWith(s.url)&&!u.startsWith('data:')&&!u.startsWith('blob:')) report.external.push(u.slice(0,120)); });
  await page.addInitScript(()=>{ window.__cjk=[]; const f=CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText=function(t,...a){ if (/[\u3400-\u9fff]/.test(t)) window.__cjk.push(String(t)); return f.call(this,t,...a); }; });
  if (!v1) await page.route('**/data/courses/royal-melbourne-golf-club.*',r=>r.abort());
  await page.goto(s.url+'?lang='+lang); await page.waitForFunction(()=>window.__u18,null,{timeout:60000});
  if (v1) await page.evaluate(()=>window.__u18.ready);
  if (safe) await page.evaluate(()=>{ const s=document.documentElement.style; s.setProperty('--safe-top','47px'); s.setProperty('--safe-bottom','34px'); });
  if (feed) await page.evaluate(()=>{ const s=document.documentElement.style; s.setProperty('--safe-top','108px'); s.setProperty('--safe-bottom','92px'); window.__chrome={top:104,bottom:90};
    const d=document.createElement('div'); d.innerHTML='<div style="position:fixed;left:0;right:0;top:0;height:108px;background:rgba(0,0,0,.6);z-index:99;pointer-events:none;color:#fff;font:15px sans-serif;padding:56px 14px">✕　❚❚　　推荐 发现 玩过</div><div style="position:fixed;left:38%;right:14px;bottom:40px;height:50px;border-radius:25px;background:rgba(20,20,22,.8);z-index:99;pointer-events:none;color:#fff;font:20px sans-serif;text-align:center;line-height:50px">♡　○　⚑　⇧　⌄</div>'; for (const c of [...d.children]){ c.dataset.chrome=1; document.documentElement.append(c); } });
  const nap=ms=>page.waitForTimeout(ms);
  const check=async (state,shot)=>{ if (process.env.LOG) console.log('  state',w,lang,state); await nap(350); const m=await page.evaluate(measure); report.states++; report.controls+=m.controls;
    for (const k of ['clipped','overlaps','textOverlaps','occluded','small','smallFont','hOverflow','truncated','chrome',...(tag==='taptap'?['topBar']:[])]) for (const x of new Set(m[k])) report[k].push(key+' '+state+': '+x);
    if (lang==='en'){ const txt=await page.evaluate(()=>[document.body.innerText,document.title,...[...document.querySelectorAll('[aria-label],img[alt]')].map(e=>e.getAttribute('aria-label')||e.alt),...window.__cjk].join('\n'));
      const bad=txt.split('\n').filter(x=>cjk.test(x)); if (bad.length) report.cjk.push(key+' '+state+': '+bad.slice(0,3).join(' | ')); }
    if (shot&&!safe&&!v1) await page.screenshot({path:join(shots,w+'-'+lang+'-'+(feed?'feed-':'')+state+'.png')}); };
  const u=(fn,arg)=>page.evaluate(fn,arg);
  const waitPhase=p=>page.waitForFunction(p=>{ const s=window.__u18.state; return p.includes(s.phase)&&!s.busy; },p,{timeout:90000,polling:200});
  if (v1){
    await check('home'); await u(()=>window.__u18.enter('sawgrass')); await nap(4000); await check('blind');
    await u(()=>window.__u18.swing(0.5)); await nap(1200); await check('flight'); await page.waitForFunction(()=>['putt','swing','done'].includes(window.__u18.state.phase)&&!window.__u18.state.busy,null,{timeout:90000,polling:300}); await check('after-shot');
    if (await u(()=>window.__u18.state.phase==='putt')){ await u(()=>window.__u18.putt(0.5)); }
    for (let i=0;i<8;i++){ const st=await u(()=>window.__u18.state); if (st.phase==='done') break; if (st.phase==='swing'&&!st.busy) await u(()=>window.__u18.swing(0.5)); if (st.phase==='putt'&&!st.busy) await u(()=>window.__u18.putt(0.5)); await nap(5000); }
    await page.waitForSelector('#seal',{state:'visible',timeout:30000}).then(()=>check('seal')).catch(()=>{});
    await u(()=>{ document.querySelector('#seal').hidden=true; window.__u18.leave&&window.__u18.leave(); }); await nap(1500); await u(()=>window.__u18.openExport()); await check('scorecard');
    await ctx.close(); return;
  }
  await check('home',1);
  for (const tab of ['all','cn','europe']){ await page.click('#tabs button[data-tab='+tab+']'); await nap(900); await check('home-'+tab,tab==='cn'); }
  await page.click('#infob'); await check('about',1); await page.click('#about [data-close]');
  await page.click('#achb'); await check('achievements',1); await page.evaluate(()=>{ document.querySelector('#achsheet .card').scrollTop=9999; }); await check('achievements-bottom'); await page.click('#achclose');
  await u(()=>window.__u18.openCourse('st-andrews-old-course')); await check('course',1);
  await u(()=>window.__u18.openCourse('the-clearwater-bay-golf-country-club')); await nap(500); await check('course-china',1);
  // loading failure with retry
  await u(()=>window.__u18.openCourse('royal-melbourne-golf-club')); await nap(800); await check('load-fail'); await page.click('#loadclose'); await page.unroute('**/data/courses/royal-melbourne-golf-club.*');
  await u(()=>window.__u18.play('tpc-sawgrass',17)); await waitPhase(['swing']); await nap(1500); await check('blind',1);
  await page.click('#aim-l'); await page.click('#club-prev'); if (await page.isVisible('.strat[data-s=attack]')) await page.click('.strat[data-s=attack]'); await check('blind-aim'); /* v20: the strategy row is hidden on the human first shot and returns after the first strike */
  await u(()=>window.__u18.stage.strike(0.62)); await nap(900); await check('flight',1);
  await waitPhase(['swing','putt','done']);
  await u(()=>window.__u18.play('pebble-beach',7)); await waitPhase(['swing']); await nap(800);
  await u(()=>{ const d=window.__u18.debug, p=d.pin(); d.place(p[0]+28,p[1]+22); }); await check('approach',1);
  await u(()=>window.__u18.debug.toGreen(6)); await nap(2500); await check('putting',1);
  await page.click('#putt-l'); await page.click('#putt-l'); await check('putting-aim');
  for (let i=0;i<6;i++){ const st=await u(()=>window.__u18.state); if (st.phase==='done') break; const p=await u(()=>window.__u18.debug.solvePutt()); await u(p=>window.__u18.stage.strike(p),p); await waitPhase(['putt','done']); }
  await page.waitForSelector('#seal',{state:'visible',timeout:60000}); await nap(700); await check('seal',1);
  await page.waitForFunction(()=>document.querySelector('#achtoast').classList.contains('on'),null,{timeout:8000}).catch(()=>report.errors.push(key+' no achievement toast after sealing'));
  await nap(500); await check('ach-toast',1);
  const achN=await u(()=>Object.keys(window.__u18.save.ach||{}).length); if (!achN) report.errors.push(key+' no achievement unlocked after sealing');
  await page.click('#returnb'); await nap(500); await check('course-after');
  await page.click('#cback'); await nap(600); await page.click('#tabs button[data-tab=sig]'); await nap(600); await check('home-after',1);
  await page.click('#exportb'); await nap(600); await check('scorecard',1); await page.click('#export [data-close]');
  await ctx.close();
}
const only=process.env.VP;
for (const vp of VPS) for (const lang of ['zh','en']){ if (only&&!only.split(',').includes(String(vp[0]))) continue; try{ await run(vp,lang); }catch(e){ report.errors.push(vp[0]+' '+lang+' run: '+e.message.split('\n').slice(0,12).join(' / ')); } console.log('done',vp[0],lang); }
if (!v1&&!only) for (const lang of ['zh','en']) for (const vp of [VPS[1],VPS[2]]){ try{ await run(vp,lang,true); }catch(e){ report.errors.push('safe '+vp[0]+' '+lang+': '+e.message.split('\n')[0]); } console.log('done safe',vp[0],lang); }
if (!v1&&!only) for (const lang of ['zh','en']) for (const vp of [VPS[1],VPS[2],VPS[3]]){ try{ await run(vp,lang,false,true); }catch(e){ report.errors.push('feed '+vp[0]+' '+lang+': '+e.message.split('\n')[0]); } console.log('done feed',vp[0],lang); }
await browser.close(); s.close();
report.external=[...new Set(report.external)];
writeFileSync(join(ROOT,'qa/audit-'+tag+'.json'),JSON.stringify(report,null,1));
const sum=Object.fromEntries(Object.entries(report).map(([k,v])=>[k,Array.isArray(v)?v.length:v])); console.log(JSON.stringify(sum));
for (const [k,v] of Object.entries(report)) if (Array.isArray(v)&&v.length) console.log(k, [...new Set(v.map(x=>x.replace(/^\S+ \S+ /,'')))].slice(0,14));
