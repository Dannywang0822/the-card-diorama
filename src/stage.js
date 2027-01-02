// The 3D stage: open diorama tee shot, flight, and the close-up putting green.
import * as THREE from 'three';
import { t, cname, lang } from './i18n.js';
import { Sound } from './audio.js';
import { rng, canvas, tex, tableTexture, drawSeal, QUALITY } from './textures.js';
import { buildTerrain, makeLie, HALF_L, HALF_W, BASE_Y } from './terrain.js';
import { makePlinth, makeFlag, makeSealDisc, walnutMat, brassMat } from './diorama.js';
import { scoreLabel } from './scorecard.js';
import { save, persist } from './store.js';
import { BY } from './data.js';
import { PUTT_MAX, puttable, clubAllowed, minClubIndex } from './rules.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,k)=>a+(b-a)*k, ease=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
const YD=1.0936, RAD=Math.PI/180;
const qs=new URLSearchParams(location.search); const speed=qs.get('fast')?8:1;
const BAGS={ classic:[['1W',245],['3W',218],['5i',178],['7i',150],['PW',115],['SW',80]],
  standard:[['1W',260],['3W',232],['5W',215],['4i',195],['5i',182],['6i',171],['7i',160],['8i',149],['9i',137],['PW',124],['50°',110],['54°',96],['58°',82]] };
const WEDGE=['PW','SW','50°','54°','58°'];
const STRAT={ safe:{d:0.95,spread:0.7}, layup:{d:0.74,spread:0.65}, attack:{d:1.09,spread:1.5}, recovery:{d:0.82,spread:0.5} };
/* championship: faster tempo, narrower sweet spot, bigger misses, stronger gusts, no landing marker */
export const MODES={ champ:{ sweep:0.72, pure:0.035, angle:0.62, loss:0.45, gust:1.15, rough:0.82, cup:0.10, cupSpeed:1.5 },
  club:{ sweep:1.1, pure:0.08, angle:0.36, loss:0.22, gust:0.7, rough:0.9, cup:0.17, cupSpeed:1.9 } };
const LIE_COL={ green:0xFFE484, fairway:0xF7E8BC, tee:0xF7E8BC, bunker:0xF2BA63, water:0xEE5D4B, ob:0xEE5D4B, building:0xEE5D4B, rough:0xB8D4A8, wood:0xB8D4A8, path:0xD8CCB0 };

let hooks, renderer, scene, camera, sun, plinth, flag, sealDisc, ball, ballShadow, ring, pulse, aimLine, dust, fx, table, probe;
let calloutTimer=null;
let S=null;                       // current hole session
let vw=1, vh=1, pr=1, running=false, dirty=4, shadowDirty=true, last=0, lastRender=0, rendered=0, slowFrames=0, didRender=false;
const tweens=[]; let particles=[];
const tween=(dur,fn)=>new Promise(res=>tweens.push({t:0,dur:dur/speed,fn,res,id:S}));
export const wait=ms=>tween(ms,()=>{});   // on the render clock, so a paused game pauses its timers too
let paused=false, maxPr=2, frames=[], aimDots;
const invalidate=(n=2)=>{ dirty=Math.max(dirty,n); };
const bag=()=>BAGS[save.bag]||BAGS.classic;

function initGL(){
  if (renderer) return true;
  // a phone GPU gets the full look; a browser drawing WebGL on the CPU gets a light tier it can keep up with
  // v6: read the renderer string from the game's own context. The old probe created (and lost) a throwaway WebGL2
  // context first, and the very first context costs ~350 ms on software GL, which stalled the demo's first second.
  QUALITY.soft=false;
  // v6: the TapTap page creates the canvas context while parsing, before the bundle loads and before run,
  // so the costly first-context setup on software GL is not inside the demo's first second.
  const mk=aa=>{ try{ const c=$('#gl'), pre=aa&&window.__glctx&&window.__glctx.canvas===c?window.__glctx:undefined; if(pre) window.__glctx=null; return new THREE.WebGLRenderer({canvas:c,context:pre,antialias:aa,powerPreference:'high-performance'}); }catch(e){ return null; } };
  renderer=mk(true); if (!renderer) return false; renderer.debug.checkShaderErrors=false;
  try{ const g=renderer.getContext(), x=g.getExtension('WEBGL_debug_renderer_info'); QUALITY.soft=/swiftshader|llvmpipe|softpipe|software/i.test(x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):''); }catch{}
  if (window.__tier==='hi') QUALITY.soft=false;
  if (QUALITY.soft){ renderer.dispose(); renderer=mk(false); if (!renderer) return false; }   // CPU drawing: no MSAA, as before
  const caps=renderer.capabilities;
  QUALITY.low=QUALITY.soft||(navigator.deviceMemory||8)<=3||(navigator.hardwareConcurrency||8)<=4;
  QUALITY.aniso=Math.min(8,caps.getMaxAnisotropy()); QUALITY.maxTex=Math.min(QUALITY.soft?1024:2048,caps.maxTextureSize);
  QUALITY.desktop=!QUALITY.low&&window.innerWidth>=900&&!navigator.maxTouchPoints;
  const strong=(navigator.deviceMemory||0)>=8&&(navigator.hardwareConcurrency||0)>=8;
  maxPr=pr=Math.min(window.devicePixelRatio||1,QUALITY.soft?1:QUALITY.low?1.25:QUALITY.desktop?2:strong?1.75:1.5); renderer.setPixelRatio(pr);
  renderer.shadowMap.enabled=!QUALITY.soft; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate=false;
  return true;
}
function disposeTree(o){ o.traverse(m=>{ m.geometry?.dispose(); for (const x of [].concat(m.material||[])){ x.map?.dispose(); x.dispose(); } if (m.isInstancedMesh) m.dispose(); }); o.removeFromParent(); }
function hideCallout(){ clearTimeout(calloutTimer); const e=$('#callout'); if (e){ e.classList.remove('on','hot','water'); e.textContent=''; } }
function showCallout(text,cls=''){ if (!S||S.demo||!text) return; const e=$('#callout'); if (!e) return; e.textContent=text; e.className='on'+(cls?' '+cls:''); clearTimeout(calloutTimer); calloutTimer=setTimeout(()=>e.classList.remove('on'),1550); }
function syncShadow(){ if (!ballShadow||!S||S.putt||!ball.visible){ if (ballShadow) ballShadow.visible=false; return; } const gx=ball.position.x/S.s, gz=ball.position.z/S.s, gy=world([gx,gz],0.03).y, alt=Math.max(0,ball.position.y-gy); ballShadow.position.set(ball.position.x,gy,ball.position.z); const sc=clamp(1+alt*0.18,0.85,2.2); ballShadow.scale.setScalar(sc); ballShadow.material.opacity=clamp(0.42-alt*0.055,0.1,0.42); ballShadow.visible=true; }
function landRing(pos,color=0xFFE6A3){ const m=new THREE.Mesh(new THREE.RingGeometry(0.14,0.22,24),new THREE.MeshBasicMaterial({color,transparent:true,side:THREE.DoubleSide,depthWrite:false})); m.rotation.x=-Math.PI/2; m.position.copy(pos); m.position.y+=0.035; m.renderOrder=8; fx.add(m); tween(700,k=>{ m.scale.setScalar(1+k*3.2); m.material.opacity=0.85*(1-k); }).then(()=>disposeTree(m)); }
function clearSession(){ hideCallout();
  if (puttCache){ disposeTree(puttCache.P.scene); puttCache=null; }
  if (!S) return; tweens.length=0; particles=[];
  if (S.terrain) disposeTree(S.terrain.group);
  if (S.tracers) for (const tr of S.tracers) disposeTree(tr);
  if (S.shotDots) for (const d of S.shotDots) disposeTree(d);
  if (S.putt) disposeTree(S.putt.scene);
  for (const c of [...fx.children]) disposeTree(c);
  S=null; busy=false;
}

/* ---------- geometry and physics helpers ---------- */
const pin=()=>S.hole.line[S.hole.line.length-1];
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const dYd=(a,b)=>dist(a,b)*YD;
const angTo=(a,b)=>Math.atan2(b[0]-a[0],-(b[1]-a[1]));
const move=(p,ang,m)=>[p[0]+Math.sin(ang)*m, p[1]-Math.cos(ang)*m];
function lieAt(p){ if (Math.abs(p[0])>S.hole.halfW-1||Math.abs(p[1])>S.hole.halfL-1) return 'ob'; return S.lie(p[0],p[1]); }
/** metres above the tee, from the real DEM samples (tee, mid, green + green gradient) */
function elevAt(p){ const el=S.hole.elev; if (!el.has) return 0; const zt=S.hole.line[0][1], g=pin();
  const u=clamp((p[1]-zt)/((g[1]-zt)||-1),0,1), m=u<0.5?el.mid*u*2:el.mid+(el.green-el.mid)*(u-0.5)*2;
  const w=Math.max(0,1-dist(p,g)/45); return m+(el.gx*(p[0]-g[0])+el.gz*(p[1]-g[1]))*w; }
function world(p,lift=0){ const s=S.s, x=p[0]*s, z=p[1]*s; let y=S.terrain.heightAt(x,z); if (S.lie(p[0],p[1])==='water') y=Math.max(y,S.hole.sea?-0.78:-0.12); return new THREE.Vector3(x,y+lift,z); }
function linePoint(from,m){ // point on the card's own routing about m metres further on than "from"
  const l=S.hole.line, acc=[0]; for (let i=1;i<l.length;i++) acc.push(acc[i-1]+dist(l[i-1],l[i]));
  let at=0, best=1e9; for (let i=1;i<l.length;i++){ const [ax,az]=l[i-1], dx=l[i][0]-ax, dz=l[i][1]-az, L=dx*dx+dz*dz||1, u=clamp(((from[0]-ax)*dx+(from[1]-az)*dz)/L,0,1), d=Math.hypot(from[0]-ax-u*dx,from[1]-az-u*dz); if (d<best){ best=d; at=acc[i-1]+u*Math.sqrt(L); } }
  const want=at+m; if (want>=acc[acc.length-1]-12) return pin();
  let i=1; while (i<l.length-1&&acc[i]<want) i++; const k=(want-acc[i-1])/((acc[i]-acc[i-1])||1); return [lerp(l[i-1][0],l[i][0],k),lerp(l[i-1][1],l[i][1],k)];
}
function makeWind(c){ const w=c.wind||{mph:8,fromDeg:270,gustMph:16}; const base=w.mph*(0.75+Math.random()*0.6)*MODES[S.mode].gust*1.15;
  const from=(w.fromDeg+(Math.random()-0.5)*50+360)%360; const rel=((from+180-S.hole.bearing)%360+360)%360;
  return { mph:Math.max(1,Math.round(base)), rel, tail:Math.cos(rel*RAD), cross:Math.sin(rel*RAD) }; }
const windName=rel=>t('w_'+['n','ne','e','se','s','sw','w','nw'][Math.round(rel/45)%8]);
const lieFactor=(lie,club,strat)=>{ const m=MODES[S.mode]; if (lie==='rough') return strat==='recovery'?0.95:m.rough; if (lie==='wood') return strat==='recovery'?0.8:0.55;
  if (lie==='bunker') return WEDGE.includes(club)?0.75:0.4; return 1; };
/** carry before wind and slope; a wedge is swung softer when the pin is closer than its full distance */
function swingYd(club,strat){ const [name,yd]=club, full=yd*STRAT[strat].d*lieFactor(S.lieNow,name,strat);
  return WEDGE.includes(name)&&strat!=='attack'?Math.min(full,Math.max(6,dYd(S.ball,pin()))):full; }
/** where a perfectly struck ball lands: club, lie, strategy, wind and elevation */
function predict(ang,club,strat){
  const [name]=club; const base=swingYd(club,strat);
  const w=S.wind, rel=w.rel*RAD - (ang-angTo(S.ball,pin())), tail=Math.cos(rel), cross=Math.sin(rel);
  let carry=base*(1+(tail>0?0.005:0.011)*w.mph*tail);
  const drift=cross*w.mph*0.9*Math.pow(base/150,1.3);
  let end=move(S.ball,ang,carry/YD); carry-=(elevAt(end)-elevAt(S.ball))*YD; carry=Math.max(8,carry);
  end=move(move(S.ball,ang,carry/YD),ang+Math.PI/2,drift/YD);
  return { end, carry, drift, tail, base };
}
function autoClub(){ const d=dYd(S.ball,pin()), list=bag(), lo=minClubIndex(list,S.lieNow); if (S.strokes===0&&S.lieNow==='tee'&&S.hole.par>3) return 0;
  const reach=c=>c[1]*STRAT[S.strat].d*lieFactor(S.lieNow,c[0],S.strat); let best=lo, gap=1e9;
  for (let i=lo;i<list.length;i++){ const c=list[i], g=WEDGE.includes(c[0])&&reach(c)>=d?(reach(c)-d)*0.2:Math.abs(reach(c)-d); if (g<gap){ gap=g; best=i; } }
  return best; }
function autoAim(){ const c=bag()[S.club], reach=swingYd(c,S.strat); if (dYd(S.ball,pin())<=reach*1.12) return angTo(S.ball,pin()); return angTo(S.ball,linePoint(S.ball,reach/YD)); }
/** ground roll after a landing: the same numbers for the real shot and for the caddie's estimate */
function rollOut(end,ang,clubYd,strat,p,startLie){
  let lie=lieAt(end), rest=[...end];
  if (lie==='fairway'||lie==='green'||lie==='path'||lie==='tee'){
    let roll=lie==='green'?2.5:lie==='path'?22:clubYd>200?20:clubYd>150?10:4; if (p.base<45) roll=Math.min(roll,1.5);
    roll=Math.max(0,roll+p.tail*S.wind.mph*0.4-(elevAt(move(end,ang,15))-elevAt(end))*3)*(strat==='layup'?0.7:1)*(startLie==='rough'?1.4:1);
    for (let d=1.5;d<=roll/YD;d+=1.5){ const q=move(end,ang,d), l=lieAt(q); if (l==='building') break; rest=q; if (l==='bunker'||l==='water'||l==='ob'||l==='rough'||l==='wood') break; }
    if (dist(end,rest)<=0.5) rest=[...end];
  }
  return rest;
}
/* v19 caddie (club mode, human only): the default club, shot shape and aim account for wind, elevation and roll, so a
   well-timed default swing at a reachable flag finishes near it instead of flying into the trees behind the green. */
const LIE_COST={ green:0, fairway:8, tee:8, path:12, rough:18, bunker:28, wood:60, water:100, ob:100, building:100 };
function caddie(){
  if (S.mode!=='club'||S.demo) return false;
  const list=bag(), lo=minClubIndex(list,S.lieNow), g=pin(), d=dYd(S.ball,g);
  if (S.strokes===0&&S.lieNow==='tee'&&S.hole.par>3) return false;
  const rec=['rough','bunker','wood'].includes(S.lieNow), keep=S.strat; let best=null, reachable=false;
  for (const strat of rec?['recovery','safe','attack']:['safe','layup','attack']) for (let i=lo;i<list.length;i++){
    S.strat=strat; const c=list[i]; if (swingYd(c,strat)<d*0.88) continue;
    let ang=angTo(S.ball,g), rest=null;
    for (let k=0;k<3;k++){ const p=predict(ang,c,strat); rest=rollOut(p.end,ang,c[1],strat,p,S.lieNow); ang+=angTo(S.ball,g)-angTo(S.ball,rest); }
    const p=predict(ang,c,strat); rest=rollOut(p.end,ang,c[1],strat,p,S.lieNow);
    const miss=dYd(rest,g); if (miss<Math.max(12,d*0.12)) reachable=true;
    const score=miss+(LIE_COST[lieAt(rest)]??20)+(LIE_COST[lieAt(p.end)]>=60?60:0)+(strat==='attack'?4:strat==='layup'?1:0)+(S.lieNow==='bunker'&&!WEDGE.includes(c[0])?20:0);
    if (!best||score<best.score) best={ score, strat, club:i, aim:ang };
  }
  S.strat=keep;
  if (!best||!reachable) return false;
  S.strat=best.strat; S.club=best.club; S.aim=best.aim; return true;
}
/* long shots the pin is out of reach for: nudge the default line a few degrees until it finishes on short grass */
function findShortGrass(){
  if (S.mode!=='club'||S.demo) return;
  const c=bag()[S.club], base=S.aim, good=ang=>{ const p=predict(ang,c,S.strat); return ['fairway','green','tee','path'].includes(lieAt(rollOut(p.end,ang,c[1],S.strat,p,S.lieNow))); };
  if (good(base)) return;
  for (let k=1;k<=7;k++) for (const side of [1,-1]){ const ang=base+side*k*1.5*RAD; if (good(ang)){ S.aim=ang; return; } }
}
function pickShot(){ S.caddie=caddie(); if (!S.caddie){ S.club=autoClub(); S.aim=autoAim(); findShortGrass(); } }
/** a player who has never swung: slower tempo bar and a plain call to action on the swing button */
const firstShotClean=()=>!!S&&!S.demo&&S.phase==='swing'&&S.strokes===0;
const firstSwing=()=>!!S&&!S.demo&&S.phase==='swing'&&!save.swung&&!save.order.length;
const openMsg=takeover=>firstSwing()?t('coachMsg'):S.caddie?t('caddieMsg'):t(takeover?'yourTurn':'aimHint');
const canPutt=p=>puttable(S.hole.features,pin(),p,lieAt(p));

/* ---------- opening a hole ---------- */
/* ---------- opening a hole, spread over animation frames ----------
   v6: review #2780 measured a 506-590 ms main-thread stall while the first demo hole was built (renderer, procedural
   textures, terrain, texture upload, shader compile, first draw). Every heavy step now ends with a yield to the next
   frame, so no single task is long; the splash / previous frame stays on screen until the hole is ready. */
export function setHooks(h){ hooks=h; }
// yield to the event loop (a macrotask), not to the next vsync: the browser still paints between tasks, and on a slow
// software rasteriser one vsync can be 100-250 ms, which would multiply the cost of every split step.
const nextFrame=()=>new Promise(r=>setTimeout(r,0));
let sceneReady=false, openSeq=0, warmPromise=null;
const stats=window.__u18perf={ steps:[], yields:0 };
async function step(name,fn){ const t=performance.now(); const v=fn&&fn(); stats.steps.push([name,Math.round(performance.now()-t),Math.round(performance.now())]); stats.yields++; await nextFrame(); return v; }
async function buildScene(){
  if (sceneReady) return;
  await step('lights',()=>{ scene=new THREE.Scene(); scene.background=new THREE.Color('#0d241b');
    camera=new THREE.PerspectiveCamera(28,1,0.5,900); probe=camera.clone();
    scene.add(new THREE.HemisphereLight(0xdfe8f0,0x3a3020,1.5));
    sun=new THREE.DirectionalLight(0xffe2b0,2.3); sun.castShadow=true; sun.shadow.mapSize.set(QUALITY.desktop?2048:1024,QUALITY.desktop?2048:1024); sun.shadow.bias=-0.0008; sun.shadow.normalBias=0.03;
    const sc=sun.shadow.camera; sc.left=sc.bottom=-15.5; sc.right=sc.top=15.5; sc.near=1; sc.far=120; scene.add(sun,sun.target);
    const fill=new THREE.DirectionalLight(0xbcd4ff,0.35); fill.position.set(20,15,10); scene.add(fill);
    const rimL=new THREE.DirectionalLight(0xfff0d0,0.55); rimL.position.set(6,8,-26); scene.add(rimL); fx=new THREE.Group(); scene.add(fx); });
  await step('table',()=>{ table=new THREE.Mesh(new THREE.PlaneGeometry(190,190),new THREE.MeshLambertMaterial({map:tableTexture()})); table.rotation.x=-Math.PI/2; table.position.y=BASE_Y-1.2; table.receiveShadow=true; scene.add(table); });
  await step('plinth',()=>{ plinth=makePlinth(); scene.add(plinth); });
  await step('props',()=>{ flag=makeFlag(); flag.scale.setScalar(1.35); sealDisc=makeSealDisc(); scene.add(flag,sealDisc);
    ball=new THREE.Mesh(new THREE.SphereGeometry(0.17,14,10),new THREE.MeshStandardMaterial({color:0xfffdf4,roughness:0.25,emissive:0x777060})); scene.add(ball);
    ballShadow=new THREE.Mesh(new THREE.CircleGeometry(0.22,16),new THREE.MeshBasicMaterial({color:0x06130d,transparent:true,opacity:0.42,depthWrite:false})); ballShadow.rotation.x=-Math.PI/2; ballShadow.renderOrder=4; scene.add(ballShadow);
    ring=new THREE.Group(); const rm=new THREE.MeshBasicMaterial({color:0xFFE3A1,transparent:true,opacity:0.95,depthTest:false,side:THREE.DoubleSide});
    for (const [a,b] of [[0.52,0.66],[0.09,0.17]]){ const m=new THREE.Mesh(new THREE.RingGeometry(a,b,28),rm); m.rotation.x=-Math.PI/2; m.renderOrder=20; ring.add(m); } scene.add(ring);
    pulse=new THREE.Mesh(new THREE.RingGeometry(0.66,0.8,36),new THREE.MeshBasicMaterial({color:0xFFE3A1,transparent:true,opacity:0,depthTest:false,side:THREE.DoubleSide})); pulse.rotation.x=-Math.PI/2; pulse.renderOrder=20; pulse.visible=false; scene.add(pulse);
    aimLine=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineDashedMaterial({color:0xFFE9B5,dashSize:0.32,gapSize:0.24,transparent:true,opacity:0.9,depthTest:false})); aimLine.renderOrder=19; scene.add(aimLine); aimLine.material.visible=false;
    aimDots=new THREE.InstancedMesh(new THREE.SphereGeometry(0.075,10,8),new THREE.MeshBasicMaterial({color:0xFFE29A,depthTest:false,transparent:true}),40); aimDots.renderOrder=19; aimDots.frustumCulled=false; aimDots.count=0; scene.add(aimDots);
    const dg=new THREE.BufferGeometry(), dp=new Float32Array(90*3), r=rng('dust'); for (let i=0;i<90;i++) dp.set([(r()-0.5)*2*HALF_W, 0.8+r()*2.6, (r()-0.5)*2*HALF_L],i*3);
    dg.setAttribute('position',new THREE.BufferAttribute(dp,3)); dust=new THREE.Points(dg,new THREE.PointsMaterial({color:0xf6e6b8,size:2.0,sizeAttenuation:false,transparent:true,opacity:0.34,depthTest:false})); scene.add(dust); });
  sceneReady=true;
}
/** upload every texture of a scene graph one per frame (otherwise the first draw uploads them all in one task) */
async function uploadTextures(root, live){
  const list=[], seen=new Set();
  root.traverse(o=>{ for (const m of [].concat(o.material||[])){ for (const k in m){ const v=m[k]; if (v&&v.isTexture&&!seen.has(v)){ seen.add(v); list.push(v); } } } });
  for (const tx of list){ if (!live()) return; const t=performance.now(); try{ renderer.initTexture(tx); }catch{} stats.steps.push(['tex',Math.round(performance.now()-t),Math.round(performance.now())]); await nextFrame(); }
}
/** compile the programs of a scene graph a few objects at a time, without blocking on the driver (KHR_parallel_shader_compile) */
async function warmPrograms(root, cam, live){
  const objs=[]; root.traverse(o=>{ if ((o.isMesh||o.isLine||o.isPoints||o.isSprite)&&o.visible) objs.push(o); });
  const grp=new THREE.Group(); const was=objs.map(o=>o.parent);
  try{
    for (let i=0;i<objs.length;i+=3){ if (!live()) return; const t=performance.now();
      const batch=objs.slice(i,i+3); for (const o of batch) grp.add(o);
      try{ await renderer.compileAsync(grp,cam,root.isScene?root:scene); }catch{}
      batch.forEach((o,j)=>was[i+j]&&was[i+j].add(o));
      stats.steps.push(['prog',Math.round(performance.now()-t),Math.round(performance.now())]); await nextFrame(); }
  } finally { objs.forEach((o,j)=>was[j]&&was[j].add(o)); }
}
export async function open(hole, opts={}){
  const my=++openSeq;
  if (!initGL()) return false;
  await nextFrame();
  await buildScene();
  if (my!==openSeq) return true;
  const keep=S&&S.hole.key===hole.key?S.terrain:null; if (keep) S.terrain=null;
  clearSession();
  const course=BY[hole.slug];
  S={ hole, course, mode:save.mode, s:HALF_L/hole.halfL, phase:'swing', strokes:0, putts:0, pen:0, acc:[], shots:[], tracers:[], shotDots:[], sand:false, rough:false, strat:'safe', msg:t(opts.takeover?'yourTurn':'aimHint'), demo:!!opts.demo, opening:true };
  const mine=S, live=()=>my===openSeq&&S===mine;
  await nextFrame();
  stats.steps.push(['pre-lie',0,Math.round(performance.now())]); S.lie=makeLie(hole); stats.steps.push(['lie',0,Math.round(performance.now())]); await nextFrame();
  S.terrain=keep||buildTerrain(hole,true); stats.steps.push(['terrain',0,Math.round(performance.now())]); if (!keep) scene.add(S.terrain.group); stats.steps.push(['added',0,Math.round(performance.now())]); busy=false;
  await nextFrame(); stats.steps.push(['afterTerrainYield',0,Math.round(performance.now())]);
  S.ball=[...hole.line[0]]; S.lieNow='tee'; S.wind=makeWind(course); pickShot(); if (!S.demo) S.msg=openMsg(opts.takeover);
  const p=pin(); flag.position.copy(world(p)); flag.rotation.set(0,0,0);
  flag.rotation.y=Math.atan2(S.wind.tail,S.wind.cross); flag.rotation.z=0;
  plinth.visible=table.visible=true; sealDisc.visible=false; ball.visible=true; ball.scale.setScalar(1); ball.position.copy(world(S.ball,0.17));
  sun.position.set(-14,30,12);
  $('#seal').hidden=true; dust.visible=!QUALITY.soft; stats.steps.push(['setup',0,Math.round(performance.now())]);
  await nextFrame(); stats.steps.push(['afterSetupYield',0,Math.round(performance.now())]);
  labels(); stats.steps.push(['labels',0,Math.round(performance.now())]); await nextFrame();
  hud(); shadowDirty=true; resize(); stats.steps.push(['resize',0,Math.round(performance.now())]); updateAim(); stats.steps.push(['aim',0,Math.round(performance.now())]);
  await nextFrame();
  if (QUALITY.soft){ lighten(scene); await nextFrame(); }
  // first draw of this hole: upload textures and link programs beforehand, spread over frames
  if (!keep){
    await uploadTextures(scene,live);
    await warmPrograms(scene,camera,live);
  }
  if (!live()) return true;
  S.opening=false;
  resize();
  if (!QUALITY.soft) await warmDraw(scene,live);   // every object visible here, so all programs get their uniforms now
  if (QUALITY.soft&&!keep) stage();
  if (!live()) return true;
  start();
  // pre-build the close-up putting scene while the player (or demo) is still on the tee, spread over frames
  if (!keep) prebuildPutt(mine, live);
  return true;
}
/** draw the scene once into the real framebuffer before the hole is shown, so the first visible frame is not the one
    that compiles programs and looks up uniforms (that first draw was a 190-230 ms stall right after ready) */
async function warmDraw(root, live){
  if (!renderer||!S) return;
  const t=performance.now();
  place(camera,cam); camera.setViewOffset(vw,vh,cam.ox,cam.oy,vw,vh);
  const sh=shadowDirty; if (sh){ renderer.shadowMap.needsUpdate=true; shadowDirty=false; }
  try{ renderer.render(root,camera); }catch{}
  stats.steps.push(['draw',Math.round(performance.now()-t),Math.round(performance.now())]);
  await nextFrame();
}
function drawNow(){ if (renderer&&S&&!S.opening){ place(camera,cam); camera.setViewOffset(vw,vh,cam.ox,cam.oy,vw,vh); if (shadowDirty){ renderer.shadowMap.needsUpdate=true; shadowDirty=false; } faceRibbons(); renderer.render(S.putt?S.putt.scene:scene,camera); } }
let raf=0;
function lighten(root){ const f=m=>m.isMeshStandardMaterial?new THREE.MeshLambertMaterial({map:m.map,color:m.color,emissive:m.emissive,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,side:m.side,alphaTest:m.alphaTest}):m;
  root.traverse(o=>{ if (o.material) o.material=Array.isArray(o.material)?o.material.map(f):f(o.material); }); }
/* software tier: let shaders compile a few objects per frame instead of in one long stall */
let pending=[];
function stage(){ pending=[]; scene.traverse(o=>{ if ((o.isMesh||o.isLine||o.isPoints)&&o.visible&&o!==S.terrain.group.children[0]){ o.visible=false; pending.push(o); } }); }
function reveal(){ if (!pending.length) return; const key=o=>[].concat(o.material).map(m=>m.type+!!m.map+!!m.transparent+!!m.vertexColors).join()+!!o.isInstancedMesh; const k=key(pending[0]); pending=pending.filter(o=>key(o)!==k||(o.visible=true,false)); /* v18: staged reveal must not resurrect the aim preview after a swing hides it; those dots sat beside the flight ribbon and read as a sawtooth. */ if (S && S.phase!=='swing'){ if (ring) ring.visible=false; if (aimLine) aimLine.visible=false; if (aimDots) aimDots.visible=false; } invalidate(); }
function start(){ if (S&&S.opening) return; if (!running&&!paused){ running=true; last=performance.now(); cancelAnimationFrame(raf); raf=requestAnimationFrame(loop); } }
/** start a fresh human round on the hole already on stage, reusing terrain, textures and shaders (no rebuild) */
export function rematch(hole){
  const old=S; if (!old||old.opening||old.hole.key!==hole.key||!renderer) return false;
  hideCallout(); tweens.length=0; for (const p of particles) disposeTree(p.pts); particles=[]; for (const c of [...fx.children]) disposeTree(c);
  for (const tr of [...(old.tracers||[]),...(old.shotDots||[])]) disposeTree(tr);
  if (old.putt){ if (puttCache&&puttCache.P===old.putt) puttCache=null; disposeTree(old.putt.scene); }
  S={ hole:old.hole, course:old.course, lie:old.lie, terrain:old.terrain, mode:save.mode, s:old.s, phase:'swing', strokes:0, putts:0, pen:0, acc:[], shots:[], tracers:[], shotDots:[], sand:false, rough:false, strat:'safe', msg:'', demo:false, opening:false };
  busy=false; needle=0; S.ball=[...hole.line[0]]; S.lieNow='tee'; S.wind=makeWind(S.course); pickShot(); S.msg=openMsg(true);
  const p=pin(); flag.position.copy(world(p)); flag.rotation.set(0,Math.atan2(S.wind.tail,S.wind.cross),0);
  sealDisc.visible=false; ball.visible=true; ball.scale.setScalar(1); ball.position.copy(world(S.ball,0.17)); camera.fov=28; camera.updateProjectionMatrix();
  $('#seal').hidden=true; labels(); hud(); shadowDirty=true; frame(); updateAim(); invalidate(3); start();
  if (!puttCache) prebuildPutt(S,()=>S&&S.hole.key===hole.key);
  return true;
}
export function close(){ clearSession(); running=false; }
/** host pause: draw the current frame, then stop the clock */
export function setPaused(v){ paused=v; if (v){ drawNow(); running=false; } else if (S){ invalidate(2); start(); } }
/* demo hands: move the aim like a player weighing the shot, then walk the tempo bar onto a mark */
export function sway(ms){ const a0=S.aim; return tween(ms,k=>{ S.aim=a0+Math.sin(k*Math.PI*2)*12*RAD*(1-k*0.25); updateAim(); }); }
export function meterTo(u,ms){ S.hold=true; const from=needle; return tween(ms,k=>{ needle=lerp(from,u,ease(k)); $('#needle').style.left=(needle*100).toFixed(1)+'%'; }); }
export function demoGreen(m){ const p=pin(); S.ball=[p[0]+m*0.35,p[1]+m*0.94]; S.lieNow='green'; S.strokes=Math.max(1,S.hole.par-2); S.unveiled=true; for (const tr of (S.tracers||[])) tr.visible=false; ball.visible=true; busy=false; startPutting(); }
export function labels(){
  if (!S) return; const h=S.hole;
  $('#h-title').textContent=cname(S.course);
  const now=new Intl.DateTimeFormat('en-GB',{timeZone:h.tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
  const tr=hooks?.tourInfo?.(); const trTag=tr?(tr.played?t('tourSubDiff',{i:tr.idx+1,t:tr.total,d:scoreLabel(tr.diff)}):t('tourSub',{i:tr.idx+1,t:tr.total})):'';
  const glue=x=>String(x).replace(/ /g,'\u00a0').replace(/巡回/g,'巡\u2060回');
  $('#h-sub').textContent=[t('hole',{n:h.n}),t('par',{p:h.par}),h.yards+' '+t('yd'),t(S.mode),trTag].filter(Boolean).map(glue).join(' · ');
  plinth.userData.paint({ title:cname(S.course), line:'#'+h.n+'  Par '+h.par+'  '+h.yards+' '+t('yd')+'  '+now, north:-h.bearing*RAD });
  invalidate(3);
}

/* ---------- HUD ---------- */
export function hud(){
  if (!S) return;
  const w=S.wind, putting=S.phase==='putt'||S.phase==='rolling';
  $('#c-arrow').style.transform='rotate('+Math.round(w.rel)+'deg)';
  $('#c-wind').textContent=t('wind',{s:w.mph,d:windName(w.rel)});
  const de=Math.round(elevAt(pin())-elevAt(S.ball)); let el=de>0?t('elevUp',{m:de}):de<0?t('elevDown',{m:-de}):t('elevFlat');
  if (S.mode==='club'&&!putting){ const c=bag()[S.club], pr_=predict(angTo(S.ball,pin()),c,S.strat); const plays=Math.round(dYd(S.ball,pin())*pr_.base/pr_.carry); el+=' · '+t('playsLike',{d:plays}); }
  $('#c-elev').textContent=el;
  $('#swingui').hidden=putting; $('#puttui').hidden=!putting;
  // v20 (Gate 2): the human player's first shot after takeover shows only what shot 1 needs — diorama, aim, club, wind, swing.
  // Strategy row, bag toggle and elevation chip come back after the first strike (strokes > 0) or once putting starts.
  const firstShot=firstShotClean();
  $('#bagb').hidden=putting||firstShot;
  const strats=$('#swingui .strats'); if (strats) strats.hidden=firstShot;
  $('#c-elev').hidden=firstShot;
  const canRec=['rough','bunker','wood'].includes(S.lieNow);
  $$('.strat').forEach(b=>{ b.classList.toggle('on',b.dataset.s===S.strat); b.hidden=b.dataset.s==='recovery'?!canRec:(b.dataset.s==='layup'&&canRec); });
  const list=bag(), lo=minClubIndex(list,S.lieNow); S.club=clamp(S.club,lo,list.length-1);
  const c=list[S.club]; $('#club-name').textContent=c[0]; $('#club-yd').textContent=Math.round(swingYd(c,S.strat))+' '+t('yd');
  $('#club-prev').classList.toggle('at-edge',S.club<=lo); $('#club-next').classList.toggle('at-edge',S.club>=list.length-1);
  $('#bagb').textContent=t(save.bag);
  $('#sweet').hidden=putting; $('#target').hidden=!putting;
  $('#sweet').style.left=(50-MODES[S.mode].pure*100)+'%'; $('#sweet').style.width=(MODES[S.mode].pure*200)+'%';
  $('#swinglabel').textContent= S.phase==='swing'?t(firstSwing()?'coachSwing':'swing'):S.phase==='putt'?t('puttBtn'):S.phase==='flight'?t('flying'):S.phase==='rolling'?t('rolling'):t('sealTitle');
  $('#tray').classList.toggle('locked',!['swing','putt'].includes(S.phase));
  $('#swingb').classList.toggle('coach',firstSwing());
  if (putting) puttLabels(); else { $('#swingb').classList.remove('on-line'); $('#aimoff').classList.remove('on-line'); }
  const head=S.phase==='swing'?t('stroke',{n:S.strokes+1})+' · '+t('toPin',{d:Math.round(dYd(S.ball,pin()))})+' · '+t('lie_'+S.lieNow)+' · ':'';
  $('#status').textContent=head+S.msg;
}

// v18: the flight tracer was a 6-sided TubeGeometry. Mid-flight it read as a sawtooth zipper.
// A camera-facing ribbon keeps one smooth gold stroke from tee to landing.
function makeRibbon(pts,width){
  const curve=new THREE.CatmullRomCurve3(pts), n=96;
  const pos=new Float32Array((n+1)*2*3), idx=[];
  for (let i=0;i<n;i++){ const a=i*2; idx.push(a,a+1,a+2, a+1,a+3,a+2); }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  geo.setIndex(idx);
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0xFFE7A3,side:THREE.DoubleSide}));
  mesh.renderOrder=18; mesh.frustumCulled=false;
  mesh.userData={curve,n,width,frac:0};
  updateRibbon(mesh,0);
  return mesh;
}
function updateRibbon(mesh,frac){
  if (!mesh?.userData?.curve) return;
  const {curve,n,width}=mesh.userData; mesh.userData.frac=frac;
  const pos=mesh.geometry.attributes.position;
  const camDir=camera.getWorldDirection(mesh.userData.dir||(mesh.userData.dir=new THREE.Vector3()));
  const side=new THREE.Vector3(), tan=new THREE.Vector3();
  for (let i=0;i<=n;i++){
    const p=curve.getPoint(i/n); curve.getTangent(i/n,tan);
    side.crossVectors(tan,camDir);
    if (side.lengthSq()<1e-8) side.set(1,0,0);
    side.normalize().multiplyScalar(width/2);
    pos.setXYZ(i*2, p.x-side.x, p.y-side.y, p.z-side.z);
    pos.setXYZ(i*2+1, p.x+side.x, p.y+side.y, p.z+side.z);
  }
  pos.needsUpdate=true;
  const steps=Math.max(0,Math.min(n,Math.floor(n*frac)));
  mesh.geometry.setDrawRange(0, steps*6);
}
/* the next shot re-frames the camera: keep earlier ribbons turned toward it so they never go edge-on */
const fwd=new THREE.Vector3();
function faceRibbons(){ if (!S?.tracers?.length) return; camera.getWorldDirection(fwd); for (const tr of S.tracers) if (tr.visible&&tr.userData.dir.distanceToSquared(fwd)>1e-5) updateRibbon(tr,tr.userData.frac); }
function setLinePts(line,pts){ line.geometry.dispose(); line.geometry=new THREE.BufferGeometry().setFromPoints(pts); }
function updateAim(announce=false){
  if (!S) return;
  ring.visible=aimLine.visible=aimDots.visible=false; S.aimLie=null; S.aimApex=0; if (S.phase!=='swing'){ invalidate(); return; }
  const c=bag()[S.club], p=predict(S.aim,c,S.strat), champ=S.mode==='champ';
  const len=champ?Math.min(60,p.carry)/YD:p.carry/YD;
  const pts=[];
  if (champ){
    for (let i=0;i<=24;i++) pts.push(world(move(S.ball,S.aim,len*i/24),0.3));
    aimDots.material.color.setHex(0xFFE29A);
  } else {
    const straight=move(S.ball,S.aim,len), bend=[p.end[0]-straight[0],p.end[1]-straight[1]];
    const hArc=clamp(p.carry*S.s/YD*0.11,0.35,2.35); S.aimApex=hArc;
    for (let i=0;i<=24;i++){ const k=i/24, q=move(S.ball,S.aim,len*k); const v=world([q[0]+bend[0]*k*k,q[1]+bend[1]*k*k],0.24); v.y+=4*hArc*k*(1-k); pts.push(v); }
    S.aimLie=lieAt(p.end);
    const col=LIE_COL[S.aimLie]??0xFFE3A1;
    ring.children[0].material.color.setHex(col);
    aimDots.material.color.setHex(col);
    ring.position.copy(world(p.end,0.32)); ring.visible=true;
    if (announce&&!S.demo){ const warn=S.aimLie==='water'||S.aimLie==='ob'||S.aimLie==='building'; S.msg=t(warn?'aimWarn':'aimTo',{lie:t('lie_'+S.aimLie)}); const head=t('stroke',{n:S.strokes+1})+' · '+t('toPin',{d:Math.round(dYd(S.ball,pin()))})+' · '+t('lie_'+S.lieNow)+' · '; $('#status').textContent=head+S.msg; }
  }
  setLinePts(aimLine,pts); aimLine.computeLineDistances(); aimLine.visible=true;
  { const curve=new THREE.CatmullRomCurve3(pts), n=Math.max(2,Math.min(40,Math.round(curve.getLength()/0.34))); for (let i=0;i<n;i++){ const q=curve.getPoint((i+1)/n); m4.makeTranslation(q.x,q.y,q.z); aimDots.setMatrixAt(i,m4); } aimDots.count=n; aimDots.instanceMatrix.needsUpdate=true; aimDots.visible=true; }
  invalidate();
}
const can=()=>S&&!busy&&!S.opening&&(S.phase==='swing'||S.phase==='putt');
export function setStrategy(s){ if (!can()||S.phase!=='swing') return; Sound.unlock(); Sound.play('tick'); S.strat=s; S.aim=autoAim(); hud(); updateAim(true); }
export function stepClub(d){ if (!can()||S.phase!=='swing') return; const list=bag(), lo=minClubIndex(list,S.lieNow), next=clamp(S.club+d,lo,list.length-1); if (next===S.club) return; Sound.play('tick'); S.club=next; hud(); updateAim(true); }
export function switchBag(){ if (!can()||S.phase!=='swing') return; save.bag=save.bag==='classic'?'standard':'classic'; persist(); pickShot(); hud(); updateAim(true); }
export function nudge(dir){ if (!can()) return; if (S.phase==='swing'){ S.aim+=dir*2*RAD; updateAim(true); } else { S.putt.off=clamp(S.putt.off+dir*0.6*RAD,-0.5,0.5); puttAim(); hud(); } }

/* ---------- tap / drag on the model to aim ---------- */
const ray=new THREE.Raycaster(), ndc=new THREE.Vector2(), hit=new THREE.Vector3();
let dragging=false;
function aimAt(e){
  if (!can()) return; ndc.set(e.clientX/vw*2-1, -(e.clientY/vh)*2+1); ray.setFromCamera(ndc,camera);
  const y=S.phase==='swing'?ball.position.y:0; if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-y),hit)) return;
  if (S.phase==='swing'){ const p=[hit.x/S.s,hit.z/S.s]; if (dist(p,S.ball)<3) return; S.aim=angTo(S.ball,p); updateAim(true); }
  else { const b=S.putt.b, a=Math.atan2(hit.x-b[0],-(hit.z-b[1])); let off=a-Math.atan2(-b[0],b[1]); off=Math.atan2(Math.sin(off),Math.cos(off)); if (Math.abs(off)<0.5){ S.putt.off=off; puttAim(); puttLabels(); } }
}

/* ---------- swing meter ---------- */
let needle=0, busy=false;
const sweepNow=now=>{ const period=(S.phase==='putt'?1.25:MODES[S.mode].sweep*(firstSwing()?1.4:1))*1000; const k=(now%(period*2))/period; return k<1?k:2-k; };
export function strike(u){ if (!can()) return; const v=u??needle; return S.phase==='swing'?swing(v):putt(v); }

function burst(pos,color,n,up,size=0.09){ const geo=new THREE.BufferGeometry(), p=new Float32Array(n*3), v=[]; for (let i=0;i<n;i++){ p.set([pos.x,pos.y,pos.z],i*3); const a=Math.random()*6.283, s=Math.random()*1.5; v.push([Math.cos(a)*s,up*(0.4+Math.random()),Math.sin(a)*s]); }
  geo.setAttribute('position',new THREE.BufferAttribute(p,3)); const pts=new THREE.Points(geo,new THREE.PointsMaterial({color,size:size*2,transparent:true})); fx.add(pts); particles.push({pts,v,t:0,floor:pos.y}); }
function splashRing(pos){ const m=new THREE.Mesh(new THREE.RingGeometry(0.18,0.27,28),new THREE.MeshBasicMaterial({color:0xE4F6F0,transparent:true,side:THREE.DoubleSide})); m.rotation.x=-Math.PI/2; m.position.copy(pos); m.position.y+=0.04; fx.add(m); tween(1100,k=>{ m.scale.setScalar(1+k*5); m.material.opacity=1-k; }).then(()=>disposeTree(m)); }
// v13: Danny's hard rule (2026-12-25 21:30) — no glass/acrylic hood. The shot keeps its sound and sparkle, with no hood and no veil-lifted callout.
function unveil(){ if (S.unveiled) return; S.unveiled=true; Sound.play('unveil'); burst(world(pin(),0.9),0xF7E19C,30,2.1,0.065); }

async function swing(u){
  const mine=S; busy=true; setTimeout(()=>Sound.unlock(),0);
  if (!S.demo){ save.swung=true; $('#swingb').classList.remove('coach'); }
  const list=bag(), lo=minClubIndex(list,S.lieNow); if (!clubAllowed(list[S.club],S.lieNow)) S.club=Math.max(lo,S.club);
  const m=MODES[S.mode], h=S.hole, c=list[S.club], strat=STRAT[S.strat], startLie=S.lieNow, start=[...S.ball];
  const e=u-0.5, miss=Math.max(0,Math.abs(e)-m.pure), sign=Math.sign(e);
  const kind=miss===0?'pure':e<0?(Math.abs(e)>0.22?'hook':'pull'):(Math.abs(e)>0.22?'slice':'push');
  S.acc.push(Math.max(0,1-Math.abs(e)*2));
  let spread=S.demo?0:(Math.random()-0.5)*0.035*strat.spread*(S.mode==='champ'?1.4:0.8);
  if (startLie==='rough'||startLie==='bunker'||startLie==='wood') spread*=2.2;
  const ang=S.aim+sign*miss*m.angle*strat.spread+spread;
  const gust=S.demo?1:0.7+Math.random()*0.75; const calm=S.wind.mph; S.wind.mph=calm*gust;
  const p=predict(ang,c,S.strat); S.wind.mph=calm; const shotBase=p.base;
  const vary=1-m.loss*miss+(S.demo?0:(Math.random()-0.5)*0.05*strat.spread);
  let carry=p.carry*vary, curveYd=(kind==='hook'?-1:kind==='slice'?1:0)*miss*carry*0.35;
  let lipped=false;
  if (startLie==='bunker' && !WEDGE.includes(c[0]) && Math.random()<(S.mode==='champ'?0.4:0.2)){ lipped=true; carry=6; curveYd=0; }
  let end=move(move(S.ball,ang,carry/YD),ang+Math.PI/2,(p.drift*(carry/p.carry)+curveYd)/YD);
  S.phase='flight'; S.strokes++; S.msg=t('m_'+kind)+(lipped?' · '+t('lipped'):''); hud(); ring.visible=aimLine.visible=aimDots.visible=false;
  Sound.play(startLie==='bunker'?'bunker':(c[1]>200?'wood':'iron'));
  if (kind==='pure'&&!lipped){ Sound.play('pure'); showCallout(t('callPure'),'hot'); burst(world(start,0.22),0xFFE394,24,1.6,0.075); tween(220,k=>{ camera.fov=28-1.3*Math.sin(k*Math.PI); camera.updateProjectionMatrix(); invalidate(); }); }
  // the demo's par-3 tee shot finds the green, a few metres from the flag
  if (S.demo&&h.par===3){ const p0=pin(); end=[p0[0]+2.4,p0[1]+3.2]; }
  // flight: launch along the start line, bend with wind and spin
  const bend=[end[0]-move(start,ang,dist(start,end))[0], end[1]-move(start,ang,dist(start,end))[1]];
  const apex=clamp(carry*S.s/YD*0.2*(1+Math.max(0,-p.tail)*S.wind.mph*0.012),0.6,6);
  const from=world(start,0.17), to=world(end,0.17), L=dist(start,end);
  const pts=[]; for (let i=0;i<=48;i++){ const k=i/48, q=move(start,ang,L*k); const x=(q[0]+bend[0]*k*k)*S.s, z=(q[1]+bend[1]*k*k)*S.s; pts.push(new THREE.Vector3(x, lerp(from.y,to.y,k)+4*apex*k*(1-k), z)); }
  for (const prev of S.tracers){ prev.material.color.setHex(0xE8D8B0); prev.material.transparent=true; prev.material.opacity=0.42; prev.material.needsUpdate=true; }
  S.tracer=makeRibbon(pts,0.12); S.tracer.geometry.setDrawRange(0,0); scene.add(S.tracer); S.tracers.push(S.tracer);
  const g0={t:goal.t.clone(),dist:goal.dist};
  await tween(lipped?500:S.demo?1550:1900,k=>{ const f=Math.sin(Math.PI*Math.min(1,k*0.92))*(S.demo?1:0.6); goal.t.copy(g0.t).lerp(ball.position,0.34*f); goal.dist=g0.dist*(1-0.14*f);  const i=k*48, a=pts[Math.floor(i)], b=pts[Math.min(48,Math.floor(i)+1)]; ball.position.lerpVectors(a,b,i%1); updateRibbon(S.tracer,k); if (k>(S.demo?0.16:0.34)) unveil(); });
  if (S!==mine) return;
  goal.t.copy(g0.t); goal.dist=g0.dist;
  // ground game
  end=[end[0], clamp(end[1],-h.halfL+3,h.halfL-3)];
  let lie=lieAt(end), rest=[...end], note='';
  if (lie==='fairway'||lie==='green'||lie==='path'||lie==='tee'){
    const cand=rollOut(end,ang,c[1],S.strat,p,startLie);
    if (dist(end,cand)>0.5){ const a=world(end,0.17), b=world(cand,0.17), hopH=clamp(dist(end,cand)*S.s*0.16,0.12,0.52); let hopped=false; await tween(S.demo?450:620,k=>{ const ek=1-(1-k)*(1-k); ball.position.lerpVectors(a,b,ek); const bounce=k<0.65?hopH*Math.abs(Math.sin(k/0.65*Math.PI*2))*Math.pow(1-k/0.65,1.4):0; ball.position.y+=bounce; if (!hopped&&k>0.32){ hopped=true; Sound.play('tick'); } }); if (S!==mine) return; rest=cand; lie=lieAt(rest); }
  }
  if (lie==='ob'||lie==='building'){ S.strokes++; S.pen++; rest=start; lie=startLie; note=t('ob'); Sound.play('land'); await wait(500); }
  else if (lie==='water'){ Sound.play('water'); showCallout(t('callWater'),'water'); const wp=ball.position.clone(); burst(wp,0xD6F0EA,70,3.2); splashRing(wp); ball.visible=false; syncShadow(); await wait(650); if (S!==mine) return;
    S.strokes++; S.pen++; note=t('penalty');
    const dx=start[0]-end[0], dz=start[1]-end[1], n=Math.hypot(dx,dz)||1; let drop=null;
    for (let d=2;d<n-2;d+=2){ const q=[end[0]+dx/n*(d+3),end[1]+dz/n*(d+3)]; if (!['water','green','ob','building'].includes(lieAt([end[0]+dx/n*d,end[1]+dz/n*d]))&&!['water','ob','building'].includes(lieAt(q))){ drop=q; break; } }
    rest=drop||start; lie=drop?lieAt(drop):startLie; ball.visible=true; }
  else if (lie==='bunker'){ Sound.play('bunker'); showCallout(t('callSand')); burst(ball.position.clone(),0xEADDBB,60,2.4); S.sand=true; }
  else { Sound.play('land'); landRing(ball.position.clone(),lie==='green'?0xFFE6A3:0xD7F0BE); burst(ball.position.clone(),0x8FB36A,18,1.2,0.055); if (lie==='rough'||lie==='wood') S.rough=true; }
  const shot=Math.round(dYd(start,rest)); S.ball=rest; S.lieNow=lie; ball.position.copy(world(rest,0.17));
  S.shots.push({club:c[0],yd:shot,lie,kind});
  if (lie!=='water'&&lie!=='ob'&&lie!=='building'){ const dot=new THREE.Mesh(new THREE.CircleGeometry(0.11,14),new THREE.MeshBasicMaterial({color:0xE8C978,transparent:true,opacity:0.85,side:THREE.DoubleSide,depthWrite:false})); dot.rotation.x=-Math.PI/2; dot.position.copy(world(rest,0.04)); dot.renderOrder=6; scene.add(dot); S.shotDots.push(dot); }
  const toPin=dist(rest,pin()), holed=toPin<0.9;
  if (!holed&&!note&&lie==='green'){ burst(world(rest,0.22),0xFFE394,34,2.2,0.075); if (!S.demo) Sound.play('pure'); }
  if (!holed&&!note&&lie==='green'){ const yd=(toPin*YD).toFixed(1); showCallout(toPin*YD<=4?t('callPin',{d:yd}):t('callGreen',{d:yd}),toPin*YD<=4?'hot':''); }
  S.msg=note||(t('m_'+kind)+' · '+t('res',{club:c[0],d:shot,lie:t('lie_'+lie)}));
  hud(); await wait(S.demo?420:700); if (S!==mine) return;
  busy=false;
  if (holed){ Sound.play('cup'); S.msg=S.strokes===1?t('ace'):t('lie_holed'); return finish(); }
  if (S.strokes>=h.par+5){ S.msg=t('pickup'); S.strokes=h.par+5; return finish(); }
  if (canPutt(rest)) return startPutting();
  nextShot();
}
/** set up the next full or short shot from wherever the ball now lies */
function nextShot(){
  S.hold=false; S.phase='swing'; S.strat=['rough','bunker','wood'].includes(S.lieNow)?'recovery':'safe'; pickShot(); hud(); frame(); updateAim();
}
/** a putt that ran well off the green (or a long way past) goes back to the model for a chip */
function leaveGreen(){
  hideCallout(); disposeTree(S.putt.scene); S.putt=null; S.lieNow=lieAt(S.ball); ball.visible=true; ball.position.copy(world(S.ball,0.17)); for (const tr of (S.tracers||[])) tr.visible=false; shadowDirty=true; nextShot(); resize();
}


/* v13: walnut display case around the close-up green, fitted to the visible play area so the
   putting payoff still reads as the museum diorama rather than a flat striped green. */
function makePuttTray(){
  const g=new THREE.Group(); g.name='puttTray';
  const wood=walnutMat(1.4,1.4), brass=brassMat();
  const rail=(w,d)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,0.34,d),wood); m.position.y=0.55; m.castShadow=false; return m; };
  const lip=(w,d)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,0.05,d),brass); m.position.y=0.74; return m; };
  g.userData.parts={};
  for (const side of ['n','s','e','w']){
    const r=rail(1,1), l=lip(1,1); r.name=side; l.name=side+'lip'; g.add(r,l); g.userData.parts[side]={r,l};
  }
  const rivet=new THREE.SphereGeometry(0.16,8,6,0,6.3,0,1.4);
  g.userData.rivets=[0,1,2,3].map(()=>{ const m=new THREE.Mesh(rivet,brass); g.add(m); return m; });
  g.visible=false; return g;
}
const _trayRay=new THREE.Vector3(), _trayDir=new THREE.Vector3();
function groundAt(sx,sy){
  _trayRay.set((sx/vw)*2-1, -(sy/vh)*2+1, 0.5).unproject(camera);
  _trayDir.copy(_trayRay).sub(camera.position);
  if (Math.abs(_trayDir.y)<1e-5) return null;
  const t=(0-camera.position.y)/_trayDir.y; if (t<=0) return null;
  return camera.position.clone().addScaledVector(_trayDir,t);
}
function fitPuttTray(){
  const P=S&&S.putt; if (!P||!P.tray||!camera) return;
  place(camera,cam); camera.setViewOffset(vw,vh,cam.ox,cam.oy,vw,vh); camera.updateMatrixWorld(true); camera.updateProjectionMatrix();
  const gap=$('#gap').getBoundingClientRect(), chips=$('#chips').getBoundingClientRect(), status=$('#status').getBoundingClientRect(), tray=$('#tray').getBoundingClientRect();
  const top=Math.max(gap.top+2, chips.bottom-10);   // let the far rail sit high enough that the flag clears it
  const botLimit=status.height>2?status.top-5:Math.min(gap.bottom, tray.top)-6;
  const bottom=Math.min(botLimit, tray.top-8);
  const left=10, right=vw-10;
  if (bottom-top<80 || right-left<80){ P.tray.visible=false; return; }
  const corners=[[left,top],[right,top],[right,bottom],[left,bottom]].map(([x,y])=>groundAt(x,y));
  if (corners.some(c=>!c)){ P.tray.visible=false; return; }
  const az=cam.az, rx=Math.cos(az), rz=-Math.sin(az), fx=-Math.sin(az), fz=-Math.cos(az);
  const cx=cam.t.x, cz=cam.t.z;
  let minR=1e9,maxR=-1e9,minF=1e9,maxF=-1e9;
  for (const c of corners){ const dx=c.x-cx, dz=c.z-cz; const r=dx*rx+dz*rz, f=dx*fx+dz*fz; minR=Math.min(minR,r); maxR=Math.max(maxR,r); minF=Math.min(minF,f); maxF=Math.max(maxF,f); }
  const spanR=maxR-minR, spanF=maxF-minF;
  if (!(spanR>1&&spanF>1)){ P.tray.visible=false; return; }
  const thick=Math.max(0.28, Math.min(spanR,spanF)*0.045);
  const inset=thick*0.55;
  minR+=inset; maxR-=inset; minF+=inset; maxF-=inset;
  const midR=(minR+maxR)/2, midF=(minF+maxF)/2;
  const width=maxR-minR, depth=maxF-minF;
  const g=P.tray; g.visible=true;
  g.position.set(cx+rx*midR+fx*midF, 0, cz+rz*midR+fz*midF);
  g.rotation.y=az;
  const set=(side,x,z,w,d,lx,lz,lw,ld)=>{
    const {r,l}=g.userData.parts[side];
    r.scale.set(w,1,d); r.position.set(x,0.55,z);
    l.scale.set(lw,1,ld); l.position.set(lx,0.74,lz);
  };
  // local +z is the group's forward after rotation.y = az? Box is axis aligned in local space.
  // rotation.y = az maps local +z toward (sin(az), cos(az)), which is toward the camera (screen down).
  const brassW=Math.max(0.06, thick*0.22);
  set('n', 0, -depth/2, width+thick, thick, 0, -depth/2+thick*0.32, width, brassW);
  set('s', 0,  depth/2, width+thick, thick, 0,  depth/2-thick*0.32, width, brassW);
  set('w', -width/2, 0, thick, depth+thick, -width/2+thick*0.32, 0, brassW, depth);
  set('e',  width/2, 0, thick, depth+thick,  width/2-thick*0.32, 0, brassW, depth);
  const cornersLocal=[[-width/2,-depth/2],[width/2,-depth/2],[width/2,depth/2],[-width/2,depth/2]];
  g.userData.rivets.forEach((m,i)=>{ m.position.set(cornersLocal[i][0],0.72,cornersLocal[i][1]); const sc=Math.max(0.7,thick*1.6); m.scale.setScalar(sc); });
}

/* ---------- close-up putting ---------- */
/* slope = DEM macro gradient at the green (about 90 m grid) + a small seeded, stylised micro-break */
function makePutt(at=S.ball){
  const h=S.hole, p=pin(), r=rng(h.key+'green'), el=h.elev;
  let gx=el.has?el.gx:0, gz=el.has?el.gz:0; const m=Math.hypot(gx,gz); if (m>0.022){ gx*=0.022/m; gz*=0.022/m; }
  const a=r()*6.283, mm=0.007+r()*0.011; gx+=Math.cos(a)*mm; gz+=Math.sin(a)*mm;
  const p1=r()*6.283, p2=r()*6.283;
  const height=(x,z)=>gx*x+gz*z-0.006/0.35*Math.cos(x*0.35+p1)+0.006/0.3*Math.sin(z*0.3+p2)+0.006/0.35*Math.cos(p1)-0.006/0.3*Math.sin(p2);
  const grad=(x,z)=>[gx+0.006*Math.sin(x*0.35+p1), gz+0.006*Math.cos(z*0.3+p2)];
  const b=[at[0]-p[0],at[1]-p[1]];
  const lie=(x,z)=>lieAt([x+p[0],z+p[1]]);
  const P={ b, off:0, height, grad, lie, gx, gz, t:0 };
  const d=Math.hypot(b[0],b[1]), R=puttRadius(d), sc=new THREE.Scene(); sc.background=new THREE.Color('#0d241b');
  const N=QUALITY.soft?768:QUALITY.desktop?1536:1024, c=canvas(N,N), g=c.getContext('2d'), k=N/(2*R);
  const COL={ green:'#48965C', fairway:'#608E54', rough:'#3A6238', bunker:'#E2D6B8', water:'#225E6C', path:'#B6A88A', wood:'#22462F', tee:'#70A464', building:'#8C6050' };
  const T=q=>[(q[0]-p[0]+R)*k,(q[1]-p[1]+R)*k];
  const shape=f=>{ g.beginPath(); for (const ring of f.r){ ring.forEach((q,i)=>{ const [x,y]=T(q); i?g.lineTo(x,y):g.moveTo(x,y); }); if (!f.open) g.closePath(); } };
  const stripes=(a1,a2,w,ang)=>{ g.save(); g.clip('evenodd'); g.translate(N/2,N/2); g.rotate(ang); for (let x=-N,i=0;x<N;x+=w*k,i++){ g.fillStyle=i%2?a1:a2; g.fillRect(x,-N,w*k+1,2*N); } g.restore(); };
  g.fillStyle=COL.rough; g.fillRect(0,0,N,N);
  if (h.sea){ for (let j=0;j<160;j++) for (let i=0;i<160;i++){ const x=(i+0.5)/160*2*R-R, z=(j+0.5)/160*2*R-R; if (lie(x,z)==='water'){ g.fillStyle=COL.water; g.fillRect(i*N/160-1,j*N/160-1,N/160+2,N/160+2); } } }
  g.lineJoin=g.lineCap='round';
  for (const kind of ['wood','fairway','water','tee','green','bunker','building','path']) for (const f of h.features.filter(f=>f.k===kind||(kind==='wood'&&f.k==='scrub'))){
    shape(f);
    if (f.open){ if (kind==='path'){ g.strokeStyle=COL.path; g.lineWidth=1.9*k; g.stroke(); } continue; }
    if (kind==='green'||kind==='fairway'){ g.strokeStyle=kind==='green'?'#66A468':'#4C7C46'; g.lineWidth=(kind==='green'?1.5:1)*k; g.stroke(); }
    if (kind==='bunker'){ g.strokeStyle='#2C4C2E'; g.lineWidth=0.6*k; g.stroke(); }
    if (kind==='water'){ g.strokeStyle='#8E7B55'; g.lineWidth=0.9*k; g.stroke(); }
    g.fillStyle=COL[kind]; g.fill('evenodd');
    if (kind==='green') stripes('rgba(255,255,220,.075)','rgba(0,30,10,.075)',1.3,0.62);
    if (kind==='fairway') stripes('rgba(255,255,220,.07)','rgba(0,30,10,.08)',2.6,-0.62);
    if (kind==='bunker'){ g.save(); g.clip('evenodd'); g.strokeStyle='rgba(130,104,62,.4)'; g.lineWidth=Math.max(1.5,0.07*k); const q=f.r[0], [cx,cy]=T([q.reduce((a,v)=>a+v[0],0)/q.length+2,q.reduce((a,v)=>a+v[1],0)/q.length+2]); for (let rr=0.6;rr<16;rr+=0.45){ g.beginPath(); g.arc(cx,cy,rr*k,0,6.3); g.stroke(); } g.restore(); }
  }
  // velvet nap: fine two-tone fibres
  { const q=rng(h.key+'nap'); g.lineWidth=Math.max(1,0.022*k); for (const col of ['rgba(235,255,215,.11)','rgba(0,24,8,.14)']){ g.strokeStyle=col; g.beginPath(); for (let i=0;i<22000;i++){ const x=q()*N, y=q()*N, an=q()*6.283, l=0.05*k+q()*0.08*k; g.moveTo(x,y); g.lineTo(x+Math.cos(an)*l,y+Math.sin(an)*l); } g.stroke(); } }
  // contour lines every 5 cm, traced as smooth vectors
  { const M=150, H=new Float32Array((M+1)*(M+1)); for (let j=0;j<=M;j++) for (let i=0;i<=M;i++) H[j*(M+1)+i]=height(i/M*2*R-R,j/M*2*R-R)/0.05;
    g.strokeStyle='rgba(225,255,205,.34)'; g.lineWidth=Math.max(1.5,0.045*k); g.beginPath();
    for (let j=0;j<M;j++) for (let i=0;i<M;i++){ const v=[H[j*(M+1)+i],H[j*(M+1)+i+1],H[(j+1)*(M+1)+i+1],H[(j+1)*(M+1)+i]], cs=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];
      for (let L=Math.ceil(Math.min(...v));L<=Math.max(...v);L++){ const pts=[]; for (let e=0;e<4;e++){ const a0=v[e], a1=v[(e+1)%4]; if ((a0<L)!==(a1<L)){ const u=(L-a0)/(a1-a0), q0=cs[e], q1=cs[(e+1)%4]; pts.push([(q0[0]+(q1[0]-q0[0])*u)*N/M,(q0[1]+(q1[1]-q0[1])*u)*N/M]); } } if (pts.length>=2){ g.moveTo(...pts[0]); g.lineTo(...pts[1]); } } }
    g.stroke(); }
  const EX=3; P.y=(x,z)=>height(x,z)*EX;
  const geo=new THREE.PlaneGeometry(2*R,2*R,72,72); geo.rotateX(-Math.PI/2); const pos=geo.attributes.position; for (let i=0;i<pos.count;i++) pos.setY(i,P.y(pos.getX(i),pos.getZ(i))); geo.computeVertexNormals();
  const texm=tex(c); sc.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:texm})));
  sc.add(new THREE.HemisphereLight(0xeef4ff,0x4a4030,1.9)); const dl=new THREE.DirectionalLight(0xffe6bb,1.6); dl.position.set(-8,9,4); sc.add(dl);
  const cr=MODES[S.mode].cup*1.35;
  const cup=new THREE.Mesh(new THREE.CircleGeometry(cr,24),new THREE.MeshBasicMaterial({color:0x07100b,polygonOffset:true,polygonOffsetFactor:-4})); cup.rotation.x=-Math.PI/2; cup.position.y=0.012; sc.add(cup);
  const cupLip=new THREE.Mesh(new THREE.RingGeometry(cr*0.86,cr*1.04,28),new THREE.MeshBasicMaterial({color:0xEFE7D4,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-5})); cupLip.rotation.x=-Math.PI/2; cupLip.position.y=0.015; sc.add(cupLip);
  const cupRim=new THREE.Mesh(new THREE.RingGeometry(cr*1.04,cr*1.26,28),new THREE.MeshBasicMaterial({color:0xC5A25D,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-5})); cupRim.rotation.x=-Math.PI/2; cupRim.position.y=0.016; sc.add(cupRim); P.cupRim=cupRim;
  const pf=makeFlag(); pf.position.y=0; pf.rotation.y=Math.atan2(S.wind.tail,S.wind.cross); sc.add(pf); P.flag=pf;
  // v13: the far walnut rail can cover the flag when the cup sits near it. Keep the flag readable on top of the rail.
  // v13: the close-up ball was a speck (~6 CSS px). Draw it larger, with a dark rim and a contact shadow,
  // so the putting payoff is readable. Physics still uses the real ball/cup sizes.
  P.ball=new THREE.Mesh(new THREE.SphereGeometry(PUTT_BALL_R,20,14),new THREE.MeshStandardMaterial({color:0xfffdf4,roughness:0.28,emissive:0x8a8470})); sc.add(P.ball);
  P.rim=new THREE.Mesh(new THREE.RingGeometry(PUTT_BALL_R*0.92,PUTT_BALL_R*1.28,24),new THREE.MeshBasicMaterial({color:0x1a2a1c,transparent:true,opacity:0.55,side:THREE.DoubleSide,depthWrite:false})); P.rim.rotation.x=-Math.PI/2; sc.add(P.rim);
  P.shadow=new THREE.Mesh(new THREE.CircleGeometry(PUTT_BALL_R*1.15,18),new THREE.MeshBasicMaterial({color:0x06130d,transparent:true,opacity:0.42,depthWrite:false})); P.shadow.rotation.x=-Math.PI/2; sc.add(P.shadow);
  P.tray=makePuttTray(); sc.add(P.tray);
  P.beads=new THREE.InstancedMesh(new THREE.SphereGeometry(0.056,6,4),new THREE.MeshBasicMaterial({color:0xEEFFC2}),110); P.beads.frustumCulled=false; sc.add(P.beads);
  P.seeds=[...Array(110)].map(()=>{ const a2=r()*6.283, q=Math.sqrt(r())*Math.min(9,d+3); return [Math.cos(a2)*q-0+b[0]/2*r(), Math.sin(a2)*q+b[1]/2*r(), r()]; });
  P.line=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineDashedMaterial({color:0xfff2c8,dashSize:0.3,gapSize:0.2,depthTest:false,transparent:true})); sc.add(P.line);
  P.path=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x8fe3ff,depthTest:false,transparent:true})); sc.add(P.path);
  P.particles=[]; P.scene=sc; P.R=R; return P;
}
// the close-up covers the cup plus the ball: 24 m around the pin is enough for putts up to 15 m, longer ones build a wider one
const puttRadius=d=>Math.max(24,d+9);
const PUTT_BALL_R=0.2;   // visual only; v12 drew 0.11
const putDist=()=>Math.hypot(S.putt.b[0],S.putt.b[1]);
const putMax=()=>Math.max(3,putDist()*1.7);
function puttAngle(){ const b=S.putt.b; return Math.atan2(-b[0],b[1])+S.putt.off; }
/** roll simulation; "power" is the distance the ball would run on a flat green */
function simulate(power,ang){
  const P=S.putt, m=MODES[S.mode], DEC=0.6, v0=Math.sqrt(2*DEC*power), dt=1/120; let x=P.b[0], z=P.b[1], vx=Math.sin(ang)*v0, vz=-Math.cos(ang)*v0, holed=false, lip=false; const path=[[x,z]];
  for (let i=0;i<2400;i++){
    const sp=Math.hypot(vx,vz), [gx,gz]=P.grad(x,z); const l=P.lie(x,z), dec=DEC*(l==='green'?1:l==='fairway'?1.7:3.2);
    const ax=-7*gx, az=-7*gz;
    if (sp<0.04 && Math.hypot(ax,az)<dec) break;
    const k=sp>0?Math.max(0,sp-dec*dt)/sp:0; vx=vx*k+ax*dt; vz=vz*k+az*dt; x+=vx*dt; z+=vz*dt;
    if (i%4===0) path.push([x,z]);
    if (l==='water'||l==='ob') break;
    const dc=Math.hypot(x,z);
    if (dc<m.cup){ if (Math.hypot(vx,vz)<m.cupSpeed){ holed=true; path.push([0,0]); break; } if (!lip){ lip=true; const nx=-vz, nz=vx, s=(x*nx+z*nz)<0?-1:1, v=Math.hypot(vx,vz); vx=vx*0.55+nx/v*s*v*0.3; vz=vz*0.55+nz/v*s*v*0.3; } }
  }
  return { path, holed, lip, end:path[path.length-1] };
}
function puttIdealU(){
  const P=S.putt, d=putDist(), mx=putMax();
  if (!P||S.mode!=='club') return clamp(d/mx,0.08,0.96);
  const a=puttAngle(), ux=-P.b[0]/(d||1), uz=-P.b[1]/(d||1);
  let lo=Math.max(0.15,d*0.35), hi=mx*0.98, best=d, holedP=0;
  for (let i=0;i<10;i++){
    const mid=(lo+hi)*0.5, r=simulate(mid,a);
    if (r.holed){ holedP=mid; break; }
    const along=r.end[0]*ux+r.end[1]*uz;
    if (along<0.45) lo=mid; else hi=mid;
    best=mid;
  }
  if (!holedP){
    let bestGap=1e9;
    for (let j=0;j<=14;j++){ const p=lerp(Math.max(0.15,d*0.4),mx*0.96,j/14); if (simulate(p,a).holed && Math.abs(p-best)<bestGap){ bestGap=Math.abs(p-best); holedP=p; } }
  }
  return clamp((holedP||best)/mx,0.08,0.96);
}
function puttBurst(color,n){
  const P=S.putt; if (!P) return;
  const geo=new THREE.BufferGeometry(), p=new Float32Array(n*3), v=[];
  for (let i=0;i<n;i++){ p.set([0,0.08,0],i*3); const a=Math.random()*6.283, sp=0.6+Math.random()*1.6; v.push([Math.cos(a)*sp,1.4+Math.random()*1.9,Math.sin(a)*sp]); }
  geo.setAttribute('position',new THREE.BufferAttribute(p,3));
  const pts=new THREE.Points(geo,new THREE.PointsMaterial({color,size:0.14,transparent:true}));
  P.scene.add(pts); P.particles.push({pts,v,t:0});
}
function puttAim(quiet=false){
  const P=S.putt, a=puttAngle(), d=putDist(), lift=(q,h)=>new THREE.Vector3(q[0],P.y(q[0],q[1])+h,q[1]);
  const pts=[]; for (let i=0;i<=20;i++){ const k=d*i/20; pts.push(lift([P.b[0]+Math.sin(a)*k,P.b[1]-Math.cos(a)*k],0.06)); }
  setLinePts(P.line,pts); P.line.computeLineDistances();
  const prevOn=!!P.onLine; P.onLine=false;
  if (S.mode==='club'){
    const sim=simulate(puttIdealU()*putMax(),a); P.onLine=!!sim.holed;
    P.path.material.color.setHex(P.onLine?0xFFE88A:0x8fe3ff);
    const keep=P.onLine?sim.path:sim.path.slice(0,Math.max(2,Math.ceil(sim.path.length*0.78)));
    setLinePts(P.path,keep.map(q=>lift(q,0.07)));
    if (!quiet&&!prevOn&&P.onLine&&!S.demo&&S.phase==='putt') Sound.play('lock');
  }
  if (P.cupRim){ P.cupRim.material.color.setHex(P.onLine?0xFFE88A:0xC5A25D); P.cupRim.scale.setScalar(P.onLine?1.12:1); }
  $('#swingb').classList.toggle('on-line',P.onLine);
  $('#aimoff').classList.toggle('on-line',P.onLine);
  P.path.visible=S.mode==='club'; invalidate();
}
function puttLabels(){
  const P=S.putt; if (!P) return; const d=putDist(), cm=Math.round(Math.abs(Math.tan(P.off)*d)*100);
  $('#aimoff').textContent=t('aimOff',{s:cm<2?t('aimC'):t(P.off<0?'aimLft':'aimRgt',{d:cm})});
  const [gx,gz]=[P.gx,P.gz], fx_=-P.b[0]/(d||1), fz=-P.b[1]/(d||1), fwd=-gx*fx_-gz*fz, rgt=-gx*(-fz)-gz*fx_;
  const m=Math.hypot(gx,gz); let dir=''; if (Math.abs(fwd)>m*0.38) dir+=t(fwd>0?'up':'down'); if (Math.abs(rgt)>m*0.38) dir+=(dir&&lang==='en'?' + ':'')+t(rgt>0?'right':'left');
  $('#slope').textContent=t('puttHead',{d:(d*YD).toFixed(1)})+' · '+t('slopeRead',{p:(m*100).toFixed(1),d:dir})+' · '+t('beadsHint');
  $('#target').style.left=(puttIdealU()*100).toFixed(1)+'%';
}
// v6: build the close-up putting scene while the player is still on the tee and link its programs a few
// objects at a time (compileAsync), so entering the green does not stall the main thread / heartbeat.
let puttCache=null;
async function prebuildPutt(mine, live){
  await nextFrame(); await nextFrame();
  if (!live()||S.putt||S.phase!=='swing'||puttCache) return;
  const g=pin(); let P; try{ P=makePutt([g[0],g[1]+10]); }catch{ return; }
  if (QUALITY.soft) lighten(P.scene);
  await nextFrame();
  if (!live()||S.putt){ disposeTree(P.scene); return; }
  await uploadTextures(P.scene,()=>live()&&!S.putt);
  await warmPrograms(P.scene,camera,()=>live()&&!S.putt);
  if (!live()||S.putt){ disposeTree(P.scene); return; }
  puttCache={key:mine.hole.key,P};
}
function startPutting(){
  if (dist(S.ball,pin())>PUTT_MAX) return nextShot();   // safety net: never a putt from off the model's green
  hideCallout(); S.phase='putt'; const g=pin(), rel=[S.ball[0]-g[0],S.ball[1]-g[1]], ready=puttCache&&puttCache.key===S.hole.key&&puttCache.P.R>=puttRadius(Math.hypot(...rel));
  if (puttCache&&!ready) disposeTree(puttCache.P.scene);
  if (ready){ S.putt=puttCache.P; S.putt.b=rel; S.putt.off=0; } else { S.putt=makePutt(); if (QUALITY.soft) lighten(S.putt.scene); }
  puttCache=null; if (!S.unveiled) S.unveiled=true;
  S.msg=t('onGreen',{d:(putDist()*YD).toFixed(1)}); const P=S.putt;
  P.ball.position.set(P.b[0],P.y(...P.b)+PUTT_BALL_R,P.b[1]); if (P.rim){ P.rim.position.set(P.b[0],P.y(...P.b)+0.02,P.b[1]); P.rim.visible=true; } if (P.shadow){ P.shadow.position.set(P.b[0],P.y(...P.b)+0.015,P.b[1]); P.shadow.visible=true; } puttAim(true); hud(); resize(); Sound.play('slide');
  const k0=cam.dist*1.7; tween(700,k=>{ cam.dist=lerp(k0,goal.dist,ease(k)); });
}
async function putt(u){
  const mine=S, P=S.putt; busy=true; Sound.unlock(); Sound.play('tick');
  const d=putDist(), power=Math.max(0.15,u*putMax()); S.acc.push(Math.max(0,1-Math.abs(u*putMax()-d)/d-Math.abs(P.off)*3));
  const res=simulate(power,puttAngle()); S.strokes++; S.putts++; S.phase='rolling'; P.line.visible=P.path.visible=false; S.msg=t('rolling'); hud();
  const path=res.path; await tween(clamp(path.length*33,500,3500),k=>{ const i=k*(path.length-1), a=path[Math.floor(i)], b=path[Math.min(path.length-1,Math.floor(i)+1)], x=lerp(a[0],b[0],i%1), z=lerp(a[1],b[1],i%1); const gy=P.y(x,z); P.ball.position.set(x,gy+PUTT_BALL_R,z); if (P.rim) P.rim.position.set(x,gy+0.02,z); if (P.shadow) P.shadow.position.set(x,gy+0.015,z); });
  if (S!==mine) return;
  if (res.holed){ Sound.play('cup'); puttBurst(0xFFE484,32); puttBurst(0xFFF7DC,16); if (S.putts===1||d*YD>=4) showCallout(t('callDrained'),'hot'); if (P.shadow) P.shadow.visible=false; await tween(300,k=>{ P.ball.position.set(Math.cos(k*14)*0.07*(1-k),PUTT_BALL_R-k*(PUTT_BALL_R+0.11),Math.sin(k*14)*0.07*(1-k)); if (P.rim) P.rim.visible=false; }); P.ball.visible=false; S.msg=t('holed',{n:S.putts}); hud(); await wait(600); busy=false; return finish(); }
  const l=P.lie(...res.end);
  if (l==='water'||l==='ob'){ S.strokes++; S.pen++; } else P.b=[res.end[0],res.end[1]];   // a penalty replays from the previous spot
  const left=putDist(); S.ball=[P.b[0]+pin()[0],P.b[1]+pin()[1]]; P.off=0;
  P.ball.position.set(P.b[0],P.y(...P.b)+PUTT_BALL_R,P.b[1]); if (P.rim){ P.rim.position.set(P.b[0],P.y(...P.b)+0.02,P.b[1]); P.rim.visible=true; } if (P.shadow) P.shadow.position.set(P.b[0],P.y(...P.b)+0.015,P.b[1]);
  const long=(P.b[0]*-path[0][0]+P.b[1]*-path[0][1])>0;
  if (res.lip&&l!=='water'&&l!=='ob') showCallout(t('callLip'),'hot');
  S.msg=l==='water'?t('penalty'):l==='ob'?t('ob'):res.lip?t('lipOut'):t(long?'puttLong':'puttShort',{d:(left*YD).toFixed(1)});
  await wait(350); if (S!==mine) return; busy=false;
  if (left<0.35||S.putts>=4){ S.strokes++; S.putts++; S.msg=t('conceded'); Sound.play('cup'); hud(); await wait(600); return finish(); }
  if (S.strokes>=S.hole.par+5){ S.strokes=S.hole.par+5; S.msg=t('pickup'); return finish(); }
  if (!canPutt(S.ball)) return leaveGreen();
  S.phase='putt'; P.line.visible=true; puttAim(); hud(); frame();
}

/* ---------- finishing ---------- */
async function finish(){
  const mine=S, h=S.hole; S.phase='done'; busy=false; ring.visible=aimLine.visible=aimDots.visible=false;
  S.strokes=Math.min(S.strokes,h.par+5);
  if (S.putt){ disposeTree(S.putt.scene); S.putt=null; ball.position.copy(world(pin(),0.05)); ball.visible=false; }
  S.unveiled=true; for (const tr of (S.tracers||[])) tr.visible=true;
  const diff=S.strokes-h.par, acc=S.acc.length?S.acc.reduce((a,b)=>a+b,0)/S.acc.length:0.5;
  const iq=Math.round(clamp(100-diff*13+(acc-0.6)*40-S.pen*7+(S.mode==='champ'?6:0)+(S.putts<=1?4:0),55,165));
  const badges=[]; if (diff<0) badges.push('birdie'); if (S.wind.mph>=12&&diff<=0) badges.push('wind'); if (S.sand&&diff<=0) badges.push('sand'); if (S.putts===1) badges.push('onePutt'); if (diff===0&&(S.sand||S.rough||S.pen)) badges.push('save');
  const res={ strokes:S.strokes, iq, mode:S.mode, wind:S.wind.mph, elev:Math.round(elevAt(pin())), putts:S.putts, pen:S.pen, badges, t:Date.now() };
  const info=hooks.onFinish(h,res); S.result=res; S.info=info;
  hud(); resize();
  const sx=sealDisc; sx.userData.paint(h.slug.split('-')[0].toUpperCase(),scoreLabel(diff),h.key); sx.position.set(3.6,1.5,4.6); sx.visible=true;
  await tween(420,k=>{ sx.position.y=lerp(9,1.5,k*k); sx.scale.setScalar(lerp(1.6,1,k)); });
  if (S!==mine) return; Sound.play('stamp'); burst(new THREE.Vector3(3.6,1.4,4.6),0xC5A25D,30,1.6,0.06);
  if (diff<0){ Sound.play('birdie'); showCallout(S.strokes===1?t('callAce'):diff<=-2?t('callEagle'):t('callBirdie'),'hot'); burst(world(pin(),0.45),0xD84838,32,2.3,0.085); }
  await wait(700); if (S!==mine) return; if (!S.demo) openSeal();
}
export function openSeal(){
  if (!S?.result) return; const h=S.hole, res=S.result, diff=res.strokes-h.par;
  const c=$('#sealc'), g=c.getContext('2d'); g.clearRect(0,0,300,300); drawSeal(g,150,148,122,cname(S.course),scoreLabel(diff),h.key);
  $('#seal-name').textContent=res.strokes===1?t('ace'):t('r_'+(diff<=-3?'m3':diff===-2?'m2':diff===-1?'m1':diff>=3?'3':String(diff)));
  $('#seal-course').textContent=cname(S.course)+' · '+t('hole',{n:h.n});
  $('#seal-strokes').textContent=t('strokes',{n:res.strokes}); $('#seal-iq').textContent=res.iq;
  $('#seal-badges').textContent=[S.info.newBest?t('newBest'):'',...res.badges.map(b=>t('badge_'+b))].filter(Boolean).join(' · ');
  const sb=$('#seal-best');
  if (sb){
    const parts=[];
    if (S.info.newBest&&S.info.prevBest&&res.iq>S.info.prevBest.iq) parts.push(t('sealNewBest',{d:res.iq-S.info.prevBest.iq}));
    else if (S.info.best) parts.push(t('sealBest',{s:S.info.best.strokes,iq:S.info.best.iq}));
    if (S.info.streak>0) parts.push(t('sealStreak',{n:S.info.streak}));
    sb.textContent=parts.join(' · '); sb.hidden=!parts.length;
  }
  const sbd=$('#seal-board'); if (sbd) sbd.hidden=!S.info?.boards;
  $('#seal-sum').textContent=t('sumLine',{mode:t(res.mode),w:res.wind,e:(res.elev>0?'+':'')+res.elev,p:res.putts,x:res.pen});
  const tr=hooks?.tourInfo?.(), st=$('#seal-tour'), nb=$('#nextb');
  if (tr&&st&&nb){
    st.hidden=false;
    const pills=(tr.stops||[]).map((x,i)=>'①②③'[i]+' '+(x.score?scoreLabel(x.score.s-x.score.p):'—')).join('  ');
    const medal=tr.done?(tr.diff<=-1?t('tourGold'):tr.diff<=1?t('tourSilver'):t('tourBronze')):'';
    st.textContent=(tr.done?medal+' · '+t('tourDone',{d:scoreLabel(tr.diff),s:tr.strokes}):t('tourCard',{i:tr.idx+1,t:tr.total,d:scoreLabel(tr.diff)}))+(pills?' · '+pills:'');
    st.classList.toggle('done',!!tr.done);
    const day=hooks?.tourDay?.();
    if (tr.done&&day?.streak) st.textContent+=' · '+t('tourStreakSeal',{n:day.streak});
    nb.textContent=tr.done?t('tourAgain'):t('tourNext',{c:tr.nextName||cname(tr.nextCourse),n:tr.nextHole});
  }
  else { if (st){ st.hidden=true; st.classList.remove('done'); } if (nb) nb.textContent=t('next'); }
  $('#seal').hidden=false;
}

/* ---------- camera ---------- */
const cam={ t:new THREE.Vector3(), az:0, el:1, dist:100, ox:0, oy:0 }, goal={ t:new THREE.Vector3(), az:0, el:1, dist:100, ox:0, oy:0 };
function place(c,s){ c.position.set(s.t.x+Math.sin(s.az)*Math.cos(s.el)*s.dist, s.t.y+Math.sin(s.el)*s.dist, s.t.z+Math.cos(s.az)*Math.cos(s.el)*s.dist); c.lookAt(s.t); }
function fit(points,target,az,el,rect){
  probe.fov=camera.fov; probe.aspect=vw/vh; probe.updateProjectionMatrix();
  const measure=d=>{ place(probe,{t:target,az,el,dist:d}); probe.updateMatrixWorld(); let a=1e9,b=1e9,c=-1e9,e=-1e9; for (const p of points){ const q=p.clone().project(probe); const x=(q.x+1)/2*vw, y=(1-q.y)/2*vh; a=Math.min(a,x); c=Math.max(c,x); b=Math.min(b,y); e=Math.max(e,y); } return [a,b,c,e]; };
  let lo=2, hi=700; for (let i=0;i<30;i++){ const m=(lo+hi)/2, [a,b,c,e]=measure(m); (c-a>rect.w||e-b>rect.h)?lo=m:hi=m; }
  const [a,b,c,e]=measure(hi); return { dist:hi, ox:(a+c)/2-(rect.x+rect.w/2), oy:(b+e)/2-(rect.y+rect.h/2) };
}
function safeRect(){ const g=$('#gap').getBoundingClientRect(); const tall=vh>vw&&vw<600; const lift=tall&&vh>=640&&!S?.putt?32:0; const s=S?.demo?52:vh<600?20:lift?10:22;
  // v12: on short phones the player tray shrinks the gap, so the open diorama is fitted into the chip band as well
  // and uses the full gap height. The feed demo already fills this space; takeover should not shrink the diorama.
  if (tall && vh<640 && S && !S.demo && !S.putt) {
    const chips=$('#chips').getBoundingClientRect();
    const top=Math.min(g.top+1, chips.top+28);
    const bottom=g.bottom-16;
    return { x:2, y:top, w:vw-4, h:Math.max(90, bottom-top) };
  }
  return { x:g.left+(tall?-6:5), y:g.top+2-lift, w:g.width+(tall?12:-10), h:Math.max(90,g.height-s-2+lift) }; }
function frame(snap){
  if (!S) return; invalidate(); const rect=safeRect();
  let pts, tg, az, el;
  if (S.putt){ const P=S.putt, b=P.b, d=putDist()||1; tg=new THREE.Vector3(b[0]/2,P.y(b[0]/2,b[1]/2),b[1]/2); az=Math.atan2(b[0],b[1]); el=0.9;
    const f=[-b[0]/d,-b[1]/d], r=[-f[1],f[0]], w=Math.max(2.1,d*0.36); pts=[];
    for (const [q,h] of [[[0,0],0],[[0,0],2],[b,0]]) for (const s of [-w,w]) pts.push(new THREE.Vector3(q[0]+r[0]*s,h+P.y(...q),q[1]+r[1]*s));
    // v13: leave room inside the walnut display frame so the cup, flag and ball are not covered by the rails
    // Extra room past the cup: perspective compresses the far side, and the flag stands ~1.5 m above the cup.
    const margin=Math.max(3.6,d*0.48);
    const far=margin*1.85;
    pts.push(new THREE.Vector3(f[0]*far,0,f[1]*far), new THREE.Vector3(f[0]*far,1.7,f[1]*far), new THREE.Vector3(0,1.7,0), new THREE.Vector3(b[0]-f[0]*margin,P.y(...b),b[1]-f[1]*margin));
  } else {
    const wide=vw>=900||(vw>vh&&vh<=500); az=wide?0.34:0.06; el=wide?0.72:0.86; tg=new THREE.Vector3(0,-0.6,0.8); pts=[];
    // v7: around the green the camera moves in on ball and flag, so a chip is as readable as a drive
    if (S.phase==='swing'&&!S.demo&&!S.opening&&S.strokes>0&&S.ball&&dYd(S.ball,pin())<90){
      const a=world(S.ball), b=world(pin()), half=Math.max(5,Math.hypot(a.x-b.x,a.z-b.z)*0.75); tg.copy(a).add(b).multiplyScalar(0.5);
      for (const x of [-half*0.8,half*0.8]) for (const z of [-half,half]) pts.push(new THREE.Vector3(tg.x+x,tg.y,tg.z+z));
      pts.push(b.clone().setY(b.y+2.4));
    } else for (const x of [-HALF_W-0.65,HALF_W+0.65]) for (const y of [BASE_Y-0.6,0.5]) for (const z of [-HALF_L-0.65,HALF_L+2.5]) pts.push(new THREE.Vector3(x,y,z));
  }
  const f=fit(pts,tg,az,el,rect); goal.t.copy(tg); goal.az=az; goal.el=el; goal.dist=f.dist; goal.ox=f.ox; goal.oy=f.oy;
  if (snap){ cam.t.copy(goal.t); for (const k of ['az','el','dist','ox','oy']) cam[k]=goal[k]; }
}
export function resize(){ if (!renderer||!camera) return; vw=window.innerWidth; vh=window.innerHeight; renderer.setSize(vw,vh,false); camera.aspect=vw/vh; frame(true); }

/* ---------- loop: render only when something changed ---------- */
const m4=new THREE.Matrix4();
function loop(now){
  if (!running) return;
  const raw=(now-last)/1000, dt=Math.min(0.05,raw); last=now;
  // adaptive resolution: watch the gap between back-to-back rendered frames; step down only if the median is slow
  if (didRender&&tweens.length){ frames.push(raw); if (frames.length>=24){ frames.sort((x,y)=>x-y); const med=frames[12]; frames=[]; const floor=Math.min(maxPr,1); if (med>0.04&&pr>floor){ pr=Math.max(floor,pr-0.35); renderer.setPixelRatio(pr); renderer.setSize(vw,vh,false); invalidate(); } } }
  didRender=false;
  if (S&&S.opening){ raf=requestAnimationFrame(loop); return; }   // a hole still being built over several frames is not drawn yet
  if (S){
    if ((S.phase==='swing'||S.phase==='putt')&&!S.demo){ needle=sweepNow(now); $('#needle').style.left=(needle*100).toFixed(1)+'%'; }
    let moving=tweens.length>0||particles.length>0||(S.putt?.particles?.length>0);
    for (let i=tweens.length-1;i>=0;i--){ const w=tweens[i]; w.t+=raw*1000; const k=Math.min(1,w.t/w.dur); w.fn(k); if (k>=1){ tweens.splice(i,1); w.res(); } }
    for (let i=particles.length-1;i>=0;i--){ const p=particles[i]; p.t+=dt; const a=p.pts.geometry.attributes.position; for (let j=0;j<p.v.length;j++){ const v=p.v[j]; v[1]-=6*dt; a.setXYZ(j,a.getX(j)+v[0]*dt,Math.max(p.floor,a.getY(j)+v[1]*dt),a.getZ(j)+v[2]*dt); } a.needsUpdate=true; p.pts.material.opacity=Math.max(0,1-p.t/1.1); if (p.t>1.1){ disposeTree(p.pts); particles.splice(i,1); } }
    if (S.demo&&!S.putt&&S.phase!=='done'){ if (S.az0===undefined) S.az0=goal.az; goal.az=S.az0+Math.sin(now/1000*2.1+0.9)*0.15; } else if (S.az0!==undefined){ goal.az=S.az0; S.az0=undefined; }
    const k=1-Math.exp(-dt*7); for (const key of ['az','el','dist','ox','oy']){ const d=goal[key]-cam[key]; if (Math.abs(d)>0.002){ cam[key]+=d*k; moving=true; } else cam[key]=goal[key]; }
    if (cam.t.distanceToSquared(goal.t)>1e-5){ cam.t.lerp(goal.t,k); moving=true; }
    // idle animation (flag, wind dust, slope beads) runs at a modest rate
    const resting=now-lastInput>10000, aiming=!S.putt&&ring.visible&&!S.demo, idle=now-lastRender>(S.putt?(resting?160:66):(resting?220:aiming&&!QUALITY.soft?45:100));   // 4-15 fps when only the flag moves
    if (moving||dirty>0||shadowDirty||idle){
      place(camera,cam); camera.setViewOffset(vw,vh,cam.ox,cam.oy,vw,vh);
      const sec=now/1000, step=Math.min(0.1,(now-lastRender)/1000);
      if (S.putt){ const P=S.putt; P.flag.userData.wave(sec,S.wind.mph); syncShadow(); fitPuttTray();
        for (let i=P.particles.length-1;i>=0;i--){ const p=P.particles[i]; p.t+=dt; const a=p.pts.geometry.attributes.position; for (let j=0;j<p.v.length;j++){ const v=p.v[j]; v[1]-=6.5*dt; a.setXYZ(j,a.getX(j)+v[0]*dt,Math.max(0.02,a.getY(j)+v[1]*dt),a.getZ(j)+v[2]*dt); } a.needsUpdate=true; p.pts.material.opacity=Math.max(0,1-p.t/0.95); if (p.t>0.95){ disposeTree(p.pts); P.particles.splice(i,1); } }
        P.seeds.forEach((s,i)=>{ const [gx,gz]=P.grad(s[0],s[1]); s[0]-=gx*30*step; s[1]-=gz*30*step; s[2]+=step*0.35; if (s[2]>1){ s[2]=0; const a=Math.random()*6.283, q=Math.sqrt(Math.random())*Math.min(9,putDist()+3); s[0]=Math.cos(a)*q+P.b[0]*Math.random()*0.5; s[1]=Math.sin(a)*q+P.b[1]*Math.random()*0.5; }
          const sc=Math.sin(s[2]*Math.PI); m4.makeScale(sc,sc,sc); m4.setPosition(s[0],P.y(s[0],s[1])+0.06,s[1]); P.beads.setMatrixAt(i,m4); }); P.beads.instanceMatrix.needsUpdate=true;
        renderer.render(P.scene,camera);
      } else {
        flag.userData.wave(sec,S.wind.mph); syncShadow(); if (ring.visible){ const rs=1+Math.sin(sec*3.4)*0.065; ring.scale.setScalar(rs); }
        pulse.visible=ring.visible&&!S.demo; if (pulse.visible){ const k=(sec%1.1)/1.1; pulse.position.copy(ring.position); pulse.scale.setScalar(1+k*1.7); pulse.material.opacity=0.85*(1-k); pulse.material.color.copy(ring.children[0].material.color); }
        const rel=S.wind.rel*RAD, vx=Math.sin(rel), vz=-Math.cos(rel), a=dust.geometry.attributes.position, sp=S.wind.mph*0.12*step;
        for (let i=0;i<a.count;i++){ let x=a.getX(i)+vx*sp, z=a.getZ(i)+vz*sp; if (x>HALF_W) x-=2*HALF_W; if (x<-HALF_W) x+=2*HALF_W; if (z>HALF_L) z-=2*HALF_L; if (z<-HALF_L) z+=2*HALF_L; a.setX(i,x); a.setZ(i,z); } a.needsUpdate=true;
        if (shadowDirty){ renderer.shadowMap.needsUpdate=true; shadowDirty=false; }
        faceRibbons(); renderer.render(scene,camera);
      }
      lastRender=now; rendered++; reveal(); didRender=true; if (dirty>0) dirty--;
    }
  }
  raf=requestAnimationFrame(loop);
}

/* ---------- input ---------- */
const gl=$('#gl');
let lastInput=performance.now(); for (const n of ['pointerdown','keydown']) addEventListener(n,()=>{ lastInput=performance.now(); },{passive:true,capture:true});
// a phone may drop the GPU context in the background: allow it to come back, then redraw everything
gl.addEventListener('webglcontextlost',e=>e.preventDefault());
gl.addEventListener('webglcontextrestored',()=>{ shadowDirty=true; invalidate(4); });
gl.addEventListener('pointerdown',e=>{ dragging=true; gl.setPointerCapture?.(e.pointerId); aimAt(e); setTimeout(()=>Sound.unlock(),0); });   // audio starts after the touch has been drawn
gl.addEventListener('pointermove',e=>{ if (dragging) aimAt(e); });
for (const n of ['pointerup','pointercancel']) gl.addEventListener(n,()=>{ dragging=false; });

export const debug={ get state(){ return S?{ opening:!!S.opening, programs:renderer.info.programs?.length, calls:renderer.info.render.calls, key:S.hole.key, phase:S.phase, strokes:S.strokes, putts:S.putts, lie:S.lieNow, ball:S.ball, unveiled:!!S.unveiled, mode:S.mode, busy, wind:S.wind, club:bag()[S.club]?.[0], aim:S.aim, aimLie:S.aimLie||null, aimApex:S.aimApex||0, tracerCount:S.tracers?.length||0, putt:S.putt&&{d:putDist(),ideal:puttIdealU(),flatIdeal:putDist()/putMax(),onLine:!!S.putt.onLine,off:S.putt.off}, result:S.result||null, rendered, pr, tris:renderer.info.render.triangles, geometries:renderer.info.memory.geometries, textures:renderer.info.memory.textures }:{ rendered, pr }; },
  /** test helper: find the aim/pace that holes the current putt */
  solvePutt(){ const d=putDist(); for (let o=0;o<=0.45;o+=0.004) for (const off of [o,-o]) for (let p=d*0.8;p<=Math.min(putMax(),d*1.6);p+=0.04){ S.putt.off=off; if (simulate(p,puttAngle()).holed){ puttAim(); return p/putMax(); } } return d/putMax(); },
  place(x,z){ S.ball=[x,z]; S.lieNow=lieAt(S.ball); S.club=autoClub(); ball.position.copy(world(S.ball,0.17)); updateAim(); hud(); },
  toGreen(m=6){ const p=pin(); S.ball=[p[0]+m*0.35,p[1]+m*0.94]; S.lieNow='green'; S.strokes=Math.max(1,S.hole.par-2); S.unveiled=true; startPutting(); },
  pin:()=>pin(), lie:(x,z)=>lieAt([x,z]), puttable:(x,z)=>canPutt([x,z]), hole:()=>S&&S.hole };
