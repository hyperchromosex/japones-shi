// Conjugaciones de verbos y adjetivos (nivel N5–N4).
(function () {
  const U2 = { う: ['わ', 'い', 'え', 'お'], く: ['か', 'き', 'け', 'こ'], ぐ: ['が', 'ぎ', 'げ', 'ご'], す: ['さ', 'し', 'せ', 'そ'], つ: ['た', 'ち', 'て', 'と'],
    ぬ: ['な', 'に', 'ね', 'の'], ぶ: ['ば', 'び', 'べ', 'ぼ'], む: ['ま', 'み', 'め', 'も'], る: ['ら', 'り', 'れ', 'ろ'] };
  const TE = { う: 'って', つ: 'って', る: 'って', む: 'んで', ぶ: 'んで', ぬ: 'んで', く: 'いて', ぐ: 'いで', す: 'して' };

  const FORMS = [
    { id: 'masu', label: 'formal presente', ex: '〜ます', kind: 'v' },
    { id: 'masen', label: 'formal negativo', ex: '〜ません', kind: 'v' },
    { id: 'mashita', label: 'formal pasado', ex: '〜ました', kind: 'v' },
    { id: 'masendeshita', label: 'formal pasado negativo', ex: '〜ませんでした', kind: 'v' },
    { id: 'te', label: 'forma て', ex: '〜て', kind: 'v' },
    { id: 'ta', label: 'casual pasado', ex: '〜た', kind: 'v' },
    { id: 'nai', label: 'casual negativo', ex: '〜ない', kind: 'v' },
    { id: 'nakatta', label: 'casual pasado negativo', ex: '〜なかった', kind: 'v' },
    { id: 'tai', label: 'querer hacer', ex: '〜たい', kind: 'v' },
    { id: 'mashou', label: 'invitación (hagamos)', ex: '〜ましょう', kind: 'v' },
    { id: 'pot', label: 'potencial (poder)', ex: '〜られる / 〜える', kind: 'v' },
    { id: 'vol', label: 'volitivo casual', ex: '〜よう / 〜おう', kind: 'v' },
    { id: 'a_neg', label: 'negativo', ex: '〜くない / 〜じゃない', kind: 'a' },
    { id: 'a_past', label: 'pasado', ex: '〜かった / 〜だった', kind: 'a' },
    { id: 'a_pastneg', label: 'pasado negativo', ex: '〜くなかった / 〜じゃなかった', kind: 'a' },
    { id: 'a_te', label: 'forma て', ex: '〜くて / 〜で', kind: 'a' },
    { id: 'a_adv', label: 'adverbio', ex: '〜く / 〜に', kind: 'a' }
  ];

  // Conjuga una cadena (kanji o kana) según la clase. Devuelve null si no aplica.
  function conjStr(s, t, f) {
    if (t === 'vs') s = s + 'する', t = 'vs-i';
    if (t === 'adj-i' || t === 'adj-ii') {
      const st = t === 'adj-ii' ? s.slice(0, -2) + 'よ' : s.slice(0, -1);
      return { a_neg: st + 'くない', a_past: st + 'かった', a_pastneg: st + 'くなかった', a_te: st + 'くて', a_adv: st + 'く' }[f] || null;
    }
    if (t === 'adj-na') return { a_neg: s + 'じゃない', a_past: s + 'だった', a_pastneg: s + 'じゃなかった', a_te: s + 'で', a_adv: s + 'に' }[f] || null;
    if (!t || !t.startsWith('v')) return null;
    let i, a, e, o, te, base = s.slice(0, -1), last = s.slice(-1);
    if (t === 'v1') { i = a = e = base; o = base; te = base + 'て'; }
    else if (t === 'vs-i') {
      const b = s.slice(0, -2);
      const m = { masu: 'します', masen: 'しません', mashita: 'しました', masendeshita: 'しませんでした', te: 'して', ta: 'した', nai: 'しない', nakatta: 'しなかった', tai: 'したい', mashou: 'しましょう', pot: 'できる', vol: 'しよう' };
      return m[f] ? b + m[f] : null;
    } else if (t === 'vk') {
      const b = s.slice(0, -2), k = /来/.test(s);
      const ki = k ? '来' : 'き', ko = k ? '来' : 'こ';
      const m = { masu: ki + 'ます', masen: ki + 'ません', mashita: ki + 'ました', masendeshita: ki + 'ませんでした', te: ki + 'て', ta: ki + 'た', nai: ko + 'ない', nakatta: ko + 'なかった', tai: ki + 'たい', mashou: ki + 'ましょう', pot: ko + 'られる', vol: ko + 'よう' };
      return m[f] ? b + m[f] : null;
    } else {
      const r = U2[last]; if (!r) return null;
      a = base + r[0]; i = base + r[1]; e = base + r[2]; o = base + r[3];
      te = base + TE[last];
      if (t === 'v5k-s') te = base + 'って';
      if (t === 'v5aru') i = base + 'い';
    }
    const ta = te.replace(/て$/, 'た').replace(/で$/, 'だ');
    let nai = t === 'v1' ? base + 'ない' : a + 'ない';
    if (t === 'v5r-i') nai = 'ない';
    const m = {
      masu: i + 'ます', masen: i + 'ません', mashita: i + 'ました', masendeshita: i + 'ませんでした',
      te, ta, nai, nakatta: nai.slice(0, -1) + 'かった', tai: i + 'たい', mashou: i + 'ましょう',
      pot: t === 'v1' ? base + 'られる' : e + 'る', vol: t === 'v1' ? base + 'よう' : o + 'う'
    };
    return m[f] || null;
  }
  function conjugate(item, f) {
    const kana = conjStr(item.r, item.t, f);
    if (!kana) return null;
    return { kana, kanji: conjStr(item.w, item.t, f) || kana };
  }
  const kindOf = t => !t ? null : t.startsWith('adj') ? 'a' : t.startsWith('v') ? 'v' : null;
  window.Conj = { FORMS, conjugate, kindOf };
})();
