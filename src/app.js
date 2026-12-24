import * as THREE from 'three';
import DATA from '../data/holes_osm.json';
import { t, lang, setLang } from './i18n.js';
import { Sound } from './audio.js';
import { canvas, tex, rng, tableTexture, brushedBrass, drawSeal } from './textures.js';
import { buildTerrain, makeLie, HALF_L, HALF_W, BASE_Y } from './terrain.js';
import { makePlinth, makeHood, makeFlag, makeSealDisc, makeDrawer, brassMat } from './diorama.js';
import { drawScorecard, scoreLabel } from './scorecard.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,k)=>a+(b-a)*k, ease=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;
const SERIF='Georgia, "Songti SC", "Noto Serif SC", "Noto Serif CJK SC", serif';
const HOLES=DATA.holes, BY=Object.fromEntries(HOLES.map(h=>[h.key,h]));

/* ---------- persistent state (keyed by hole, ready for 18 holes / family match) ---------- */
const STORE='unveil18.v1';
const save={ results:{}, order:[], lang:'zh', muted:false, light:'golden', bag:'classic' };
try{ Object.assign(save, JSON.parse(localStorage.getItem(STORE)||'{}')); }catch{}
const persist=()=>{ try{ localStorage.setItem(STORE,JSON.stringify(save)); }catch{} };
const qs=new URLSearchParams(location.search); if (qs.get('lang')) save.lang=qs.get('lang')==='en'?'en':'zh';
setLang(save.lang); Sound.muted=save.muted;

/* ---------- golf maths ---------- */
const BAGS={ classic:[['1W',230],['3W',200],['7i',145],['PW',105],['SW',75]],
  standard:[['1W',250],['3W',225],['5W',210],['4i',190],['5i',180],['6i',170],['7i',160],['8i',150],['9i',138],['PW',126],['50°',112],['54°',98],['58°',84]] };
const STRAT={ safe:{d:0.95,spread:0.6}, layup:{d:0.74,spread:0.7}, attack:{d:1.09,spread:1.45} };
export function haversineKm(a,b){ const R=6371.0088,rad=Math.PI/180,dLat=(b.lat-a.lat)*rad,dLng=(b.lng-a.lng)*rad; const x=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLng/2)**2; return 2*R*Math.asin(Math.min(1,Math.sqrt(x))); }
const localTime=h=>new Intl.DateTimeFormat('en-GB',{timeZone:h.tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());

/* ---------- renderer ---------- */
const stageEl=$('#gl');
let renderer;
try{ renderer=new THREE.WebGLRenderer({canvas:stageEl,antialias:true,powerPreference:'high-performance'}); }
catch(e){ document.body.classList.add('nogl'); $('#nogl').textContent=t('webglFail'); throw e; }
let pr=Math.min(window.devicePixelRatio||1,1.75);
renderer.setPixelRatio(pr); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate=false;
const scene=new THREE.Scene(); scene.background=new THREE.Color('#0d241b');
const camera=new THREE.PerspectiveCamera(28,1,1,900);
const hemi=new THREE.HemisphereLight(0xdfe8f0,0x3a3020,1.5); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe2b0,2.3); sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); sun.shadow.bias=-0.0008; sun.shadow.normalBias=0.03; scene.add(sun,sun.target);
const fillL=new THREE.DirectionalLight(0xbcd4ff,0.35); fillL.position.set(20,15,10); scene.add(fillL);
let shadowDirty=true, dirty=8, lastRender=0, rendered=0, lowQ=false, cost=0, didRender=false;
const invalidate=(n=2)=>{ dirty=Math.max(dirty,n); };
const table=new THREE.Mesh(new THREE.PlaneGeometry(190,190),new THREE.MeshLambertMaterial({map:tableTexture()})); table.rotation.x=-Math.PI/2; table.position.y=BASE_Y-1.2; table.receiveShadow=true; scene.add(table);

function setSunFrom(tz){
  let hour=17.2;
  if (save.light==='real' && tz){ const p=new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()).split(':'); hour=+p[0]+p[1]/60; }
  const day=hour>6&&hour<19, k=day?Math.sin((hour-6)/13*Math.PI):0;
  const az=day?lerp(-1.25,1.25,(hour-6)/13):-0.8, el=day?0.38+k*0.75:0.75;
  sun.position.set(Math.sin(az)*Math.cos(el)*45,Math.sin(el)*45,Math.cos(az)*Math.cos(el)*18-6);
  sun.color.set(!day?'#b9ccf5':k<0.55?'#ffc98a':k<0.85?'#ffe2b4':'#fff3dc'); sun.intensity=day?2.7:1.5;
  hemi.intensity=day?1.6:1.25; hemi.color.set(day?'#dbe6f2':'#93a8d0'); shadowDirty=true;
}
function shadowBox(half){ const c=sun.shadow.camera; c.left=c.bottom=-half; c.right=c.top=half; c.near=1; c.far=130; c.updateProjectionMatrix(); shadowDirty=true; }

/* ---------- dioramas ---------- */
const CELL_W=16.2, CELL_L=25.0, PZ=1.175;
const ORDER=['sawgrass','pebble','hirono','standrews'];
const SLOT={ sawgrass:[-1,-1], pebble:[1,-1], hirono:[-1,1], standrews:[1,1] };
const world=new THREE.Group(); scene.add(world);           // drawer + arcs (sinks into the table on pull-out)
const slotPos=k=>new THREE.Vector3(SLOT[k][0]*CELL_W/2, 1.05, SLOT[k][1]*CELL_L/2-PZ);
const drawer=makeDrawer(ORDER.map(k=>({x:SLOT[k][0]*CELL_W/2,z:SLOT[k][1]*CELL_L/2})),CELL_W,CELL_L); world.add(drawer);
// drawer name plate
const npC=canvas(768,112), npT=tex(npC);
const namePlate=new THREE.Mesh(new THREE.PlaneGeometry(13,1.9),new THREE.MeshBasicMaterial({map:npT,color:0xe9e2d0})); namePlate.rotation.x=-Math.PI/2; namePlate.position.set(0,BASE_Y+1.1,CELL_L+0.68); world.add(namePlate);
function paintNamePlate(){ const g=npC.getContext('2d'); brushedBrass(g,768,112,'plate'); g.strokeStyle='rgba(60,40,8,.7)'; g.lineWidth=3; g.strokeRect(8,8,752,96); g.fillStyle='#2E2008'; g.textAlign='center'; g.textBaseline='middle'; g.font='700 56px '+SERIF; g.fillText(lang==='zh'?'掀雾一杆 · UNVEIL 18':'U N V E I L   1 8',384,59,700); npT.needsUpdate=true; }

const dio={};
for (const k of ORDER){
  const d={ key:k, h:BY[k], root:new THREE.Group(), holder:new THREE.Group(), terrain:{}, lie:makeLie(BY[k]) };
  d.s=HALF_L/BY[k].halfL;
  d.plinth=makePlinth(); d.hood=makeHood(); d.flag=makeFlag(); d.flag.scale.setScalar(1.35); d.seal=makeSealDisc(); d.seal.visible=false;
  d.root.add(d.plinth,d.holder,d.hood,d.flag,d.seal); d.root.position.copy(slotPos(k)); d.root.userData.key=k; world.add(d.root);
  dio[k]=d;
}
function useTerrain(d,hi){
  invalidate(4);
  const q=hi?'hi':'lo'; d.terrain[q] ||= buildTerrain(d.h,hi);
  d.holder.clear(); d.holder.add(d.terrain[q].group); d.T=d.terrain[q];
  const p=d.h.line[d.h.line.length-1]; const x=p[0]*d.s, z=p[1]*d.s; d.flag.position.set(x,d.T.heightAt(x,z),z); shadowDirty=true;
}
const W=(d,m,lift=0)=>{ const x=m[0]*d.s,z=m[1]*d.s; let y=d.T?d.T.heightAt(x,z):0; const lie=d.lie(m[0],m[1]); if (lie==='water') y=Math.max(y,d.h.sea?-0.78:-0.12); return new THREE.Vector3(x,y+lift,z); };
const fogDepth=d=>{ const a=d.h.line[0][1]*d.s, b=d.h.line[d.h.line.length-1][1]*d.s; return clamp(a+(b-a)*0.4+HALF_L, 6, 2*HALF_L*0.78); };
function paintPlaque(d){ const h=d.h; d.plinth.userData.paint({ title:t('s_'+d.key)+' · '+t('n_'+d.key), line:'#'+h.n+'  Par '+h.par+'  '+h.yards+' '+t('yd')+'  '+localTime(h), north:-h.bearing*Math.PI/180 }); d.hood.userData.paint(); }
function dressDrawer(d){ const res=save.results[d.key];
  d.seal.visible=!!res; if (res){ d.seal.userData.paint(t('s_'+d.key).toUpperCase(),scoreLabel(res.strokes-d.h.par),d.key); d.seal.position.set(3.6,1.35,5.6); d.hood.userData.set(1,0); }
  else d.hood.userData.set(2*HALF_L+0.16,0.7);
  d.flag.visible=true; shadowDirty=true;
}

/* ---------- golden great-circle arcs ---------- */
const ARCS=[['sawgrass','pebble'],['pebble','standrews'],['standrews','hirono'],['hirono','sawgrass']];
const arcMat=new THREE.MeshStandardMaterial({color:0xE0BE72,roughness:0.3,metalness:0.7,emissive:0x4a3510});
const arcs=ARCS.map(([a,b])=>{ const pa=new THREE.Vector3(SLOT[a][0]*CELL_W/2,1.3,SLOT[a][1]*CELL_L/2), pb=new THREE.Vector3(SLOT[b][0]*CELL_W/2,1.3,SLOT[b][1]*CELL_L/2);
  const dir=pb.clone().sub(pa).normalize(); const s=pa.clone().addScaledVector(dir,2.2), e=pb.clone().addScaledVector(dir,-2.2);
  const mid=s.clone().lerp(e,0.5); mid.y+=7.5; const out=new THREE.Vector3(mid.x,0,mid.z).normalize(); mid.addScaledVector(out,5.5); const curve=new THREE.QuadraticBezierCurve3(s,mid,e);
  world.add(new THREE.Mesh(new THREE.TubeGeometry(curve,48,0.14,6),arcMat));
  for (const p of [s,e]){ const dot=new THREE.Mesh(new THREE.SphereGeometry(0.28,10,8),arcMat); dot.position.copy(p); world.add(dot); }
  return { a,b,curve,km:haversineKm(BY[a],BY[b]) }; });
const comet=new THREE.Mesh(new THREE.SphereGeometry(0.55,12,10),new THREE.MeshBasicMaterial({color:0xfff0c4})); comet.visible=false; world.add(comet);

/* ---------- camera rig ---------- */
const cam={ t:new THREE.Vector3(), az:0, el:1.0, dist:160, ox:0, oy:0 }, goal={ t:new THREE.Vector3(), az:0, el:1.0, dist:100, ox:0, oy:0 };
const user={ az:0, el:0, zoom:1 };
let vw=1, vh=1;
function place(c,state){ const {t:tg,az,el,dist}=state; c.position.set(tg.x+Math.sin(az)*Math.cos(el)*dist, tg.y+Math.sin(el)*dist, tg.z+Math.cos(az)*Math.cos(el)*dist); c.lookAt(tg); }
const probe=new THREE.PerspectiveCamera(28,1,1,900);
/** choose distance + principal-point shift so that a set of points fills the free screen rectangle */
function fit(points,target,az,el,rect){
  probe.fov=camera.fov; probe.aspect=vw/vh; probe.updateProjectionMatrix();
  const measure=dist=>{ place(probe,{t:target,az,el,dist}); probe.updateMatrixWorld(); let a=1e9,b=1e9,c=-1e9,d=-1e9;
    for (const p of points){ const q=p.clone().project(probe); const x=(q.x+1)/2*vw, y=(1-q.y)/2*vh; a=Math.min(a,x);c=Math.max(c,x);b=Math.min(b,y);d=Math.max(d,y); } return [a,b,c,d]; };
  let lo=15, hi=700; for (let i=0;i<30;i++){ const m=(lo+hi)/2, [a,b,c,d]=measure(m); (c-a>rect.w||d-b>rect.h)?lo=m:hi=m; }
  const [a,b,c,d]=measure(hi);
  return { dist:hi, ox:(a+c)/2-(rect.x+rect.w/2), oy:(b+d)/2-(rect.y+rect.h/2) };
}
const boxPts=(x0,x1,y0,y1,z0,z1)=>{ const p=[]; for (const x of [x0,x1]) for (const y of [y0,y1]) for (const z of [z0,z1]) p.push(new THREE.Vector3(x,y,z)); return p; };
function safeRect(){
  const top=$('#top').getBoundingClientRect().bottom;
  if (mode==='drawer'){ const b=$('#boxbar').getBoundingClientRect(); const side=8; return { x:side, y:top+(vh<620?2:8), w:vw-side*2, h:b.top-top-(vh<620?6:16) }; }
  const wide=vw>=900;
  const tray=$('#tray').getBoundingClientRect(), chips=$('#chips').getBoundingClientRect();
  if (wide) return { x:20, y:top+10, w:tray.left-40, h:vh-top-24 };
  return { x:6, y:chips.bottom+2, w:vw-12, h:tray.top-chips.bottom-6 };
}
function frame(snap){
  invalidate();
  const rect=safeRect(); if (rect.h<80) return;
  if (mode==='drawer'){
    const b=drawer.userData.bounds, el=vw>=900?0.82:0.98;
    goal.t.set(0,0,0); goal.az=user.az*0.3; goal.el=el;
    Object.assign(goal, fit(boxPts(b.minX,b.maxX,BASE_Y-1,1.0,b.minZ,b.maxZ),goal.t,goal.az,goal.el,rect));
  } else {
    const d=dio[cur.key], wide=vw>=900;
    const base={ az:(wide?0.34:0.06), el:(wide?0.72:0.9) };
    const tg=new THREE.Vector3(0,-0.6,PZ*0.6);
    const pts=boxPts(-HALF_W-0.65,HALF_W+0.65,BASE_Y-1,0.5,-HALF_L-0.65,HALF_L+2.5);
    const f=fit(pts,tg,base.az,base.el,rect);
    goal.az=clamp(base.az+user.az,-1.4,1.4); goal.el=clamp(base.el+user.el,0.42,1.42);
    goal.t.copy(tg); goal.dist=f.dist*user.zoom; goal.ox=f.ox; goal.oy=f.oy;
    if (cur.focus){ goal.t.lerp(cur.focus,0.6); goal.dist*=0.78; }
  }
  if (snap){ cam.t.copy(goal.t); for (const k of ['az','el','dist','ox','oy']) cam[k]=goal[k]; }
}
function resize(){ vw=window.innerWidth; vh=window.innerHeight; renderer.setSize(vw,vh,false); camera.aspect=vw/vh; frame(true); }

/* ---------- tweens ---------- */
const tweens=[]; const speed=qs.get('fast')?8:1;
const tween=(dur,fn)=>new Promise(res=>tweens.push({t:0,dur:dur/speed,fn,res}));
const wait=ms=>new Promise(r=>setTimeout(r,ms/speed));

/* ---------- ball, tracer, ring, particles ---------- */
const ball=new THREE.Mesh(new THREE.SphereGeometry(0.17,16,12),new THREE.MeshStandardMaterial({color:0xfffdf4,roughness:0.25,emissive:0x555044})); ball.castShadow=true;
const ring=new THREE.Group();
{ const m=new THREE.MeshBasicMaterial({color:0xFFE3A1,transparent:true,opacity:0.95,depthTest:false,side:THREE.DoubleSide}); for (const [a,b] of [[0.52,0.66],[0.09,0.17]]){ const x=new THREE.Mesh(new THREE.RingGeometry(a,b,32),m); x.rotation.x=-Math.PI/2; x.renderOrder=20; ring.add(x); } }
const aimLine=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineDashedMaterial({color:0xFFE9B5,dashSize:0.32,gapSize:0.24,transparent:true,opacity:0.85,depthTest:false})); aimLine.renderOrder=19;
const fx=new THREE.Group();
let particles=[];
function burst(pos,color,n,up,size=0.09){ const geo=new THREE.BufferGeometry(), p=new Float32Array(n*3), v=[]; for (let i=0;i<n;i++){ p.set([pos.x,pos.y,pos.z],i*3); const a=Math.random()*6.283, s=Math.random()*1.5; v.push([Math.cos(a)*s,up*(0.4+Math.random()),Math.sin(a)*s]); }
  geo.setAttribute('position',new THREE.BufferAttribute(p,3)); const pts=new THREE.Points(geo,new THREE.PointsMaterial({color,size:size*2,transparent:true})); fx.add(pts); particles.push({pts,v,t:0,floor:pos.y}); }
function splashRing(pos){ const m=new THREE.Mesh(new THREE.RingGeometry(0.18,0.27,28),new THREE.MeshBasicMaterial({color:0xE4F6F0,transparent:true,side:THREE.DoubleSide})); m.rotation.x=-Math.PI/2; m.position.copy(pos); m.position.y+=0.04; fx.add(m); tween(1100,k=>{ m.scale.setScalar(1+k*5); m.material.opacity=1-k; }).then(()=>fx.remove(m)); }
function stepParticles(dt){ particles=particles.filter(q=>{ q.t+=dt; const a=q.pts.geometry.attributes.position; q.v.forEach((v,i)=>{ v[1]-=6*dt; a.setXYZ(i,a.getX(i)+v[0]*dt,Math.max(q.floor,a.getY(i)+v[1]*dt),a.getZ(i)+v[2]*dt); }); a.needsUpdate=true; q.pts.material.opacity=1-q.t/1.1; if (q.t>1.1){ fx.remove(q.pts); q.pts.geometry.dispose(); q.pts.material.dispose(); return false; } return true; }); }
let tracers=[];
function makeTracer(pts){ const curve=new THREE.CatmullRomCurve3(pts); const geo=new THREE.TubeGeometry(curve,64,0.055,5); const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0xFFD57A,transparent:true,opacity:0.92})); geo.setDrawRange(0,0); m.userData={curve,total:geo.index.count}; fx.add(m); tracers.push(m); return m; }
function clearTracers(){ for (const m of tracers){ fx.remove(m); m.geometry.dispose(); m.material.dispose(); } tracers=[]; }

/* ---------- hole state ---------- */
let mode='drawer', cur=null, busy=false;
const dYd=(d,a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])/0.9144*(d.h.yards/d.h.osm.yards); // calibrated to GolfCore yardage
const yd2m=(d,y)=>y*0.9144*(d.h.osm.yards/d.h.yards);
const pinOf=d=>d.h.line[d.h.line.length-1];
function alongLine(d,from,m){ // aim point "m" metres ahead, following the real centreline
  const l=d.h.line, pin=pinOf(d); if (Math.hypot(pin[0]-from[0],pin[1]-from[1])<=m*1.08) return [...pin];
  for (let i=1;i<l.length;i++){ if (l[i][1]>=from[1]-5) continue; const dx=l[i][0]-from[0], dz=l[i][1]-from[1], L=Math.hypot(dx,dz); if (L>=m*0.7) return [from[0]+dx/L*m, from[1]+dz/L*m]; }
  const dx=pin[0]-from[0], dz=pin[1]-from[1], L=Math.hypot(dx,dz); return [from[0]+dx/L*m, from[1]+dz/L*m];
}
const lieMult=l=>({bunker:0.72,rough:0.9,wood:0.68,path:0.95,building:0.8}[l]||1);
const bag=()=>BAGS[save.bag];
function recommend(){ const d=dio[cur.key], dist=dYd(d,cur.ball,pinOf(d)), mult=STRAT[cur.strat].d*lieMult(cur.lie), list=bag();
  if (cur.lie==='tee' && d.h.par>3 && cur.strat!=='layup') return 0;
  const want=cur.strat==='layup'?dist*0.72:dist;
  for (let i=list.length-1;i>=0;i--) if (list[i][1]*mult>=want*0.98) return i; return 0; }
function aimPoint(){ const d=dio[cur.key]; if (cur.manualAim) return cur.manualAim; const c=bag()[cur.club][1]*lieMult(cur.lie)*STRAT[cur.strat].d; let m=yd2m(d,c);
  if (cur.strat==='layup') m=Math.min(m, yd2m(d,dYd(d,cur.ball,pinOf(d))*0.75)); return alongLine(d,cur.ball,m); }
/** metres the chosen club can actually send the ball toward the aim point */
function reach(aim){ const d=dio[cur.key]; const max=yd2m(d,bag()[cur.club][1]*lieMult(cur.lie)*(cur.strat==='attack'?1.09:cur.strat==='safe'?0.97:1)); return Math.min(max,Math.hypot(aim[0]-cur.ball[0],aim[1]-cur.ball[1])); }
function updateAim(){
  invalidate();
  const d=dio[cur.key];
  if (cur.phase!=='swing'){ ring.visible=aimLine.visible=false; return; }
  const aim=aimPoint(), L=Math.hypot(aim[0]-cur.ball[0],aim[1]-cur.ball[1])||1, m=reach(aim);
  const land=[cur.ball[0]+(aim[0]-cur.ball[0])/L*m, cur.ball[1]+(aim[1]-cur.ball[1])/L*m]; cur.land=land;
  const p=W(d,land,0.06); ring.position.copy(p); ring.scale.setScalar(0.6+STRAT[cur.strat].spread*0.6); ring.visible=true;
  const a=W(d,cur.ball,0.2), mid=a.clone().lerp(p,0.5); mid.y+=1.2; aimLine.geometry.dispose(); aimLine.geometry=new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(a,mid,p).getPoints(30)); aimLine.computeLineDistances(); aimLine.visible=true;
}
function newWind(key){ const r=rng(key+new Date().toISOString().slice(0,13)+(save.results[key]?.strokes||'')); return { speed:Math.round(5+r()*11), dir:r()*Math.PI*2 }; } // dir: 0 = downwind toward the green
const windWord=w=>{ const tail=Math.cos(w.dir), cross=Math.sin(w.dir); return Math.abs(tail)>=Math.abs(cross)?t(tail>0?'w_tail':'w_head'):t(cross>0?'w_lr':'w_rl'); };

async function enter(key){
  if (busy||mode!=='drawer') return; busy=true; Sound.unlock(); Sound.play('slide');
  const d=dio[key]; useTerrain(d,true);
  cur={ key, strat:'safe', ball:[...d.h.line[0]], lie:'tee', strokes:0, penalties:0, acc:[], wind:newWind(key), phase:'swing', unveiled:false, manualAim:null, focus:null, msg:'' };
  cur.club=recommend(); if (d.h.par===3) cur.strat='safe', cur.club=recommend();
  Object.assign(user,{az:0,el:0,zoom:1});
  mode='stage'; document.body.dataset.mode='stage'; scene.attach(d.root); d.seal.visible=false; clearTracers();
  d.root.add(ball,ring,aimLine,fx); ball.position.copy(W(d,cur.ball,0.17));
  setSunFrom(d.h.tz); paintPlaque(d); render(); frame(false);
  const from=d.root.position.clone(), wy=world.position.y;
  await tween(1150,k=>{ const e=ease(k); d.root.position.lerpVectors(from,new THREE.Vector3(0,0,0),e); d.root.position.y+=Math.sin(Math.PI*e)*5; world.position.y=lerp(wy,-34,Math.min(1,e*1.25));
    d.hood.userData.set(lerp(2*HALF_L+0.16,fogDepth(d),e),lerp(save.results[key]?0:0.7,0.93,e)); shadowDirty=true; });
  world.visible=false; shadowBox(17); busy=false; updateAim(); render();
}

async function leave(animateNext){
  if (busy||mode!=='stage') return; busy=true; const d=dio[cur.key], key=cur.key; $('#seal').hidden=true; Sound.play('slide');
  ring.visible=aimLine.visible=false; ball.removeFromParent(); fx.removeFromParent(); clearTracers();
  mode='drawer'; cur=null; document.body.dataset.mode='drawer'; Object.assign(user,{az:0,el:0,zoom:1});
  world.visible=true; shadowBox(34); setSunFrom(null); render(); frame(false);
  const from=d.root.position.clone(), wy=world.position.y, depth=d.hood.userData.depth||1, op=save.results[key]?0:0.7;
  await tween(1150,k=>{ const e=ease(k); d.root.position.lerpVectors(from,slotPos(key),e); d.root.position.y+=Math.sin(Math.PI*e)*5; world.position.y=lerp(wy,0,Math.min(1,e*1.3));
    if (!save.results[key]) d.hood.userData.set(lerp(depth,2*HALF_L+0.16,e),op*e); shadowDirty=true; });
  world.add(d.root); useTerrain(d,false); d.root.position.copy(slotPos(key)); dressDrawer(d); busy=false; render(); frame(false);
  if (animateNext) flyNext(key);
}
async function flyNext(key){
  const next=ORDER.find(k=>!save.results[k]); if (!next){ toast(t('allDone')); return; }
  const pa=slotPos(key), pb=slotPos(next); pa.z+=PZ; pb.z+=PZ; pa.y=pb.y=1.6; const mid=pa.clone().lerp(pb,0.5); mid.y+=11; const c=new THREE.QuadraticBezierCurve3(pa,mid,pb);
  toast(t('flyTo',{c:t('s_'+next),k:Math.round(haversineKm(BY[key],BY[next])).toLocaleString('en-US')}));
  const trail=new THREE.Mesh(new THREE.TubeGeometry(c,60,0.17,6),new THREE.MeshBasicMaterial({color:0xFFDF95,transparent:true})); trail.geometry.setDrawRange(0,0); world.add(trail); comet.visible=true;
  await tween(1900,k=>{ const e=ease(k); comet.position.copy(c.getPoint(e)); trail.geometry.setDrawRange(0,Math.floor(e*60)*36); });
  comet.visible=false; await tween(900,k=>trail.material.opacity=1-k); world.remove(trail); trail.geometry.dispose();
}

/* ---------- swing ---------- */
let needle=0.5, needleT=0;
function gauss(){ return (Math.random()+Math.random()+Math.random()-1.5)*1.2; }
async function swing(u=needle){
  if (busy||mode!=='stage'||cur.phase!=='swing') return; busy=true; Sound.unlock();
  const d=dio[cur.key], st=STRAT[cur.strat], e=u-0.5, clubName=bag()[cur.club][0];
  const aim=aimPoint(), L=Math.hypot(aim[0]-cur.ball[0],aim[1]-cur.ball[1])||1, base=reach(aim);
  const pure=Math.abs(e)<0.07; cur.acc.push(Math.max(0,1-Math.abs(e)*2));
  const ang=Math.atan2(aim[0]-cur.ball[0],-(aim[1]-cur.ball[1])) + (pure?e*0.1:e*0.42)*(0.55+st.spread*0.45) + gauss()*0.022*st.spread;
  const tail=Math.cos(cur.wind.dir)*cur.wind.speed, cross=Math.sin(cur.wind.dir)*cur.wind.speed, frac=clamp(base/yd2m(d,160),0.3,1.5);
  const dist=base*(1-(pure?0:Math.abs(e)*0.26*(0.6+st.spread*0.4))+gauss()*0.022*st.spread) + yd2m(d,tail*0.45*frac);
  const drift=yd2m(d,cross*0.5*frac);
  const land=[cur.ball[0]+Math.sin(ang)*dist+drift, cur.ball[1]-Math.cos(ang)*dist];
  const start=[...cur.ball]; cur.strokes++; cur.phase='flight'; ring.visible=aimLine.visible=false; cur.msg=t('flying'); render();
  Sound.play(cur.lie==='bunker'?'bunker':(clubName.endsWith('W')&&clubName!=='PW'&&clubName!=='SW')?'wood':'iron');
  if (cur.lie==='bunker') burst(W(d,start,0.05),0xE4D7B4,50,2.2);
  // flight path (launch direction first, wind bends it late)
  const a=W(d,start,0.17), outX=Math.abs(land[0])>d.h.halfW-2||Math.abs(land[1])>d.h.halfL-2;
  const endM=[clamp(land[0],-d.h.halfW+2,d.h.halfW-2), clamp(land[1],-d.h.halfL+2,d.h.halfL-2)], b=W(d,endM,0.17);
  const apex=clamp(a.distanceTo(b)*0.28,1.2,4.6);
  const pts=[]; for (let i=0;i<=40;i++){ const k=i/40; const m=[lerp(start[0],endM[0]-drift,k)+drift*k*k, lerp(start[1],endM[1],k)]; pts.push(new THREE.Vector3(m[0]*d.s, lerp(a.y,b.y,k)+apex*4*k*(1-k), m[1]*d.s)); }
  const tr=makeTracer(pts);
  await tween(1700+Math.min(900,dist*2),k=>{ const p=tr.userData.curve.getPointAt(k); ball.position.copy(p); tr.geometry.setDrawRange(0,Math.floor(k*64)*30); cur.focus=p.clone().setY(0).multiplyScalar(0.5);
    if (!cur.unveiled && k>0.45) unveil(); frame(false); });
  // outcome
  let lie=d.lie(endM[0],endM[1]), rest=[...endM], note='';
  const pin=pinOf(d);
  if (lie==='fairway'||lie==='green'||lie==='path'){ const roll=yd2m(d,lie==='green'?1.5:lie==='path'?18:clubName==='1W'?14:6); const cand=[endM[0]+Math.sin(ang)*roll, endM[1]-Math.cos(ang)*roll];
    const l2=d.lie(cand[0],cand[1]); if (l2!=='building' && !(lie==='green'&&l2!=='green')){ rest=cand; const from=W(d,endM,0.17), to=W(d,cand,0.17); await tween(500,k=>ball.position.lerpVectors(from,to,1-(1-k)*(1-k))); lie=l2; } }
  if (!outX && lie!=='water'){ const bp=ball.position.clone(); if (lie==='bunker'){ Sound.play('bunker'); burst(bp,0xEADDBB,70,2.4); } else { Sound.play('land'); burst(bp,0x8FB36A,18,1.2,0.05); await tween(380,k=>ball.position.y=bp.y+Math.abs(Math.sin(k*Math.PI*2))*0.28*(1-k)); } }
  if (outX){ cur.strokes++; cur.penalties++; rest=start; lie=cur.lie; note=t('ob'); }
  else if (lie==='water'){ Sound.play('water'); const wp=ball.position.clone(); burst(wp,0xD6F0EA,90,3.2); splashRing(wp); ball.visible=false; await wait(700);
    cur.strokes++; cur.penalties++; note=t('lie_water')+' · '+t('penalty');
    const dx=start[0]-endM[0], dz=start[1]-endM[1], n=Math.hypot(dx,dz)||1; let drop=null;
    for (let s=2;s<n-2;s+=2){ const p=[endM[0]+dx/n*s,endM[1]+dz/n*s], l=d.lie(p[0],p[1]); if (l!=='water'){ const q=[p[0]+dx/n*4,p[1]+dz/n*4]; if (!['water','green'].includes(d.lie(q[0],q[1]))) drop=q; break; } }
    rest=drop||start; lie=drop?d.lie(drop[0],drop[1]):cur.lie; ball.visible=true; }
  const shotYd=Math.round(dYd(d,start,rest)); cur.ball=rest; cur.lie=lie; cur.manualAim=null;
  ball.position.copy(W(d,rest,0.17));
  const toPin=dYd(d,rest,pin); const holedOut=Math.hypot(rest[0]-pin[0],rest[1]-pin[1])<0.9;
  cur.msg=note || t('res',{club:clubName,d:shotYd,lie:t('lie_'+lie)});
  await wait(800); cur.focus=null;
  if (holedOut){ Sound.play('cup'); cur.msg=cur.strokes===1?t('ace'):t('lie_holed'); await wait(500); busy=false; return finish(); }
  if (cur.strokes>=d.h.par+5){ cur.msg=t('pickup'); cur.strokes=d.h.par+5; busy=false; return finish(); }
  if (lie==='green' || (toPin<8 && !['water','bunker'].includes(lie))){ cur.phase='putt'; const r=Math.random(); cur.brk=r<0.38?-1:r<0.76?1:0; cur.msg=note||t('onGreen',{d:Math.max(1,Math.round(toPin*3))}); cur.focus=W(d,pin).setY(0).multiplyScalar(0.7); }
  else { cur.phase='swing'; cur.club=recommend(); }
  busy=false; updateAim(); render(); frame(false);
}
function unveil(){ cur.unveiled=true; const d=dio[cur.key], depth=fogDepth(d); Sound.play('slide');
  tween(1300,k=>{ const e=ease(k); d.hood.userData.set(depth,0.93*(1-e),e*7,e*1.6); shadowDirty=true; }); }

async function putt(u=needle){
  if (busy||mode!=='stage'||cur.phase!=='putt') return; busy=true; Sound.unlock();
  const d=dio[cur.key], pin=pinOf(d), ft=dYd(d,cur.ball,pin)*3, e=Math.abs(u-0.5);
  const win=clamp(0.2-ft*0.0022,0.055,0.19); let n = e<=win?1 : (e<0.36||ft<8)?2:3; if (ft<2.5) n=1;
  cur.acc.push(Math.max(0,1-e*2)); Sound.play('tick'); ring.visible=false; cur.phase='rolling'; render();
  const a=cur.ball, bend=cur.brk*Math.min(2.5,ft*0.04);
  const roll=async(from,to,curve,dur)=>{ const dx=to[0]-from[0],dz=to[1]-from[1],L=Math.hypot(dx,dz)||1; await tween(dur,k=>{ const q=1-Math.pow(1-k,2), off=Math.sin(Math.PI*q)*curve; ball.position.copy(W(d,[from[0]+dx*q-dz/L*off, from[1]+dz*q+dx/L*off],0.17)); }); };
  let from=a;
  if (n>1){ const past=[pin[0]+(u>0.5?1:-1)*0.9+cur.brk*0.6, pin[1]+(u>0.5?-1.3:1.3)]; await roll(from,past,bend,1100); from=past; cur.msg=t('puttMiss',{d:Math.max(1,Math.round(dYd(d,past,pin)*3))}); render(); await wait(450); }
  await roll(from,pin,n>1?0:bend,n>1?650:1300);
  Sound.play('cup'); const c=W(d,pin,0.17); await tween(350,k=>{ ball.position.set(c.x+Math.cos(k*14)*0.08*(1-k), c.y-k*0.22, c.z+Math.sin(k*14)*0.08*(1-k)); }); ball.visible=false;
  cur.strokes+=n; cur.putts=n; cur.msg=t('holed',{n}); render(); await wait(600); busy=false; finish();
}

async function finish(){
  const d=dio[cur.key], h=d.h; cur.phase='done'; ring.visible=aimLine.visible=false; if (!cur.unveiled) unveil();
  const acc=cur.acc.length?cur.acc.reduce((a,b)=>a+b,0)/cur.acc.length:0.5;
  const iq=Math.round(clamp(100+(h.par-cur.strokes)*13+(acc-0.6)*40-cur.penalties*7,55,160));
  const res={ strokes:cur.strokes, iq, wind:cur.wind.speed, strategy:cur.teeStrat||'safe', acc:Math.round(acc*100), penalties:cur.penalties };
  save.results[cur.key]=res; if (!save.order.includes(cur.key)) save.order.push(cur.key); persist();
  d.seal.userData.paint(t('s_'+cur.key).toUpperCase(),scoreLabel(res.strokes-h.par),cur.key); d.seal.position.set(3.6,1.5,5.6); d.seal.visible=true;
  await tween(420,k=>{ d.seal.position.y=lerp(9,1.5,k*k); d.seal.scale.setScalar(lerp(1.6,1,k)); });
  Sound.play('stamp'); burst(new THREE.Vector3(3.6,1.4,5.6),0xC5A25D,30,1.6,0.06);
  await wait(700); openSeal(); render();
}
function openSeal(){
  const res=save.results[cur.key], h=BY[cur.key], diff=res.strokes-h.par;
  const c=$('#sealc'), g=c.getContext('2d'); g.clearRect(0,0,c.width,c.height); drawSeal(g,150,148,122,t('s_'+cur.key).toUpperCase(),scoreLabel(diff),cur.key);
  $('#seal-name').textContent=res.strokes===1?t('ace'):t('r_'+(diff<=-3?'m3':diff===-2?'m2':diff===-1?'m1':diff>=3?'3':String(diff)));
  $('#seal-course').textContent=t('c_'+cur.key)+' · '+t('hole',{n:h.n});
  $('#seal-strokes').textContent=t('strokes',{n:res.strokes}); $('#seal-iq').textContent=res.iq;
  $('#seal-sum').textContent=t('sumLine',{st:t(res.strategy),w:res.wind,t:res.acc,p:res.penalties});
  $('#seal-aerial').href=h.url; $('#seal').hidden=false;
}

/* ---------- HUD ---------- */
let toastId;
function toast(s){ const e=$('#toast'); e.textContent=s; e.classList.add('on'); clearTimeout(toastId); toastId=setTimeout(()=>e.classList.remove('on'),3200); }
function render(){
  document.documentElement.lang=lang==='zh'?'zh-CN':'en'; document.title=t('title');
  for (const el of $$('[data-t]')) el.textContent=t(el.dataset.t);
  for (const el of $$('[data-a]')) { el.setAttribute('aria-label',t(el.dataset.a)); el.title=t(el.dataset.a); }
  $('#langb').textContent=t('langBtn'); $('#soundb').classList.toggle('off',save.muted);
  const n=ORDER.filter(k=>save.results[k]).length;
  $('#progress').textContent=t('progress',{n}); $('#exportb').disabled=!n;
  $('#lightb').textContent=t(save.light==='golden'?'golden':'realtime');
  if (mode==='drawer'){ $('#h-title').textContent=t('title'); $('#h-sub').textContent=t('brandSub');
    for (const k of ORDER){ const h=BY[k], res=save.results[k], el=$('#tag-'+k);
      el.querySelector('b').textContent=t('s_'+k); el.querySelector('span').textContent='#'+h.n+' · Par '+h.par+' · '+h.yards+t('yd');
      el.querySelector('i').textContent=res?t('strokes',{n:res.strokes})+' · '+scoreLabel(res.strokes-h.par):t('localTime',{t:localTime(h)}); el.classList.toggle('done',!!res); }
    $$('.km').forEach((el,i)=>el.textContent=t('km',{k:Math.round(arcs[i].km).toLocaleString('en-US')}));
    return; }
  const d=dio[cur.key], h=d.h;
  $('#h-title').textContent=t('s_'+cur.key); const pinYd=Math.round(dYd(d,cur.ball,pinOf(d)));
  $('#h-sub').textContent='#'+h.n+' · Par '+h.par+' · '+t('toPin',{d:cur.phase==='done'?0:pinYd});
  $('#c-wind').textContent=t('wind',{s:cur.wind.speed,d:windWord(cur.wind)}); $('#c-arrow').style.transform='rotate('+cur.wind.dir+'rad)';
  $('#aerial').href=h.url;
  $('#status').textContent=cur.msg || (t('stroke',{n:cur.strokes+1})+' · '+t('lie_'+cur.lie)+' · '+t('aimHint'));
  const putting=cur.phase==='putt'||cur.phase==='rolling';
  $('#tray').classList.toggle('putting',putting); $('#tray').classList.toggle('locked',cur.phase==='flight'||cur.phase==='rolling'||cur.phase==='done');
  for (const b of $$('.strat')){ b.classList.toggle('on',b.dataset.s===cur.strat); b.setAttribute('aria-pressed',b.dataset.s===cur.strat); }
  if (!putting){ const [name,carry]=bag()[cur.club]; $('#club-name').textContent=name; $('#club-yd').textContent=carry+' '+t('yd'); $('#club-rec').hidden=cur.club!==recommend(); }
  $('#bagb').textContent=t(save.bag);
  $('#breaktxt').textContent=putting?t(cur.brk<0?'breakL':cur.brk>0?'breakR':'breakS'):'';
  $('#breakarrow').textContent=cur.brk<0?'↶':cur.brk>0?'↷':'↑';
  $('#swinglabel').textContent=t(putting?'putt':'swing');
}
function renderAbout(){
  $('#about-table').innerHTML='<tr><th>'+t('png_course')+'</th><th>GolfCore</th><th>'+t('aboutOsmCol')+'</th><th>Δ</th></tr>'+ORDER.map(k=>{ const h=BY[k]; return '<tr><td><a href="'+h.url.replace(/&/g,'&amp;')+'" target="_blank" rel="noopener">'+t('s_'+k)+' #'+h.n+'</a></td><td>'+h.yards+'</td><td>'+h.osm.yards+'</td><td>'+(h.osm.diffPct>0?'+':'')+h.osm.diffPct+'%</td></tr>'; }).join('');
}
function openExport(){
  const km=save.order.reduce((s,k,i)=>i?s+haversineKm(BY[save.order[i-1]],BY[k]):0,0);
  const c=drawScorecard(ORDER.map(k=>BY[k]),save.results,km); const url=c.toDataURL('image/png');
  $('#png-img').src=url; $('#png-img').alt=t('png_title'); $('#png-dl').href=url; $('#png-dl').download=(lang==='zh'?'掀雾一杆':'UNVEIL18')+'-scorecard.png'; $('#export').hidden=false;
}
function repaintAll(){ invalidate(4); paintNamePlate(); for (const k of ORDER){ const d=dio[k]; paintPlaque(d); if (mode==='drawer') dressDrawer(d); } render(); if (!$('#about').hidden) renderAbout(); frame(false); }

$('#langb').onclick=()=>{ save.lang=lang==='zh'?'en':'zh'; setLang(save.lang); persist(); $('#toast').classList.remove('on'); $('#toast').textContent=''; for (const id of ['#seal-name','#seal-course','#seal-strokes','#seal-sum']) $(id).textContent=''; if (cur) cur.msg=''; repaintAll(); if (!$('#seal').hidden) openSeal(); };
$('#soundb').onclick=()=>{ Sound.unlock(); save.muted=!save.muted; Sound.setMuted(save.muted); persist(); render(); };
$('#infob').onclick=()=>{ renderAbout(); $('#about').hidden=false; };
$('#lightb').onclick=()=>{ save.light=save.light==='golden'?'real':'golden'; persist(); setSunFrom(cur?BY[cur.key].tz:null); render(); };
$('#resetb').onclick=()=>{ save.results={}; save.order=[]; persist(); $('#about').hidden=true; if (mode==='stage') leave(false); else repaintAll(); toast(t('resetDone')); };
$$('.sheet [data-close]').forEach(b=>b.onclick=()=>b.closest('.sheet').hidden=true);
$('#backb').onclick=()=>leave(false);
$('#returnb').onclick=()=>leave(true);
$('#replayb').onclick=async()=>{ const k=cur.key; $('#seal').hidden=true; await leave(false); enter(k); };
$('#exportb').onclick=openExport;
$$('.strat').forEach(b=>b.onclick=()=>{ if (cur?.phase!=='swing'||busy) return; Sound.unlock(); Sound.play('tick'); cur.strat=b.dataset.s; cur.manualAim=null; cur.msg=''; cur.club=recommend(); updateAim(); render(); });
const stepClub=s=>{ if (cur?.phase!=='swing'||busy) return; Sound.unlock(); Sound.play('tick'); cur.club=(cur.club+s+bag().length)%bag().length; cur.manualAim=null; updateAim(); render(); };
$('#club-prev').onclick=()=>stepClub(-1); $('#club-next').onclick=()=>stepClub(1);
$('#bagb').onclick=()=>{ if (cur?.phase!=='swing'||busy) return; save.bag=save.bag==='classic'?'standard':'classic'; persist(); cur.club=recommend(); cur.manualAim=null; updateAim(); render(); };
$('#swingb').addEventListener('pointerdown',e=>{ e.preventDefault(); if (!cur) return; if (cur.phase==='putt') putt(); else { cur.teeStrat ||= cur.strat; swing(); } });
$('#swingb').addEventListener('keydown',e=>{ if (e.key===' '||e.key==='Enter'){ e.preventDefault(); if (cur?.phase==='putt') putt(); else if (cur){ cur.teeStrat ||= cur.strat; swing(); } } });
for (const k of ORDER) $('#tag-'+k).onclick=()=>enter(k);

/* orbit / tap */
const ptrs=new Map(); let moved=0, pinch=0; const ray=new THREE.Raycaster();
stageEl.addEventListener('pointerdown',e=>{ Sound.unlock(); ptrs.set(e.pointerId,[e.clientX,e.clientY]); moved=0; pinch=0; stageEl.setPointerCapture(e.pointerId); });
stageEl.addEventListener('pointermove',e=>{ const p=ptrs.get(e.pointerId); if (!p) return; const dx=e.clientX-p[0], dy=e.clientY-p[1]; ptrs.set(e.pointerId,[e.clientX,e.clientY]); moved+=Math.abs(dx)+Math.abs(dy);
  if (mode!=='stage') return;
  if (ptrs.size===2){ const [a,b]=[...ptrs.values()], dd=Math.hypot(a[0]-b[0],a[1]-b[1]); if (pinch) user.zoom=clamp(user.zoom*pinch/dd,0.6,1.2); pinch=dd; }
  else { user.az=clamp(user.az-dx*0.007,-1.1,1.1); user.el=clamp(user.el+dy*0.005,-0.5,0.4); }
  frame(false); });
const up=e=>{ if (!ptrs.delete(e.pointerId)) return; if (moved>8||e.type==='pointercancel'||busy) return;
  ray.setFromCamera(new THREE.Vector2(e.clientX/vw*2-1,-(e.clientY/vh)*2+1),camera);
  if (mode==='drawer'){ for (const k of ORDER){ if (ray.intersectObject(dio[k].root,true).length) return enter(k); } }
  else if (cur.phase==='swing'){ const d=dio[cur.key]; const hit=ray.intersectObject(d.T.group.children[0],false)[0]; if (hit){ const p=d.root.worldToLocal(hit.point.clone()); cur.manualAim=[p.x/d.s,p.z/d.s]; Sound.play('tick'); updateAim(); render(); } } };
stageEl.addEventListener('pointerup',up); stageEl.addEventListener('pointercancel',up);
stageEl.addEventListener('wheel',e=>{ if (mode!=='stage') return; e.preventDefault(); user.zoom=clamp(user.zoom*(1+e.deltaY*0.001),0.6,1.2); frame(false); },{passive:false});

/* ---------- loop ---------- */
let last=performance.now(), slow=0, frames=0;
const v3=new THREE.Vector3();
function project(p){ v3.copy(p).project(camera); return [(v3.x+1)/2*vw,(1-v3.y)/2*vh]; }
function loop(now){
  const raw=(now-last)/1000, dt=Math.min(0.05,raw); last=now; frames++;
  for (let i=tweens.length-1;i>=0;i--){ const w=tweens[i]; w.t+=Math.min(raw,0.1)*1000; const k=Math.min(1,w.t/w.dur); w.fn(k); if (k>=1){ tweens.splice(i,1); w.res(); } }
  const a=1-Math.exp(-dt*(qs.get('fast')?20:5.5)); cam.t.lerp(goal.t,a); for (const k of ['az','el','dist','ox','oy']) cam[k]+=(goal[k]-cam[k])*a;
  place(camera,cam); camera.setViewOffset(vw,vh,cam.ox,cam.oy,vw,vh); camera.updateMatrixWorld();
  if (mode==='stage'){
    const d=dio[cur.key]; d.flag.userData.wave(now/1000,cur.wind.speed);
    if (!busy && (cur.phase==='swing'||cur.phase==='putt')){ needleT+=dt*(cur.phase==='putt'?0.8:STRAT[cur.strat].spread>1?1.12:0.9); needle=0.5-0.5*Math.cos(needleT*Math.PI); const th=Math.PI*(1-needle); $('#needle').setAttribute('transform','translate('+(160+Math.cos(th)*132)+' '+(92-Math.sin(th)*72)+')'); }
    if (ring.visible) ring.children[0].scale.setScalar(1+Math.sin(now/260)*0.07);
  }
  stepParticles(dt);
  // render on demand: the needle stays at display rate even where 3D is slow
  const moving=tweens.length||particles.length||cam.t.distanceToSquared(goal.t)>1e-5||['az','el','ox','oy'].some(k=>Math.abs(goal[k]-cam[k])>2e-3)||Math.abs(goal.dist-cam.dist)>0.02;
  if (didRender){ cost=cost?cost*0.7+raw*0.3:raw; didRender=false; }
  // flag animation only takes a fifth of the time on slow devices, so the tempo needle stays responsive
  const idleFlag=mode==='stage'&&now-lastRender>(cost>0.045?Math.min(700,cost*5000):33);
  if (moving||dirty>0||shadowDirty||idleFlag){
    if (shadowDirty){ renderer.shadowMap.needsUpdate=true; shadowDirty=false; }
    renderer.render(scene,camera); lastRender=now; rendered++; didRender=true; if (dirty>0) dirty--;
    if (rendered===1) document.getElementById('splash')?.remove();
    // adaptive quality: sustained slow 3D frames drop resolution, then the flag refresh rate
    slow = cost>0.055 ? slow+1 : Math.max(0,slow-1);
    if (slow>8 && !lowQ){ slow=0; if (pr>1){ pr=Math.max(1,pr-0.25); renderer.setPixelRatio(pr); renderer.setSize(vw,vh,false); invalidate(); } else { lowQ=true; renderer.shadowMap.type=THREE.PCFShadowMap; scene.traverse(o=>{ for (const m of [].concat(o.material||[])) m.needsUpdate=true; }); shadowDirty=true; } }
  }
  // DOM labels anchored to the 3D drawer
  if (mode==='drawer'){
    for (const k of ORDER){ const r=dio[k].root.position, [x,y]=project(v3.set(r.x,r.y+BASE_Y+0.1,r.z+HALF_L+1.55).clone()); const el=$('#tag-'+k); el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-50%)';
      const w=project(new THREE.Vector3(r.x-CELL_W/2,r.y+BASE_Y,r.z+HALF_L))[0], w2=project(new THREE.Vector3(r.x+CELL_W/2,r.y+BASE_Y,r.z+HALF_L))[0]; el.style.width=Math.round(clamp(Math.abs(w2-w)-8,104,196))+'px'; }
    // each km label sits at the first point of its arc that is clear of the brass tags
    const boxes=ORDER.map(k=>$('#tag-'+k).getBoundingClientRect());
    $$('.km').forEach((el,i)=>{ let x=0,y=0; for (const u of [0.5,0.58,0.42,0.66,0.34,0.72,0.28,0.8,0.2]){ [x,y]=project(arcs[i].curve.getPoint(u)); if (!boxes.some(r=>x>r.left-30&&x<r.right+30&&y>r.top-12&&y<r.bottom+12)) break; } el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-50%)'; });
  }
  requestAnimationFrame(loop);
}

/* ---------- boot: first frame = box + hoods, terrain streams in right after ---------- */
window.addEventListener('resize',resize);
setSunFrom(null); shadowBox(34); paintNamePlate();
for (const k of ORDER){ paintPlaque(dio[k]); dressDrawer(dio[k]); }
render(); resize(); requestAnimationFrame(loop);
const ready=(async()=>{ for (const k of ORDER){ await new Promise(r=>setTimeout(r,16)); useTerrain(dio[k],false); } document.body.classList.add('ready');
  // warm the detailed terrain one hole at a time so lifting a diorama out is immediate
  (async()=>{ for (const k of ORDER){ await new Promise(r=>setTimeout(r,900)); if (mode!=='drawer'||busy) continue; dio[k].terrain.hi ||= buildTerrain(dio[k].h,true); } })();
})();
setInterval(()=>{ for (const k of ORDER) paintPlaque(dio[k]); if (mode==='drawer') render(); },60000);
// test / debug hooks
window.__u18={ ready, enter, leave, swing:u=>{ if (cur) cur.teeStrat ||= cur.strat; return swing(u); }, putt, openExport, holes:HOLES,
  get state(){ return { mode, busy, frames, rendered, lowQ, pr, ...(cur?{key:cur.key,phase:cur.phase,strokes:cur.strokes,lie:cur.lie,ball:cur.ball,unveiled:cur.unveiled,club:bag()[cur.club][0]}:{}), results:save.results }; },
  lies:()=>ORDER.map(k=>({key:k,tee:dio[k].lie(...BY[k].line[0]),pin:dio[k].lie(...pinOf(dio[k]))})), tris:()=>renderer.info.render.triangles };
