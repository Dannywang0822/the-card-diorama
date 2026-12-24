
def sub(f,a,b,c=1):
    p=f; s=open(p).read(); assert a in s,(f,a); open(p,'w').write(s.replace(a,b,c))
F='src/stage.js'
import re
s=open(F).read()
a=s.index("  try{ renderer=new THREE.WebGLRenderer"); b=s.index("\n",a)
s=s[:a]+"""  // a phone GPU gets the full look; a browser drawing WebGL on the CPU gets a light tier it can keep up with
  QUALITY.soft=false; try{ const g=document.createElement('canvas').getContext('webgl2'), x=g&&g.getExtension('WEBGL_debug_renderer_info'); QUALITY.soft=/swiftshader|llvmpipe|softpipe|software/i.test(x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):''); g?.getExtension('WEBGL_lose_context')?.loseContext(); }catch{}
  if (window.__tier==='hi') QUALITY.soft=false;
  try{ renderer=new THREE.WebGLRenderer({canvas:$('#gl'),antialias:!QUALITY.soft,powerPreference:'high-performance'}); }catch(e){ return false; }"""+s[b:]
s=s.replace("QUALITY.low=(navigator.deviceMemory||8)<=3","QUALITY.low=QUALITY.soft||(navigator.deviceMemory||8)<=3")
s=s.replace("QUALITY.maxTex=Math.min(2048,caps.maxTextureSize);","QUALITY.maxTex=Math.min(QUALITY.soft?1024:2048,caps.maxTextureSize);")
s=s.replace("maxPr=pr=Math.min(window.devicePixelRatio||1,QUALITY.low?2:2.5);","maxPr=pr=Math.min(window.devicePixelRatio||1,QUALITY.soft?1:QUALITY.low?2:2.5);")
s=s.replace("renderer.shadowMap.enabled=true;","renderer.shadowMap.enabled=!QUALITY.soft;")
s=s.replace("dust.visible=false; labels(); hud(); shadowDirty=true; resize(); updateAim();","dust.visible=false; labels(); hud(); shadowDirty=true; resize(); updateAim();\n  if (QUALITY.soft){ lighten(scene); if (!keep) stage(); }")
s=s.replace("function start(){","""function lighten(root){ const f=m=>m.isMeshStandardMaterial?new THREE.MeshLambertMaterial({map:m.map,color:m.color,emissive:m.emissive,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,side:m.side,alphaTest:m.alphaTest}):m;
  root.traverse(o=>{ if (o.material&&o.parent!==hood.children[0]) o.material=Array.isArray(o.material)?o.material.map(f):f(o.material); }); }
/* software tier: let shaders compile a few objects per frame instead of in one long stall */
let pending=[];
function stage(){ pending=[]; scene.traverse(o=>{ if ((o.isMesh||o.isLine||o.isPoints)&&o.visible&&o!==S.terrain.group.children[0]){ o.visible=false; pending.push(o); } }); }
function reveal(){ if (!pending.length) return; const key=o=>[].concat(o.material).map(m=>m.type+!!m.map+!!m.transparent+!!m.vertexColors).join()+!!o.isInstancedMesh; const k=key(pending[0]); pending=pending.filter(o=>key(o)!==k||(o.visible=true,false)); invalidate(); }
function start(){""")
# demo: a living camera from the first frame
s=s.replace("const k=1-Math.exp(-dt*7); for","if (S.demo&&!S.putt&&S.phase!=='done'){ if (S.az0===undefined) S.az0=goal.az; goal.az=S.az0+Math.sin(now/1000*1.5)*0.11; } else if (S.az0!==undefined){ goal.az=S.az0; S.az0=undefined; }\n    const k=1-Math.exp(-dt*7); for")
s=s.replace("lastRender=now; rendered++;","lastRender=now; rendered++; reveal();")
# putting scene gets the same tier
s=s.replace("S.phase='putt'; S.putt=makePutt();","S.phase='putt'; S.putt=makePutt(); if (QUALITY.soft) lighten(S.putt.scene);")
s=s.replace("const N=QUALITY.low?1280:2048,","const N=QUALITY.soft?768:QUALITY.low?1280:2048,")
open(F,'w').write(s)
sub('src/textures.js',"low:false };","low:false, soft:false };")
sub('src/app.js',"round:holeRef?.n||1,","round:demoing?0:(holeRef?.n||1),")
sub('qa/v3/feed.mjs',"throttle=0}={}){","throttle=0,tier='hi'}={}){")
sub('qa/v3/feed.mjs',"  await page.goto('http://qa.local/');","  if (tier) await ctx.addInitScript(t=>{ window.__tier=t; },tier);\n  await page.goto('http://qa.local/');")
