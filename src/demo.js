// The self-playing round shown in the TapTap feed: aim, swing, flight, putt, wax seal, next course.
import * as Stage from './stage.js';
import { Sound } from './audio.js';

export const DEMO_HOLES=[['tpc-sawgrass',17],['pebble-beach',7],['st-andrews-old-course',17],['hirono-golf-club',15]];
let token=0, index=0;
export const demoHole=()=>DEMO_HOLES[index%DEMO_HOLES.length];
export function stopDemo(){ token++; document.querySelector('#tapdot').classList.remove('on'); }

function touch(sel){ const dot=document.querySelector('#tapdot'), r=document.querySelector(sel).getBoundingClientRect();
  dot.style.left=(r.left+r.width/2)+'px'; dot.style.top=(r.top+r.height/2)+'px'; dot.classList.remove('on'); void dot.offsetWidth; dot.classList.add('on'); }

/** openHole(slug,n) puts a hole on stage and resolves true once it is drawn */
export async function runDemo(openHole){
  const my=++token, live=()=>my===token;
  const [slug,n]=demoHole();
  if (!await openHole(slug,n) || !live()) return;
  // Stage.wait runs on the render clock: it freezes while the host pauses the game.
  const next=()=>{ if (!live()) return; index++; runDemo(openHole); };
  Stage.wait(21000).then(next);                       // hard limit, below demo.maxMs
  // v11: no idle beat. Aim sway and the tempo needle start on the first frames, and the swing follows within ~0.4 s,
  // so a feed scroller sees the model move inside the first second and the shot in flight inside about three.
  // v22 (Gate 1): crisp <3s opening hook — sway + swing + golden flight + green landing sparkle finish inside ~2.5s.
  await Promise.all([Stage.sway(280), Stage.meterTo(0.5,260)]); if (!live()) return;
  touch('#swingb'); await Stage.strike(0.5); if (!live()) return;
  await Stage.wait(120); if (!live()) return;
  if (Stage.debug.state.phase==='swing') Stage.demoGreen(5.5);   // cut to the green
  if (Stage.debug.state.phase==='putt'){
    await Stage.wait(500); if (!live()) return;
    const u=Stage.debug.solvePutt();
    await Stage.meterTo(u,600); if (!live()) return;
    touch('#swingb'); await Stage.strike(u); if (!live()) return;
  }
  await Stage.wait(1700); next();
}
