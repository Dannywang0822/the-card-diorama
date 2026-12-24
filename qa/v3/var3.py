import sys
p='src/stage.js'; s=open('qa/v3/stage.bak2').read().replace('antialias:!/noaa/.test(location.search+window.__noaa),','antialias:false,'); v=sys.argv[1]
s=s.replace("start();\n  return true;","""{ const gl=renderer.getContext(), px=new Uint8Array(4); const M=(n,f)=>{ const t0=performance.now(); f(); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); performance.measure(n+' '+Math.round(performance.now()-t0),{start:t0}); }; place(camera,cam); camera.setViewOffset(vw,vh,cam.ox,cam.oy,vw,vh); const V='"""+v+"""';
  if (V.includes('pr1')){ renderer.setPixelRatio(1); renderer.setSize(vw,vh,false); }
  if (V.includes('noshadow')) renderer.shadowMap.enabled=false;
  if (V.includes('lambert')) scene.traverse(o=>{ if (o.material){ const f=m=>m.isMeshStandardMaterial?new THREE.MeshLambertMaterial({map:m.map,color:m.color,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,side:m.side,emissive:m.emissive,alphaTest:m.alphaTest}):m; o.material=Array.isArray(o.material)?o.material.map(f):f(o.material); } });
  if (V.includes('basic')) scene.overrideMaterial=new THREE.MeshBasicMaterial({color:0x336644});
  if (V.includes('staged')){ const items=[]; scene.traverse(o=>{ if ((o.isMesh||o.isLine||o.isPoints)&&o.visible) items.push(o); }); items.forEach(o=>o.visible=false); const sig=o=>[].concat(o.material).map(m=>m.type+!!m.map+!!m.transparent+!!m.vertexColors+m.side+!!o.isInstancedMesh+!!m.alphaTest).join(); const groups=new Map(); for (const o of items){ const k=sig(o); (groups.get(k)||groups.set(k,[]).get(k)).push(o); } let i=0; for (const g of groups.values()){ g.forEach(o=>o.visible=true); M('g'+(i++)+':'+g[0].material.type,()=>renderer.render(scene,camera)); } }
  M('first',()=>renderer.render(scene,camera)); M('second',()=>renderer.render(scene,camera)); M('third',()=>{camera.position.x+=1; camera.updateMatrixWorld(); renderer.render(scene,camera)}); }
  start();\n  return true;""")
s=s.replace('QUALITY.aniso=Math.min(8,caps.getMaxAnisotropy()); QUALITY.maxTex=Math.min(2048,caps.maxTextureSize);','QUALITY.aniso=1; QUALITY.maxTex=768; QUALITY.low=true;')
if 'warm' in v: s=s.replace("scene.background=new THREE.Color('#0d241b');","scene.background=new THREE.Color('#0d241b'); { const gl=renderer.getContext(), px=new Uint8Array(4), c0=new THREE.PerspectiveCamera(); performance.mark('w'); renderer.render(scene,c0); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); performance.measure('emptyctx','w'); }")
open(p,'w').write(s)
