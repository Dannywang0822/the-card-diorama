#!/usr/bin/env python3
"""Bake cleaned, local-metre, tee->green aligned hole data from raw Overpass JSON -> data/holes_osm.json"""
import json,math,datetime
from PIL import Image,ImageDraw
src=json.load(open('/workspace/golfcore-game/courses_verified.json'))
C={c['id']:c for c in src['courses']}
PICKS=[('sawgrass','tpc-sawgrass--stadium-course',17),('pebble','pebble-beach',7),
       ('hirono','hirono-golf-club',15),('standrews','st-andrews-old-course',17)]
ASPECT=0.68
def seglen(p): return sum(math.dist(p[i],p[i+1]) for i in range(len(p)-1))
def segd(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1];L=dx*dx+dy*dy
    t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)) if L else 0
    return math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
def lined(p,l): return min(segd(p,l[i],l[i+1]) for i in range(len(l)-1))
def rings(members):
    """stitch multipolygon member ways into closed rings"""
    segs=[[(g['lon'],g['lat']) for g in m['geometry']] for m in members if m.get('geometry')]
    out=[]
    while segs:
        r=segs.pop(0)
        while r[0]!=r[-1]:
            for i,s in enumerate(segs):
                if s[0]==r[-1]: r+=s[1:]
                elif s[-1]==r[-1]: r+=s[::-1][1:]
                else: continue
                segs.pop(i);break
            else: break
        if len(r)>2: out.append(r)
    return out
def kind(t):
    g=t.get('golf')
    if g in('fairway','green','tee','bunker','rough'): return g
    if g in('water_hazard','lateral_water_hazard'): return 'water'
    if g=='cartpath' or 'highway' in t: return 'path'
    n=t.get('natural')
    if n=='water': return 'water'
    if n=='wood' or t.get('landuse')=='forest': return 'wood'
    if n in('beach','sand'): return 'beach'
    if n=='scrub': return 'scrub'
    if n in('bare_rock','cliff'): return 'rock'
    if 'building' in t or g=='clubhouse': return 'building'
    return None
out={'generated_at':datetime.datetime.now().astimezone().isoformat(timespec='seconds'),
 'attribution':['GolfCore (https://www.golfcore.org/)','© OpenStreetMap contributors'],
 'note':'Coordinates are real metres projected from OpenStreetMap, rotated so tee->green points to -z. Elevation, bunker depth, trees, wind and lies are stylised/simulated (not LiDAR).','holes':[]}
for key,cid,num in PICKS:
    c=C[cid]; j=json.load(open('raw/%s.json'%cid))
    h=c['holes'][num-1]; assert h['n']==num
    tee=c['tees'][c['default_tee']]
    k=math.cos(math.radians(c['lat']))*111320
    M=lambda lon,lat:((lon-c['lng'])*k,(lat-c['lat'])*110950)
    allholes=[e for e in j['elements'] if e.get('tags',{}).get('golf')=='hole' and e.get('geometry')]
    lines={e['id']:[M(g['lon'],g['lat']) for g in e['geometry']] for e in allholes}
    cands=[e for e in allholes if e['tags'].get('ref')==str(num) and (key!='sawgrass' or 'Stadium' in e['tags'].get('name',''))]
    best=min(cands,key=lambda e:abs(seglen(lines[e['id']])/0.9144-h['yards']))
    line=lines[best['id']]
    yards=seglen(line)/0.9144; diff=(yards/h['yards']-1)*100
    assert abs(diff)<=20,(key,diff)
    a,b=line[0],line[-1]; th=math.atan2(b[0]-a[0],b[1]-a[1])
    rot=lambda p:(p[0]*math.cos(th)-p[1]*math.sin(th), p[0]*math.sin(th)+p[1]*math.cos(th))
    rl=[rot(p) for p in line]
    xs=[p[0] for p in rl]; ys=[p[1] for p in rl]
    cx=(min(xs)+max(xs))/2; cy=(min(ys)+max(ys))/2
    pad=max(24,min(40,seglen(line)*0.12))
    H=max((max(ys)-min(ys))/2+pad, ((max(xs)-min(xs))/2+pad+8)/ASPECT, 80); W=H*ASPECT
    loc=lambda p:(rot(p)[0]-cx, -(rot(p)[1]-cy))
    r1=lambda p:[round(p[0],1),round(p[1],1)]
    feats=[]
    for e in j['elements']:
        t=e.get('tags',{}); kd=kind(t)
        if not kd or t.get('golf')=='hole': continue
        closed=True
        if e['type']=='way' and e.get('geometry'):
            pts=[(g['lon'],g['lat']) for g in e['geometry']]
            closed=pts[0]==pts[-1]
            if not closed and kd!='path': continue
            if kd=='path': closed=False
            rs=[pts]
        elif e['type']=='relation':
            rs=rings(e.get('members',[]))
        else: continue
        if not rs: continue
        mr=[[M(*p) for p in r] for r in rs]
        lr=[[loc(p) for p in r] for r in mr]
        ax=[p[0] for r in lr for p in r]; az=[p[1] for r in lr for p in r]
        if max(ax)<-W or min(ax)>W or max(az)<-H or min(az)>H: continue
        ctr=(sum(p[0] for p in mr[0])/len(mr[0]), sum(p[1] for p in mr[0])/len(mr[0]))
        d=lined(ctr,line)
        nearest=min(lines,key=lambda i:lined(ctr,lines[i]))
        f={'k':kd,'r':[[r1(p) for p in r] for r in lr]}
        if kd in('fairway','green','tee','bunker') and (nearest==best['id'] or d<30): f['own']=1
        if not closed: f['open']=1
        feats.append(f)
    # --- sea from coastline (OSM convention: water on the right of way direction)
    coast=[[loc(M(g['lon'],g['lat'])) for g in e['geometry']] for e in j['elements'] if e['type']=='way' and e.get('tags',{}).get('natural')=='coastline']
    sea=None
    gw,gh=204,300
    T=lambda p:((p[0]+W)/(2*W)*gw,(p[1]+H)/(2*H)*gh)
    if any(-W<p[0]<W and -H<p[1]<H for l in coast for p in l):
        im=Image.new('L',(gw,gh),0); dr=ImageDraw.Draw(im)
        for l in coast: dr.line([T(p) for p in l],fill=128,width=2)
        for l in coast:
            for i in range(len(l)-1):
                (x0,z0),(x1,z1)=l[i],l[i+1]; n=math.hypot(x1-x0,z1-z0)
                if n<0.5: continue
                # local frame is mirrored in z, so map-right = (-dz, dx)
                sx,sy=T(((x0+x1)/2-(z1-z0)/n*5,(z0+z1)/2+(x1-x0)/n*5))
                if 0<=sx<gw and 0<=sy<gh and im.getpixel((int(sx),int(sy)))==0: ImageDraw.floodfill(im,(int(sx),int(sy)),255)
        flat=[1 if v>=128 else 0 for v in im.getdata()]
        rle=[];cur=0;run=0
        for v in flat:
            if v==cur: run+=1
            else: rle.append(run);cur=v;run=1
        rle.append(run); sea={'w':gw,'h':gh,'rle':rle,'fraction':round(sum(flat)/len(flat),3)}
    counts={}
    for f in feats: counts[f['k']]=counts.get(f['k'],0)+1
    own={}
    for f in feats:
        if f.get('own'): own[f['k']]=own.get(f['k'],0)+1
    url=c['app_url']+('&' if '?' in c['app_url'] else '?')+'hole=%d'%num
    out['holes'].append({'key':key,'courseId':cid,'n':num,'par':h['par'],'yards':h['yards'],'si':h['si'],
      'tee':{'name':tee['name'],'cr':tee['course_rating'],'slope':tee['slope_rating'],'par':tee['par'],'yards':tee['yards']},
      'name':c['name'],'lat':c['lat'],'lng':c['lng'],'tz':c['timezone'],'url':url,
      'osm':{'way':best['id'],'name':best['tags'].get('name',''),'yards':round(yards),'diffPct':round(diff,1),'counts':counts,'own':own},
      'bearing':round(math.degrees(th)%360,1),'halfW':round(W,1),'halfL':round(H,1),
      'line':[r1(loc(p)) for p in line],'features':feats,'sea':sea})
    print(key,cid,'#%d'%num,best['tags'].get('name'),h['yards'],'->',round(yards),'%+.1f%%'%diff,'W%d H%d'%(W,H),'all',counts,'own',own,'sea',sea and sea['fraction'],url)
json.dump(out,open('data/holes_osm.json','w'),separators=(',',':'),ensure_ascii=False)
