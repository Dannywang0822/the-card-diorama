// Museum shell: collection, course sheet, sheets and persistence. The 3D stage lives in stage.js.
import { t, lang, setLang, cname, country } from './i18n.js';
import { save, persist, send, IN_FEED } from './store.js';
import { COURSES, BY, META, loadCourse, peek, makeHole, haversineKm } from './data.js';
import { paintThumb } from './thumbs.js';
import { Sound } from './audio.js';
import { drawScorecard, scoreLabel } from './scorecard.js';
import * as Stage from './stage.js';
import { runDemo, stopDemo, demoHole } from './demo.js';
import { landRings, CITIES } from './world.js';
import * as Ach from './achieve.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const el=(tag,cls,txt)=>{ const e=document.createElement(tag); if (cls) e.className=cls; if (txt!=null) e.textContent=txt; return e; };
const qs=new URLSearchParams(location.search);
setLang(qs.get('lang')||save.lang||(/^zh/i.test(navigator.language||'zh')?'zh':'en')); Sound.muted=save.muted;
const TABS=['sig','all','cn','asia','europe','americas','oceania'];
const FEATURED=[['pebble-beach',7],['tpc-sawgrass',17],['st-andrews-old-course',17],['augusta-national-gc',12],['cypress-point',16],['the-clearwater-bay-golf-country-club',3],['hirono-golf-club',15],['royal-county-down-golf-course',9],['royal-melbourne-golf-club',5],['cape-kidnappers-golf-course',15]].filter(([s])=>BY[s]);
let featIdx=Math.floor(Date.now()/86400000)%Math.max(1,FEATURED.length);
let tour=null;
function tourStops(base){ const N=FEATURED.length; if (!N) return []; const step=Math.max(1,Math.floor(N/3)); return [0,1,2].map(i=>FEATURED[(base+i*step)%N]); }
function startTour(base=featIdx){ const stops=tourStops(base); if (!stops.length) return; tour={ stops, idx:0, scores:[] }; const [slug,n]=stops[0]; play(slug,n,true); }
const SHORT_EN={'pebble-beach':'Pebble Beach','tpc-sawgrass':'Sawgrass','st-andrews-old-course':'St Andrews','augusta-national-gc':'Augusta','cypress-point':'Cypress Pt','the-clearwater-bay-golf-country-club':'Clearwater','hirono-golf-club':'Hirono','royal-county-down-golf-course':'County Down','royal-melbourne-golf-club':'Melbourne','cape-kidnappers-golf-course':'Kidnappers'};
const SHORT_ZH={'pebble-beach':'圆石滩','tpc-sawgrass':'锯齿草','st-andrews-old-course':'圣安德鲁斯','augusta-national-gc':'奥古斯塔','cypress-point':'柏树点','the-clearwater-bay-golf-country-club':'清水湾','hirono-golf-club':'广野','royal-county-down-golf-course':'唐郡','royal-melbourne-golf-club':'墨尔本','cape-kidnappers-golf-course':'拐子角'};
function shortCourse(c){ if (!c) return ''; return (lang==='en'?SHORT_EN[c.slug]:SHORT_ZH[c.slug])||cname(c).split(' ').slice(0,2).join(' '); }
function tourInfo(){
  if (!tour||demoing) return null;
  const played=tour.scores.filter(Boolean);
  const strokes=played.reduce((a,v)=>a+v.s,0), par=played.reduce((a,v)=>a+v.p,0);
  const done=tour.idx>=tour.stops.length-1&&!!tour.scores[tour.idx];
  const nxt=!done?tour.stops[tour.idx+1]:null;
  const stops=tour.stops.map(([s,n],i)=>({ slug:s, n, score:tour.scores[i]||null }));
  return { idx:tour.idx, total:tour.stops.length, played:played.length, strokes, diff:strokes-par, done, stops, nextCourse:nxt?BY[nxt[0]]:null, nextName:nxt?shortCourse(BY[nxt[0]]):'', nextHole:nxt?nxt[1]:0 };
}
function localDay(offset=0){ const d=new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()+offset); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function tourDayState(){
  const log=save.tourDays||{};
  const doneToday=log.last===localDay();
  const alive=doneToday||log.last===localDay(-1);
  return { doneToday, streak:alive?(log.streak||0):0 };
}
function recordTourDay(){
  const today=localDay(), log=save.tourDays||{ last:'', streak:0, best:0 };
  if (log.last===today){ save.tourDays=log; return log; }
  log.streak=log.last===localDay(-1)?(log.streak||0)+1:1;
  log.last=today; log.best=Math.max(log.best||0, log.streak);
  save.tourDays=log; persist(); return log;
}
function beginTourOn(slug,n){
  const i=FEATURED.findIndex(([s,hn])=>s===slug&&hn===n);
  let stops;
  if (i>=0) stops=tourStops(i);
  else stops=[[slug,n],...tourStops(featIdx).filter(([s,hn])=>!(s===slug&&hn===n))].slice(0,3);
  tour={ stops, idx:0, scores:[] };
}
function renderQuickPlay(){
  const box=$('#quickplay'); if (!box||!FEATURED.length) return;
  const stops=tourStops(featIdx);
  $('#qp-title').textContent=stops.map(([s,n])=>shortCourse(BY[s])+' #'+n).join(' → ');
  const day=tourDayState();
  $('#qp-meta').textContent=day.doneToday?t('tourMetaDone',{n:Math.max(1,day.streak)}):day.streak?t('tourMetaStreak',{n:day.streak}):t('qpTourMeta');
  box.classList.toggle('done',day.doneToday);
}
const inTab=(c,tab)=>tab==='all'?true:tab==='sig'?c.sig_course:tab==='cn'?(c.cc==='cn'||c.cc==='hk'):c.region.toLowerCase()===tab;
let view='home', course=null, holeRef=null, token=0;

/* ---------- views ---------- */
function show(v){ view=v; document.body.dataset.mode=v; $('#home').hidden=v!=='home'; $('#course').hidden=v!=='course'; $('#stage').hidden=v!=='stage'; if (v!=='stage') $('#seal').hidden=true; }
let toastId;
function toast(msg){ const e=$('#toast'); e.textContent=msg; e.classList.add('on'); clearTimeout(toastId); toastId=setTimeout(()=>e.classList.remove('on'),2600); }
async function copy(url){
  try{ if (window.self!==window.top||!navigator.clipboard?.writeText) throw 0; await navigator.clipboard.writeText(url); toast(t('copied',{u:url})); }
  catch{ const a=el('textarea'); a.value=url; document.body.append(a); a.select(); let ok=false; try{ ok=document.execCommand('copy'); }catch{} a.remove(); toast(t(ok?'copied':'copyFail',{u:url})); }
}
function aerial(host,url,cls,short){ host.textContent='';
  if (__TAPTAP__||!url){ host.hidden=true; return; }
  host.hidden=false;
  const a=el('a',cls,t(short?'aerialShort':'aerial')); a.href=url; a.target='_blank'; a.rel='noopener noreferrer'; host.append(a);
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
let arcs=[];
function paintRoute(){
  const cv=$('#routec'), box=cv.getBoundingClientRect(); if (box.width<2||box.height<2) return;
  const dpr=Math.min(2,window.devicePixelRatio||1), W=Math.round(box.width*dpr), H=Math.round(box.height*dpr);
  if (cv.width!==W||cv.height!==H){ cv.width=W; cv.height=H; }
  const g=cv.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0); const w=box.width, h=box.height; g.clearRect(0,0,w,h);
  const X=l=>(l+180)/360*w, Y=a=>(75-a)/130*h;
  // continents and major islands: faint sage land, hairline brass coast, Caspian Sea cut out
  g.beginPath(); for (const ring of landRings()){ ring.pts.forEach((p,i)=>{ const x=X(p[0]), y=Y(p[1]); i?g.lineTo(x,y):g.moveTo(x,y); }); g.closePath(); }
  g.fillStyle='rgba(143,176,138,.17)'; g.fill('evenodd');
  g.strokeStyle='rgba(197,162,93,.42)'; g.lineWidth=Math.max(0.6,Math.min(1,w/720)); g.lineJoin='round'; g.stroke();
  g.strokeStyle='rgba(197,162,93,.10)'; g.lineWidth=1; for (let l=-150;l<180;l+=30){ g.beginPath(); g.moveTo(X(l),0); g.lineTo(X(l),h); g.stroke(); } for (let a=-30;a<=60;a+=30){ g.beginPath(); g.moveTo(0,Y(a)); g.lineTo(w,Y(a)); g.stroke(); }
  // city anchors: tiny hollow brass markers
  const tier=w>=470?3:w>=330?2:1, cities=CITIES.filter(c=>c.tier<=tier).sort((a,b)=>a.tier-b.tier);
  g.strokeStyle='rgba(232,207,142,.8)'; g.lineWidth=1; for (const c of cities){ g.beginPath(); g.arc(X(c.lng),Y(c.lat),2.6,0,6.3); g.stroke(); }
  g.fillStyle='#9DBE96'; for (const c of COURSES){ g.beginPath(); g.arc(X(c.lng),Y(c.lat),2.6,0,6.3); g.fill(); }
  const r=route(); g.strokeStyle='#E8CF8E'; g.lineWidth=2.2; arcs=[];
  for (let i=1;i<r.length;i++){ g.beginPath(); let px=null, seg=[]; for (let j=0;j<=40;j++){ const p=gc(r[i-1],r[i],j/40), x=X(p.lng), y=Y(p.lat);
      if (px===null||Math.abs(x-px)>w/2){ g.moveTo(x,y); if (seg.length>1) arcs.push(seg); seg=[]; } else g.lineTo(x,y); seg.push([x,y]); px=x; } g.stroke(); if (seg.length>1) arcs.push(seg); }
  g.fillStyle='#FFE9B5'; for (const c of r){ g.beginPath(); g.arc(X(c.lng),Y(c.lat),4.4,0,6.3); g.fill(); }
  $('#routehint').textContent=t('routeHint',{c:COURSES.length,h:COURSES.length*18}); $('#routekm').textContent=t('routeKm',{k:Math.round(routeKm(r)).toLocaleString('en-US')});
  placeCityLabels(cities,w,h,X,Y);
}
/** DOM labels (crisp, >=11 px) placed greedily so they never cover each other, dots, arcs or the map edge */
function placeCityLabels(cities,w,h,X,Y){
  const host=$('#maplabels'); host.textContent='';
  const dots=[...COURSES.map(c=>[X(c.lng),Y(c.lat),4.2]),...route().map(c=>[X(c.lng),Y(c.lat),6]),...CITIES.map(c=>[X(c.lng),Y(c.lat),4])];
  const placed=[];
  const hitRect=(a,b)=>a.x0<b.x1&&b.x0<a.x1&&a.y0<b.y1&&b.y0<a.y1;
  const dotHit=(R,d)=>d[0]>R.x0-d[2]&&d[0]<R.x1+d[2]&&d[1]>R.y0-d[2]&&d[1]<R.y1+d[2];
  const arcHit=R=>{ for (const seg of arcs) for (const [x,y] of seg) if (x>R.x0-2&&x<R.x1+2&&y>R.y0-2&&y<R.y1+2) return true; return false; };
  for (const c of cities){
    const s=el('span',null,lang==='zh'?c.zh:c.en); host.append(s);
    const lw=s.offsetWidth, lh=s.offsetHeight, mx=X(c.lng), my=Y(c.lat), gap=5;
    const cands=[];   // rings of offsets around the marker, nearest first: right, left, below, above, then diagonals
    for (let d=gap; d<=22; d+=2){ cands.push([d,-lh/2],[-(lw+d),-lh/2],[-lw/2,lh*0+d],[-lw/2,-(lh+d)],[d,d*.7],[-(lw+d),d*.7],[d,-(lh+d*.7)],[-(lw+d),-(lh+d*.7)],
      [0,d],[-lw,d],[0,-(lh+d)],[-lw,-(lh+d)],[d,lh*.35],[-(lw+d),lh*.35],[d,-(lh+lh*.35)],[-(lw+d),-(lh+lh*.35)]); }
    cands.sort((u,v)=>Math.hypot(u[0]+lw/2,u[1]+lh/2)-Math.hypot(v[0]+lw/2,v[1]+lh/2));
    let best=null;
    for (const [dx,dy] of cands){ const R={x0:mx+dx,y0:my+dy,x1:mx+dx+lw,y1:my+dy+lh};
      if (R.x0<2||R.y0<1||R.x1>w-2||R.y1>h-1) continue;
      const gx=Math.max(R.x0-mx,0,mx-R.x1), gy=Math.max(R.y0-my,0,my-R.y1); if (Math.hypot(gx,gy)>18) continue;   // stay tied to its own marker
      const pad={x0:R.x0-3,y0:R.y0-2,x1:R.x1+3,y1:R.y1+2};
      if (placed.some(p=>hitRect(pad,p))) continue;
      if (dots.some(d=>dotHit(R,d))) continue;
      if (arcHit(R)) continue;
      best=R; break; }
    if (!best){ s.remove(); continue; }
    s.style.left=best.x0.toFixed(1)+'px'; s.style.top=best.y0.toFixed(1)+'px'; placed.push(best);
  }
  host.dataset.placed=String(placed.length);
}
let routeRO=null;
function watchRoute(){ if (routeRO||typeof ResizeObserver==='undefined') return; routeRO=new ResizeObserver(()=>{ if (view==='home'&&!demoing) paintRoute(); }); routeRO.observe($('#routec')); }
function renderBar(){ const n=Object.keys(save.best).length; $('#progress').textContent=t('progress',{n}); $('#streak').textContent=t('streak',{n:save.streak}); $('#exportb').disabled=!n; $$('#modeseg button').forEach(b=>b.classList.toggle('on',b.dataset.mode===save.mode)); }
function home(){ hideAchToast(); token++; Stage.close(); show('home'); renderBar(); renderQuickPlay(); paintRoute(); const y=$('#scroll').scrollTop; renderGrid(); $('#scroll').scrollTop=y; }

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
function openCourse(slug){ hideAchToast(); Sound.unlock(); Sound.play('slide'); withCourse(slug,data=>{ course={slug,data}; show('course'); renderCourse(); $('#cbody').scrollTop=0; }); }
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
function play(slug,n,keepTour=false){ if (!keepTour) tour=null; Sound.unlock(); withCourse(slug,d=>{ course={slug,data:d}; holeRef={slug,n}; show('stage'); const hole=makeHole(slug,d,n);
  loading(true); setTimeout(async ()=>{ const ok=await Stage.open(hole).catch(e=>{ console.warn('stage open failed',e); return false; }); loading(false); if (!ok){ show('course'); toast(t('webglFail')); return; } aerial($('#c-aerial'),hole.url,'chip link',true); aerial($('#seal-aerial'),hole.url,'btn ghost wide'); Stage.resize(); },30); }); }
Stage.setHooks({ tourInfo, tourDay:tourDayState, onFinish(h,res){
  if (demoing) return { newBest:false };
  if (tour&&tour.stops[tour.idx]?.[0]===h.slug&&tour.stops[tour.idx]?.[1]===h.n){ tour.scores[tour.idx]={ s:res.strokes, p:h.par }; if (tour.idx>=tour.stops.length-1) recordTourDay(); }
  const b=save.best[h.key]||={}, prev=b[res.mode]; const prevBest=prev?{ strokes:prev.strokes, iq:prev.iq }:null;
  const newBest=!prev||res.strokes<prev.strokes||(res.strokes===prev.strokes&&res.iq>prev.iq);
  if (newBest) b[res.mode]=res; save.last[h.key]=res; save.order=save.order.filter(k=>k!==h.key); save.order.push(h.key); if (save.order.length>200) save.order.shift();
  save.streak=res.strokes<=h.par?save.streak+1:0; save.bestStreak=Math.max(save.bestStreak,save.streak); persist();
  if (tour&&tour.idx<tour.stops.length-1){ const ns=tour.stops[tour.idx+1]?.[0]; if (ns&&!peek(ns)) loadCourse(ns).catch(()=>{}); }
  const fresh=Ach.evaluate(h,res); if (fresh.length) queueAchToast(fresh,2200);
  Ach.submitScores(res.iq,save.bestStreak); send('round',{ score:Math.max(0,Math.round(res.iq||0)) }); report('state');
  return { newBest, prevBest, best:b[res.mode], streak:save.streak, bestStreak:save.bestStreak, boards:Ach.platformBoards() };
} });
function backToCourse(){ hideAchToast(); Stage.close(); if (course){ show('course'); renderCourse(); } else home(); }
function nextHole(){ hideAchToast(); $('#seal').hidden=true; if (tour){ if (tour.idx<tour.stops.length-1){ tour.idx++; const [s,n]=tour.stops[tour.idx]; return play(s,n,true); } featIdx=(featIdx+1)%FEATURED.length; renderQuickPlay(); return startTour(featIdx); } const n=holeRef.n%18+1; play(holeRef.slug,n); }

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

/* ---------- achievements: brass & wax-seal drawer and unlock toast ---------- */
const ACH_GLYPH={
  'first-veil':'<path d="M4 17h16M6.5 17a5.5 5.5 0 0 1 11 0"/><path d="M12 4v3M6.2 6.6l1.8 2M17.8 6.6L16 8.6"/>',
  'birdie-seal':'<path d="M5 18c3-1 4-4 4-7 2 1 4 1 6 0l3 2-3 1c0 3-2 5-5 5z"/><circle cx="10.5" cy="8" r=".6"/>',
  'eagle-crest':'<path d="M12 5c-2 2-5 2-8 1 1 4 3 6 6 6l-2 4 4-2 4 2-2-4c3 0 5-2 6-6-3 1-6 1-8-1z"/>',
  'silk-green':'<circle cx="12" cy="15" r="3.2"/><path d="M12 15V4l6 2-6 2"/>',
  'champ-nerve':'<path d="M8 4h8v4a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 3M16 6h3a3 3 0 0 1-3 3M12 12v4M9 19h6M10 16h4"/>',
  'globe-trotter':'<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c3 3 3 13 0 16M12 4c-3 3-3 13 0 16"/>',
  'collector-five':'<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 12.5l2 2 4-4.5"/>',
  'collector-18':'<path d="M4 8l8-4 8 4-8 4z"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4"/>',
  'long-haul':'<path d="M3 16c5-9 13-9 18 0"/><path d="M17 11l4 5-6 1"/><circle cx="3.5" cy="16.5" r="1.2"/>',
  'china-heritage':'<path d="M4 9l8-5 8 5z"/><path d="M6 9v8M10 9v8M14 9v8M18 9v8M4 19h16"/>',
};
const achIcon=id=>'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ACH_GLYPH[id]||'')+'</svg>';
const fmtN=n=>Math.round(n).toLocaleString('en-US');
function renderAch(){
  const done=Ach.unlockedCount(), total=Ach.ACH.length;
  $('#ach-count').textContent=t('achCount',{n:done,t:total});
  $('#ach-fill').style.width=(done*100/total).toFixed(1)+'%';
  const ul=$('#achlist'); ul.textContent='';
  for (const a of Ach.ACH){ const on=Ach.isUnlocked(a.id), li=el('li','achitem'+(on?' on':'')); li.dataset.id=a.id;
    const ic=el('span','achico'); ic.innerHTML=achIcon(a.id);
    const mid=el('div','achmid'); mid.append(el('b',null,t('ach_'+a.id)), el('span',null,t('achg_'+a.id)));
    const tgt=Ach.targetOf(a);
    if (!on&&tgt>1){ const cur=Math.min(tgt,Ach.progress(a.id)), bar=el('div','achmini'), fill=el('i'); fill.style.width=(cur*100/tgt).toFixed(1)+'%'; bar.append(fill);
      mid.append(bar, el('small',null,t('achProg',{n:fmtN(cur),t:fmtN(tgt)}))); }
    const st=el('span','achstat',on?'✓':'·'); st.setAttribute('aria-label',t(on?'achUnlocked':'achLocked'));
    li.append(ic,mid,st); ul.append(li); }
  $('#achplat').hidden=!Ach.platformAchievements();
  $('#boardplat').hidden=!Ach.platformBoards();
}
function openAch(){ hideAchToast(); Sound.unlock(); Sound.play('tick'); renderAch(); $('#achsheet').hidden=false; $('#achsheet .card').scrollTop=0; }
// choose the toast spot with the least overlap against visible controls, chips and seal-card text/buttons
function placeAchToast(){
  const e=document.querySelector('#achtoast'); const W=innerWidth, H=innerHeight;
  const vis=n=>{ for (let x=n;x&&x.nodeType===1;x=x.parentElement){ const c=getComputedStyle(x); if (c.display==='none'||c.visibility==='hidden'||+c.opacity===0) return false; } return true; };
  const obs=[];
  for (const n of document.querySelectorAll('button,a[href],.chip,#status,h1,h2,.brand p,#tabs button,#maplabels span,figcaption span,.stat span')){ if (n.closest('#achtoast')||!vis(n)) continue; const r=n.getBoundingClientRect(); if (r.width<1||r.bottom<0||r.top>H) continue;
    // a control hidden behind an opaque sheet does not count
    const sheet=[...document.querySelectorAll('.sheet')].filter(vis).pop(); if (sheet && !sheet.contains(n)) continue;
    obs.push(r); }
  for (const sheet of [...document.querySelectorAll('.sheet')].filter(vis)) for (const n of sheet.querySelectorAll('h2,p,canvas,img,.stats,li')){ if (!vis(n)) continue; const r=n.getBoundingClientRect(); if (r.width>1) obs.push(r); }
  const anc=document.querySelector('#playAnchor')?.getBoundingClientRect();
  const safeTop=anc?Math.max(4,Math.ceil(anc.top)+4):4, safeBot=anc?Math.min(H-4,Math.floor(anc.bottom)-4):H-4;
  const r0=e.getBoundingClientRect(), tw=r0.width, th=r0.height;
  let best=null;
  for (let top=safeTop; top+th<=safeBot; top+=4){ let cost=0;
    for (const o of obs){ const ix=Math.min(W/2+tw/2,o.right)-Math.max(W/2-tw/2,o.left), iy=Math.min(top+th,o.bottom+3)-Math.max(top,o.top-3); if (ix>0&&iy>0) cost+=ix*iy; }
    const score=cost*1000+top;   // ties: prefer higher
    if (!best||score<best.score) best={ top, cost, score }; }
  return best;
}
const achQueue=[]; let achBusy=false, achTimer=null;
function queueAchToast(ids,delay=0){ if (demoing) return; achQueue.push(...ids); setTimeout(nextAchToast,delay); }
function nextAchToast(){
  if (achBusy||!achQueue.length) return; if (demoing){ achQueue.length=0; return; }
  achBusy=true; const id=achQueue.shift(), e=$('#achtoast');
  e.textContent=''; const ic=el('span','achico'); ic.innerHTML=achIcon(id);
  const tx=el('div','achtx'); tx.append(el('small',null,t('achUnlockedKicker')), el('b',null,t('ach_'+id)), el('span',null,t('achg_'+id)));
  e.append(ic,tx); e.classList.add('on'); const spot=placeAchToast(); if (spot) e.style.top=spot.top+'px'; Sound.play('stamp');
  clearTimeout(achTimer); achTimer=setTimeout(()=>{ e.classList.remove('on'); setTimeout(()=>{ achBusy=false; nextAchToast(); },380); },3400);
}
function hideAchToast(){ clearTimeout(achTimer); achQueue.length=0; achBusy=false; $('#achtoast').classList.remove('on'); }
Ach.setSyncHandler(()=>{ if (!$('#achsheet').hidden) renderAch(); });

/* ---------- wiring ---------- */
function applyLang(){
  document.documentElement.lang=lang==='zh'?'zh-CN':'en'; document.title=t('title');
  $$('[data-t]').forEach(e=>e.textContent=t(e.dataset.t)); $$('[data-a]').forEach(e=>e.setAttribute('aria-label',t(e.dataset.a)));
  $('#png-img').alt=t('png_title'); $$('#soundb,#sound2b').forEach(b=>b.classList.toggle('off',save.muted));
  const s=$('#splash'); if (s){ s.firstElementChild.textContent=t('title'); const sub=s.querySelector('span'); if (sub) sub.hidden = t('title')==='UNVEIL 18'; }
  renderTabs(); renderBar(); renderQuickPlay(); if (view==='home'&&window.__feed.mode!=='ai'){ paintRoute(); renderGrid(); } if (view==='course') renderCourse();
  if (!$('#achsheet').hidden) renderAch();
  if (view==='stage'){ Stage.labels(); Stage.hud(); if (!course) return; const h=makeHole(holeRef.slug,course.data,holeRef.n); aerial($('#c-aerial'),h.url,'chip link',true); aerial($('#seal-aerial'),h.url,'btn ghost wide'); if (!$('#seal').hidden) Stage.openSeal(); Stage.resize(); }
}
const on=(sel,fn)=>$$(sel).forEach(e=>e.addEventListener('click',fn));
on('.langb',()=>{ save.lang=lang==='zh'?'en':'zh'; setLang(save.lang); persist(); applyLang(); });
on('#soundb,#sound2b',()=>{ save.muted=!save.muted; persist(); Sound.unlock(); Sound.setMuted(save.muted); $$('#soundb,#sound2b').forEach(b=>b.classList.toggle('off',save.muted)); });
on('#infob',openAbout);
on('#achb',openAch);
on('#achplat',()=>{ Ach.openPlatformAchievements(); });
on('#boardplat',()=>{ Ach.openPlatformBoards(); });
on('#qpgo',()=>{ startTour(featIdx); });
on('#qpshuf',()=>{ if (!FEATURED.length) return; Sound.unlock(); Sound.play('tick'); featIdx=(featIdx+1)%FEATURED.length; renderQuickPlay(); });
on('#modeseg button',e=>{ save.mode=e.currentTarget.dataset.mode; persist(); Sound.unlock(); Sound.play('tick'); renderBar(); });
on('#exportb',openExport);
on('#cback',home);
on('#backb',backToCourse);
on('#returnb',backToCourse);
on('#nextb',nextHole);
on('#replayb',()=>{ hideAchToast(); $('#seal').hidden=true; Sound.unlock(); if (course&&holeRef&&Stage.rematch(makeHole(holeRef.slug,course.data,holeRef.n))){ Stage.resize(); report('state'); return; } play(holeRef.slug,holeRef.n,!!tour); });
on('#seal-board',()=>{ Sound.unlock(); Ach.openPlatformBoards('golf-iq'); });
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
const PHASE_PTS={ swing:0, flight:10, landed:15, putt:20, rolling:25, done:40 };
let demoHolesDone=0, demoLastKey=null;
const snapshot=()=>{ const all=Object.values(save.best).map(b=>(b.champ||b.club||{}).iq||0); const best=all.length?Math.max(...all):0; const st=Stage.debug.state;
  if (demoing){
    // the feed demo reports the round it is really playing: strokes so far, unveils, putts and finished holes add up
    if (st.key&&st.key!==demoLastKey){ if (demoLastKey) demoHolesDone++; demoLastKey=st.key; }
    const strokes=st.strokes||0, iq=st.result?.iq||0;
    const score=demoHolesDone*100 + strokes*10 + (st.unveiled?5:0) + (PHASE_PTS[st.phase]||0) + iq;
    const round=demoHolesDone+1;
    return { score, best, personalScore:score, round, level:st.key?+st.key.split(':')[1]:1, state:st.phase||'loading', over:false, label:t('title'), audio:Sound.ctx?Sound.ctx.state:'none' };
  }
  const score=st.result?.iq||0;
  return { score, best, personalScore:score, round:holeRef?.n||1, over:false, resultVisible:!$('#seal').hidden, label:t('title'), audio:Sound.ctx?Sound.ctx.state:'none' }; };
const report=type=>send(type,snapshot());
function markReady(){ if (ready) return; ready=true; requestAnimationFrame(()=>requestAnimationFrame(()=>{ $('#splash')?.remove(); report('ready'); })); }
/** put a hole on stage without the loading veil (the demo and takeover must not stall) */
async function stageHole(slug,n,opts){ const d=await loadCourse(slug); if (opts.stale?.()) return false; course={slug,data:d}; holeRef={slug,n}; show('stage'); const hole=makeHole(slug,d,n);
  if (!await Stage.open(hole,opts).catch(e=>{ console.warn('stage open failed',e); return false; })){ show('home'); paintRoute(); renderGrid(); return false; }
  if (opts.stale?.()) return false;
  aerial($('#c-aerial'),hole.url,'chip link',true); aerial($('#seal-aerial'),hole.url,'btn ghost wide'); Stage.resize(); return true; }
function startDemo(){
  demoing=true; hideAchToast(); $('#achsheet').hidden=true; token++; document.body.classList.add('demo'); $('#seal').hidden=$('#export').hidden=$('#about').hidden=true; loading(false);
  runDemo(async (slug,n)=>{ const ok=await stageHole(slug,n,{demo:true,stale:()=>!demoing}); markReady(); if (ok&&!feed.running) Stage.setPaused(true); return ok; });
}
/** a tap during the demo starts a fresh round on the hole being watched */
function takeover(){
  if (!demoing) return; demoing=false; stopDemo(); document.body.classList.remove('demo'); feed.mode='human';
  const [slug,n]=demoHole(); beginTourOn(slug,n); const c=course; if (c&&c.slug===slug){ const hole=makeHole(slug,c.data,n); const shown=()=>{ aerial($('#c-aerial'),hole.url,'chip link',true); report('state'); }; if (Stage.rematch(hole)) shown(); else Stage.open(hole,{takeover:true}).then(()=>{ shown(); Stage.resize(); }); } else stageHole(slug,n,{takeover:true});
  course=null; report('state'); setTimeout(()=>Sound.unlock(),0);   // "‹" from this round opens the course drawer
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
for (const ev of ['pointerdown','keydown']) addEventListener(ev,()=>{ if (feed.in&&!demoing) send('activity'); },{passive:true});
setInterval(()=>{ if (ready&&feed.running) report('state'); },500);
// v6: the feed demo reports every change of phase / strokes / hole right away, not only on the 1 s heartbeat
let demoSig=''; setInterval(()=>{ if (!demoing||!ready||!feed.running) return; const st=Stage.debug.state; const sig=[st.key,st.phase,st.strokes,st.unveiled,st.putt?1:0].join('|'); if (sig!==demoSig){ demoSig=sig; report('state'); } },120);

watchRoute();
Ach.connectPlatform();
if (!feed.mode || feed.mode!=='ai'){ if (qs.get('mode')!=='ai') Ach.scan(); }   // returning players: credit what the save already earned, silently
applyLang(); 
if (qs.get('mode')==='ai') feed.mode='ai';
if (feed.mode==='ai') startDemo();
else { show('home'); if (!save.swung&&!save.order.length){ const q=$('#quickplay'); q.classList.add('first'); $('#scroll').prepend(q); } paintRoute(); $('#splash')?.remove(); markReady();
  const deep=(qs.get('hole')||'').split(':'); if (BY[deep[0]]) play(deep[0],Math.max(1,Math.min(18,+deep[1]||1))); }
window.__u18={ ach:Ach, takeover, startDemo, get demo(){ return demoing; }, courses:COURSES, meta:META, home, openCourse, play, openExport, openAbout, save, get view(){ return view; }, get state(){ return Stage.debug.state; }, stage:Stage, debug:Stage.debug };
