import json,os,glob,collections
os.chdir('/workspace/the-card-diorama')
idx=json.load(open('data/courses_index.json'))
C=idx['courses']
holes={c['slug']:json.load(open('data/courses/%s.json'%c['slug']))['holes'] for c in C}
drop=[c for c in C if any(h['q']==0 for h in holes[c['slug']])]
keep=[c for c in C if c not in drop]
assert len(drop)==21 and len(keep)==58, (len(drop),len(keep))
assert all(c['q'][2]>0 for c in drop) and all(c['q'][2]==0 and all(h['q']>0 for h in holes[c['slug']]) and len(holes[c['slug']])==18 for c in keep)
def cov(l):
    hs=[h for c in l for h in holes[c['slug']]]
    return {'courses':len(l),'holes':len(hs),'osm_full':sum(h['q']==2 for h in hs),'osm_partial':sum(h['q']==1 for h in hs),'metadata_guided':sum(h['q']==0 for h in hs)}
idx['courses']=keep; idx['meta']['cov']=cov(keep)
json.dump(idx,open('data/courses_index.json','w'),ensure_ascii=False,separators=(',',':'))
for c in drop: os.remove('data/courses/%s.json'%c['slug'])
assert sorted(os.path.basename(p)[:-5] for p in glob.glob('data/courses/*.json'))==sorted(c['slug'] for c in keep)
a=json.load(open('data/api-coverage.json'))
print(json.dumps(a,ensure_ascii=False)[:3000])
new={'generated_at':a['generated_at'],'pruned_at':'2026-12-24T17:55:00+08:00',
 'total':cov(keep),'china_incl_hong_kong':cov([c for c in keep if c['cc'] in('cn','hk')]),'rest_of_world':cov([c for c in keep if c['cc'] not in('cn','hk')]),
 'removed_for_missing_osm':{'reason':'courses with any schematic (no OpenStreetMap) hole were removed from the shipped game; their data is kept in versions/v2-20261224-1659/','slugs':sorted(c['slug'] for c in drop)}}
for k,v in a.items():
    if k not in new and k not in ('total','china_incl_hong_kong','rest_of_world'): new['v2_fetch_'+k]=v
json.dump(new,open('data/api-coverage.json','w'),ensure_ascii=False,indent=1)
print(new['total'],new['china_incl_hong_kong'])
print(collections.Counter(c['region'] for c in keep), sum(1 for c in keep if c.get('sig_course')), sum(1 for c in keep if c['cc'] in('cn','hk')))
print('arch',sum(1 for c in keep if c.get('arch')),'year',sum(1 for c in keep if c.get('year')))
# copy
import re
def edit(p,pairs):
    s=open(p).read()
    for x,y in pairs:
        assert x in s,(p,x); s=s.replace(x,y)
    open(p,'w').write(s)
edit('taptap-play/game.json',[('79 座名场 1422 洞','58 座名场 1044 洞'),('79 座名场','58 座名场')])
edit('taptap-play/locales/zh-CN.json',[('79 座名场 1422 洞','58 座名场 1044 洞'),('79 座名场','58 座名场')])
edit('taptap-play/locales/en.json',[('79 courses, 1,422 holes','58 courses, 1,044 holes'),('79 courses','58 courses'),('79 Courses','58 Courses')])
edit('src/app.js',[("function renderTabs(){ const nav=$('#tabs'); nav.textContent=''; for (const k of TABS){","function renderTabs(){ const nav=$('#tabs'); nav.textContent=''; if (!COURSES.some(c=>inTab(c,save.tab))) save.tab='all'; for (const k of TABS.filter(k=>COURSES.some(c=>inTab(c,k)))){")])
s=open('src/i18n.js').read()
s=re.sub(r'标注“码数示意”的球洞没有 OSM 矢量，仅按真实码数画示意。','只收录 18 洞都有 OpenStreetMap 轮廓的球场；标注“OSM 部分”的球洞轮廓要素较少。',s)
s=s.replace('完整 {f} · 部分 {p} · 示意 {g}','完整 {f} · 部分 {p}').replace('full {f} · partial {p} · schematic {g}','full {f} · partial {p}')
m=re.findall(r'"aboutSim":"[^"]*"',s); print(m)
s=re.sub(r'(Holes marked[^.]*schematic[^.]*\.)','Only courses with OpenStreetMap outlines for all 18 holes are included; holes marked “OSM partial” have fewer mapped features.',s,flags=re.I)
open('src/i18n.js','w').write(s); print(re.findall(r'"aboutSim":"[^"]*"',s))
edit('README.md',[('79 famous courses (1,422 holes)','58 famous courses (1,044 holes)')])
edit('qa/audit.mjs',[('shanqin-bay-golf-course','mission-hills-golf-club-haikou-blackstone')])
s=open('qa/smoke.mjs').read(); print('smoke course:',re.findall(r"openCourse\('[^']+'\)",s))
s=s.replace('shanqin-bay-golf-course','mission-hills-golf-club-haikou-blackstone').replace('jinsha-lake-golf-club','mission-hills-golf-club-haikou-blackstone'); open('qa/smoke.mjs','w').write(s)
