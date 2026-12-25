import fs from 'node:fs';
import { COURSES, makeHole } from '../../src/data.js';
import { makeLie } from '../../src/terrain.js';
const out=[];
for (const c of COURSES){ const d=JSON.parse(fs.readFileSync('data/src/courses/'+c.slug+'.json'));
  let bad=0,maxd=0,noOwn=0,maxOwn=0,pinNot=0,minH=1e9;
  for (let n=1;n<=d.holes.length;n++){ const h=makeHole(c.slug,d,n), pin=h.line[h.line.length-1], lie=makeLie(h);
    if (lie(...pin)!=='green') pinNot++;
    const pinG=h.features.filter(f=>f.k==='green'&&!f.open);
    // farthest point on any green raster from the pin (what the v6 rule would treat as puttable)
    let far=0, own=0;
    for (let x=-h.halfW+1;x<h.halfW-1;x+=2) for (let z=-h.halfL+1;z<h.halfL-1;z+=2) if (lie(x,z)==='green'){ const r=Math.hypot(x-pin[0],z-pin[1])*1.0936; far=Math.max(far,r); }
    if (far>60) bad++; maxd=Math.max(maxd,far);
  }
  out.push({slug:c.slug,cc:c.cc,q:c.q.join('/'),holesGreenOver60yd:bad,maxGreenYd:Math.round(maxd),pinNotOnGreen:pinNot});
}
console.log(out.map(o=>JSON.stringify(o)).join('\n'));
