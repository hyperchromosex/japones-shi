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
    play: '<path d="M8 5.5v13l10.5-6.5z"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>',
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
      conjForms: ['masu', 'masen', 'mashita', 'te', 'nai', 'ta'], conjPool: 'learned', kanaMode: 'mix', freeMode: 'both', freeLists: ['hard'], lastList: null },
    conjStats: {}, kanaBest: {}, hardAdd: [], hardDel: [], gRot: {}, cmp: ['悲', '罪'], lastBackup: 0, nextListId: 1, nextCustomId: 100000
  };
  let S = load();
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && raw.v) { const s = Object.assign(structuredClone(DEFAULTS), raw); s.settings = Object.assign({}, DEFAULTS.settings, raw.settings); s.settings.freeMode = { mix: 'both', r: 'easy', p: 'hard' }[s.settings.freeMode] || s.settings.freeMode; return s; }
    } catch (e) { console.warn(e); }
    return structuredClone(DEFAULTS);
  }
  // Guardado: localStorage (inmediato) + copia espejo en IndexedDB. Si una de las dos se pierde, se recupera de la otra.
  let saveT = null, lastSaved = 0, idbT = null;
  function save(now) {
    clearTimeout(saveT);
    const f = () => {
      S.savedAt = Date.now();
      const json = JSON.stringify(S);
      try { localStorage.setItem(KEY, json); lastSaved = S.savedAt; } catch (e) { toast('No se pudo guardar: ' + e.message); }
      clearTimeout(idbT); idbT = setTimeout(() => idbPut(json), 400);
    };
    if (now) f(); else saveT = setTimeout(f, 120);
  }
  const flush = () => { if (saveT) save(true); if (idbT) { clearTimeout(idbT); idbT = null; idbPut(JSON.stringify(S)); } };
  window.addEventListener('beforeunload', flush);
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  function idbOpen() {
    return new Promise((res, rej) => { if (!window.indexedDB) return rej(new Error('sin IndexedDB')); const r = indexedDB.open('japones-shi', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  }
  function idbPut(json) { idbOpen().then(db => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(json, 'state'); tx.oncomplete = () => db.close(); }).catch(() => {}); }
  function idbGet() { return idbOpen().then(db => new Promise(res => { const r = db.transaction('kv').objectStore('kv').get('state'); r.onsuccess = () => { res(r.result || null); db.close(); }; r.onerror = () => { res(null); db.close(); }; })).catch(() => null); }
  let persisted = null;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(p => persisted = p).catch(() => {});
  FSRS.setRetention(S.settings.retention);

  // ---------- Vocabulario ----------
  let VOC = [], BY = new Map();
  function rebuildVocab() { VOC = window.VOCAB.concat(S.custom); BY = new Map(VOC.map(v => [v.id, v])); }
  rebuildVocab();
  const isLearned = id => !!S.cards[id + ':r'];
  const cardsOf = id => [S.cards[id + ':r'], S.cards[id + ':p']].filter(Boolean);
  const lapses = id => cardsOf(id).reduce((a, c) => a + (c.lapses || 0), 0);
  // Difíciles: automáticas (falladas 3+ veces) más las que agregas a mano; también puedes quitar las automáticas
  const isHard = id => S.hardAdd.includes(id) || (lapses(id) >= 3 && !S.hardDel.includes(id));
  function setHard(id, on) {
    S.hardAdd = S.hardAdd.filter(x => x !== id); S.hardDel = S.hardDel.filter(x => x !== id);
    if (on) S.hardAdd.push(id); else if (lapses(id) >= 3) S.hardDel.push(id);
    save();
  }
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
  function closeModal() { $('#modal').classList.add('hidden'); $('#modal-box').innerHTML = ''; $('#modal-box').classList.remove('wide'); }
  $('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeModal(); });
  // Ventanas propias en lugar de prompt()/confirm() del navegador
  function askText({ title, lead = '', value = '', placeholder = '', ok = 'Guardar' }, cb) {
    openModal(`<h2>${esc(title)}</h2>${lead ? `<div class="lead">${lead}</div>` : ''}
      <input id="tx" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="40" autocomplete="off" style="width:100%;margin-top:6px">
      <div class="modal-actions"><button class="btn ghost" id="cx">Cancelar</button><button class="btn primary" id="ok">${esc(ok)}</button></div>`, box => {
      const inp = box.querySelector('#tx'), okb = box.querySelector('#ok');
      const sync = () => okb.disabled = !inp.value.trim(); sync();
      const submit = () => { const v = inp.value.trim(); if (!v) return; closeModal(); cb(v); };
      inp.oninput = sync; inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); } };
      okb.onclick = submit; box.querySelector('#cx').onclick = closeModal;
      inp.focus(); inp.select();
    });
  }
  function askConfirm({ title, lead, ok = 'Confirmar', danger }, cb) {
    openModal(`<h2>${esc(title)}</h2><div class="lead">${lead}</div>
      <div class="modal-actions"><button class="btn ghost" id="cx">Cancelar</button><button class="btn ${danger ? 'danger-solid' : 'primary'}" id="ok">${esc(ok)}</button></div>`, box => {
      box.querySelector('#cx').onclick = closeModal;
      const okb = box.querySelector('#ok'); okb.onclick = () => { closeModal(); cb(); }; okb.focus();
    });
  }
  const askListName = cb => askText({ title: 'Nueva lista', placeholder: 'Ej.: Duolingo unidad 3', ok: 'Crear' }, name => cb(newList(name)));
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
  let tabKeys = null;
  // Si una pestaña de una sola pantalla no cabe (ventana más baja, fuentes de Windows más altas), se reduce con zoom.
  function fitApp() {
    const w = app.querySelector('.wrap.fit'); if (!w) return;
    w.style.zoom = ''; w.style.marginTop = ''; let z = 1;
    const ratio = +w.dataset.fit || 0;   // data-fit="0.7": el contenido ocupa ~70% del alto, centrado
    if (ratio) { z = Math.min(1, ratio * app.clientHeight / w.offsetHeight); w.style.zoom = z; w.style.marginTop = Math.max(0, (app.clientHeight - w.offsetHeight * z) / 2 / z) + 'px'; }
    while (app.scrollHeight > app.clientHeight + 1 && z > 0.5) { z -= 0.03; w.style.zoom = z; }
  }
  window.addEventListener('resize', () => { if (!session) fitApp(); });
  function render() { session = null; tabKeys = null; ({ study: renderHome, lists: renderLists, grammar: renderGrammar, compare: renderCompare, discover: renderDiscover }[tab])(); }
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
    const gTotal = (window.GRAMMAR || []).length, gDone = (window.GRAMMAR || []).filter(p => gLearned(p.id)).length;
    const w = wordOfDay(), kAvail = kanjiAvailable().length, kDone = [...KJ.keys()].filter(kLearned).length;
    const mode = (a, k, t, d, extra = '', cls = '') => `<div role="button" tabindex="0" class="mode m-${a} ${cls}" data-a="${a}"><span class="k">${k}</span><span class="t">${t}</span><span class="d">${d}</span>${extra}<span class="go">${ic('right')}</span></div>`;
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
              <div class="stat"><b>${kDone}</b><span>Kanji aprendidos</span></div>
              <div class="stat"><b>${kAvail}</b><span>Kanji disponibles</span></div>
            </div>
          </div>
        </div>
        <div class="main-col">
          <div class="modes">
            ${mode('review', '復習', 'Repasar', due ? 'Tarjetas pendientes' : 'Al día', `<span class="n">${due}</span>`, due ? 'hero' : 'dim')}
            <div role="button" tabindex="0" class="mode m-learn" data-a="learn"><span class="k">新</span><span class="t">Aprender</span><span class="d">${Math.min(set.newPer, pool.length)} nuevas · ${pool.length} restantes</span>
              <select id="src" title="Fuente">${srcOpts.map(([v, n]) => `<option value="${v}" ${v === src ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
            ${mode('kanji', '漢字', 'Kanji', kAvail ? `${Math.min(set.newPer, kAvail)} nuevos · ${kAvail} disponibles` : 'Se desbloquean con tus palabras', kAvail ? `<span class="n">${kAvail}</span>` : '', kAvail ? '' : 'dim')}
            ${mode('gram', '文法', 'Gramática', `${gDone} / ${gTotal} puntos · 6 unidades`)}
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
      if (a === 'review') { if (dueKeys().length) startReview(); else toast('No hay repasos pendientes.'); }
      if (a === 'learn') startLearn();
      if (a === 'kanji') startKanji();
      if (a === 'gram') grammarDialog();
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
    app.innerHTML = `<div class="session"><div class="s-top"><button class="icon" id="s-exit" title="Salir (Esc)">${ic('x')}</button><span class="title">${esc(title)}</span><span class="phase hidden" id="s-phase"></span><div class="bar"><div id="s-prog" style="width:0"></div></div><span id="s-count"></span><button class="icon hidden" id="s-undo" title="Deshacer (←)">${ic('undo')}</button></div>
      <div class="s-body" id="s-body"></div><div class="s-foot" id="s-foot"></div></div>`;
    $('#s-exit').onclick = () => endSession();
  }
  function setUndo(fn) { const b = $('#s-undo'); if (!b) return; session.onBack = fn; b.classList.toggle('hidden', !fn); b.onclick = fn; }
  function setProgress(done, total, extra) { $('#s-prog').style.width = (total ? done / total * 100 : 0) + '%'; $('#s-count').textContent = extra != null ? extra : done + ' / ' + total; }
  function endSession() { if (session && session.timer) clearInterval(session.timer); session = null; 'speechSynthesis' in window && speechSynthesis.cancel(); go('study'); }
  document.addEventListener('keydown', e => {
    if (!$('#modal').classList.contains('hidden')) { if (e.key === 'Escape') closeModal(); return; }
    if (!session && tab === 'compare' && tabKeys) { tabKeys(e); return; }
    if (!session) { if (e.key === '/' && tab === 'lists' && !typingNow() && $('#flt')) { e.preventDefault(); $('#flt').focus(); } return; }
    if (e.isComposing || e.keyCode === 229) return; // IME japonés: Enter confirma la conversión, no la respuesta
    if (e.key === 'Escape' && document.activeElement && document.activeElement.id === 'kq') { document.activeElement.blur(); return; }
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
      body.innerHTML = `<span class="verdict ${ok ? 'ok' : 'no'}">${verdictHTML(ok)}</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r ? esc(v.r) : ''}</div><div class="meaning">${esc(v.es)}</div>${kanjiChips(v)}`;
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
      <input class="answer-in" id="ans" autocomplete="off" spellcheck="false" placeholder="kana o romaji"><span class="verdict" id="verdict"></span><div class="reading" id="reveal"></div>`;
    foot.innerHTML = keys([['Enter', 'comprobar'], ['Tab', 'mostrar respuesta']]);
    const inp = $('#ans'); kanaInput(inp); inp.focus();
    let checked = false;
    const check = giveUp => {
      if (checked) return; checked = true;
      finalKana(inp);
      const ok = !giveUp && matches(inp.value, v);
      inp.classList.add(ok ? 'ok' : 'no'); inp.disabled = true;
      const vd = $('#verdict'); vd.className = 'verdict ' + (ok ? 'ok' : 'no'); vd.innerHTML = verdictHTML(ok, giveUp ? 'Respuesta' : '');
      $('#reveal').innerHTML = `<span class="word ${sizeCls(v.w)}" style="font-size:42px">${esc(v.w)}</span>${v.w !== v.r ? '<br>' + esc(v.r) : ''}${kanjiChips(v)}`;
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
      const hd = isHard(v.id);
      pop.innerHTML = `<button data-l="hard" class="${hd ? 'on' : ''}">${hd ? ic('check') : ic('list')}Difíciles</button>` + S.lists.map(l => `<button data-l="${l.id}" class="${l.items.includes(v.id) ? 'on' : ''}">${l.items.includes(v.id) ? ic('check') : ic('list')}${esc(l.name)}</button>`).join('') + `<button data-l="new">${ic('plus')}Nueva lista…</button>`;
      b.parentNode.appendChild(pop);
      pop.querySelectorAll('button').forEach(x => x.onclick = () => {
        let l;
        pop.remove();
        if (x.dataset.l === 'hard') { const on = !isHard(v.id); setHard(v.id, on); return toast(on ? 'Agregada a Difíciles' : 'Quitada de Difíciles'); }
        if (x.dataset.l === 'new') return askListName(l => { l.items.push(v.id); S.settings.lastList = l.id; save(); toast('Agregada a ' + l.name); });
        l = S.lists.find(l => l.id == x.dataset.l);
        if (!l.items.includes(v.id)) { l.items.push(v.id); toast('Agregada a ' + l.name); } else { l.items = l.items.filter(i => i !== v.id); toast('Quitada de ' + l.name); }
        S.settings.lastList = l.id; save();
      });
    };
    b.onclick = open; return open;
  }
  function newList(name) { const l = { id: S.nextListId++, name: name.trim().slice(0, 40), items: [] }; S.lists.push(l); save(); return l; }

  // ---------- Fases: fácil (opción múltiple) → difícil (escritura) ----------
  function setPhase(p) {
    const el = $('#s-phase'); if (!el) return;
    el.className = 'phase ' + (p || 'hidden'); el.textContent = p === 'easy' ? 'Fácil' : p === 'hard' ? 'Difícil' : '';
  }
  function reviewTools(v) { return `<div class="tools"><button class="btn small ghost" id="audio" title="Escuchar (A)">${ic('vol')}</button><a class="btn small ghost" href="${jisho(v)}" target="_blank" rel="noopener">Jisho${ic('ext')}</a>${listButton()}</div>`; }
  function continueWithTools(v, next) {
    continueBtn(next, reviewTools(v));
    $('#audio').onclick = () => say(v); const openList = bindListButton(v), base = session.onKey;
    session.onKey = e => { const k = e.key.toLowerCase(); if (k === 'l') openList(); else if (k === 'a') say(v); else base(e); };
  }

  // ---------- Repaso (SRS) ----------
  // Primero las tarjetas de reconocimiento (fácil, opción múltiple) y luego las de escritura (difícil).
  // La calificación es automática: acierto = Bien, error = Otra vez (vuelve a salir en esta sesión).
  function startReview() {
    const ks = shuffle(dueKeys());
    const r = ks.filter(k => /:[rm]$/.test(k)), p = ks.filter(k => /:[pyt]$/.test(k));
    session = { queue: r.concat(p), done: 0, total: ks.length, again: 0, start: Date.now(), history: [] };
    sessionShell('Repaso'); nextReview();
  }
  function nextReview() {
    const s = session; if (!s) return;
    const extra = s.queue.length - (s.total - s.done);
    setProgress(s.done, s.total, s.done + ' / ' + s.total + (extra > 0 ? '  +' + extra : ''));
    setUndo(s.history.length ? undoReview : null);
    if (!s.queue.length) { setPhase(null); renderStreak(); return summary('お疲れ様', [[s.done, 'repasos'], [s.again, 'repetidas'], [Math.max(1, Math.round((Date.now() - s.start) / 60000)) + ' min', 'tiempo']], []); }
    const key = s.queue[0], isK = key[0] === 'K', isG = key[0] === 'G', dir = key.slice(-1), v = isK ? KJ.get(key.slice(1, -2)) : isG ? GR.get(key.slice(1, -2)) : BY.get(+key.split(':')[0]);
    if (!v) { s.queue.shift(); delete S.cards[key]; return nextReview(); }
    const card = S.cards[key];
    const grade = g => {
      s.history.push({ key, card, queue: s.queue.slice(), done: s.done, again: s.again });
      S.cards[key] = FSRS.review(card, g); countAnswer();
      s.queue.shift();
      if (g === 1) { s.again++; s.queue.splice(Math.min(s.queue.length, 4), 0, key); }
      else s.done++;
      if (g === 1 && !isK && !isG && S.cards[key].lapses === 3) toast(v.w + ' se agregó a Difíciles');
    };
    if (isG && dir === 'm') { setPhase('easy'); askGramChoice(v, null, ok => { grade(ok ? 3 : 1); nextReview(); }); }
    else if (isG) { setPhase('hard'); askGramTyping(v, null, ok => { grade(ok ? 3 : 1); setUndo(undoReview); continueBtn(nextReview); }); }
    else if (dir === 'm') { setPhase('easy'); askKanjiChoice(v, ok => { grade(ok ? 3 : 1); nextReview(); }); }
    else if (dir === 'y') { setPhase('hard'); askKanjiTyping(v, ok => { grade(ok ? 3 : 1); setUndo(undoReview); continueBtn(nextReview); }); }
    else if (dir === 'r') { setPhase('easy'); askChoice(v, 'r', ok => { grade(ok ? 3 : 1); nextReview(); }); }
    else { setPhase('hard'); askTyping(v, ok => { grade(ok ? 3 : 1); setUndo(undoReview); continueWithTools(v, nextReview); }); }
  }
  function undoReview() {
    const s = session, h = s && s.history.pop(); if (!h) return;
    S.cards[h.key] = h.card; s.queue = h.queue; s.done = h.done; s.again = h.again;
    countAnswer(-1); toast('Respuesta deshecha'); nextReview();
  }

  // ---------- Aprender (lotes de palabras nuevas) ----------
  function startLearn() {
    const pool = newPool(S.settings.src);
    if (!pool.length) return toast('No quedan palabras nuevas en esta fuente.');
    const items = pool.slice(0, S.settings.newPer);
    session = { items, i: 0, queue: [], errors: {}, known: new Set(), saved: new Set() };
    sessionShell('Aprender'); presentNext();
  }
  function presentNext() {
    const s = session; if (!s) return;
    if (s.i >= s.items.length) return startQuiz();
    const v = s.items[s.i];
    setProgress(s.i, s.items.length, (s.i + 1) + ' / ' + s.items.length);
    const back = () => { if (s.i > 0) { s.i--; const pv = s.items[s.i]; if (s.known.delete(pv.id)) { delete S.cards[pv.id + ':r']; delete S.cards[pv.id + ':p']; save(true); } presentNext(); } };
    setUndo(s.i > 0 ? back : null);
    $('#s-body').innerHTML = `<span class="tag dir">Nueva · ${esc(v.lv)}</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r ? esc(v.r) : ''}</div><div class="meaning">${esc(v.es)}</div>${S.settings.showEn ? `<div class="en">${esc(v.en)}</div>` : ''}${typeName(v.t) ? `<span class="tag">${typeName(v.t)}</span>` : ''}<div class="vex-hide">${kanjiChips(v)}</div><div class="kpanel" id="vpanel"></div>`;
    const sents = wordSents(v.id), car = sentCarousel(sents, null, '#vpanel'); let exOpen = false;
    $('#s-foot').innerHTML = `<button class="btn" id="prev" ${s.i ? '' : 'disabled'}>${ic('left')}Anterior</button><button class="btn" id="known">Conocida <kbd>K</kbd></button><button class="btn primary" id="next">Siguiente <kbd>Enter</kbd></button>
      <div class="tools"><button class="btn small ghost" id="audio" title="Escuchar (A)">${ic('vol')}</button>${sents.length ? `<button class="btn small ghost" id="tg-vex">Ejemplos <kbd>E</kbd></button>` : ''}<a class="btn small ghost" href="${jisho(v)}" target="_blank" rel="noopener">Jisho${ic('ext')}</a>${listButton()}</div>`;
    say(v);
    const next = () => { s.i++; presentNext(); };
    const known = () => { s.known.add(v.id); schedule(v, 4); save(true); next(); };
    $('#next').onclick = next; $('#known').onclick = known; $('#prev').onclick = back; $('#audio').onclick = () => say(v); const openList = bindListButton(v);
    const toggleEx = () => {
      if (!sents.length) return; exOpen = !exOpen; $('#tg-vex').classList.toggle('on', exOpen);
      $('#s-body').classList.toggle('vex-open', exOpen); $('#vpanel').innerHTML = exOpen ? car.html() : ''; if (exOpen) car.bind();
    };
    if (sents.length) $('#tg-vex').onclick = toggleEx;
    session.onKey = e => {
      if (exOpen && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); car.step(e.key === 'ArrowLeft' ? -1 : 1); return; }
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); }
      const k = e.key.toLowerCase(); if (k === 'k') known(); if (k === 'a') say(v); if (k === 'l') openList(); if (k === 'e') toggleEx();
    };
  }
  // Fácil: cada palabra en opción múltiple en ambas direcciones. Difícil: escribir cada palabra.
  function startQuiz() {
    const s = session; setUndo(null);
    const rest = s.items.filter(v => !s.known.has(v.id));
    if (!rest.length) return finishLearn();
    rest.forEach(v => s.errors[v.id] = 0);
    const ids = rest.map(v => v.id);
    s.easy = shuffle(ids.map(id => ({ id, d: 'r' }))).concat(shuffle(ids.map(id => ({ id, d: 'p' }))));
    s.hard = shuffle(ids.map(id => ({ id, d: 't' })));
    s.total = s.easy.length + s.hard.length; s.done = 0;
    drill(s, () => finishLearn(), (v, ok) => { if (!ok) s.errors[v.id]++; },
      v => { schedule(v, s.errors[v.id] ? 2 : 3); s.saved.add(v.id); save(true); });
  }
  // Motor común: recorre s.easy y luego s.hard; los errores vuelven a salir más adelante en la misma fase.
  function drill(s, onEnd, onAnswer, onPass) {
    const next = () => {
      if (session !== s) return;
      const q = s.easy.length ? s.easy : s.hard;
      setProgress(s.done, s.total, s.done + ' / ' + s.total);
      if (!q.length) { setPhase(null); return onEnd(); }
      const it = q.shift(), v = it.k ? KJ.get(it.k) : it.g ? GR.get(it.g) : BY.get(it.id); if (!v) { s.done++; return next(); }
      const after = ok => {
        countAnswer(); onAnswer && onAnswer(v, ok);
        if (ok) { s.done++; if (it.d === 't' && onPass) onPass(v); } else q.splice(Math.min(q.length, 3), 0, it);
      };
      if (it.g) { if (it.d === 't') { setPhase('hard'); askGramTyping(v, it.e, ok => { after(ok); continueBtn(next); }); } else { setPhase('easy'); askGramChoice(v, it.e, ok => { after(ok); next(); }); } }
      else if (it.k) { if (it.d === 't') { setPhase('hard'); askKanjiTyping(v, ok => { after(ok); continueBtn(next); }); } else { setPhase('easy'); askKanjiChoice(v, ok => { after(ok); next(); }); } }
      else if (it.d === 't') { setPhase('hard'); askTyping(v, ok => { after(ok); continueWithTools(v, next); }); }
      else { setPhase('easy'); askChoice(v, it.d, ok => { after(ok); next(); }); }
    };
    next();
  }
  function schedule(v, g) { const now = Date.now(); S.cards[v.id + ':r'] = FSRS.review(null, g, now); S.cards[v.id + ':p'] = FSRS.review(null, g, now); }
  function finishLearn() {
    const s = session;
    s.items.filter(v => !s.known.has(v.id) && !s.saved.has(v.id)).forEach(v => schedule(v, s.errors[v.id] ? 2 : 3));
    save(true); renderStreak();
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
      <div class="field">Modo<select id="fm"><option value="both">Fácil → Difícil</option><option value="easy">Solo fácil (opción múltiple)</option><option value="hard">Solo difícil (escribir)</option></select></div>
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
    const m = S.settings.freeMode;
    const s = session = { ids, wrong: 0, done: 0 };
    s.easy = m === 'hard' ? [] : shuffle(ids.map(id => ({ id, d: Math.random() < .6 ? 'r' : 'p' })));
    s.hard = m === 'easy' ? [] : shuffle(ids.map(id => ({ id, d: 't' })));
    s.total = s.easy.length + s.hard.length;
    sessionShell('Práctica libre');
    drill(s, () => summary('おしまい', [[ids.length, 'palabras'], [s.wrong, 'errores']], [], () => startFree(ids)), (v, ok) => { if (!ok) s.wrong++; });
  }
  // ---------- Kanji ----------
  // Los kanji se desbloquean a partir de las palabras que ya aprendiste.
  const KJ = new Map((window.KANJI || []).map(k => [k.k, k]));
  const kanjiOf = w => [...new Set([...(w || '')].filter(ch => KJ.has(ch)))];
  const kLearned = k => !!S.cards['K' + k + ':m'];
  const firstMeaning = s => s.split(',')[0].trim();
  const fmtKun = r => r.includes('.') ? r.replace(/^(.+?)\.(.+)$/, '$1<span class="oku">$2</span>') : r;
  function kanjiReadings(kj) {
    const set = new Set();
    kj.on.forEach(r => set.add(Kana.norm(r)));
    kj.kun.forEach(r => { set.add(Kana.norm(r.replace('.', ''))); set.add(Kana.norm(r.split('.')[0])); });
    return set;
  }
  function kanjiAvailable() {
    const count = new Map();
    VOC.forEach(v => { if (isLearned(v.id)) kanjiOf(v.w).forEach(k => count.set(k, (count.get(k) || 0) + 1)); });
    return [...count.keys()].filter(k => !kLearned(k)).sort((a, b) => count.get(b) - count.get(a) || (KJ.get(a).f || 3000) - (KJ.get(b).f || 3000)).map(k => KJ.get(k));
  }
  function kanjiWords(k, n = 4) {
    const ws = VOC.filter(v => v.w.includes(k) && !/[～〜]/.test(v.w));
    return ws.filter(v => isLearned(v.id)).concat(ws.filter(v => !isLearned(v.id))).slice(0, n);
  }
  function kanjiChips(v) {
    const ks = kanjiOf(v.w); if (!ks.length) return '';
    return `<div class="kchips">${ks.map(k => `<span class="kc"><b class="jp">${k}</b>${esc(firstMeaning(KJ.get(k).es))}</span>`).join('')}</div>`;
  }
  function kanjiDetail(kj, big) {
    const words = kanjiWords(kj.k);
    return `<div class="word ${big ? '' : 'md'}">${esc(kj.k)}</div><div class="meaning">${esc(kj.es)}</div>
      <div class="kread">${kj.on.length ? `<span><em>on</em><span class="jp">${kj.on.map(esc).join('、')}</span></span>` : ''}${kj.kun.length ? `<span><em>kun</em><span class="jp">${kj.kun.map(fmtKun).join('、')}</span></span>` : ''}</div>
      ${words.length ? `<div class="kwords">${words.map(v => `<span><b class="jp">${esc(v.w)}</b><span class="jp">${v.w !== v.r ? esc(v.r) : ''}</span>${esc(firstMeaning(v.es))}</span>`).join('')}</div>` : ''}`;
  }
  // Presentación de un kanji nuevo: ficha a la izquierda; palabras, parecidos y oración a la derecha.
  const readHTML = kj => `<div class="kread">${kj.on.length ? `<span><em>on</em><span class="jp">${kj.on.map(esc).join('、')}</span></span>` : ''}${kj.kun.length ? `<span><em>kun</em><span class="jp">${kj.kun.map(fmtKun).join('、')}</span></span>` : ''}</div>`;
  function rubyHTML(furi, hl) {
    return esc(furi).replace(/\{([^|}]+)\|([^}]+)\}/g, (m, k, r) => `<ruby>${k}<rt>${r}</rt></ruby>`)
      .replace(new RegExp(hl, 'g'), `<mark>${hl}</mark>`).replace(/<rt>([^<]*)<mark>([^<]*)<\/mark>/g, '<rt>$1$2');
  }
  const plainJa = furi => furi.replace(/\{([^|}]+)\|[^}]+\}/g, '$1');
  // Oraciones de ejemplo (Tatoeba): tabla compartida SENT; KEX2 por kanji y VEX por palabra guardan índices.
  const SENT = window.SENT || [];
  const kanjiSents = k => (window.KEX2 && window.KEX2[k] ? window.KEX2[k].map(i => SENT[i]) : ((window.KEX || {})[k] || []));
  const wordSents = id => ((window.VEX || {})[id] || []).map(i => SENT[i]);
  // Carrusel: flechas ← → (o teclas ← →) para pasar de oración. Devuelve { html, bind, step }.
  function sentCarousel(list, hl, boxSel) {
    let i = 0;
    const html = () => list.length ? `<div class="ksent"><div class="ja jp">${rubyHTML(list[i][0], hl || '\u0000')}</div><div class="tr">${esc(list[i][1])}</div>
        <div class="tools">${list.length > 1 ? `<button class="btn small ghost" data-sx="-1" title="Anterior (←)">${ic('left')}</button><span class="scount">${i + 1} / ${list.length}</span><button class="btn small ghost" data-sx="1" title="Siguiente (→)">${ic('right')}</button>` : ''}<button class="btn small ghost" data-ssay title="Escuchar">${ic('vol')}</button><a class="btn small ghost" href="https://tatoeba.org/es/sentences/show/${list[i][2]}" target="_blank" rel="noopener" title="Ver traducciones en Tatoeba">Tatoeba${ic('ext')}</a></div></div>` : '<div class="muted">Sin oraciones de ejemplo.</div>';
    const bind = () => {
      const box = $(boxSel); if (!box) return;
      box.querySelectorAll('[data-sx]').forEach(b => b.onclick = () => step(+b.dataset.sx));
      const sb = box.querySelector('[data-ssay]'); if (sb) sb.onclick = () => speak(plainJa(list[i][0]));
    };
    const step = d => { if (list.length < 2) return; i = (i + d + list.length) % list.length; const box = $(boxSel); if (box) { box.innerHTML = html(); bind(); } };
    return { html, bind, step };
  }
  // Presentación de un kanji nuevo: ficha centrada; Palabras, Ejemplo y Comparar se abren a voluntad (uno a la vez).
  function kanjiPresentHTML(kj) {
    return `<span class="tag dir">Kanji nuevo${kj.lv ? ' · ' + kj.lv : ''} · ${kj.s} trazos</span>
      <div class="word kp-word">${esc(kj.k)}</div><div class="meaning">${esc(kj.es)}</div>${readHTML(kj)}
      <div class="kpanel" id="kpanel"></div>`;
  }
  function kanjiSearch(q, self) {
    const P = queryParts(q); if (!P.q) return [];
    const hits = [];
    for (const x of KJ.values()) {
      if (x.k === self) continue;
      let sc = 9;
      if (x.k === P.q) sc = 0;
      else if (P.kana && [...x.on, ...x.kun].some(r => loose(r.replace('.', '')) === loose(P.kana))) sc = 1;
      else if (P.kana && [...x.on, ...x.kun].some(r => loose(r.replace('.', '')).startsWith(loose(P.kana)))) sc = 2;
      else if (!P.latin || P.low.length > 2) { const m = x.es.toLowerCase(); if (new RegExp('(^|[ ,])' + P.low.replace(/[.*+?^${}()|[\]\\]/g, '')).test(m)) sc = 3; }
      if (sc < 9) hits.push([sc, x.f || 3000, x]);
    }
    return hits.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 6).map(h => h[2]);
  }
  function bindKanjiPresent(kj) {
    const sim = ((window.KSIM || {})[kj.k] || []).filter(k => KJ.has(k)), car = sentCarousel(kanjiSents(kj.k), kj.k, '#kpanel');
    const panel = $('#kpanel'); let open = null, cur = null;
    const chip = k => `<button data-cmp="${k}" class="${k === cur ? 'on' : ''}"><b class="jp">${k}</b>${esc(firstMeaning(KJ.get(k).es))}</button>`;
    const compare = k => {
      cur = k; const o = KJ.get(k), box = $('#kcmp');
      panel.querySelectorAll('[data-cmp]').forEach(b => b.classList.toggle('on', b.dataset.cmp === k));
      const col = x => `<div><div class="kbig jp">${esc(x.k)}</div><div class="km">${esc(firstMeaning(x.es))}</div><div class="kr jp">${esc([...x.on.slice(0, 2), ...x.kun.slice(0, 2).map(r => r.replace('.', ''))].join('・'))}</div></div>`;
      box.innerHTML = `<div class="kcompare">${col(kj)}<span class="vs">vs</span>${col(o)}</div>`;
    };
    const bindChips = () => panel.querySelectorAll('[data-cmp]').forEach(b => b.onclick = () => compare(b.dataset.cmp));
    const views = {
      words: () => {
        const ws = kanjiWords(kj.k, 4), extra = ws.length < 3 ? ((window.KW2 || {})[kj.k] || []).slice(0, Math.max(0, 4 - ws.length)) : [];
        return `<div class="kwords big">${ws.map(v => `<span><b class="jp">${esc(v.w)}</b><span class="jp">${v.w !== v.r ? esc(v.r) : ''}</span>${esc(firstMeaning(v.es))}</span>`).join('')}${extra.map(x => `<span class="xw" title="Fuera de tu vocabulario${x[3] ? ' · ' + x[3] : ''} (JMdict)"><b class="jp">${esc(x[0])}</b><span class="jp">${esc(x[1])}</span>${esc(x[2].split(';')[0])}${x[3] ? `<em>${x[3]}</em>` : ''}</span>`).join('')}${ws.length + extra.length ? '' : '<span>Sin palabras.</span>'}</div>`;
      },
      ex: () => car.html(),
      cmp: () => `<div class="kcmp-bar"><div class="ksim" id="ksim">${sim.map(chip).join('')}</div><div class="filter"><svg class="i" viewBox="0 0 24 24">${IC.search}</svg><input id="kq" placeholder="Otro kanji: 体, karada o cuerpo" autocomplete="off"></div></div><div id="kcmp">${sim.length ? '' : '<div class="muted" style="margin-top:8px">Busca cualquier kanji para compararlo.</div>'}</div>`
    };
    const show = name => {
      ['words', 'ex', 'cmp'].forEach(n => { const b = $('#tg-' + n); if (b) b.classList.toggle('on', n === name && open !== name); });
      if (open === name) { open = null; panel.innerHTML = ''; app.querySelector('.kp-word').classList.remove('shrink'); return; }
      open = name; panel.innerHTML = views[name](); app.querySelector('.kp-word').classList.add('shrink');
      if (name === 'ex') car.bind();
      if (name === 'cmp') {
        bindChips(); if (cur && !sim.includes(cur)) cur = null; if (sim.length) compare(cur || sim[0]);
        const q = $('#kq');
        q.addEventListener('input', () => {
          const res = q.value.trim() ? kanjiSearch(q.value, kj.k) : sim.map(k => KJ.get(k));
          $('#ksim').innerHTML = res.length ? res.map(x => chip(x.k)).join('') : '<span class="muted">Sin resultados</span>'; bindChips();
        });
        q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const f = panel.querySelector('[data-cmp]'); if (f) compare(f.dataset.cmp); } if (e.key === 'Escape') { e.stopPropagation(); q.blur(); } });
      }
    };
    ['words', 'ex', 'cmp'].forEach(n => { const b = $('#tg-' + n); if (b) b.onclick = () => show(n); });
    return { show, step: d => { if (open === 'ex') { car.step(d); return true; } return false; } };
  }
  function askKanjiChoice(kj, doneCb) {
    const others = [], seen = new Set([firstMeaning(kj.es)]), pool = [...KJ.values()].filter(x => x.es !== x.en);
    while (others.length < 3) { const x = pick(pool); const m = firstMeaning(x.es); if (!seen.has(m)) { seen.add(m); others.push(x); } }
    const opts = shuffle([kj].concat(others));
    const body = $('#s-body'), foot = $('#s-foot');
    body.innerHTML = `<span class="tag dir">Kanji · significado</span><div class="word">${esc(kj.k)}</div>`;
    foot.innerHTML = `<div class="choices">${opts.map((o, i) => `<button class="choice" data-i="${i}"><span class="num">${i + 1}</span>${esc(firstMeaning(o.es))}</button>`).join('')}</div>`;
    let answered = false, fired = false;
    const done = ok => { if (!fired) { fired = true; doneCb(ok); } };
    const choose = i => {
      if (answered) return; answered = true;
      const ok = opts[i] === kj, box = foot.querySelector('.choices'), btns = box.querySelectorAll('.choice');
      box.classList.add('done'); btns[opts.indexOf(kj)].classList.add('ok'); if (!ok) btns[i].classList.add('no');
      body.innerHTML = `<span class="verdict ${ok ? 'ok' : 'no'}">${verdictHTML(ok)}</span>${kanjiDetail(kj)}`;
      session.onKey = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); done(ok); } };
      if (ok) setTimeout(() => { if (session) done(ok); }, 1100);
      else foot.insertAdjacentHTML('beforeend', keys([['Enter', 'continuar']]));
    };
    foot.querySelectorAll('.choice').forEach(b => b.onclick = () => choose(+b.dataset.i));
    session.onKey = e => { const n = +e.key; if (n >= 1 && n <= 4) choose(n - 1); };
  }
  function askKanjiTyping(kj, done) {
    const body = $('#s-body'), foot = $('#s-foot');
    body.innerHTML = `<span class="tag dir">Kanji · lectura</span><div class="word">${esc(kj.k)}</div><div class="meaning" style="font-size:19px">${esc(kj.es)}</div>
      <input class="answer-in" id="ans" autocomplete="off" spellcheck="false" placeholder="una lectura on o kun"><span class="verdict" id="verdict"></span><div id="reveal"></div>`;
    foot.innerHTML = keys([['Enter', 'comprobar'], ['Tab', 'mostrar respuesta']]);
    const inp = $('#ans'); kanaInput(inp); inp.focus();
    let checked = false;
    const check = giveUp => {
      if (checked) return; checked = true; finalKana(inp);
      const ok = !giveUp && kanjiReadings(kj).has(Kana.norm(inp.value));
      inp.classList.add(ok ? 'ok' : 'no'); inp.disabled = true;
      const vd = $('#verdict'); vd.className = 'verdict ' + (ok ? 'ok' : 'no'); vd.innerHTML = verdictHTML(ok, giveUp ? 'Respuesta' : '');
      body.querySelector('.meaning').remove();
      $('#reveal').innerHTML = `<div class="kread">${kj.on.length ? `<span><em>on</em><span class="jp">${kj.on.map(esc).join('、')}</span></span>` : ''}${kj.kun.length ? `<span><em>kun</em><span class="jp">${kj.kun.map(fmtKun).join('、')}</span></span>` : ''}</div>`;
      done(ok);
    };
    session.onKey = e => { if (e.key === 'Enter' && !checked) { e.preventDefault(); check(false); } else if (e.key === 'Tab' && !checked) { e.preventDefault(); check(true); } };
  }
  function startKanji() {
    const pool = kanjiAvailable();
    if (!pool.length) return toast(Object.keys(S.cards).length ? 'Aprende más palabras con kanji para desbloquear nuevos.' : 'Los kanji se desbloquean con las palabras que aprendes.');
    session = { items: pool.slice(0, S.settings.newPer), i: 0, errors: {}, known: new Set(), saved: new Set() };
    sessionShell('Kanji'); kanjiPresent();
  }
  function kanjiPresent() {
    const s = session; if (!s) return;
    if (s.i >= s.items.length) return kanjiQuiz();
    const kj = s.items[s.i];
    setProgress(s.i, s.items.length, (s.i + 1) + ' / ' + s.items.length);
    const back = () => { if (s.i > 0) { s.i--; const pk = s.items[s.i].k; if (s.known.delete(pk)) { delete S.cards['K' + pk + ':m']; delete S.cards['K' + pk + ':y']; save(true); } kanjiPresent(); } };
    setUndo(s.i > 0 ? back : null);
    $('#s-body').innerHTML = kanjiPresentHTML(kj);
    $('#s-foot').innerHTML = `<button class="btn" id="prev" ${s.i ? '' : 'disabled'}>${ic('left')}Anterior</button><button class="btn" id="known">Conocido <kbd>K</kbd></button><button class="btn primary" id="next">Siguiente <kbd>Enter</kbd></button>
      <div class="tools"><button class="btn small ghost" id="tg-words">Palabras <kbd>P</kbd></button><button class="btn small ghost" id="tg-ex">Ejemplo <kbd>E</kbd></button><button class="btn small ghost" id="tg-cmp">Comparar <kbd>C</kbd></button><a class="btn small ghost" href="https://jisho.org/search/${encodeURIComponent(kj.k)}%20%23kanji" target="_blank" rel="noopener">Jisho${ic('ext')}</a></div>`;
    const next = () => { s.i++; kanjiPresent(); };
    const known = () => { s.known.add(kj.k); scheduleKanji(kj.k, 4); save(true); next(); };
    $('#next').onclick = next; $('#known').onclick = known; $('#prev').onclick = back;
    const kp = bindKanjiPresent(kj);
    session.onKey = e => {
      if (typingNow()) return;
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && kp.step(e.key === 'ArrowLeft' ? -1 : 1)) { e.preventDefault(); return; }
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); }
      const k = e.key.toLowerCase(); if (k === 'k') known(); if (k === 'p') kp.show('words'); if (k === 'e') kp.show('ex'); if (k === 'c') { e.preventDefault(); kp.show('cmp'); }
    };
  }
  function scheduleKanji(k, g) { const now = Date.now(); S.cards['K' + k + ':m'] = FSRS.review(null, g, now); S.cards['K' + k + ':y'] = FSRS.review(null, g, now); }
  function kanjiQuiz() {
    const s = session; setUndo(null);
    const rest = s.items.filter(kj => !s.known.has(kj.k));
    const finish = () => {
      rest.filter(kj => !s.saved.has(kj.k)).forEach(kj => scheduleKanji(kj.k, s.errors[kj.k] ? 2 : 3)); save(true); renderStreak();
      const perfect = rest.filter(kj => !s.errors[kj.k]).length;
      summary('よくできました', [[s.items.length, 'kanji agregados'], [perfect + ' / ' + rest.length, 'sin errores'], [kanjiAvailable().length, 'disponibles']], [], kanjiAvailable().length ? startKanji : null);
    };
    if (!rest.length) return finish();
    rest.forEach(kj => s.errors[kj.k] = 0);
    s.easy = shuffle(rest.map(kj => ({ k: kj.k, d: 'r' }))); s.hard = shuffle(rest.map(kj => ({ k: kj.k, d: 't' })));
    s.total = s.easy.length + s.hard.length; s.done = 0;
    drill(s, finish, (kj, ok) => { if (!ok) s.errors[kj.k]++; },
      kj => { scheduleKanji(kj.k, s.errors[kj.k] ? 2 : 3); s.saved.add(kj.k); save(true); });
  }

  // ---------- Gramática: lecciones (partículas, estructura, adjetivos, conexión, preguntas) ----------
  // Explicaciones traducidas de OpenJLPT; ejemplos de OpenJLPT y Tatoeba. Tarjetas: G<id>:m (elegir) y G<id>:t (escribir).
  const GR = new Map((window.GRAMMAR || []).map(p => [p.id, p]));
  // Banco de oraciones por punto: las de la lección + las extra de Tatoeba (GMORE). Se recorren en un orden
  // barajado fijo por punto y el avance se guarda, así no se repiten hasta haber visto todas.
  const gPool = p => p.pool || (p.pool = p.ex.concat((window.GMORE || {})[p.id] || []));
  function gOrder(p) {
    if (p.order) return p.order;
    let h = 0; for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => (h = (h * 1664525 + 1013904223) >>> 0) / 4294967296, o = gPool(p).map((_, i) => i);
    for (let i = o.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [o[i], o[j]] = [o[j], o[i]]; }
    return (p.order = o);
  }
  function gNext(p) { const n = S.gRot[p.id] || 0; S.gRot[p.id] = n + 1; return gOrder(p)[n % gPool(p).length]; }
  const gLearned = id => !!S.cards['G' + id + ':m'];
  const furiHTML = f => esc(f).replace(/\{([^|}]+)\|([^}]+)\}/g, (m, k, r) => `<ruby>${k}<rt>${r}</rt></ruby>`);
  function clozeHTML(e, filled) {
    const b = e.b, ans = b.ar !== b.a ? `<ruby>${esc(b.a)}<rt>${esc(b.ar)}</rt></ruby>` : esc(b.a);
    return furiHTML(b.f.replace('＿＿', '\u0001')).replace('\u0001', filled ? `<mark>${ans}</mark>` : '<span class="gblank"></span>');
  }
  const plainSentence = f => f.replace(/\{([^|}]+)\|[^}]+\}/g, '$1');
  function unitPoints(u) { return (window.GRAMMAR || []).filter(p => p.u === u); }
  function grammarDialog() {
    const units = window.GUNITS || [];
    openModal(`<h2>Gramática</h2><div class="lead">Cada lección presenta hasta 3 puntos nuevos de la unidad y luego los practicas: fácil (elegir) y difícil (escribir).</div>
      <div class="gunits">${units.map(([u, name], i) => { const ps = unitPoints(u), done = ps.filter(p => gLearned(p.id)).length;
        return `<button data-u="${u}" class="${done === ps.length ? 'full' : ''}"><span class="gi">${i + 1}</span><span class="gn">${esc(name)}<small>${ps.slice(0, 6).map(p => esc(p.p.replace(/^〜/, ''))).join(' · ')}${ps.length > 6 ? ' …' : ''}</small></span><span class="gc">${done} / ${ps.length}</span></button>`; }).join('')}</div>
      <div class="modal-actions"><button class="btn ghost" id="cx">Cerrar</button></div>`, box => {
      box.querySelector('#cx').onclick = closeModal;
      box.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { closeModal(); startGrammar(b.dataset.u); });
    });
    $('#modal-box').classList.add('wide');
  }
  function startGrammar(u) {
    const pending = unitPoints(u).filter(p => !gLearned(p.id));
    const items = pending.length ? pending.slice(0, 3) : unitPoints(u).slice(0, 3);
    const relearn = !pending.length;
    session = { items, i: 0, errors: {}, known: new Set(), saved: new Set(), unit: u, relearn };
    sessionShell('Gramática'); gramPresent();
  }
  function gramPresent() {
    const s = session; if (!s) return;
    if (s.i >= s.items.length) return gramQuiz();
    const p = s.items[s.i], uname = ((window.GUNITS || []).find(x => x[0] === p.u) || [])[1] || '';
    setProgress(s.i, s.items.length, (s.i + 1) + ' / ' + s.items.length);
    const back = () => { if (s.i > 0) { s.i--; const pp = s.items[s.i]; if (s.known.delete(pp.id) && !s.relearn) { delete S.cards['G' + pp.id + ':m']; delete S.cards['G' + pp.id + ':t']; save(true); } gramPresent(); } };
    setUndo(s.i > 0 ? back : null);
    $('#s-body').innerHTML = `<div class="gpres">
      <span class="tag dir">${esc(uname)}${s.relearn ? ' · repaso' : ' · nuevo'}</span>
      <div class="gpat jp">${esc(p.p)}</div><div class="gname">${esc(p.n)}</div>
      <div class="gexpl">${esc(p.x)}</div><div class="gform"><em>Forma</em><span class="jp">${esc(p.fm)}</span></div>
      <div class="gexs">${p.ex.slice(0, 3).map((e, i) => `<div class="gex"><button class="icon" data-say="${i}" title="Escuchar">${ic('vol')}</button><div><div class="ja jp">${clozeHTML(e, true)}</div><div class="tr">${esc(e.en)}</div></div></div>`).join('')}</div></div>`;
    $('#s-foot').innerHTML = `<button class="btn" id="prev" ${s.i ? '' : 'disabled'}>${ic('left')}Anterior</button><button class="btn" id="known">Ya lo sé <kbd>K</kbd></button><button class="btn primary" id="next">Siguiente <kbd>Enter</kbd></button>`;
    app.querySelectorAll('[data-say]').forEach(b => b.onclick = () => speak(plainSentence(p.ex[+b.dataset.say].f)));
    const next = () => { s.i++; gramPresent(); };
    const known = () => { s.known.add(p.id); if (!s.relearn) { scheduleGram(p.id, 4); save(true); } next(); };
    $('#next').onclick = next; $('#known').onclick = known; $('#prev').onclick = back;
    session.onKey = e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); next(); } const k = e.key.toLowerCase(); if (k === 'k') known(); if (k === 'a') speak(plainSentence(p.ex[0].f)); };
  }
  function scheduleGram(id, g) { const now = Date.now(); S.cards['G' + id + ':m'] = FSRS.review(null, g, now); S.cards['G' + id + ':t'] = FSRS.review(null, g, now); }
  function gramQuiz() {
    const s = session; setUndo(null);
    const rest = s.items.filter(p => !s.known.has(p.id));
    const finish = () => {
      if (!s.relearn) rest.filter(p => !s.saved.has(p.id)).forEach(p => scheduleGram(p.id, s.errors[p.id] ? 2 : 3));
      save(true); renderStreak();
      const perfect = rest.filter(p => !s.errors[p.id]).length, left = unitPoints(s.unit).filter(p => !gLearned(p.id)).length;
      summary('よくできました', [[s.items.length, s.relearn ? 'puntos repasados' : 'puntos agregados'], [perfect + ' / ' + rest.length, 'sin errores'], [left, 'quedan en la unidad']], [], left ? () => startGrammar(s.unit) : null);
    };
    if (!rest.length) return finish();
    rest.forEach(p => s.errors[p.id] = 0);
    s.easy = shuffle(rest.flatMap(p => [0, 1, 2, 3].slice(0, Math.min(4, gPool(p).length)).map(() => ({ g: p.id, e: gNext(p), d: 'r' }))));
    s.hard = shuffle(rest.map(p => ({ g: p.id, e: gNext(p), d: 't' })));
    s.total = s.easy.length + s.hard.length; s.done = 0;
    drill(s, finish, (p, ok) => { if (!ok) s.errors[p.id]++; },
      p => { if (!s.relearn) { scheduleGram(p.id, s.errors[p.id] ? 2 : 3); save(true); } s.saved.add(p.id); });
  }
  function gramAfter(p, e, ok) {
    $('#s-body').insertAdjacentHTML('beforeend', `<div class="gafter"><div class="ja jp">${clozeHTML(e, true)}</div><div class="gnote"><b class="jp">${esc(p.p)}</b> ${esc(p.n)}</div></div>`);
  }
  function askGramChoice(p, ei, doneCb) {
    const e = gPool(p)[ei == null ? gNext(p) : ei], ans = e.b.a;
    const pool = p.dis.filter(d => d !== ans && !gPool(p).some(x => x.b.a === d));
    const opts = shuffle([ans].concat(shuffle(pool).slice(0, 3)));
    const body = $('#s-body'), foot = $('#s-foot');
    body.innerHTML = `<span class="tag dir">Completa · ${esc(p.n)}</span><div class="gq jp">${clozeHTML(e, false)}</div><div class="tr">${esc(e.en)}</div>`;
    foot.innerHTML = `<div class="choices">${opts.map((o, i) => `<button class="choice jp" data-i="${i}"><span class="num">${i + 1}</span>${esc(o)}</button>`).join('')}</div>`;
    let answered = false, fired = false;
    const done = ok => { if (!fired) { fired = true; doneCb(ok); } };
    const choose = i => {
      if (answered) return; answered = true;
      const ok = opts[i] === ans, box = foot.querySelector('.choices'), btns = box.querySelectorAll('.choice');
      box.classList.add('done'); btns[opts.indexOf(ans)].classList.add('ok'); if (!ok) btns[i].classList.add('no');
      body.querySelector('.gq').innerHTML = clozeHTML(e, true);
      body.insertAdjacentHTML('afterbegin', `<span class="verdict ${ok ? 'ok' : 'no'}">${verdictHTML(ok)}</span>`);
      if (S.settings.autoAudio) speak(plainSentence(e.b.f.replace('＿＿', e.b.a)));
      session.onKey = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); done(ok); } };
      if (ok) setTimeout(() => { if (session) done(ok); }, 1100);
      else { body.insertAdjacentHTML('beforeend', `<div class="gnote"><b class="jp">${esc(p.p)}</b> ${esc(p.x)}</div>`); foot.insertAdjacentHTML('beforeend', keys([['Enter', 'continuar']])); }
    };
    foot.querySelectorAll('.choice').forEach(b => b.onclick = () => choose(+b.dataset.i));
    session.onKey = ev => { const n = +ev.key; if (n >= 1 && n <= 4) choose(n - 1); };
  }
  // Partículas que se escriben distinto de como se pronuncian
  const SOUND = { 'は': 'わ', 'へ': 'え', 'を': 'お' };
  function askGramTyping(p, ei, done) {
    const e = gPool(p)[ei == null ? gNext(p) : ei], b = e.b;
    const body = $('#s-body'), foot = $('#s-foot');
    body.innerHTML = `<span class="tag dir">Escribe lo que falta · ${esc(p.n)}</span><div class="gq jp">${clozeHTML(e, false)}</div><div class="tr">${esc(e.en)}</div>
      <input class="answer-in" id="ans" autocomplete="off" spellcheck="false" placeholder="kana o romaji"><span class="verdict" id="verdict"></span>`;
    foot.innerHTML = keys([['Enter', 'comprobar'], ['Tab', 'mostrar respuesta']]);
    const inp = $('#ans'); kanaInput(inp); inp.focus();
    let checked = false;
    const check = giveUp => {
      if (checked) return; checked = true; finalKana(inp);
      const a = Kana.norm(inp.value), okSet = new Set([b.a, b.ar, SOUND[b.a]].filter(Boolean).map(x => Kana.norm(x)));
      if (p.id === 'dare') ['誰', 'だれ'].forEach(x => okSet.add(Kana.norm(x)));
      const ok = !giveUp && okSet.has(a);
      inp.classList.add(ok ? 'ok' : 'no'); inp.disabled = true;
      const vd = $('#verdict'); vd.className = 'verdict ' + (ok ? 'ok' : 'no'); vd.innerHTML = verdictHTML(ok, giveUp ? 'Respuesta' : '');
      body.querySelector('.gq').innerHTML = clozeHTML(e, true);
      if (!ok) body.insertAdjacentHTML('beforeend', `<div class="gnote"><b class="jp">${esc(p.p)}</b> ${esc(p.x)}</div>`);
      if (S.settings.autoAudio) speak(plainSentence(b.f.replace('＿＿', b.a)));
      done(ok);
    };
    session.onKey = ev => { if (ev.key === 'Enter' && !checked) { ev.preventDefault(); check(false); } else if (ev.key === 'Tab' && !checked) { ev.preventDefault(); check(true); } };
  }

  // ---------- Conjugación ----------
  function conjDialog() {
    const set = S.settings, st = S.conjStats;
    const fmt = f => { const x = st[f.id]; return x && x.n ? ` <span class="muted">${Math.round(x.ok / x.n * 100)}%</span>` : ''; };
    const box = kind => Conj.FORMS.filter(f => f.kind === kind).map(f => `<label><input type="checkbox" value="${f.id}" ${set.conjForms.includes(f.id) ? 'checked' : ''}> <span>${f.label}${fmt(f)}</span></label>`).join('');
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
      // Evita combinaciones sin enunciado claro en español (p. ej. "querer" con algo que no se elige)
      if (c && tries < 40 && !['te', 'a_adv'].includes(f.id) && window.EsConj && !EsConj.prompt(v, f.id)) c = null;
    } while (!c && ++tries < 50);
    if (!c) return summary('Sin palabras', [], ['No hay palabras disponibles para estas formas.']);
    const base = v.t === 'vs' ? v.w + 'する' : v.w, baseR = v.t === 'vs' ? v.r + 'する' : v.r;
    $('#s-body').innerHTML = `<span class="tag">${typeName(v.t)}</span><div class="word ${sizeCls(base)}">${esc(base)}</div><div class="reading" style="font-size:19px">${base !== baseR ? esc(baseR) + ' · ' : ''}<span class="muted" style="font-family:var(--ui)">${esc(v.es)}</span></div>
      ${(() => { const q = window.EsConj && EsConj.prompt(v, f.id); if (!q) return `<span class="tag dir" style="margin-top:4px">${esc(f.label)}</span>`;
        const m = q.match(/^(.*?)( \(([^)]*)\))?$/); return `<div class="cprompt">${esc(m[1])}${m[3] ? ` <span>(${esc(m[3])})</span>` : ''}</div>`; })()}
      <input class="answer-in" id="ans" autocomplete="off" spellcheck="false" placeholder="kana o romaji"><span class="verdict" id="verdict"></span><div class="reading" id="reveal"></div>`;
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
  let curList = 'hard', listQuery = '';
  // Coincidencia para buscar: kanji, kana, romaji (también a medio escribir) o significado
  function queryParts(t) {
    const q = t.trim(), low = q.toLowerCase(), latin = /^[a-z' -]+$/i.test(q);
    const kana = latin ? Kana.norm(Kana.toKana(low, false).replace(/[a-z' -]+$/i, '')) : Kana.norm(q);
    return { q, low, latin, kana, rom: low.replace(/[\s'-]/g, '') };
  }
  // Tolera vocales largas escritas de otra forma (こうひい = コーヒー, せんせえ = せんせい)
  const loose = s => Kana.norm(s).replace(/([おこそとのほもよろごぞどぼぽょ])う/g, '$1お').replace(/([えけせてねへめれげぜでべぺ])い/g, '$1え');
  function matchWord(v, P) {
    if (!P.q) return true;
    if (v.w.includes(P.q)) return true;
    if (P.kana && (loose(v.r).includes(loose(P.kana)) || Kana.norm(v.w).includes(P.kana))) return true;
    if (P.latin && P.rom.length > 1 && Kana.toRomaji(v.r).includes(P.rom)) return true;
    return v.es.toLowerCase().includes(P.low) || (v.en || '').toLowerCase().includes(P.low);
  }
  function renderLists() {
    const ls = allLists(), sys = systemLists();
    let L = ls.find(l => String(l.id) === String(curList)) || ls[0]; curList = L.id;
    const custom = typeof L.id === 'number', isHardL = L.id === 'hard', editable = custom || isHardL;
    const refresh = () => { if (isHardL) L.items = systemLists()[0].items; };
    app.innerHTML = `<div class="wrap"><div class="lists">
      <div class="list-nav"><div class="sec">Automáticas</div>${sys.map(navBtn).join('')}
        <div class="sec">Mis listas</div>
        ${S.lists.map(navBtn).join('') || '<div class="empty-note">Sin listas</div>'}
        <button class="add" id="newlist">${ic('plus')}Nueva lista</button></div>
      <div class="list-main">
        <div class="list-head"><h2>${esc(L.name)} <span>${L.items.length}</span></h2>
          <div class="filter">${ic('search')}<input id="flt" value="${esc(listQuery)}" placeholder="Buscar: romaji, kana o español" autocomplete="off" title="Atajo: /"></div>
          ${custom ? `<button class="btn small ghost" id="ren">Renombrar</button><button class="btn small ghost danger" id="del">Eliminar</button><button class="btn small" id="learnL">Aprender</button>` : ''}
          <button class="btn small primary" id="prac" ${L.items.length ? '' : 'disabled'}>Practicar</button></div>
        ${editable ? `<div class="search">${ic('plus')}<input id="q" placeholder="Agregar palabra: kanji, kana, romaji o español" autocomplete="off"><div class="results hidden" id="res"></div></div>` : ''}
        <div class="table" id="tbl"></div>
      </div></div></div>`;
    const table = () => {
      const all = L.items.map(id => BY.get(id)).filter(Boolean), P = queryParts(listQuery);
      const items = all.filter(v => matchWord(v, P));
      let also = '';
      if (P.q) {
        const others = allLists().filter(o => String(o.id) !== String(L.id)).map(o => [o, o.items.map(id => BY.get(id)).filter(v => v && matchWord(v, P)).length]).filter(x => x[1]);
        if (others.length) also = `<span class="sep">·</span>También en: ${others.map(([o, n]) => `<button data-go="${o.id}">${esc(o.name)} <span>${n}</span></button>`).join('')}`;
      }
      $('#tbl').innerHTML = (P.q ? `<div class="also"><span>${items.length} de ${all.length}</span>${also}</div>` : '') + (items.length ? items.map(v => row(v, editable ? 'rm' : 'say')).join('')
        : `<div class="empty">${P.q ? 'Sin resultados en esta lista.' : custom ? 'Lista vacía. Usa la búsqueda o el botón Lista durante el estudio.' : isHardL ? 'Se llena sola con las palabras que fallas 3 veces. También puedes agregar las que quieras con la barra de arriba.' : 'Se completa automáticamente durante el estudio.'}</div>`);
      $('#tbl').querySelectorAll('[data-go]').forEach(b => b.onclick = () => { curList = isNaN(+b.dataset.go) ? b.dataset.go : +b.dataset.go; renderLists(); });
      app.querySelector('.list-head h2 span').textContent = L.items.length;
      const nb = app.querySelector('.list-nav button.on span'); if (nb) nb.textContent = L.items.length;
      $('#prac').disabled = !L.items.length;
      $('#tbl').querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const id = +b.dataset.rm; if (isHardL) { setHard(id, false); refresh(); } else { L.items = L.items.filter(i => i !== id); save(); } table(); });
      $('#tbl').querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(BY.get(+b.dataset.say)));
    };
    table();
    const flt = $('#flt');
    flt.addEventListener('input', () => { listQuery = flt.value; table(); });
    flt.addEventListener('keydown', e => { if (e.key === 'Escape') { flt.value = listQuery = ''; table(); flt.blur(); } });
    if (listQuery) { flt.focus(); flt.setSelectionRange(flt.value.length, flt.value.length); }
    app.querySelectorAll('[data-list]').forEach(b => b.onclick = () => { curList = isNaN(+b.dataset.list) ? b.dataset.list : +b.dataset.list; renderLists(); });
    $('#newlist').onclick = () => askListName(l => { curList = l.id; renderLists(); });
    $('#prac').onclick = () => freeDialog(String(L.id));
    if (!editable) return;
    if (custom) {
    $('#ren').onclick = () => askText({ title: 'Renombrar lista', value: L.name }, n => { L.name = n.slice(0, 40); save(); renderLists(); });
    $('#del').onclick = () => askConfirm({ title: 'Eliminar lista', lead: `Se eliminará «${esc(L.name)}». Las palabras y tu progreso se conservan.`, ok: 'Eliminar', danger: true },
      () => { S.lists = S.lists.filter(x => x !== L); if (S.settings.src === 'L' + L.id) S.settings.src = 'N5'; save(); curList = 'hard'; renderLists(); });
    $('#learnL').onclick = () => { S.settings.src = 'L' + L.id; save(); go('study'); startLearn(); };
    }
    const addTo = id => { if (isHardL) { setHard(id, true); refresh(); } else if (!L.items.includes(id)) { L.items.push(id); save(); } };
    const q = $('#q'), res = $('#res');
    q.addEventListener('input', () => {
      const t = q.value.trim(); if (!t) { res.classList.add('hidden'); return; }
      const hits = search(t).slice(0, 40);
      res.innerHTML = hits.map(v => row(v, L.items.includes(v.id) ? 'added' : 'add')).join('') +
        `<div class="mk"><button class="btn small ghost" id="mk">${ic('plus')}Crear palabra propia «${esc(t)}»</button></div>`;
      res.classList.remove('hidden');
      res.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { addTo(+b.dataset.add); b.outerHTML = `<span class="added">${ic('check')}</span>`; table(); });
      $('#mk').onclick = () => customWordDialog(t, v => { addTo(v.id); renderLists(); });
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
    const P = queryParts(t), low = P.low, kana = P.kana;
    const sc = v => {
      if (v.w === t || (kana && Kana.norm(v.r) === kana)) return 0;
      if (v.w.includes(t) || (kana && Kana.norm(v.r).startsWith(kana))) return 1;
      if ((kana && loose(v.r).includes(loose(kana))) || (P.latin && P.rom.length > 1 && Kana.toRomaji(v.r).includes(P.rom))) return 1.5;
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

  // ---------- Gramática: tablas de conjugación (generadas con el mismo motor verificado de js/conj.js) ----------
  let gramView = 'v';
  const VERB_ROWS = [
    ['godan', 'う', '会う'], ['godan', 'く', '書く'], ['godan', 'ぐ', '泳ぐ'], ['godan', 'す', '話す'], ['godan', 'つ', '待つ'],
    ['godan', 'ぬ', '死ぬ'], ['godan', 'ぶ', '遊ぶ'], ['godan', 'む', '読む'], ['godan', 'る', '帰る'],
    ['ichidan', '-iru / -eru', '食べる'], ['irregular', '', 'する'], ['irregular', '', '来る'], ['irregular', 'excepción', '行く']
  ];
  const VERB_COLS = [['masu', 'Formal'], ['te', 'Forma て'], ['ta', 'Pasado casual'], ['nai', 'Negativo casual'], ['pot', 'Potencial'], ['vol', 'Volitivo']];
  const ADJ_ROWS = [['い', '高い'], ['い (irregular)', 'いい'], ['な', '静か']];
  const ADJ_COLS = [['a_neg', 'Negativo'], ['a_past', 'Pasado'], ['a_pastneg', 'Pasado negativo'], ['a_te', 'Forma て'], ['a_adv', 'Adverbio']];
  // Resalta la parte que cambia respecto a la forma de diccionario
  function diffHTML(base, form) {
    let i = 0; while (i < base.length && i < form.length && base[i] === form[i]) i++;
    if (i === base.length && base.length) i = Math.max(0, base.length - (form.length > base.length ? 0 : 1));
    return esc(form.slice(0, i)) + `<em>${esc(form.slice(i))}</em>`;
  }
  function grammarCell(v, f) {
    const c = Conj.conjugate(v, f); if (!c) return '<td class="muted">—</td>';
    const base = v.t === 'vs' ? v.w + 'する' : v.w, baseR = v.t === 'vs' ? v.r + 'する' : v.r;
    return `<td title="${esc(c.kana)}"><span class="jp">${diffHTML(base, c.kanji)}</span></td>`;
  }
  function renderGrammar() {
    const find = w => window.VOCAB.find(x => x.w === w);
    const verbs = `<table class="gtab"><thead><tr><th>Grupo</th><th>Termina en</th><th>Casual presente</th>${VERB_COLS.map(([, n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>
      ${VERB_ROWS.map(([g, end, w], i) => { const v = find(w); if (!v) return ''; const first = i === 0 || VERB_ROWS[i - 1][0] !== g;
        return `<tr class="${first ? 'grp' : ''}"><td class="g">${first ? ({ godan: 'Godan', ichidan: 'Ichidan', irregular: 'Irregulares' }[g]) : ''}</td><td class="end jp">${esc(end)}</td><td class="dict" title="${esc(v.es)}"><span class="jp">${esc(v.w)}</span><small class="jp">${v.w !== v.r ? esc(v.r) : ''}</small></td>${VERB_COLS.map(([f]) => grammarCell(v, f)).join('')}</tr>`; }).join('')}
      </tbody></table>
      <div class="gnotes">
        <div><b>Godan:</b> la última sílaba cambia de fila: う→い para ます (書く→書きます), う→あ para ない (書く→書かない). Las que terminan en う van con <span class="jp">わ</span>: 会う→会<em>わ</em>ない.</div>
        <div><b>Forma て / pasado:</b> <span class="jp">う・つ・る→って</span> · <span class="jp">む・ぶ・ぬ→んで</span> · <span class="jp">く→いて</span> · <span class="jp">ぐ→いで</span> · <span class="jp">す→して</span>. El pasado es igual cambiando て→た y で→だ.</div>
        <div><b>Ichidan:</b> se quita る y se agrega la terminación (食べる→食べます). Ojo: algunos verbos en -iru/-eru son godan, como <span class="jp">帰る, 入る, 走る, 知る, 切る</span>.</div>
        <div><b>Irregulares:</b> する y 来る cambian toda la forma; ojo con la lectura de 来: <span class="jp">きます, きて, こない, こられる</span>. 行く es godan, pero su forma て es 行って.</div>
      </div>`;
    const adjs = `<table class="gtab"><thead><tr><th>Tipo</th><th>Casual presente</th>${ADJ_COLS.map(([, n]) => `<th>${n}</th>`).join('')}</tr></thead><tbody>
      ${ADJ_ROWS.map(([t, w]) => { const v = find(w); return `<tr><td class="end jp">${esc(t)}</td><td class="dict" title="${esc(v.es)}"><span class="jp">${esc(v.w)}</span><small class="jp">${v.w !== v.r ? esc(v.r) : ''}</small></td>${ADJ_COLS.map(([f]) => grammarCell(v, f)).join('')}</tr>`; }).join('')}
      </tbody></table>
      <div class="gnotes">
        <div><b>Adjetivos い:</b> se quita la い final: 高<em>くない</em>, 高<em>かった</em>, 高<em>くなかった</em>, 高<em>くて</em>, 高<em>く</em>.</div>
        <div><b>いい:</b> se conjuga desde よい: <span class="jp">よくない, よかった</span>. Nunca いくない.</div>
        <div><b>Adjetivos な:</b> funcionan como sustantivos: 静か<em>じゃない</em>, 静か<em>だった</em>, 静か<em>で</em>, 静か<em>に</em>. Delante de un sustantivo llevan な: 静かな部屋.</div>
      </div>`;
    app.innerHTML = `<div class="wrap gram fit"><div class="list-head"><h2>Conjugación</h2><span class="hint">Pasa el mouse sobre una forma para ver su lectura</span><div class="seg"><button data-gv="v" class="${gramView === 'v' ? 'on' : ''}">Verbos</button><button data-gv="a" class="${gramView === 'a' ? 'on' : ''}">Adjetivos</button></div></div>
      <div class="panel gpanel">${gramView === 'v' ? verbs : adjs}</div></div>`;
    app.querySelectorAll('[data-gv]').forEach(b => b.onclick = () => { gramView = b.dataset.gv; renderGrammar(); });
    fitApp();
  }

  // ---------- Comparar ----------
  // Dos columnas: kanji o palabra, con orden de trazos (KanjiVG), palabras de ejemplo y oraciones con flechas.
  // data/compare.js pesa ~2.7 MB, así que se carga solo al abrir la pestaña (un <script> funciona también con file://).
  function loadCompare(cb) {
    if (window.KC) return cb();
    app.innerHTML = '<div class="wrap"><div class="muted" style="text-align:center;margin-top:120px">Cargando…</div></div>';
    const sc = document.createElement('script'); sc.src = 'data/compare.js?v=' + (window.APP_VERSION || '');
    sc.onload = cb; sc.onerror = () => { app.innerHTML = '<div class="wrap"><div class="muted">No se pudo cargar data/compare.js</div></div>'; };
    document.head.appendChild(sc);
  }
  function cmpSearch(q) {
    const P = queryParts(q); if (!P.q) return [];
    const KC = window.KC, out = [], seen = new Set();
    const add = (sc, f, item) => { const key = item.k || item.w; if (!seen.has(key)) { seen.add(key); out.push([sc, f, item]); } };
    // kanji que aparezcan escritos en la búsqueda
    if (P.q.length > 1 || !KC[P.q]) VOC.forEach(v => { if (v.w === P.q || v.r === P.q) add(-1, 0, { w: v.w, v }); });
    [...P.q].forEach(ch => { if (KC[ch]) add(0, 0, { k: ch }); });
    for (const k in KC) {
      const [es, on, kun] = KC[k]; let sc = 9;
      if (P.kana && [...on, ...kun].some(r => loose(r.replace('.', '')) === loose(P.kana))) sc = 2;
      else if ((!P.latin || P.low.length > 2) && new RegExp('(^|[ ,])' + P.low.replace(/[.*+?^${}()|[\]\\]/g, '') + '($|[ ,])').test(es.toLowerCase())) sc = 3;
      if (sc < 9) add(sc, (KJ.get(k) || {}).f || 3000, { k });
    }
    VOC.forEach(v => { if (!/[～〜]/.test(v.w) && matchWord(v, P)) add(v.w === P.q || loose(v.r) === loose(P.kana || '-') ? 1 : 4, v.w.length, { w: v.w, v }); });
    return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 7).map(x => x[2]);
  }
  const cmpItem = x => window.KC[x] ? { k: x } : (() => { const v = VOC.find(v => v.w === x); return v ? { w: x, v } : { k: '悲' }; })();
  function strokeSVG(k) {
    const d = window.KC[k] && window.KC[k][4]; if (!d || !d.length) return '';
    return `<svg viewBox="0 0 109 109" class="kvg"><g class="ghost">${d.map(p => `<path d="${p}"/>`).join('')}</g><g class="ink">${d.map(p => `<path d="${p}"/>`).join('')}</g></svg>`;
  }
  function renderCompare() { loadCompare(drawCompare); }
  function drawCompare() {
    const KC = window.KC;
    app.innerHTML = `<div class="wrap cmpwrap fit" data-fit="0.7"><div class="cmp">${[0, 1].map(i => `<div class="ccol" data-c="${i}">
        <div class="csearch filter"><svg class="i" viewBox="0 0 24 24">${IC.search}</svg><input id="cq${i}" placeholder="Buscar kanji o palabra: 悲, kanashii, triste" autocomplete="off"><div class="csug" id="cs${i}"></div></div>
        <div class="cbody" id="cb${i}"></div></div>`).join('')}</div></div>`;
    const col = i => {
      const it = cmpItem(S.cmp[i]), box = $('#cb' + i);
      let sents, head, words;
      if (it.k) {
        const [es, on, kun, st, , ws, si] = KC[it.k];
        sents = si.map(n => window.CSENT[n]);
        head = `<div class="cbig"><button class="cplay" id="cp${i}" title="Reproducir trazos (Espacio)">${ic('play')}</button><span class="cstk">${st} trazos</span><div class="cglyph jp" id="cg${i}">${esc(it.k)}</div></div>
          <div class="cmean">${esc(es)}</div>${readHTML({ on, kun })}`;
        words = ws.map(w => `<span class="${w[3] === 'j' ? 'xw' : ''}" ${w[3] === 'j' ? 'title="Fuera de tu vocabulario (JMdict)"' : ''}><b class="jp">${esc(w[0])}</b><span class="jp">${w[0] !== w[1] ? esc(w[1]) : ''}</span>${esc(w[2])}</span>`).join('');
      } else {
        const v = it.v; sents = wordSents(v.id);
        if (!sents.length) { const ks = kanjiOf(v.w); if (ks.length) sents = (KC[ks[0]] ? KC[ks[0]][6].map(n => window.CSENT[n]) : []).filter(x => plainJa(x[0]).includes(v.w)); }
        const ks = kanjiOf(v.w).filter(k => KC[k]);
        head = `<div class="cbig">${ks.length ? `<button class="cplay" id="cp${i}" title="Reproducir trazos (Espacio)">${ic('play')}</button>` : ''}<span class="cstk">${esc(v.lv)}</span><div class="cglyph jp word-g ${v.w.length > 3 ? 'long' : ''}" id="cg${i}">${esc(v.w)}</div></div>
          <div class="cmean">${esc(firstMeaning(v.es))}</div><div class="kread"><span class="jp">${v.w !== v.r ? esc(v.r) : ''}</span></div>`;
        words = ks.map(k => `<span class="ck" data-k="${k}" title="Ver este kanji"><b class="jp">${k}</b>${esc(firstMeaning(KC[k][0]))}</span>`).join('');
      }
      const car = sentCarousel(sents, it.k || null, '#csent' + i);
      box.innerHTML = `${head}<div class="kwords cwords">${words || '<span class="muted">Sin palabras</span>'}</div><div class="csent" id="csent${i}">${car.html()}</div>`;
      car.bind();
      box.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { S.cmp[i] = b.dataset.k; save(); col(i); });
      const pb = $('#cp' + i); if (pb) pb.onclick = () => playStrokes(i, it);
      cars[i] = car;
    };
    const cars = [];
    let anim = [null, null];
    function stopStrokes(i, it) {
      clearTimeout(anim[i]); anim[i] = null; const g = $('#cg' + i), b = $('#cp' + i); if (!g) return;
      g.classList.remove('drawing'); g.textContent = it.k || it.w; if (b) { b.innerHTML = ic('play'); b.classList.remove('on'); }
    }
    function playStrokes(i, it) {
      if (anim[i]) return stopStrokes(i, it);
      const g = $('#cg' + i), b = $('#cp' + i), chars = [...(it.k || it.w)];
      g.classList.add('drawing'); g.innerHTML = chars.map(ch => KC[ch] ? strokeSVG(ch) : `<span class="kana">${esc(ch)}</span>`).join('');
      b.innerHTML = ic('stop'); b.classList.add('on');
      const paths = [...g.querySelectorAll('.ink path')];
      const per = Math.max(110, Math.min(300, 2600 / Math.max(paths.length, 1)));   // máx. ~3 s por kanji
      paths.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
      let n = 0;
      const step = () => {
        if (n >= paths.length) { anim[i] = setTimeout(() => stopStrokes(i, it), 1600); return; }
        const p = paths[n++]; p.style.transition = `stroke-dashoffset ${per}ms linear`; p.getBoundingClientRect(); p.style.strokeDashoffset = 0;
        anim[i] = setTimeout(step, per + 40);
      };
      anim[i] = setTimeout(step, 80);
    }
    [0, 1].forEach(i => {
      col(i);
      const q = $('#cq' + i), sug = $('#cs' + i);
      let res = [], sel = 0;
      const paint = () => { sug.innerHTML = res.map((x, j) => `<button data-j="${j}" class="${j === sel ? 'on' : ''}">${x.k ? `<b class="jp">${x.k}</b>${esc(firstMeaning(KC[x.k][0]))}<em>kanji</em>` : `<b class="jp">${esc(x.w)}</b>${x.v.w !== x.v.r ? `<span class="jp">${esc(x.v.r)}</span>` : ''}${esc(firstMeaning(x.v.es))}<em>palabra</em>`}</button>`).join(''); sug.classList.toggle('open', res.length > 0);
        sug.querySelectorAll('[data-j]').forEach(b => b.onmousedown = e => { e.preventDefault(); choose(+b.dataset.j); }); };
      const choose = j => { const x = res[j]; if (!x) return; stopStrokes(i, cmpItem(S.cmp[i])); S.cmp[i] = x.k || x.w; save(); q.value = ''; res = []; paint(); q.blur(); col(i); };
      q.addEventListener('input', () => { res = cmpSearch(q.value); sel = 0; paint(); });
      q.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + res.length) % Math.max(res.length, 1); paint(); }
        if (e.key === 'Enter') { e.preventDefault(); if (!res.length) res = cmpSearch(q.value); choose(sel); }
        if (e.key === 'Escape') { res = []; paint(); q.blur(); }
        e.stopPropagation();
      });
      q.addEventListener('blur', () => setTimeout(() => { res = []; paint(); }, 120));
    });
    fitApp();
    // Teclas: ← → oraciones del lado izquierdo, Shift+← → del derecho; Espacio trazos de ambos; 1/2 buscar.
    tabKeys = e => {
      if (typingNow()) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const d = e.key === 'ArrowLeft' ? -1 : 1; if (e.shiftKey) cars[1].step(d); else cars[0].step(d); }
      if (e.key === ' ') { e.preventDefault(); [0, 1].forEach(i => { const b = $('#cp' + i); if (b) b.click(); }); }
      if (e.key === '1' || e.key === '2') { e.preventDefault(); $('#cq' + (+e.key - 1)).focus(); }
    };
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
      <div class="link-groups">${window.LINKS.map(g => `<div class="panel"><h3>${esc(g.group)}</h3>${g.items.map(l => `<a href="${l.u}" target="_blank" rel="noopener" title="${esc(l.d)}">${esc(l.n)}${ic('ext')}<small>${esc(l.d)}</small></a>`).join('')}</div>`).join('')}</div>
    </div></div>`;
    $('#wsay').onclick = () => say(v);
    $('#wadd').onclick = () => addToListPrompt(v);
    const lq = $('#lq'); kanaInput(lq);
    app.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => { const q = finalKana(lq) || v.w; window.open(window.LOOKUPS[+b.dataset.lk].u.replace('{q}', encodeURIComponent(q)), '_blank', 'noopener'); });
  }
  function addToListPrompt(v) {
    openModal(`<h2>Agregar a lista</h2><div class="lead"><span class="jp">${esc(v.w)}</span> · ${esc(v.es)}</div><div class="list-nav"><button data-l="hard">Difíciles<span>${isHard(v.id) ? ic('check') : ''}</span></button>${S.lists.map(l => `<button data-l="${l.id}">${esc(l.name)}<span>${l.items.includes(v.id) ? ic('check') : l.items.length}</span></button>`).join('')}<button class="add" data-l="new">${ic('plus')}Nueva lista</button></div>`, box => {
      box.querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
        const add = l => { if (!l.items.includes(v.id)) l.items.push(v.id); save(); closeModal(); toast('Agregada a ' + l.name); };
        if (b.dataset.l === 'hard') { setHard(v.id, true); closeModal(); return toast('Agregada a Difíciles'); }
        if (b.dataset.l === 'new') askListName(add); else add(S.lists.find(x => x.id == b.dataset.l));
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
      <div class="field">Guardado automático<span class="muted" style="font-size:13px">${lastSaved ? 'Último: ' + new Date(lastSaved).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }) : 'Activo'} · ${persisted ? 'almacenamiento protegido' : 'almacenamiento estándar'}</span></div>
      <div class="field">Copia de seguridad<span><button class="btn small" id="ex">${ic('save')}Exportar</button> <button class="btn small" id="im">Importar</button></span></div>
      <div class="field">Restablecer progreso<button class="btn small danger" id="rs">Restablecer</button></div>
      <div class="modal-actions"><button class="btn primary" id="ok">Guardar</button></div>`, box => {
      const g = id => box.querySelector(id);
      g('#ret').value = String(s.retention); g('#th').value = s.theme;
      g('#np').oninput = () => g('#npv').textContent = g('#np').value;
      g('#ex').onclick = exportData; g('#im').onclick = importData;
      g('#rs').onclick = () => askConfirm({ title: 'Restablecer progreso', lead: 'Se borrarán todo el progreso, las listas y la racha. Esta acción no se puede deshacer.', ok: 'Restablecer', danger: true },
        () => { localStorage.removeItem(KEY); S = structuredClone(DEFAULTS); rebuildVocab(); save(true); applyTheme(); renderStreak(); go('study'); });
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
        askConfirm({ title: 'Importar copia', lead: 'El progreso actual se reemplazará por el de la copia.', ok: 'Importar' }, () => {
          S = Object.assign(structuredClone(DEFAULTS), d); S.settings = Object.assign({}, DEFAULTS.settings, d.settings);
          rebuildVocab(); save(true); applyTheme(); renderStreak(); go('study'); toast('Progreso importado');
        });
      }).catch(e => toast('No se pudo importar: ' + e.message));
    };
    inp.click();
  }
  function applyTheme() { document.body.classList.toggle('light', S.settings.theme === 'light'); }

  // Avisa cuando hay una versión nueva publicada (GitHub Pages guarda en caché hasta 10 min).
  function checkUpdate() {
    if (location.protocol === 'file:' || !window.fetch) return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => {
      if (!d || !d.v || d.v === window.APP_VERSION || $('#update')) return;
      const b = document.createElement('button'); b.id = 'update'; b.className = 'update';
      b.innerHTML = `Nueva versión disponible <span>Actualizar</span>`;
      b.onclick = () => { save(true); location.reload(); };
      document.body.appendChild(b);
    }).catch(() => {});
  }
  checkUpdate(); setInterval(checkUpdate, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
  applyTheme(); touchStreak(); renderStreak(); render();
  // Si localStorage se perdió o quedó más viejo que la copia en IndexedDB, se recupera.
  idbGet().then(json => {
    if (!json) { if (Object.keys(S.cards).length) idbPut(JSON.stringify(S)); return; }
    let d; try { d = JSON.parse(json); } catch (e) { return; }
    if (d && d.v && (d.savedAt || 0) > (S.savedAt || 0) && Object.keys(d.cards || {}).length >= Object.keys(S.cards).length) {
      S = Object.assign(structuredClone(DEFAULTS), d); S.settings = Object.assign({}, DEFAULTS.settings, d.settings);
      rebuildVocab(); save(true); applyTheme(); renderStreak(); if (!session) render(); toast('Progreso recuperado de la copia interna');
    } else if ((S.savedAt || 0) > ((d && d.savedAt) || 0)) idbPut(JSON.stringify(S));
  });
  window.__jshi = { get state() { return S; }, save, previewGram: id => { session = { items: [GR.get(id)], i: 0, errors: {}, known: new Set(), saved: new Set(), unit: GR.get(id).u, relearn: true }; sessionShell('Gramática'); gramPresent(); } };
})();
