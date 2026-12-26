# Genera data/compare.js para la pestaña Comparar (se carga solo al abrirla).
#  KC[kanji] = [es, on[], kun[], trazos, [paths SVG en orden de trazo], [palabras], [índices de oraciones]]
#  palabras: [w, lectura, significado, origen]  (origen 'v' = tu vocabulario (español), 'j' = JMdict (inglés))
#  CSENT = [[furigana, en, tatoeba_id], ...]
# Fuentes: KANJIDIC2 (significados y lecturas), KanjiVG (orden de trazos, CC BY-SA 3.0),
# JMdict (palabras), Tatoeba vía OpenJLPT (oraciones).
import sqlite3,json,re,sys,os
c=sqlite3.connect('jamdict.db')
J=lambda p:json.loads(open(p).read().split('=',1)[1].rsplit(';',1)[0])
KJ={k['k']:k for k in J('../japones-shi/data/kanji.js')}
VOC=J('../japones-shi/data/vocab.js')
corpus=json.load(open('corpus.json'))
first=lambda s:s.split(';')[0].split(',')[0].strip()
# kanji: jōyō (grados 1-6 y 8) + los de la app
lits=[r[0] for r in c.execute("select literal from character where grade in ('1','2','3','4','5','6','8')")]
for k in KJ:
  if k not in lits: lits.append(k)
def info(k):
  if k in KJ: x=KJ[k]; return x['es'],x['on'],x['kun'],x['s']
  r=c.execute('select ID,stroke_count from character where literal=?',(k,)).fetchone()
  gids=[g for (g,) in c.execute('select ID from rm_group where cid=?',(r[0],))]; q=','.join(map(str,gids)) or '0'
  es=[m for (m,) in c.execute(f"select value from meaning where gid in ({q}) and m_lang='es'")]
  en=[m for (m,) in c.execute(f"select value from meaning where gid in ({q}) and m_lang=''")]
  rd=c.execute(f'select r_type,value from reading where gid in ({q})').fetchall()
  on=[x for t,x in rd if t=='ja_on'][:3]; kun=[]
  for t,x in rd:
    if t=='ja_kun' and not x.startswith('-') and not x.endswith('-') and x not in kun: kun.append(x)
  return ', '.join((es or en)[:3]),on,kun[:4],r[1]
def strokes(k):
  f=f'kanjivg/kanji/{ord(k):05x}.svg'
  if not os.path.exists(f): return []
  s=open(f,encoding='utf-8').read()
  ps=re.findall(r'<path id="kvg:[0-9a-f]+-s(\d+)"[^>]*\sd="([^"]+)"',s)
  ps.sort(key=lambda x:int(x[0]))
  # compactar números a 1 decimal
  return [re.sub(r'(\d+\.\d)\d+',r'\1',d) for _,d in ps]
def words(k):
  out=[];seen=set()
  vs=[v for v in VOC if k in v['w'] and not re.search(r'[～〜]',v['w'])]
  vs.sort(key=lambda v:(0 if v['w']==k else 1,len(v['w'])))
  for v in vs[:4]: out.append([v['w'],v['r'],first(v['es']),'v']); seen.add(v['w'])
  if len(out)<4:
    rows=c.execute("select k.text,k.idseq,min(case p.text when 'ichi1' then 0 when 'spec1' then 1 when 'news1' then 2 when 'spec2' then 3 when 'ichi2' then 4 else 5 end) pr from Kanji k join KJP p on p.kid=k.ID where k.text like ? and p.text in ('ichi1','news1','spec1','ichi2','news2','spec2') group by k.ID order by pr,length(k.text)",('%'+k+'%',)).fetchall()
    for w,seq,_ in rows:
      if w in seen or re.search(r'[^\u4e00-\u9fff\u3040-\u309f]',w) or len(w)>4: continue
      rd=c.execute('select text from Kana where idseq=? order by ID limit 1',(seq,)).fetchone()
      gl=c.execute("select g.text from Sense s join SenseGloss g on g.sid=s.ID where s.idseq=? order by s.ID,g.rowid limit 1",(seq,)).fetchone()
      if not rd or not gl: continue
      out.append([w,rd[0],gl[0],'j']); seen.add(w)
      if len(out)>=4: break
  return out
def segs(f): return re.findall(r'\{([^|}]+)\|([^}]+)\}',f)
def full(e): return not re.search(r'[\u4e00-\u9fff]',re.sub(r'\{[^|}]+\|[^}]+\}','',e['furigana']))
SE=[e for e in corpus if 5<=len(e['ja'])<=45]
SE.sort(key=lambda e:(0 if full(e) and len(e['ja'])<=30 else 1,len(e['ja'])))
TAB=[];POS={}
def ref(e):
  if e['furigana'] not in POS: POS[e['furigana']]=len(TAB); TAB.append([e['furigana'],e['en'],e['tatoeba_id']])
  return POS[e['furigana']]
BYK={}
for e in SE:
  for b,r in segs(e['furigana']):
    for ch in set(b):
      pass
  for ch in set(e['ja']):
    if '\u4e00'<=ch<='\u9fff':
      sg=next(((b,r) for b,r in segs(e['furigana']) if ch in b),(ch,''))
      BYK.setdefault(ch,[]).append((sg[0],sg[1],e))
  for b,r in []:
    for ch in set(b):
      if '\u4e00'<=ch<='\u9fff': BYK.setdefault(ch,[]).append((b,r,e))
KC={}
for k in lits:
  es,on,kun,s=info(k)
  cand=BYK.get(k,[]); pick=[];keys=set()
  for b,r,e in cand:                      # una oración por cada palabra/lectura distinta
    if (b,r) in keys or any(p is e for p in pick): continue
    keys.add((b,r)); pick.append(e)
    if len(pick)>=6: break
  for b,r,e in cand:
    if len(pick)>=6: break
    if not any(p is e for p in pick): pick.append(e)
  KC[k]=[es,on,kun,s,strokes(k),words(k),[ref(e) for e in pick]]
print('kanji',len(KC),'sin trazos',sum(1 for v in KC.values() if not v[4]),'con 3+ oraciones',sum(1 for v in KC.values() if len(v[6])>=3),'con 3+ palabras',sum(1 for v in KC.values() if len(v[5])>=3))
out=('// Pestaña Comparar. KANJIDIC2 (EDRDG, CC BY-SA 4.0); orden de trazos: KanjiVG (Ulrich Apel, CC BY-SA 3.0, kanjivg.tagaini.net);\n'
     '// palabras: JMdict (EDRDG); oraciones: Tatoeba (CC BY 2.0 FR) vía OpenJLPT.\n'
     'window.CSENT='+json.dumps(TAB,ensure_ascii=False,separators=(',',':'))+';\n'
     'window.KC='+json.dumps(KC,ensure_ascii=False,separators=(',',':'))+';\n')
open(sys.argv[1],'w',encoding='utf-8').write(out); print('KB',len(out.encode())//1024)
