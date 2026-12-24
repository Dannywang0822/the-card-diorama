# Keyless enrichment: Open-Meteo elevation + 12-month wind climatology, Wikidata/Wikipedia.
from v2_common import *
from v2_match import *
import math, datetime
def retry(fn,tries=4,wait=20):
    for i in range(tries):
        try: return fn()
        except Exception as e:
            print('  retry',repr(e)[:90],flush=True)
            if i==tries-1: raise
            time.sleep(wait*(i+1))
def elev_points(o):
    c=o['course']; pts=[]
    m=match(o)
    for n,cd in sorted(m.items()):
        l=cd['line']; a=l[0]; g=l[-1]; L=seglen(l)/2; acc=0; mid=g
        for i in range(len(l)-1):
            d=math.dist(l[i],l[i+1])
            if acc+d>=L: f=(L-acc)/d if d else 0; mid=(l[i][0]+(l[i+1][0]-l[i][0])*f,l[i][1]+(l[i+1][1]-l[i][1])*f); break
            acc+=d
        pts+=[('h',n,'tee',a),('h',n,'mid',mid),('h',n,'green',g),('h',n,'gx',(g[0]+90,g[1])),('h',n,'gy',(g[0],g[1]+90))]
    for i in range(5):
        for j in range(5): pts.append(('grid',i,j,((i-2)*350,(j-2)*350)))
    return pts
_primary=[True]
def elevations(coords):
    lat=','.join('%.5f'%p[0] for p in coords); lon=','.join('%.5f'%p[1] for p in coords)
    if _primary[0]:
        try: return retry(lambda:json.loads(get('https://api.open-meteo.com/v1/elevation?latitude=%s&longitude=%s'%(lat,lon)))['elevation'],3,25),'open-meteo (Copernicus GLO-90)'
        except Exception as e: print('open-meteo elevation unavailable, falling back',e); _primary[0]=False
    loc='|'.join('%.5f,%.5f'%p for p in coords); time.sleep(1.2)
    return retry(lambda:[r['elevation'] for r in json.loads(get('https://api.opentopodata.org/v1/aster30m?locations='+loc))['results']]),'opentopodata (ASTER 30m)'
def do_elev(o):
    s=o['course']['slug']
    def run():
        pts=elev_points(o); vals=[]; src=set()
        for i in range(0,len(pts),100):
            v,sr=elevations([unproj(o['course'],*p[3]) for p in pts[i:i+100]]); vals+=v; src.add(sr); time.sleep(1)
        return {'source':sorted(src),'points':[[p[0],p[1],p[2],v] for p,v in zip(pts,vals)]}
    return cached('elev/'+s+'.json',run)
def do_wind(o):
    c=o['course']
    def run():
        u=('https://archive-api.open-meteo.com/v1/archive?latitude=%.4f&longitude=%.4f&start_date=2025-12-01&end_date=2026-11-30'
           '&daily=wind_speed_10m_mean,wind_speed_10m_max,wind_direction_10m_dominant,temperature_2m_mean,relative_humidity_2m_mean&wind_speed_unit=mph&timezone=auto')%(c['lat'],c['lng'])
        d=retry(lambda:json.loads(get(u)),5,30)['daily']; time.sleep(2.5)
        sec=[0]*16; sp=[x for x in d['wind_speed_10m_mean'] if x is not None]
        for s_,dr in zip(d['wind_speed_10m_mean'],d['wind_direction_10m_dominant']):
            if s_ is not None and dr is not None: sec[int((dr+11.25)%360//22.5)]+=s_
        mean=lambda a:sum(a)/len(a)
        mx=sorted(x for x in d['wind_speed_10m_max'] if x is not None)
        return {'mph':round(mean(sp),1),'gustMph':round(mx[int(len(mx)*0.75)],1),'fromDeg':round(sec.index(max(sec))*22.5),
          'tempC':round(mean([x for x in d['temperature_2m_mean'] if x is not None]),1),'rh':round(mean([x for x in d['relative_humidity_2m_mean'] if x is not None])),
          'days':len(sp),'period':'2025-12-01..2026-11-30'}
    return cached('wind/'+c['slug']+'.json',run)
def wd(params): return json.loads(get('https://www.wikidata.org/w/api.php?format=json&'+urllib.parse.urlencode(params),timeout=40))
def km(a,b,c,d):
    return math.hypot((a-c)*111,(b-d)*111*math.cos(math.radians(a)))
def do_wiki(o):
    c=o['course']
    def run():
        names=[c['name'],c['name'].replace('Golf Club','').replace('Golf Course','').replace('Golf Links','').split(' - ')[0].strip()]
        if c.get('native_name'): names.append(c['native_name'])
        ids=[]
        for nm in names:
            for r in retry(lambda:wd({'action':'wbsearchentities','search':nm,'language':'en','limit':7}),3,10).get('search',[]):
                if r['id'] not in ids: ids.append(r['id'])
            time.sleep(0.5)
        if not ids: return {}
        ents=retry(lambda:wd({'action':'wbgetentities','ids':'|'.join(ids[:30]),'props':'claims|sitelinks|labels|descriptions','languages':'en|zh|zh-hans'}),3,10).get('entities',{})
        for i in ids:
            e=ents.get(i) or {}; cl=e.get('claims',{})
            try: p=cl['P625'][0]['mainsnak']['datavalue']['value']
            except: continue
            desc=(e.get('descriptions',{}).get('en',{}).get('value','')+' '+e.get('labels',{}).get('en',{}).get('value','')).lower()
            if km(c['lat'],c['lng'],p['latitude'],p['longitude'])>4 or not ('golf' in desc or 'links' in desc): continue
            out={'qid':i}
            try: out['year']=int(cl['P571'][0]['mainsnak']['datavalue']['value']['time'][1:5])
            except: pass
            try:
                a=cl['P84'][0]['mainsnak']['datavalue']['value']['id']
                al=retry(lambda:wd({'action':'wbgetentities','ids':a,'props':'labels','languages':'en|zh|zh-hans'}),3,10)['entities'][a]['labels']
                out['architect']={k:v['value'] for k,v in al.items()}
            except Exception: pass
            for lg,site in (('en','enwiki'),('zh','zhwiki')):
                title=e.get('sitelinks',{}).get(site,{}).get('title')
                if not title: continue
                try:
                    j=json.loads(get('https://%s.wikipedia.org/api/rest_v1/page/summary/%s'%(lg,urllib.parse.quote(title.replace(' ','_'),safe='')),headers={'Accept-Language':'zh-cn'} if lg=='zh' else None,timeout=40))
                    x=j.get('extract','')
                    if lg=='zh': first=x.split('。')[0]+'。' if '。' in x else x
                    else:
                        import re
                        parts=re.split(r'(?<=[a-z0-9)]{2}\.)\s+(?=[A-Z])',x); first=parts[0]
                    if first and len(first)<320: out['blurb_'+lg]=first
                    out['wiki_'+lg]=title
                except Exception as ex: print('  wiki',repr(ex)[:60])
                time.sleep(0.4)
            return out
        return {}
    return cached('wiki/'+c['slug']+'.json',run)
if __name__=='__main__':
    what=sys.argv[1]
    for o in load_courses():
        s=o['course']['slug']
        if what=='elev' and osm(o) is None: print('no osm yet',s); continue
        try:
            r={'elev':do_elev,'wind':do_wind,'wiki':do_wiki}[what](o)
            print(what,s,len(r.get('points',[])) if what=='elev' else r.get('mph') if what=='wind' else r.get('qid'),flush=True)
        except Exception as e: print(what,s,'FAILED',repr(e)[:120],flush=True)
    print('DONE',what)
