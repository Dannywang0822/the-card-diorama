// One template, two targets: the standalone page at the repo root and the sandboxed TapTap Play bundle.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const tpl=readFileSync(join(root,'src/index.tpl.html'),'utf8');
const only=process.argv.includes('--taptap')?'taptap':process.argv.includes('--web')?'web':null;
const fill=(t,map)=>Object.entries(map).reduce((s,[k,v])=>s.replace('<!--'+k+'-->',()=>v),t);

async function target(taptap){
  const out=taptap?join(root,'taptap-play'):root;
  await build({ entryPoints:[join(root,'src/app.js')], bundle:true, format:'iife', minify:true, target:'es2020', charset:'utf8',
    define:{ __TAPTAP__:String(taptap) }, loader:{'.json':'json'}, outfile:join(out,'app.bundle.js'), legalComments:'none' });
  const html=fill(tpl,{
    // the TapTap App draws its own bar over the top 52 px of the frame, so no control may sit there
    SDK: taptap?'<style>:root{--safe-top:52px}</style>\n<script src="xd-play.js"></script>':'',
    // the sandbox blocks navigation and downloads, so the bundle carries credits as plain text only
    SAVEPNG: taptap?'<p class="muted" data-t="png_hint"></p>':'<a class="btn wide" id="png-save" download="unveil-18-scorecard.png" data-t="png_save"></a>',
    SOURCES: taptap?'':'<p><a href="https://www.golfcore.org/" target="_blank" rel="noopener noreferrer">GolfCore</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a></p>',
    SCRIPTS: taptap
      ? "<script>try{window.xdPlay&&window.xdPlay.connect({api:2})}catch(e){}</script>\n<script>requestAnimationFrame(function(){var s=document.createElement('script');s.src='app.bundle.js';document.body.appendChild(s)})</script>"
      : '<script src="app.bundle.js"></script>' });
  writeFileSync(join(out,'index.html'),html);
  if (taptap){
    cpSync(join(root,'style.css'),join(out,'style.css'));
    rmSync(join(out,'data'),{recursive:true,force:true}); mkdirSync(join(out,'data'),{recursive:true});
    cpSync(join(root,'data/courses'),join(out,'data/courses'),{recursive:true});
    const bad=['index.html','app.bundle.js'].flatMap(f=>{ const s=readFileSync(join(out,f),'utf8'); return [/<a[^>]+href=["']http/i,/target=["']?_blank/i,/\.target\s*=\s*["']_blank/,/<a[^>]+download/i].filter(r=>r.test(s)).map(r=>f+' '+r); });
    if (bad.length) throw new Error('TapTap bundle contains forbidden markup: '+bad.join(', '));
  }
  console.log('built', taptap?'taptap-play/':'standalone');
}
if (only!=='taptap') await target(false);
if (only!=='web') await target(true);
