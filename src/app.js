// Museum shell: collection, course sheet, sheets and persistence. The 3D stage lives in stage.js.
import { t, lang, setLang, cname, country } from './i18n.js';
import { save, persist, send, IN_FEED } from './store.js';
import { COURSES, BY, META, loadCourse, peek, makeHole, haversineKm } from './data.js';
import { paintThumb } from './thumbs.js';
import { Sound } from './audio.js';
import { drawScorecard, scoreLabel } from './scorecard.js';
import * as Stage from './stage.js';
import { runDemo, stopDemo, demoHole } from './demo.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const el=(tag,cls,txt)=>{ const e=document.createElement(tag); if (cls) e.className=cls; if (txt!=null) e.textContent=txt; return e; };
const qs=new URLSearchParams(location.search);
setLang(qs.get('lang')||save.lang||(/^zh/i.test(navigator.language||'zh')?'zh':'en')); Sound.muted=save.muted;
const TABS=['sig','all','cn','asia','europe','americas','oceania'];
const inTab=(c,tab)=>tab==='all'?true:tab==='sig'?c.sig_course:tab==='cn'?(c.cc==='cn'||c.cc==='hk'):c.region.toLowerCase()===tab;
let view='home', course=null, holeRef=null, token=0;

/* ---------- views ---------- */
function show(v){ view=v; document.body.dataset.mode=v; $('#home').hidden=v!=='home'; $('#course').hidden=v!=='course'; $('#stage').hidden=v!=='stage'; if (v!=='stage') $('#seal').hidden=true; }
let toastId;
function toast(msg){ const e=$('#toast'); e.textContent=msg; e.classList.add('on'); clearTimeout(toastId); toastId=setTimeout(()=>e.classList.remove('on'),2600); }
async function copy(url){
  try{ await navigator.clipboard.writeText(url); toast(t('copied',{u:url})); }
  catch{ const a=el('textarea'); a.value=url; document.body.append(a); a.select(); let ok=false; try{ ok=document.execCommand('copy'); }catch{} a.remove(); toast(t(ok?'copied':'copyFail',{u:url})); }
}
function aerial(host,url,cls,short){ host.textContent='';
  if (__TAPTAP__){ const b=el('button',cls,t(short?'aerialShort':'aerialCopy')); if (short) b.setAttribute('aria-label',t('aerialCopy')); b.addEventListener('click',()=>copy(url)); host.append(b); }
  else { const a=el('a',cls,t(short?'aerialShort':'aerial')); a.href=url; a.target='_blank'; a.rel='noopener noreferrer'; host.append(a); }
}

/* ---------- collection ---------- */
const thumbs=new IntersectionObserver(es=>{ for (const e of es) if (e.isIntersecting){ thumbs.unobserve(e.target); paintCard(e.target); } },{root:$('#scroll'),rootMargin:'60px'});
const queue=[]; let working=0;
function paintCard(cv){ queue.push(cv); pump(); }
async function pump(){ while (working<3 && queue.length){ const cv=queue.shift(); if (!cv.isConnected) continue; working++;
  (async()=>{ try{ const d=await loadCourse(cv.dataset.slug); paintThumb(cv,makeHole(cv.dataset.slug,d,+cv.dataset.n)); }catch{ /* offline: leave the velvet */ } finally{ working--; setTimeout(pump,0); } })(); } }
const bestOf=key=>{ const b=save.best[key]; return b?(b.champ||b.club):null; };
const sealedIn=c=>c.holes.reduce((n,_,i)=>n+(bestOf(c.slug+':'+(i+1))?1:0),0);
function card(c){
  const b=el('button','cardb'); b.dataset.slug=c.slug;
  const cv=el('canvas'); cv.width=170; cv.height=190; cv.dataset.slug=c.slug; cv.dataset.n=c.sig[0];
  const rail=el('span','rail');
  const mapped=c.q[0]+c.q[1], done=sealedIn(c);
  rail.append(el('b',null,cname(c)), el('span',null,country(c.cc)+' · '+(mapped?t('qc_full',{n:mapped}):t('qc_guided'))), el('span',done?'done':null,done?t('progress',{n:done}):t('par',{p:c.par})+' · '+c.yards+' '+t('yd')));
  b.append(cv,rail); b.setAttribute('aria-label',cname(c)); b.addEventListener('click',()=>openCourse(c.slug)); return b;
}
function renderTabs(){ const nav=$('#tabs'); nav.textContent=''; if (!COURSES.some(c=>inTab(c,save.tab))) save.tab='all'; for (const k of TABS.filter(k=>COURSES.some(c=>inTab(c,k)))){ const b=el('button',save.tab===k?'on':'',t('tab_'+k)+' '+COURSES.filter(c=>inTab(c,k)).length); b.dataset.tab=k; b.addEventListener('click',()=>{ save.tab=k; persist(); Sound.unlock(); Sound.play('tick'); renderTabs(); renderGrid(); $('#scroll').scrollTop=0; }); nav.append(b); } }
function renderGrid(){ const g=$('#grid'); g.textContent=''; thumbs.disconnect(); queue.length=0; for (const c of COURSES.filter(c=>inTab(c,save.tab))){ const k=card(c); g.append(k); thumbs.observe(k.querySelector('canvas')); } }
/* ---------- desk map with golden great-circle arcs ---------- */
function gc(a,b,k){ const R=Math.PI/180, v=c=>[Math.cos(c.lat*R)*Math.cos(c.lng*R), Math.cos(c.lat*R)*Math.sin(c.lng*R), Math.sin(c.lat*R)]; const p=v(a), q=v(b), w=Math.acos(Math.max(-1,Math.min(1,p[0]*q[0]+p[1]*q[1]+p[2]*q[2])))||1e-6;
  const s=Math.sin((1-k)*w)/Math.sin(w), e=Math.sin(k*w)/Math.sin(w), x=p[0]*s+q[0]*e, y=p[1]*s+q[1]*e, z=p[2]*s+q[2]*e; return { lat:Math.atan2(z,Math.hypot(x,y))/R, lng:Math.atan2(y,x)/R }; }
function route(){ const seen=[]; for (const k of save.order){ const c=BY[k.split(':')[0]]; if (c&&seen[seen.length-1]!==c) seen.push(c); }
  return seen.length>1?seen:['tpc-sawgrass','pebble-beach','st-andrews-old-course','hirono-golf-club','tpc-sawgrass'].map(s=>BY[s]); }
const routeKm=r=>r.slice(1).reduce((s,c,i)=>s+haversineKm(r[i],c),0);
function paintRoute(){
  const cv=$('#routec'), g=cv.getContext('2d'), W=cv.width, H=cv.height; g.clearRect(0,0,W,H);
  const X=l=>(l+180)/360*W, Y=a=>(75-a)/130*H;
  g.strokeStyle='rgba(197,162,93,.16)'; g.lineWidth=1; for (let l=-150;l<180;l+=30){ g.beginPath(); g.moveTo(X(l),0); g.lineTo(X(l),H); g.stroke(); } for (let a=-30;a<=60;a+=30){ g.beginPath(); g.moveTo(0,Y(a)); g.lineTo(W,Y(a)); g.stroke(); }
  g.fillStyle='#8fb08a'; for (const c of COURSES){ g.beginPath(); g.arc(X(c.lng),Y(c.lat),3,0,6.3); g.fill(); }
  const r=route(); g.strokeStyle='#E8CF8E'; g.lineWidth=2.5;
  for (let i=1;i<r.length;i++){ g.beginPath(); let px=null; for (let j=0;j<=40;j++){ const p=gc(r[i-1],r[i],j/40), x=X(p.lng), y=Y(p.lat); px===null||Math.abs(x-px)>W/2?g.moveTo(x,y):g.lineTo(x,y); px=x; } g.stroke(); }
  g.fillStyle='#FFE9B5'; for (const c of r){ g.beginPath(); g.arc(X(c.lng),Y(c.lat),5,0,6.3); g.fill(); }
  $('#routehint').textContent=t('routeHint',{c:COURSES.length,h:COURSES.length*18}); $('#routekm').textContent=t('routeKm',{k:Math.round(routeKm(r)).toLocaleString('en-US')});
}
function renderBar(){ const n=Object.keys(save.best).length; $('#progress').textContent=t('progress',{n}); $('#streak').textContent=t('streak',{n:save.streak}); $('#exportb').disabled=!n; $$('#modeseg button').forEach(b=>b.classList.toggle('on',b.dataset.mode===save.mode)); }
function home(){ token++; Stage.close(); show('home'); renderBar(); paintRoute(); const y=$('#scroll').scrollTop; renderGrid(); $('#scroll').scrollTop=y; }

/* ---------- course sheet ---------- */
function loading(on,fail){ const l=$('#loading'); l.hidden=!on; l.classList.toggle('fail',!!fail); $('#retryb').hidden=$('#loadclose').hidden=!fail; if (on) $('#loadmsg').textContent=fail?t('loadFail')+(location.protocol==='file:'?' · '+t('loadFile'):''):t('loading'); }
let retry=null;
async function withCourse(slug,fn){
  const my=++token; const have=peek(slug); if (have) return fn(have);
  loading(true);
  try{ const d=await loadCourse(slug); if (my!==token) return; loading(false); fn(d); }
  catch(e){ if (my!==token) return; retry=()=>withCourse(slug,fn); loading(true,true); }
}
const windDir=deg=>{ const z=['北','东北','东','东南','南','西南','西','西北'], e=['N','NE','E','SE','S','SW','W','NW']; return (lang==='zh'?z:e)[Math.round(deg/45)%8]; };
function openCourse(slug){ Sound.unlock(); Sound.play('slide'); withCourse(slug,data=>{ course={slug,data}; show('course'); renderCourse(); $('#cbody').scrollTop=0; }); }
function renderCourse(){
  if (!course) return; const c=BY[course.slug], d=course.data;
  $('#cname').textContent=cname(c);
  $('#cloc').textContent=[c.city&&lang==='en'?c.city:'',country(c.cc),Math.abs(c.lat).toFixed(2)+'°'+(c.lat>=0?'N':'S')+' '+Math.abs(c.lng).toFixed(2)+'°'+(c.lng>=0?'E':'W')].filter(Boolean).join(' · ');
  paintThumb($('#cthumb'),makeHole(c.slug,d,c.sig[0]));
  const mapped=c.q[0]+c.q[1]; $('#cbadge').textContent=(mapped?t('qc_full',{n:mapped}):t('qc_guided'))+' · '+t('par',{p:c.par})+' · '+c.yards+' '+t('yd');
  const ul=$('#cfacts'); ul.textContent='';
  const add=s=>ul.append(el('li',null,s));
  const arch=c.arch&&(c.arch[lang]||c.arch.en); if (arch) add(t('arch')+' · '+arch); if (c.year) add(t('opened')+' · '+c.year);
  if (c.tee) add(c.tee.name+(c.tee.cr?' · CR '+c.tee.cr+' / Slope '+c.tee.slope:''));
  if (c.elev) add(t('elevRange',{m:Math.round(c.elev.max-c.elev.min)}));
  if (c.wind) add(t('windTyp',{d:windDir(c.wind.fromDeg),s:Math.round(c.wind.mph),t:Math.round(c.wind.tempC),h:Math.round(c.wind.rh)}));
  $('#cblurb').textContent=(d.blurb&&d.blurb[lang])||'';
  const g=$('#holes'); g.textContent='';
  d.holes.forEach((h,i)=>{ const n=i+1, best=bestOf(c.slug+':'+n), sig=c.sig.includes(n);
    const b=el('button','holeb q'+h.q+(sig?' sig':'')); b.dataset.n=n;
    b.append(el('b',null,(sig?'★':'')+n), el('span',null,'P'+h.par+' · '+h.yards), el('i',null,best?t('best',{s:best.strokes}):t('q'+h.q)));
    b.setAttribute('aria-label',t('hole',{n})+' '+t('par',{p:h.par})+' '+h.yards+' '+t('yd')+' '+t('q'+h.q)+(sig?' '+t('sig'):''));
    b.addEventListener('click',()=>play(c.slug,n)); g.append(b); });
  aerial($('#caerial'),c.url,'btn ghost wide');
}

/* ---------- playing ---------- */
function play(slug,n){ Sound.unlock(); withCourse(slug,d=>{ course={slug,data:d}; holeRef={slug,n}; show('stage'); const hole=makeHole(slug,d,n);
  loading(true); setTimeout(()=>{ const ok=Stage.open(hole); loading(false); if (!ok){ show('course'); toast(t('webglFail')); return; } aerial($('#c-aerial'),hole.url,'chip link',true); aerial($('#seal-aerial'),hole.url,'btn ghost wide'); Stage.resize(); },30); }); }
Stage.setHooks({ onFinish(h,res){
  if (demoing) return { newBest:false };
  const b=save.best[h.key]||={}, prev=b[res.mode]; const newBest=!prev||res.strokes<prev.strokes||(res.strokes===prev.strokes&&res.iq>prev.iq);
  if (newBest) b[res.mode]=res; save.last[h.key]=res; save.order=save.order.filter(k=>k!==h.key); save.order.push(h.key); if (save.order.length>200) save.order.shift();
  save.streak=res.strokes<=h.par?save.streak+1:0; save.bestStreak=Math.max(save.bestStreak,save.streak); persist();
  return { newBest };
} });
function backToCourse(){ Stage.close(); if (course){ show('course'); renderCourse(); } else home(); }
function nextHole(){ const n=holeRef.n%18+1; $('#seal').hidden=true; play(holeRef.slug,n); }

/* ---------- sheets ---------- */
function openExport(){
  const keys=save.order.filter(k=>save.last[k]&&BY[k.split(':')[0]]).slice(-9); if (!keys.length) return;
  const rows=keys.map(k=>{ const [slug,n]=k.split(':'); return { course:BY[slug], n:+n, rec:BY[slug].holes[+n-1], res:save.last[k] }; });
  const url=drawScorecard(rows,routeKm(route())).toDataURL('image/png'); $('#png-img').src=url;
  if (__TAPTAP__){ } else { let a=$('#png-save'); if (a){ a.href=url; a.textContent=t('png_save'); } }
  $('#export').hidden=false;
}
function openAbout(){
  const c=META.cov; $('#about-cov').textContent=t('cov',{c:c.courses,h:c.holes,f:c.osm_full,p:c.osm_partial,g:c.metadata_guided});
  resetArmed=false; $('#resetb').textContent=t('reset'); $('#about').hidden=false;
}
let resetArmed=false;

/* ---------- wiring ---------- */
function applyLang(){
  document.documentElement.lang=lang==='zh'?'zh-CN':'en'; document.title=t('title');
  $$('[data-t]').forEach(e=>e.textContent=t(e.dataset.t)); $$('[data-a]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.a)));
  $('#png-img').alt=t('png_title'); $$('#soundb,#sound2b').forEach(b=>b.classList.toggle('off',save.muted));
  const s=$('#splash'); if (s) s.firstElementChild.textContent=t('title');
  renderTabs(); renderBar(); if (view==='home'&&window.__feed.mode!=='ai'){ paintRoute(); renderGrid(); } if (view==='course') renderCourse();
  if (view==='stage'){ Stage.labels(); Stage.hud(); const h=makeHole(holeRef.slug,course.data,holeRef.n); aerial($('#c-aerial'),h.url,'chip link',true); aerial($('#seal-aerial'),h.url,'btn ghost wide'); if (!$('#seal').hidden) Stage.openSeal(); Stage.resize(); }
}
const on=(sel,fn)=>$$(sel).forEach(e=>e.addEventListener('click',fn));
on('.langb',()=>{ save.lang=lang==='zh'?'en':'zh'; setLang(save.lang); persist(); applyLang(); });
on('#soundb,#sound2b',()=>{ save.muted=!save.muted; persist(); Sound.unlock(); Sound.setMuted(save.muted); $$('#soundb,#sound2b').forEach(b=>b.classList.toggle('off',save.muted)); });
on('#infob',openAbout);
on('#modeseg button',e=>{ save.mode=e.currentTarget.dataset.mode; persist(); Sound.unlock(); Sound.play('tick'); renderBar(); });
on('#exportb',openExport);
on('#cback',home);
on('#backb',backToCourse);
on('#returnb',backToCourse);
on('#nextb',nextHole);
on('#replayb',()=>{ $('#seal').hidden=true; play(holeRef.slug,holeRef.n); });
on('[data-close]',e=>{ e.currentTarget.closest('.sheet').hidden=true; });
on('#resetb',()=>{ if (!resetArmed){ resetArmed=true; $('#resetb').textContent=t('resetConfirm'); return; } save.best={}; save.last={}; save.order=[]; save.streak=0; persist(); resetArmed=false; $('#resetb').textContent=t('resetDone'); renderBar(); if (view==='home') home(); });
on('#retryb',()=>{ loading(false); retry?.(); });
on('#loadclose',()=>{ token++; loading(false); });
on('.strat',e=>Stage.setStrategy(e.currentTarget.dataset.s));
on('#club-prev',()=>Stage.stepClub(-1)); on('#club-next',()=>Stage.stepClub(1)); on('#bagb',()=>Stage.switchBag());
on('#aim-l,#putt-l',()=>Stage.nudge(-1)); on('#aim-r,#putt-r',()=>Stage.nudge(1));
$('#swingb').addEventListener('pointerdown',e=>{ e.preventDefault(); Stage.strike(); });
$('#swingb').addEventListener('click',e=>{ if (e.detail===0) Stage.strike(); });
addEventListener('keydown',e=>{ if (view!=='stage'||!$('#seal').hidden) return; if (e.key===' '&&e.target.tagName!=='BUTTON'){ e.preventDefault(); Stage.strike(); } else if (e.key==='ArrowLeft') Stage.nudge(-1); else if (e.key==='ArrowRight') Stage.nudge(1); });
addEventListener('resize',()=>{ if (view==='stage') Stage.resize(); });
/* ---------- TapTap Play feed: self-playing demo, takeover, heartbeat ---------- */
const feed=window.__feed;
let demoing=false, ready=false;
const snapshot=()=>{ const all=Object.values(save.best).map(b=>(b.champ||b.club||{}).iq||0); const best=all.length?Math.max(...all):0, score=demoing?0:(Stage.debug.state.result?.iq||0);
  return { score, best, personalScore:demoing?0:score, round:demoing?0:(holeRef?.n||1), over:false, label:t('title'), audio:Sound.ctx?Sound.ctx.state:'none' }; };
const report=type=>send(type,snapshot());
function markReady(){ if (ready) return; ready=true; requestAnimationFrame(()=>requestAnimationFrame(()=>{ $('#splash')?.remove(); report('ready'); })); }
/** put a hole on stage without the loading veil (the demo and takeover must not stall) */
async function stageHole(slug,n,opts){ const d=await loadCourse(slug); if (opts.stale?.()) return false; course={slug,data:d}; holeRef={slug,n}; show('stage'); const hole=makeHole(slug,d,n);
  if (!Stage.open(hole,opts)){ show('home'); paintRoute(); renderGrid(); return false; }
  aerial($('#c-aerial'),hole.url,'chip link',true); aerial($('#seal-aerial'),hole.url,'btn ghost wide'); Stage.resize(); return true; }
function startDemo(){
  demoing=true; token++; document.body.classList.add('demo'); $('#seal').hidden=$('#export').hidden=$('#about').hidden=true; loading(false);
  runDemo(async (slug,n)=>{ const ok=await stageHole(slug,n,{demo:true,stale:()=>!demoing}); markReady(); if (ok&&!feed.running) Stage.setPaused(true); return ok; });
}
/** a tap during the demo starts a fresh round on the hole being watched */
function takeover(){
  if (!demoing) return; demoing=false; stopDemo(); document.body.classList.remove('demo'); feed.mode='human';
  const [slug,n]=demoHole(); const c=course; if (c&&c.slug===slug){ const hole=makeHole(slug,c.data,n); Stage.open(hole,{takeover:true}); aerial($('#c-aerial'),hole.url,'chip link',true); Stage.resize(); } else stageHole(slug,n,{takeover:true});
  Sound.unlock(); course=null; report('state');   // "‹" from this round opens the 79-course drawer
}
$('#takeb').addEventListener('click',takeover);
// outside the feed there is no host to switch modes: any touch or key takes over
for (const n of ['pointerdown','keydown']) addEventListener(n,e=>{ if (demoing&&!feed.in){ e.preventDefault(); e.stopPropagation(); takeover(); } },true);
feed.on=d=>{
  if (d.safe||d.type==='safe'){ if (view==='stage') Stage.resize(); }
  if (d.type==='init'||d.type==='mode'){ const ai=feed.mode==='ai'; if (ai&&!demoing){ if (d.type==='mode') persist(); startDemo(); } else if (!ai&&demoing) takeover(); }
  if (d.type==='run'){ Stage.setPaused(!feed.running); if (Sound.ctx) (feed.running?Sound.ctx.resume():Sound.ctx.suspend()).catch(()=>{}); if (feed.running&&ready) report('state'); }
  if (d.type==='mute'||d.type==='init') Sound.setMuted(feed.muted||save.muted);
  if (d.type==='unlock') Sound.unlock();
  if (d.type==='restart'){ if (demoing) startDemo(); else if (view==='stage'&&holeRef) play(holeRef.slug,holeRef.n); }
};
addEventListener('pointerdown',()=>{ if (feed.in&&!demoing) send('activity'); },{passive:true});
setInterval(()=>{ if (ready&&feed.running) report('state'); },1000);

applyLang(); 
if (qs.get('mode')==='ai') feed.mode='ai';
if (feed.mode==='ai') startDemo();
else { show('home'); paintRoute(); $('#splash')?.remove(); markReady();
  const deep=(qs.get('hole')||'').split(':'); if (BY[deep[0]]) play(deep[0],Math.max(1,Math.min(18,+deep[1]||1))); }
window.__u18={ takeover, startDemo, get demo(){ return demoing; }, courses:COURSES, meta:META, home, openCourse, play, openExport, openAbout, save, get view(){ return view; }, get state(){ return Stage.debug.state; }, stage:Stage, debug:Stage.debug };
