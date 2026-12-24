# Assign OSM golf=hole ways to GolfCore holes 1..18 (length within 20 %, DP over tee-after-green proximity).
from v2_common import *
import math,re
def load_courses(): return json.load(open(os.path.join(RAW,'gc_all.json')))['courses']
def proj(c):
    k=math.cos(math.radians(c['lat']))*111320
    return lambda lat,lon:((lon-c['lng'])*k,(lat-c['lat'])*110950)
def unproj(c,x,y): return (c['lat']+y/110950, c['lng']+x/(math.cos(math.radians(c['lat']))*111320))
def seglen(p): return sum(math.dist(p[i],p[i+1]) for i in range(len(p)-1))
OTHER=['jubilee','new course','eden','balgove','strathtyrum','yellow','valley','west','east','north','south','red','blue','par 3','par-3','short','academy','dyes valley','composite','irish','straits']
def osm(o):
    p=os.path.join(RAW,'osm2',o['course']['slug']+'.json')
    return json.load(open(p))['elements'] if os.path.exists(p) else None
def center(pts): return (sum(p[0] for p in pts)/len(pts), sum(p[1] for p in pts)/len(pts))
def yard_options(o,n):
    out=[o['layout']['holes'][n-1]['yards']]
    for t in o['layout'].get('tees') or []:
        hs=t.get('holes') or []
        for h in hs:
            if (h.get('position') or h.get('hole') or h.get('number'))==n and h.get('yards'): out.append(h['yards'])
    return out
def match(o,els=None):
    els=osm(o) if els is None else els
    if not els: return {}
    c=o['course']; M=proj(c); lay=(o['layout'].get('name') or '').lower()
    geo=lambda e:[M(g['lat'],g['lon']) for g in e['geometry']]
    greens=[center(geo(e)) for e in els if e.get('tags',{}).get('golf')=='green' and e.get('geometry')]
    cands={n:[] for n in range(1,19)}
    for e in els:
        t=e.get('tags',{})
        if t.get('golf')!='hole' or not e.get('geometry') or len(e['geometry'])<2: continue
        ref=str(t.get('ref','')).split(';')[0]
        num=re.search(r'\d+',ref)
        if not num: continue
        n=int(num.group(0))
        if not 1<=n<=18: continue
        line=geo(e)
        gd=lambda p:min((math.dist(p,g) for g in greens),default=1e9)
        if gd(line[0])+8<gd(line[-1]): line=line[::-1]
        yd=seglen(line)/0.9144
        err=min(abs(yd/y-1) for y in yard_options(o,n))
        if err>0.2: continue
        name=(t.get('name','')+' '+t.get('golf:course:name','')+' '+t.get('golf:course','')+' '+ref).lower()
        pen=sum(25 for w in OTHER if w in name and w not in lay)
        if lay and any(w in name for w in lay.split() if len(w)>3 and w not in('golf','club','course')): pen-=10
        cands[n].append({'line':line,'way':e['id'],'err':err,'cost':err*100+pen+math.hypot(*line[0])/300,'yd':yd})
    SKIP=55
    # DP: state = chosen candidate (or None) of the last hole that had one
    states={None:(0,[],None)}
    for n in range(1,19):
        nxt={}
        for key,(cost,path,end) in states.items():
            opts=[(None,cost+SKIP,end)]
            for i,cd in enumerate(cands[n]):
                tr=min(60,math.dist(end,cd['line'][0])/18) if end else 0
                if any(p and p['way']==cd['way'] for p in path): continue
                opts.append((cd,cost+cd['cost']+tr,cd['line'][-1]))
            for cd,cc,en in opts:
                k=(n,cd['way']) if cd else ('skip',key)
                if k not in nxt or cc<nxt[k][0]: nxt[k]=(cc,path+[cd],en)
        states=dict(sorted(nxt.items(),key=lambda kv:kv[1][0])[:40])
    best=min(states.values(),key=lambda v:v[0])
    return {n:cd for n,cd in enumerate(best[1],1) if cd}
