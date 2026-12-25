// Where may the ball be putted? Pure functions, shared by the stage and qa/v7/putt-audit.mjs. Distances in metres.
/** v7: a putt is only ever played on or right beside this hole's own green, never from farther than 40 m (44 yd) */
export const PUTT_MAX=40, FRINGE=3;
export function greenGap(features,p){ let best=1e9; for (const f of features) if (f.main) for (const r of f.r) r.forEach((a,i)=>{ const b=r[(i+1)%r.length], dx=b[0]-a[0], dz=b[1]-a[1], u=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1))); best=Math.min(best,Math.hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dz)); }); return best; }
/** lie is the lie at p: on the green, on its fringe, or within 8 m of the cup on grass */
export function puttable(features,pin,p,lie){ const d=Math.hypot(p[0]-pin[0],p[1]-pin[1]); if (!(d<=PUTT_MAX)) return false; if (['water','bunker','ob','building'].includes(lie)) return false; return lie==='green'||d<8||greenGap(features,p)<FRINGE; }
/** v14: driver (1W) is tee-box only (shot 1 or OB re-tee), never allowed on shot 2 / non-tee lies */
export function clubAllowed(club, lie){ return (Array.isArray(club)?club[0]:club)!=='1W' || lie==='tee'; }
export function minClubIndex(list, lie){ const i=list.findIndex(c=>clubAllowed(c,lie)); return i<0?0:i; }
