import sqlite3,json,sys
c=sqlite3.connect('jamdict.db')
V=json.load(open('base.json'))
order=[];seen=set()
for v in V:
  for ch in v['w'].split(';')[0]:
    if ('\u4e00'<=ch<='\u9fff') and ch not in seen: seen.add(ch); order.append(ch)
LV={'4':'N5','3':'N4','2':'N3','1':'N1'}
out=[]
for k in order:
  r=c.execute('select ID,stroke_count,jlpt,freq from character where literal=?',(k,)).fetchone()
  if not r: continue
  gids=[g for (g,) in c.execute('select ID from rm_group where cid=?',(r[0],))]
  q=','.join(map(str,gids)) or '0'
  es=[m for (m,) in c.execute(f"select value from meaning where gid in ({q}) and m_lang='es'")]
  en=[m for (m,) in c.execute(f"select value from meaning where gid in ({q}) and m_lang=''")]
  rd=c.execute(f'select r_type,value from reading where gid in ({q})').fetchall()
  on=[x for t,x in rd if t=='ja_on'][:3]
  kun=[]
  for t,x in rd:
    if t=='ja_kun' and not x.startswith('-') and not x.endswith('-'):
      if x not in kun: kun.append(x)
  kun=kun[:4]
  if not (es or en): continue
  d=dict(k=k,es=', '.join(es[:3]) if es else ', '.join(en[:3]),en=', '.join(en[:3]),on=on,kun=kun,s=r[1])
  if r[2] in LV: d['lv']=LV[r[2]]
  if r[3]: d['f']=int(r[3])
  out.append(d)
js='// Kanji de las palabras N5–N4. Fuente: KANJIDIC2 (EDRDG, CC BY-SA 4.0), significados en español incluidos.\nwindow.KANJI='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n'
open(sys.argv[1],'w',encoding='utf-8').write(js)
print(len(out), sum(1 for d in out if d['es']!=d['en']))
