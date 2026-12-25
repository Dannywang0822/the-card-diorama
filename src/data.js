// Course index is inlined; hole geometry is lazy-loaded per course from ./data/courses/<slug>.json (v7: plain JSON, no DecompressionStream needed).
import INDEX from '@courses/courses_index.json';
export const COURSES=INDEX.courses;
export const BY=Object.fromEntries(COURSES.map(c=>[c.slug,c]));
export const META=INDEX.meta;
const cache=new Map(), pending=new Map();
async function fetchJson(slug){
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
export const peek=slug=>cache.get(slug);
// coordinates are delta-coded decimetres
const pairs=a=>{ const o=[]; let x=0,y=0; for (let i=0;i<a.length;i+=2){ x+=a[i]; y+=a[i+1]; o.push([x/10,y/10]); } return o; };
const lenOf=l=>l.reduce((s,p,i)=>i?s+Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1]):0,0);
const segd=(p,a,b)=>{ const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)); return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy); };
const lined=(p,l)=>Math.min(...l.slice(1).map((q,i)=>segd(p,l[i],q)));
const ASPECT=0.68;
/** metadata-only hole: an honest schematic (tee, mown corridor, green). No invented hazards. */
function schematic(yards,par){
  const L=yards*0.9144, ell=(cx,cy,rx,ry)=>Array.from({length:20},(_,i)=>[cx+Math.cos(i/20*6.283)*rx, cy+Math.sin(i/20*6.283)*ry]);
  const f=[{k:'tee',own:1,pts:[[[-5,-6],[5,-6],[5,6],[-5,6]]]},{k:'green',own:1,pts:[ell(0,L,12,13)]}];
  if (par>3) f.unshift({k:'fairway',own:1,pts:[ell(0,L*0.56,20,L*0.34)]});
  return { line:[[0,0],[0,L]], feats:f };
}
/** course file + hole number -> the local-metre, tee-to-green aligned hole the renderer and rules use */
export function makeHole(slug,data,n){
  const c=BY[slug], rec=data.holes[n-1];
  const sch=rec.q?null:schematic(rec.yards,rec.par);
  const line0=sch?sch.line:pairs(rec.line);
  const a=line0[0], b=line0[line0.length-1];
  const th=Math.atan2(b[0]-a[0],b[1]-a[1]);
  const rot=p=>[p[0]*Math.cos(th)-p[1]*Math.sin(th), p[0]*Math.sin(th)+p[1]*Math.cos(th)];
  const rl=line0.map(rot), xs=rl.map(p=>p[0]), ys=rl.map(p=>p[1]);
  const cx=(Math.min(...xs)+Math.max(...xs))/2, cy=(Math.min(...ys)+Math.max(...ys))/2;
  const pad=Math.max(24,Math.min(40,lenOf(line0)*0.12));
  const H=Math.max((Math.max(...ys)-Math.min(...ys))/2+pad, ((Math.max(...xs)-Math.min(...xs))/2+pad+8)/ASPECT, 80), W=H*ASPECT;
  const loc=p=>{ const q=rot(p); return [q[0]-cx, -(q[1]-cy)]; };
  const others=data.holes.filter(h=>h.q&&h.n!==n).map(h=>pairs(h.line));
  const src=sch?sch.feats:(rec.f||[]).map(i=>{ const f=data.features[i]; return {k:f.k,open:f.open,pts:f.r.map(pairs)}; });
  const features=[];
  for (const f of src){
    const lr=f.pts.map(r=>r.map(loc)); const ax=lr.flat().map(p=>p[0]), az=lr.flat().map(p=>p[1]);
    if (Math.max(...ax)<-W||Math.min(...ax)>W||Math.max(...az)<-H||Math.min(...az)>H) continue;
    const o={k:f.k,r:lr}; if (f.open) o.open=1;
    if (f.own) o.own=1;
    else if (['fairway','green','tee','bunker'].includes(f.k)){ const r0=f.pts[0], ctr=[r0.reduce((s,p)=>s+p[0],0)/r0.length, r0.reduce((s,p)=>s+p[1],0)/r0.length]; const d=lined(ctr,line0); if (d<30||!others.some(l=>lined(ctr,l)<d)) o.own=1; }
    features.push(o);
  }
  const bearing=(th*180/Math.PI+360)%360;
  // DEM profile (metres relative to the tee) and green-area gradient rotated into the hole frame (+x right, +z toward tee)
  let elev={mid:0,green:0,gx:0,gz:0,has:false};
  if (rec.elev){ const e=rec.elev; const g=rot([(e[3]-e[2])/90,(e[4]-e[2])/90]); elev={mid:e[1]-e[0],green:e[2]-e[0],gx:g[0],gz:-g[1],has:true,abs:e[0]}; }
  markGreen(features,loc(b));
  const url=c.url?(c.url+(c.url.includes('?')?'&':'?')+'hole='+n):'';
  return { key:slug+':'+n, slug, n, par:rec.par, yards:rec.yards, si:rec.si, q:rec.q, lat:c.lat, lng:c.lng, tz:c.tz, url, theme:c.theme,
    osm:{ yards:Math.round(lenOf(line0)/0.9144) }, bearing, halfW:W, halfL:H, line:line0.map(loc), features, sea:rec.sea||null, elev };
}
/** v7: tag the green that belongs to this hole (contains the pin, else the closest within 20 m; else add one at the pin) */
function markGreen(features,pin){
  const greens=features.filter(f=>f.k==='green'&&!f.open);
  const inside=f=>{ let on=false; for (const r of f.r) for (let i=0,j=r.length-1;i<r.length;j=i++){ const [xi,zi]=r[i],[xj,zj]=r[j]; if ((zi>pin[1])!==(zj>pin[1])&&pin[0]<(xj-xi)*(pin[1]-zi)/(zj-zi)+xi) on=!on; } return on; };
  const edge=f=>Math.min(...f.r.flatMap(r=>r.map((p,i)=>segd(pin,p,r[(i+1)%r.length]))));
  let own=greens.filter(inside);
  if (!own.length){ const near=greens.map(f=>[edge(f),f]).sort((a,b)=>a[0]-b[0])[0]; if (near&&near[0]<20) own=[near[1]]; }
  if (own.length) for (const f of own) f.main=1;
  else features.push({k:'green',main:1,r:[Array.from({length:20},(_,i)=>[pin[0]+Math.cos(i/20*6.283)*11,pin[1]+Math.sin(i/20*6.283)*11])]});
}
export function haversineKm(a,b){ const R=6371.0088,rad=Math.PI/180,dLat=(b.lat-a.lat)*rad,dLng=(b.lng-a.lng)*rad; const x=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLng/2)**2; return 2*R*Math.asin(Math.min(1,Math.sqrt(x))); }
