import json,math,sys
from PIL import Image,ImageDraw,ImageFont
d=json.load(open('/workspace/golfcore-game/courses_verified.json'))
C={c['id']:c for c in d['courses']}
picks=[('st-andrews-old-course','17',434),('st-andrews-old-course','14',512),('pebble-beach','7',98),('pebble-beach','18',531),('hirono-golf-club','5',153),('hirono-golf-club','15',508),('tpc-sawgrass--stadium-course','17',128)]
col={'fairway':(90,150,80),'green':(40,200,110),'tee':(200,200,60),'bunker':(230,210,160),'water_hazard':(40,140,180),'lateral_water_hazard':(180,60,60),'water':(40,100,200),'wood':(20,70,30),'coastline':(0,0,0),'beach':(250,230,120),'hole':(255,0,0),'rough':(140,170,90),'cartpath':(150,150,150),'building':(90,60,60)}
canvas=Image.new('RGB',(2400,1200),(240,240,235))
for i,(cid,ref,yd) in enumerate(picks):
    c=C[cid]; j=json.load(open('raw/%s.json'%cid))
    k=math.cos(math.radians(c['lat']))*111320
    P=lambda g:((g['lon']-c['lng'])*k,(g['lat']-c['lat'])*110950)
    hs=[e for e in j['elements'] if e.get('tags',{}).get('golf')=='hole' and e['tags'].get('ref')==ref]
    def L(e): p=[P(g) for g in e['geometry']]; return sum(math.dist(p[a],p[a+1]) for a in range(len(p)-1))/.9144
    h=min(hs,key=lambda e:abs(L(e)-yd)); hp=[P(g) for g in h['geometry']]
    xs=[x for x,y in hp]; ys=[y for x,y in hp]
    cx=(min(xs)+max(xs))/2; cy=(min(ys)+max(ys))/2; R=max(max(xs)-min(xs),max(ys)-min(ys))/2+90
    s=600/(2*R)
    im=Image.new('RGB',(600,600),(240,240,235)); dr=ImageDraw.Draw(im)
    T=lambda p:((p[0]-cx)*s+300,300-(p[1]-cy)*s)
    def draw(geom,t,fill):
        q=[T(P(g)) for g in geom]
        if len(q)<2: return
        kk=t.get('golf') or t.get('natural') or ('building' if 'building' in t else None) or ('wood' if t.get('landuse')=='forest' else None)
        cc=col.get(kk)
        if not cc: return
        if geom[0]==geom[-1] and kk not in ('hole','coastline'): dr.polygon(q,fill=cc if fill else None,outline=(0,0,0))
        else: dr.line(q,fill=cc,width=3)
    order=['wood','fairway','rough','water','green','tee','bunker','water_hazard','lateral_water_hazard','cartpath','building','coastline']
    def key(e):
        t=e.get('tags',{}); kk=t.get('golf') or t.get('natural') or ''
        return order.index(kk) if kk in order else 0
    for e in sorted(j['elements'],key=key):
        t=e.get('tags',{})
        if e['type']=='way' and 'geometry' in e and t.get('golf')!='hole': draw(e['geometry'],t,True)
        if e['type']=='relation':
            for m in e.get('members',[]):
                if 'geometry' in m: draw(m['geometry'],t,False)
    dr.line([T(p) for p in hp],fill=(255,0,0),width=2); dr.ellipse([T(hp[-1])[0]-6,T(hp[-1])[1]-6,T(hp[-1])[0]+6,T(hp[-1])[1]+6],fill=(255,0,0))
    dr.text((8,8),'%s #%s %dm span'%(cid,ref,2*R),fill=(0,0,0))
    canvas.paste(im,((i%4)*600,(i//4)*600))
canvas.save('raw/candidates.png')
