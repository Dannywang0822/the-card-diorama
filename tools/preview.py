import json
from PIL import Image,ImageDraw
d=json.load(open('data/holes_osm.json'))
col={'fairway':(90,150,80),'green':(40,200,110),'tee':(200,200,60),'bunker':(230,210,160),'water':(40,120,190),'wood':(20,70,30),'rough':(150,170,100),'path':(120,120,120),'building':(100,60,60),'beach':(250,220,100),'scrub':(100,120,40),'rock':(90,90,90)}
cv=Image.new('RGB',(1632,600),(255,255,255))
for i,h in enumerate(d['holes']):
    W,H=h['halfW'],h['halfL']; T=lambda p:((p[0]+W)/(2*W)*408,(p[1]+H)/(2*H)*600)
    im=Image.new('RGB',(408,600),(205,215,190))
    if h['sea']:
        s=h['sea'];a=[];v=0
        for n in s['rle']: a+= [v*255]*n; v^=1
        m=Image.new('L',(s['w'],s['h']));m.putdata(a)
        im.paste((20,60,120),(0,0),m.resize((408,600)))
    order=['wood','rough','fairway','scrub','beach','water','tee','green','bunker','path','building','rock']
    for f in sorted(h['features'],key=lambda f:order.index(f['k'])):
        dr=ImageDraw.Draw(im)
        if f.get('open'): dr.line([T(p) for p in f['r'][0]],fill=col[f['k']],width=2); continue
        m=Image.new('1',(408,600),0)
        from PIL import ImageChops
        for r in f['r']:
            t=Image.new('1',(408,600),0); ImageDraw.Draw(t).polygon([T(p) for p in r],fill=1); m=ImageChops.logical_xor(m,t)
        im.paste(col[f['k']],(0,0),m)
    ImageDraw.Draw(im).line([T(p) for p in h['line']],fill=(255,0,0),width=2)
    ImageDraw.Draw(im).text((5,5),h['key'],fill=(0,0,0))
    cv.paste(im,(i*408,0))
cv.save('raw/baked.png')
