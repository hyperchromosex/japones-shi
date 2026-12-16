import json,re,sys
rows=json.load(open('base.json'))
es={}
for f in ['es1.txt','es2.txt']:
    for line in open(f,encoding='utf-8'):
        line=line.rstrip('\n')
        if not line: continue
        i,t=line.split('|',1); es[int(i)]=t
assert len(es)==len(rows), (len(es),len(rows))
GOD={"u":"u","ku":"k","gu":"g","su":"s","tsu":"t","nu":"n","bu":"b","mu":"m","ru":"r"}
def vclass(x):
    w=x['w']
    if w=='行く': return 'v5k-s'
    for p in x['pos']:
        if p.startswith('Ichidan'): return 'v1'
        if p=='Godan verb - Iku/Yuku special class': return 'v5k-s'
        if p=="Godan verb with 'ru' ending (irregular verb)": return 'v5r-i'
        if p=='Godan verb - -aru special class': return 'v5aru'
        m=re.match(r"Godan verb with '(\w+)' ending$",p)
        if m: return 'v5'+GOD[m.group(1)]
        if p.startswith('Kuru'): return 'vk'
        if p=='suru verb - included': return 'vs-i'
    for p in x['pos']:
        if p=='adjective (keiyoushi)': return 'adj-i'
        if p.startswith('adjectival nouns'): return 'adj-na'
    return ''
out=[];seenid=set()
for i,x in enumerate(rows):
    w=x['w'].split(';')[0].strip()
    r=x['r']
    vs=' (する)' in r
    r=r.replace(' (する)','').replace('(〜を) ','')
    r=r.split(';')[0].strip()
    t=vclass(x)
    if w in ('いい',): t='adj-ii'
    if w.endswith('する') and not t: t='vs-i'
    if vs and not t: t='vs'
    if '～' in w or '〜' in w: t=''  # affixes: no conjugation
    alt=[a.strip() for a in x['w'].split(';')[1:]]
    d=dict(id=i,w=w,r=r,es=es[i],en=x['en'],lv=x['lv'])
    if t: d['t']=t
    if any('suru' in p for p in x['pos']) and t in ('','vs'): d['t']='vs'
    out.append(d)
js='// Vocabulario JLPT N5–N4. Fuente: open-anki-jlpt-decks (MIT), significados en inglés y clases gramaticales de JMdict (EDRDG, CC BY-SA 4.0).\nwindow.VOCAB='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n'
open(sys.argv[1],'w',encoding='utf-8').write(js)
import collections;print(len(out),collections.Counter(d.get('t','') for d in out))
