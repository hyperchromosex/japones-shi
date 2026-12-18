# Genera data/kanji_extra.js: kanji parecidos (niai + KRADFILE + pares clásicos) y oraciones de ejemplo (Tatoeba vía OpenJLPT).
import json,re,gzip,sys
NIAI='/home/claude/ext/kanji-niai-similarity-yomitan/vendored_sources/niai/kanjis.json'
KRAD='pipdl2/jamdict-0.1a11.post2/jamdict/data/kradfile-u.gz'
OJ='/home/claude/evanclan/openjlpt/data/json'
src=open('../japones-shi/data/kanji.js').read(); K=json.loads(src[src.index('=')+1:src.rindex(';')]); st={x['k']:x['s'] for x in K}; ks=set(st)
vs=open('../japones-shi/data/vocab.js').read(); V=json.loads(vs[vs.index('=')+1:vs.rindex(';')]); vwords=[v['w'].replace('～','') for v in V]
# --- parecidos ---
krad={}
for line in gzip.open(KRAD,'rt',encoding='utf-8'):
  if line.startswith('#') or ':' not in line: continue
  k,rest=line.split(':',1); krad[k.strip()]=set(rest.split())
by={x['Character']:x for x in json.load(open(NIAI))}
pair={}
for a in ks:
  for s in (by.get(a) or {}).get('Similar',[]):
    b=s['Kanji']
    if b in ks and b!=a: k=tuple(sorted((a,b))); pair[k]=max(pair.get(k,0),s['Score'])
def jac(a,b):
  A,B=krad.get(a,set()),krad.get(b,set()); return len(A&B)/len(A|B) if A and B else 0
res={}
for (a,b),sc in pair.items():
  j=jac(a,b); ds=abs(st[a]-st[b])
  if sc>=0.75 or (sc>=0.6 and j>=0.5 and ds<=2):
    r=sc+0.3*j-0.02*ds
    res.setdefault(a,[]).append((r,b)); res.setdefault(b,[]).append((r,a))
# Pares clásicos que se confunden (grupos), tienen prioridad
GROUPS=['末未','土士','人入八','大犬太天','間問聞','開閉','今会','見貝','目自白','千干午牛','力刀','右石','待持特','読続','話語','主住注','王玉','水氷','校交','暑者','買売','書昼','字学','休体','何伺','由申','夕多','上下','二三','林森木','日曲']
sim={}
for g in GROUPS:
  for a in g:
    if a in ks: sim.setdefault(a,[]).extend([b for b in g if b!=a and b in ks])
for a,v in res.items():
  for s,b in sorted(v,reverse=True):
    if b not in sim.setdefault(a,[]): sim[a].append(b)
sim={a:v[:3] for a,v in sim.items() if v}
# --- oraciones ---
known=set()
for lv in ['n5','n4']:
  for k in json.load(open(f'{OJ}/kanji/{lv}.json')): known.add(k['character'])
sents={}
for lv in ['n5','n4','n3','n2','n1']:
  for v in json.load(open(f'{OJ}/vocab/{lv}.json')):
    for e in v.get('examples',[]):
      if e.get('furigana') and e.get('en'): sents[e['tatoeba_id']]=e
kin=lambda s:[c for c in s if '\u4e00'<=c<='\u9fff']
full=lambda e: not kin(re.sub(r'\{[^|}]+\|[^}]+\}','',e['furigana']))
ex={}
for k in ks:
  kw=[w for w in vwords if k in w]
  c=[e for e in sents.values() if k in e['ja'] and full(e) and 5<=len(e['ja'])<=26]
  c.sort(key=lambda e:(0 if any(w in e['ja'] for w in kw) else 1, sum(1 for ch in kin(e['ja']) if ch not in known), len(e['ja'])))
  ex[k]=[[e['furigana'],e['en'],e['tatoeba_id']] for e in c[:2]]
ex={k:v for k,v in ex.items() if v}
out=('// Kanji parecidos: niai (MIT) + KRADFILE (EDRDG, CC BY-SA 4.0) + pares clásicos.\n'
     '// Oraciones: Tatoeba (CC BY 2.0 FR) vía OpenJLPT (CC BY-SA 4.0), con furigana {kanji|lectura}.\n'
     'window.KSIM='+json.dumps(sim,ensure_ascii=False,separators=(',',':'))+';\nwindow.KEX='+json.dumps(ex,ensure_ascii=False,separators=(',',':'))+';\n')
open(sys.argv[1],'w',encoding='utf-8').write(out)
print('parecidos',len(sim),'ejemplos',len(ex))
for t in '食休大間末待注':print(t,sim.get(t),ex.get(t,[[0]])[0][0])
