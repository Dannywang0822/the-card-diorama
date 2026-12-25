// Procedural canvas textures: felt, walnut, limestone strata, brass, frost, wax.
import * as THREE from 'three';
export function rng(seed){ let h=2166136261; for (const c of String(seed)) { h^=c.charCodeAt(0); h=Math.imul(h,16777619); }
  let a=h>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
// v6: keep procedural 2D canvases on the CPU raster path. GPU-accelerated 2D canvases made the
// software-GL startup stall ~1.8 s in a deferred readback (CanvasRenderingContext2D::FinalizeFrame).
try{ for (const P of [typeof HTMLCanvasElement!=='undefined'&&HTMLCanvasElement.prototype, typeof OffscreenCanvas!=='undefined'&&OffscreenCanvas.prototype]) { if(!P) continue; const o=P.getContext; P.getContext=function(type,attrs){ return type==='2d'&&!(attrs&&'willReadFrequently' in attrs) ? o.call(this,type,{...attrs,willReadFrequently:true}) : o.call(this,type,attrs); }; } }catch{} // __wrf
export function canvas(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
/** sharpness budget, set once by the stage from the GPU limits */
export const QUALITY={ aniso:8, maxTex:2048, low:false, soft:false };
export function tex(c, repeat){ const x=new THREE.CanvasTexture(c); x.colorSpace=THREE.SRGBColorSpace; x.anisotropy=QUALITY.aniso;
  if (repeat){ x.wrapS=x.wrapT=THREE.RepeatWrapping; x.repeat.set(repeat[0],repeat[1]); } return x; }
/** short random fibres = wool felt */
export function fibres(g,w,h,n,r,light='rgba(255,250,225,.07)',dark='rgba(0,0,0,.10)'){
  g.lineWidth=1;
  for (const col of [light,dark]){ g.strokeStyle=col; g.beginPath();
    for (let i=0;i<n;i++){ const x=r()*w,y=r()*h,a=r()*6.283,l=1.5+r()*3; g.moveTo(x,y); g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l); }
    g.stroke(); }
}
let _felt;
export function feltTile(){ if (_felt) return _felt; const c=canvas(256,256), g=c.getContext('2d'), r=rng('felt');
  g.fillStyle='#808080'; g.fillRect(0,0,256,256); fibres(g,256,256,2600,r,'rgba(255,255,255,.22)','rgba(0,0,0,.24)'); return (_felt=c); }
export function tableTexture(){ const c=canvas(1024,1024), g=c.getContext('2d'), r=rng('table');
  g.fillStyle='#17382A'; g.fillRect(0,0,1024,1024);
  const v=g.createRadialGradient(512,470,40,512,512,620); v.addColorStop(0,'rgba(120,150,105,.34)'); v.addColorStop(.5,'rgba(23,56,42,0)'); v.addColorStop(1,'rgba(3,14,10,.72)');
  g.fillStyle=v; g.fillRect(0,0,1024,1024); fibres(g,1024,1024,16000,r,'rgba(220,230,190,.05)','rgba(0,0,0,.14)');
  for (let i=0;i<260;i++){ g.fillStyle='rgba(230,205,150,'+(0.04+r()*0.08)+')'; g.fillRect(r()*1024,r()*1024,1.4,1.4); }
  return tex(c); }
let _wal;
export function walnutCanvas(){ if (_wal) return _wal; const c=canvas(512,512), g=c.getContext('2d'), r=rng('walnut');
  g.fillStyle='#4A2E1C'; g.fillRect(0,0,512,512);
  for (let i=0;i<170;i++){ const x=r()*512, w=1+r()*7, amp=3+r()*14, ph=r()*6, f=0.008+r()*0.012;
    g.strokeStyle = r()<0.55 ? 'rgba(24,12,5,'+(0.14+r()*0.3)+')' : 'rgba(168,112,66,'+(0.08+r()*0.18)+')'; g.lineWidth=w; g.beginPath();
    for (let y=-10;y<=522;y+=14){ const xx=x+Math.sin(y*f+ph)*amp+Math.sin(y*0.05+ph*2)*2; y<0?g.moveTo(xx,y):g.lineTo(xx,y); } g.stroke(); }
  for (let i=0;i<5;i++){ const x=r()*512,y=r()*512; for (let k=1;k<7;k++){ g.strokeStyle='rgba(22,10,4,'+(0.28-k*0.03)+')'; g.lineWidth=2; g.beginPath(); g.ellipse(x,y,k*3,k*9,0.1,0,6.3); g.stroke(); } }
  fibres(g,512,512,4200,r,'rgba(255,215,170,.06)','rgba(0,0,0,.16)'); return (_wal=c); }
export function strataTexture(){ const c=canvas(512,256), g=c.getContext('2d'), r=rng('strata');
  const bands=[[0,.07,'#3B2C1C'],[.07,.16,'#6E5434'],[.16,.3,'#B49A70'],[.3,.42,'#D3C3A0'],[.42,.5,'#A8895F'],[.5,.66,'#CBB68E'],[.66,.74,'#8E7150'],[.74,.9,'#BFAE8C'],[.9,1,'#7A6248']];
  for (const [a,b,col] of bands){ g.fillStyle=col; g.beginPath(); g.moveTo(0,a*256);
    for (let x=0;x<=512;x+=16) g.lineTo(x,a*256+Math.sin(x*0.0245+a*20)*4+(r()-.5)*2);
    g.lineTo(512,256); g.lineTo(0,256); g.closePath(); g.fill(); }
  for (let i=0;i<2400;i++){ g.fillStyle=r()<0.5?'rgba(60,40,22,'+(r()*0.35)+')':'rgba(255,244,215,'+(r()*0.4)+')'; const s=r()<0.04?4+r()*4:1+r()*2; g.beginPath(); g.ellipse(r()*512,20+r()*236,s,s*0.6,r(),0,6.3); g.fill(); }
  g.strokeStyle='rgba(70,48,28,.35)'; g.lineWidth=1; for (let i=0;i<70;i++){ let x=r()*512,y=30+r()*220; g.beginPath(); g.moveTo(x,y); g.lineTo(x+10+r()*40,y+(r()-.5)*5); g.stroke(); }
  return tex(c,[1,1]); }
export function brushedBrass(g,w,h,seed='brass'){ const r=rng(seed);
  const gr=g.createLinearGradient(0,0,w,h); gr.addColorStop(0,'#E2C585'); gr.addColorStop(.35,'#B89550'); gr.addColorStop(.6,'#D9BC7A'); gr.addColorStop(1,'#9C7B3D');
  g.fillStyle=gr; g.fillRect(0,0,w,h);
  for (let i=0;i<h*5;i++){ g.strokeStyle=r()<0.5?'rgba(255,245,205,'+(r()*0.2)+')':'rgba(80,55,15,'+(r()*0.16)+')'; const y=r()*h,x=r()*w; g.beginPath(); g.moveTo(x,y); g.lineTo(x+20+r()*w*0.4,y); g.stroke(); }
}
export function frostTexture(){ const c=canvas(1024,1024), g=c.getContext('2d'), r=rng('frost');
  g.fillStyle='#E6F1ED'; g.fillRect(0,0,1024,1024);
  // fine acid-etched grain and two clean diagonal reflections
  for (let i=0;i<26000;i++){ g.fillStyle=r()<0.55?'rgba(255,255,255,'+(0.35+r()*0.5)+')':'rgba(96,132,124,'+(0.1+r()*0.18)+')'; const s=0.8+r()*1.4; g.fillRect(r()*1024,r()*1024,s,s); }
  const gr=g.createLinearGradient(0,0,1024,700); for (const [p,a] of [[0,0],[0.22,0],[0.27,0.75],[0.33,0],[0.56,0],[0.585,0.45],[0.61,0],[1,0]]) gr.addColorStop(p,'rgba(255,255,255,'+a+')');
  g.fillStyle=gr; g.fillRect(0,0,1024,1024);
  return tex(c,[1,1]); }
/** irregular vermilion wax seal with embossed text */
export function drawSeal(g,cx,cy,R,top,main,seed='seal'){
  const r=rng(seed); const pts=[]; const N=38;
  for (let i=0;i<N;i++){ const a=i/N*6.2832, k=R*(1.02+Math.sin(a*3+r()*2)*0.035+(r()-.5)*0.09); pts.push([cx+Math.cos(a)*k, cy+Math.sin(a)*k]); }
  const path=()=>{ g.beginPath(); g.moveTo((pts[0][0]+pts[N-1][0])/2,(pts[0][1]+pts[N-1][1])/2); for (let i=0;i<N;i++){ const p=pts[i], q=pts[(i+1)%N]; g.quadraticCurveTo(p[0],p[1],(p[0]+q[0])/2,(p[1]+q[1])/2);} g.closePath(); };
  g.save(); g.shadowColor='rgba(30,4,2,.45)'; g.shadowBlur=R*0.14; g.shadowOffsetY=R*0.07;
  const gr=g.createRadialGradient(cx-R*.35,cy-R*.4,R*.05,cx,cy,R*1.15); gr.addColorStop(0,'#CC4E3A'); gr.addColorStop(.46,'#98271F'); gr.addColorStop(1,'#5A120D');
  path(); g.fillStyle=gr; g.fill(); g.restore();
  const ring=(rr,col,w,dy)=>{ g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.arc(cx,cy+dy,rr,0,6.2832); g.stroke(); };
  ring(R*.74,'rgba(60,8,4,.6)',R*.06,R*.02); ring(R*.74,'rgba(255,190,160,.42)',R*.028,-R*.012); g.save(); g.strokeStyle='rgba(255,212,188,.26)'; g.lineWidth=R*.05; g.lineCap='round'; g.beginPath(); g.arc(cx,cy,R*.88,Math.PI*1.08,Math.PI*1.58); g.stroke(); g.restore(); ring(R*.64,'rgba(60,8,4,.35)',R*.02,0);
  g.textAlign='center'; g.textBaseline='middle';
  const emboss=(s,y,size)=>{ g.font='700 '+size+'px Georgia, "Songti SC", "Noto Serif SC", "Noto Serif CJK SC", serif'; g.fillStyle='rgba(50,5,2,.7)'; g.fillText(s,cx,y+R*.028,R*1.15); g.fillStyle='#F2B49E'; g.fillText(s,cx,y,R*1.15); };
  emboss(main,cy+R*.1,R*(main.length>2?.48:.66)); emboss(top,cy-R*.4,R*.15); emboss('· UNVEIL 18 ·',cy+R*.52,R*.11);
}
