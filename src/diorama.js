// The presentation pieces around a terrain: walnut plinth, brass plaque, compass, flag, seal.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvas, tex, walnutCanvas, brushedBrass, drawSeal } from './textures.js';
import { HALF_L, HALF_W, BASE_Y } from './terrain.js';
import { t } from './i18n.js';

const SERIF='Georgia, "Songti SC", "Noto Serif SC", "Noto Serif CJK SC", serif';
let WAL;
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
  const pc=canvas(2048,464), ptex=tex(pc);
  const plaque=new THREE.Mesh(new THREE.BoxGeometry(9.7,0.12,2.2),[bm,bm,new THREE.MeshBasicMaterial({map:ptex,color:0xe9e2d0}),bm,bm,bm]);
  plaque.position.set(-1.6,BASE_Y+0.07,HALF_L+1.42); g.add(plaque);
  // compass dial
  const cc=canvas(512,512), ctex=tex(cc);
  const dial=new THREE.Group(); dial.position.set(5.35,BASE_Y+0.02,HALF_L+1.42); g.add(dial);
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(1.18,1.24,0.22,32),bm); rim.position.y=0.08; dial.add(rim);
  const face=new THREE.Mesh(new THREE.CircleGeometry(1.04,32),new THREE.MeshBasicMaterial({map:ctex,color:0xeee8da})); face.rotation.x=-Math.PI/2; face.position.y=0.2; dial.add(face);
  g.userData.paint=(info)=>{
    const c=pc.getContext('2d'); c.setTransform(2,0,0,2,0,0); brushedBrass(c,1024,232);
    c.strokeStyle='rgba(60,40,8,.75)'; c.lineWidth=3; c.strokeRect(14,14,996,204); c.lineWidth=1; c.strokeRect(22,22,980,188);
    for (const [x,y] of [[40,40],[984,40],[40,192],[984,192]]){ c.fillStyle='#6E5428'; c.beginPath(); c.arc(x,y,7,0,6.3); c.fill(); }
    const etch=(s,x,y,font,align,max)=>{ c.font=font; c.textAlign=align; c.textBaseline='alphabetic'; c.fillStyle='rgba(255,244,200,.7)'; c.fillText(s,x,y+2,max); c.fillStyle='#2E2008'; c.fillText(s,x,y,max); };
    etch(info.title,512,92,'700 72px '+SERIF,'center',880);
    etch(info.line,512,172,'700 62px '+SERIF,'center',900);
    ptex.needsUpdate=true;
    const d=cc.getContext('2d'); d.setTransform(2,0,0,2,0,0); d.clearRect(0,0,256,256); d.fillStyle='#F1EADA'; d.beginPath(); d.arc(128,128,126,0,6.3); d.fill();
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

