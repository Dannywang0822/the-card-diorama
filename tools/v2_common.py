import json,os,time,urllib.request,urllib.parse,sys
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW=os.path.join(ROOT,'raw')
UA='Unveil18/2.0 (hobby golf diorama; one-time bake; github.com/Dannywang0822/the-card-diorama)'
def get(url,data=None,headers=None,timeout=90):
    req=urllib.request.Request(url,data=data,headers={'User-Agent':UA,**(headers or {})})
    return urllib.request.urlopen(req,timeout=timeout).read()
def cached(path,fn):
    p=os.path.join(RAW,path)
    if os.path.exists(p): return json.load(open(p))
    v=fn(); os.makedirs(os.path.dirname(p),exist_ok=True)
    json.dump(v,open(p+'.tmp','w'),ensure_ascii=False); os.replace(p+'.tmp',p); return v
