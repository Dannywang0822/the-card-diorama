import sys
p='src/stage.js'; s=open('qa/v3/stage.bak').read(); v=sys.argv[1]
s=s.replace("start();\n  return true;","""{ const gl=renderer.getContext(), px=new Uint8Array(4); const M=(n,f)=>{ const t0=performance.now(); f(); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); performance.measure(n+' '+Math.round(performance.now()-t0),{start:t0}); }; place(camera,cam); camera.setViewOffset(vw,vh,cam.ox,cam.oy,vw,vh); const V='"""+v+"""';
  if (V.includes('pr1')){ renderer.setPixelRatio(1); renderer.setSize(vw,vh,false); }
  if (V.includes('noshadow')) renderer.shadowMap.enabled=false;
  if (V.includes('lambert')) scene.traverse(o=>{ if (o.material){ const f=m=>m.isMeshStandardMaterial?new THREE.MeshLambertMaterial({map:m.map,color:m.color,transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,side:m.side,emissive:m.emissive,alphaTest:m.alphaTest}):m; o.material=Array.isArray(o.material)?o.material.map(f):f(o.material); } });
  if (V.includes('basic')) scene.overrideMaterial=new THREE.MeshBasicMaterial({color:0x336644});
  M('first',()=>renderer.render(scene,camera)); M('second',()=>renderer.render(scene,camera)); M('third',()=>{camera.position.x+=1; camera.updateMatrixWorld(); renderer.render(scene,camera)}); }
  start();\n  return true;""")
open(p,'w').write(s)
