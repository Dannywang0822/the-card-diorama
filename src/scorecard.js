import { canvas, drawSeal, fibres, rng } from './textures.js';
import { t, lang, cname, country } from './i18n.js';
const SERIF='Georgia, "Songti SC", "Noto Serif SC", "Noto Serif CJK SC", serif';
export function scoreLabel(d){ return d===0?'E':(d>0?'+'+d:String(d)); }
export function drawScorecard(rows, km){ // rows: [{course, n, rec, res}]
  const c=canvas(1080,1440), g=c.getContext('2d'), r=rng('paper');
  g.fillStyle='#F4EFE4'; g.fillRect(0,0,1080,1440); fibres(g,1080,1440,7000,r,'rgba(255,255,255,.5)','rgba(110,90,55,.09)');
  g.strokeStyle='#17382A'; g.lineWidth=6; g.strokeRect(36,36,1008,1368); g.lineWidth=1.5; g.strokeRect(52,52,976,1336);
  const text=(s,x,y,size,color='#17382A',align='left',weight=400,max)=>{ g.font=weight+' '+size+'px '+SERIF; g.fillStyle=color; g.textAlign=align; g.textBaseline='alphabetic'; g.fillText(s,x,y,max); };
  const rule=(y,col='rgba(23,56,42,.3)',w=1.5)=>{ g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.moveTo(92,y); g.lineTo(988,y); g.stroke(); };
  text(t('png_title').toUpperCase(),540,122,26,'#8A6E36','center'); text(t('title'),540,208,82,'#17382A','center',700,900); text(t('png_sub'),540,254,28,'#962820','center'); rule(286,'#C5A25D',3);
  let y=286, strokes=0, par=0;
  for (const row of rows){
    const d=row.res.strokes-row.rec[0]; strokes+=row.res.strokes; par+=row.rec[0];
    text(cname(row.course),92,y+46,31,'#17382A','left',700,600);
    text([country(row.course.cc),t('hole',{n:row.n}),t('par',{p:row.rec[0]}),row.rec[1]+' '+t('yd'),t(row.res.mode)].join(' · '),92,y+82,22,'#6A645B','left',400,600);
    drawSeal(g,768,y+52,40,'',scoreLabel(d),row.course.slug+row.n);
    text(t('strokes',{n:row.res.strokes}),868,y+62,24,'#17382A','center'); text(t('png_iq')+' '+row.res.iq,956,y+62,22,'#8A6E36','center',700);
    y+=104; rule(y);
  }
  text(t('png_total'),92,1272,32,'#17382A','left',700); text(scoreLabel(strokes-par)+'  ·  '+t('strokes',{n:strokes}),988,1272,34,'#962820','right',700,700);
  text(t('png_km',{k:Math.round(km).toLocaleString('en-US')}),540,1312,24,'#8A6E36','center');
  text('GolfCore (golfcore.org)  ·  © OpenStreetMap contributors (ODbL)',540,1348,21,'#17382A','center',400,940);
  text(t('png_sim'),540,1378,19,'#6A645B','center',400,940);
  return c;
}
