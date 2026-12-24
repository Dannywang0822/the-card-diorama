// The presentation pieces around a terrain: walnut plinth, brass plaque, compass, frost hood, flag, seal.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvas, tex, walnutCanvas, brushedBrass, frostTexture, drawSeal } from './textures.js';
import { HALF_L, HALF_W, BASE_Y } from './terrain.js';
import { t } from './i18n.js';

const SERIF='Georgia, "Songti SC", "Noto Serif SC", "Noto Serif CJK SC", serif';
let WAL, FROST;
export const walnutMat=(rx=1,ry=1,color=0xffffff)=>{ WAL ||= walnutCanvas(); return new THREE.MeshStandardMaterial({map:tex(WAL,[rx,ry]),color,roughness:0.55,metalness:0.02}); };
export const brassMat=()=>new THREE.MeshStandardMaterial({color:0xC5A25D,roughness:0.34,metalness:0.82});

export function makePlinth(){
  const g=new THREE.Group();
  const w=2*HALF_W+1.3, front=2.6, back=0.65, len=2*HALF_L+front+back;
  const box=new THREE.Mesh(new RoundedBoxGeometry(w,1.0,len,2,0.3),walnutMat(1.6,2.4));
  box.position.set(0,BASE_Y-0.5,(front-back)/2); box.castShadow=box.receiveShadow=true; g.add(box);
  // recessed brass hairline around the limestone block
  const bm=brassMat(); const strip=(x,z,a,b)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(a,0.05,b),bm); m.position.set(x,BASE_Y+0.015,z); g.add(m); };
  strip(0,HALF_L+0.18,2*HALF_W+0.42,0.07); strip(0,-HALF_L-0.18,2*HALF_W+0.42,0.07); strip(HALF_W+0.18,0,0.07,2*HALF_L+0.42); strip(-HALF_W-0.18,0,0.07,2*HALF_L+0.42);
  for (const x of [-w/2+0.34,w/2-0.34]) for (const z of [-HALF_L-back+0.34, HALF_L+front-0.34]){ const riv=new THREE.Mesh(new THREE.SphereGeometry(0.17,10,6,0,6.3,0,1.5),bm); riv.position.set(x,BASE_Y,z); g.add(riv); }
  // etched brass plaque on the front ledge
  const pc=canvas(1024,232), ptex=tex(pc);
  const plaque=new THREE.Mesh(new THREE.BoxGeometry(9.7,0.12,2.2),[bm,bm,new THREE.MeshBasicMaterial({map:ptex,color:0xe9e2d0}),bm,bm,bm]);
  plaque.position.set(-1.6,BASE_Y+0.07,HALF_L+1.42); g.add(plaque);
  // compass dial
  const cc=canvas(256,256), ctex=tex(cc);
  const dial=new THREE.Group(); dial.position.set(5.35,BASE_Y+0.02,HALF_L+1.42); g.add(dial);
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(1.18,1.24,0.22,32),bm); rim.position.y=0.08; dial.add(rim);
  const face=new THREE.Mesh(new THREE.CircleGeometry(1.04,32),new THREE.MeshBasicMaterial({map:ctex,color:0xeee8da})); face.rotation.x=-Math.PI/2; face.position.y=0.2; dial.add(face);
  g.userData.paint=(info)=>{
    const c=pc.getContext('2d'); brushedBrass(c,1024,232);
    c.strokeStyle='rgba(60,40,8,.75)'; c.lineWidth=3; c.strokeRect(14,14,996,204); c.lineWidth=1; c.strokeRect(22,22,980,188);
    for (const [x,y] of [[40,40],[984,40],[40,192],[984,192]]){ c.fillStyle='#6E5428'; c.beginPath(); c.arc(x,y,7,0,6.3); c.fill(); }
    const etch=(s,x,y,font,align,max)=>{ c.font=font; c.textAlign=align; c.textBaseline='alphabetic'; c.fillStyle='rgba(255,244,200,.7)'; c.fillText(s,x,y+2,max); c.fillStyle='#2E2008'; c.fillText(s,x,y,max); };
    etch(info.title,512,92,'700 72px '+SERIF,'center',880);
    etch(info.line,512,172,'700 62px '+SERIF,'center',900);
    ptex.needsUpdate=true;
    const d=cc.getContext('2d'); d.clearRect(0,0,256,256); d.fillStyle='#F1EADA'; d.beginPath(); d.arc(128,128,126,0,6.3); d.fill();
    d.save(); d.translate(128,128); d.strokeStyle='#8A6E36'; d.lineWidth=2; d.beginPath(); d.arc(0,0,112,0,6.3); d.stroke();
    for (let i=0;i<32;i++){ d.rotate(6.2832/32); d.beginPath(); d.moveTo(0,-112); d.lineTo(0,i%4===3?-92:-102); d.stroke(); }
    d.rotate(info.north); // radians clockwise on the dial
    d.fillStyle='#962820'; d.beginPath(); d.moveTo(0,-72); d.lineTo(17,0); d.lineTo(-17,0); d.fill();
    d.fillStyle='#17382A'; d.beginPath(); d.moveTo(0,72); d.lineTo(17,0); d.lineTo(-17,0); d.fill();
    d.fillStyle='#962820'; d.font='700 40px '+SERIF; d.textAlign='center'; d.textBaseline='middle'; d.fillText(t('compassN'),0,-88);
    d.restore(); ctex.needsUpdate=true;
  };
  return g;
}

/** frosted acrylic hood; depth grows from the far (green) end toward the tee */
export function makeHood(){
  FROST ||= frostTexture();
  const g=new THREE.Group(), body=new THREE.Group(); g.add(body);
  const h=2.2;
  const shell=new THREE.Mesh(new RoundedBoxGeometry(2*HALF_W+0.16,h,1,3,0.16),new THREE.MeshStandardMaterial({map:FROST,color:0xf2f7f4,transparent:true,opacity:0.8,roughness:0.28,metalness:0.05,depthWrite:false}));
  // RoundedBox radius is clamped by the unit depth, so scaling z keeps the bevel soft
  shell.position.y=h/2-0.22; shell.renderOrder=5; body.add(shell);
  const edges=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2*HALF_W+0.17,h+0.01,1.001)),new THREE.LineBasicMaterial({color:0xfffaf0,transparent:true,opacity:0.75}));
  edges.position.y=h/2-0.22; edges.renderOrder=6; body.add(edges);
  const lc=canvas(512,160), ltex=tex(lc);
  const label=new THREE.Mesh(new THREE.PlaneGeometry(7.2,2.25),new THREE.MeshBasicMaterial({map:ltex,transparent:true,depthWrite:false})); label.rotation.x=-Math.PI/2; label.position.y=h-0.2; label.renderOrder=7; g.add(label);
  g.userData.paint=()=>{ const c=lc.getContext('2d'); c.clearRect(0,0,512,160); c.strokeStyle='rgba(138,110,54,.85)'; c.lineWidth=3; c.strokeRect(56,30,400,100); c.lineWidth=1; c.strokeRect(64,38,384,84);
    c.fillStyle='rgba(23,56,42,.82)'; c.textAlign='center'; c.textBaseline='middle'; c.font='700 62px '+SERIF; c.fillText(t('fogLabel'),256,82,350); ltex.needsUpdate=true; };
  g.userData.set=(depth,opacity=1,slide=0,lift=0)=>{ body.scale.z=depth; g.position.set(0,lift,-slide); body.position.z=-HALF_L-0.08+depth/2; label.position.z=-HALF_L+Math.min(depth*0.5,depth-1.4);
    shell.material.opacity=0.8*opacity; edges.material.opacity=0.75*opacity; label.material.opacity=opacity; g.visible=opacity>0.01; g.userData.depth=depth; };
  return g;
}

export function makeFlag(){
  const g=new THREE.Group(), bm=brassMat();
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.028,0.028,1.5,6),bm); pole.position.y=0.75; pole.castShadow=true; g.add(pole);
  const knob=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,6),bm); knob.position.y=1.52; g.add(knob);
  const fg=new THREE.PlaneGeometry(0.72,0.42,8,1); fg.translate(0.36,0,0);
  const p=fg.attributes.position; for (let i=0;i<p.count;i++){ const u=p.getX(i)/0.72; p.setY(i,p.getY(i)*(1-u*0.85)); }
  const base=Float32Array.from(p.array);
  const flag=new THREE.Mesh(fg,new THREE.MeshLambertMaterial({color:0x962820,side:THREE.DoubleSide,emissive:0x2a0805})); flag.position.y=1.26; flag.castShadow=true; g.add(flag);
  const cup=new THREE.Mesh(new THREE.CircleGeometry(0.11,14),new THREE.MeshBasicMaterial({color:0x0c140f})); cup.rotation.x=-Math.PI/2; cup.position.y=0.012; g.add(cup);
  g.userData.wave=(time,wind)=>{ for (let i=0;i<p.count;i++){ const u=base[i*3]/0.72; p.setZ(i,Math.sin(time*6-u*7)*0.09*u*Math.min(1.4,0.4+wind/12)); } p.needsUpdate=true; };
  return g;
}

export function makeSealDisc(){
  const c=canvas(256,256), tx=tex(c);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(4.6,4.6),new THREE.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false}));
  m.rotation.x=-Math.PI/2; m.renderOrder=9; m.userData.paint=(top,main,seed)=>{ const g=c.getContext('2d'); g.clearRect(0,0,256,256); drawSeal(g,128,126,104,top,main,seed); tx.needsUpdate=true; };
  return m;
}

/** walnut collector drawer with velvet compartments */
export function makeDrawer(slots, cellW, cellL){
  const g=new THREE.Group();
  const xs=slots.map(s=>s.x), zs=slots.map(s=>s.z);
  const minX=Math.min(...xs)-cellW/2, maxX=Math.max(...xs)+cellW/2, minZ=Math.min(...zs)-cellL/2, maxZ=Math.max(...zs)+cellL/2;
  const W=maxX-minX, L=maxZ-minZ, cx=(minX+maxX)/2, cz=(minZ+maxZ)/2;
  const box=(w,h,l,mat,x,y,z,rad=0.22)=>{ const m=new THREE.Mesh(new RoundedBoxGeometry(w,h,l,2,rad),mat); m.position.set(x,y,z); m.castShadow=m.receiveShadow=true; g.add(m); return m; };
  box(W+2.6,1.1,L+2.6,walnutMat(3,3,0xc9c2bd),cx,BASE_Y-0.6,cz,0.35);
  const vel=new THREE.MeshLambertMaterial({color:0x0E2C20});
  for (const s of slots) box(cellW-0.25,0.16,cellL-0.25,vel,s.x,BASE_Y-0.03,s.z,0.06);
  const rimH=1.15, wm=walnutMat(0.3,3), wm2=walnutMat(3,0.3);
  box(1.3,rimH,L+2.6,wm,minX-0.65,BASE_Y+rimH/2-0.1,cz); box(1.3,rimH,L+2.6,wm,maxX+0.65,BASE_Y+rimH/2-0.1,cz);
  box(W+0.2,rimH,1.3,wm2,cx,BASE_Y+rimH/2-0.1,minZ-0.65); box(W+0.2,rimH,1.3,wm2,cx,BASE_Y+rimH/2-0.1,maxZ+0.65);
  for (const x of new Set(xs)) if (x+cellW/2<maxX-0.1) box(0.34,0.8,L,wm,x+cellW/2,BASE_Y+0.3,cz,0.1);
  for (const z of new Set(zs)) if (z+cellL/2<maxZ-0.1) box(W,0.8,0.34,wm2,cx,BASE_Y+0.3,z+cellL/2,0.1);
  const bm=brassMat();
  for (const x of [minX-0.65,maxX+0.65]) for (const z of [minZ-0.65,maxZ+0.65]){ const r=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.48,0.22,16),bm); r.position.set(x,BASE_Y+rimH-0.08,z); g.add(r); }
  g.userData.bounds={minX:minX-1.3,maxX:maxX+1.3,minZ:minZ-1.3,maxZ:maxZ+1.3};
  return g;
}
