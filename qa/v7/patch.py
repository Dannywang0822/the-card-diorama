def sub(f,a,b,n=1):
    s=open(f).read(); c=s.count(a); assert c==n,(f,a,c); open(f,'w').write(s.replace(a,b))
f='src/terrain.js'
sub(f,"function pointInRings(rings,x,z){ let inside=false;","const BB=new WeakMap();\nfunction bbox(rings){ let b=BB.get(rings); if (!b){ b=[1e9,1e9,-1e9,-1e9]; for (const r of rings) for (const [x,z] of r){ if (x<b[0]) b[0]=x; if (z<b[1]) b[1]=z; if (x>b[2]) b[2]=x; if (z>b[3]) b[3]=z; } BB.set(rings,b); } return b; }\nfunction pointInRings(rings,x,z){ const bb=bbox(rings); if (x<bb[0]||x>bb[2]||z<bb[1]||z>bb[3]) return false; let inside=false;")
sub(f,"if (inK('green',x,z)) return 'green';","// v7: only this hole's own green is a green; neighbouring holes' greens inside the model play as mown turf\n    if ((by.green||[]).some(f=>f.main&&pointInRings(f.r,x,z))) return 'green';")
sub(f,"if (inK('fairway',x,z)) return 'fairway';","if (inK('fairway',x,z)||inK('green',x,z)) return 'fairway';")
sub(f,"const th = hi?Math.min(QUALITY.maxTex,QUALITY.low?1536:2048):500","const th = hi?Math.min(QUALITY.maxTex,QUALITY.low?1280:QUALITY.desktop?2048:1536):500")
f='src/data.js'
s=open(f).read()
a=s.index('async function unpack(res){'); b=s.index('export const peek')
s=s[:a]+'''async function fetchJson(slug){
  const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),15000);
  try{ const r=await fetch('./data/courses/'+slug+'.json',{signal:ctl.signal}); if (!r.ok) throw new Error('HTTP '+r.status); return await r.json(); }
  finally{ clearTimeout(timer); }
}
export async function loadCourse(slug){
  if (cache.has(slug)) return cache.get(slug);
  if (pending.has(slug)) return pending.get(slug);
  const p=(async()=>{
    try{ const j=await fetchJson(slug).catch(()=>fetchJson(slug)); cache.set(slug,j); return j; }   // one quiet retry on a flaky phone network
    finally{ pending.delete(slug); }
  })();
  pending.set(slug,p); return p;
}
'''+s[b:]
s=s.replace('lazy-loaded per course from gzip-packed ./data/courses/<slug>.bin (v6).','lazy-loaded per course from ./data/courses/<slug>.json (v7: plain JSON, no DecompressionStream needed).')
open(f,'w').write(s)
sub(f,"  const url=c.url+","  markGreen(features,loc(b));\n  const url=c.url+")
sub(f,"export function haversineKm","""/** v7: tag the green that belongs to this hole (contains the pin, else the closest within 20 m; else add one at the pin) */
function markGreen(features,pin){
  const greens=features.filter(f=>f.k==='green'&&!f.open);
  const inside=f=>{ let on=false; for (const r of f.r) for (let i=0,j=r.length-1;i<r.length;j=i++){ const [xi,zi]=r[i],[xj,zj]=r[j]; if ((zi>pin[1])!==(zj>pin[1])&&pin[0]<(xj-xi)*(pin[1]-zi)/(zj-zi)+xi) on=!on; } return on; };
  const edge=f=>Math.min(...f.r.flatMap(r=>r.map((p,i)=>segd(pin,p,r[(i+1)%r.length]))));
  let own=greens.filter(inside);
  if (!own.length){ const near=greens.map(f=>[edge(f),f]).sort((a,b)=>a[0]-b[0])[0]; if (near&&near[0]<20) own=[near[1]]; }
  if (own.length) for (const f of own) f.main=1;
  else features.push({k:'green',main:1,r:[Array.from({length:20},(_,i)=>[pin[0]+Math.cos(i/20*6.283)*11,pin[1]+Math.sin(i/20*6.283)*11])]});
}
export function haversineKm""")
f='src/stage.js'
sub(f,"const YD=1.0936, RAD=Math.PI/180;","const YD=1.0936, RAD=Math.PI/180;\n// v7: a putt is only ever played on or right beside this hole's own green, never from farther than 40 m (44 yd)\nexport const PUTT_MAX=40, FRINGE=3;")
sub(f,"function autoAim(){ const c=bag()[S.club]; return angTo(S.ball,linePoint(S.ball,swingYd(c,S.strat)/YD)); }","""function autoAim(){ const c=bag()[S.club], reach=swingYd(c,S.strat); if (dYd(S.ball,pin())<=reach*1.12) return angTo(S.ball,pin()); return angTo(S.ball,linePoint(S.ball,reach/YD)); }
function greenGap(p){ let best=1e9; for (const f of S.hole.features) if (f.main) for (const r of f.r) r.forEach((a,i)=>{ const b=r[(i+1)%r.length], dx=b[0]-a[0], dz=b[1]-a[1], u=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1); best=Math.min(best,Math.hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dz)); }); return best; }
/** may the ball at p be putted? on the green, on its fringe, or within 8 m of the cup on grass */
function puttable(p){ const d=dist(p,pin()); if (!(d<=PUTT_MAX)) return false; const l=lieAt(p); if (['water','bunker','ob','building'].includes(l)) return false; return l==='green'||d<8||greenGap(p)<FRINGE; }""")
sub(f,"  if (lie==='green' || (toPin<8 && !['water','bunker'].includes(lie))) return startPutting();\n  S.hold=false; S.phase='swing'; S.strat=['rough','bunker','wood'].includes(lie)?'recovery':'safe'; S.club=autoClub(); S.aim=autoAim(); hud(); updateAim();\n}",
"""  if (puttable(rest)) return startPutting();
  nextShot();
}
/** set up the next full or short shot from wherever the ball now lies */
function nextShot(){
  S.hold=false; S.phase='swing'; S.strat=['rough','bunker','wood'].includes(S.lieNow)?'recovery':'safe'; S.club=autoClub(); S.aim=autoAim(); hud(); frame(); updateAim();
}
/** a putt that ran well off the green (or a long way past) goes back to the model for a chip */
function leaveGreen(){
  disposeTree(S.putt.scene); S.putt=null; S.lieNow=lieAt(S.ball); ball.visible=true; ball.position.copy(world(S.ball,0.17)); if (S.tracer) S.tracer.visible=false; shadowDirty=true; nextShot(); resize();
}""")
sub(f,"const l=P.lie(...res.end); P.b=[res.end[0],res.end[1]];\n  if (l==='water'||l==='ob'){ S.strokes++; S.pen++; P.b=[1.5,1.5]; }",
"const l=P.lie(...res.end);\n  if (l==='water'||l==='ob'){ S.strokes++; S.pen++; } else P.b=[res.end[0],res.end[1]];   // a penalty replays from the previous spot")
sub(f,"if (S.strokes>=S.hole.par+5){ S.strokes=S.hole.par+5; S.msg=t('pickup'); return finish(); }\n  S.phase='putt';","if (S.strokes>=S.hole.par+5){ S.strokes=S.hole.par+5; S.msg=t('pickup'); return finish(); }\n  if (!puttable(S.ball)) return leaveGreen();\n  S.phase='putt';")
sub(f,"function startPutting(){\n  S.phase='putt';","function startPutting(){\n  if (dist(S.ball,pin())>PUTT_MAX) return nextShot();   // safety net: never a putt from off the model's green\n  S.phase='putt';")
# yards everywhere
sub(f,"S.msg=t('onGreen',{d:putDist().toFixed(1)})","S.msg=t('onGreen',{d:(putDist()*YD).toFixed(1)})")
sub(f,"t(long?'puttLong':'puttShort',{d:left.toFixed(1)})","t(long?'puttLong':'puttShort',{d:(left*YD).toFixed(1)})")
sub(f,"t('puttHead',{d:d.toFixed(1)})","t('puttHead',{d:(d*YD).toFixed(1)})")
# short game camera
sub(f,"    const wide=vw>=900||(vw>vh&&vh<=500); az=wide?0.34:0.06; el=wide?0.72:0.86; tg=new THREE.Vector3(0,-0.6,0.8); pts=[];\n    for (const x of [-HALF_W-0.65,HALF_W+0.65]) for (const y of [BASE_Y-0.6,0.5]) for (const z of [-HALF_L-0.65,HALF_L+2.5]) pts.push(new THREE.Vector3(x,y,z));",
"""    const wide=vw>=900||(vw>vh&&vh<=500); az=wide?0.34:0.06; el=wide?0.72:0.86; tg=new THREE.Vector3(0,-0.6,0.8); pts=[];
    // v7: around the green the camera moves in on ball and flag, so a chip is as readable as a drive
    if (S.phase==='swing'&&!S.demo&&!S.opening&&S.strokes>0&&S.ball&&dYd(S.ball,pin())<90){
      const a=world(S.ball), b=world(pin()), half=Math.max(5,Math.hypot(a.x-b.x,a.z-b.z)*0.75); tg.copy(a).add(b).multiplyScalar(0.5);
      for (const x of [-half*0.8,half*0.8]) for (const z of [-half,half]) pts.push(new THREE.Vector3(tg.x+x,tg.y,tg.z+z));
      pts.push(b.clone().setY(b.y+2.4));
    } else for (const x of [-HALF_W-0.65,HALF_W+0.65]) for (const y of [BASE_Y-0.6,0.5]) for (const z of [-HALF_L-0.65,HALF_L+2.5]) pts.push(new THREE.Vector3(x,y,z));""")
# phone-sized rendering budget
sub(f,"maxPr=pr=Math.min(window.devicePixelRatio||1,QUALITY.soft?1:QUALITY.low?2:2.5); renderer.setPixelRatio(pr);",
"QUALITY.desktop=!QUALITY.low&&window.innerWidth>=900&&!navigator.maxTouchPoints;\n  const strong=(navigator.deviceMemory||0)>=8&&(navigator.hardwareConcurrency||0)>=8;\n  maxPr=pr=Math.min(window.devicePixelRatio||1,QUALITY.soft?1:QUALITY.low?1.25:QUALITY.desktop?2:strong?1.75:1.5); renderer.setPixelRatio(pr);")
sub(f,"sun.shadow.mapSize.set(QUALITY.low?1024:2048,QUALITY.low?1024:2048)","sun.shadow.mapSize.set(QUALITY.desktop?2048:1024,QUALITY.desktop?2048:1024)",2)
s=open(f).read()
a=s.index('function initScene(){'); b=s.index('function disposeTree(o)'); s=s[:a]+s[b:]; open(f,'w').write(s)   # dead duplicate of buildScene
sub(f,"const floor=Math.min(maxPr,1.5); if (med>0.045&&pr>floor)","const floor=Math.min(maxPr,1); if (med>0.04&&pr>floor)")
sub(f,"const N=QUALITY.soft?768:QUALITY.low?1280:2048, c=","const N=QUALITY.soft?768:QUALITY.desktop?1536:1024, c=")
sub(f,"const idle=now-lastRender>(S.putt?55:66);","const resting=now-lastInput>10000, idle=now-lastRender>(S.putt?(resting?160:66):(resting?220:100));   // 4-15 fps when only the flag moves")
sub(f,"const gl=$('#gl');\n","""const gl=$('#gl');
let lastInput=performance.now(); for (const n of ['pointerdown','keydown']) addEventListener(n,()=>{ lastInput=performance.now(); },{passive:true,capture:true});
// a phone may drop the GPU context in the background: allow it to come back, then redraw everything
gl.addEventListener('webglcontextlost',e=>e.preventDefault());
gl.addEventListener('webglcontextrestored',()=>{ shadowDirty=true; invalidate(4); });
""")
sub(f,"export const debug={ get state(){ return S?{ key:S.hole.key,","export const debug={ get state(){ return S?{ opening:!!S.opening, programs:renderer.info.programs?.length, calls:renderer.info.render.calls, key:S.hole.key,")
sub(f,"pin:()=>pin() };","pin:()=>pin(), lie:(x,z)=>lieAt([x,z]), puttable:(x,z)=>puttable([x,z]), hole:()=>S&&S.hole };")
f='src/i18n.js'
import re
s=open(f).read()
for k,zh,en in [('puttHead','推杆 {d} 码','Putt {d} yd'),('onGreen','上果岭 · 距洞 {d} 码','On the green · {d} yd'),('puttLong','过洞 {d} 码','{d} yd past'),('puttShort','短了 {d} 码','{d} yd short')]:
    it=iter([zh,en]); s,n=re.subn('"%s":"[^"]*"'%k,lambda m:'"%s":"%s"'%(k,next(it)),s); assert n==2,k
open(f,'w').write(s)
f='src/app.js'
sub(f,"  loading(true); setTimeout(async ()=>{ const ok=await Stage.open(hole); loading(false); if (!ok){","  loading(true); setTimeout(async ()=>{ const ok=await Stage.open(hole).catch(e=>{ console.warn('stage open failed',e); return false; }); loading(false); if (!ok){")
sub(f,"  if (!await Stage.open(hole,opts)){","  if (!await Stage.open(hole,opts).catch(e=>{ console.warn('stage open failed',e); return false; })){")
s=open(f).read()
a=s.index('const FEATURED=['); b=s.index('.filter(([s])=>BY[s]);',a)
s=s[:a]+"const FEATURED=[['pebble-beach',7],['tpc-sawgrass',17],['st-andrews-old-course',17],['augusta-national-gc',12],['cypress-point',16],['the-clearwater-bay-golf-country-club',3],['hirono-golf-club',15],['royal-county-down-golf-course',9],['royal-melbourne-golf-club',5],['cape-kidnappers-golf-course',15]]"+s[b:]
s=s.replace('79-course drawer','course drawer')
s=s.replace("const dpr=Math.min(3,window.devicePixelRatio||1), W=","const dpr=Math.min(2,window.devicePixelRatio||1), W=")
open(f,'w').write(s)
f='scripts/build.mjs'
s=open(f).read()
a=s.index('// packed course files'); b=s.index('async function target')
s=s[:a]+'''// course files (minified plain JSON: no DecompressionStream, no inflate on the phone) + the index, for both targets
function packData(out){
  rmSync(join(out,'data/courses'),{recursive:true,force:true}); mkdirSync(join(out,'data/courses'),{recursive:true});
  for (const f of readdirSync(join(SRC,'courses')).filter(f=>f.endsWith('.json')))
    writeFileSync(join(out,'data/courses',f), JSON.stringify(JSON.parse(readFileSync(join(SRC,'courses',f),'utf8'))));
  cpSync(join(SRC,'courses_index.json'),join(out,'data/courses_index.json'));
}

'''+s[b:]
s=s.replace('tpc-sawgrass.bin','tpc-sawgrass.json').replace("import { gzipSync } from 'node:zlib';\n","")
s=s.replace("// v6: course files ship gzip-packed as data/courses/<slug>.bin (DecompressionStream 'gzip' in the browser) to keep the\n// package small; the readable JSON sources live in data/src/ and both targets are generated from them here.","// v7: course files ship as plain JSON data/courses/<slug>.json, generated for both targets from the sources in data/src/.")
open(f,'w').write(s)
import glob,json
for f in glob.glob('taptap-play/locales/*.json')+['taptap-play/game.json','README.md']:
    s=open(f).read(); s=s.replace('1,044','180').replace('1044','180').replace('58','10'); 
    s=s.replace('10 座名场 180 洞','10 座球场、180 个洞').replace('10 座名場 180 洞','10 座球場、180 個洞'); open(f,'w').write(s)
sub('package.json','"version": "6.0.0"','"version": "7.0.0"')
