// Persistence: host save bridge inside the TapTap Play feed (window.name + "store" message), localStorage on its own.
const KEY='unveil18.v2';
export const IN_FEED = window.parent !== window;
let bag={};
try{ bag=JSON.parse(window.name||'{}').feedStore||{}; }catch{}
const read=k=>{ if (k in bag) return bag[k]; try{ return localStorage.getItem(k); }catch{ return null; } };
export const send=(type,data)=>{ if (IN_FEED) try{ window.parent.postMessage({__g:1,type,...data},'*'); }catch{} };
export const save={ v:2, best:{}, last:{}, order:[], streak:0, bestStreak:0, mode:'champ', lang:null, muted:false, light:'golden', bag:'classic', tab:'sig' };
try{ Object.assign(save, JSON.parse(read(KEY)||'{}')); }catch{}
export function persist(){ const s=JSON.stringify(save); bag[KEY]=s; if (IN_FEED){ try{ let n={}; try{ n=JSON.parse(window.name||'{}')||{}; }catch{} n.feedStore=bag; window.name=JSON.stringify(n); }catch{} send('store',{data:bag}); } else try{ localStorage.setItem(KEY,s); }catch{} }
