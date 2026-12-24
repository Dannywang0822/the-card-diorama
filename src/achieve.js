// Achievements: ten wax-seal badges kept in the player save, mirrored to TapTap Play through xd-play.js when the host offers them.
// The feed demo (mode "ai") never evaluates or reports anything.
import { save, persist } from './store.js';
import { BY, haversineKm } from './data.js';

// ids match game.json "achievements" and locales/*/_achievements
export const ACH=[
  { id:'first-veil',     icon:'crescent',  kind:'count', target:1 },
  { id:'birdie-seal',    icon:'starletter',kind:'flag' },
  { id:'eagle-crest',    icon:'peak',      kind:'flag' },
  { id:'silk-green',     icon:'lotus',     kind:'flag' },
  { id:'champ-nerve',    icon:'podium',    kind:'flag' },
  { id:'globe-trotter',  icon:'sail',      kind:'count', target:3 },
  { id:'collector-five', icon:'pearls',    kind:'count', target:5 },
  { id:'collector-18',   icon:'vault',     kind:'count', target:18 },
  { id:'long-haul',      icon:'ferry',     kind:'count', target:10000 },
  { id:'china-heritage', icon:'gate',      kind:'flag' },
];
const num=(v,d=0)=>Number.isFinite(+v)?+v:d;
save.ach ||= {}; save.achLog ||= []; save.flags ||= {}; save.kmFlown=num(save.kmFlown); save.kmLast ??= null;

const courseOf=key=>BY[String(key).split(':')[0]];
const bests=()=>Object.entries(save.best).map(([k,b])=>({ key:k, c:courseOf(k), n:+String(k).split(':')[1], club:b.club, champ:b.champ })).filter(x=>x.c&&(x.club||x.champ));
const parOf=x=>{ const r=x.c.holes[x.n-1]; return Array.isArray(r)?r[0]:(r?.par ?? 4); };   // index rows are [par, yards, ...]

/** kilometres actually flown by the player: the great-circle legs between consecutively sealed courses (never the decorative default route) */
export function trackFlight(){
  const last=save.order[save.order.length-1]; if (!last) return;
  const c=courseOf(last); if (!c) return;
  if (save.kmLast && save.kmLast!==c.slug && BY[save.kmLast]) save.kmFlown+=haversineKm(BY[save.kmLast],c);
  save.kmLast=c.slug;
}
export function progress(id){
  const b=bests(), f=save.flags;
  switch(id){
    case 'first-veil': return Math.min(1,b.length);
    case 'birdie-seal': return f.birdie||b.some(x=>[x.club,x.champ].some(r=>r&&r.strokes<=parOf(x)-1))?1:0;
    case 'eagle-crest': return f.eagle||b.some(x=>[x.club,x.champ].some(r=>r&&r.strokes<=parOf(x)-2))?1:0;
    case 'silk-green': return f.onePutt||b.some(x=>[x.club,x.champ].some(r=>r&&r.putts===1))?1:0;
    case 'champ-nerve': return f.champPar||b.some(x=>x.champ&&x.champ.strokes<=parOf(x))?1:0;
    case 'globe-trotter': return new Set(b.map(x=>x.c.region)).size;
    case 'collector-five': case 'collector-18': return b.length;
    case 'long-haul': return Math.floor(save.kmFlown);
    case 'china-heritage': return b.some(x=>x.c.cc==='cn'||x.c.cc==='hk')?1:0;
  }
  return 0;
}
export const targetOf=a=>a.target||1;
export const isUnlocked=id=>!!save.ach[id];
export const unlockedCount=()=>ACH.filter(a=>save.ach[a.id]).length;

/** record the just-finished hole, then unlock everything the save now satisfies; returns newly unlocked ids */
export function evaluate(h,res){
  const par=h.par, f=save.flags;
  if (res.strokes<=par-1) f.birdie=1; if (res.strokes<=par-2) f.eagle=1; if (res.putts===1) f.onePutt=1;
  if (res.mode==='champ'&&res.strokes<=par) f.champPar=1;
  trackFlight();
  return scan();
}
export function scan(){
  const fresh=[];
  for (const a of ACH) if (!save.ach[a.id] && progress(a.id)>=targetOf(a)){ save.ach[a.id]=Date.now(); fresh.push(a.id); }
  persist();
  if (fresh.length) report(fresh);
  return fresh;
}

/* ---------- TapTap Play platform (xd-play.js, api 2) ---------- */
let platform=null, synced=false;
const reported=new Set();
export function connectPlatform(){
  try{ if (window.xdPlay&&typeof window.xdPlay.connect==='function') platform=window.xdPlay.connect({ api:2 }); }catch{ platform=null; }
  if (platform?.ready) platform.ready.then(()=>{
    // adopt unlocks the platform already knows (e.g. earned on another device)
    try{ const list=platform.view?.achievements?.(); if (Array.isArray(list)){ let ch=false; for (const it of list) if (it&&save.ach[it.id]===undefined&&ACH.some(a=>a.id===it.id)&&(it.unlocked||it.done||(it.target&&it.value>=it.target))){ save.ach[it.id]=Date.now(); ch=true; } if (ch){ persist(); onSync?.(); } } }catch{}
    synced=true; report(Object.keys(save.ach));
  }).catch(()=>{});
}
let onSync=null; export const setSyncHandler=fn=>{ onSync=fn; };
export const platformAchievements=()=>{ try{ return !!platform?.capabilities?.has('achievements'); }catch{ return false; } };
export function openPlatformAchievements(){ try{ return platform?.shell?.open({ tab:'achievements' }) ?? Promise.resolve(false); }catch{ return Promise.resolve(false); } }
export const platformBoards=()=>{ try{ return !!platform?.capabilities?.has('boards'); }catch{ return false; } };
export function openPlatformBoards(board='golf-iq'){ try{ return platform?.shell?.open({ tab:'boards', board }) ?? Promise.resolve(false); }catch{ return Promise.resolve(false); } }
export function submitScores(iq,streak){
  if (!platform || window.__feed?.mode==='ai') return;
  try{
    if (!platform.capabilities?.has('boards')) return;
    if (Number.isFinite(iq)&&iq>0){ const r=platform.session.begin({ board:'golf-iq' }); Promise.resolve(r.end({ score:Math.round(iq) })).catch(()=>{}); }
    if (Number.isFinite(streak)&&streak>0){ const r=platform.session.begin({ board:'par-streak' }); Promise.resolve(r.end({ score:Math.round(streak) })).catch(()=>{}); }
  }catch{}
}
function report(ids){
  if (!platform || window.__feed?.mode==='ai') return;
  const todo=ids.filter(id=>save.ach[id]&&!reported.has(id)); if (!todo.length) return;
  try{
    const run=platform.session.begin({});
    for (const id of todo){ run.event(id); reported.add(id); }
    Promise.resolve(run.end({})).catch(()=>{});
  }catch{}
}
export const platformState=()=>({ connected:!!platform, synced, reported:[...reported] });
