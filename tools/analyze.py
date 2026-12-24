import json,math
d=json.load(open('/workspace/golfcore-game/courses_verified.json'))
ids=['st-andrews-old-course','pebble-beach','hirono-golf-club','tpc-sawgrass--stadium-course']
for c in d['courses']:
    if c['id'] not in ids: continue
    j=json.load(open('raw/%s.json'%c['id']))
    k=math.cos(math.radians(c['lat']))*111320
    P=lambda g:((g['lon']-c['lng'])*k,(g['lat']-c['lat'])*110950)
    Y={h['n']:h['yards'] for h in c['holes']}
    holes=[e for e in j['elements'] if e.get('tags',{}).get('golf')=='hole' and 'geometry' in e]
    feats=[e for e in j['elements'] if e.get('tags',{}).get('golf') in ('fairway','green','tee','bunker','water_hazard','lateral_water_hazard') and 'geometry' in e]
    def segd(p,a,b):
        ax,ay=a;bx,by=b;dx,dy=bx-ax,by-ay;L=dx*dx+dy*dy
        t=max(0,min(1,((p[0]-ax)*dx+(p[1]-ay)*dy)/L)) if L else 0
        return math.hypot(p[0]-ax-t*dx,p[1]-ay-t*dy)
    print('==',c['id'],len(holes))
    rows=[]
    for h in holes:
        pts=[P(g) for g in h['geometry']]
        L=sum(math.dist(pts[i],pts[i+1]) for i in range(len(pts)-1))/0.9144
        r=h['tags'].get('ref','?')
        cnt={}
        for f in feats:
            q=[P(g) for g in f['geometry']]; cx=sum(x for x,y in q)/len(q); cy=sum(y for x,y in q)/len(q)
            if min(segd((cx,cy),pts[i],pts[i+1]) for i in range(len(pts)-1))<45:
                cnt[f['tags']['golf'][:3]]=cnt.get(f['tags']['golf'][:3],0)+1
        try: gy=Y[int(r)]
        except: gy=None
        print(r,h['tags'].get('name',''),h['tags'].get('golf:course:name',''),round(L),gy,'%.0f%%'%((L/gy-1)*100) if gy else '',cnt)
