# Public, keyless GolfCore MCP only (https://mcp.golfcore.org/mcp). No API keys are read or used.
from v2_common import *
def rpc(args):
    raw=get('https://mcp.golfcore.org/mcp',json.dumps({'jsonrpc':'2.0','id':1,'method':'tools/call','params':{'name':'search','arguments':args}}).encode(),
        {'Content-Type':'application/json','Accept':'application/json, text/event-stream'}).decode()
    if raw.startswith(('event','data:')): raw=''.join(l[5:] for l in raw.splitlines() if l.startswith('data:'))
    res=json.loads(raw)['result']
    sc=res.get('structuredContent')
    if sc: return sc
    return json.loads(res['content'][0]['text'])
ver=json.load(open('/workspace/golfcore-game/courses_verified.json'))['courses']
EXTRA=['cabo-del-sol','emirates-golf-club','kawana-hotel-fuji-course','majlis-course','royal-troon-old','shinnecock-hills-golf-club','the-royal-st-georges-golf-club']
# (query, preferred Chinese display label). Labels are UI translations, not GolfCore data.
Q=[('Royal County Down','皇家郡唐'),('Royal Portrush','皇家波特拉什'),('Royal Birkdale','皇家伯克戴尔'),('Turnberry Ailsa','特恩贝里'),('Royal Dornoch','皇家多诺赫'),('North Berwick West Links','北贝里克'),('Royal Lytham St Annes','皇家莱瑟姆'),
('Royal Liverpool Hoylake','皇家利物浦'),('Ballybunion','巴利邦宁'),('Lahinch Golf Club','拉欣奇'),('Kingsbarns Golf Links','金斯巴恩斯'),('Oakmont Country Club','奥克蒙特'),('Merion Golf Club','梅里恩'),('Pine Valley Golf Club','松树谷（派恩瓦利）'),
('Winged Foot Golf Club','翼脚'),('Whistling Straits','啸峡'),('Kiawah Island Ocean Course','基洼岛海洋球场'),('Pacific Dunes Bandon','太平洋沙丘'),('Bandon Dunes','班登沙丘'),('TPC Scottsdale Stadium','斯科茨代尔 TPC'),('Torrey Pines South','托里松南场'),
('Riviera Country Club Pacific Palisades','里维埃拉'),('Harbour Town Golf Links','港镇'),('Bay Hill Club','湾丘'),('Quail Hollow Club','鹌鹑谷'),('East Lake Golf Club Atlanta','东湖'),('Olympic Club Lake Course','奥林匹克俱乐部'),('Chambers Bay','钱伯斯湾'),
('Erin Hills','艾琳丘'),('Fairmont Banff Springs','班夫温泉'),('Cabot Cliffs','卡伯特悬崖'),('Barnbougle Dunes','巴恩布格尔沙丘'),('Cape Kidnappers','绑匪角'),('Kingston Heath','金斯顿希思'),('New South Wales Golf Club La Perouse','新南威尔士'),
('Leopard Creek','豹溪'),('Le Golf National Albatros','法国国家高尔夫'),('Marco Simone Golf','马可西蒙尼'),('Yas Links Abu Dhabi','亚斯林克斯'),('Sentosa Golf Club Serapong','圣淘沙'),('Black Mountain Golf Club Hua Hin','黑山'),
('Jack Nicklaus Golf Club Korea','韩国尼克劳斯'),('Naruo Golf Club','鸣尾'),('Sheshan International Golf Club','佘山国际'),('Mission Hills Shenzhen World Cup Course','观澜湖深圳'),('Spring City Golf Lake Resort Kunming','春城湖畔'),('Tomson Shanghai Pudong Golf','汤臣浦东'),
('Hong Kong Golf Club Fanling','香港粉岭'),('Clearwater Bay Golf Country Club','清水湾'),('Genzon Golf Club Shenzhen','正中高尔夫'),('Nanshan International Golf Club','南山国际'),('Lake Malaren Golf Shanghai','美兰湖'),('Dunes at Shenzhou Peninsula','神州半岛沙丘'),
('Taiheiyo Club Gotemba','太平洋御殿场'),('Doral Blue Monster','蓝色怪兽'),('Inverness Club','因弗内斯'),('Sand Hills Golf Club Mullen Nebraska','沙丘俱乐部')]
def norm(s): return set(w for w in ''.join(ch if ch.isalnum() else ' ' for ch in s.lower()).split() if w not in('golf','club','the','course','country','links','at'))
picked={}
for c in ver: picked[c['slug']]={'slug':c['slug'],'zh':c['name_zh'],'layout':c.get('layout'),'verified':True,'id':c['id']}
for s in EXTRA: picked.setdefault(s,{'slug':s,'zh':None})
log=[]
for q,zh in Q:
    try:
        cs=cached('gc/q_'+q.replace(' ','_')+'.json',lambda:rpc({'query':q,'scope':['courses'],'limit':6})).get('courses',[])
    except Exception as e: log.append((q,'error '+repr(e)[:80])); continue
    good=[c for c in cs if c.get('coverage',{}).get('scorecard') and c.get('coverage',{}).get('traced') and c.get('lat') and len(norm(q)&norm(c['name']+' '+(c.get('city') or '')))>=max(1,min(2,len(norm(q))))]
    if not good: log.append((q,'no confident match: '+', '.join(c['name'] for c in cs[:3]))); continue
    picked.setdefault(good[0]['slug'],{'slug':good[0]['slug'],'zh':zh,'q':q}); time.sleep(0.6)
for q,zh in [('Royal Portrush','皇家波特拉什'),('Turnberry Ailsa','特恩贝里'),('Olympic Club Lake Course','奥林匹克俱乐部'),('Leopard Creek','豹溪'),('Sentosa Golf Club Serapong','圣淘沙')]:
    cs=json.load(open(os.path.join(RAW,'gc/q_'+q.replace(' ','_')+'.json'))).get('courses',[])
    names={'Royal Portrush':'Dunluce Links','Turnberry Ailsa':'Turnberry','Olympic Club Lake Course':'The Olympic Club','Leopard Creek':'Leopard Creek Club Golf','Sentosa Golf Club Serapong':'The Serapong'}
    for c in cs:
        if c['name']==names[q]: picked.setdefault(c['slug'],{'slug':c['slug'],'zh':zh})
picked.pop('spring-lake-country-club-us',None)
for s,z in {'cabo-del-sol':'卡波德尔索尔','emirates-golf-club':'阿联酋俱乐部','kawana-hotel-fuji-course':'川奈富士','royal-troon-old':'皇家特隆','shinnecock-hills-golf-club':'辛纳科克山','the-royal-st-georges-golf-club':'皇家圣乔治','hong-kong-golf-club-new-course':'香港高球会新场','whistling-straits-irish':'啸峡爱尔兰场','mission-hills-golf-club-haikou-blackstone':'观澜湖黑石'}.items():
    if s in picked: picked[s]['zh']=z
out=[]
for s,m in picked.items():
    try:
        d=cached('gc/s_'+s+'.json',lambda:rpc({'query':s,'scope':['slug','scorecards']}))
        c=[x for x in d.get('courses',[]) if x.get('slug')==s] or d.get('courses',[])
        c=c[0]
        lay=c.get('layouts') or []
        ok=[L for L in lay if len(L.get('holes') or [])>=18 and all(h.get('par') and h.get('yards') for h in L['holes'][:18])]
        if not ok: log.append((s,'no complete 18-hole card')); continue
        want=m.get('layout'); L=next((x for x in ok if want and x.get('name')==want),None) or (next((x for x in ok if any(k in (x.get('name') or '') for k in ('Championship','Stadium','Old','South','West','Lake','Ocean','World'))),ok[0]))
        out.append({'meta':m,'course':c,'layout':L})
        time.sleep(0.4)
    except Exception as e: log.append((s,'error '+repr(e)[:100]))
json.dump({'courses':out,'skipped':log},open(os.path.join(RAW,'gc_all.json'),'w'),ensure_ascii=False)
print('courses',len(out)); print('skipped',log)
for o in out: c=o['course']; print(c['slug'],'|',c['name'],'|',c.get('country'),'|',o['layout'].get('name'),len(o['layout'].get('tees') or []),(c.get('coverage') or {}).get('traced'))
