// Romaji -> kana, normalización y utilidades de kana. Sin dependencias.
(function () {
  const T = {};
  const add = (r, k) => { T[r] = k; };
  const V = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' };
  Object.entries(V).forEach(([r, k]) => add(r, k));
  const rows = {
    k: 'かきくけこ', g: 'がぎぐげご', s: 'さしすせそ', z: 'ざじずぜぞ', t: 'たちつてと',
    d: 'だぢづでど', n: 'なにぬねの', h: 'はひふへほ', b: 'ばびぶべぼ', p: 'ぱぴぷぺぽ',
    m: 'まみむめも', r: 'らりるれろ'
  };
  const vs = 'aiueo';
  Object.entries(rows).forEach(([c, ks]) => [...ks].forEach((k, i) => add(c + vs[i], k)));
  add('l' + 'a', 'ら'); add('li', 'り'); add('lu', 'る'); add('le', 'れ'); add('lo', 'ろ');
  add('ya', 'や'); add('yu', 'ゆ'); add('yo', 'よ'); add('wa', 'わ'); add('wo', 'を'); add('we', 'うぇ'); add('wi', 'うぃ');
  add('shi', 'し'); add('chi', 'ち'); add('tsu', 'つ'); add('fu', 'ふ'); add('ji', 'じ');
  add('si', 'し'); add('ti', 'ち'); add('tu', 'つ'); add('hu', 'ふ'); add('zi', 'じ');
  add('di', 'ぢ'); add('du', 'づ'); add('dzu', 'づ');
  const yo = { k: 'き', g: 'ぎ', n: 'に', h: 'ひ', b: 'び', p: 'ぴ', m: 'み', r: 'り' };
  Object.entries(yo).forEach(([c, k]) => { add(c + 'ya', k + 'ゃ'); add(c + 'yu', k + 'ゅ'); add(c + 'yo', k + 'ょ'); });
  [['sh', 'し'], ['sy', 'し'], ['ch', 'ち'], ['ty', 'ち'], ['cy', 'ち'], ['j', 'じ'], ['jy', 'じ'], ['zy', 'じ'], ['dy', 'ぢ']].forEach(([c, k]) => {
    add(c + 'a', k + 'ゃ'); add(c + 'u', k + 'ゅ'); add(c + 'o', k + 'ょ'); add(c + 'e', k + 'ぇ');
  });
  add('fa', 'ふぁ'); add('fi', 'ふぃ'); add('fe', 'ふぇ'); add('fo', 'ふぉ'); add('fyu', 'ふゅ');
  add('thi', 'てぃ'); add('dhi', 'でぃ'); add('twu', 'とぅ'); add('dwu', 'どぅ'); add('tsa', 'つぁ'); add('tse', 'つぇ'); add('tso', 'つぉ');
  add('va', 'ゔぁ'); add('vi', 'ゔぃ'); add('vu', 'ゔ'); add('ve', 'ゔぇ'); add('vo', 'ゔぉ');
  ['a', 'i', 'u', 'e', 'o'].forEach(v => { add('x' + v, 'ぁぃぅぇぉ'['aiueo'.indexOf(v)]); add('l' + v + '_', ''); });
  add('xtu', 'っ'); add('ltu', 'っ'); add('xtsu', 'っ'); add('xya', 'ゃ'); add('xyu', 'ゅ'); add('xyo', 'ょ');
  add('nn', 'ん'); add("n'", 'ん'); add('-', 'ー');
  const isCons = c => /[bcdfghjklmpqrstvwxyz]/.test(c);

  // Convierte romaji a hiragana. Si final=false deja una 'n' sola al final sin convertir (para escribir en vivo).
  function toKana(input, final) {
    let s = input, out = '', i = 0;
    while (i < s.length) {
      const c = s[i].toLowerCase();
      if (!/[a-z'\-]/.test(c)) { out += s[i]; i++; continue; }
      const n1 = (s[i + 1] || '').toLowerCase();
      if (c === n1 && isCons(c) && c !== 'n') { out += 'っ'; i++; continue; }
      if (c === 'n') {
        if (n1 === '' ) { if (final) { out += 'ん'; } else { out += 'n'; } i++; continue; }
        if (n1 === 'n') { const n2 = (s[i + 2] || '').toLowerCase(); out += 'ん'; i += /[aiueoy]/.test(n2) ? 1 : 2; continue; }
        if (n1 === "'") { out += 'ん'; i += 2; continue; }
        if (isCons(n1) && n1 !== 'y') { out += 'ん'; i++; continue; }
      }
      let hit = false;
      for (let len = 4; len >= 1; len--) {
        const chunk = s.substr(i, len).toLowerCase();
        if (T[chunk] !== undefined && chunk.length === len) { out += T[chunk]; i += len; hit = true; break; }
      }
      if (!hit) { out += s[i]; i++; }
    }
    return out;
  }
  const toHira = s => s.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
  const toKata = s => s.replace(/[\u3041-\u3096]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60));
  const hasKata = s => /[\u30a1-\u30fa]/.test(s);
  const isKanaOnly = s => /^[\u3041-\u3096\u30a1-\u30fcー]+$/.test(s);
  const vowelOf = {};
  'あかさたなはまやらわがざだばぱぁゃ'.split('').forEach(k => vowelOf[k] = 'あ');
  'いきしちにひみりぎじぢびぴぃ'.split('').forEach(k => vowelOf[k] = 'い');
  'うくすつぬふむゆるぐずづぶぷぅゅゔ'.split('').forEach(k => vowelOf[k] = 'う');
  'えけせてねへめれげぜでべぺぇ'.split('').forEach(k => vowelOf[k] = 'え');
  'おこそとのほもよろをごぞどぼぽぉょ'.split('').forEach(k => vowelOf[k] = 'お');
  // Normaliza para comparar: hiragana, sin espacios, ー expandido a vocal.
  function norm(s) {
    s = toHira((s || '').trim().replace(/[\s・。、～〜]/g, ''));
    let out = '';
    for (const ch of s) out += (ch === 'ー' && out) ? (vowelOf[out[out.length - 1]] || 'ー') : ch;
    return out;
  }
  // Romaji aproximado (para mostrar)
  const R = {}; Object.entries(T).forEach(([r, k]) => { if (k && !(k in R) && !/^(si|ti|tu|hu|zi|l|x|dzu|jy|zy|sy|ty|cy|dy|we|wi)/.test(r) && r !== 'n\'') R[k] = r; });
  function toRomaji(s) {
    s = toHira(s); let out = '';
    for (let i = 0; i < s.length; i++) {
      const two = s.substr(i, 2);
      if (R[two] && two.length === 2) { out += R[two]; i++; continue; }
      const ch = s[i];
      if (ch === 'っ') { const nx = toRomaji(s.substr(i + 1, 2))[0] || ''; out += nx; continue; }
      if (ch === 'ん') { out += 'n'; continue; }
      if (ch === 'ー') { out += out[out.length - 1] || ''; continue; }
      out += R[ch] || ch;
    }
    return out;
  }
  window.Kana = { toKana, toHira, toKata, hasKata, isKanaOnly, norm, toRomaji };
})();
