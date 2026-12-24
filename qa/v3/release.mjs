import { open } from './feed.mjs';
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
const nap=ms=>new Promise(r=>setTimeout(r,ms));
const DIR='screenshots/v3-release'; mkdirSync(DIR,{recursive:true});
async function game(o){ const g=await open({dpr:2,...o}); g.save=async n=>{ await g.page.screenshot({path:DIR+'/'+n+'.png'}); console.log(n); }; g.wait=(f,ms=180000)=>g.frame().waitForFunction(f,null,{timeout:ms,polling:80}); return g; }
// AI demo mid-flight
let g; if (!process.env.SKIP){ g=await game({w:390,h:844,chrome:false,safe:{top:52,bottom:76,right:60}});
await g.wait(()=>__u18.state.phase==='flight'&&__u18.state.unveiled); await nap(750); await g.send({type:'run',on:false}); await nap(900); await g.save('390-zh-demo-midflight'); await g.b.close(); }
for (const [w,h,lang,tag] of [[412,915,'zh','412-zh'],[375,667,'zh','375-zh'],[390,844,'zh','390-zh'],[390,844,'en','390-en']]){
  const chrome=w===412; g=await game({w,h,lang,chrome,mode:'human'});
  if (tag==='390-zh'||tag==='390-en'){ await g.ev(()=>__u18.home()); await g.ev(l=>{ if (document.documentElement.lang.slice(0,2)!==l) document.querySelector('#home .langb').click(); },lang); await nap(5000); await g.save(tag+'-home');
    if (tag==='390-zh'){ await g.ev(()=>__u18.openCourse('mission-hills-golf-club-haikou-blackstone')); await nap(3000); await g.save('390-zh-course-china'); } await g.b.close(); continue; }
  await g.ev(()=>__u18.play('tpc-sawgrass',17)); await g.wait(()=>__u18.view==='stage'&&__u18.state.phase==='swing'); await nap(2500); await g.save(tag+(chrome?'-blind-feed-overlay':'-blind'));
  await g.ev(()=>__u18.debug.toGreen(5)); await nap(4000); await g.save(tag+(chrome?'-putting-feed-overlay':'-putting'));
  for (let i=0;i<6;i++){ if (await g.ev(()=>__u18.state.phase)==='done') break; const p=await g.ev(()=>__u18.debug.solvePutt()); await g.ev(p=>{ __u18.stage.strike(p); },p); await g.wait(()=>['putt','done'].includes(__u18.state.phase)&&!__u18.state.busy); }
  await g.frame().waitForSelector('#seal',{state:'visible',timeout:120000}); await nap(1500); await g.save(tag+(chrome?'-seal-feed-overlay':'-seal'));
  if (chrome){ await g.frame().click('#returnb'); await nap(5000); await g.save(tag+'-home-feed-overlay'); }
  console.log(g.errors,g.external); await g.b.close();
}
process.exit(0);
