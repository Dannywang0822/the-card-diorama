#!/usr/bin/env python3
"""raw caches (GolfCore public MCP, OSM Overpass, Open-Meteo, Wikidata) -> data/courses_index.json + data/courses/<slug>.json"""
import json,math,os,re,datetime,collections
from PIL import Image,ImageDraw
from v2_common import *
from v2_match import load_courses,proj,osm,match,seglen

FLAG=['tpc-sawgrass','pebble-beach','hirono-golf-club','st-andrews-old-course']
SIG={'tpc-sawgrass':[17,16,18],'pebble-beach':[7,8,18],'hirono-golf-club':[15,13,7],'st-andrews-old-course':[17,18,11],
 'augusta-national-gc':[12,13,16],'cypress-point':[16,15,17],'pinehurst-no-2':[5,2,18],'bethpage-black':[4,5,17],
 'the-carnoustie-championship-course':[6,16,18],'muirfield':[13,9,18],'royal-melbourne-golf-club':[6,5,10],'club-de-golf-valderrama':[4,17,11],
 'royal-troon-old':[8,11,18],'royal-county-down-golf-course':[9,4,3],'royal-birkdale-gc':[12,15,18],'royal-dornoch-championship':[14,6,3],
 'oakmont-cc':[3,8,18],'whistling-straits-irish':[7,17,18],'torrey-pines-south-course':[3,12,18],'bay-hill-golf-club':[6,18,17],'quail-hollow-club':[17,18,16],
 'harbour-town-gl':[18,17,13],'kiawah-island-golf-resort-the-ocean-course':[17,14,18],'tpc-scottsdale-stadium-course':[16,15,17],'tpc-blue-monster':[18,4,8]}
REGION={'cn':'Asia','hk':'Asia','jp':'Asia','kr':'Asia','th':'Asia','sg':'Asia','ae':'Asia','us':'Americas','ca':'Americas','mx':'Americas','gb':'Europe','ie':'Europe','es':'Europe','fr':'Europe','it':'Europe','au':'Oceania','nz':'Oceania','za':'Africa'}
LINKS=('st-andrews','carnoustie','muirfield','royal-troon','st-georges','county-down','birkdale','dornoch','north-berwick','lytham','liverpool','ballybunion','lahinch','kingsbarns','dunluce','turnberry','whistling','pacific-dunes','bandon','chambers','erin-hills','sand-hills','barnbougle')
COAST=('pebble','cypress','cabo','cabot','kidnappers','kiawah','harbour','torrey','olympic','shanqin','yalong','hainan-west','lu-hui-tou','clearwater','yas-links','nine-bridges-x')
def theme(s,cc):
    if any(k in s for k in LINKS): return 'links'
    if any(k in s for k in COAST): return 'coast'
    if s in('emirates-golf-club','tpc-scottsdale-stadium-course'): return 'desert'
    if s=='augusta-national-gc' or cc in('jp','kr'): return 'garden'
    if cc in('th','sg','hk') or (cc=='cn' and any(k in s for k in ('haikou','mission','genzon','jinsha-x'))) or s=='tpc-blue-monster': return 'tropical'
    return 'parkland'
CJK=re.compile('[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]')
def en_clean(s):
    if not s: return ''
    s=re.sub(r'\s*[\(（][^\)）]*[\)）]',lambda m:'' if CJK.search(m.group(0)) else m.group(0),s)
    return CJK.sub('',s).strip()
def kind(t):
    g=t.get('golf')
    if g in('fairway','green','tee','bunker'): return g
    if g in('water_hazard','lateral_water_hazard'): return 'water'
    if g=='cartpath' or t.get('highway') in('service','path','track','unclassified','residential'): return 'path'
    n=t.get('natural')
    if n=='water': return 'water'
    if n=='wood' or t.get('landuse')=='forest': return 'wood'
    if n in('beach','sand'): return 'beach'
    if n=='scrub': return 'scrub'
    if 'building' in t or g=='clubhouse': return 'building'
    return None
def rings(members):
    segs=[[(g['lon'],g['lat']) for g in m['geometry'] if g] for m in members if m.get('geometry') and m.get('role')!='inner']
    out=[]
    while segs:
        r=segs.pop(0)
        while r and r[0]!=r[-1]:
            for i,s in enumerate(segs):
                if s[0]==r[-1]: r+=s[1:]
                elif s[-1]==r[-1]: r+=s[::-1][1:]
                else: continue
                segs.pop(i);break
            else: break
        if len(r)>2: out.append(r)
    return out
def segd(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1];L=dx*dx+dy*dy
    t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)) if L else 0
    return math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
def lined(p,l): return min(segd(p,l[i],l[i+1]) for i in range(len(l)-1))
def simplify(p,eps):
    if len(p)<3: return p
    a,b=p[0],p[-1]; i,d=max(((i,segd(p[i],a,b)) for i in range(1,len(p)-1)),key=lambda x:x[1])
    if d<=eps: return [a,b]
    return simplify(p[:i+1],eps)[:-1]+simplify(p[i:],eps)
def clip(poly,box):
    x0,y0,x1,y1=box
    for axis,val,sign in((0,x0,1),(0,x1,-1),(1,y0,1),(1,y1,-1)):
        out=[]
        for i,c in enumerate(poly):
            p=poly[i-1]; ci=(c[axis]-val)*sign>=0; pi=(p[axis]-val)*sign>=0
            if ci!=pi:
                t=(val-p[axis])/(c[axis]-p[axis]); out.append((p[0]+(c[0]-p[0])*t,p[1]+(c[1]-p[1])*t))
            if ci: out.append(c)
        poly=out
        if not poly: break
    return poly
def bbox(p): xs=[a[0] for a in p]; ys=[a[1] for a in p]; return (min(xs),min(ys),max(xs),max(ys))
def hit(a,b,pad): return not(a[2]<b[0]-pad or a[0]>b[2]+pad or a[3]<b[1]-pad or a[1]>b[3]+pad)
def dm(p): # decimetre integers, delta-coded: first point absolute, then steps
    q=[(int(round(a[0]*10)),int(round(a[1]*10))) for a in p]
    return [v for i,a in enumerate(q) for v in ((a[0],a[1]) if not i else (a[0]-q[i-1][0],a[1]-q[i-1][1]))]
ASPECT=0.68
def sea_mask(line,coast):
    a,b=line[0],line[-1]; th=math.atan2(b[0]-a[0],b[1]-a[1])
    rot=lambda p:(p[0]*math.cos(th)-p[1]*math.sin(th), p[0]*math.sin(th)+p[1]*math.cos(th))
    rl=[rot(p) for p in line]; xs=[p[0] for p in rl]; ys=[p[1] for p in rl]
    cx=(min(xs)+max(xs))/2; cy=(min(ys)+max(ys))/2; pad=max(24,min(40,seglen(line)*0.12))
    H=max((max(ys)-min(ys))/2+pad, ((max(xs)-min(xs))/2+pad+8)/ASPECT, 80); W=H*ASPECT
    cl=[[(rot(p)[0]-cx, -(rot(p)[1]-cy)) for p in l] for l in coast]
    cl=[l for l in cl if hit(bbox(l),(-W,-H,W,H),0)]
    if not any(-W<p[0]<W and -H<p[1]<H for l in cl for p in l): return None
    gw,gh=204,300; T=lambda p:((p[0]+W)/(2*W)*gw,(p[1]+H)/(2*H)*gh)
    im=Image.new('L',(gw,gh),0); dr=ImageDraw.Draw(im)
    for l in cl: dr.line([T(p) for p in l],fill=128,width=2)
    for l in cl:
        for i in range(len(l)-1):
            (x0,z0),(x1,z1)=l[i],l[i+1]; n=math.hypot(x1-x0,z1-z0)
            if n<0.5: continue
            sx,sy=T(((x0+x1)/2-(z1-z0)/n*5,(z0+z1)/2+(x1-x0)/n*5))
            if 0<=sx<gw and 0<=sy<gh and im.getpixel((int(sx),int(sy)))==0: ImageDraw.floodfill(im,(int(sx),int(sy)),255)
    flat=[1 if v>=128 else 0 for v in im.getdata()]
    # a mostly-water result on a land hole means the coastline data flooded the wrong side: drop it
    if sum(flat)/len(flat)>0.75 or sum(flat)<40: return None
    on=sum(flat[min(gh-1,max(0,int(T(p)[1])))*gw+min(gw-1,max(0,int(T(p)[0])))] for p in ((rot(q)[0]-cx,-(rot(q)[1]-cy)) for q in (a,b)))
    if on: return None
    rle=[];cur=0;run=0
    for v in flat:
        if v==cur: run+=1
        else: rle.append(run);cur=v;run=1
    rle.append(run); return {'w':gw,'h':gh,'rle':rle}
def load(path):
    p=os.path.join(RAW,path)
    return json.load(open(p)) if os.path.exists(p) else None

def bake(o):
    meta,c,lay=o['meta'],o['course'],o['layout']; slug=c['slug']; M=proj(c)
    els=osm(o) or []; m=match(o,els)
    lines={n:simplify(cd['line'],0.5) for n,cd in m.items()}
    allb=None
    if lines:
        pts=[p for l in lines.values() for p in l]; b=bbox(pts); allb=(b[0]-200,b[1]-200,b[2]+200,b[3]+200)
    pool=[]; coast=[]
    for e in els:
        t=e.get('tags',{})
        if t.get('natural')=='coastline' and e.get('geometry'): coast.append([M(g['lat'],g['lon']) for g in e['geometry']]); continue
        kd=kind(t)
        if not kd or t.get('golf')=='hole' or not allb: continue
        closed=True
        if e['type']=='way' and e.get('geometry'):
            pts=[(g['lon'],g['lat']) for g in e['geometry']]; closed=pts[0]==pts[-1]
            if kd=='path': closed=False
            elif not closed: continue
            rs=[pts]
        elif e['type']=='relation': rs=rings(e.get('members',[]))
        else: continue
        out=[]
        eps={'green':0.5,'bunker':0.5,'tee':0.6,'fairway':0.9,'building':1.0,'path':1.5}.get(kd,2.0)
        for r in rs:
            mr=[M(lat,lon) for lon,lat in r]
            if not hit(bbox(mr),allb,0): continue
            if closed:
                mr=clip(mr[:-1],allb)
                if len(mr)<3: continue
                h=len(mr)//2; mr=simplify(mr[:h+1],eps)[:-1]+simplify(mr[h:]+[mr[0]],eps)[:-1]
                if len(mr)<3: continue
            else: mr=simplify(mr,eps)
            out.append(mr)
        if out: pool.append({'k':kd,'rings':out,'open':not closed,'bb':bbox([p for r in out for p in r])})
    elev=load('elev/%s.json'%slug); ev=collections.defaultdict(dict); allv=[]
    if elev:
        for tp,a,b,v in elev['points']:
            if v is None: continue
            allv.append(v)
            if tp=='h': ev[a][b]=v
    used={}; feats=[]; holes=[]; idx=[]
    for n,h in enumerate(lay['holes'],1):
        line=lines.get(n); q=0; rec={'n':n,'par':h['par'],'yards':h['yards'],'si':h.get('stroke_index')}
        rise=None
        if line:
            green=any(f['k']=='green' and min(math.dist(line[-1],((f['bb'][0]+f['bb'][2])/2,(f['bb'][1]+f['bb'][3])/2)),min(math.dist(line[-1],p) for r in f['rings'] for p in r))<30 for f in pool)
            fair=h['par']<=3 or any(f['k']=='fairway' and any(lined(p,line)<40 for r in f['rings'] for p in r) for f in pool)
            q=2 if green and fair else 1
            near=bbox(line); H=max(near[2]-near[0],near[3]-near[1])/2+90
            cx,cy=(near[0]+near[2])/2,(near[1]+near[3])/2
            sel=[]
            for i,f in enumerate(pool):
                pad=40 if f['k'] in('building','path') else 0
                if not hit(f['bb'],(cx-H,cy-H,cx+H,cy+H),-pad if pad else 0): continue
                if f['k'] in('building','path') and min(lined(p,line) for r in f['rings'] for p in r)>110: continue
                if i not in used:
                    used[i]=len(feats); x={'k':f['k'],'r':[dm(r) for r in f['rings']]}
                    if f['open']: x['open']=1
                    feats.append(x)
                sel.append(used[i])
            rec['line']=dm(line); rec['f']=sel
            if coast:
                s=sea_mask(line,coast)
                if s: rec['sea']=s
            e=ev.get(n)
            if e and all(k in e for k in('tee','mid','green','gx','gy')):
                rec['elev']=[round(e[k],1) for k in('tee','mid','green','gx','gy')]; rise=round(e['green']-e['tee'])
        rec['q']=q; holes.append(rec); idx.append([h['par'],h['yards'],h.get('stroke_index'),q,rise])
    wiki=load('wiki/%s.json'%slug) or {}; wind=load('wind/%s.json'%slug)
    arch={}
    ga=c.get('architect')
    if isinstance(ga,list): ga=', '.join(str(a.get('name',a) if isinstance(a,dict) else a) for a in ga)
    wa=wiki.get('architect') or {}
    if ga: arch={'en':en_clean(ga),'zh':wa.get('zh') or ga}
    elif wa: arch={'en':en_clean(wa.get('en','')),'zh':wa.get('zh') or wa.get('en','')}
    blurb={'en':en_clean(wiki.get('blurb_en','')),'zh':wiki.get('blurb_zh','')}
    yards=sum(h['yards'] for h in lay['holes']); par=sum(h['par'] for h in lay['holes'])
    tee=None
    for t in lay.get('tees') or []:
        if t.get('yards')==yards or sum((x.get('yards') or 0) for x in t.get('holes') or [])==yards:
            tee={'name':en_clean(t.get('name') or ''),'cr':t.get('rating'),'slope':t.get('slope')}; break
    sig=SIG.get(slug)
    if not sig:
        s1=next((i+1 for i,h in enumerate(holes) if h['si']==1),1); p3=next((i+1 for i,h in enumerate(holes) if h['par']==3),2)
        sig=[s1,p3] if s1!=p3 else [s1]
    # open on a mapped hole when the preferred signature hole has no OSM outline
    mapped=[h['n'] for h in holes if h['q']]
    if mapped and not holes[sig[0]-1]['q']: sig=[next((s for s in sig if holes[s-1]['q']),mapped[0])]+[s for s in sig if holes[s-1]['q']==0]
    cc=c['country']
    entry={'slug':slug,'name':en_clean(c['name']),'zh':meta.get('zh') or c.get('native_name') or c['name'],'cc':cc,'region':REGION.get(cc,'Other'),
      'city':en_clean(c.get('city') or ''),'lat':round(c['lat'],5),'lng':round(c['lng'],5),'tz':c['timezone'],'par':par,'yards':yards,
      'url':c.get('app_url') or c.get('url'),'tee':tee,'q':[sum(h['q']==k for h in holes) for k in(2,1,0)],
      'wind':{k:wind[k] for k in('mph','fromDeg','gustMph','tempC','rh')} if wind else None,
      'elev':{'min':round(min(allv)),'max':round(max(allv))} if allv else None,
      'arch':arch or None,'year':c.get('year_built') or wiki.get('year'),'sig':sig,'sig_course':bool(meta.get('verified')),'theme':theme(slug,cc),'holes':idx}
    lm=meta.get('layout') or ''
    if lm: entry['layout']=lm
    body={'slug':slug,'features':feats,'holes':holes,'blurb':blurb}
    return entry,body,{'elev':len(allv),'src':(elev or {}).get('source',[]),'wiki':bool(blurb['en'] or blurb['zh'])}

def main():
    os.makedirs(os.path.join(ROOT,'data/courses'),exist_ok=True)
    idx=[]; stats=[]; data=load_courses()
    for o in data:
        e,b,s=bake(o); idx.append(e); stats.append(s)
        json.dump(b,open(os.path.join(ROOT,'data/courses/%s.json'%e['slug']),'w'),separators=(',',':'),ensure_ascii=False)
    order=lambda e:(FLAG.index(e['slug']) if e['slug'] in FLAG else 10 if e['sig_course'] and e['cc']=='cn' else 11 if e['sig_course'] else 12 if e['cc'] in('cn','hk') else 13)
    pairs=sorted(zip(idx,stats),key=lambda p:order(p[0])); idx=[p[0] for p in pairs]
    holes=[h for e in idx for h in e['holes']]
    cn=[e for e in idx if e['cc'] in('cn','hk')]
    cnt=lambda es:{'courses':len(es),'holes':18*len(es),'osm_full':sum(e['q'][0] for e in es),'osm_partial':sum(e['q'][1] for e in es),'metadata_guided':sum(e['q'][2] for e in es)}
    cov=cnt(idx)
    now=datetime.datetime.now().astimezone().isoformat(timespec='seconds')
    meta={'generated_at':now,'cov':cov,'attribution':['GolfCore (golfcore.org)','© OpenStreetMap contributors (openstreetmap.org/copyright, ODbL)']}
    json.dump({'meta':meta,'courses':idx},open(os.path.join(ROOT,'data/courses_index.json'),'w'),separators=(',',':'),ensure_ascii=False)
    gc=json.load(open(os.path.join(RAW,'gc_all.json')))
    api={'generated_at':now,'total':cov,'china_incl_hong_kong':cnt(cn),'rest_of_world':cnt([e for e in idx if e not in cn]),
      'courses_with_any_osm_hole':sum(e['q'][2]<18 for e in idx),'courses_fully_18_mapped':sum(e['q'][2]==0 for e in idx),
      'elevation_samples':sum(s['elev'] for s in stats),'elevation_courses':sum(s['elev']>0 for s in stats),'elevation_sources':sorted({x for s in stats for x in s['src']}),
      'holes_with_elevation':sum(h[4] is not None for h in holes),
      'wind_courses':sum(e['wind'] is not None for e in idx),'wind_source':'Open-Meteo archive, daily values 2025-12-01..2026-11-30',
      'wiki_blurb_courses':sum(s['wiki'] for s in stats),'architect_courses':sum(bool(e['arch']) for e in idx),'opening_year_courses':sum(bool(e['year']) for e in idx),
      'skipped':gc.get('skipped'),
      'not_accessed':['GolfCore REST api.golfcore.org/v1 (key required)','golfdata / any paid or private API key','no key file was read'],
      'sources':['GolfCore public keyless MCP (mcp.golfcore.org) + verified course list','OpenStreetMap Overpass API','Open-Meteo elevation & archive','Wikidata / Wikipedia'],
      'per_course':[{'slug':e['slug'],'full':e['q'][0],'partial':e['q'][1],'guided':e['q'][2]} for e in idx]}
    json.dump(api,open(os.path.join(ROOT,'data/api-coverage.json'),'w'),indent=1,ensure_ascii=False)
    print(json.dumps({k:v for k,v in api.items() if k not in('per_course','skipped')},ensure_ascii=False))
    print('zero-OSM:',[e['slug'] for e in idx if e['q'][2]==18])
    print('CN:',[(e['slug'],e['q']) for e in cn])
    sz=[os.path.getsize(os.path.join(ROOT,'data/courses',f)) for f in os.listdir(os.path.join(ROOT,'data/courses'))]
    print('files',len(sz),'total MiB',sum(sz)/2**20,'max KiB',max(sz)/1024,'index KiB',os.path.getsize(os.path.join(ROOT,'data/courses_index.json'))/1024)
if __name__=='__main__': main()
