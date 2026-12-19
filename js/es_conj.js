// Enunciados en español para la práctica de conjugación: "hice, creé (formal)" en lugar de "formal pasado".
// Si un significado no se puede conjugar con seguridad, devuelve null y la app muestra el nombre de la forma.
(function () {
  // Presente, 1.ª persona singular (irregulares y cambios de raíz frecuentes)
  const P1 = {
    hacer: 'hago', poner: 'pongo', salir: 'salgo', tener: 'tengo', venir: 'vengo', decir: 'digo', traer: 'traigo', caer: 'caigo',
    oír: 'oigo', ver: 'veo', dar: 'doy', ir: 'voy', ser: 'soy', estar: 'estoy', saber: 'sé', caber: 'quepo', haber: 'he',
    pensar: 'pienso', querer: 'quiero', empezar: 'empiezo', comenzar: 'comienzo', cerrar: 'cierro', entender: 'entiendo', perder: 'pierdo',
    sentir: 'siento', despertar: 'despierto', preferir: 'prefiero', sentar: 'siento', encender: 'enciendo', mentir: 'miento', calentar: 'caliento',
    volver: 'vuelvo', devolver: 'devuelvo', poder: 'puedo', dormir: 'duermo', contar: 'cuento', encontrar: 'encuentro', recordar: 'recuerdo',
    mostrar: 'muestro', morir: 'muero', mover: 'muevo', costar: 'cuesto', acostar: 'acuesto', probar: 'pruebo', soñar: 'sueño', volar: 'vuelo',
    sonar: 'sueno', morder: 'muerdo', colgar: 'cuelgo', soltar: 'suelto', rogar: 'ruego', almorzar: 'almuerzo', jugar: 'juego', oler: 'huelo',
    pedir: 'pido', repetir: 'repito', servir: 'sirvo', seguir: 'sigo', vestir: 'visto', elegir: 'elijo', reír: 'río', sonreír: 'sonrío',
    medir: 'mido', competir: 'compito', hervir: 'hiervo', regar: 'riego', temblar: 'tiemblo', atravesar: 'atravieso', enfriar: 'enfrío',
    escoger: 'escojo', recoger: 'recojo', proteger: 'protejo', conducir: 'conduzco', traducir: 'traduzco', producir: 'produzco',
    envolver: 'envuelvo', resolver: 'resuelvo', defender: 'defiendo', descender: 'desciendo', apretar: 'aprieto', mover: 'muevo', aparecer: 'aparezco',
    desaparecer: 'desaparezco', parecer: 'parezco', conocer: 'conozco', nacer: 'nazco', crecer: 'crezco', ofrecer: 'ofrezco', agradecer: 'agradezco',
    florecer: 'florezco', oscurecer: 'oscurezco', merecer: 'merezco', obedecer: 'obedezco', construir: 'construyo', huir: 'huyo', incluir: 'incluyo',
    contribuir: 'contribuyo', destruir: 'destruyo', enviar: 'envío', guiar: 'guío', llover: 'llueve', nevar: 'nieva', acordar: 'acuerdo',
    corregir: 'corrijo', despedir: 'despido', herir: 'hiero', esforzar: 'esfuerzo', sembrar: 'siembro', reunir: 'reúno', continuar: 'continúo',
    fotografiar: 'fotografío', criar: 'crío', dirigir: 'dirijo', quebrar: 'quiebro', fallecer: 'fallezco', importar: 'importo', alcanzar: 'alcanzo'
  };
  // Pretérito, 1.ª persona singular
  const T1 = {
    hacer: 'hice', ir: 'fui', ser: 'fui', estar: 'estuve', tener: 'tuve', poder: 'pude', poner: 'puse', saber: 'supe', querer: 'quise',
    venir: 'vine', decir: 'dije', traer: 'traje', conducir: 'conduje', traducir: 'traduje', producir: 'produje', dar: 'di', ver: 'vi',
    andar: 'anduve', caber: 'cupe', haber: 'hube', reír: 'reí', sonreír: 'sonreí', oír: 'oí', caer: 'caí', leer: 'leí', creer: 'creí'
  };
  // Presente y pretérito, 3.ª persona singular (para cosas: "se abrió", "llovió")
  const P3 = { ir: 'va', ser: 'es', estar: 'está', haber: 'hay', caer: 'cae', oír: 'oye', ver: 've', tener: 'tiene', venir: 'viene', hacer: 'hace',
    poder: 'puede', decir: 'dice', llover: 'llueve', nevar: 'nieva', enfriar: 'enfría', enviar: 'envía', continuar: 'continúa', reunir: 'reúne' };
  const T3 = { hacer: 'hizo', ir: 'fue', ser: 'fue', estar: 'estuvo', tener: 'tuvo', poder: 'pudo', poner: 'puso', venir: 'vino', decir: 'dijo',
    caer: 'cayó', oír: 'oyó', leer: 'leyó', construir: 'construyó', dormir: 'durmió', morir: 'murió', pedir: 'pidió', sentir: 'sintió',
    hervir: 'hirvió', ver: 'vio', dar: 'dio', haber: 'hubo', huir: 'huyó', creer: 'creyó', seguir: 'siguió', servir: 'sirvió', repetir: 'repitió' };
  // Verbos cuyo sujeto suele ser una cosa: se conjugan en 3.ª persona
  const THING = new Set(['abrirse', 'cerrarse', 'apagarse', 'romperse', 'dañarse', 'quebrarse', 'doblarse', 'encenderse', 'prenderse', 'nublarse',
    'despejarse', 'enfriarse', 'quemarse', 'asarse', 'oírse', 'escucharse', 'verse', 'arreglarse', 'resolverse', 'llover', 'nevar', 'florecer',
    'ocurrir', 'existir', 'costar', 'oscurecer', 'brillar', 'soplar', 'sobrar', 'importar']);
  // Acciones que no se eligen: sin "quiero / puedo / vamos a" (se muestra el nombre de la forma)
  const NO_VOL = new Set(['亡くなる', '生まれる', '疲れる', '困る', '驚く', 'びっくりする', '似る', '遅れる', '間違える', 'けがする', '濡れる',
    '倒れる', '汚れる', '落ちる', '込む', '要る', '分かる', '聞こえる', '見える', 'できる']);
  // Verbos japoneses intransitivos cuyo sujeto suele ser una cosa ("se abrió", "empieza", "llovió")
  const THING_W = new Set(['終わる', '始まる', 'かかる', '沸く', '止む', '鳴る', '吹く', '降る', '咲く', '曇る', '晴れる', '決まる', '違う', '増える',
    '残る', '割れる', '壊れる', '光る', '見える', '聞こえる', '無くなる', '暮れる', '済む', '折れる', '合う', '見つかる', '直る', '焼ける', '冷える',
    '点く', '上がる', '空く', '込む', '乾く', '続く', '変わる', '消える', '足りる', '揺れる', '閉まる', '開く']);
  const isInf = w => w.length > 1 && /^[a-záéíóúñ]*(ar|er|ir|ír)(se)?$/i.test(w) && !/^(lugar|hogar|mar|azúcar|altar|collar|bar|par|militar|familiar|popular|regular|similar|celular|dólar|placer|mujer|taller|ayer|amanecer|cadáver|alquiler|elixir)$/i.test(w);
  // Compuestos de irregulares: detener → detengo/detuve, sostener, contener, proponer, prevenir…
  const BASES = ['tener', 'poner', 'venir', 'hacer', 'decir', 'traer', 'volver', 'mover', 'seguir', 'pedir', 'cerrar', 'contar', 'tender'];
  function compound(v, table) {
    if (table[v]) return table[v];
    for (const b of BASES) if (v.length > b.length && v.endsWith(b) && table[b]) return v.slice(0, -b.length) + table[b];
    return null;
  }
  const CHANGE3 = { ie: [/e(?=[^aeiou]*(ar|er|ir)$)/, 'ie'], ue: [/o(?=[^aeiou]*(ar|er|ir)$)/, 'ue'] };
  function pres1(v) {
    const c = compound(v, P1); if (c) return c;
    if (/[aeiouáé]c(er|ir)$/.test(v) && !/^(cocer|mecer)$/.test(v)) return v.replace(/c(er|ir)$/, 'zco');
    if (/g(er|ir)$/.test(v)) return v.replace(/g(er|ir)$/, 'jo');
    if (/uir$/.test(v)) return v.replace(/uir$/, 'uyo');
    return v.replace(/(ar|er|ir|ír)$/, 'o');
  }
  function pret1(v) {
    const c = compound(v, T1); if (c) return c;
    if (/car$/.test(v)) return v.replace(/car$/, 'qué');
    if (/gar$/.test(v)) return v.replace(/gar$/, 'gué');
    if (/zar$/.test(v)) return v.replace(/zar$/, 'cé');
    return /ar$/.test(v) ? v.replace(/ar$/, 'é') : v.replace(/(er|ir|ír)$/, 'í');
  }
  function pres3(v) {
    const c = compound(v, P3); if (c) return c;
    const p1 = compound(v, P1);
    if (p1 && /o$/.test(p1) && !/(zco|yo|go|jo)$/.test(p1)) return p1.replace(/o$/, /ar$/.test(v) ? 'a' : 'e');
    if (p1 && /zco$/.test(p1)) return v.replace(/(er|ir)$/, 'e');
    if (p1 && /yo$/.test(p1)) return p1.replace(/yo$/, 'ye');
    return /ar$/.test(v) ? v.replace(/ar$/, 'a') : v.replace(/(er|ir|ír)$/, 'e');
  }
  function pret3(v) { const c = compound(v, T3); if (c) return c; return /ar$/.test(v) ? v.replace(/ar$/, 'ó') : v.replace(/(er|ir|ír)$/, 'ió'); }

  // Separa por comas y punto y coma, sin cortar lo que está entre paréntesis
  function splitParts(es) {
    const out = []; let cur = '', depth = 0;
    for (const ch of es) { if (ch === '(') depth++; if (ch === ')') depth--; if ((ch === ',' || ch === ';') && depth <= 0) { out.push(cur.trim()); cur = ''; } else cur += ch; }
    out.push(cur.trim()); return out.filter(Boolean);
  }
  // Divide un significado en partes verbales: "hacer, crear" -> [{inf:'hacer', refl:false, rest:''}, ...]
  function verbParts(es) {
    let tag = '';
    const parts = [];
    splitParts(es).forEach(p => {
      const m = p.match(/\((muy humilde|humilde|honorífico)\)/); if (m) { tag = m[1]; p = p.replace(m[0], '').trim(); }
      const first = p.split(/\s+/)[0], rest = p.slice(first.length);
      if (!isInf(first)) return;
      const refl = /se$/.test(first) && isInf(first.slice(0, -2));
      parts.push({ inf: refl ? first.slice(0, -2) : first, full: first, refl, rest });
    });
    return { parts: parts.slice(0, 2), tag };
  }
  const REG = { masu: 'formal', masen: 'formal', mashita: 'formal', masendeshita: 'formal', mashou: 'formal', ta: 'casual', nai: 'casual', nakatta: 'casual', vol: 'casual' };
  function verbPrompt(v, f) {
    let { parts, tag } = verbParts(v.es);
    if (!parts.length || f === 'te') return null;
    parts.forEach(p => p.thing = THING_W.has(v.w) || THING.has(p.full) || /\((cosas|lluvia|el agua|lluvia, nieve|por sí mismo)\)/.test(p.rest));
    if (['tai', 'pot', 'vol', 'mashou'].includes(f)) {
      if (NO_VOL.has(v.w)) return null;
      parts = parts.filter(p => !p.thing); if (!parts.length) return null;
    }
    const one = p => {
      const thing = p.thing;
      const pron = p.refl ? (thing ? 'se ' : 'me ') : '';
      const pres = pron + (thing ? pres3(p.inf) : pres1(p.inf)), past = pron + (thing ? pret3(p.inf) : pret1(p.inf));
      const infWith = suf => p.refl ? p.inf + suf : p.inf;
      switch (f) {
        case 'masu': return pres + p.rest;
        case 'masen': case 'nai': return 'no ' + pres + p.rest;
        case 'mashita': case 'ta': return past + p.rest;
        case 'masendeshita': case 'nakatta': return 'no ' + past + p.rest;
        case 'tai': return infWith('me') + p.rest;
        case 'pot': return infWith('me') + p.rest;
        case 'mashou': case 'vol': return infWith('nos') + p.rest;
      }
      return null;
    };
    let txt = parts.map(one).join(', ');
    if (f === 'tai') txt = 'quiero ' + txt;
    if (f === 'pot') txt = 'puedo ' + txt;
    if (f === 'mashou' || f === 'vol') txt = 'vamos a ' + txt;
    const notes = [tag, REG[f]].filter(Boolean);
    return txt + (notes.length ? ` (${notes.join(', ')})` : '');
  }

  // Adjetivos: "no es alto", "era alto", "no era alto", "alto y…"
  const ESTAR = new Set(['ocupado', 'sucio', 'limpio', 'caliente', 'tibio', 'cerca', 'lejos', 'animado', 'concurrido', 'oscuro', 'silencioso',
    'tranquilo', 'contento', 'feliz', 'triste', 'delicioso', 'rico', 'lleno', 'vacío', 'cansado', 'despejado', 'fresco', 'frío', 'caluroso', 'cálido']);
  const ADJ_OVR = {
    '好き': { a_neg: 'no me gusta', a_past: 'me gustaba', a_pastneg: 'no me gustaba', a_te: 'me gusta y…' },
    '大好き': { a_neg: 'no me encanta', a_past: 'me encantaba', a_pastneg: 'no me encantaba', a_te: 'me encanta y…' },
    '嫌い': { a_neg: 'no me disgusta', a_past: 'no me gustaba', a_pastneg: 'no me disgustaba', a_te: 'no me gusta y…' },
    '欲しい': { a_neg: 'no lo quiero', a_past: 'lo quería', a_pastneg: 'no lo quería', a_te: 'lo quiero y…' },
    '痛い': { a_neg: 'no duele', a_past: 'dolía', a_pastneg: 'no dolía', a_te: 'duele y…' },
    '眠い': { a_neg: 'no tengo sueño', a_past: 'tenía sueño', a_pastneg: 'no tenía sueño', a_te: 'tengo sueño y…' },
    '怖い': { a_neg: 'no da miedo', a_past: 'daba miedo', a_pastneg: 'no daba miedo', a_te: 'da miedo y…' },
    '恥ずかしい': { a_neg: 'no da vergüenza', a_past: 'daba vergüenza', a_pastneg: 'no daba vergüenza', a_te: 'da vergüenza y…' },
    '元気': { a_neg: 'no está bien (de ánimo o salud)', a_past: 'estaba bien (de ánimo o salud)', a_pastneg: 'no estaba bien (de ánimo o salud)', a_te: 'está bien y…' },
    '暇': { a_neg: 'no estoy libre', a_past: 'estaba libre', a_pastneg: 'no estaba libre', a_te: 'estoy libre y…' },
    '大丈夫': { a_neg: 'no está bien', a_past: 'estaba bien', a_pastneg: 'no estaba bien', a_te: 'está bien y…' },
    '本当': { a_neg: 'no es verdad', a_past: 'era verdad', a_pastneg: 'no era verdad', a_te: 'es verdad y…' },
    '危険': { a_neg: 'no es peligroso', a_past: 'era peligroso', a_pastneg: 'no era peligroso', a_te: 'es peligroso y…' },
    '安全': { a_neg: 'no es seguro', a_past: 'era seguro', a_pastneg: 'no era seguro', a_te: 'es seguro y…' },
    '自由': { a_neg: 'no es libre', a_past: 'era libre', a_pastneg: 'no era libre', a_te: 'es libre y…' },
    '邪魔': { a_neg: 'no estorba', a_past: 'estorbaba', a_pastneg: 'no estorbaba', a_te: 'estorba y…' },
    '多い': { a_neg: 'no son muchos', a_past: 'eran muchos', a_pastneg: 'no eran muchos', a_te: 'son muchos y…' },
    '少ない': { a_neg: 'no son pocos', a_past: 'eran pocos', a_pastneg: 'no eran pocos', a_te: 'son pocos y…' },
    '色々': { a_neg: 'no son variados', a_past: 'eran variados', a_pastneg: 'no eran variados', a_te: 'son variados y…' },
    'うまい': { a_neg: 'no está rico', a_past: 'estaba rico', a_pastneg: 'no estaba rico', a_te: 'está rico y…' },
    '適当': { a_neg: 'no es adecuado', a_past: 'era adecuado', a_pastneg: 'no era adecuado', a_te: 'es adecuado y…' },
    '嬉しい': { a_neg: 'no estoy feliz', a_past: 'estaba feliz', a_pastneg: 'no estaba feliz', a_te: 'estoy feliz y…' },
    '心配': null, '失礼': null, '残念': null, '一生懸命': null, '久しぶり': null, '確か': null, '結構': null, 'よろしい': null, '安心': null
  };
  function adjPrompt(v, f) {
    if (f === 'a_adv') return null;
    if (v.w in ADJ_OVR) { const o = ADJ_OVR[v.w]; return o ? o[f] || null : null; }
    const parts = splitParts(v.es).filter(p => p && !/^(que|muy|con|si|qué|está|me|tener|dar|no|¡)\b/i.test(p) && !/^¡/.test(p)).slice(0, 2);
    if (!parts.length) return null;
    const head = parts[0].split(/\s+/)[0].toLowerCase(), estar = ESTAR.has(head);
    const list = parts.join(', ');
    return { a_neg: `no ${estar ? 'está' : 'es'} ${list}`, a_past: `${estar ? 'estaba' : 'era'} ${list}`, a_pastneg: `no ${estar ? 'estaba' : 'era'} ${list}`, a_te: `${list} y…` }[f] || null;
  }
  function prompt(v, f) {
    if (!v.t) return null;
    if (v.t.startsWith('adj')) return adjPrompt(v, f);
    return verbPrompt(v, f);
  }
  window.EsConj = { prompt, pres1, pret1, pres3, pret3 };
})();
