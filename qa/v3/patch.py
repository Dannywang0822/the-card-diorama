
import re
def sub(f,a,b,c=1):
    p='/workspace/the-card-diorama/'+f; s=open(p).read()
    assert s.count(a)>=1, (f,a)
    s=s.replace(a,b,c); open(p,'w').write(s)

# ---- textures ----
sub('src/textures.js',"export function tex(c, repeat){ const x=new THREE.CanvasTexture(c); x.colorSpace=THREE.SRGBColorSpace; x.anisotropy=4;",
"""/** sharpness budget, set once by the stage from the GPU limits */
export const QUALITY={ aniso:8, maxTex:2048, low:false };
export function tex(c, repeat){ const x=new THREE.CanvasTexture(c); x.colorSpace=THREE.SRGBColorSpace; x.anisotropy=QUALITY.aniso;""")

# ---- terrain ----
sub('src/terrain.js',"import { canvas, tex, rng, fibres, feltTile, strataTexture } from './textures.js';","import { canvas, tex, rng, fibres, feltTile, strataTexture, QUALITY } from './textures.js';")
sub('src/terrain.js',"const tw = hi?748:340, th = hi?1100:500, px = tw/(2*HALF_W);","const th = hi?Math.min(QUALITY.maxTex,QUALITY.low?1536:2048):500, tw = Math.round(th*HALF_W/HALF_L), px = tw/(2*HALF_W);")
sub('src/terrain.js',"""  const maskOf = (list, isSea) =>""","""  // smooth the OSM coastline raster into a crisp curve: bilinear upsample, then a narrow threshold
  if (seaCv){ const w=Math.round(tw/2), h=Math.round(th/2), c=canvas(w,h), g=c.getContext('2d',{willReadFrequently:true});
    g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high'; g.drawImage(seaCv,0,0,w,h);
    const id=g.getImageData(0,0,w,h), d=id.data; for (let i=3;i<d.length;i+=4) d[i]=Math.max(0,Math.min(255,(d[i]-128)*5+128)); g.putImageData(id,0,0); seaCv=c; }
  const maskOf = (list, isSea) =>""")
sub('src/terrain.js',"fibres(g,tw,th,hi?5000:1400,r,","fibres(g,tw,th,hi?16000:1400,r,")
# water: vector-drawn resin surface with its own alpha, no more stair steps
s=open('/workspace/the-card-diorama/src/terrain.js').read()
a=s.index('  // epoxy resin water'); b=s.index('  // shoreline boulders')
water="""  // epoxy resin water: the outline is painted as vectors into its own texture, so shorelines stay razor sharp
  const resin=(mask,level,paint)=>{ const p=[],uv=[],ix=[], id=new Int32Array(nx*nz).fill(-1);
    const vert=k=>{ if (id[k]>=0) return id[k]; const i=k%nx, j=(k/nx)|0; const x=(i/(nx-1)-.5)*2*HALF_W, z=(j/(nz-1)-.5)*2*HALF_L;
      p.push(x,level+(level===SEA_Y?0:macro(x,z)+lift)+Math.sin(x*3.1+z*1.7)*0.008+Math.sin(z*4.3-x*2.2)*0.006,z); uv.push(i/(nx-1),1-j/(nz-1)); return (id[k]=p.length/3-1); };
    for (let j=0;j<nz-1;j++) for (let i=0;i<nx-1;i++){ const k=j*nx+i; let wet=false;
      for (let y=Math.max(0,j-1);y<=Math.min(nz-1,j+2)&&!wet;y++) for (let x=Math.max(0,i-1);x<=Math.min(nx-1,i+2);x++) if (mask[y*nx+x]>0.02){ wet=true; break; }
      if (!wet) continue; const [a,b,d,e]=[k,k+1,k+nx,k+nx+1].map(vert); ix.push(a,d,b, b,d,e); }
    if (!ix.length) return;
    const wc=canvas(Math.round(tw*0.75),Math.round(th*0.75)), w=wc.getContext('2d'); paint(w,wc.width,wc.height);
    const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); wg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); wg.setIndex(ix); wg.computeVertexNormals();
    const m=new THREE.Mesh(wg,new THREE.MeshStandardMaterial({map:tex(wc),roughness:0.09,metalness:0.05,transparent:true,opacity:0.94,alphaTest:0.01})); m.receiveShadow=true; group.add(m); };
  const glints=(w,cw,ch,k)=>{ w.globalCompositeOperation='source-atop'; w.strokeStyle='rgba(210,245,240,.16)'; w.lineWidth=Math.max(1,0.022*k); w.lineCap='round';
    const q=rng(hole.key+'glint'); for (let i=0;i<520;i++){ const x=q()*cw, y=q()*ch, l=(0.08+q()*0.22)*k; w.beginPath(); w.moveTo(x-l,y); w.quadraticCurveTo(x,y-l*0.28,x+l,y); w.stroke(); } w.globalCompositeOperation='source-over'; };
  const islands=(w,Tw)=>{ w.globalCompositeOperation='destination-out'; w.fillStyle='#000'; w.strokeStyle='#000'; for (const k of ['green','bunker','tee']) for (const f of by[k]||[]) if (!f.open){ trace(w,f,Tw); w.fill('evenodd'); } w.globalCompositeOperation='source-over'; };
  if ((by.water||[]).some(f=>!f.open)) resin(M.water,POND_Y,(w,cw,ch)=>{
    const k=cw/(2*HALF_W), Tw=pt=>{ const q=T(pt); return [q[0]*cw/tw,q[1]*ch/th]; };
    for (const f of by.water){ if (f.open) continue; trace(w,f,Tw); w.fillStyle='#154957'; w.fill('evenodd');
      w.save(); w.clip('evenodd'); w.lineJoin='round';
      for (const [wd,col] of [[1.15,'rgba(35,110,120,.55)'],[0.7,'rgba(46,135,140,.6)'],[0.34,'rgba(91,170,166,.7)'],[0.09,'rgba(226,246,236,.95)']]){ w.strokeStyle=col; w.lineWidth=wd*k; w.stroke(); }
      w.restore(); }
    glints(w,cw,ch,k); islands(w,Tw); });
  if (sea) resin(M.sea,SEA_Y,(w,cw,ch)=>{
    const k=cw/(2*HALF_W);
    w.drawImage(seaCv,0,0,cw,ch); w.globalCompositeOperation='source-in'; w.fillStyle='#154957'; w.fillRect(0,0,cw,ch);
    // shallows and foam: distance-to-shore from a shrunken copy of the coast
    const soft=canvas(cw>>4,ch>>4), sg=soft.getContext('2d'); sg.drawImage(seaCv,0,0,soft.width,soft.height);
    const land=canvas(cw,ch), lg=land.getContext('2d'); lg.fillStyle='#5BAAA6'; lg.fillRect(0,0,cw,ch); lg.globalCompositeOperation='destination-out'; lg.drawImage(soft,0,0,cw,ch);
    w.globalCompositeOperation='source-atop'; w.globalAlpha=0.9; w.drawImage(land,0,0);
    const foam=canvas(cw,ch), fg=foam.getContext('2d'); fg.fillStyle='#E2F6EC'; fg.fillRect(0,0,cw,ch); fg.globalCompositeOperation='destination-out';
    const d=0.06*k; fg.drawImage(seaCv,-d,-d,cw,ch); fg.globalCompositeOperation='destination-in'; fg.drawImage(seaCv,0,0,cw,ch);
    fg.globalCompositeOperation='source-over'; w.drawImage(foam,0,0); w.globalAlpha=1; w.globalCompositeOperation='source-over';
    glints(w,cw,ch,k); });
"""
s=s[:a]+water+s[b:]
open('/workspace/the-card-diorama/src/terrain.js','w').write(s)

# ---- diorama: sharper plaque, compass, etched-acrylic hood ----
sub('src/diorama.js',"const pc=canvas(1024,232), ptex=tex(pc);","const pc=canvas(2048,464), ptex=tex(pc);")
sub('src/diorama.js',"const cc=canvas(256,256), ctex=tex(cc);","const cc=canvas(512,512), ctex=tex(cc);")
sub('src/diorama.js',"const c=pc.getContext('2d'); brushedBrass(c,1024,232);","const c=pc.getContext('2d'); c.setTransform(2,0,0,2,0,0); brushedBrass(c,1024,232);")
sub('src/diorama.js',"const d=cc.getContext('2d'); d.clearRect(0,0,256,256);","const d=cc.getContext('2d'); d.setTransform(2,0,0,2,0,0); d.clearRect(0,0,256,256);")
sub('src/diorama.js',"new THREE.MeshStandardMaterial({map:FROST,color:0xf2f7f4,transparent:true,opacity:0.8,roughness:0.28,metalness:0.05,depthWrite:false})",
    "new THREE.MeshStandardMaterial({map:FROST,color:0xdcebe6,transparent:true,opacity:0.74,roughness:0.16,metalness:0.08,depthWrite:false})")
sub('src/diorama.js',"  edges.position.y=h/2-0.22; edges.renderOrder=6; body.add(edges);",
"""  edges.position.y=h/2-0.22; edges.renderOrder=6; body.add(edges);
  // polished chamfer: the top and end rims catch the light
  const rimM=new THREE.MeshBasicMaterial({color:0xf4fffb,transparent:true,opacity:0.95});
  const bar=(x,y,z,a,b,c)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(a,b,c),rimM); m.position.set(x,y,z); m.renderOrder=6; body.add(m); };
  for (const x of [-HALF_W-0.085,HALF_W+0.085]) bar(x,h-0.22,0,0.055,0.055,1);
  for (const z of [-0.5,0.5]){ bar(0,h-0.22,z,2*HALF_W+0.17,0.055,0.006); }""")
sub('src/diorama.js',"const lc=canvas(512,160), ltex=tex(lc);","const lc=canvas(1536,480), ltex=tex(lc);")
sub('src/diorama.js',"const c=lc.getContext('2d'); c.clearRect(0,0,512,160);","const c=lc.getContext('2d'); c.setTransform(3,0,0,3,0,0); c.clearRect(0,0,512,160); c.fillStyle='rgba(244,239,228,.88)'; c.fillRect(56,30,400,100);")
sub('src/diorama.js',"c.fillStyle='rgba(23,56,42,.82)'; c.textAlign","c.fillStyle='#17382A'; c.textAlign")
sub('src/diorama.js',"shell.material.opacity=0.8*opacity; edges.material.opacity=0.75*opacity;","shell.material.opacity=0.74*opacity; edges.material.opacity=0.9*opacity; rimM.opacity=0.95*opacity;")
s=open('/workspace/the-card-diorama/src/textures.js').read()
a=s.index('export function frostTexture'); b=s.index('/** irregular vermilion')
s=s[:a]+"""export function frostTexture(){ const c=canvas(1024,1024), g=c.getContext('2d'), r=rng('frost');
  g.fillStyle='#E6F1ED'; g.fillRect(0,0,1024,1024);
  // fine acid-etched grain and two clean diagonal reflections
  for (let i=0;i<26000;i++){ g.fillStyle=r()<0.55?'rgba(255,255,255,'+(0.35+r()*0.5)+')':'rgba(96,132,124,'+(0.1+r()*0.18)+')'; const s=0.8+r()*1.4; g.fillRect(r()*1024,r()*1024,s,s); }
  const gr=g.createLinearGradient(0,0,1024,700); for (const [p,a] of [[0,0],[0.22,0],[0.27,0.75],[0.33,0],[0.56,0],[0.585,0.45],[0.61,0],[1,0]]) gr.addColorStop(p,'rgba(255,255,255,'+a+')');
  g.fillStyle=gr; g.fillRect(0,0,1024,1024);
  return tex(c,[1,1]); }
"""+s[b:]
open('/workspace/the-card-diorama/src/textures.js','w').write(s)

# ---- stage ----
F='src/stage.js'
sub(F,"import { rng, canvas, tex, tableTexture, drawSeal } from './textures.js';","import { rng, canvas, tex, tableTexture, drawSeal, QUALITY } from './textures.js';")
sub(F,"const wait=ms=>new Promise(r=>setTimeout(r,ms/speed));","""export const wait=ms=>tween(ms,()=>{});   // on the render clock, so a paused game pauses its timers too
let paused=false, maxPr=2, frames=[], aimDots;""")
sub(F,"antialias:(window.devicePixelRatio||1)<1.5,","antialias:true,")
sub(F,"pr=Math.min(window.devicePixelRatio||1,1.5); renderer.setPixelRatio(pr);","""const caps=renderer.capabilities;
  QUALITY.low=(navigator.deviceMemory||8)<=3||(navigator.hardwareConcurrency||8)<=4;
  QUALITY.aniso=Math.min(8,caps.getMaxAnisotropy()); QUALITY.maxTex=Math.min(2048,caps.maxTextureSize);
  maxPr=pr=Math.min(window.devicePixelRatio||1,QUALITY.low?2:2.5); renderer.setPixelRatio(pr);""")
sub(F,"renderer.shadowMap.type=THREE.PCFShadowMap;","renderer.shadowMap.type=THREE.PCFSoftShadowMap;")
sub(F,"sun.shadow.mapSize.set(1024,1024);","sun.shadow.mapSize.set(QUALITY.low?1024:2048,QUALITY.low?1024:2048);")
sub(F,"sc.left=sc.bottom=-20; sc.right=sc.top=20;","sc.left=sc.bottom=-15.5; sc.right=sc.top=15.5;")
sub(F,"scene.add(fill);","scene.add(fill);\n  const rimL=new THREE.DirectionalLight(0xfff0d0,0.55); rimL.position.set(6,8,-26); scene.add(rimL);")
# brass-bead aim arc instead of a 1px dashed line; no square dust specks
sub(F,"aimLine.renderOrder=19; scene.add(aimLine);","""aimLine.renderOrder=19; scene.add(aimLine); aimLine.material.visible=false;
  aimDots=new THREE.InstancedMesh(new THREE.SphereGeometry(0.075,10,8),new THREE.MeshBasicMaterial({color:0xFFE29A,depthTest:false,transparent:true}),40); aimDots.renderOrder=19; aimDots.frustumCulled=false; aimDots.count=0; scene.add(aimDots);""")
sub(F,"labels(); hud(); shadowDirty=true; resize(); updateAim();","dust.visible=false; labels(); hud(); shadowDirty=true; resize(); updateAim();")
sub(F,"aimLine.geometry.setFromPoints(pts); aimLine.computeLineDistances(); aimLine.visible=true;","""aimLine.geometry.setFromPoints(pts); aimLine.computeLineDistances(); aimLine.visible=true;
  { const curve=new THREE.CatmullRomCurve3(pts), n=Math.max(2,Math.min(40,Math.round(curve.getLength()/0.34))); for (let i=0;i<n;i++){ const q=curve.getPoint((i+1)/n); m4.makeTranslation(q.x,q.y,q.z); aimDots.setMatrixAt(i,m4); } aimDots.count=n; aimDots.instanceMatrix.needsUpdate=true; aimDots.visible=true; }""")
sub(F,"ring.visible=aimLine.visible=false; if (S.phase!=='swing')","ring.visible=aimLine.visible=aimDots.visible=false; if (S.phase!=='swing')")
s=open('/workspace/the-card-diorama/src/stage.js').read()
s=s.replace("ring.visible=aimLine.visible=false;","ring.visible=aimLine.visible=aimDots.visible=false;").replace("ring.visible=aimLine.visible=aimDots.visible=aimDots.visible=false;","ring.visible=aimLine.visible=aimDots.visible=false;")

# open: reuse the built terrain on takeover / replay
s=s.replace("""export function open(hole){
  if (!init()) return false;
  clearSession();""","""export function open(hole, opts={}){
  if (!init()) return false;
  const keep=S&&S.hole.key===hole.key?S.terrain:null; if (keep) S.terrain=null;
  clearSession();""")
s=s.replace("strat:'safe', msg:t('aimHint') };","strat:'safe', msg:t(opts.takeover?'yourTurn':'aimHint'), demo:!!opts.demo };")
s=s.replace("S.lie=makeLie(hole); S.terrain=buildTerrain(hole,true); scene.add(S.terrain.group);","S.lie=makeLie(hole); S.terrain=keep||buildTerrain(hole,true); if (!keep) scene.add(S.terrain.group); busy=false; hood.visible=true;")
s=s.replace("if (!running){ running=true; last=performance.now(); requestAnimationFrame(loop); }","start();")
s=s.replace("export function close(){ clearSession(); running=false; }","""function start(){ if (!running&&!paused){ running=true; last=performance.now(); requestAnimationFrame(loop); } }
export function close(){ clearSession(); running=false; }
/** host pause: draw the current frame, then stop the clock */
export function setPaused(v){ paused=v; if (v){ if (renderer&&S){ place(camera,cam); camera.setViewOffset(vw,vh,cam.ox,cam.oy,vw,vh); if (shadowDirty){ renderer.shadowMap.needsUpdate=true; shadowDirty=false; } renderer.render(S.putt?S.putt.scene:scene,camera); } running=false; } else if (S) start(); }
/* demo hands: move the aim like a player weighing the shot, then walk the tempo bar onto a mark */
export function sway(ms){ const a0=S.aim; return tween(ms,k=>{ S.aim=a0+Math.sin(k*Math.PI*2)*7*RAD*(1-k*0.3); updateAim(); }); }
export function meterTo(u,ms){ S.hold=true; const from=needle; return tween(ms,k=>{ needle=lerp(from,u,ease(k)); $('#needle').style.left=(needle*100).toFixed(1)+'%'; }); }
export function demoGreen(m){ const p=pin(); S.ball=[p[0]+m*0.35,p[1]+m*0.94]; S.lieNow='green'; S.strokes=Math.max(1,S.hole.par-2); S.unveiled=true; if (S.tracer) S.tracer.visible=false; ball.visible=true; busy=false; startPutting(); }""")
s=s.replace("if (S.phase==='swing'||S.phase==='putt'){ needle=sweepNow(now);","if ((S.phase==='swing'||S.phase==='putt')&&!S.demo){ needle=sweepNow(now);")
s=s.replace("S.phase='swing'; S.strat=['rough','bunker','wood']","S.hold=false; S.phase='swing'; S.strat=['rough','bunker','wood']")
# adaptive resolution: only step down when real frames are slow, never below 1.5 on a high-DPR screen
a=s.index("  if (didRender){ slowFrames"); b=s.index("  didRender=false;",a)
s=s[:a]+"""  // adaptive resolution: watch the gap between back-to-back rendered frames; step down only if the median is slow
  if (didRender&&tweens.length){ frames.push(raw); if (frames.length>=24){ frames.sort((x,y)=>x-y); const med=frames[12]; frames=[]; const floor=Math.min(maxPr,1.5); if (med>0.045&&pr>floor){ pr=Math.max(floor,pr-0.35); renderer.setPixelRatio(pr); renderer.setSize(vw,vh,false); invalidate(); } } }
"""+s[b:]
# demo determinism + gentle camera follow in flight
s=s.replace("let spread=(Math.random()-0.5)*0.035*strat.spread*(S.mode==='champ'?1.4:0.8);","let spread=S.demo?0:(Math.random()-0.5)*0.035*strat.spread*(S.mode==='champ'?1.4:0.8);")
s=s.replace("const gust=0.7+Math.random()*0.75;","const gust=S.demo?1:0.7+Math.random()*0.75;")
s=s.replace("const vary=1-m.loss*miss+(Math.random()-0.5)*0.05*strat.spread;","const vary=1-m.loss*miss+(S.demo?0:(Math.random()-0.5)*0.05*strat.spread);")
s=s.replace("// flight: launch along the start line","// the demo's par-3 tee shot finds the green, a few metres from the flag\n  if (S.demo&&h.par===3){ const p0=pin(); end=[p0[0]+2.4,p0[1]+3.2]; }\n  // flight: launch along the start line")
s=s.replace("await tween(lipped?500:1700,k=>{","const g0={t:goal.t.clone(),dist:goal.dist};\n  await tween(lipped?500:S.demo?2600:1900,k=>{ const f=Math.sin(Math.PI*Math.min(1,k*0.92))*(S.demo?1:0.6); goal.t.copy(g0.t).lerp(ball.position,0.34*f); goal.dist=g0.dist*(1-0.14*f); ")
s=s.replace("if (k>0.4) unveil(); });\n  if (S!==mine) return;","if (k>0.34) unveil(); });\n  if (S!==mine) return;\n  goal.t.copy(g0.t); goal.dist=g0.dist;")
# finish: the demo shows the wax seal on the model, never the sheet, never a save
s=s.replace("await wait(700); if (S!==mine) return; openSeal();","await wait(700); if (S!==mine) return; if (!S.demo) openSeal();")

# camera: frame the model in the clear band
a=s.index('function safeRect()'); b=s.index('function frame(snap)')
s=s[:a]+"""function safeRect(){ const g=$('#gap').getBoundingClientRect(); const tall=vh>vw&&vw<600; const s=vh<600?20:22; return { x:g.left+(tall?-6:5), y:g.top+2, w:g.width+(tall?12:-10), h:Math.max(90,g.height-s-2) }; }
"""+s[b:]
s=s.replace("el=wide?0.72:0.9; tg=new THREE.Vector3(0,-0.6,0.8)","el=wide?0.72:0.96; tg=new THREE.Vector3(0,-0.6,0.8)")
s=s.replace("for (const x of [-HALF_W-0.65,HALF_W+0.65]) for (const y of [BASE_Y-1,0.5]) for (const z of [-HALF_L-0.65,HALF_L+2.5])","for (const x of [-HALF_W-0.65,HALF_W+0.65]) for (const y of [BASE_Y-0.6,0.5]) for (const z of [-HALF_L-0.65,HALF_L+2.5])")

# putting green: a high-resolution vector painting instead of 256px of per-pixel classes
a=s.index("  const N=256, c=canvas(N,N)"); b=s.index("  const EX=3; P.y=")
s=s[:a]+"""  const N=QUALITY.low?1280:2048, c=canvas(N,N), g=c.getContext('2d'), k=N/(2*R);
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
"""+s[b:]
s=s.replace("const texm=tex(c); sc.add","const texm=tex(c); sc.add",1)
open('/workspace/the-card-diorama/src/stage.js','w').write(s)

# ---- template ----
sub('src/index.tpl.html','<div id="toast" role="status"></div>','<div id="toast" role="status"></div>\n<div id="playAnchor" data-feed-anchor aria-hidden="true"></div>\n<div id="tapdot" aria-hidden="true"></div>')
sub('src/index.tpl.html',' data-feed-anchor>','>') 
sub('src/index.tpl.html','<div id="gap"><p id="status" aria-live="polite"></p></div>','<div id="gap"><p id="status" aria-live="polite"></p><button id="takeb" data-t="takeHint"></button></div>')

# ---- build ----
sub('scripts/build.mjs',"SDK: taptap?'<style>:root{--safe-top:52px}</style>\\n<script src=\"xd-play.js\"><\/script>':'',",
    "SDK: '<script>\\n'+readFileSync(join(root,'src/bridge.js'),'utf8')+'<\/script>'+(taptap?'\\n<script src=\"xd-play.js\"><\/script>':''),")
sub('scripts/build.mjs',"    // the TapTap App draws its own bar over the top 52 px of the frame, so no control may sit there\n","")

# ---- css ----
sub('style.css',"#gap{flex:1;","""#gap{position:relative;flex:1;""")
sub('style.css',"#tray{flex:none;padding:8px 8px calc(8px + var(--sb));background:var(--cream);color:var(--pine);border-top:2px solid var(--brass);border-radius:14px 14px 0 0;box-shadow:0 -8px 28px rgba(0,0,0,.35)}",
"""/* the control dock floats above whatever the host draws along the bottom edge */
#tray{flex:none;margin:0 6px var(--sb);padding:6px 8px;background:var(--cream);color:var(--pine);border:1px solid var(--brass);border-top-width:2px;border-radius:14px;box-shadow:0 8px 28px rgba(0,0,0,.4)}""")
sub('style.css',"#swingb{flex:1;min-width:0;height:64px;","#swingb{flex:1;min-width:0;height:56px;")
sub('style.css',".row{display:flex;gap:6px;margin-bottom:6px}",".row{display:flex;gap:6px;margin-bottom:4px}")
p='/workspace/the-card-diorama/style.css'; s=open(p).read()
s+="""
/* stage header stays compact so the model gets the middle of the screen */
#stage>header{padding-top:calc(4px + var(--st));padding-bottom:4px}
#stage .brand h1{font-size:15px}
#chips{margin-top:4px}
#playAnchor{position:fixed;left:8px;right:calc(8px + var(--safe-right));top:var(--st);bottom:var(--sb);pointer-events:none;z-index:0}
/* feed demo: the hole, the wind, the tempo bar and one invitation */
#takeb{display:none;min-height:44px;padding:0 22px;margin-bottom:4px;border-radius:22px;border:1px solid #E8CF8E;background:rgba(150,40,32,.94);color:var(--cream);font:700 14px var(--serif);letter-spacing:.06em;pointer-events:auto;box-shadow:0 4px 18px rgba(0,0,0,.45)}
body.demo #takeb{display:block;animation:breathe 1.8s ease-in-out infinite}
@keyframes breathe{50%{transform:scale(1.04)}}
body.demo #status{display:none}
body.demo #tray{margin-left:14px;margin-right:calc(14px + var(--safe-right))}
body.demo #tray .strats,body.demo #tray .clubs,body.demo #slope,body.demo #bagb{display:none}
body.demo #tray.locked #swingb{opacity:1}
body.demo #backb,body.demo #sound2b,body.demo #stage .langb,body.demo #c-aerial{visibility:hidden}
#tapdot{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(255,255,255,.88);box-shadow:0 0 0 2px rgba(23,56,42,.5);opacity:0;pointer-events:none;z-index:9}
#tapdot.on{animation:tapdot .7s ease-out}
@keyframes tapdot{0%{opacity:0;transform:scale(1.6)}25%{opacity:.95;transform:scale(1)}100%{opacity:0;transform:scale(.55)}}
.sheet{padding-bottom:var(--sb)}
#cbody{margin-bottom:var(--sb);padding-bottom:18px}
.card{padding-bottom:12px}
#toast{z-index:11}
"""
open(p,'w').write(s)

# ---- strings ----
p='/workspace/the-card-diorama/src/i18n.js'; s=open(p).read()
s=s.replace('"title":"掀雾一杆",','"title":"掀雾一杆","takeHint":"轻点接手 · 亲自挥杆","yourTurn":"轮到你了",',1)
i=s.index('"title":"',s.index('"en":{') if '"en":{' in s else s.index('en:{'))
j=s.index(',',i)+1
s=s[:j]+'"takeHint":"Tap to take the club","yourTurn":"Your turn",'+s[j:]
open(p,'w').write(s)

# ---- app ----
F='src/app.js'
sub(F,"import * as Stage from './stage.js';","import * as Stage from './stage.js';\nimport { runDemo, stopDemo, demoHole } from './demo.js';")
p='/workspace/the-card-diorama/src/app.js'; s=open(p).read()
# feed lifecycle
a=s.index('/* host messages inside the TapTap feed'); b=s.index('window.__u18={')
s=s[:a]+"""/* ---------- TapTap Play feed: self-playing demo, takeover, heartbeat ---------- */
const feed=window.__feed;
let demoing=false, ready=false;
const snapshot=()=>{ const all=Object.values(save.best).map(b=>(b.champ||b.club||{}).iq||0); const best=all.length?Math.max(...all):0, score=demoing?0:(Stage.debug.state.result?.iq||0);
  return { score, best, personalScore:demoing?0:score, round:holeRef?.n||1, over:false, label:t('title'), audio:Sound.ctx?Sound.ctx.state:'none' }; };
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
"""+s[b:]
s=s.replace("window.__u18={ courses:COURSES,","window.__u18={ takeover, startDemo, get demo(){ return demoing; }, courses:COURSES,")
# do not build the 79-card museum behind the demo
s=s.replace("applyLang(); \nif","applyLang(); \nif")
s=s.replace("renderTabs(); renderBar(); if (view==='home'){ paintRoute(); renderGrid(); }","renderTabs(); renderBar(); if (view==='home'&&window.__feed.mode!=='ai'){ paintRoute(); renderGrid(); }")
# demo never writes the save
s=s.replace("Stage.setHooks({ onFinish(h,res){","Stage.setHooks({ onFinish(h,res){\n  if (demoing) return { newBest:false };")
open(p,'w').write(s)
