import { open } from './feed.mjs';
for (const dpr of [1,2.625]){
 const g=await open({w:390,h:844,dpr,chrome:false});
 console.log(dpr, await g.page.evaluate(()=>log.find(m=>m.type==='ready').at), await g.ev(()=>({marks:performance.getEntriesByType('measure').map(m=>m.name+':'+Math.round(m.duration)), res:performance.getEntriesByType('resource').map(r=>r.name.split('/').pop()+':'+Math.round(r.responseEnd))})));
 await g.b.close();
}
process.exit(0);
