// v6 bundle on a WebView without DecompressionStream: what does the player see?
import { serve, launch, ROOT } from '../lib.mjs';
import { join } from 'node:path';
const s=await serve(join(ROOT,process.argv[2]||'versions/v6-20261225-0507/taptap-play')), b=await launch(), p=await b.newPage({viewport:{width:390,height:844}});
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{ if (m.type()==='error'||m.type()==='warning') errs.push(m.type()+': '+m.text().slice(0,200)); });
await p.addInitScript(()=>{ delete window.DecompressionStream; });
await p.goto(s.url+'?lang=zh'); await p.waitForFunction(()=>window.__u18,null,{timeout:60000});
await p.evaluate(()=>{ window.__u18.play('pebble-beach',7); }); await p.waitForTimeout(8000);
const r=await p.evaluate(()=>({phase:window.__u18.state.phase,view:window.__u18.view,loading:document.querySelector('#loading')?.hidden===false?document.querySelector('#loading').innerText:null}));
await p.screenshot({path:join(ROOT,'qa/v7/'+(process.argv[3]||'repro-v6-nodecompress')+'.png')});
console.log(JSON.stringify({...r,errors:errs.filter(e=>!/GPU stall|GL Driver/.test(e)).slice(0,6)})); await b.close(); s.close();
