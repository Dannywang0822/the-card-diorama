// Runs in <head>, before the bundle, so no host message is lost. Keeps the safe-area CSS variables current.
(function(){
var F=window.__feed={in:window.parent!==window,mode:null,running:true,got:false,muted:false,safe:{top:0,bottom:0,right:0},on:null};
if(F.in){F.mode='ai';F.running=false}
F.fit=function(){
  var w=window.innerWidth,h=window.innerHeight,s=F.safe,t=s.top,b=s.bottom,r=s.right;
  // The TapTap phone app draws its status bar, feed tabs and action pill over the frame (measured on a real phone:
  // about 100 px on top, 96 px at the bottom). Use those as floors so a smaller or missing "safe" never hides a control.
  // max(), not a sum: a host that already reports the full chrome is not padded twice.
  var tap=F.in||window.__taptap; // the TapTap build keeps clear even if the app loads it without a parent frame
  if(tap&&w<=600&&h>w){t=Math.max(t,h>=740?100:h>=640?76:52);b=Math.max(b,h>=740?96:h>=640?80:76)}
  else if(tap){t=Math.max(t,52)}
  var st=document.documentElement.style;
  st.setProperty('--safe-top',t+'px');st.setProperty('--safe-bottom',b+'px');st.setProperty('--safe-right',r+'px');
};
window.addEventListener('message',function(e){
  var d=e.data; if(!d||d.__h!==1||e.source!==window.parent||window.parent===window) return;
  F.got=true;
  if(d.safe){F.safe={top:+d.safe.top||0,bottom:+d.safe.bottom||0,right:+d.safe.right||0};F.fit()}
  if(d.type==='init'){F.mode=d.mode==='human'?'human':'ai';F.muted=!!d.muted}
  else if(d.type==='mode'){F.mode=d.mode==='human'?'human':'ai'}
  else if(d.type==='run'){F.running=!!d.on}
  else if(d.type==='mute'){F.muted=!!d.muted}
  if(F.on&&d.type) F.on(d);
});
window.addEventListener('resize',F.fit);
// a frame that never hears from a host still plays its demo
if(F.in)setTimeout(function(){if(!F.got){F.running=true;if(F.on)F.on({type:'run'})}},2500);
F.fit();
})();
