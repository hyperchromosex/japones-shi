// japonés-shi — app principal. Todo corre en el navegador; el progreso se guarda en localStorage.
(function () {
  'use strict';
  const KEY = 'japones-shi:v1';
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.random() * a.length | 0];
  const dayKey = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const addDays = (k, n) => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n).getTime()); };

  // ---------- Íconos (SVG en línea, sin dependencias) ----------
  const IC = {
    flame: '<path d="M12 3c1 3.5 5 5.6 5 10a5 5 0 0 1-10 0c0-2 1-3.6 2-4.5.3 1.5 1 2.5 2 3 0-3-.2-5.5 1-8.5z"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    vol: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', ext: '<path d="M7 17L17 7M8 7h9v9"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".8"/><circle cx="4.5" cy="12" r=".8"/><circle cx="4.5" cy="18" r=".8"/>',
    save: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14"/>'
  };
  const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
  const keys = pairs => `<div class="keys">${pairs.map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('')}</div>`;

  // ---------- Estado ----------
  const DEFAULTS = {
    v: 1, cards: {}, custom: [], lists: [], days: {}, frozen: {},
    streak: { count: 0, last: null, freezes: 0 },
    settings: { newPer: 10, goal: 20, src: 'N5', showReading: false, showEn: false, autoAudio: true, theme: 'dark', retention: 0.9,
      conjForms: ['masu', 'masen', 'mashita', 'te', 'nai', 'ta'], conjPool: 'learned', kanaMode: 'mix', freeMode: 'mix', freeLists: ['hard'], lastList: null },
    conjStats: {}, kanaBest: {}, lastBackup: 0, nextListId: 1, nextCustomId: 100000
  };
  let S = load();
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && raw.v) { const s = Object.assign(structuredClone(DEFAULTS), raw); s.settings = Object.assign({}, DEFAULTS.settings, raw.settings); return s; }
    } catch (e) { console.warn(e); }
    return structuredClone(DEFAULTS);
  }
  let saveT = null;
  function save(now) { clearTimeout(saveT); const f = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('No se pudo guardar: ' + e.message); } }; if (now) f(); else saveT = setTimeout(f, 250); }
  window.addEventListener('beforeunload', () => save(true));
  FSRS.setRetention(S.settings.retention);

  // ---------- Vocabulario ----------
  let VOC = [], BY = new Map();
  function rebuildVocab() { VOC = window.VOCAB.concat(S.custom); BY = new Map(VOC.map(v => [v.id, v])); }
  rebuildVocab();
  const isLearned = id => !!S.cards[id + ':r'];
  const cardsOf = id => [S.cards[id + ':r'], S.cards[id + ':p']].filter(Boolean);
  const lapses = id => cardsOf(id).reduce((a, c) => a + (c.lapses || 0), 0);
  const isHard = id => lapses(id) >= 3;
  function wordOfDay() {
    const d = new Date(), seed = d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
    const pool = window.VOCAB.filter(v => v.w.length > 1 && !/[～〜]/.test(v.w));
    return pool[(seed * 7919) % pool.length];
  }

  // ---------- Racha ----------
  function touchStreak() {
    const st = S.streak, today = dayKey();
    if (!st.last) return;
    const y = addDays(today, -1);
    if (st.last === today || st.last === y) return;
    let missing = [], d = addDays(st.last, 1);
    while (d < today) { missing.push(d); d = addDays(d, 1); }
    if (missing.length && missing.length <= st.freezes) {
      missing.forEach(k => S.frozen[k] = 1); st.freezes -= missing.length; st.last = y;
      toast('Racha protegida: se usó ' + missing.length + ' congelador' + (missing.length > 1 ? 'es' : ''));
    } else if (missing.length) { st.count = 0; st.last = null; }
    save();
  }
  function countAnswer(n = 1) {
    const k = dayKey(); S.days[k] = Math.max(0, (S.days[k] || 0) + n);
    const st = S.streak;
    if (n > 0 && S.days[k] >= S.settings.goal && st.last !== k) {
      st.count = st.last === addDays(k, -1) ? st.count + 1 : 1; st.last = k;
      if (st.count % 7 === 0 && st.freezes < 2) { st.freezes++; toast(st.count + ' días seguidos · +1 congelador de racha'); }
      else toast('Meta diaria cumplida · racha de ' + st.count + (st.count === 1 ? ' día' : ' días'));
    }
    save(); renderStreak();
  }
  function renderStreak() {
    const st = S.streak, met = st.last === dayKey(), el = $('#streak');
    el.classList.toggle('off', !met);
    el.innerHTML = `<span class="fl">${ic('flame')}</span>${st.count}${st.freezes ? `<span class="ice">${ic('snow')}${st.freezes}</span>` : ''}`;
    el.title = met ? 'Meta de hoy cumplida' : `Hoy: ${S.days[dayKey()] || 0} / ${S.settings.goal}`;
  }

  // ---------- Utilidades UI ----------
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); t.style.animation = 'none'; t.offsetHeight; t.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2600); }
  function openModal(html, onMount) { $('#modal-box').innerHTML = html; $('#modal').classList.remove('hidden'); onMount && onMount($('#modal-box')); }
  function closeModal() { $('#modal').classList.add('hidden'); $('#modal-box').innerHTML = ''; }
  $('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeModal(); });
  let jpVoice = null;
  function loadVoice() { const vs = speechSynthesis.getVoices().filter(v => /^ja/i.test(v.lang)); jpVoice = vs.find(v => /Natural|Online|Nanami/i.test(v.name)) || vs[0] || null; }
  if ('speechSynthesis' in window) { loadVoice(); speechSynthesis.onvoiceschanged = loadVoice; }
  function speak(text) {
    if (!('speechSynthesis' in window) || !text) return;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'; if (jpVoice) u.voice = jpVoice; u.rate = .9; speechSynthesis.speak(u);
  }
  const say = v => speak(v.r.replace(/[～〜]/g, ''));
  const jisho = v => 'https://jisho.org/search/' + encodeURIComponent(v.w.replace(/[～〜]/g, ''));
  const sizeCls = w => w.length > 6 ? 'sm' : w.length > 4 ? 'md' : '';
  const typeName = t => ({ v1: 'verbo ichidan', 'vs-i': 'verbo する', vs: 'sustantivo + する', vk: 'verbo くる', 'adj-i': 'adjetivo い', 'adj-ii': 'adjetivo い', 'adj-na': 'adjetivo な' }[t] || (t && t.startsWith('v5') ? 'verbo godan' : ''));
  const typingNow = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'SELECT') && !a.disabled; };
  function kanaInput(el, targetKata) {
    el.addEventListener('input', () => {
      let k = Kana.toKana(el.value, false);
      if (targetKata) k = Kana.toKata(k);
      if (k !== el.value) el.value = k;
    });
  }
  const finalKana = (el, kata) => { let k = Kana.toKana(el.value, true); if (kata) k = Kana.toKata(k); el.value = k; return k; };
  function matches(input, v) {
    const a = Kana.norm(input); if (!a) return false;
    const opts = [v.r, v.w].concat((v.r || '').split(/[;；]/)).map(x => Kana.norm(x.replace(/[～〜()（）]/g, '')));
    return opts.includes(a);
  }
  const verdictHTML = (ok, extra) => `${ic(ok ? 'check' : 'x')}${ok ? 'Correcto' : extra || 'Incorrecto'}`;

  // ---------- Navegación ----------
  let tab = 'study', session = null;
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { if (session) endSession(); go(b.dataset.tab); });
  function go(t) { tab = t; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); render(); }
  function render() { session = null; ({ study: renderHome, lists: renderLists, discover: renderDiscover }[tab])(); }
  $('#btn-settings').innerHTML = ic('gear');
  $('#btn-settings').onclick = openSettings;

  // ---------- Inicio (Estudiar) ----------
  function dueKeys(now = Date.now()) { return Object.keys(S.cards).filter(k => S.cards[k].due <= now); }
  function sourceItems(src) {
    if (src === 'N5' || src === 'N4') return window.VOCAB.filter(v => v.lv === src);
    if (src === 'ALL') return window.VOCAB;
    const l = S.lists.find(l => 'L' + l.id === src); return l ? l.items.map(id => BY.get(id)).filter(Boolean) : [];
  }
  function newPool(src) { return sourceItems(src).filter(v => !isLearned(v.id)); }
  function renderHome() {
    touchStreak();
    const due = dueKeys().length, set = S.settings, src = set.src, pool = newPool(src);
    const learned = VOC.filter(v => isLearned(v.id)).length, hard = VOC.filter(v => isHard(v.id)).length;
    const today = S.days[dayKey()] || 0, pct = Math.min(100, today / set.goal * 100);
    const tomorrow = Object.values(S.cards).filter(c => c.due <= FSRS.startOfDay(Date.now()) + 2 * FSRS.DAY).length - due;
    const n5 = window.VOCAB.filter(v => v.lv === 'N5'), n4 = window.VOCAB.filter(v => v.lv === 'N4');
    const srcOpts = [['N5', 'JLPT N5'], ['N4', 'JLPT N4'], ['ALL', 'N5 + N4']].concat(S.lists.map(l => ['L' + l.id, l.name]));
    const needBackup = Object.keys(S.cards).length > 20 && Date.now() - S.lastBackup > 7 * FSRS.DAY;
    const w = wordOfDay();
    const mode = (a, k, t, d, extra = '', cls = '') => `<div role="button" tabindex="0" class="mode ${cls}" data-a="${a}"><span class="k">${k}</span><span class="t">${t}</span><span class="d">${d}</span>${extra}<span class="go">${ic('right')}</span></div>`;
    app.innerHTML = `<div class="wrap">
      ${needBackup ? `<div class="banner">El progreso se guarda solo en este navegador. Última copia: ${S.lastBackup ? new Date(S.lastBackup).toLocaleDateString('es') : 'nunca'}.<button class="btn small" data-a="export">${ic('save')}Exportar copia</button></div>` : ''}
      <div class="home">
        <div class="side">
          <div class="panel">
            <h3>Racha</h3>
            <div class="streak-big">${ic('flame')}${S.streak.count}<small>${S.streak.count === 1 ? 'día' : 'días'}</small></div>
            <div class="bar ${pct >= 100 ? 'good' : ''}"><div style="width:${pct}%"></div></div>
            <div class="sub-line"><span>Hoy ${today} / ${set.goal}</span>${S.streak.freezes ? `<span class="ice" title="Congeladores de racha">${ic('snow')}${S.streak.freezes}</span>` : ''}</div>
            <div class="heat">${heatmap()}</div>
          </div>
          <div class="panel">
            <h3>Progreso</h3>
            <div class="stats">
              <div class="stat"><b>${learned}</b><span>Aprendidas</span></div>
              <div class="stat"><b>${Math.max(0, tomorrow)}</b><span>Repasos mañana</span></div>
              <div class="stat"><b>${n5.filter(v => isLearned(v.id)).length}<em> / ${n5.length}</em></b><span>JLPT N5</span></div>
              <div class="stat"><b>${n4.filter(v => isLearned(v.id)).length}<em> / ${n4.length}</em></b><span>JLPT N4</span></div>
            </div>
          </div>
        </div>
        <div class="main-col">
          <div class="modes">
            ${mode('review', '復習', 'Repasar', due ? 'Tarjetas pendientes' : 'Al día', `<span class="n">${due}</span>`, 'big ' + (due ? 'hero' : 'dim'))}
            <div role="button" tabindex="0" class="mode" data-a="learn"><span class="k">新</span><span class="t">Aprender</span><span class="d">${Math.min(set.newPer, pool.length)} nuevas · ${pool.length} restantes</span>
              <select id="src" title="Fuente">${srcOpts.map(([v, n]) => `<option value="${v}" ${v === src ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
            ${mode('free', '自由', 'Práctica libre', 'Por listas', hard ? `<span class="n chip">${hard} difíciles</span>` : '')}
            ${mode('conj', '活用', 'Conjugación', 'Verbos y adjetivos')}
            ${mode('kana', 'かな', 'Kana rápido', `Sprint de 60 s · récord ${S.kanaBest[set.kanaMode] || 0}`)}
          </div>
          <div class="panel">
            <h3>Palabra del día<span class="tag">${esc(w.lv)}</span></h3>
            <div class="wotd-strip">
              <div class="word jp">${esc(w.w)}</div>
              <div class="info"><div class="reading">${w.w !== w.r ? esc(w.r) : ''}</div><div class="meaning">${esc(w.es)}</div></div>
              <div class="tools"><button class="btn small ghost" data-a="wsay" title="Escuchar">${ic('vol')}</button><button class="btn small" data-a="wadd">${ic('plus')}Lista</button><a class="btn small ghost" href="${jisho(w)}" target="_blank" rel="noopener">Jisho${ic('ext')}</a></div>
            </div>
          </div>
        </div>
      </div></div>`;
    const sel = $('#src'); sel.onclick = e => e.stopPropagation(); sel.onkeydown = e => e.stopPropagation();
    sel.onchange = () => { set.src = sel.value; save(); renderHome(); };
    const act = a => {
      if (a === 'review') { if (due) startReview(); else toast('No hay repasos pendientes.'); }
      if (a === 'learn') startLearn();
      if (a === 'free') freeDialog();
      if (a === 'conj') conjDialog();
      if (a === 'kana') kanaDialog();
      if (a === 'export') exportData();
      if (a === 'wsay') say(w);
      if (a === 'wadd') addToListPrompt(w);
    };
    app.querySelectorAll('[data-a]').forEach(b => {
      b.onclick = () => act(b.dataset.a);
      if (b.classList.contains('mode')) b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(b.dataset.a); } };
    });
  }
  function heatmap() {
    const weeks = 18, today = dayKey(), start = addDays(today, -((weeks - 1) * 7 + new Date().getDay()));
    let out = '', d = start;
    while (d <= today) {
      const n = S.days[d] || 0, g = S.settings.goal;
      const cls = (S.frozen[d] ? 'fz' : n >= g * 2 ? 'l3' : n >= g ? 'l2' : n > 0 ? 'l1' : '') + (d === today ? ' today' : '');
      out += `<i class="${cls}" title="${d} · ${n}${S.frozen[d] ? ' · congelado' : ''}"></i>`; d = addDays(d, 1);
    }
    return out;
  }

  // ---------- Motor de sesión ----------
  function sessionShell(title) {
    app.innerHTML = `<div class="session"><div class="s-top"><button class="icon" id="s-exit" title="Salir (Esc)">${ic('x')}</button><span class="title">${esc(title)}</span><div class="bar"><div id="s-prog" style="width:0"></div></div><span id="s-count"></span><button class="icon hidden" id="s-undo" title="Deshacer (←)">${ic('undo')}</button></div>
      <div class="s-body" id="s-body"></div><div class="s-foot" id="s-foot"></div></div>`;
    $('#s-exit').onclick = () => endSession();
  }
  function setUndo(fn) { const b = $('#s-undo'); if (!b) return; session.onBack = fn; b.classList.toggle('hidden', !fn); b.onclick = fn; }
  function setProgress(done, total, extra) { $('#s-prog').style.width = (total ? done / total * 100 : 0) + '%'; $('#s-count').textContent = extra != null ? extra : done + ' / ' + total; }
  function endSession() { if (session && session.timer) clearInterval(session.timer); session = null; 'speechSynthesis' in window && speechSynthesis.cancel(); go('study'); }
  document.addEventListener('keydown', e => {
    if (!$('#modal').classList.contains('hidden')) { if (e.key === 'Escape') closeModal(); return; }
    if (!session) return;
    if (e.key === 'Escape') { e.preventDefault(); endSession(); return; }
    if ((e.key === 'ArrowLeft' || (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey))) && session.onBack && !typingNow()) { e.preventDefault(); session.onBack(); return; }
    session.onKey && session.onKey(e);
  });
  function distractors(v, n, field) {
    const kind = Conj.kindOf(v.t) || 'x';
    let pool = VOC.filter(x => x.id !== v.id && x[field] !== v[field] && (Conj.kindOf(x.t) || 'x') === kind);
    if (pool.length < n) pool = VOC.filter(x => x.id !== v.id && x[field] !== v[field]);
    const out = [], seen = new Set([v[field]]);
    while (out.length < n && pool.length) { const x = pick(pool); if (!seen.has(x[field])) { seen.add(x[field]); out.push(x); } }
    return out;
  }
  // Opción múltiple. dir 'r' = japonés -> significado; 'p' = significado -> japonés
  function askChoice(v, dir, doneCb) {
    const opts = shuffle([v].concat(distractors(v, 3, dir === 'r' ? 'es' : 'w')));
    const body = $('#s-body'), foot = $('#s-foot');
    body.innerHTML = dir === 'r'
      ? `<span class="tag dir">Significado</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r && S.settings.showReading ? esc(v.r) : ''}</div>`
      : `<span class="tag dir">Palabra</span><div class="meaning">${esc(v.es)}</div>${typeName(v.t) ? `<span class="tag">${typeName(v.t)}</span>` : ''}`;
    foot.innerHTML = `<div class="choices">${opts.map((o, i) => `<button class="choice ${dir === 'p' ? 'jp' : ''}" data-i="${i}"><span class="num">${i + 1}</span>${esc(dir === 'r' ? o.es : o.w)}</button>`).join('')}</div>`;
    if (dir === 'r' && S.settings.autoAudio) say(v);
    let answered = false, fired = false;
    const done = ok => { if (!fired) { fired = true; doneCb(ok); } };
    const choose = i => {
      if (answered) return; answered = true;
      const ok = dir === 'r' ? opts[i].es === v.es : opts[i].w === v.w;
      const box = foot.querySelector('.choices'), btns = box.querySelectorAll('.choice');
      box.classList.add('done');
      btns.forEach((b, j) => { if (opts[j] === v) b.classList.add('ok'); });
      if (!ok) btns[i].classList.add('no');
      body.innerHTML = `<span class="verdict ${ok ? 'ok' : 'no'}">${verdictHTML(ok)}</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r ? esc(v.r) : ''}</div><div class="meaning">${esc(v.es)}</div>`;
      if (dir === 'p' && S.settings.autoAudio) say(v);
      session.onKey = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); done(ok); } };
      if (ok) setTimeout(() => { if (session) done(ok); }, 750);
      else foot.insertAdjacentHTML('beforeend', keys([['Enter', 'continuar']]));
    };
    foot.querySelectorAll('.choice').forEach(b => b.onclick = () => choose(+b.dataset.i));
    session.onKey = e => { const n = +e.key; if (n >= 1 && n <= 4) choose(n - 1); };
  }
  // Escritura: significado -> japonés (romaji se convierte en kana)
  function askTyping(v, done) {
    const body = $('#s-body'), foot = $('#s-foot');
    body.innerHTML = `<span class="tag dir">Escritura</span><div class="meaning">${esc(v.es)}</div>${typeName(v.t) ? `<span class="tag">${typeName(v.t)}</span>` : ''}
      <input class="answer-in" id="ans" autocomplete="off" spellcheck="false" placeholder="romaji o kana"><span class="verdict" id="verdict"></span><div class="reading" id="reveal"></div>`;
    foot.innerHTML = keys([['Enter', 'comprobar'], ['Tab', 'mostrar respuesta']]);
    const inp = $('#ans'); kanaInput(inp); inp.focus();
    let checked = false;
    const check = giveUp => {
      if (checked) return; checked = true;
      finalKana(inp);
      const ok = !giveUp && matches(inp.value, v);
      inp.classList.add(ok ? 'ok' : 'no'); inp.disabled = true;
      const vd = $('#verdict'); vd.className = 'verdict ' + (ok ? 'ok' : 'no'); vd.innerHTML = verdictHTML(ok, giveUp ? 'Respuesta' : '');
      $('#reveal').innerHTML = `<span class="word ${sizeCls(v.w)}" style="font-size:42px">${esc(v.w)}</span>${v.w !== v.r ? '<br>' + esc(v.r) : ''}`;
      if (S.settings.autoAudio) say(v);
      done(ok, inp.value);
    };
    session.onKey = e => {
      if (e.key === 'Enter' && !checked) { e.preventDefault(); check(false); }
      else if (e.key === 'Tab' && !checked) { e.preventDefault(); check(true); }
    };
  }
  function continueBtn(next, extra = '') {
    $('#s-foot').innerHTML = `<button class="btn primary" id="go">Continuar <kbd>Enter</kbd></button>${extra}`;
    $('#go').onclick = next; session.onKey = e => { if (e.key === 'Enter') { e.preventDefault(); next(); } };
  }
  function summary(title, nums, lines, again) {
    setUndo(null);
    session.onKey = e => { if (e.key === 'Enter') { e.preventDefault(); again ? again() : endSession(); } };
    $('#s-body').innerHTML = `<div class="summary"><div class="big">${esc(title)}</div>
      <div class="nums">${nums.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>
      ${lines.map(l => `<div class="misses">${l}</div>`).join('')}</div>`;
    $('#s-foot').innerHTML = `<button class="btn" id="s-done">Inicio</button>${again ? `<button class="btn primary" id="s-again">Otra ronda <kbd>Enter</kbd></button>` : ''}`;
    $('#s-done').onclick = () => endSession(); if (again) $('#s-again').onclick = again;
  }
  // Agregar la palabra actual a una lista
  const listButton = () => `<div style="position:relative"><button class="btn small ghost" id="addlist">${ic('plus')}Lista <kbd>L</kbd></button></div>`;
  function bindListButton(v) {
    const b = $('#addlist'); if (!b) return () => {};
    const open = () => {
      const old = document.querySelector('.pop'); if (old) { old.remove(); return; }
      const pop = document.createElement('div'); pop.className = 'pop';
      pop.innerHTML = S.lists.map(l => `<button data-l="${l.id}" class="${l.items.includes(v.id) ? 'on' : ''}">${l.items.includes(v.id) ? ic('check') : ic('list')}${esc(l.name)}</button>`).join('') + `<button data-l="new">${ic('plus')}Nueva lista…</button>`;
      b.parentNode.appendChild(pop);
      pop.querySelectorAll('button').forEach(x => x.onclick = () => {
        let l;
        if (x.dataset.l === 'new') { const name = prompt('Nombre de la lista'); if (!name || !name.trim()) return; l = newList(name); }
        else l = S.lists.find(l => l.id == x.dataset.l);
        if (!l.items.includes(v.id)) { l.items.push(v.id); toast('Agregada a ' + l.name); } else { l.items = l.items.filter(i => i !== v.id); toast('Quitada de ' + l.name); }
        S.settings.lastList = l.id; save(); pop.remove();
      });
    };
    b.onclick = open; return open;
  }
  function newList(name) { const l = { id: S.nextListId++, name: name.trim().slice(0, 40), items: [] }; S.lists.push(l); save(); return l; }

  // ---------- Repaso (SRS) ----------
  function startReview() {
    const ks = shuffle(dueKeys()).sort((a, b) => (S.cards[a].st === 'relearn') - (S.cards[b].st === 'relearn'));
    session = { queue: ks, done: 0, total: ks.length, again: 0, start: Date.now(), history: [] };
    sessionShell('Repaso'); nextReview();
  }
  function nextReview() {
    const s = session; if (!s) return;
    const extra = s.queue.length - (s.total - s.done);
    setProgress(s.done, s.total, s.done + ' / ' + s.total + (extra > 0 ? '  +' + extra : ''));
    setUndo(s.history.length ? undoReview : null);
    if (!s.queue.length) { renderStreak(); return summary('お疲れ様', [[s.done, 'repasos'], [s.again, 'repetidas'], [Math.max(1, Math.round((Date.now() - s.start) / 60000)) + ' min', 'tiempo']], []); }
    const key = s.queue[0], [idStr, dir] = key.split(':'), v = BY.get(+idStr);
    if (!v) { s.queue.shift(); delete S.cards[key]; return nextReview(); }
    const card = S.cards[key];
    const grade = g => {
      s.history.push({ key, card, queue: s.queue.slice(), done: s.done, again: s.again });
      S.cards[key] = FSRS.review(card, g); countAnswer();
      s.queue.shift();
      if (g === 1) { s.again++; s.queue.splice(Math.min(s.queue.length, 4), 0, key); }
      else s.done++;
      if (g === 1 && S.cards[key].lapses === 3) toast(v.w + ' se agregó a Difíciles');
      nextReview();
    };
    const prev = FSRS.preview(card);
    const gradeBar = sug => `<div class="grades">${['Otra vez', 'Difícil', 'Bien', 'Fácil'].map((n, i) => `<button class="grade g${i + 1} ${sug === i + 1 ? 'sug' : ''}" data-g="${i + 1}">${n}<small>${prev[i]}</small></button>`).join('')}</div>`;
    const tools = `<div class="tools"><button class="btn small ghost" id="audio" title="Escuchar (A)">${ic('vol')}</button><a class="btn small ghost" href="${jisho(v)}" target="_blank" rel="noopener">Jisho${ic('ext')}</a>${listButton()}</div>`;
    const bindGrades = sug => {
      $('#s-foot').innerHTML = gradeBar(sug) + tools;
      $('#s-foot').querySelectorAll('.grade').forEach(b => b.onclick = () => grade(+b.dataset.g));
      $('#audio').onclick = () => say(v); const openList = bindListButton(v);
      session.onKey = e => {
        const n = +e.key; if (n >= 1 && n <= 4) return grade(n);
        if (e.key === 'Enter' && sug) { e.preventDefault(); return grade(sug); }
        if (e.key === ' ' && !sug) { e.preventDefault(); return grade(3); }
        if (e.key.toLowerCase() === 'a') say(v);
        if (e.key.toLowerCase() === 'l') openList();
      };
    };
    if (dir === 'r') {
      const showR = S.settings.showReading && v.w !== v.r;
      $('#s-body').innerHTML = `<span class="tag dir">Reconocer</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${showR ? esc(v.r) : ''}</div><div class="meaning">&nbsp;</div>`;
      $('#s-foot').innerHTML = `<button class="btn primary" id="flip">Mostrar respuesta <kbd>Espacio</kbd></button>`;
      if (S.settings.autoAudio) say(v);
      const flip = () => {
        $('#s-body').innerHTML = `<span class="tag dir">Reconocer</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r ? esc(v.r) : ''}</div><div class="meaning">${esc(v.es)}</div>${S.settings.showEn ? `<div class="en">${esc(v.en)}</div>` : ''}${typeName(v.t) ? `<span class="tag">${typeName(v.t)}</span>` : ''}`;
        bindGrades(0);
      };
      $('#flip').onclick = flip;
      session.onKey = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } };
    } else {
      askTyping(v, ok => bindGrades(ok ? 3 : 1));
    }
  }
  function undoReview() {
    const s = session, h = s && s.history.pop(); if (!h) return;
    S.cards[h.key] = h.card; s.queue = h.queue; s.done = h.done; s.again = h.again;
    countAnswer(-1); toast('Calificación deshecha'); nextReview();
  }

  // ---------- Aprender (lotes de palabras nuevas) ----------
  function startLearn() {
    const pool = newPool(S.settings.src);
    if (!pool.length) return toast('No quedan palabras nuevas en esta fuente.');
    const items = pool.slice(0, S.settings.newPer);
    session = { items, i: 0, quiz: [], errors: {}, known: new Set(), steps: {} };
    sessionShell('Aprender'); presentNext();
  }
  function presentNext() {
    const s = session; if (!s) return;
    if (s.i >= s.items.length) return startQuiz();
    const v = s.items[s.i];
    setProgress(s.i, s.items.length, (s.i + 1) + ' / ' + s.items.length);
    const back = () => { if (s.i > 0) { s.i--; s.known.delete(s.items[s.i].id); presentNext(); } };
    setUndo(s.i > 0 ? back : null);
    $('#s-body').innerHTML = `<span class="tag dir">Nueva · ${esc(v.lv)}</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r ? esc(v.r) : ''}</div><div class="meaning">${esc(v.es)}</div>${S.settings.showEn ? `<div class="en">${esc(v.en)}</div>` : ''}${typeName(v.t) ? `<span class="tag">${typeName(v.t)}</span>` : ''}`;
    $('#s-foot').innerHTML = `<button class="btn" id="prev" ${s.i ? '' : 'disabled'}>${ic('left')}Anterior</button><button class="btn" id="known">Conocida <kbd>K</kbd></button><button class="btn primary" id="next">Siguiente <kbd>Enter</kbd></button>
      <div class="tools"><button class="btn small ghost" id="audio" title="Escuchar (A)">${ic('vol')}</button><a class="btn small ghost" href="${jisho(v)}" target="_blank" rel="noopener">Jisho${ic('ext')}</a>${listButton()}</div>`;
    say(v);
    const next = () => { s.i++; presentNext(); };
    const known = () => { s.known.add(v.id); next(); };
    $('#next').onclick = next; $('#known').onclick = known; $('#prev').onclick = back; $('#audio').onclick = () => say(v); const openList = bindListButton(v);
    session.onKey = e => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); }
      const k = e.key.toLowerCase(); if (k === 'k') known(); if (k === 'a') say(v); if (k === 'l') openList();
    };
  }
  // Cada palabra pasa por 3 pasos: elegir significado, elegir palabra, escribirla.
  function startQuiz() {
    const s = session; setUndo(null);
    s.items.filter(v => s.known.has(v.id)).forEach(v => schedule(v, 4));
    const rest = s.items.filter(v => !s.known.has(v.id));
    if (!rest.length) return finishLearn();
    s.quiz = shuffle(rest.map(v => v.id)); rest.forEach(v => { s.steps[v.id] = 0; s.errors[v.id] = 0; });
    s.totalSteps = rest.length * 3; quizNext();
  }
  function quizNext() {
    const s = session; if (!s) return;
    const doneSteps = Object.values(s.steps).reduce((a, b) => a + b, 0);
    setProgress(doneSteps, s.totalSteps, Math.round(doneSteps / s.totalSteps * 100) + ' %');
    if (!s.quiz.length) return finishLearn();
    const id = s.quiz.shift(), v = BY.get(id), step = s.steps[id];
    const after = ok => {
      countAnswer();
      if (ok) { s.steps[id]++; if (s.steps[id] < 3) s.quiz.splice(Math.min(s.quiz.length, 2 + (Math.random() * 3 | 0)), 0, id); }
      else { s.errors[id]++; s.steps[id] = Math.max(0, s.steps[id] - 1); s.quiz.splice(Math.min(s.quiz.length, 2), 0, id); }
    };
    if (step === 0) askChoice(v, 'r', ok => { after(ok); quizNext(); });
    else if (step === 1) askChoice(v, 'p', ok => { after(ok); quizNext(); });
    else askTyping(v, ok => { after(ok); continueBtn(quizNext); });
  }
  function schedule(v, g) { const now = Date.now(); S.cards[v.id + ':r'] = FSRS.review(null, g, now); S.cards[v.id + ':p'] = FSRS.review(null, g, now); }
  function finishLearn() {
    const s = session;
    s.items.filter(v => !s.known.has(v.id)).forEach(v => schedule(v, s.errors[v.id] ? 2 : 3));
    save(); renderStreak();
    const studied = s.items.length - s.known.size, perfect = s.items.filter(v => !s.known.has(v.id) && !s.errors[v.id]).length;
    summary('よくできました', [[s.items.length, 'agregadas a Repasar'], [perfect + ' / ' + studied, 'sin errores'], [s.known.size, 'conocidas']], [],
      newPool(S.settings.src).length ? startLearn : null);
  }

  // ---------- Práctica libre (listas, no afecta el SRS) ----------
  function systemLists() {
    const learnedToday = VOC.filter(v => { const c = S.cards[v.id + ':r']; return c && c.reps <= 1 && dayKey(c.last) === dayKey(); });
    const recent = VOC.filter(v => cardsOf(v.id).some(c => c.st === 'relearn' || (c.lapses && Date.now() - c.last < 7 * FSRS.DAY)));
    return [
      { id: 'hard', name: 'Difíciles', items: VOC.filter(v => isHard(v.id)).map(v => v.id) },
      { id: 'recent', name: 'Fallos recientes', items: recent.map(v => v.id) },
      { id: 'today', name: 'Aprendidas hoy', items: learnedToday.map(v => v.id) },
      { id: 'learned', name: 'Todas las aprendidas', items: VOC.filter(v => isLearned(v.id)).map(v => v.id) }
    ];
  }
  const allLists = () => systemLists().concat(S.lists);
  function freeDialog(preset) {
    const set = S.settings, chosen = new Set((preset ? [preset] : set.freeLists).map(String));
    const ls = allLists();
    openModal(`<h2>Práctica libre</h2><div class="lead">No modifica los intervalos de repaso.</div>
      <div class="sec">Listas</div>
      <div class="checks">${ls.map(l => `<label><input type="checkbox" value="${l.id}" ${chosen.has(String(l.id)) ? 'checked' : ''} ${l.items.length ? '' : 'disabled'}> ${esc(l.name)} <span class="muted">${l.items.length}</span></label>`).join('')}</div>
      <div class="field">Modo<select id="fm"><option value="mix">Mixto</option><option value="r">Reconocer</option><option value="p">Escribir</option></select></div>
      <div class="modal-actions"><button class="btn ghost" id="cx">Cancelar</button><button class="btn primary" id="ok">Empezar</button></div>`, box => {
      box.querySelector('#fm').value = set.freeMode;
      box.querySelector('#cx').onclick = closeModal;
      box.querySelector('#ok').onclick = () => {
        const ids = [...box.querySelectorAll('input:checked')].map(i => i.value);
        set.freeLists = ids; set.freeMode = box.querySelector('#fm').value; save();
        const items = new Set(); ls.filter(l => ids.includes(String(l.id))).forEach(l => l.items.forEach(i => items.add(i)));
        if (!items.size) return toast('Selecciona al menos una lista con palabras.');
        closeModal(); startFree([...items]);
      };
    });
  }
  function startFree(ids) {
    session = { queue: shuffle(ids.slice()), total: ids.length, done: 0, wrong: 0, ids };
    sessionShell('Práctica libre'); freeNext();
  }
  function freeNext() {
    const s = session; if (!s) return;
    setProgress(s.done, s.total);
    if (!s.queue.length) return summary('おしまい', [[s.total, 'palabras'], [s.wrong, 'errores']], [], () => startFree(s.ids));
    const id = s.queue.shift(), v = BY.get(id); if (!v) return freeNext();
    const mode = S.settings.freeMode === 'mix' ? pick(['r', 'r', 'p']) : S.settings.freeMode;
    const after = ok => { countAnswer(); if (ok) s.done++; else { s.wrong++; s.queue.splice(Math.min(s.queue.length, 3), 0, id); } };
    if (mode === 'r') askChoice(v, 'r', ok => { after(ok); freeNext(); });
    else askTyping(v, ok => {
      after(ok); continueBtn(freeNext, listButton());
      const openList = bindListButton(v), base = session.onKey;
      session.onKey = e => { if (e.key.toLowerCase() === 'l') openList(); else base(e); };
    });
  }

  // ---------- Conjugación ----------
  function conjDialog() {
    const set = S.settings, st = S.conjStats;
    const fmt = f => { const x = st[f.id]; return x && x.n ? ` <span class="muted">${Math.round(x.ok / x.n * 100)}%</span>` : ''; };
    const box = kind => Conj.FORMS.filter(f => f.kind === kind).map(f => `<label title="${esc(f.ex)}"><input type="checkbox" value="${f.id}" ${set.conjForms.includes(f.id) ? 'checked' : ''}> <span>${f.label}${fmt(f)}</span></label>`).join('');
    openModal(`<h2>Conjugación</h2><div class="lead">Rondas de 20. Las formas con menor precisión aparecen más.</div>
      <div class="sec">Verbos</div><div class="checks">${box('v')}</div>
      <div class="sec">Adjetivos</div><div class="checks">${box('a')}</div>
      <div class="field">Palabras<select id="cp"><option value="learned">Aprendidas</option><option value="N5">JLPT N5</option><option value="ALL">N5 + N4</option></select></div>
      <div class="modal-actions"><button class="btn ghost" id="cx">Cancelar</button><button class="btn primary" id="ok">Empezar</button></div>`, b => {
      b.querySelector('#cp').value = set.conjPool;
      b.querySelector('#cx').onclick = closeModal;
      b.querySelector('#ok').onclick = () => {
        set.conjForms = [...b.querySelectorAll('input:checked')].map(i => i.value); set.conjPool = b.querySelector('#cp').value; save();
        if (!set.conjForms.length) return toast('Selecciona al menos una forma.');
        closeModal(); startConj();
      };
    });
  }
  function conjPool(poolSetting) {
    const set = S.settings, p = poolSetting || set.conjPool, kinds = new Set(set.conjForms.map(id => Conj.FORMS.find(f => f.id === id).kind));
    let base = p === 'learned' ? VOC.filter(v => isLearned(v.id)) : p === 'N5' ? window.VOCAB.filter(v => v.lv === 'N5') : window.VOCAB;
    return base.filter(v => v.t && !['v5r-i', 'v5aru'].includes(v.t) && kinds.has(Conj.kindOf(v.t)) && !/[～〜]/.test(v.w));
  }
  function startConj() {
    let pool = conjPool();
    if (pool.length < 4) { toast('Pocas palabras aprendidas para estas formas: se usa JLPT N5.'); pool = conjPool('N5'); }
    session = { pool, n: 0, total: 20, ok: 0, misses: [] };
    sessionShell('Conjugación'); conjNext();
  }
  function conjNext() {
    const s = session; if (!s) return;
    setProgress(s.n, s.total);
    if (s.n >= s.total) return summary(s.ok + ' / ' + s.total, [[Math.round(s.ok / s.total * 100) + ' %', 'precisión']], s.misses.slice(0, 5).map(m => `<span class="jp">${esc(m)}</span>`), startConj);
    const forms = S.settings.conjForms.map(id => Conj.FORMS.find(f => f.id === id));
    const weight = f => { const x = S.conjStats[f.id]; return x && x.n >= 4 ? 1.5 - x.ok / x.n : 1; };
    let v, f, c, tries = 0;
    do {
      v = pick(s.pool); const fs = forms.filter(f => f.kind === Conj.kindOf(v.t)); if (!fs.length) continue;
      const tot = fs.reduce((a, f) => a + weight(f), 0); let r = Math.random() * tot; f = fs.find(f => (r -= weight(f)) <= 0) || fs[0];
      c = Conj.conjugate(v, f.id);
    } while (!c && ++tries < 50);
    if (!c) return summary('Sin palabras', [], ['No hay palabras disponibles para estas formas.']);
    const base = v.t === 'vs' ? v.w + 'する' : v.w, baseR = v.t === 'vs' ? v.r + 'する' : v.r;
    $('#s-body').innerHTML = `<span class="tag">${typeName(v.t)}</span><div class="word ${sizeCls(base)}">${esc(base)}</div><div class="reading" style="font-size:19px">${base !== baseR ? esc(baseR) + ' · ' : ''}<span class="muted" style="font-family:var(--ui)">${esc(v.es)}</span></div>
      <span class="tag dir" style="margin-top:4px">${esc(f.label)} · <span class="jp">${esc(f.ex)}</span></span>
      <input class="answer-in" id="ans" autocomplete="off" spellcheck="false" placeholder="romaji o kana"><span class="verdict" id="verdict"></span><div class="reading" id="reveal"></div>`;
    $('#s-foot').innerHTML = keys([['Enter', 'comprobar'], ['Tab', 'mostrar respuesta']]);
    const inp = $('#ans'); kanaInput(inp); inp.focus();
    let checked = false;
    const check = giveUp => {
      if (checked) return; checked = true; finalKana(inp);
      const a = Kana.norm(inp.value), ok = !giveUp && (a === Kana.norm(c.kana) || a === Kana.norm(c.kanji));
      const stt = S.conjStats[f.id] = S.conjStats[f.id] || { ok: 0, n: 0 }; stt.n++; if (ok) { stt.ok++; s.ok++; } else s.misses.push(`${base} → ${c.kanji} · ${f.label}`);
      s.n++; countAnswer();
      inp.classList.add(ok ? 'ok' : 'no'); inp.disabled = true;
      const vd = $('#verdict'); vd.className = 'verdict ' + (ok ? 'ok' : 'no'); vd.innerHTML = verdictHTML(ok, giveUp ? 'Respuesta' : '');
      $('#reveal').innerHTML = `${esc(c.kanji)}${c.kanji !== c.kana ? ' <span class="muted">· ' + esc(c.kana) + '</span>' : ''}`;
      if (S.settings.autoAudio) speak(c.kana);
      setTimeout(() => continueBtn(conjNext), 0);
    };
    session.onKey = e => { if (e.key === 'Enter' && !checked) { e.preventDefault(); check(false); } else if (e.key === 'Tab' && !checked) { e.preventDefault(); check(true); } };
  }

  // ---------- Kana rápido ----------
  function kanaDialog() {
    openModal(`<h2>Kana rápido</h2><div class="lead">60 segundos. Escribe la lectura en romaji; avanza al acertar.</div>
      <div class="field">Escritura<select id="km"><option value="mix">Mixto</option><option value="hira">Hiragana</option><option value="kata">Katakana</option></select></div>
      <div class="modal-actions"><button class="btn ghost" id="cx">Cancelar</button><button class="btn primary" id="ok">Empezar</button></div>`, box => {
      box.querySelector('#km').value = S.settings.kanaMode; box.querySelector('#cx').onclick = closeModal;
      box.querySelector('#ok').onclick = () => { S.settings.kanaMode = box.querySelector('#km').value; save(); closeModal(); startKana(); };
    });
  }
  function kanaWords(mode) {
    const words = [];
    window.VOCAB.forEach(v => {
      const r = v.r.replace(/[～〜\s]/g, ''); if (!Kana.isKanaOnly(r) || r.length < 2 || r.length > 7) return;
      const kata = Kana.hasKata(r);
      if (mode === 'hira' && !kata) words.push(r);
      if (mode === 'kata') words.push(Kana.toKata(r));
      if (mode === 'mix') words.push(kata ? r : Math.random() < .35 ? Kana.toKata(r) : r);
    });
    return shuffle(words);
  }
  function startKana() {
    const mode = S.settings.kanaMode;
    session = { words: kanaWords(mode), i: 0, ok: 0, chars: 0, skipped: [], left: 60, started: false, mode };
    sessionShell('Kana rápido'); setProgress(0, 1, '60 s');
    kanaShow();
  }
  function kanaShow() {
    const s = session; if (!s) return;
    const w = s.words[s.i % s.words.length], kata = Kana.hasKata(w);
    $('#s-body').innerHTML = `<div class="word ${sizeCls(w)}">${esc(w)}</div><input class="answer-in" id="ans" autocomplete="off" spellcheck="false" placeholder="${s.started ? '' : 'empieza a escribir'}"><span class="verdict">${s.ok} ${s.ok === 1 ? 'palabra' : 'palabras'}</span>`;
    $('#s-foot').innerHTML = keys([['Tab', 'omitir'], ['Esc', 'salir']]);
    const inp = $('#ans'); inp.focus();
    inp.addEventListener('input', () => {
      if (!s.started) { s.started = true; s.timer = setInterval(kanaTick, 1000); }
      let k = Kana.toKana(inp.value, false); if (kata) k = Kana.toKata(k);
      if (k !== inp.value) inp.value = k;
      if (Kana.norm(Kana.toKana(inp.value, true)) === Kana.norm(w)) { inp.classList.add('ok'); s.ok++; s.chars += w.length; s.i++; setTimeout(kanaShow, 120); }
    });
    session.onKey = e => { if (e.key === 'Tab') { e.preventDefault(); s.skipped.push(w); s.i++; kanaShow(); } };
  }
  function kanaTick() {
    const s = session; if (!s) return;
    s.left--; setProgress(60 - s.left, 60, s.left + ' s');
    if (s.left <= 0) {
      clearInterval(s.timer); s.timer = null;
      const best = S.kanaBest[s.mode] || 0, rec = s.ok > best; if (rec) S.kanaBest[s.mode] = s.ok;
      countAnswer(s.ok);
      summary(rec ? 'Nuevo récord' : 'Tiempo', [[s.ok, 'palabras'], [s.chars, 'kana / min'], [Math.max(best, s.ok), 'récord']],
        s.skipped.slice(0, 5).map(w => `<span class="jp">${esc(w)}</span> · ${esc(Kana.toRomaji(w))}`), startKana);
    }
  }

  // ---------- Listas ----------
  let curList = 'hard';
  function renderLists() {
    const ls = allLists(), sys = systemLists();
    let L = ls.find(l => String(l.id) === String(curList)) || ls[0]; curList = L.id;
    const custom = typeof L.id === 'number';
    app.innerHTML = `<div class="wrap"><div class="lists">
      <div class="list-nav"><div class="sec">Automáticas</div>${sys.map(navBtn).join('')}
        <div class="sec">Mis listas</div>
        ${S.lists.map(navBtn).join('') || '<div class="empty-note">Sin listas</div>'}
        <button class="add" id="newlist">${ic('plus')}Nueva lista</button></div>
      <div class="list-main">
        <div class="list-head"><h2>${esc(L.name)} <span>${L.items.length}</span></h2>
          ${custom ? `<button class="btn small ghost" id="ren">Renombrar</button><button class="btn small ghost danger" id="del">Eliminar</button><button class="btn small" id="learnL">Aprender</button>` : ''}
          <button class="btn small primary" id="prac" ${L.items.length ? '' : 'disabled'}>Practicar</button></div>
        ${custom ? `<div class="search">${ic('search')}<input id="q" placeholder="Agregar palabra: kanji, kana, romaji o español" autocomplete="off"><div class="results hidden" id="res"></div></div>` : ''}
        <div class="table" id="tbl"></div>
      </div></div></div>`;
    const table = () => {
      const items = L.items.map(id => BY.get(id)).filter(Boolean);
      $('#tbl').innerHTML = items.length ? items.map(v => row(v, custom ? 'rm' : 'say')).join('')
        : `<div class="empty">${custom ? 'Lista vacía. Usa la búsqueda o el botón Lista durante el estudio.' : 'Se completa automáticamente durante el estudio.'}</div>`;
      app.querySelector('.list-head h2 span').textContent = L.items.length;
      const nb = app.querySelector('.list-nav button.on span'); if (nb) nb.textContent = L.items.length;
      $('#prac').disabled = !L.items.length;
      $('#tbl').querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { L.items = L.items.filter(i => i !== +b.dataset.rm); save(); table(); });
      $('#tbl').querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(BY.get(+b.dataset.say)));
    };
    table();
    app.querySelectorAll('[data-list]').forEach(b => b.onclick = () => { curList = isNaN(+b.dataset.list) ? b.dataset.list : +b.dataset.list; renderLists(); });
    $('#newlist').onclick = () => { const n = prompt('Nombre de la lista'); if (n && n.trim()) { curList = newList(n).id; renderLists(); } };
    $('#prac').onclick = () => freeDialog(String(L.id));
    if (!custom) return;
    $('#ren').onclick = () => { const n = prompt('Nuevo nombre', L.name); if (n && n.trim()) { L.name = n.trim().slice(0, 40); save(); renderLists(); } };
    $('#del').onclick = () => { if (confirm('¿Eliminar la lista «' + L.name + '»? Las palabras y el progreso se conservan.')) { S.lists = S.lists.filter(x => x !== L); if (S.settings.src === 'L' + L.id) S.settings.src = 'N5'; save(); curList = 'hard'; renderLists(); } };
    $('#learnL').onclick = () => { S.settings.src = 'L' + L.id; save(); go('study'); startLearn(); };
    const q = $('#q'), res = $('#res');
    q.addEventListener('input', () => {
      const t = q.value.trim(); if (!t) { res.classList.add('hidden'); return; }
      const hits = search(t).slice(0, 40);
      res.innerHTML = hits.map(v => row(v, L.items.includes(v.id) ? 'added' : 'add')).join('') +
        `<div class="mk"><button class="btn small ghost" id="mk">${ic('plus')}Crear palabra propia «${esc(t)}»</button></div>`;
      res.classList.remove('hidden');
      res.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const id = +b.dataset.add; if (!L.items.includes(id)) { L.items.push(id); save(); } b.outerHTML = `<span class="added">${ic('check')}</span>`; table(); });
      $('#mk').onclick = () => customWordDialog(t, v => { L.items.push(v.id); save(); renderLists(); });
    });
    q.addEventListener('keydown', e => { if (e.key === 'Escape') { q.value = ''; res.classList.add('hidden'); } });
    document.addEventListener('mousedown', function off(e) { if (!res.isConnected) return document.removeEventListener('mousedown', off); if (!e.target.closest('.search')) res.classList.add('hidden'); });
  }
  function navBtn(l) { return `<button data-list="${l.id}" class="${String(l.id) === String(curList) ? 'on' : ''}">${esc(l.name)}<span>${l.items.length}</span></button>`; }
  function status(v) {
    if (!isLearned(v.id)) return '<span class="pill new">Nueva</span>';
    if (isHard(v.id)) return '<span class="pill hard">Difícil</span>';
    const r = Math.round(FSRS.retrievability(S.cards[v.id + ':r']) * 100); return `<span class="pill lrn">Aprendida · ${r}%</span>`;
  }
  function row(v, act) {
    const btn = { rm: `<button class="icon" data-rm="${v.id}" title="Quitar">${ic('x')}</button>`, add: `<button class="icon" data-add="${v.id}" title="Agregar">${ic('plus')}</button>`,
      added: `<span class="added">${ic('check')}</span>`, say: `<button class="icon" data-say="${v.id}" title="Escuchar">${ic('vol')}</button>` }[act];
    return `<div class="row"><span class="w">${esc(v.w)}</span><span class="r">${v.w !== v.r ? esc(v.r) : ''}</span><span>${esc(v.es)}</span>${status(v)}${btn}</div>`;
  }
  function search(t) {
    const low = t.toLowerCase(), kana = /^[a-z' -]+$/i.test(t) ? Kana.norm(Kana.toKana(low, true)) : Kana.norm(t);
    const sc = v => {
      if (v.w === t || Kana.norm(v.r) === kana) return 0;
      if (v.w.includes(t) || (kana && Kana.norm(v.r).startsWith(kana))) return 1;
      if (new RegExp('(^|[ ,;(])' + low.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(v.es.toLowerCase())) return 2;
      if (v.es.toLowerCase().includes(low)) return 3;
      if ((v.en || '').toLowerCase().includes(low)) return 4;
      return 9;
    };
    return VOC.map(v => [sc(v), v]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  function customWordDialog(seed, onDone) {
    const isJp = !/^[a-z' -]+$/i.test(seed);
    openModal(`<h2>Palabra propia</h2><div class="lead">Para vocabulario fuera de N5–N4.</div>
      <div class="field">Japonés<input id="cw" class="jp" value="${isJp ? esc(seed) : ''}" placeholder="天ぷら"></div>
      <div class="field">Lectura<input id="cr" class="jp" placeholder="tenpura"></div>
      <div class="field">Significado<input id="ce" value="${isJp ? '' : esc(seed)}" placeholder="tempura"></div>
      <div class="field">Tipo<select id="ct"><option value="">Sustantivo / otro</option><option value="v1">Verbo ichidan</option><option value="v5">Verbo godan</option><option value="vs">Sustantivo + する</option><option value="adj-i">Adjetivo い</option><option value="adj-na">Adjetivo な</option></select></div>
      <div class="modal-actions"><button class="btn ghost" id="cx">Cancelar</button><button class="btn primary" id="ok">Crear</button></div>`, box => {
      const r = box.querySelector('#cr'); kanaInput(r);
      box.querySelector('#cx').onclick = closeModal;
      box.querySelector('#ok').onclick = () => {
        finalKana(r);
        let w = box.querySelector('#cw').value.trim(), rd = r.value.trim(), es = box.querySelector('#ce').value.trim(), t = box.querySelector('#ct').value;
        if (!w && rd) w = rd; if (!rd && Kana.isKanaOnly(w)) rd = w;
        if (!w || !rd || !es) return toast('Completa japonés, lectura y significado.');
        if (t === 'v5') { const last = rd.slice(-1); t = { う: 'v5u', く: 'v5k', ぐ: 'v5g', す: 'v5s', つ: 'v5t', ぬ: 'v5n', ぶ: 'v5b', む: 'v5m', る: 'v5r' }[last] || ''; }
        const v = { id: S.nextCustomId++, w, r: rd, es, en: '', lv: 'propia' }; if (t) v.t = t;
        S.custom.push(v); rebuildVocab(); save(); closeModal(); toast('Palabra creada'); onDone && onDone(v);
      };
    });
  }

  // ---------- Descubrir ----------
  function renderDiscover() {
    const v = wordOfDay();
    app.innerHTML = `<div class="wrap"><div class="disc">
      <div class="side">
        <div class="panel wotd"><h3>Palabra del día<span class="tag">${esc(v.lv)}</span></h3><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r ? esc(v.r) : ''}</div><div class="meaning" style="font-size:18px">${esc(v.es)}</div>
          <div class="tools" style="justify-content:flex-start;margin-top:12px"><button class="btn small" id="wsay">${ic('vol')}Escuchar</button><button class="btn small" id="wadd">${ic('plus')}Lista</button></div></div>
        <div class="panel"><h3>Consultar en</h3><input id="lq" placeholder="Palabra en japonés o romaji" style="width:100%"><div class="lookup">${window.LOOKUPS.map((l, i) => `<button class="btn small" data-lk="${i}">${esc(l.n)}</button>`).join('')}</div></div>
      </div>
      <div class="link-groups">${window.LINKS.map(g => `<div class="panel"><h3>${esc(g.group)}</h3>${g.items.map(l => `<a href="${l.u}" target="_blank" rel="noopener">${esc(l.n)}${ic('ext')}<small>${esc(l.d)}</small></a>`).join('')}</div>`).join('')}</div>
    </div></div>`;
    $('#wsay').onclick = () => say(v);
    $('#wadd').onclick = () => addToListPrompt(v);
    const lq = $('#lq'); kanaInput(lq);
    app.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => { const q = finalKana(lq) || v.w; window.open(window.LOOKUPS[+b.dataset.lk].u.replace('{q}', encodeURIComponent(q)), '_blank', 'noopener'); });
  }
  function addToListPrompt(v) {
    openModal(`<h2>Agregar a lista</h2><div class="lead"><span class="jp">${esc(v.w)}</span> · ${esc(v.es)}</div><div class="list-nav">${S.lists.map(l => `<button data-l="${l.id}">${esc(l.name)}<span>${l.items.includes(v.id) ? ic('check') : l.items.length}</span></button>`).join('')}<button class="add" data-l="new">${ic('plus')}Nueva lista</button></div>`, box => {
      box.querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
        const l = b.dataset.l === 'new' ? (() => { const n = prompt('Nombre de la lista'); return n && n.trim() && newList(n); })() : S.lists.find(x => x.id == b.dataset.l);
        if (!l) return; if (!l.items.includes(v.id)) l.items.push(v.id); save(); closeModal(); toast('Agregada a ' + l.name);
      });
    });
  }

  // ---------- Ajustes, copia de seguridad ----------
  function openSettings() {
    const s = S.settings;
    openModal(`<h2>Ajustes</h2>
      <div class="sec">Estudio</div>
      <div class="field">Palabras por lote<span><input type="range" id="np" min="5" max="15" value="${s.newPer}" style="vertical-align:middle"> <b id="npv">${s.newPer}</b></span></div>
      <div class="field">Meta diaria<select id="goal">${[10, 20, 30, 50, 80].map(n => `<option value="${n}" ${n == s.goal ? 'selected' : ''}>${n} respuestas</option>`).join('')}</select></div>
      <div class="field">Retención objetivo<select id="ret"><option value="0.85">85 %</option><option value="0.9">90 % (recomendada)</option><option value="0.95">95 %</option></select></div>
      <div class="sec">Tarjetas</div>
      <div class="field">Lectura visible al reconocer<input type="checkbox" id="sr" ${s.showReading ? 'checked' : ''}></div>
      <div class="field">Significado en inglés<input type="checkbox" id="se" ${s.showEn ? 'checked' : ''}></div>
      <div class="field">Audio automático<input type="checkbox" id="au" ${s.autoAudio ? 'checked' : ''}></div>
      <div class="field">Tema<select id="th"><option value="dark">Oscuro</option><option value="light">Claro</option></select></div>
      <div class="sec">Datos</div>
      <div class="field">Copia de seguridad<span><button class="btn small" id="ex">${ic('save')}Exportar</button> <button class="btn small" id="im">Importar</button></span></div>
      <div class="field">Restablecer progreso<button class="btn small danger" id="rs">Restablecer</button></div>
      <div class="modal-actions"><button class="btn primary" id="ok">Guardar</button></div>`, box => {
      const g = id => box.querySelector(id);
      g('#ret').value = String(s.retention); g('#th').value = s.theme;
      g('#np').oninput = () => g('#npv').textContent = g('#np').value;
      g('#ex').onclick = exportData; g('#im').onclick = importData;
      g('#rs').onclick = () => { if (confirm('¿Borrar todo el progreso, las listas y la racha? Esta acción no se puede deshacer.')) { localStorage.removeItem(KEY); S = structuredClone(DEFAULTS); rebuildVocab(); save(true); closeModal(); applyTheme(); renderStreak(); go('study'); } };
      g('#ok').onclick = () => {
        s.newPer = +g('#np').value; s.goal = +g('#goal').value; s.retention = +g('#ret').value; FSRS.setRetention(s.retention);
        s.showReading = g('#sr').checked; s.showEn = g('#se').checked; s.autoAudio = g('#au').checked; s.theme = g('#th').value;
        save(); applyTheme(); closeModal(); renderStreak(); if (!session) render();
      };
    });
  }
  function exportData() {
    S.lastBackup = Date.now(); save(true);
    const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'japones-shi-' + dayKey() + '.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Copia exportada');
    if (!session && tab === 'study') renderHome();
  }
  function importData() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      f.text().then(t => {
        const d = JSON.parse(t); if (!d || !d.v || !d.cards) throw new Error('archivo no válido');
        if (!confirm('El progreso actual se reemplazará por el de la copia. ¿Continuar?')) return;
        S = Object.assign(structuredClone(DEFAULTS), d); S.settings = Object.assign({}, DEFAULTS.settings, d.settings);
        rebuildVocab(); save(true); closeModal(); applyTheme(); renderStreak(); go('study'); toast('Progreso importado');
      }).catch(e => toast('No se pudo importar: ' + e.message));
    };
    inp.click();
  }
  function applyTheme() { document.body.classList.toggle('light', S.settings.theme === 'light'); }

  applyTheme(); touchStreak(); renderStreak(); render();
  window.__jshi = { get state() { return S; }, save };
})();
