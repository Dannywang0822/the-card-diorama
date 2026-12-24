import { canvas, drawSeal, fibres, rng } from './textures.js';
import { t, lang } from './i18n.js';
const SERIF='Georgia, "Songti SC", "Noto Serif SC", "Noto Serif CJK SC", serif';
export function scoreLabel(d){ return d===0?'E':(d>0?'+'+d:String(d)); }
export function drawScorecard(holes, results, km){
  const c=canvas(1080,1440), g=c.getContext('2d'), r=rng('paper');
  g.fillStyle='#F4EFE4'; g.fillRect(0,0,1080,1440); fibres(g,1080,1440,9000,r,'rgba(255,255,255,.5)','rgba(110,90,55,.09)');
  g.strokeStyle='#17382A'; g.lineWidth=6; g.strokeRect(36,36,1008,1368); g.lineWidth=1.5; g.strokeRect(52,52,976,1336);
  const text=(s,x,y,size,color='#17382A',align='left',weight=400,max)=>{ g.font=weight+' '+size+'px '+SERIF; g.fillStyle=color; g.textAlign=align; g.textBaseline='alphabetic'; g.fillText(s,x,y,max); };
  const rule=(y,col='rgba(23,56,42,.35)',w=1.5)=>{ g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.moveTo(92,y); g.lineTo(988,y); g.stroke(); };
  text(t('png_title').toUpperCase(),540,128,26,'#8A6E36','center');
  text(t('title'),540,218,lang==='zh'?86:84,'#17382A','center',700,900);
  text(t('png_sub'),540,268,28,'#962820','center');
  rule(304,'#C5A25D',3);
  text(t('png_course')+' · '+t('png_hole'),92,346,24,'#6A645B'); text(t('png_score'),770,346,24,'#6A645B','center'); text(t('png_iq'),916,346,24,'#6A645B','center');
  rule(366);
  let y=366, strokes=0, par=0, n=0;
  for (const h of holes){
    const res=results[h.key];
    text(t('c_'+h.key),92,y+62,36,'#17382A','left',700,560);
    text([t('hole',{n:h.n}), t('par',{p:h.par}), h.yards+' '+t('yd'), t('si',{n:h.si}), h.tee.name].join(' · '),92,y+106,23,'#6A645B','left',400,580);
    text(t('n_'+h.key)+' · '+Math.abs(h.lat).toFixed(2)+'°'+(h.lat>0?'N':'S')+' '+Math.abs(h.lng).toFixed(2)+'°'+(h.lng>0?'E':'W'),92,y+142,22,'#8A6E36','left',400,580);
    if (res){ strokes+=res.strokes; par+=h.par; n++;
      drawSeal(g,770,y+92,64,t('s_'+h.key).toUpperCase(),scoreLabel(res.strokes-h.par),h.key);
      text(String(res.iq),916,y+98,48,'#17382A','center',700); text(t('strokes',{n:res.strokes}),916,y+136,22,'#6A645B','center');
    } else { g.setLineDash([6,8]); g.strokeStyle='rgba(23,56,42,.35)'; g.lineWidth=2; g.beginPath(); g.arc(770,y+92,58,0,6.3); g.stroke(); g.setLineDash([]); text(t('png_unplayed'),770,y+100,20,'#6A645B','center'); text('—',916,y+104,40,'#6A645B','center'); }
    y+=185; rule(y);
  }
  text(t('png_total'),92,y+76,34,'#17382A','left',700);
  text(t('holesDone',{n})+(n?'  ·  '+t('strokes',{n:strokes})+'  ·  '+scoreLabel(strokes-par):''),988,y+76,34,'#962820','right',700,720);
  text(t('png_km',{k:Math.round(km).toLocaleString('en-US')}),540,y+138,28,'#8A6E36','center');
  rule(1262,'#C5A25D',2);
  text('GolfCore (https://www.golfcore.org/)',540,1302,24,'#17382A','center');
  text('© OpenStreetMap contributors',540,1336,22,'#17382A','center');
  text(t('png_sim'),540,1368,20,'#6A645B','center',400,940);
  return c;
}
