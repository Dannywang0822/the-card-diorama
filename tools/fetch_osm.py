import json,urllib.request,urllib.parse,time,sys,os
d=json.load(open('/workspace/golfcore-game/courses_verified.json'))
ids=['st-andrews-old-course','pebble-beach','hirono-golf-club','tpc-sawgrass--stadium-course']
mirrors=['https://overpass.kumi.systems/api/interpreter','https://lz4.overpass-api.de/api/interpreter','https://overpass-api.de/api/interpreter']
for c in d['courses']:
    if c['id'] not in ids: continue
    f='raw/%s.json'%c['id']
    if os.path.exists(f): continue
    la,ln=c['lat'],c['lng']
    bb='%f,%f,%f,%f'%(la-0.016,ln-0.022,la+0.016,ln+0.022)
    q='[out:json][timeout:90];(way["golf"](%s);relation["golf"](%s);way["natural"~"water|coastline|wood|beach|bare_rock|cliff|scrub|sand"](%s);relation["natural"~"water|wood|beach"](%s);way["landuse"="forest"](%s);node["golf"](%s);way["building"](%s);way["highway"~"path|service|residential|unclassified|tertiary"](%s););out geom;'%((bb,)*8)
    ok=False
    for attempt in range(3):
        for m in mirrors:
            try:
                req=urllib.request.Request(m,data=urllib.parse.urlencode({'data':q}).encode(),headers={'User-Agent':'TheCardDiorama/1.0 (hobby golf diorama; one-time bake)'})
                raw=urllib.request.urlopen(req,timeout=120).read()
                j=json.loads(raw); assert len(j['elements'])>20
                open(f,'wb').write(raw); ok=True
                print(c['id'],m,len(j['elements']),j.get('osm3s',{}).get('timestamp_osm_base')); break
            except Exception as e: print(c['id'],m,repr(e)[:150])
        if ok: break
        time.sleep(15)
    time.sleep(3)
