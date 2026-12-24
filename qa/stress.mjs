// Plays holes with sloppy swings (both modes), exercises language switch / back / replay mid-action.
import { serve, launch, ROOT } from './lib.mjs';
import { join } from 'node:path';
const s=await serve(join(ROOT,'taptap-play')), b=await launch(), p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if (m.type()==='error') errs.push(m.text().slice(0,200)); });
await p.goto(s.url+'?lang=en&fast=1'); await p.waitForFunction(()=>window.__u18);
const holes=[['st-andrews-old-course',17,'champ'],['hirono-golf-club',15,'champ'],['jinsha-lake-golf-club',1,'club'],['mission-hills-golf-club-haikou-blackstone',3,'champ'],['cypress-point',16,'champ'],['augusta-national-gc',13,'champ'],['bethpage-black',5,'club'],['yas-links',8,'champ'],['the-clearwater-bay-golf-country-club',3,'club']];
const st=()=>p.evaluate(()=>window.__u18.state);
const idle=()=>p.waitForFunction(()=>{ const s=window.__u18.state; return ['swing','putt','done'].includes(s.phase)&&!s.busy; },null,{timeout:120000,polling:150});
const log=[];
for (const [slug,n,mode] of holes){
  await p.evaluate(([slug,n,mode])=>{ window.__u18.save.mode=mode; window.__u18.play(slug,n); },[slug,n,mode]);
  await p.waitForFunction(k=>window.__u18.state.key===k&&window.__u18.state.phase==='swing',slug+':'+n,{timeout:120000,polling:200});
  const lies=[]; let puttShots=0;
  for (let i=0;i<20;i++){ await idle(); const x=await st(); if (x.phase==='done') break; lies.push(x.lie);
    let u=Math.random()<0.5?0.5:0.25+Math.random()*0.5;
    if (x.phase==='putt'){ puttShots++; u=Math.min(1,Math.max(0.05,x.putt.ideal*(0.75+Math.random()*0.55))); }
    await p.evaluate(u=>window.__u18.stage.strike(u),u); await p.waitForTimeout(250); }
  await p.waitForSelector('#seal',{state:'visible',timeout:60000});
  const r=(await st()).result; log.push({slug,n,mode,strokes:r.strokes,putts:r.putts,pen:r.pen,wind:r.wind,elev:r.elev,lies:[...new Set(lies)].join(',')});
}
console.table(log);
// switch language on the seal, replay, leave mid-flight, scorecard
await p.evaluate(()=>window.__u18.stage.openSeal()); await p.click('#replayb'); await p.waitForFunction(()=>window.__u18.state.phase==='swing',null,{timeout:60000});
await p.click('#stage .langb'); await p.evaluate(()=>window.__u18.stage.strike(0.3)); await p.click('#backb'); await p.waitForTimeout(3000);
await p.click('#cback'); await p.waitForTimeout(500); await p.click('#exportb'); await p.waitForTimeout(800);
console.log('view',await p.evaluate(()=>window.__u18.view),'errors',errs);
// persistence + feed bridge: inside a parent frame the save goes to the host and window.name restores it
const q=await b.newPage(); await q.goto(s.url+'game.json'); await q.setContent('<iframe id="f" style="width:390px;height:700px"></iframe>');
const res=await q.evaluate(async url=>{ const msgs=[]; addEventListener('message',e=>msgs.push(e.data)); const f=document.getElementById('f'); f.name=JSON.stringify({feedStore:{'unveil18.v2':JSON.stringify({mode:'club',streak:7,best:{},last:{},order:[]})}}); f.src=url+'?lang=en'; await new Promise(r=>f.onload=r); await new Promise(r=>setTimeout(r,2500));
  const d=f.contentDocument; const before=d.getElementById('streak').textContent; d.querySelector('[data-mode=champ]').click(); await new Promise(r=>setTimeout(r,200)); return { before, stored:msgs.filter(m=>m&&m.type==='store').map(m=>JSON.parse(m.data['unveil18.v2']).mode) }; },s.url);
console.log('feed bridge',JSON.stringify(res));
await b.close(); s.close();
