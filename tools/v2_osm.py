# OpenStreetMap Overpass pull, one bbox per course, cached under raw/osm2/. Polite: 2 workers, back-off, mirrors.
from v2_common import *
import math, concurrent.futures as cf, random
MIRRORS=['https://overpass-api.de/api/interpreter','https://lz4.overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter']
def fetch(o):
    c=o['course']; s=c['slug']; la,ln=c['lat'],c['lng']
    dy=0.017; dx=dy/max(0.3,math.cos(math.radians(la)))
    bb='%f,%f,%f,%f'%(la-dy,ln-dx,la+dy,ln+dx)
    q=('[out:json][timeout:60];(way["golf"](%s);relation["golf"](%s);way["natural"~"^(water|coastline|wood|beach|scrub|sand)$"](%s);relation["natural"~"^(water|wood)$"](%s);way["building"](%s););out geom qt;')%((bb,)*5)
    p=os.path.join(RAW,'osm2',s+'.json')
    if os.path.exists(p): return s,'cached'
    for attempt in range(6):
        m=MIRRORS[(attempt+random.randrange(2))%3]
        try:
            j=json.loads(get(m,urllib.parse.urlencode({'data':q}).encode(),timeout=100))
            if j.get('remark') and 'error' in j['remark'].lower(): raise RuntimeError(j['remark'][:80])
            os.makedirs(os.path.dirname(p),exist_ok=True); json.dump(j,open(p,'w')); time.sleep(2)
            return s,'ok %d %s'%(len(j['elements']),m.split('/')[2])
        except Exception as e:
            print(s,m.split('/')[2],repr(e)[:80],flush=True); time.sleep(6+attempt*8)
    return s,'FAILED'
courses=json.load(open(os.path.join(RAW,'gc_all.json')))['courses']
with cf.ThreadPoolExecutor(2) as ex:
    for f in cf.as_completed([ex.submit(fetch,o) for o in courses]): print(*f.result(),flush=True)
print('DONE')
