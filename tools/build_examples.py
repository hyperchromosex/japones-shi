# Genera data/examples.js con oraciones reales de Tatoeba (vía OpenJLPT), analizadas con UniDic (fugashi):
#  - GMORE: oraciones extra para practicar cada punto de gramática (hueco en la partícula/forma exacta)
#  - KEX2:  varias oraciones por kanji, variando la palabra y la lectura
#  - KW2:   palabras extra (OpenJLPT, ligadas a JMdict) para kanji con menos de 3 palabras en el vocabulario
import json,re,sys,collections
import fugashi
OJ='/home/claude/evanclan/openjlpt/data/json'
T=fugashi.Tagger()
corpus=json.load(open('corpus.json'))
N54=set(k['character'] for lv in ['n5','n4'] for k in json.load(open(f'{OJ}/kanji/{lv}.json')))
kin=lambda s:[c for c in s if '\u4e00'<=c<='\u9fff']
def segs(f):
  out=[]; i=0
  for m in re.finditer(r'\{([^|}]+)\|([^}]+)\}',f):
    for ch in f[i:m.start()]: out.append((ch,ch,False))
    out.append((m.group(1),m.group(2),True)); i=m.end()
  for ch in f[i:]: out.append((ch,ch,False))
  return out
def full(e): return not kin(re.sub(r'\{[^|}]+\|[^}]+\}','',e['furigana']))
def blank_at(f,st,en):
  S=segs(f); bounds=[0]
  for s in S: bounds.append(bounds[-1]+len(s[0]))
  if st not in bounds or en not in bounds: return None
  pre=mid_b=mid_r=post=''; pos=0
  for (b,r,isk) in S:
    tok=('{'+b+'|'+r+'}') if isk else b
    if pos+len(b)<=st: pre+=tok
    elif pos>=en: post+=tok
    else: mid_b+=b; mid_r+=r
    pos+=len(b)
  return dict(f=pre+'＿＿'+post,a=mid_b,ar=mid_r)
def toks(plain):
  out=[]; pos=0
  for w in T(plain):
    s=w.surface; i=plain.find(s,pos)
    if i<0: return None
    f=w.feature; out.append(dict(s=s,st=i,en=i+len(s),p1=f.pos1,p2=f.pos2,lem=f.lemma or s,kana=f.kana or s,cf=f.cForm or '',p3=f.pos3 or '')); pos=i+len(s)
  return out
SENTS=[]
for e in corpus:
  if not full(e) or not (5<=len(e['ja'])<=28): continue
  plain=''.join(s[0] for s in segs(e['furigana']))
  if plain!=e['ja']: continue
  tk=toks(plain)
  if not tk or len(tk)<5 or re.search(r'[—…『』]',plain): continue
  easy=all(c in N54 for c in kin(plain))
  SENTS.append(dict(e=e,tk=tk,easy=easy,plain=plain))
print('oraciones analizadas',len(SENTS))

TIME=set('時 分 曜日 月 年 日 朝 晩 夜 昼 週末 午前 午後 春 夏 秋 冬'.split())
DEST={'行く','来る','帰る','着く','入る','戻る','出かける','乗る','上る','登る','向かう','引っ越す','参る','伺う'}
EXIST={'ある','居る','いる','住む','泊まる','残る','座る','立つ','勤める'}
GIVE={'上げる','あげる','貸す','教える','見せる','掛ける','会う','言う','送る','書く','聞く','渡す','返す','頼む','話す','答える','知らせる','くれる','呉れる','やる','遣る'}
MEANS={'バス','電車','車','自転車','タクシー','飛行機','地下鉄','船','ペン','鉛筆','箸','はし','手','電話','メール','ナイフ','フォーク','スプーン','歩き','手紙','声','鉛筆','ボールペン','インターネット','テレビ','ラジオ','新聞','エレベーター'}
PLACE_END=tuple('館 店 屋 室 園 場 校 駅 所 院 社 国 家 町 都 港 庭 堂 部屋 公園 会社 学校 病院'.split())
def istime(tk,i):
  p=tk[i-1]; q=tk[i-2] if i>=2 else None
  if p['s'].endswith('曜日') or p['s'] in ('朝','晩','夜','週末','午前','午後','春','夏','秋','冬','昼','夕方','誕生日','最後','最初'): return True
  if p['s'] in ('時','分','月','年','日') and q and (q['p2']=='数詞' or q['lem'] in ('何',)): return True
  return False
def pp(tk,i): return tk[i-2] if i-2>=0 else None
def nxt(tk,i,k=1): return tk[i+k] if i+k<len(tk) else None
def prv(tk,i,k=1): return tk[i-k] if i-k>=0 else None
def is_end(t): return t is None or t['p1']=='補助記号'
def verb_after(tk,i):
  for t in tk[i+1:i+5]:
    if t['p1']=='動詞': return t['lem'].split('-')[0]
    if t['p1']=='補助記号': break
  return None
def match(pid,tk,i):
  t=tk[i]; s=t['s']; n=nxt(tk,i); p=prv(tk,i)
  P=t['p1']=='助詞'; p2=t['p2']
  if pid=='wa': return P and s=='は' and p2=='係助詞' and p and p['p1'] in ('名詞','代名詞')
  if pid=='ga-subject': return P and s=='が' and p2=='格助詞' and not (n and n['lem'] in ('好き','嫌い','大好き','上手','下手'))
  if pid=='o': return P and s=='を' and p2=='格助詞'
  if pid.startswith('ni-'):
    if not (P and s=='に' and p2=='格助詞' and p): return False
    v=verb_after(tk,i)
    if pid=='ni-time': return istime(tk,i)
    if pid=='ni-destination': return v in DEST and p['p1'] in ('名詞','代名詞') and p['p3']!='サ変可能' and p['s'] not in ('気','手','先','目','耳','口','頭','前','間') and not istime(tk,i) and not (pp(tk,i) and pp(tk,i)['s']=='まで')
    if pid=='ni-location': return v in EXIST and not any(p['s'].endswith(x) for x in TIME)
    if pid=='ni-indirect-object': return v in GIVE and p['p1'] in ('名詞','代名詞') and not any(p['s'].endswith(x) for x in TIME)
  if pid=='e': return P and s=='へ' and p2=='格助詞'
  if pid in ('de-place','de-means'):
    if not (P and s=='で' and p2=='格助詞' and p and p['p1'] in ('名詞','代名詞')): return False
    w=p['lem'].split('-')[0]
    if pid=='de-means': return w in MEANS or p['s'].endswith('語')
    return p['s'].endswith(PLACE_END) and w not in MEANS and not p['s'].endswith('語')
  if pid=='to-and': return P and s=='と' and p2=='格助詞' and p and p['p1']=='名詞' and n and n['p1']=='名詞' and nxt(tk,i,2) and nxt(tk,i,2)['p1']=='助詞' and nxt(tk,i,2)['s'] in ('が','を','は','も','に','で')
  if pid=='to-with': return P and s=='と' and p2=='格助詞' and p and p['p1'] in ('名詞','代名詞') and not p['s'].endswith('度') and n and (n['lem'] in ('一緒','いっしょ') or (n['p1']=='動詞' and n['lem'].split('-')[0] in ('会う','話す','遊ぶ','喧嘩','結婚','付き合う','別れる','踊る')))
  if pid=='ya': return 'やいなや' not in ''.join(x['s'] for x in tk) and P and s=='や' and p and p['p1']=='名詞' and p['s'] not in ('今','いま') and n and n['p1']=='名詞'
  if pid=='mo': return P and s=='も' and p2=='係助詞' and p and p['p1'] in ('名詞','代名詞') and p['s'] not in ('ま','いつ','何','なに','誰','だれ','どこ','どれ','少し','一','ちっと') and p['p2']!='数詞' and not (pp(tk,i) and pp(tk,i)['p2']=='数詞')
  if pid=='no': return P and s=='の' and p2=='格助詞' and p and p['p1'] in ('名詞','代名詞') and n and n['p1']=='名詞'
  if pid=='kara-from': return P and s=='から' and p2=='格助詞'
  if pid=='made': return P and s=='まで' and p2=='副助詞'
  if pid=='ka-or': return P and s=='か' and p2=='副助詞' and p and p['p1']=='名詞' and p['lem'] not in ('訳','わけ','何','誰','何処') and n and n['p1']=='名詞'
  if pid=='ka-question': return P and s=='か' and p2=='終助詞' and is_end(n) and p and p['p1'] in ('助動詞','動詞')
  if pid=='ne': return P and s=='ね' and p2=='終助詞' and is_end(n)
  if pid=='yo': return P and s=='よ' and p2=='終助詞' and is_end(n)
  if pid=='desu': return s=='です' and t['p1']=='助動詞' and is_end(n)
  if pid=='da': return s=='だ' and t['p1']=='助動詞' and (is_end(n) or (n and n['s'] in ('から','けど','よ','ね')))
  if pid=='masu': return s=='ます' and t['p1']=='助動詞' and is_end(n)
  if pid=='te': return P and s in ('て','で') and p2=='接続助詞' and n and n['s']=='、' and p and p['p1']=='動詞' and p['s']!='どうし' and not (pp(tk,i) and pp(tk,i)['s']=='と')
  if pid=='kara-reason': return P and s=='から' and p2=='接続助詞' and p and i>1 and p['p1'] in ('動詞','助動詞','形容詞') and p['s'] not in ('て','で') and not p['cf'].startswith('連用形')
  if pid=='ga-but': return P and s=='が' and p2=='接続助詞'
  if pid=='kedo-keredomo': return P and s in ('けど','けれど','けれども') and p2=='接続助詞'
  if pid=='soshite': return s=='そして'
  if pid=='nani': return t['lem']=='何' and not (n and n['s'] in ('か','も','で','と','が','に','、','て','だ')) and t['kana'] in ('ナニ','ナン')
  if pid=='dare': return t['lem']=='誰' and not (n and n['s'] in ('か','も'))
  if pid=='doko': return t['lem'] in ('何処','どこ') and not (n and n['s'] in ('か','も'))
  if pid=='itsu': return t['s']=='いつ' and not (n and n['s'] in ('か','も','で','だっ','まで'))
  if pid=='doushite': return t['s']=='どうして' and not (n and n['s']=='も')
  if pid=='ga-suki-ga-kirai': return P and s=='が' and n and n['lem'] in ('好き','嫌い','大好き')
  if pid=='nani-ka': return P and s=='か' and p2=='副助詞' and p and p['lem'] in ('何','誰','何処','どこ')
  return False
# formas de varios tokens: (id, patrón sobre el texto plano, verificador)
def multi(pid,S):
  tk=S['tk']; out=[]
  for i,t in enumerate(tk):
    n=nxt(tk,i); n2=nxt(tk,i,2); n3=nxt(tk,i,3)
    if pid=='masen' and t['s']=='ませ' and n and n['s']=='ん' and not (n2 and n2['s']=='でし') and is_end(n2): out.append((t['st'],n['en']))
    if pid=='mashita' and t['s']=='まし' and n and n['s']=='た' and is_end(n2): out.append((t['st'],n['en']))
    if pid=='masen-deshita' and t['s']=='ませ' and n and n['s']=='ん' and n2 and n2['s']=='でし' and n3 and n3['s']=='た': out.append((t['st'],n3['en']))
    if pid=='deshita' and t['s']=='でし' and t['p1']=='助動詞' and n and n['s']=='た' and not (prv(tk,i) and prv(tk,i)['s']=='ん') and is_end(n2): out.append((t['st'],n['en']))
    if pid=='de-wa-arimasen-ja-nai':
      if t['s']=='で' and t['p1']=='助動詞' and n and n['s']=='は' and n2 and n2['s']=='あり' and n3 and n3['s']=='ませ' and nxt(tk,i,4) and nxt(tk,i,4)['s']=='ん' and is_end(nxt(tk,i,5)): out.append((t['st'],nxt(tk,i,4)['en']))
      if t['s']=='じゃ' and n and n['s']=='ない' and is_end(n2) and not (n2 and n2['s'] in ('？','?')) and prv(tk,i) and prv(tk,i)['p1'] in ('名詞','形状詞'): out.append((t['st'],n['en']))
    if t['p1']=='形容詞' and t['s'].endswith('く') and not t['lem'].startswith('無い') and t['s'] not in ('なく',) and pid in ('ku-nai-katta-ku-nakatta','kute','ku-naru'):
      if pid=='ku-nai-katta-ku-nakatta' and n and n['s']=='ない' and (is_end(n2) or (n2 and n2['s'] in ('です','よ','ね','。'))): out.append((t['en']-1,n['en']))
      if pid=='ku-nai-katta-ku-nakatta' and n and n['s']=='なかっ' and n2 and n2['s']=='た': out.append((t['en']-1,n2['en']))
      if pid=='kute' and n and n['s']=='て': out.append((t['en']-1,n['en']))
      if pid=='ku-naru' and n and n['lem'].startswith('成る'): out.append((t['en']-1,t['en']))
    if pid=='ku-nai-katta-ku-nakatta' and t['p1']=='形容詞' and t['s'].endswith('かっ') and n and n['s']=='た' and t['s'] not in ('なかっ',) and not t['lem'].startswith('無い'): out.append((t['en']-2,n['en']))
    if pid=='na-adjective' and t['p1']=='形状詞' and n and n['s']=='な' and n['p1']=='助動詞' and n2 and n2['p1']=='名詞': out.append((n['st'],n['en']))
    if pid=='na-de' and t['p1']=='形状詞' and n and n['s']=='で' and n['p1']=='助動詞' and n2 and (n2['s']=='、' or n2['p1'] in ('形容詞','形状詞')): out.append((n['st'],n['en']))
    if pid=='ni-naru' and t['p1'] in ('形状詞','名詞') and n and n['s']=='に' and n2 and n2['lem'].startswith('成る'): out.append((n['st'],n['en']))
    if pid=='doushite' and t['s']=='どう' and n and n['s']=='し' and n2 and n2['s']=='て' and not (n3 and n3['s']=='も'): out.append((t['st'],n2['en']))
    if pid=='te-kara' and t['s'] in ('て','で') and t['p2']=='接続助詞' and n and n['s']=='から' and n2 and n2['s']=='、': out.append((t['st'],n['en']))
  return out
G=open('../japones-shi/data/grammar.js').read()
GRAM=json.loads(G[G.index('window.GRAMMAR=')+15:G.rindex(';')])
used={e['f'] for p in GRAM for e in p['ex']}
GMORE={}
for p in GRAM:
  pid=p['id']; cands=[]
  for S in SENTS:
    if S['e']['furigana'] in used: continue
    spans=multi(pid,S) if pid in ('doushite','masen','mashita','masen-deshita','deshita','de-wa-arimasen-ja-nai','ku-nai-katta-ku-nakatta','kute','ku-naru','na-adjective','na-de','ni-naru','te-kara') else [(t['st'],t['en']) for i,t in enumerate(S['tk']) if match(pid,S['tk'],i)]
    if len(spans)!=1: continue   # una sola coincidencia: el hueco no es ambiguo
    b=blank_at(S['e']['furigana'],*spans[0])
    if not b: continue
    cands.append((0 if S['easy'] else 1, len(S['plain']), dict(f=S['e']['furigana'],en=S['e']['en'],t=S['e']['tatoeba_id'],b=b)))
  cands.sort(key=lambda x:(x[0],x[1]))
  seen=set(); pick=[]
  for _,_,c in cands:
    if c['f'] in seen: continue
    seen.add(c['f']); pick.append(c)
    if len(pick)>=20: break
  GMORE[pid]=pick
print('gramática extra:', {k:len(v) for k,v in GMORE.items()})
if len(sys.argv)>2 and sys.argv[2]=='review':
  for k,v in GMORE.items():
    for c in v[:6]: print(k,'|',c['b']['f'],'|',c['b']['a'])

# ---- Kanji: varias oraciones por kanji, variando palabra y lectura ----
K=open('../japones-shi/data/kanji.js').read(); KJ=json.loads(K[K.index('=')+1:K.rindex(';')])
KEX2={}
for kj in KJ:
  k=kj['k']; cs=[]
  for S in SENTS:
    if k not in S['plain']: continue
    # palabra (token) que contiene el kanji y lectura del segmento con furigana
    tok=next((t for t in S['tk'] if k in t['s']),None)
    rd=next((r for (b,r,isk) in segs(S['e']['furigana']) if isk and k in b),None)
    if not tok or not rd: continue
    cs.append((0 if S['easy'] else 1,len(S['plain']),tok['s'],rd,S['e']))
  cs.sort(key=lambda x:(x[0],x[1]))
  # ronda 1: una oración por cada (palabra, lectura) distinta; luego rellena
  pick=[];keys=set()
  for c in cs:
    key=(c[2],c[3])
    if key in keys: continue
    keys.add(key); pick.append(c)
    if len(pick)>=8: break
  for c in cs:
    if len(pick)>=8: break
    if c not in pick: pick.append(c)
  KEX2[k]=[[c[4]['furigana'],c[4]['en'],c[4]['tatoeba_id']] for c in pick]
print('kanji con oraciones:',sum(1 for v in KEX2.values() if v),'| promedio',round(sum(len(v) for v in KEX2.values())/len(KEX2),1),'| con 3+',sum(1 for v in KEX2.values() if len(v)>=3))

# ---- Palabras extra por kanji (para llegar a 3) ----
V=open('../japones-shi/data/vocab.js').read(); VOC=json.loads(V[V.index('=')+1:V.rindex(';')])
OJV=[x for lv in ['n5','n4','n3','n2','n1'] for x in json.load(open(f'{OJ}/vocab/{lv}.json'))]
import sqlite3
DB=sqlite3.connect('jamdict.db')
KW2={}
for kj in KJ:
  k=kj['k']; have=[v for v in VOC if k in v['w']]
  if len(have)>=3: continue
  extra=[]; ws={v['w'] for v in have}
  for x in OJV:
    w=x['word']
    if k in w and w not in ws and not re.search(r'[～〜]',w):
      extra.append([w,x['reading'],'; '.join(x['meanings'][:2]) if isinstance(x['meanings'],list) else str(x['meanings']),x['level']]); ws.add(w)
    if len(have)+len(extra)>=3: break
  if len(have)+len(extra)<3:
    # respaldo: palabras comunes de JMdict (prioridad ichi1/news1/spec1), forma más corta primero
    rows=DB.execute("select k.text,k.idseq,min(case p.text when 'ichi1' then 0 when 'spec1' then 1 when 'news1' then 2 when 'spec2' then 3 when 'ichi2' then 4 else 5 end) pr from Kanji k join KJP p on p.kid=k.ID where k.text like ? and p.text in ('ichi1','news1','spec1','ichi2','news2','spec2') group by k.ID order by pr,length(k.text)",('%'+k+'%',)).fetchall()
    for w,seq,_ in rows:
      if w in ws or re.search(r'[^\u4e00-\u9fff\u3040-\u309f]',w): continue
      rd=DB.execute('select text from Kana where idseq=? order by ID limit 1',(seq,)).fetchone()
      gl=DB.execute("select g.text from Sense s join SenseGloss g on g.sid=s.ID where s.idseq=? and (g.lang='eng' or g.lang is null) order by s.ID,g.rowid limit 2",(seq,)).fetchall()
      if not rd or not gl: continue
      extra.append([w,rd[0],'; '.join(x[0] for x in gl),'']); ws.add(w)
      if len(have)+len(extra)>=3: break
  if extra: KW2[k]=extra
print('kanji completados con palabras extra:',len(KW2),'| aún con menos de 3:',sum(1 for kj in KJ if len([v for v in VOC if kj['k'] in v['w']])+len(KW2.get(kj['k'],[]))<3))
# ---- Oraciones por palabra del vocabulario ----
kat=lambda h:''.join(chr(ord(c)+96) if 'ぁ'<=c<='ゖ' else c for c in h)
VEX={}
idx=collections.defaultdict(list)
for n,S in enumerate(SENTS):
  for t in S['tk']: idx[t['lem'].split('-')[0]].append(n)
for v in VOC:
  w=re.sub(r'[～〜]','',v['w']); r=v['r']
  if not w: continue
  hits=set(idx.get(w,[]))
  if kin(w) and len(w)>=2: hits|={n for n,S in enumerate(SENTS) if w in S['plain']} if len(hits)<5 else set()
  if not kin(w):
    hits={n for n in hits if any(t['lem'].split('-')[0]==w and t['s'].startswith(w[:1]) for t in SENTS[n]['tk'])}
  cs=sorted(hits,key=lambda n:(0 if SENTS[n]['easy'] else 1,len(SENTS[n]['plain'])))
  if cs: VEX[v['id']]=cs[:6]
print('palabras con oraciones:',len(VEX),'de',len(VOC))
# tabla compartida de oraciones
TAB=[];POS={}
def ref(e):
  key=e['furigana']
  if key not in POS: POS[key]=len(TAB); TAB.append([e['furigana'],e['en'],e['tatoeba_id']])
  return POS[key]
KEX2={k:[ref({'furigana':x[0],'en':x[1],'tatoeba_id':x[2]}) for x in v] for k,v in KEX2.items()}
VEX={i:[ref(SENTS[n]['e']) for n in v] for i,v in VEX.items()}
out=('// Oraciones de Tatoeba (CC BY 2.0 FR) vía OpenJLPT (CC BY-SA 4.0), analizadas con UniDic. Palabras extra: OpenJLPT (JMdict).\n'
  'window.GMORE='+json.dumps(GMORE,ensure_ascii=False,separators=(',',':'))+';\n'
  'window.SENT='+json.dumps(TAB,ensure_ascii=False,separators=(',',':'))+';\n'
  'window.VEX='+json.dumps(VEX,ensure_ascii=False,separators=(',',':'))+';\n'
  'window.KEX2='+json.dumps(KEX2,ensure_ascii=False,separators=(',',':'))+';\n'
  'window.KW2='+json.dumps(KW2,ensure_ascii=False,separators=(',',':'))+';\n')
open(sys.argv[1],'w',encoding='utf-8').write(out)
print('tamaño KB',len(out.encode())//1024)
