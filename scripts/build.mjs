// One template, two targets: the standalone page at the repo root and the sandboxed TapTap Play bundle.
// v7: course files ship as plain JSON data/courses/<slug>.json, generated for both targets from the sources in data/src/.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const tpl=readFileSync(join(root,'src/index.tpl.html'),'utf8');
const only=process.argv.includes('--taptap')?'taptap':process.argv.includes('--web')?'web':null;
const fill=(t,map)=>Object.entries(map).reduce((s,[k,v])=>s.replace('<!--'+k+'-->',()=>v),t);
const SRC=join(root,'data/src');

// course files (minified plain JSON: no DecompressionStream, no inflate on the phone) + the index, for both targets
function stripIndexUrls(idx){
  const copy=JSON.parse(JSON.stringify(idx));
  for (const c of (copy.courses||[])) delete c.url;
  return copy;
}
function packData(out, taptap){
  rmSync(join(out,'data/courses'),{recursive:true,force:true}); mkdirSync(join(out,'data/courses'),{recursive:true});
  for (const f of readdirSync(join(SRC,'courses')).filter(f=>f.endsWith('.json')))
    writeFileSync(join(out,'data/courses',f), JSON.stringify(JSON.parse(readFileSync(join(SRC,'courses',f),'utf8'))));
  const rawIdx=JSON.parse(readFileSync(join(SRC,'courses_index.json'),'utf8'));
  writeFileSync(join(out,'data/courses_index.json'), JSON.stringify(taptap?stripIndexUrls(rawIdx):rawIdx));
}

async function target(taptap){
  const out=taptap?join(root,'taptap-play'):root;
  packData(out, taptap);
  await build({ entryPoints:[join(root,'src/app.js')], bundle:true, format:'iife', minify:true, target:'es2020', charset:'utf8',
    define:{ __TAPTAP__:String(taptap) }, loader:{'.json':'json'}, outfile:join(out,'app.bundle.js'), legalComments:'none',
    alias:{ '@courses': taptap ? join(out,'data') : SRC } });
  const html=fill(tpl,{
    SDK: (taptap?'<link rel="preload" href="app.bundle.js" as="script">\n<link rel="preload" href="data/courses/tpc-sawgrass.json" as="fetch" crossorigin>\n<script>window.__taptap=1</script>\n':'')+'<script>\n'+readFileSync(join(root,'src/bridge.js'),'utf8')+'</script>'+(taptap?'\n<script src="xd-play.js"></script>':''),
    // the sandbox blocks navigation and downloads, so the bundle carries credits as plain text only
    SAVEPNG: taptap?'<p class="muted" data-t="png_hint"></p>':'<a class="btn wide" id="png-save" download="unveil-18-scorecard.png" data-t="png_save"></a>',
    SOURCES: taptap?'':'<p><a href="https://www.golfcore.org/" target="_blank" rel="noopener noreferrer">GolfCore</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a></p>',
    SCRIPTS: taptap
      ? "<script>try{window.xdPlay&&window.xdPlay.connect({api:2})}catch(e){}</script>\n<script>try{var g0=document.getElementById('gl');window.__glctx=g0.getContext('webgl2',{antialias:true,powerPreference:'high-performance'});window.__glctx.getParameter(window.__glctx.DEPTH_BITS);window.__glctx.getParameter(window.__glctx.MAX_TEXTURE_SIZE);window.__glctx.getParameter(window.__glctx.VERSION);window.__glctx.getParameter(window.__glctx.RENDERER);window.__glctx.getParameter(window.__glctx.VENDOR);var di=window.__glctx.getExtension('WEBGL_debug_renderer_info');if(di)window.__glctx.getParameter(di.UNMASKED_RENDERER_WEBGL);window.__glctx.getSupportedExtensions();['EXT_color_buffer_float','WEBGL_clip_cull_distance','OES_texture_float_linear','EXT_color_buffer_half_float','WEBGL_multisampled_render_to_texture','WEBGL_render_shared_exponent','EXT_texture_filter_anisotropic','WEBGL_debug_renderer_info','KHR_parallel_shader_compile'].forEach(function(n){window.__glctx.getExtension(n)})}catch(e){}</script>\n<script>requestAnimationFrame(function(){var s=document.createElement('script');s.src='app.bundle.js';document.body.appendChild(s)})</script>"
      : '<script src="app.bundle.js"></script>' });
  writeFileSync(join(out,'index.html'),html);
  if (taptap){
    cpSync(join(root,'style.css'),join(out,'style.css'));
    const bad=['index.html','app.bundle.js'].flatMap(f=>{ const s=readFileSync(join(out,f),'utf8'); return [/<a[^>]+href=["']http/i,/target=["']?_blank/i,/\.target\s*=\s*["']_blank/,/<a[^>]+download/i,/golfcore\.app/i].filter(r=>r.test(s)).map(r=>f+' '+r); });
    if (bad.length) throw new Error('TapTap bundle contains forbidden markup: '+bad.join(', '));
  }
  console.log('built', taptap?'taptap-play/':'standalone');
}
if (only!=='taptap') await target(false);
if (only!=='web') await target(true);
