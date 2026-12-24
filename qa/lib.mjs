import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..');
const MIME={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css','.json':'application/json','.webp':'image/webp'};
export function serve(dir){ return new Promise(res=>{ const s=http.createServer(async(q,r)=>{ let p=decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p+='index.html';
  try{ const b=await readFile(join(dir,p)); r.writeHead(200,{'content-type':MIME[extname(p)]||'application/octet-stream'}); r.end(b); }catch{ r.writeHead(404); r.end(); } }); s.listen(0,'127.0.0.1',()=>res({url:'http://127.0.0.1:'+s.address().port+'/',close:()=>s.close(),server:s})); }); }
export const launch=()=>chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
