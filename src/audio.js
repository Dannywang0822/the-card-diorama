// Procedural Web Audio foley. Nothing is loaded; unlocked by the first user gesture.
export const Sound = {
  ctx:null, muted:false, out:null, windGain:null,
  unlock(){
    if (this.ctx){ if (this.ctx.state==='suspended') this.ctx.resume().catch(()=>{}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC(); } catch { return; }
    this.out = this.ctx.createGain(); this.out.gain.value = this.muted?0:0.9; this.out.connect(this.ctx.destination);
    // the wind bed is generated after the next frame, so the first touch answers at once
    setTimeout(()=>this.bed(),250);
  },
  bed(){ if (!this.ctx||this.windGain) return;
    // soft wind bed
    const n = this.ctx.sampleRate*4, b = this.ctx.createBuffer(1,n,this.ctx.sampleRate), d = b.getChannelData(0);
    let last=0; for (let i=0;i<n;i++){ last = last*0.985 + (Math.random()*2-1)*0.015; d[i]=last*3; }
    const s = this.ctx.createBufferSource(); s.buffer=b; s.loop=true;
    const f = this.ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=420;
    this.windGain = this.ctx.createGain(); this.windGain.gain.value=0.05;
    s.connect(f); f.connect(this.windGain); this.windGain.connect(this.out); s.start();
  },
  setMuted(m){ this.muted=m; if (this.out) this.out.gain.value = m?0:0.9; },
  noise(dur, type, f0, f1, vol, delay=0, q=0.8){
    const c=this.ctx, t=c.currentTime+delay, n=Math.ceil(c.sampleRate*dur), b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0);
    for (let i=0;i<n;i++) d[i]=Math.random()*2-1;
    const s=c.createBufferSource(); s.buffer=b; const f=c.createBiquadFilter(); f.type=type; f.Q.value=q;
    f.frequency.setValueAtTime(f0,t); f.frequency.exponentialRampToValueAtTime(f1,t+dur);
    const g=c.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+0.006); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    s.connect(f); f.connect(g); g.connect(this.out); s.start(t);
  },
  tone(type, f0, f1, dur, vol, delay=0){
    const c=this.ctx, t=c.currentTime+delay, o=c.createOscillator(), g=c.createGain(); o.type=type;
    o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+dur);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+0.004); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t+dur+0.02);
  },
  play(k){
    if (this.muted || !this.ctx) return;
    if (k==='wood'){ this.tone('triangle',240,85,0.14,0.55); this.noise(0.05,'highpass',2600,3400,0.3); this.noise(0.4,'bandpass',500,2200,0.12,0.04); }
    else if (k==='iron'){ this.tone('square',1500,700,0.05,0.14); this.noise(0.07,'highpass',3200,5200,0.35); this.noise(0.35,'bandpass',600,2000,0.1,0.04); }
    else if (k==='bunker'){ this.tone('sine',110,50,0.18,0.5); this.noise(0.45,'lowpass',2600,300,0.4); }
    else if (k==='water'){ this.noise(0.55,'bandpass',1600,300,0.45,0,1.4); [520,700,430].forEach((f,i)=>this.tone('sine',f,f*1.9,0.09,0.12,0.12+i*0.09)); }
    else if (k==='land'){ this.tone('sine',150,70,0.1,0.3); this.noise(0.1,'lowpass',900,200,0.18); }
    else if (k==='cup'){ [1180,880,1320,990,1580].forEach((f,i)=>this.tone('triangle',f,f*0.92,0.07,0.16,i*0.065)); }
    else if (k==='stamp'){ this.tone('sine',95,38,0.35,0.9); this.noise(0.12,'lowpass',700,120,0.5); this.tone('triangle',2100,1900,0.25,0.04,0.08); }
    else if (k==='tick'){ this.tone('sine',760,700,0.05,0.09); }
    else if (k==='slide'){ this.noise(0.7,'bandpass',300,1500,0.14,0,2); }
    else if (k==='pure'){ this.tone('triangle',880,1320,0.14,0.16,0.01); this.tone('sine',1760,1760,0.22,0.09,0.03); }
    else if (k==='unveil'){ this.noise(0.85,'bandpass',260,1800,0.16,0,1.8); this.tone('sine',528,660,0.38,0.07,0.12); }
    else if (k==='birdie'){ [523.25,659.25,783.99,1046.5].forEach((f,i)=>this.tone('triangle',f,f*1.005,0.28,0.14,i*0.07)); }
    else if (k==='lock'){ this.tone('sine',987.77,1174.66,0.09,0.1); this.tone('triangle',1479.98,1479.98,0.14,0.06,0.02); }
  }
};
