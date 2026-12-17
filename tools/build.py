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
import csv,sqlite3
c=sqlite3.connect('jamdict.db')
MARK=set()
for lvl in ['n5','n4']:
  for r in csv.DictReader(open(f'open-anki-jlpt-decks/src/{lvl}.csv',encoding='utf-8')):
    if '(する)' in r['reading']: MARK.add(r['expression'])
# Sustantivos que JMdict marca con する solo en acepciones raras: no se conjugan con する en la práctica.
NO_SURU={'交番','ノート','パン','プール','マッチ','泥棒','受付','ごちそう','都合','はっきり','プレゼント','タイプ',
  'かばん','すっと','とうとう','しっかり','しばらく','ひげ','すり','冷房','暖房','交通','病気','原因','意見','留守','水泳','急行'}
def first_sense_suru(w,r):
  q='''select e.idseq from Entry e join Kana k on k.idseq=e.idseq left join Kanji j on j.idseq=e.idseq where k.text=? and (j.text=? or ?=?)'''
  for idseq in dict.fromkeys(x for (x,) in c.execute(q,(r,w,w,r))):
    sid=c.execute('select min(ID) from Sense where idseq=?',(idseq,)).fetchone()[0]
    if any('suru' in p for (p,) in c.execute('select text from pos where sid=?',(sid,))): return True
  return False
# Correcciones manuales de clase gramatical (revisadas a mano)
T_FIX={'できる':'v1'}
NO_CONJ={'余り','いかが','大人','黄色','沢山','多分','まだ','もう','大抵','さっき','ぶどう','寝坊','味','オーバー','反対','一杯',
  '中々','随分','格好','楽しみ','ソフト','ない','そう','こう'}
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
    if w in T_FIX: d['t']=T_FIX[w]
    if w in NO_CONJ: d.pop('t',None)
    if d.get('t')=='vs' and (w in NO_SURU or not (x['w'] in MARK or first_sense_suru(w,r))): del d['t']
    out.append(d)
js='// Vocabulario JLPT N5–N4. Fuente: open-anki-jlpt-decks (MIT), significados en inglés y clases gramaticales de JMdict (EDRDG, CC BY-SA 4.0).\nwindow.VOCAB='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n'
open(sys.argv[1],'w',encoding='utf-8').write(js)
import collections;print(len(out),collections.Counter(d.get('t','') for d in out))
