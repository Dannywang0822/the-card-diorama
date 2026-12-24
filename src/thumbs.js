// Oblique miniature of one hole for the drawer: limestone slab, felt top, real polygons. Cheap 2D, no WebGL.
import { decodeSea } from './terrain.js';
import { canvas, rng } from './textures.js';
const COL={ wood:'#1C3F2B', scrub:'#5A6436', rough:'#3A5F38', beach:'#D2C39C', fairway:'#5E8F55', water:'#1E5A66', tee:'#70A464', green:'#3B8A58', bunker:'#E3D8BC', path:'#B7A98A', building:'#8E5F50' };
const ORDER=['wood','scrub','rough','beach','fairway','water','tee','green','bunker','path','building'];
export function paintThumb(cv,hole){
  const W=cv.width,H=cv.height,g=cv.getContext('2d'); g.clearRect(0,0,W,H);
  const tw=200, th=Math.round(tw/0.68), top=canvas(tw,th), t=top.getContext('2d');
  const T=p=>[(p[0]+hole.halfW)/(2*hole.halfW)*tw,(p[1]+hole.halfL)/(2*hole.halfL)*th];
  t.fillStyle=hole.theme==='links'?'#6E7A45':hole.theme==='desert'?'#B79A6A':'#2F5435'; t.fillRect(0,0,tw,th);
  const r=rng(hole.key);
  for (let i=0;i<90;i++){ t.fillStyle=r()<0.5?'rgba(120,140,70,.18)':'rgba(10,35,25,.2)'; t.beginPath(); t.ellipse(r()*tw,r()*th,4+r()*16,3+r()*12,r(),0,6.3); t.fill(); }
  const feats=[...hole.features].sort((a,b)=>ORDER.indexOf(a.k)-ORDER.indexOf(b.k));
  const sea=decodeSea(hole.sea);
  let seaDone=false;
  const drawSea=()=>{ seaDone=true; if (!sea) return; const c=canvas(sea.w,sea.h), x=c.getContext('2d'), id=x.createImageData(sea.w,sea.h); for (let i=0;i<sea.a.length;i++) if (sea.a[i]) id.data.set([22,72,86,255],i*4); x.putImageData(id,0,0); t.drawImage(c,0,0,tw,th); };
  for (const f of feats){ if (!seaDone && ORDER.indexOf(f.k)>=ORDER.indexOf('bunker')) drawSea();
    t.beginPath(); for (const ring of f.r){ ring.forEach((p,i)=>{ const [x,y]=T(p); i?t.lineTo(x,y):t.moveTo(x,y); }); if (!f.open) t.closePath(); }
    if (f.open){ t.strokeStyle=COL[f.k]||'#999'; t.lineWidth=1.4; t.stroke(); } else { t.fillStyle=COL[f.k]||'#777'; t.fill('evenodd'); if (f.k==='bunker'){ t.strokeStyle='#27452C'; t.lineWidth=1; t.stroke(); } } }
  if (!seaDone) drawSea();
  const pin=T(hole.line[hole.line.length-1]); t.strokeStyle='#E8CF8E'; t.lineWidth=1.6; t.beginPath(); t.moveTo(pin[0],pin[1]); t.lineTo(pin[0],pin[1]-16); t.stroke(); t.fillStyle='#A83226'; t.beginPath(); t.moveTo(pin[0],pin[1]-16); t.lineTo(pin[0]+10,pin[1]-13); t.lineTo(pin[0],pin[1]-10); t.fill();
  // oblique slab: the far edge is narrower, strata show on the near face
  const margin=6, depth=H*0.09, y0=margin, y1=H-margin-depth, far=W*0.30, near=W*0.40, cx=W/2;
  g.fillStyle='rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(cx,y1+depth,near*1.08,depth*0.55,0,0,6.3); g.fill();
  const rows=56; for (let i=0;i<rows;i++){ const a=i/rows,b=(i+1)/rows, hw=far+(near-far)*a, yy=y0+(y1-y0)*a, hh=(y1-y0)*(b-a)+1; g.drawImage(top,0,a*th,tw,th/rows,cx-hw,yy,hw*2,hh); }
  ['#B49A70','#D3C3A0','#8E7150','#5A3A24'].forEach((c,i)=>{ g.fillStyle=c; g.fillRect(cx-near,y1+depth*i/4,near*2,depth/4+0.5); });
  if (!hole.q){ g.setLineDash([5,5]); g.strokeStyle='rgba(244,239,228,.7)'; g.strokeRect(cx-far,y0,far*2,y1-y0); g.setLineDash([]); }
}
