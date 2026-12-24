
import re
def sub(f,a,b,c=1):
    p='/workspace/the-card-diorama/'+f; s=open(p).read()
    assert s.count(a)>=1, (f,a)
    s=s.replace(a,b,c); open(p,'w').write(s)

# ---- build ----
sub('scripts/build.mjs',"SDK: taptap?'<style>:root{--safe-top:52px}</style>\\n<script src=\"xd-play.js\"></script>':'',",
    "SDK: '<script>\\n'+readFileSync(join(root,'src/bridge.js'),'utf8')+'</script>'+(taptap?'\\n<script src=\"xd-play.js\"></script>':''),")
sub('scripts/build.mjs',"    // the TapTap App draws its own bar over the top 52 px of the frame, so no control may sit there\n","")

# ---- css ----
sub('style.css',"#gap{flex:1;","""#gap{position:relative;flex:1;""")
sub('style.css',"#tray{flex:none;padding:8px 8px calc(8px + var(--sb));background:var(--cream);color:var(--pine);border-top:2px solid var(--brass);border-radius:14px 14px 0 0;box-shadow:0 -8px 28px rgba(0,0,0,.35)}",
"""/* the control dock floats above whatever the host draws along the bottom edge */
#tray{flex:none;margin:0 6px var(--sb);padding:6px 8px;background:var(--cream);color:var(--pine);border:1px solid var(--brass);border-top-width:2px;border-radius:14px;box-shadow:0 8px 28px rgba(0,0,0,.4)}""")
sub('style.css',"#swingb{flex:1;min-width:0;height:64px;","#swingb{flex:1;min-width:0;height:56px;")
sub('style.css',".row{display:flex;gap:6px;margin-bottom:6px}",".row{display:flex;gap:6px;margin-bottom:4px}")
p='/workspace/the-card-diorama/style.css'; s=open(p).read()
s+="""
/* stage header stays compact so the model gets the middle of the screen */
#stage>header{padding-top:calc(4px + var(--st));padding-bottom:4px}
#stage .brand h1{font-size:15px}
#chips{margin-top:4px}
#playAnchor{position:fixed;left:8px;right:calc(8px + var(--safe-right));top:var(--st);bottom:var(--sb);pointer-events:none;z-index:0}
/* feed demo: the hole, the wind, the tempo bar and one invitation */
#takeb{display:none;min-height:44px;padding:0 22px;margin-bottom:4px;border-radius:22px;border:1px solid #E8CF8E;background:rgba(150,40,32,.94);color:var(--cream);font:700 14px var(--serif);letter-spacing:.06em;pointer-events:auto;box-shadow:0 4px 18px rgba(0,0,0,.45)}
body.demo #takeb{display:block;animation:breathe 1.8s ease-in-out infinite}
@keyframes breathe{50%{transform:scale(1.04)}}
body.demo #status{display:none}
body.demo #tray{margin-left:14px;margin-right:calc(14px + var(--safe-right))}
body.demo #tray .strats,body.demo #tray .clubs,body.demo #slope,body.demo #bagb{display:none}
body.demo #tray.locked #swingb{opacity:1}
body.demo #backb,body.demo #sound2b,body.demo #stage .langb,body.demo #c-aerial{visibility:hidden}
#tapdot{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:rgba(255,255,255,.88);box-shadow:0 0 0 2px rgba(23,56,42,.5);opacity:0;pointer-events:none;z-index:9}
#tapdot.on{animation:tapdot .7s ease-out}
@keyframes tapdot{0%{opacity:0;transform:scale(1.6)}25%{opacity:.95;transform:scale(1)}100%{opacity:0;transform:scale(.55)}}
.sheet{padding-bottom:var(--sb)}
#cbody{margin-bottom:var(--sb);padding-bottom:18px}
.card{padding-bottom:12px}
#toast{z-index:11}
"""
open(p,'w').write(s)

# ---- strings ----
p='/workspace/the-card-diorama/src/i18n.js'; s=open(p).read()
s=s.replace('"title":"掀雾一杆",','"title":"掀雾一杆","takeHint":"轻点接手 · 亲自挥杆","yourTurn":"轮到你了",',1)
i=s.index('"title":"',s.index('"en":{') if '"en":{' in s else s.index('en:{'))
j=s.index(',',i)+1
s=s[:j]+'"takeHint":"Tap to take the club","yourTurn":"Your turn",'+s[j:]
open(p,'w').write(s)

# ---- app ----
F='src/app.js'
sub(F,"import * as Stage from './stage.js';","import * as Stage from './stage.js';\nimport { runDemo, stopDemo, demoHole } from './demo.js';")
p='/workspace/the-card-diorama/src/app.js'; s=open(p).read()
# feed lifecycle
a=s.index('/* host messages inside the TapTap feed'); b=s.index('window.__u18={')
s=s[:a]+"""/* ---------- TapTap Play feed: self-playing demo, takeover, heartbeat ---------- */
const feed=window.__feed;
let demoing=false, ready=false;
const snapshot=()=>{ const all=Object.values(save.best).map(b=>(b.champ||b.club||{}).iq||0); const best=all.length?Math.max(...all):0, score=demoing?0:(Stage.debug.state.result?.iq||0);
  return { score, best, personalScore:demoing?0:score, round:holeRef?.n||1, over:false, label:t('title'), audio:Sound.ctx?Sound.ctx.state:'none' }; };
const report=type=>send(type,snapshot());
function markReady(){ if (ready) return; ready=true; requestAnimationFrame(()=>requestAnimationFrame(()=>{ $('#splash')?.remove(); report('ready'); })); }
/** put a hole on stage without the loading veil (the demo and takeover must not stall) */
async function stageHole(slug,n,opts){ const d=await loadCourse(slug); if (opts.stale?.()) return false; course={slug,data:d}; holeRef={slug,n}; show('stage'); const hole=makeHole(slug,d,n);
  if (!Stage.open(hole,opts)){ show('home'); paintRoute(); renderGrid(); return false; }
  aerial($('#c-aerial'),hole.url,'chip link',true); aerial($('#seal-aerial'),hole.url,'btn ghost wide'); Stage.resize(); return true; }
function startDemo(){
  demoing=true; token++; document.body.classList.add('demo'); $('#seal').hidden=$('#export').hidden=$('#about').hidden=true; loading(false);
  runDemo(async (slug,n)=>{ const ok=await stageHole(slug,n,{demo:true,stale:()=>!demoing}); markReady(); if (ok&&!feed.running) Stage.setPaused(true); return ok; });
}
/** a tap during the demo starts a fresh round on the hole being watched */
function takeover(){
  if (!demoing) return; demoing=false; stopDemo(); document.body.classList.remove('demo'); feed.mode='human';
  const [slug,n]=demoHole(); const c=course; if (c&&c.slug===slug){ const hole=makeHole(slug,c.data,n); Stage.open(hole,{takeover:true}); aerial($('#c-aerial'),hole.url,'chip link',true); Stage.resize(); } else stageHole(slug,n,{takeover:true});
  Sound.unlock(); course=null; report('state');   // "‹" from this round opens the 79-course drawer
}
$('#takeb').addEventListener('click',takeover);
// outside the feed there is no host to switch modes: any touch or key takes over
for (const n of ['pointerdown','keydown']) addEventListener(n,e=>{ if (demoing&&!feed.in){ e.preventDefault(); e.stopPropagation(); takeover(); } },true);
feed.on=d=>{
  if (d.safe||d.type==='safe'){ if (view==='stage') Stage.resize(); }
  if (d.type==='init'||d.type==='mode'){ const ai=feed.mode==='ai'; if (ai&&!demoing){ if (d.type==='mode') persist(); startDemo(); } else if (!ai&&demoing) takeover(); }
  if (d.type==='run'){ Stage.setPaused(!feed.running); if (Sound.ctx) (feed.running?Sound.ctx.resume():Sound.ctx.suspend()).catch(()=>{}); if (feed.running&&ready) report('state'); }
  if (d.type==='mute'||d.type==='init') Sound.setMuted(feed.muted||save.muted);
  if (d.type==='unlock') Sound.unlock();
  if (d.type==='restart'){ if (demoing) startDemo(); else if (view==='stage'&&holeRef) play(holeRef.slug,holeRef.n); }
};
addEventListener('pointerdown',()=>{ if (feed.in&&!demoing) send('activity'); },{passive:true});
setInterval(()=>{ if (ready&&feed.running) report('state'); },1000);

applyLang(); 
if (qs.get('mode')==='ai') feed.mode='ai';
if (feed.mode==='ai') startDemo();
else { show('home'); paintRoute(); $('#splash')?.remove(); markReady();
  const deep=(qs.get('hole')||'').split(':'); if (BY[deep[0]]) play(deep[0],Math.max(1,Math.min(18,+deep[1]||1))); }
"""+s[b:]
s=s.replace("window.__u18={ courses:COURSES,","window.__u18={ takeover, startDemo, get demo(){ return demoing; }, courses:COURSES,")
# do not build the 79-card museum behind the demo
s=s.replace("applyLang(); \nif","applyLang(); \nif")
s=s.replace("renderTabs(); renderBar(); if (view==='home'){ paintRoute(); renderGrid(); }","renderTabs(); renderBar(); if (view==='home'&&window.__feed.mode!=='ai'){ paintRoute(); renderGrid(); }")
# demo never writes the save
s=s.replace("Stage.setHooks({ onFinish(h,res){","Stage.setHooks({ onFinish(h,res){\n  if (demoing) return { newBest:false };")
open(p,'w').write(s)
