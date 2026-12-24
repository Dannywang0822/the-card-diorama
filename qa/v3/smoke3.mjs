// End to end inside the mini host: demo plays itself -> hood slides -> takeover -> shot -> putting -> wax seal -> drawer -> China course -> reload keeps progress.
import { open } from './feed.mjs';
const g=await open({w:390,h:844,dpr:2,tier:process.env.TIER||null});
const out={}; const nap=ms=>new Promise(r=>setTimeout(r,ms));
const wait=(fn,ms=180000)=>g.frame().waitForFunction(fn,null,{timeout:ms,polling:100});
const msg=()=>g.page.evaluate(()=>log.filter(m=>m.type==='ready'||m.type==='state').at(-1));
await wait(()=>__u18.demo&&__u18.state.unveiled); out.demoUnveiled=await g.ev(()=>__u18.state.key);
await wait(()=>__u18.state.phase==='done'); out.demoSealedNoSave=await g.ev(()=>Object.keys(__u18.save.best).length===0&&document.querySelector('#seal').hidden);
const k=await g.ev(()=>__u18.state.key); await wait('window.__u18.state.key!=='+JSON.stringify(k)); out.demoCycled=await g.ev(()=>__u18.state.key);
await g.send({type:'run',on:false}); await nap(500); const a=await g.ev(()=>__u18.state.rendered); await nap(1500); out.pausedRenders=await g.ev(()=>__u18.state.rendered)-a; await g.send({type:'run',on:true});
await g.send({type:'restart'}); await nap(800); out.restart=await g.ev(()=>__u18.demo&&__u18.state.strokes===0);
await g.send({type:'mute',muted:true});
await g.send({type:'safe',safe:{top:140,bottom:130,right:0}}); await nap(300); out.safeLive=await g.ev(()=>[getComputedStyle(document.documentElement).getPropertyValue('--safe-top'),getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom')]);
await g.send({type:'safe',safe:{top:52,bottom:76,right:0}});
await g.send({type:'mode',mode:'human'}); await wait(()=>!__u18.demo&&__u18.state.phase==='swing'); out.takeover=await g.ev(()=>({strokes:__u18.state.strokes,key:__u18.state.key})); await nap(1200); out.humanState=await msg();
await g.ev(()=>__u18.stage.strike(0.5)); await wait(()=>['putt','swing','done'].includes(__u18.state.phase)&&!__u18.state.busy); out.afterShot=await g.ev(()=>__u18.state.phase);
if (out.afterShot!=='putt') await g.ev(()=>__u18.debug.toGreen(5));
for (let i=0;i<6;i++){ if (await g.ev(()=>__u18.state.phase)==='done') break; const p=await g.ev(()=>__u18.debug.solvePutt()); await g.ev(p=>{ __u18.stage.strike(p); },p); await wait(()=>['putt','done'].includes(__u18.state.phase)&&!__u18.state.busy); }
await g.frame().waitForSelector('#seal',{state:'visible',timeout:120000}); out.seal=await g.frame().locator('#seal-name').textContent();
await g.frame().click('#returnb'); await nap(1500); out.drawer=await g.ev(()=>({view:__u18.view,tabs:[...document.querySelectorAll('#tabs button')].map(b=>b.textContent),hint:document.querySelector('#routehint').textContent,saved:Object.keys(__u18.save.best)}));
await g.ev(()=>__u18.openCourse('mission-hills-golf-club-haikou-blackstone')); await wait(()=>__u18.view==='course'); await nap(800); out.china=await g.frame().locator('#cbadge').textContent();
await g.frame().click('#holes .holeb[data-n="1"]'); await wait(()=>__u18.view==='stage'&&__u18.state.phase==='swing'); out.chinaHole=await g.ev(()=>__u18.state.key);
out.storeMsg=await g.page.evaluate(()=>!!window.stored);
await g.ev(()=>{ setTimeout(()=>location.reload(),0); }); await nap(1500); await g.page.evaluate(()=>{ window.send({type:'init',mode:'ai',safe:{top:52,bottom:76,right:0}}); window.send({type:'run',on:true}); });
await wait(()=>window.__u18); out.afterReload=await g.ev(()=>Object.keys(__u18.save.best));
out.errors=g.errors; out.external=g.external;
console.log(JSON.stringify(out,null,1)); await g.b.close(); process.exit(0);
