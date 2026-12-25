import json,os,glob
KEEP=['tpc-sawgrass','pebble-beach','augusta-national-gc','cypress-point','st-andrews-old-course','royal-county-down-golf-course','hirono-golf-club','the-clearwater-bay-golf-country-club','royal-melbourne-golf-club','cape-kidnappers-golf-course']
idx=json.load(open('data/src/courses_index.json'))
by={c['slug']:c for c in idx['courses']}
removed=[c['slug'] for c in idx['courses'] if c['slug'] not in KEEP]
assert len(removed)==48 and all(k in by for k in KEEP)
idx['courses']=[by[k] for k in KEEP]
q=[sum(c['q'][i] for c in idx['courses']) for i in range(3)]
idx['meta']['cov']={'courses':10,'holes':180,'osm_full':q[0],'osm_partial':q[1],'metadata_guided':q[2]}
json.dump(idx,open('data/src/courses_index.json','w'),ensure_ascii=False,separators=(',',':'))
for f in glob.glob('data/src/courses/*.json'):
    if os.path.basename(f)[:-5] not in KEEP: os.remove(f)
cov=json.load(open('data/api-coverage.json'))
json.dump({'v7':{'generated':'2026-12-25 UTC+8','courses':10,'holes':180,'osm_full':q[0],'osm_partial':q[1],'metadata_guided':q[2],'kept':KEEP,'removed':removed,'removed_data_archive':'versions/v6-20261225-0507/'},'previous':cov},open('data/api-coverage.json','w'),ensure_ascii=False,indent=1)
print(q,removed[:3],len(removed))
