# Genera data/grammar.js: lecciones de gramática.
# Explicaciones: traducidas al español desde OpenJLPT (explicaciones originales revisadas, CC BY-SA 4.0).
# Ejemplos: los de OpenJLPT y, para palabras interrogativas y そして, oraciones de Tatoeba (CC BY 2.0 FR) por id.
import json,re,sys
OJ='/home/claude/evanclan/openjlpt/data/json'
G={x['id']:x for lv in ['n5','n4'] for x in json.load(open(f'{OJ}/grammar/{lv}.json'))}
TAT={}
for lv in ['n5','n4','n3','n2','n1']:
  for v in json.load(open(f'{OJ}/vocab/{lv}.json')):
    for e in v.get('examples',[]):
      if e.get('furigana'): TAT[e['tatoeba_id']]=e
def ex_src(i, only=None):
  xs=G[i]['examples']; return [ (e.get('furigana') or e['ja'],e['en'],None) for k,e in enumerate(xs) if only is None or k in only]
def ex_tat(*ids): return [(TAT[i]['furigana'],TAT[i]['en'],i) for i in ids]

UNITS=[('part','Partículas'),('estr','Estructura de la oración'),('adji','Adjetivos い'),('adjna','Adjetivos な'),('conx','Conexión de oraciones'),('preg','Preguntas')]
PART=['は','が','を','に','へ','で','と','や','も','の','から','まで','か','ね','よ']
P=[]  # (id, unidad, patrón, nombre, explicación, formación, ejemplos, respuestas, distractores, excluir)
def add(id,unit,pat,name,expl,form,exs,ans,dis=None,excl=()):
  P.append(dict(id=id,u=unit,p=pat,n=name,x=expl,f=form,ex=exs,ans=ans,dis=dis,excl=list(excl)))

# ---- 1. Partículas ----
add('wa','part','〜は','Tema de la oración','Marca el tema: «en cuanto a…». Se escribe は pero se pronuncia «wa». Presenta de qué trata la oración; la información importante viene después.','Sustantivo + は',ex_src('wa'),['は'],excl=['が','も'])
add('ga-subject','part','〜が','Sujeto','Marca el sujeto y señala información nueva o en foco. Las palabras interrogativas (だれ, 何) usan が, nunca は, cuando son sujeto. También va con 好き, ほしい, 上手 y わかる para lo que se quiere, gusta o entiende.','Sustantivo + が',ex_src('ga-subject'),['が'],excl=['は','も'])
add('o','part','〜を','Objeto directo','Marca el objeto directo del verbo. Se escribe を pero se pronuncia «o». Con verbos de movimiento (歩く, 散歩する, 出る) marca el recorrido o el lugar del que se sale.','Sustantivo + を',ex_src('o'),['を'])
add('ni-time','part','〜に (tiempo)','Momento','«a, en»: un momento concreto. Se usa con horas, fechas, días de la semana y meses. Palabras relativas como 今日, 明日, 毎日 o 来週 no llevan に.','Sustantivo + に',ex_src('ni-time'),['に'])
add('ni-destination','part','〜に (destino)','Destino','«a, hacia dentro de»: el destino de un movimiento. Parecido a へ; に pone el foco en el punto de llegada y へ en la dirección.','Sustantivo + に + 行く / 来る / 帰る',ex_src('ni-destination'),['に'],excl=['へ'])
add('ni-location','part','〜に (existencia)','Lugar donde está algo','«en»: dónde está alguien o algo. Se usa con ある, いる y 住む. Para el lugar donde ocurre una acción (comer, estudiar), se usa で.','Sustantivo + に + ある / いる',ex_src('ni-location'),['に'])
add('ni-indirect-object','part','〜に (destinatario)','Destinatario','«a»: la persona que recibe la acción. Común con あげる, 貸す, 教える, 見せる, 電話をかける y 会う. Con もらう y 借りる, に marca de quién se recibe.','Sustantivo + に',ex_src('ni-indirect-object'),['に'])
add('e','part','〜へ','Dirección','«a, hacia»: la dirección del movimiento. Se escribe へ pero se pronuncia «e». Casi siempre intercambiable con に para destinos; へ resalta un poco más la dirección.','Sustantivo + へ',ex_src('e'),['へ'],excl=['に'])
add('de-place','part','〜で (lugar de la acción)','Lugar de la acción','«en»: el lugar donde ocurre una acción. Compara 教室にいます (estar en un lugar: に) con 教室で勉強します (hacer algo allí: で).','Sustantivo + で',ex_src('de-place'),['で'])
add('de-means','part','〜で (medio)','Medio o herramienta','«en, con, por»: medio, herramienta, método o idioma. Para «a pie» se dice 歩いて行きます, no で.','Sustantivo + で',ex_src('de-means'),['で'])
add('to-and','part','〜と (y)','«y» en una lista completa','Une sustantivos en una lista completa. と nombra todos los elementos; para dar solo algunos ejemplos se usa や. Solo une sustantivos, no verbos ni adjetivos.','Sustantivo + と + Sustantivo',ex_src('to-and'),['と'],excl=['や'])
add('to-with','part','〜と (con)','Compañía','«con, junto con»: la persona con quien se hace algo. Suele ir con いっしょに. Con 話す, 会う y 結婚する marca a la otra persona.','Sustantivo + と',ex_src('to-with'),['と'])
add('ya','part','〜や','«y» con ejemplos','«y (entre otros)»: da algunos ejemplos de una lista más larga. Indica que la lista no está completa; suele terminar con など: 本や雑誌など.','Sustantivo + や + Sustantivo',ex_src('ya'),['や'],excl=['と'])
add('mo','part','〜も','También','«también»; con negativo, «tampoco / ni… ni…». Reemplaza a は, が y を, pero va después de otras partículas: 京都にも行きました.','Sustantivo + も',ex_src('mo'),['も'],excl=['は','が'])
add('no','part','〜の','Posesión o descripción','«de»: posesión, pertenencia o descripción. El primer sustantivo describe al segundo: 日本の車 (un carro japonés). El segundo se puede omitir si es claro: それは私のです.','Sustantivo + の + Sustantivo',ex_src('no'),['の'])
add('kara-from','part','〜から (desde)','Punto de partida','«desde»: punto de partida en el tiempo o el espacio. Suele ir con まで: 月曜日から金曜日まで (de lunes a viernes).','Sustantivo + から',ex_src('kara-from'),['から'])
add('made','part','〜まで','Hasta','«hasta»: el punto final de algo que continúa. Para un plazo («para, antes de») se usa までに (N4).','Sustantivo + まで',ex_src('made'),['まで'])
add('ka-or','part','〜か (o)','Opción','«o»: elegir entre sustantivos; se escoge uno. Para listar juntos se usa と o や.','Sustantivo + か + Sustantivo',ex_src('ka-or'),['か'])
add('ne','part','〜ね','¿Verdad?','«¿verdad?, ¿no?»: busca acuerdo o comparte un sentimiento. Se usa cuando el hablante espera que el oyente piense igual. Compara con よ, que informa algo nuevo.','Oración + ね',ex_src('ne'),['ね'],excl=['よ'])
add('yo','part','〜よ','Información nueva','«¿sabes?, te digo»: da información nueva o énfasis. Le dice al oyente algo que quizá no sabe. Usarlo mucho con superiores puede sonar insistente.','Oración + よ',ex_src('yo'),['よ'],excl=['ね'])

# ---- 2. Estructura de la oración ----
COP=['です','だ','ではありません','じゃない','でした','ます','ません','ました','ませんでした']
add('desu','estr','〜です','Ser / estar (formal)','«es, soy, son» en registro formal. Formas: です, ではありません, でした, ではありませんでした. Después de un adjetivo い, です solo agrega cortesía: 高いです.','Sustantivo / adj. な / adj. い + です',ex_src('desu'),['です'],dis=COP,excl=['だ'])
add('da','estr','〜だ','Ser / estar (casual)','«es, soy, son» en registro casual. Formas: だ, じゃない, だった, じゃなかった. Nunca va justo después de un adjetivo い (高いだ es incorrecto). En preguntas casuales suele omitirse: 学生？','Sustantivo / adj. な + だ',ex_src('da'),['だ'],dis=COP,excl=['です'])
add('de-wa-arimasen-ja-nai','estr','〜ではありません / 〜じゃない','No ser','«no es, no soy, no son». じゃありません y じゃないです son formas formales más coloquiales. Pasado: ではありませんでした / じゃなかった. Los adjetivos い usan 〜くない.','Sustantivo / adj. な + ではありません / じゃない',ex_src('de-wa-arimasen-ja-nai'),['ではありません','じゃない'],dis=COP)
add('deshita','estr','〜でした','Era / fue (formal)','«era, fue» en registro formal. Negativo pasado: ではありませんでした. Los adjetivos い no llevan でした: se dice 高かったです, no 高いでした.','Sustantivo / adj. な + でした',ex_src('deshita'),['でした'],dis=COP)
add('masu','estr','〜ます','Verbo formal presente','Terminación formal no pasada: hábitos y acciones futuras («hago, haré»). 飲む→飲みます, 食べる→食べます, する→します, 来る→来ます.','Raíz del verbo + ます',ex_src('masu'),['ます'],dis=COP)
add('masen','estr','〜ません','Verbo formal negativo','«no hago, no haré» en registro formal. Su equivalente casual es la forma ない: 飲みません = 飲まない.','Raíz del verbo + ません',ex_src('masen'),['ません'],dis=COP)
add('mashita','estr','〜ました','Verbo formal pasado','«hice» en registro formal. Su equivalente casual es la forma た: 会いました = 会った.','Raíz del verbo + ました',ex_src('mashita'),['ました'],dis=COP)
add('masen-deshita','estr','〜ませんでした','Verbo formal pasado negativo','«no hice» en registro formal. Su equivalente casual es 〜なかった: 食べませんでした = 食べなかった.','Raíz del verbo + ませんでした',ex_src('masen-deshita'),['ませんでした'],dis=COP)

# ---- 3. Adjetivos い ----
ADJI=['くない','かった','くなかった','くて','く','い','な','で','に']
add('ku-nai-katta-ku-nakatta','adji','〜くない / 〜かった / 〜くなかった','Negativo y pasado','Negativo y pasado de los adjetivos い: se quita la い final. 高い→高くない (no es), 高かった (era), 高くなかった (no era). Con です se vuelve formal. いい es irregular: よくない, よかった, よくなかった.','Raíz del adj. い + くない / かった / くなかった',ex_src('ku-nai-katta-ku-nakatta'),['くない','かった','くなかった'],dis=ADJI)
add('kute','adji','〜くて','Unir adjetivos い','«y»: une un adjetivo い con lo que sigue. Se quita la い y se agrega くて. いい se vuelve よくて. Une cualidades en la misma dirección (las dos buenas o las dos malas); para contrastar se usa が.','Raíz del adj. い + くて',ex_src('kute-de',[0]),['くて'],dis=ADJI)
add('ku-naru','adji','〜くなる','Volverse (adj. い)','«volverse, ponerse»: cambio de estado. Se quita la い y se agrega くなる. いい se vuelve よくなる. Suele usarse en pasado para un cambio que ya pasó: 大きくなりました.','Raíz del adj. い + くなる',ex_src('ku-naru-ni-naru',[0]),['く'],dis=ADJI)

# ---- 4. Adjetivos な ----
ADJN=['な','に','で','が','を','の','だ','です','でした']
add('na-adjective','adjna','〜な','Adjetivos な','Delante de un sustantivo llevan な: 静かな部屋. Al final de la oración cambian como un sustantivo (です, ではありません, でした). きれい y きらい terminan en い, pero son adjetivos な.','Adj. な + な + Sustantivo / Adj. な + です',ex_src('na-na-adjective'),['な','でした','ではありません'],dis=ADJN)
add('na-de','adjna','〜で (adj. な)','Unir adjetivos な y sustantivos','«y»: los adjetivos な y los sustantivos se unen con で: 静かできれい (tranquilo y limpio).','Adj. な / Sustantivo + で',ex_src('kute-de',[1,2]),['で'],dis=ADJN)
add('ni-naru','adjna','〜になる','Volverse (adj. な y sustantivos)','«volverse, llegar a ser»: con adjetivos な y sustantivos se usa になる: きれいになる, 医者になる.','Adj. な / Sustantivo + になる',ex_src('ku-naru-ni-naru',[1,2]),['に'],dis=ADJN)
add('ga-suki-ga-kirai','adjna','〜が好き / 〜が嫌い','Gustar / no gustar','好き y 嫌い son adjetivos な, así que lo que gusta lleva が, no を. 大好き y 大嫌い son más fuertes. 嫌い puede sonar brusco; あまり好きじゃない es más suave.','Sustantivo + が好き / が嫌い',ex_src('ga-suki-ga-kirai'),['が'],dis=ADJN,excl=['を'])

# ---- 5. Conexión de oraciones ----
CONX=['て','って','いて','んで','から','てから','ってから','が','けど','けれども','そして','のに','ので']
add('te','conx','〜て','Forma て: «y, y luego»','Une acciones en orden. El último verbo define el tiempo de toda la oración. 書く→書いて, 飲む→飲んで, 話す→話して, 買う→買って, 行く→行って (irregular).','Forma て del verbo + oración',ex_src('te'),['て','って'],dis=CONX)
add('te-kara','conx','〜てから','Después de hacer','«después de, y luego»: resalta que A termina antes de que empiece B, más que la て sola. Con ている en la oración principal suele significar «desde que».','Forma て del verbo + から',ex_src('te-kara'),['てから','ってから'],dis=CONX)
add('kara-reason','conx','〜から (razón)','Porque','«porque, como, así que»: la razón va primero (A から B = A, así que B). Para responder a どうして se usa 〜からです. Los sustantivos y adjetivos な necesitan だ: 雨だから.','Oración + から',ex_src('kara-reason'),['から'],dis=CONX)
add('ga-but','conx','〜が (pero)','Pero (formal)','«pero, aunque». También suaviza una petición o introduce un tema: すみませんが…. Un poco más formal que けど.','Oración + が',ex_src('ga-but'),['が'],dis=CONX,excl=['けど','けれども'])
add('kedo-keredomo','conx','〜けど / 〜けれども','Pero (conversacional)','«pero, aunque»: más conversacional que が; けれども es un poco más formal que けど. Suele usarse para introducir suavemente una pregunta o una petición.','Oración + けど / けれども',ex_src('kedo-keredomo'),['けど','けれども'],dis=CONX,excl=['が'])
add('soshite','conx','そして','Y, y además','«y, y luego, y además»: conector que une oraciones o enumera acciones. Va al inicio de la oración o entre elementos de una lista.','Oración 1。そして、Oración 2',ex_tat(157171,213552),['そして'],dis=CONX)

# ---- 6. Preguntas ----
PREG=['か','何','誰','どこ','いつ','どうして','だれ','なに','なん']
add('ka-question','preg','〜か (pregunta)','Pregunta','Convierte la oración en pregunta. Las preguntas formales terminan en か y se escriben con 。. En habla casual か suele omitirse y se usa entonación ascendente.','Oración + か',ex_src('ka-question'),['か'],dis=['か','ね','よ','の','が','を'])
add('nani','preg','何','¿Qué?','«qué». Se lee なに, o なん delante de で, と, の o contadores: 何時 (なんじ), 何ですか (なんですか).','何 + partícula',ex_tat(126246,232046,137646),['何'],dis=PREG)
add('dare','preg','誰','¿Quién?','«quién». Se escribe 誰 o だれ. Como sujeto lleva が, nunca は: だれが来ましたか.','誰 + partícula / 誰ですか',[ex_src('ga-subject',[1])[0]]+ex_tat(222672)+[ex_src('to-with',[2])[0]],['誰','だれ'],dis=PREG)
add('doko','preg','どこ','¿Dónde?','«dónde». Forma parte de ここ / そこ / あそこ / どこ (aquí, ahí, allá, dónde). こちら / そちら / あちら / どちら son las versiones más corteses.','どこ + partícula / どこですか',[ex_src('ka-question',[2])[0], ex_src('koko-soko-asoko-doko',[2])[0], ex_src('e',[2])[0]]+ex_tat(232489),['どこ'],dis=PREG)
add('itsu','preg','いつ','¿Cuándo?','«cuándo». No lleva に: いつ行きますか (no いつに).','いつ + verbo',ex_tat(232836,192138),['いつ'],dis=PREG)
add('doushite','preg','どうして','¿Por qué?','«por qué». Se responde con 〜からです. なぜ es más formal y escrito.','どうして + oración',[ex_src('kara-reason',[2])[0]]+ex_tat(201568,201551),['どうして'],dis=PREG)
add('nani-ka','preg','何か / 誰か / どこか','Algo, alguien, algún lugar','Palabra interrogativa + か = «algo / alguien / algún lugar». Palabra interrogativa + も + negativo = «nada / nadie / ningún lugar». Después de 何か y だれか se suelen omitir が y を.','Palabra interrogativa + か',ex_src('nani-ka-dare-ka-doko-ka'),['何か','だれか','どこか'],dis=['何か','だれか','どこか','何も','だれも','いつか'])

# ---- Huecos: busca la respuesta en la oración respetando el furigana ----
def segs(f):
  out=[]; i=0
  for m in re.finditer(r'\{([^|}]+)\|([^}]+)\}',f):
    for ch in f[i:m.start()]: out.append((ch,ch,False))
    out.append((m.group(1),m.group(2),True)); i=m.end()
  for ch in f[i:]: out.append((ch,ch,False))
  return out
OVR={('ka-question',0):1, ('ni-destination',1):1}  # (id, n.º ejemplo) -> índice de la coincidencia a usar
def blank(f,answers,pid,k):
  S=segs(f); plain=''.join(s[0] for s in S)
  # límites de segmento en el texto plano
  bounds=[0];
  for s in S: bounds.append(bounds[-1]+len(s[0]))
  cands=[]
  for a in sorted(answers,key=len,reverse=True):
    for m in re.finditer(re.escape(a),plain):
      st,en=m.start(),m.end()
      if st in bounds and en in bounds: cands.append((st,en,a))
  cands.sort()
  if not cands: return None
  idx=OVR.get((pid,k),0); st,en,a=cands[min(idx,len(cands)-1)]
  # reconstruye el furigana con el hueco y la lectura de la respuesta
  pre='';mid_r='';post='';pos=0
  for (b,r,isk) in S:
    tok=('{'+b+'|'+r+'}') if isk else b
    if pos+len(b)<=st: pre+=tok
    elif pos>=en: post+=tok
    else: mid_r+=r
    pos+=len(b)
  return dict(f=pre+'＿＿'+post, a=a, ar=mid_r, n=len(cands))

out=[]
for p in P:
  exs=[]
  for k,(f,en,tid) in enumerate(p['ex']):
    b=blank(f,p['ans'],p['id'],k)
    exs.append(dict(f=f,en=en,t=tid,b=b))
  dis=p['dis'] or PART
  out.append(dict(id=p['id'],u=p['u'],p=p['p'],n=p['n'],x=p['x'],fm=p['f'],ex=exs,dis=[d for d in dis if d not in p['excl']]))
if len(sys.argv)>2:
  for p in out:
    for e in p['ex']:
      b=e['b']; print(p['id'],'|',b and b['f'],'|',b and (b['a'],b['ar'],b['n']))
open(sys.argv[1],'w',encoding='utf-8').write('// Lecciones de gramática. Explicaciones traducidas de OpenJLPT (CC BY-SA 4.0); ejemplos de OpenJLPT y Tatoeba (CC BY 2.0 FR).\nwindow.GUNITS='+json.dumps(UNITS,ensure_ascii=False)+';\nwindow.GRAMMAR='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
print(len(out),'puntos', sum(len(p['ex']) for p in out),'ejemplos', sum(1 for p in out for e in p['ex'] if not e['b']),'sin hueco')
