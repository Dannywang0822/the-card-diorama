// Turns one baked hole (real OSM polygons, local metres) into a sculpted 3D model slab.
import * as THREE from 'three';
import { canvas, tex, rng, fibres, feltTile, strataTexture, QUALITY } from './textures.js';

export const HALF_L = 10, HALF_W = 6.8, BASE_Y = -1.7, SEA_Y = -0.78, POND_Y = -0.12;
let STRATA;

export function decodeSea(sea){ if (!sea) return null; const a=new Uint8Array(sea.w*sea.h); let i=0,v=0; for (const n of sea.rle){ a.fill(v,i,i+n); i+=n; v^=1; } return {w:sea.w,h:sea.h,a}; }

const BB=new WeakMap();
function bbox(rings){ let b=BB.get(rings); if (!b){ b=[1e9,1e9,-1e9,-1e9]; for (const r of rings) for (const [x,z] of r){ if (x<b[0]) b[0]=x; if (z<b[1]) b[1]=z; if (x>b[2]) b[2]=x; if (z>b[3]) b[3]=z; } BB.set(rings,b); } return b; }
function pointInRings(rings,x,z){ const bb=bbox(rings); if (x<bb[0]||x>bb[2]||z<bb[1]||z>bb[3]) return false; let inside=false; for (const r of rings){ for (let i=0,j=r.length-1;i<r.length;j=i++){ const [xi,zi]=r[i],[xj,zj]=r[j]; if ((zi>z)!==(zj>z) && x<(xj-xi)*(z-zi)/(zj-zi)+xi) inside=!inside; } } return inside; }

/** game-rule lie lookup in real metres */
export function makeLie(hole){
  const sea=decodeSea(hole.sea), by={}; for (const f of hole.features) if (!f.open) (by[f.k]||=[]).push(f);
  const inK=(k,x,z)=>(by[k]||[]).some(f=>pointInRings(f.r,x,z));
  const paths=hole.features.filter(f=>f.k==='path' && f.open);
  const nearPath=(x,z)=>paths.some(f=>f.r[0].some((p,i,a)=>{ if(!i) return false; const [ax,az]=a[i-1],dx=p[0]-ax,dz=p[1]-az,L=dx*dx+dz*dz||1,u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/L)); return Math.hypot(x-ax-u*dx,z-az-u*dz)<2.2; }));
  return (x,z)=>{
    // v7: only this hole's own green is a green; neighbouring holes' greens inside the model play as mown turf
    if ((by.green||[]).some(f=>f.main&&pointInRings(f.r,x,z))) return 'green';
    if (inK('bunker',x,z)) return 'bunker';
    if (sea){ const i=Math.floor((x+hole.halfW)/(2*hole.halfW)*sea.w), j=Math.floor((z+hole.halfL)/(2*hole.halfL)*sea.h); if (i>=0&&j>=0&&i<sea.w&&j<sea.h && sea.a[j*sea.w+i]) return 'water'; }
    if (inK('tee',x,z)) return 'tee';
    if (inK('water',x,z)) return 'water';
    if (inK('building',x,z)) return 'building';
    if (nearPath(x,z)) return 'path';
    if (inK('fairway',x,z)||inK('green',x,z)) return 'fairway';
    if (inK('wood',x,z)||inK('scrub',x,z)) return 'wood';
    return 'rough';
  };
}

function trace(g,f,T){ g.beginPath(); for (const r of f.r){ r.forEach((p,i)=>{ const [x,y]=T(p); i?g.lineTo(x,y):g.moveTo(x,y); }); if (!f.open) g.closePath(); } }

function blur(src,w,h,r,passes=2){ let a=Float32Array.from(src), b=new Float32Array(w*h);
  for (let p=0;p<passes;p++){
    for (let y=0;y<h;y++){ let s=0; for (let x=-r;x<=r;x++) s+=a[y*w+Math.min(w-1,Math.max(0,x))]; for (let x=0;x<w;x++){ b[y*w+x]=s/(2*r+1); s+=a[y*w+Math.min(w-1,x+r+1)]-a[y*w+Math.max(0,x-r)]; } }
    for (let x=0;x<w;x++){ let s=0; for (let y=-r;y<=r;y++) s+=b[Math.min(h-1,Math.max(0,y))*w+x]; for (let y=0;y<h;y++){ a[y*w+x]=s/(2*r+1); s+=b[Math.min(h-1,y+r+1)*w+x]-b[Math.max(0,y-r)*w+x]; } }
  } return a; }

export function buildTerrain(hole, hi){
  const s = HALF_L / hole.halfL;                         // world units per metre
  const th = hi?Math.min(QUALITY.maxTex,QUALITY.low?1280:QUALITY.desktop?2048:1536):500, tw = Math.round(th*HALF_W/HALF_L), px = tw/(2*HALF_W);  // texture pixels per world unit
  const T = p => [(p[0]+hole.halfW)/(2*hole.halfW)*tw, (p[1]+hole.halfL)/(2*hole.halfL)*th];
  const r = rng(hole.key+(hi?'h':'l'));
  const by = {}; for (const f of hole.features) (by[f.k]||=[]).push(f);
  const nx = hi?112:72, nz = hi?164:106;
  // ---------- class masks (for both height field and paint) ----------
  const sea = decodeSea(hole.sea);
  let seaCv=null; if (sea){ seaCv=canvas(sea.w,sea.h); const g=seaCv.getContext('2d'), id=g.createImageData(sea.w,sea.h); for (let i=0;i<sea.a.length;i++){ id.data[i*4+3]=sea.a[i]*255; id.data[i*4]=255; } g.putImageData(id,0,0); }
  // smooth the OSM coastline raster into a crisp curve: bilinear upsample, then a narrow threshold
  if (seaCv){ const w=Math.round(tw/2), h=Math.round(th/2), c=canvas(w,h), g=c.getContext('2d',{willReadFrequently:true});
    g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high'; g.drawImage(seaCv,0,0,w,h);
    const id=g.getImageData(0,0,w,h), d=id.data; for (let i=3;i<d.length;i+=4) d[i]=Math.max(0,Math.min(255,(d[i]-128)*5+128)); g.putImageData(id,0,0); seaCv=c; }
  const maskOf = (list, isSea) => { const c=canvas(nx,nz), g=c.getContext('2d',{willReadFrequently:true});
    if (isSea){ if (seaCv) g.drawImage(seaCv,0,0,nx,nz); }
    else { const Tm=p=>[(p[0]+hole.halfW)/(2*hole.halfW)*nx,(p[1]+hole.halfL)/(2*hole.halfL)*nz]; g.fillStyle='#fff';
      for (const f of list||[]) if (!f.open){ trace(g,f,Tm); g.fill('evenodd'); } }
    const d=g.getImageData(0,0,nx,nz).data, a=new Float32Array(nx*nz); for (let i=0;i<a.length;i++) a[i]=d[i*4+3]/255; return a; };
  const M = { fairway:maskOf(by.fairway), green:maskOf(by.green), tee:maskOf(by.tee), bunker:maskOf(by.bunker), water:maskOf(by.water), wood:maskOf([...(by.wood||[]),...(by.scrub||[])]), building:maskOf(by.building), sea:maskOf(null,true) };
  // island greens / bunkers / tees inside a pond stay dry
  for (let i=0;i<nx*nz;i++){ const dry=Math.max(M.green[i],M.bunker[i],M.tee[i]); if (dry>0.4) M.water[i]=0; }
  const R = hi?2:1;
  const bG=blur(M.green,nx,nz,R+1), bT=blur(M.tee,nx,nz,R), bB=blur(M.bunker,nx,nz,hi?1:1,hi?2:1), bB2=blur(M.bunker,nx,nz,hi?4:2), bW=blur(M.water,nx,nz,hi?1:1,1), bW2=blur(M.water,nx,nz,hi?7:4), bS=blur(M.sea,nx,nz,hi?1:1,2), bS2=blur(M.sea,nx,nz,hi?7:4);
  const hill=(x,z)=>Math.sin(x*0.55+1.3)*Math.cos(z*0.41+0.4)*0.09+Math.sin(x*1.3-z*0.9)*0.035+Math.sin(z*1.7+x*0.3)*0.018;
  const H = new Float32Array(nx*nz);
  for (let j=0;j<nz;j++) for (let i=0;i<nx;i++){ const k=j*nx+i, x=(i/(nx-1)-.5)*2*HALF_W, z=(j/(nz-1)-.5)*2*HALF_L;
    const land=1-Math.min(1,bW2[k]*2.2+bS2[k]*2);
    let y = hill(x,z)*Math.max(0,land) + bG[k]*0.13 + bT[k]*0.07;
    y += Math.max(0,bB2[k]-bB[k])*0.12 - bB[k]*0.27;
    y -= Math.min(1,bW[k]*1.6)*0.42;
    const sm=Math.min(1,Math.max(0,(bS[k]-0.15)*1.5)); if (sm>0) y = y*(1-sm) + (-1.3)*sm + (sm<0.95?(r()-.5)*0.22:0);
    H[k]=y; }
  const el=hole.elev||{mid:0,green:0,gx:0,gz:0};
  const zt=hole.line[0][1], zg=hole.line[hole.line.length-1][1], xg=hole.line[hole.line.length-1][0];
  const EX=2.2, clampU=v=>Math.max(-0.9,Math.min(0.9,v));
  const macro=(x,z)=>{ const zm=z/s, u=Math.max(0,Math.min(1,(zm-zt)/((zg-zt)||-1))); const m=u<0.5?el.mid*u*2:el.mid+(el.green-el.mid)*(u-0.5)*2;
    const d=Math.hypot(x/s-xg,zm-zg), w=Math.max(0,1-d/45); return clampU(m*s*EX) + clampU((el.gx*(x/s-xg)+el.gz*(zm-zg))*s*EX)*w; };
  const M0=new Float32Array(nx*nz); let lowest=0;
  for (let j=0;j<nz;j++) for (let i=0;i<nx;i++){ const v=macro((i/(nx-1)-.5)*2*HALF_W,(j/(nz-1)-.5)*2*HALF_L); M0[j*nx+i]=v; lowest=Math.min(lowest,v); }
  const lift=-lowest*(sea?1:0.6);   // keep land above a flat sea and inside the plinth
  for (let j=0;j<nz;j++) for (let i=0;i<nx;i++){ const k=j*nx+i; const wet=sea?Math.min(1,Math.max(0,(bS[k]-0.15)*1.5)):0; H[k]+=(M0[k]+lift)*(1-wet); }
  const sample=(arr,x,z)=>{ const fx=Math.min(nx-1.001,Math.max(0,(x/HALF_W+1)/2*(nx-1))), fz=Math.min(nz-1.001,Math.max(0,(z/HALF_L+1)/2*(nz-1))); const i=fx|0,j=fz|0,u=fx-i,v=fz-j;
    return arr[j*nx+i]*(1-u)*(1-v)+arr[j*nx+i+1]*u*(1-v)+arr[(j+1)*nx+i]*(1-u)*v+arr[(j+1)*nx+i+1]*u*v; };
  const heightAt=(x,z)=>sample(H,x,z);                    // world coords

  // ---------- painted albedo ----------
  const cv=canvas(tw,th), g=cv.getContext('2d',{willReadFrequently:true});
  const linksy = hole.theme==='links';
  g.fillStyle = linksy?'#6E7A45':hole.theme==='desert'?'#A98D62':'#2F5435'; g.fillRect(0,0,tw,th);
  for (let i=0;i<(hi?900:300);i++){ const x=r()*tw,y=r()*th,rad=(0.15+r()*0.7)*px; const gr=g.createRadialGradient(x,y,0,x,y,rad);
    const col = linksy ? (r()<0.5?'178,156,92':'74,92,52') : (r()<0.5?'94,122,62':'22,56,40'); gr.addColorStop(0,'rgba('+col+',.34)'); gr.addColorStop(1,'rgba('+col+',0)'); g.fillStyle=gr; g.fillRect(x-rad,y-rad,rad*2,rad*2); }
  const fill=(list,style,opts={})=>{ for (const f of list||[]){ if (f.open) continue; trace(g,f,T);
      if (opts.fringe){ g.lineJoin='round'; g.strokeStyle=opts.fringe; g.lineWidth=(opts.fw||0.22)*px; g.stroke(); }
      g.fillStyle=style; g.fill('evenodd'); } };
  const clipped=(f,fn)=>{ g.save(); trace(g,f,T); g.clip('evenodd'); fn(); g.restore(); };
  fill(by.wood,'rgba(18,48,30,.75)'); fill(by.scrub,'rgba(52,72,34,.8)'); fill(by.rough, linksy?'#77824A':'#3A6039'); fill(by.beach,'#D2C39C');
  // fairway: diagonal mowing stripes
  const stripes=(f,a,b,w,ang)=>clipped(f,()=>{ g.translate(tw/2,th/2); g.rotate(ang); const d=Math.hypot(tw,th); for (let x=-d/2,i=0;x<d/2;x+=w,i++){ g.fillStyle=i%2?a:b; g.fillRect(x,-d/2,w+1,d); } });
  fill(by.fairway,'#4B7A4A',{fringe:linksy?'#566B3C':'#3E693F',fw:0.24});
  for (const f of by.fairway||[]) stripes(f, linksy?'#63874A':'#54854F', linksy?'#54753F':'#416F42', 0.62*px, -0.62);
  fill(by.tee,'#5A8C55',{fringe:'#2E5233',fw:0.12}); for (const f of by.tee||[]) stripes(f,'#649659','#4F8250',0.2*px,0);
  // green: velvet putting surface with fine cross cut
  fill(by.green,'#2F6E47',{fringe:'#5C9358',fw:0.34});
  for (const f of by.green||[]){ stripes(f,'#35784D','#2A6541',0.24*px,0.55); clipped(f,()=>{ const d=Math.hypot(tw,th); g.translate(tw/2,th/2); g.rotate(-1.0); g.fillStyle='rgba(255,245,200,.045)'; for (let x=-d/2;x<d/2;x+=0.48*px) g.fillRect(x,-d/2,0.24*px,d); }); }
  // water bed and shore
  for (const f of by.water||[]){ trace(g,f,T); g.lineJoin='round'; g.strokeStyle='#8E7B55'; g.lineWidth=0.3*px; g.stroke(); g.fillStyle='#14454C'; g.fill('evenodd'); }
  fill(by.green,'#2F6E47',{fringe:'#8E7B55',fw:0.14}); for (const f of by.green||[]) stripes(f,'#35784D','#2A6541',0.24*px,0.55); fill(by.tee,'#5A8C55');
  if (seaCv){ // sandstone shore band + deep sea bed, written per pixel (no compositing: GPU canvases disagree on source-in)
    const read=(d)=>{ const c=canvas(tw,th), x=c.getContext('2d',{willReadFrequently:true}); if (d) for (let a=0;a<16;a++) x.drawImage(seaCv,Math.cos(a/16*6.283)*d,Math.sin(a/16*6.283)*d,tw,th); else x.drawImage(seaCv,0,0,tw,th); return x.getImageData(0,0,tw,th).data; };
    const shore=read(0.34*px), core=read(0), img=g.getImageData(0,0,tw,th), q=img.data;
    for (let i=0;i<q.length;i+=4){ if (shore[i+3]<8) continue; const n=r(), a=shore[i+3]/255, c=core[i+3]/255;
      const sh=n<0.12?[84,66,48]:n>0.9?[188,170,136]:[139,117,88];
      for (let k=0;k<3;k++){ const v=q[i+k]*(1-a)+sh[k]*a; q[i+k]=v*(1-c)+[18,65,75][k]*c; } }
    g.putImageData(img,0,0); }
  // bunkers: pale sand bowls with raked grooves and a shaded lip
  for (const f of by.bunker||[]){
    trace(g,f,T); g.lineJoin='round'; g.strokeStyle=linksy?'#4C4A2C':'#27452C'; g.lineWidth=0.17*px; g.stroke(); g.fillStyle='#DDD2B6'; g.fill('evenodd');
    const ring=f.r[0], cx=ring.reduce((a,p)=>a+p[0],0)/ring.length, cz=ring.reduce((a,p)=>a+p[1],0)/ring.length, [ux,uy]=T([cx,cz]);
    clipped(f,()=>{ g.lineWidth=Math.max(1,0.028*px); for (let rr=0.1*px, i=0; rr<3.2*px; rr+=0.11*px, i++){ g.strokeStyle=i%2?'rgba(160,138,96,.55)':'rgba(255,250,232,.6)'; g.beginPath(); g.ellipse(ux+0.9*px,uy+1.1*px,rr+px,rr+px*0.8,0.4,0,6.3); g.stroke(); }
      trace(g,f,T); g.strokeStyle='rgba(120,94,52,.5)'; g.lineWidth=0.14*px; g.stroke();
      g.shadowColor='rgba(70,48,20,.75)'; g.shadowBlur=0.2*px; g.shadowOffsetY=0.13*px; g.strokeStyle='#C8B996'; g.lineWidth=0.07*px; g.stroke(); });
  }
  // paths and roads
  for (const f of by.path||[]){ trace(g,f,T); g.lineCap='round'; g.lineJoin='round'; g.strokeStyle='rgba(30,30,20,.35)'; g.lineWidth=Math.max(2,2.6*s*px); g.stroke(); g.strokeStyle=linksy?'#9A968A':'#B7A98A'; g.lineWidth=Math.max(1.2,1.9*s*px); g.stroke(); }
  for (const f of by.building||[]){ trace(g,f,T); g.fillStyle='#8D8069'; g.fill('evenodd'); }
  // wool felt grain over everything
  g.globalCompositeOperation='overlay'; g.fillStyle=g.createPattern(feltTile(),'repeat'); g.globalAlpha=0.55; g.fillRect(0,0,tw,th); g.globalAlpha=1; g.globalCompositeOperation='source-over';
  fibres(g,tw,th,hi?16000:1400,r,'rgba(255,248,215,.07)','rgba(0,0,0,.09)');

  // ---------- meshes ----------
  const group=new THREE.Group();
  const geo=new THREE.PlaneGeometry(2*HALF_W,2*HALF_L,nx-1,nz-1); geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position; for (let k=0;k<pos.count;k++) pos.setY(k,H[k]); geo.computeVertexNormals();
  const ground=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:tex(cv)})); ground.receiveShadow=true; ground.castShadow=true; group.add(ground);
  // layered limestone cross-section
  STRATA ||= strataTexture();
  const side=(idx,uLen)=>{ const p=[],uv=[],ix=[], wp=[], wix=[]; idx.forEach((k,n)=>{ const x=pos.getX(k), y=pos.getY(k), z=pos.getZ(k), u=n/(idx.length-1)*uLen;
        p.push(x,y,z, x,BASE_Y,z); uv.push(u,(y-BASE_Y)/(0.25-BASE_Y), u,0);
        wp.push(x,Math.max(y,SEA_Y),z, x,y,z);
        if (n){ const b=(n-1)*2; ix.push(b,b+1,b+2, b+2,b+1,b+3); if (pos.getY(idx[n-1])<SEA_Y||y<SEA_Y) wix.push(b,b+1,b+2,b+2,b+1,b+3); } });
      const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); sg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); sg.setIndex(ix); sg.computeVertexNormals();
      const m=new THREE.Mesh(sg,new THREE.MeshLambertMaterial({map:STRATA,side:THREE.DoubleSide})); group.add(m);
      if (wix.length){ const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.Float32BufferAttribute(wp,3)); wg.setIndex(wix); wg.computeVertexNormals();
        const w=new THREE.Mesh(wg,new THREE.MeshStandardMaterial({color:0x1d646c,roughness:0.12,metalness:0,transparent:true,opacity:0.8,side:THREE.DoubleSide})); w.position.x=0; group.add(w); } };
  const row=j=>Array.from({length:nx},(_,i)=>j*nx+i), col=i=>Array.from({length:nz},(_,j)=>j*nx+i);
  side(row(nz-1),2.4); side(row(0).reverse(),2.4); side(col(0),3.4); side(col(nx-1).reverse(),3.4);
  // epoxy resin water: the outline is painted as vectors into its own texture, so shorelines stay razor sharp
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
  // shoreline boulders where the land meets the sea
  if (sea){ const spots=[]; for (let j=1;j<nz-1;j++) for (let i=1;i<nx-1;i++){ const k=j*nx+i; if (bS[k]>0.35&&bS[k]<0.75&&r()<(hi?0.16:0.2)) spots.push([(i/(nx-1)-.5)*2*HALF_W+(r()-.5)*.12,H[k],(j/(nz-1)-.5)*2*HALF_L+(r()-.5)*.12]); }
    const rock=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.16,0),new THREE.MeshLambertMaterial({color:0xffffff,flatShading:true}),spots.length); const m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler();
    spots.forEach((p,i)=>{ e.set(r()*3,r()*3,r()*3); q.setFromEuler(e); const sc=0.5+r()*1.0; m.compose(new THREE.Vector3(p[0],Math.max(SEA_Y,p[1]),p[2]),q,new THREE.Vector3(sc,sc*0.7,sc)); rock.setMatrixAt(i,m); rock.setColorAt(i,new THREE.Color(['#8D775A','#A18B69','#6F5D47'][i%3])); });
    rock.castShadow=true; group.add(rock); }
  // stone buildings (St Andrews hotel, clubhouses)
  for (const f of by.building||[]){ const ring=f.r[0].map(p=>[p[0]*s,p[1]*s]); if (!ring.every(p=>Math.abs(p[0])<HALF_W&&Math.abs(p[1])<HALF_L)) continue;
    const shape=new THREE.Shape(ring.map(p=>new THREE.Vector2(p[0],-p[1]))); const hgt=linksy?0.46:0.3;
    const eg=new THREE.ExtrudeGeometry(shape,{depth:hgt,bevelEnabled:false}); eg.rotateX(-Math.PI/2);
    const b=new THREE.Mesh(eg,[new THREE.MeshLambertMaterial({color:linksy?0x6A4A42:0x765248}),new THREE.MeshLambertMaterial({color:0xD8C9A8})]); b.position.y=heightAt(ring[0][0],ring[0][1])-0.02; b.castShadow=b.receiveShadow=true; group.add(b); }
  // ---------- origami trees ----------
  const lineW=hole.line.map(p=>[p[0]*s,p[1]*s]);
  const lineD=(x,z)=>{ let best=1e9; for (let i=1;i<lineW.length;i++){ const [ax,az]=lineW[i-1],[bx,bz]=lineW[i],dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz||1,u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/L)); best=Math.min(best,Math.hypot(x-ax-u*dx,z-az-u*dz)); } return best; };
  const bBlock=blur(Float32Array.from(M.fairway,(v,i)=>Math.min(1,v+M.green[i]+M.tee[i]+M.bunker[i]+M.water[i]+M.sea[i]+M.building[i])),nx,nz,hi?3:2,1);
  const pathPts=(by.path||[]).flatMap(f=>{ const out=[]; const a=f.r[0]; for (let i=1;i<a.length;i++){ const n=Math.ceil(Math.hypot(a[i][0]-a[i-1][0],a[i][1]-a[i-1][1])*s/0.2)+1; for (let k=0;k<=n;k++) out.push([(a[i-1][0]+(a[i][0]-a[i-1][0])*k/n)*s,(a[i-1][1]+(a[i][1]-a[i-1][1])*k/n)*s]); } return out; });
  const onPath=(x,z)=>pathPts.some(p=>Math.abs(p[0]-x)<0.22&&Math.abs(p[1]-z)<0.22);
  const style={ links:{n:220,kinds:['gorse'],gap:1.1}, coast:{n:60,kinds:['cypress','cypress','shrub'],gap:1.5},
    garden:{n:420,kinds:['pine','pine','pine','cedar','canopy','maple'],gap:1.15}, parkland:{n:300,kinds:['pine','canopy','canopy','cedar'],gap:1.3},
    desert:{n:80,kinds:['shrub','shrub','palm'],gap:1.3}, tropical:{n:240,kinds:['palm','canopy','canopy','shrub'],gap:1.3} }[hole.theme]||{n:200,kinds:['pine','canopy'],gap:1.4};
  const th3 = Math.min(1.05,Math.max(0.42, 9*s));         // stylised tree height
  const trees={}; let placed=0; const cluster=[];
  for (let tries=0; tries<style.n*30 && placed<style.n*(hi?1:0.55); tries++){
    let x,z; if (cluster.length && r()<0.7){ const c=cluster[(r()*cluster.length)|0]; x=c[0]+(r()-.5)*1.3; z=c[1]+(r()-.5)*1.3; } else { x=(r()-.5)*2*(HALF_W-.25); z=(r()-.5)*2*(HALF_L-.25); }
    if (Math.abs(x)>HALF_W-.22||Math.abs(z)>HALF_L-.22) continue;
    const wood=sample(M.wood,x,z)>0.5;
    if (sample(bBlock,x,z)>0.02 || onPath(x,z)) continue;
    if (!wood && lineD(x,z)<style.gap) continue;
    const kind=style.kinds[(r()*style.kinds.length)|0]; (trees[kind]||=[]).push([x,heightAt(x,z),z,0.68+r()*0.55,r()*6.3]); placed++; if (cluster.length<28 && r()<0.2) cluster.push([x,z]); }
  const cone=(rad,hgt,y,seg=6)=>{ const c=new THREE.ConeGeometry(rad,hgt,seg,1,true); c.translate(0,y,0); return c; };
  const merge=list=>{ const p=[],n=[]; for (const q of list){ const u=q.index?q.toNonIndexed():q; p.push(...u.attributes.position.array); n.push(...u.attributes.normal.array); }
    const m=new THREE.BufferGeometry(); m.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); m.setAttribute('normal',new THREE.Float32BufferAttribute(n,3)); return m; };
  const blob=(rad,x,y,z,sy=1)=>{ const c=new THREE.IcosahedronGeometry(rad,0); c.scale(1,sy,1); c.translate(x,y,z); return c; };
  const trunk=(hgt,rad=0.035,lean=0)=>{ const c=new THREE.CylinderGeometry(rad*.7,rad,hgt,3,1,true); c.translate(0,hgt/2,0); c.rotateZ(lean); return c; };
  const SPEC={
    pine:{leaf:merge([cone(.3,.45,.38),cone(.23,.4,.62),cone(.15,.34,.86)]),trunk:trunk(.22),cols:['#1F4A33','#285A3A','#1A3F2E']},
    cedar:{leaf:merge([cone(.2,1.0,.62,5)]),trunk:trunk(.18),cols:['#163A2C','#23503A']},
    canopy:{leaf:merge([blob(.27,0,.55,0,.75),blob(.19,.2,.47,.05,.75),blob(.17,-.17,.5,-.08,.8)]),trunk:trunk(.42),cols:['#3E6A3C','#56793F','#315A36']},
    maple:{leaf:merge([blob(.25,0,.5,0,.8),blob(.17,.17,.42,.08,.8)]),trunk:trunk(.38),cols:['#A4552F','#B7793A','#8E3B28']},
    cypress:{leaf:merge([blob(.3,.26,.66,0,.36),blob(.22,.42,.58,.08,.34),blob(.2,.08,.76,-.06,.38)]),trunk:trunk(.72,.04,-0.36),cols:['#22493A','#2F5640']},
    palm:{leaf:merge([0,1,2,3,4,5].map(i=>{ const c=new THREE.ConeGeometry(.075,.42,4); c.translate(0,.21,0); c.rotateZ(1.75); c.rotateY(i*1.047); c.translate(0,.86,0); return c; })),trunk:trunk(.86,.03),cols:['#4C7A3E','#3C6A38']},
    gorse:{leaf:merge([blob(.14,0,.09,0,.7),blob(.1,.13,.06,.06,.7),blob(.09,-.11,.06,-.05,.7)]),trunk:null,cols:['#4F5F2E','#5E6A30','#8C7B33','#3F5230']},
    shrub:{leaf:merge([blob(.17,0,.11,0,.65),blob(.11,.15,.07,.05,.7)]),trunk:null,cols:['#3C5B37','#55683A']},
  };
  const m4=new THREE.Matrix4(), q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0);
  for (const [kind,list] of Object.entries(trees)){ const sp=SPEC[kind]; const low=kind==='gorse'||kind==='shrub';
    const leaf=new THREE.InstancedMesh(sp.leaf,new THREE.MeshLambertMaterial({color:0xffffff,flatShading:true}),list.length);
    const tr=sp.trunk && new THREE.InstancedMesh(sp.trunk,new THREE.MeshLambertMaterial({color:0x5A4128}),list.length);
    list.forEach((t,i)=>{ const sc=(low?0.85:th3*1.0)*t[3]; q.setFromAxisAngle(up,kind==='cypress'?0.3+(t[4]-3)*0.12:t[4]); m4.compose(new THREE.Vector3(t[0],t[1]-0.02,t[2]),q,new THREE.Vector3(sc,sc,sc)); leaf.setMatrixAt(i,m4); tr&&tr.setMatrixAt(i,m4); leaf.setColorAt(i,new THREE.Color(sp.cols[(i*7)%sp.cols.length])); });
    leaf.castShadow=true; leaf.receiveShadow=true; group.add(leaf); if (tr){ tr.castShadow=true; group.add(tr); } }
  return { group, heightAt, s };
}
