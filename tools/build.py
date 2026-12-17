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
T_FIX={'できる':'v1','心配':'vs'}
FIX_W={'伯父':('叔父さん','おじさん'),'いただく':('いただく','いただく'),'お金持ち':('お金持ち','おかねもち'),'堅':('固い','かたい'),
  '真中':('真ん中','まんなか'),'回る、回す':('回る','まわる'),'パート (タイム)':('パート','パート'),'スーパー (マーケット)':('スーパー','スーパー'),
  'ラジオカセ':('ラジカセ','ラジカセ'),'ゆっくりと':('ゆっくり','ゆっくり'),'～(て) しまう':('～てしまう','～てしまう'),
  '～(に) よると':('～によると','～によると'),'落る':('落ちる','おちる'),'終る':('終わる','おわる'),'曲る':('曲がる','まがる'),
  '楽む':('楽しむ','たのしむ'),'落す':('落とす','おとす'),'～(に) ついて':('～について','～について')}
NO_CONJ={'余り','いかが','大人','黄色','沢山','多分','まだ','もう','大抵','さっき','ぶどう','寝坊','味','オーバー','反対','一杯',
  '中々','随分','格好','楽しみ','ソフト','ない','そう','こう','ゆっくり','レポート'}
out=[];seenid=set()
def lookup_pos(w,r):
  q='''select distinct p.text from Entry e join Kana k on k.idseq=e.idseq left join Kanji j on j.idseq=e.idseq join Sense s on s.idseq=e.idseq join pos p on p.sid=s.ID where k.text=? and (j.text=? or ?=?)'''
  return [x[0] for x in c.execute(q,(r,w,w,r))]
for i,x in enumerate(rows):
    w=x['w'].split(';')[0].strip()
    r=x['r']
    vs=' (する)' in r or x['w'] in MARK
    r=r.replace(' (する)','').replace('(〜を) ','')
    r=r.split(';')[0].strip()
    # Correcciones verificadas contra JMdict
    if r.endswith('する') and not w.endswith('する'): r=r[:-2]; vs=True
    if w in FIX_W: w,r=FIX_W[w]
    if not r: r=w
    pos=lookup_pos(w.replace('～',''),r.replace('～','')) or x['pos']
    t=vclass(dict(w=w,pos=pos))
    if w in ('いい',): t='adj-ii'
    if w.endswith('する') and not t: t='vs-i'
    if '～' in w or '〜' in w: t=''  # afijos: no se conjugan
    if t in ('',) and (vs or any('suru' in p for p in pos)): t='vs'
    if '～' in w or '〜' in w: t=''
    d=dict(id=i,w=w,r=r,es=es[i],en=x['en'],lv=x['lv'])
    if t: d['t']=t
    if w in T_FIX: d['t']=T_FIX[w]
    if w in NO_CONJ: d.pop('t',None)
    if d.get('t')=='vs' and (w in NO_SURU or not (vs or first_sense_suru(w,r))): del d['t']
    out.append(d)
js='// Vocabulario JLPT N5–N4. Fuente: open-anki-jlpt-decks (MIT), significados en inglés y clases gramaticales de JMdict (EDRDG, CC BY-SA 4.0).\nwindow.VOCAB='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n'
open(sys.argv[1],'w',encoding='utf-8').write(js)
import collections;print(len(out),collections.Counter(d.get('t','') for d in out))
