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
      toast('❄ Usaste ' + missing.length + ' congelador' + (missing.length > 1 ? 'es' : '') + ' de racha');
    } else if (missing.length) { st.count = 0; st.last = null; }
    save();
  }
  function countAnswer(n = 1) {
    const k = dayKey(); S.days[k] = (S.days[k] || 0) + n;
    const st = S.streak;
    if (S.days[k] >= S.settings.goal && st.last !== k) {
      st.count = st.last === addDays(k, -1) ? st.count + 1 : 1; st.last = k;
      if (st.count % 7 === 0 && st.freezes < 2) { st.freezes++; toast('🔥 ' + st.count + ' días · ganaste un congelador ❄'); }
      else toast('🔥 Meta del día cumplida · racha de ' + st.count);
    }
    save(); renderStreak();
  }
  function renderStreak() {
    const st = S.streak, met = st.last === dayKey();
    $('#streak').innerHTML = `<span style="opacity:${met ? 1 : .55}">🔥 ${st.count}</span>${st.freezes ? `<span class="ice">❄${st.freezes}</span>` : ''}`;
    $('#streak').title = met ? 'Meta de hoy cumplida' : `Hoy: ${S.days[dayKey()] || 0}/${S.settings.goal} respuestas`;
  }

  // ---------- Utilidades UI ----------
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2600); }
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
  // Tecla romaji -> kana en vivo dentro de un input
  function kanaInput(el, targetKata) {
    el.addEventListener('input', () => {
      const pos = el.value.length; let k = Kana.toKana(el.value, false);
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

  // ---------- Navegación ----------
  let tab = 'study', session = null;
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { if (session) endSession(); go(b.dataset.tab); });
  function go(t) { tab = t; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); render(); }
  function render() { session = null; ({ study: renderHome, lists: renderLists, discover: renderDiscover }[tab])(); }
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
    const srcOpts = [['N5', 'JLPT N5'], ['N4', 'JLPT N4'], ['ALL', 'N5 + N4']].concat(S.lists.map(l => ['L' + l.id, 'Lista: ' + l.name]));
    const needBackup = Object.keys(S.cards).length > 20 && Date.now() - S.lastBackup > 7 * FSRS.DAY;
    app.innerHTML = `<div class="wrap">
      ${needBackup ? `<div class="banner">💾 Tu progreso vive solo en este navegador. Haz una copia de seguridad de vez en cuando.<button class="btn small" data-a="export">Descargar copia</button></div>` : ''}
      <div class="home">
        <div class="side">
          <div class="panel">
            <h3>Racha</h3>
            <div class="streak-big">🔥 ${S.streak.count}<small>${S.streak.count === 1 ? 'día' : 'días'}${S.streak.freezes ? ' · ❄ ' + S.streak.freezes : ''}</small></div>
            <div class="bar ${pct >= 100 ? 'good' : ''}"><div style="width:${pct}%"></div></div>
            <div class="muted" style="font-size:13px">Hoy ${today} / ${set.goal} respuestas</div>
            <div class="heat">${heatmap()}</div>
          </div>
          <div class="panel">
            <h3>Progreso</h3>
            <div class="stats">
              <div class="stat"><b>${learned}</b><span>palabras aprendidas</span></div>
              <div class="stat"><b>${Math.max(0, tomorrow)}</b><span>repasos mañana</span></div>
              <div class="stat"><b>${n5.filter(v => isLearned(v.id)).length}<span> / ${n5.length}</span></b><span>N5</span></div>
              <div class="stat"><b>${n4.filter(v => isLearned(v.id)).length}<span> / ${n4.length}</span></b><span>N4</span></div>
            </div>
          </div>
        </div>
        <div class="modes">
          <div role="button" tabindex="0" class="mode big ${due ? '' : 'dim'}" data-a="review"><span class="k">復習</span><span class="t">Repasar</span><span class="d">${due ? 'Tarjetas que toca repasar hoy, según tu memoria.' : 'Nada pendiente por ahora. ¡Bien!'}</span><span class="n">${due}</span></div>
          <div role="button" tabindex="0" class="mode" data-a="learn"><span class="k">新しい</span><span class="t">Aprender nuevas</span><span class="d">Lote de ${Math.min(set.newPer, pool.length)} palabras · quedan ${pool.length}</span>
            <select id="src" title="Fuente de palabras nuevas">${srcOpts.map(([v, n]) => `<option value="${v}" ${v === src ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
          <div role="button" tabindex="0" class="mode" data-a="free"><span class="k">自由</span><span class="t">Práctica libre</span><span class="d">Tus listas, solas o combinadas. No cambia tu calendario de repasos.</span>${hard ? `<span class="n" style="font-size:15px">${hard} difíciles</span>` : ''}</div>
          <div role="button" tabindex="0" class="mode" data-a="conj"><span class="k">活用</span><span class="t">Conjugación</span><span class="d">Formas ます, て, ない, pasado… de verbos y adjetivos.</span></div>
          <div role="button" tabindex="0" class="mode" data-a="kana"><span class="k">かな</span><span class="t">Kana rápido</span><span class="d">60 segundos leyendo palabras. Mejor: ${S.kanaBest[set.kanaMode] || 0}</span></div>
        </div>
      </div></div>`;
    const sel = $('#src'); sel.onclick = e => e.stopPropagation();
    sel.onchange = () => { set.src = sel.value; save(); renderHome(); };
    app.querySelectorAll('[data-a]').forEach(b => b.onclick = e => {
      const a = b.dataset.a;
      if (a === 'review') { if (due) startReview(); else toast('No tienes repasos pendientes.'); }
      if (a === 'learn') startLearn();
      if (a === 'free') freeDialog();
      if (a === 'conj') conjDialog();
      if (a === 'kana') kanaDialog();
      if (a === 'export') exportData();
    });
  }
  function heatmap() {
    const weeks = 18, today = dayKey(), start = addDays(today, -((weeks - 1) * 7 + new Date().getDay()));
    let out = '', d = start;
    while (d <= today) {
      const n = S.days[d] || 0, g = S.settings.goal;
      const cls = S.frozen[d] ? 'fz' : n >= g * 2 ? 'l3' : n >= g ? 'l2' : n > 0 ? 'l1' : '';
      out += `<i class="${cls}" title="${d}: ${n}${S.frozen[d] ? ' (congelado)' : ''}"></i>`; d = addDays(d, 1);
    }
    return out;
  }

  // ---------- Motor de sesión ----------
  function sessionShell(title) {
    app.innerHTML = `<div class="session"><div class="s-top"><button class="icon" id="s-exit" title="Salir (Esc)">✕</button><span>${esc(title)}</span><div class="bar"><div id="s-prog" style="width:0"></div></div><span id="s-count"></span></div>
      <div class="s-body" id="s-body"></div><div class="s-foot" id="s-foot"></div></div>`;
    $('#s-exit').onclick = () => endSession();
  }
  function setProgress(done, total, extra) { $('#s-prog').style.width = (total ? done / total * 100 : 0) + '%'; $('#s-count').textContent = extra != null ? extra : done + ' / ' + total; }
  function endSession() { if (session && session.timer) clearInterval(session.timer); session = null; speechSynthesis && speechSynthesis.cancel(); go('study'); }
  document.addEventListener('keydown', e => {
    if (!$('#modal').classList.contains('hidden')) { if (e.key === 'Escape') closeModal(); return; }
    if (!session) return;
    if (e.key === 'Escape') { e.preventDefault(); endSession(); return; }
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
  // Pregunta de opción múltiple. dir 'r' = japonés -> significado; 'p' = significado -> japonés
  function askChoice(v, dir, done) {
    const opts = shuffle([v].concat(distractors(v, 3, dir === 'r' ? 'es' : 'w')));
    const body = $('#s-body'), foot = $('#s-foot');
    body.innerHTML = dir === 'r'
      ? `<span class="tag dir">¿Qué significa?</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r && S.settings.showReading ? esc(v.r) : ''}</div>`
      : `<span class="tag dir">¿Cómo se dice?</span><div class="meaning">${esc(v.es)}</div>${typeName(v.t) ? `<span class="tag">${typeName(v.t)}</span>` : ''}`;
    foot.innerHTML = `<div class="choices">${opts.map((o, i) => `<button class="choice ${dir === 'p' ? 'jp' : ''}" data-i="${i}"><span class="num">${i + 1}</span>${esc(dir === 'r' ? o.es : o.w)}</button>`).join('')}</div>`;
    if (dir === 'r' && S.settings.autoAudio) say(v);
    let answered = false;
    const choose = i => {
      if (answered) return; answered = true;
      const ok = opts[i].id === v.id || (dir === 'r' ? opts[i].es === v.es : opts[i].w === v.w);
      const btns = foot.querySelectorAll('.choice');
      btns.forEach((b, j) => { if (opts[j] === v) b.classList.add('ok'); });
      if (!ok) btns[i].classList.add('no');
      body.innerHTML = `<div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r ? esc(v.r) : ''}</div><div class="meaning">${esc(v.es)}</div>`;
      if (dir === 'p' && S.settings.autoAudio) say(v);
      session.onKey = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); done(ok); } };
      setTimeout(() => { if (ok && session) done(ok); }, 700);
      if (!ok) foot.insertAdjacentHTML('beforeend', `<div class="hint" style="width:100%">Enter para seguir</div>`);
      answered = true;
    };
    let fired = false; const once = f => (...a) => { if (!fired) { fired = true; f(...a); } };
    done = once(done);
    foot.querySelectorAll('.choice').forEach(b => b.onclick = () => choose(+b.dataset.i));
    session.onKey = e => { const n = +e.key; if (n >= 1 && n <= 4) choose(n - 1); };
  }
  // Pregunta escrita: significado -> japonés (romaji se convierte en kana)
  function askTyping(v, done, opts = {}) {
    const body = $('#s-body'), foot = $('#s-foot');
    body.innerHTML = `<span class="tag dir">Escribe en japonés</span><div class="meaning">${esc(v.es)}</div>${typeName(v.t) ? `<span class="tag">${typeName(v.t)}</span>` : ''}
      <input class="answer-in" id="ans" autocomplete="off" spellcheck="false" placeholder="escribe en romaji…"><div class="verdict" id="verdict"></div><div class="reading" id="reveal"></div>`;
    foot.innerHTML = opts.footer || `<span class="hint">Enter para comprobar · Tab = no sé</span>`;
    const inp = $('#ans'); kanaInput(inp); inp.focus();
    let checked = false;
    const check = giveUp => {
      if (checked) return; checked = true;
      finalKana(inp);
      const ok = !giveUp && matches(inp.value, v);
      inp.classList.add(ok ? 'ok' : 'no'); inp.disabled = true;
      $('#verdict').className = 'verdict ' + (ok ? 'ok' : 'no'); $('#verdict').textContent = ok ? '¡Correcto!' : giveUp ? 'Respuesta:' : 'No exactamente. Respuesta:';
      $('#reveal').innerHTML = `<span class="word ${sizeCls(v.w)}" style="font-size:44px">${esc(v.w)}</span>${v.w !== v.r ? '<br>' + esc(v.r) : ''}`;
      if (S.settings.autoAudio) say(v);
      done(ok, inp.value);
    };
    session.onKey = e => {
      if (e.key === 'Enter' && !checked) { e.preventDefault(); check(false); }
      else if (e.key === 'Tab' && !checked) { e.preventDefault(); check(true); }
    };
    return { check };
  }
  function summary(title, lines, again) {
    session.onKey = e => { if (e.key === 'Enter') { e.preventDefault(); again ? again() : endSession(); } };
    $('#s-body').innerHTML = `<div class="summary"><div class="big">${esc(title)}</div>${lines.map(l => `<div class="muted">${l}</div>`).join('')}</div>`;
    $('#s-foot').innerHTML = `${again ? `<button class="btn" id="s-again">Otra ronda<kbd>Enter</kbd></button>` : ''}<button class="btn ${again ? '' : 'primary'}" id="s-done">Volver${again ? '' : '<kbd>Enter</kbd>'}</button>`;
    $('#s-done').onclick = () => endSession(); if (again) $('#s-again').onclick = again;
  }
  // Botón para agregar la palabra actual a una lista
  function listButton(v) {
    return `<div style="position:relative"><button class="btn small ghost" id="addlist">+ Lista<kbd>L</kbd></button></div>`;
  }
  function bindListButton(v) {
    const b = $('#addlist'); if (!b) return;
    const open = () => {
      const old = document.querySelector('.pop'); if (old) { old.remove(); return; }
      const pop = document.createElement('div'); pop.className = 'pop';
      pop.innerHTML = S.lists.map(l => `<button data-l="${l.id}">${l.items.includes(v.id) ? '✓ ' : ''}${esc(l.name)}</button>`).join('') + `<button data-l="new">+ Nueva lista…</button>`;
      b.parentNode.appendChild(pop);
      pop.querySelectorAll('button').forEach(x => x.onclick = () => {
        let l;
        if (x.dataset.l === 'new') { const name = prompt('Nombre de la lista'); if (!name) return; l = newList(name); }
        else l = S.lists.find(l => l.id == x.dataset.l);
        if (!l.items.includes(v.id)) { l.items.push(v.id); toast('Agregada a «' + l.name + '»'); } else { l.items = l.items.filter(i => i !== v.id); toast('Quitada de «' + l.name + '»'); }
        S.settings.lastList = l.id; save(); pop.remove();
      });
    };
    b.onclick = open; return open;
  }
  function newList(name) { const l = { id: S.nextListId++, name: name.trim().slice(0, 40), items: [] }; S.lists.push(l); save(); return l; }

  // ---------- Repaso (SRS) ----------
  function startReview() {
    const keys = shuffle(dueKeys()).sort((a, b) => (S.cards[a].st === 'relearn') - (S.cards[b].st === 'relearn'));
    session = { queue: keys, done: 0, total: keys.length, again: 0, start: Date.now() };
    sessionShell('Repaso'); nextReview();
  }
  function nextReview() {
    const s = session; if (!s) return;
    setProgress(s.done, s.total, s.done + ' / ' + s.total + (s.queue.length > s.total - s.done ? ' (+' + (s.queue.length - (s.total - s.done)) + ')' : ''));
    if (!s.queue.length) { renderStreak(); return summary('お疲れ様！', [`${s.done} repasos · ${s.again} para repetir`, `${Math.round((Date.now() - s.start) / 60000)} min`]); }
    const key = s.queue[0], [idStr, dir] = key.split(':'), v = BY.get(+idStr);
    if (!v) { s.queue.shift(); delete S.cards[key]; return nextReview(); }
    const card = S.cards[key];
    const grade = g => {
      S.cards[key] = FSRS.review(card, g); countAnswer();
      s.queue.shift();
      if (g === 1) { s.again++; s.queue.splice(Math.min(s.queue.length, 4), 0, key); }
      else s.done++;
      if (g === 1 && S.cards[key].lapses === 3) toast('«' + v.w + '» pasó a Difíciles');
      nextReview();
    };
    const prev = FSRS.preview(card);
    const gradeBar = sug => `<div class="grades">${['Otra vez', 'Difícil', 'Bien', 'Fácil'].map((n, i) => `<button class="grade g${i + 1} ${sug === i + 1 ? 'sug' : ''}" data-g="${i + 1}">${n}<small>${prev[i]} · ${i + 1}</small></button>`).join('')}</div>`;
    const tools = `<div class="tools"><button class="btn small ghost" id="audio">🔊<kbd>A</kbd></button><a class="btn small ghost" href="${jisho(v)}" target="_blank" rel="noopener">Jisho</a>${listButton(v)}</div>`;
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
      $('#s-body').innerHTML = `<span class="tag dir">Reconocer</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${showR ? esc(v.r) : ''}</div><div class="meaning"></div>`;
      $('#s-foot').innerHTML = `<button class="btn primary" id="flip">Mostrar respuesta<kbd>Espacio</kbd></button>`;
      if (S.settings.autoAudio) say(v);
      const flip = () => {
        $('#s-body').innerHTML = `<span class="tag dir">Reconocer</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r ? esc(v.r) : ''}</div><div class="meaning">${esc(v.es)}</div>${S.settings.showEn ? `<div class="en">${esc(v.en)}</div>` : ''}${typeName(v.t) ? `<span class="tag">${typeName(v.t)}</span>` : ''}`;
        bindGrades(0);
      };
      $('#flip').onclick = flip;
      session.onKey = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } };
    } else {
      askTyping(v, ok => { bindGrades(ok ? 3 : 1); $('#s-foot').insertAdjacentHTML('beforeend', `<div class="hint" style="width:100%">Enter acepta la sugerencia · puedes corregirla con 1–4</div>`); });
    }
  }

  // ---------- Aprender (lotes de palabras nuevas) ----------
  function startLearn() {
    const pool = newPool(S.settings.src);
    if (!pool.length) return toast('Ya aprendiste todas las palabras de esta fuente.');
    const items = pool.slice(0, S.settings.newPer);
    session = { items, i: 0, phase: 'present', quiz: [], errors: {}, known: new Set(), steps: {} };
    sessionShell('Aprender'); presentNext();
  }
  function presentNext() {
    const s = session; if (!s) return;
    if (s.i >= s.items.length) return startQuiz();
    const v = s.items[s.i];
    setProgress(s.i, s.items.length, 'Nueva ' + (s.i + 1) + ' / ' + s.items.length);
    $('#s-body').innerHTML = `<span class="tag dir">Palabra nueva · ${esc(v.lv)}</span><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r ? esc(v.r) : ''}</div><div class="meaning">${esc(v.es)}</div>${S.settings.showEn ? `<div class="en">${esc(v.en)}</div>` : ''}${typeName(v.t) ? `<span class="tag">${typeName(v.t)}</span>` : ''}`;
    $('#s-foot').innerHTML = `<button class="btn ghost" id="known">Ya la sé<kbd>K</kbd></button><button class="btn primary" id="next">Siguiente<kbd>Enter</kbd></button><button class="btn small ghost" id="audio">🔊<kbd>A</kbd></button><a class="btn small ghost" href="${jisho(v)}" target="_blank" rel="noopener">Jisho</a>${listButton(v)}`;
    say(v);
    const next = () => { s.i++; presentNext(); };
    const known = () => { s.known.add(v.id); next(); };
    $('#next').onclick = next; $('#known').onclick = known; $('#audio').onclick = () => say(v); const openList = bindListButton(v);
    session.onKey = e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); }
      const k = e.key.toLowerCase(); if (k === 'k') known(); if (k === 'a') say(v); if (k === 'l') openList();
    };
  }
  // Cada palabra pasa por 3 pasos: elegir significado, elegir palabra, escribirla.
  function startQuiz() {
    const s = session;
    s.items.filter(v => s.known.has(v.id)).forEach(v => schedule(v, 4));
    const rest = s.items.filter(v => !s.known.has(v.id));
    if (!rest.length) return finishLearn();
    s.quiz = shuffle(rest.map(v => v.id)); rest.forEach(v => { s.steps[v.id] = 0; s.errors[v.id] = 0; });
    s.totalSteps = rest.length * 3; quizNext();
  }
  function quizNext() {
    const s = session; if (!s) return;
    const doneSteps = Object.values(s.steps).reduce((a, b) => a + b, 0);
    setProgress(doneSteps, s.totalSteps, 'Práctica ' + Math.round(doneSteps / s.totalSteps * 100) + '%');
    if (!s.quiz.length) return finishLearn();
    const id = s.quiz.shift(), v = BY.get(id), step = s.steps[id];
    const after = ok => {
      countAnswer();
      if (ok) { s.steps[id]++; if (s.steps[id] < 3) s.quiz.splice(Math.min(s.quiz.length, 2 + (Math.random() * 3 | 0)), 0, id); }
      else { s.errors[id]++; s.steps[id] = Math.max(0, s.steps[id] - 1); s.quiz.splice(Math.min(s.quiz.length, 2), 0, id); }
    };
    if (step === 0) askChoice(v, 'r', ok => { after(ok); quizNext(); });
    else if (step === 1) askChoice(v, 'p', ok => { after(ok); quizNext(); });
    else askTyping(v, ok => {
      after(ok);
      $('#s-foot').innerHTML = `<button class="btn primary" id="go">Seguir<kbd>Enter</kbd></button>`;
      $('#go').onclick = quizNext; session.onKey = e => { if (e.key === 'Enter') { e.preventDefault(); quizNext(); } };
    });
  }
  function schedule(v, g) { const now = Date.now(); S.cards[v.id + ':r'] = FSRS.review(null, g, now); S.cards[v.id + ':p'] = FSRS.review(null, g, now); }
  function finishLearn() {
    const s = session;
    s.items.filter(v => !s.known.has(v.id)).forEach(v => schedule(v, s.errors[v.id] ? 2 : 3));
    save(); renderStreak();
    const perfect = s.items.filter(v => !s.known.has(v.id) && !s.errors[v.id]).length;
    summary('よくできました！', [`${s.items.length} palabras nuevas en tu repaso`, `${perfect} sin errores · ${s.known.size} que ya sabías`, 'Volverán en tus repasos de los próximos días.'],
      newPool(S.settings.src).length ? startLearn : null);
  }

  // ---------- Práctica libre (listas, no afecta el SRS) ----------
  function systemLists() {
    const learnedToday = VOC.filter(v => { const c = S.cards[v.id + ':r']; return c && c.reps <= 1 && dayKey(c.last) === dayKey(); });
    const hard = VOC.filter(v => isHard(v.id));
    const recent = VOC.filter(v => cardsOf(v.id).some(c => c.st === 'relearn' || (c.lapses && Date.now() - c.last < 7 * FSRS.DAY)));
    return [
      { id: 'hard', name: 'Difíciles (automática)', items: hard.map(v => v.id) },
      { id: 'recent', name: 'Fallos de esta semana', items: recent.map(v => v.id) },
      { id: 'today', name: 'Aprendidas hoy', items: learnedToday.map(v => v.id) },
      { id: 'learned', name: 'Todas las aprendidas', items: VOC.filter(v => isLearned(v.id)).map(v => v.id) }
    ];
  }
  const allLists = () => systemLists().concat(S.lists);
  function freeDialog(preset) {
    const set = S.settings, chosen = new Set(preset ? [preset] : set.freeLists);
    const ls = allLists();
    openModal(`<h2>Práctica libre</h2><div class="muted" style="font-size:13px">Elige una o varias listas. Las respuestas cuentan para tu racha pero no cambian tu calendario de repasos.</div>
      <div class="checks">${ls.map(l => `<label><input type="checkbox" value="${l.id}" ${chosen.has(String(l.id)) || chosen.has(l.id) ? 'checked' : ''} ${l.items.length ? '' : 'disabled'}> ${esc(l.name)} <span class="muted">${l.items.length}</span></label>`).join('')}</div>
      <div class="field">Tipo de pregunta<select id="fm"><option value="mix">Mixto</option><option value="r">Reconocer (japonés → significado)</option><option value="p">Escribir (significado → japonés)</option></select></div>
      <div class="modal-actions"><button class="btn" id="cx">Cancelar</button><button class="btn primary" id="ok">Empezar</button></div>`, box => {
      box.querySelector('#fm').value = set.freeMode;
      box.querySelector('#cx').onclick = closeModal;
      box.querySelector('#ok').onclick = () => {
        const ids = [...box.querySelectorAll('input:checked')].map(i => i.value);
        set.freeLists = ids; set.freeMode = box.querySelector('#fm').value; save();
        const items = new Set(); ls.filter(l => ids.includes(String(l.id))).forEach(l => l.items.forEach(i => items.add(i)));
        if (!items.size) return toast('Esas listas están vacías.');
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
    if (!s.queue.length) return summary('おしまい！', [`${s.total} palabras · ${s.wrong} errores`], () => startFree(s.ids));
    const id = s.queue.shift(), v = BY.get(id); if (!v) return freeNext();
    const mode = S.settings.freeMode === 'mix' ? pick(['r', 'r', 'p']) : S.settings.freeMode;
    const after = ok => { countAnswer(); if (ok) s.done++; else { s.wrong++; s.queue.splice(Math.min(s.queue.length, 3), 0, id); } };
    if (mode === 'r') askChoice(v, 'r', ok => { after(ok); freeNext(); });
    else askTyping(v, ok => {
      after(ok);
      $('#s-foot').innerHTML = `<button class="btn primary" id="go">Seguir<kbd>Enter</kbd></button>${listButton(v)}`;
      const openList = bindListButton(v);
      $('#go').onclick = freeNext; session.onKey = e => { if (e.key === 'Enter') { e.preventDefault(); freeNext(); } if (e.key.toLowerCase() === 'l') openList(); };
    });
  }

  // ---------- Conjugación ----------
  function conjDialog() {
    const set = S.settings, st = S.conjStats;
    const fmt = f => { const x = st[f.id]; return x && x.n ? ` <span class="muted">${Math.round(x.ok / x.n * 100)}%</span>` : ''; };
    openModal(`<h2>Conjugación</h2>
      <div class="muted" style="font-size:13px">Verbos</div><div class="checks">${Conj.FORMS.filter(f => f.kind === 'v').map(f => `<label><input type="checkbox" value="${f.id}" ${set.conjForms.includes(f.id) ? 'checked' : ''}> <span>${f.label} <span class="jp muted">${f.ex}</span>${fmt(f)}</span></label>`).join('')}</div>
      <div class="muted" style="font-size:13px">Adjetivos</div><div class="checks">${Conj.FORMS.filter(f => f.kind === 'a').map(f => `<label><input type="checkbox" value="${f.id}" ${set.conjForms.includes(f.id) ? 'checked' : ''}> <span>${f.label}${fmt(f)}</span></label>`).join('')}</div>
      <div class="field">Palabras<select id="cp"><option value="learned">Solo las que ya aprendí</option><option value="N5">Todas las N5</option><option value="ALL">N5 + N4</option></select></div>
      <div class="modal-actions"><button class="btn" id="cx">Cancelar</button><button class="btn primary" id="ok">Empezar (20)</button></div>`, box => {
      box.querySelector('#cp').value = set.conjPool;
      box.querySelector('#cx').onclick = closeModal;
      box.querySelector('#ok').onclick = () => {
        set.conjForms = [...box.querySelectorAll('input:checked')].map(i => i.value); set.conjPool = box.querySelector('#cp').value; save();
        if (!set.conjForms.length) return toast('Elige al menos una forma.');
        closeModal(); startConj();
      };
    });
  }
  function conjPool() {
    const set = S.settings, kinds = new Set(set.conjForms.map(id => Conj.FORMS.find(f => f.id === id).kind));
    let base = set.conjPool === 'learned' ? VOC.filter(v => isLearned(v.id)) : set.conjPool === 'N5' ? window.VOCAB.filter(v => v.lv === 'N5') : window.VOCAB;
    base = base.filter(v => v.t && !['v5r-i', 'v5aru'].includes(v.t) && kinds.has(Conj.kindOf(v.t)) && !/[～〜]/.test(v.w));
    return base;
  }
  function startConj() {
    let pool = conjPool();
    if (pool.length < 4) { toast('Aún tienes pocas palabras aprendidas para esas formas; esta ronda usa las N5.'); const old = S.settings.conjPool; S.settings.conjPool = 'N5'; pool = conjPool(); S.settings.conjPool = old; }
    session = { pool, n: 0, total: 20, ok: 0, misses: [] };
    sessionShell('Conjugación'); conjNext();
  }
  function conjNext() {
    const s = session; if (!s) return;
    setProgress(s.n, s.total);
    if (s.n >= s.total) return summary(s.ok + ' / ' + s.total, s.misses.slice(0, 6).map(m => `<span class="jp">${esc(m)}</span>`), startConj);
    // Prioriza las formas con peor precisión
    const forms = S.settings.conjForms.map(id => Conj.FORMS.find(f => f.id === id));
    const weight = f => { const x = S.conjStats[f.id]; return x && x.n >= 4 ? 1.5 - x.ok / x.n : 1; };
    let v, f, c, tries = 0;
    do {
      v = pick(s.pool); const fs = forms.filter(f => f.kind === Conj.kindOf(v.t)); if (!fs.length) continue;
      const tot = fs.reduce((a, f) => a + weight(f), 0); let r = Math.random() * tot; f = fs.find(f => (r -= weight(f)) <= 0) || fs[0];
      c = Conj.conjugate(v, f.id);
    } while (!c && ++tries < 50);
    if (!c) return summary('Sin palabras', ['No encontré palabras para esas formas.']);
    const base = v.t === 'vs' ? v.w + 'する' : v.w, baseR = v.t === 'vs' ? v.r + 'する' : v.r;
    $('#s-body').innerHTML = `<span class="tag">${typeName(v.t)}</span><div class="word ${sizeCls(base)}">${esc(base)}</div><div class="reading" style="font-size:20px">${base !== baseR ? esc(baseR) : ''} <span class="muted" style="font-family:var(--ui)">· ${esc(v.es)}</span></div>
      <div class="prompt-label" style="margin-top:6px">→ ${esc(f.label)} <span class="jp">${esc(f.ex)}</span></div>
      <input class="answer-in" id="ans" autocomplete="off" spellcheck="false" placeholder="escribe en romaji…"><div class="verdict" id="verdict"></div><div class="reading" id="reveal"></div>`;
    $('#s-foot').innerHTML = `<span class="hint">Enter para comprobar · Tab = no sé</span>`;
    const inp = $('#ans'); kanaInput(inp); inp.focus();
    let checked = false;
    const check = giveUp => {
      if (checked) return; checked = true; finalKana(inp);
      const a = Kana.norm(inp.value), ok = !giveUp && (a === Kana.norm(c.kana) || a === Kana.norm(c.kanji));
      const stt = S.conjStats[f.id] = S.conjStats[f.id] || { ok: 0, n: 0 }; stt.n++; if (ok) { stt.ok++; s.ok++; } else s.misses.push(`${base} → ${c.kanji} (${f.label})`);
      s.n++; countAnswer();
      inp.classList.add(ok ? 'ok' : 'no'); inp.disabled = true;
      $('#verdict').className = 'verdict ' + (ok ? 'ok' : 'no'); $('#verdict').textContent = ok ? '¡Correcto!' : 'Respuesta:';
      $('#reveal').innerHTML = `${esc(c.kanji)}${c.kanji !== c.kana ? ' <span class="muted">(' + esc(c.kana) + ')</span>' : ''}`;
      if (S.settings.autoAudio) speak(c.kana);
      $('#s-foot').innerHTML = `<button class="btn primary" id="go">Seguir<kbd>Enter</kbd></button>`; $('#go').onclick = conjNext;
      setTimeout(() => { session.onKey = e => { if (e.key === 'Enter') { e.preventDefault(); conjNext(); } }; }, 0);
    };
    session.onKey = e => { if (e.key === 'Enter' && !checked) { e.preventDefault(); check(false); } else if (e.key === 'Tab' && !checked) { e.preventDefault(); check(true); } };
  }

  // ---------- Kana rápido ----------
  function kanaDialog() {
    openModal(`<h2>Kana rápido</h2><div class="muted" style="font-size:13px">60 segundos. Lee la palabra y escríbela en romaji; pasa sola cuando aciertas. Tab salta.</div>
      <div class="field">Escritura<select id="km"><option value="mix">Mixto</option><option value="hira">Hiragana</option><option value="kata">Katakana</option></select></div>
      <div class="modal-actions"><button class="btn" id="cx">Cancelar</button><button class="btn primary" id="ok">Empezar</button></div>`, box => {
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
    $('#s-body').innerHTML = `<div class="word ${sizeCls(w)}">${esc(w)}</div><input class="answer-in" id="ans" autocomplete="off" spellcheck="false" placeholder="${s.started ? '' : 'empieza a escribir…'}"><div class="verdict">${s.ok} palabras</div>`;
    $('#s-foot').innerHTML = `<span class="hint">Tab = saltar · Esc = salir</span>`;
    const inp = $('#ans'); inp.focus();
    inp.addEventListener('input', () => {
      if (!s.started) { s.started = true; s.timer = setInterval(kanaTick, 1000); }
      let k = Kana.toKana(inp.value, false); if (kata) k = Kana.toKata(k);
      if (k !== inp.value) inp.value = k;
      if (Kana.norm(Kana.toKana(inp.value, true)) === Kana.norm(w)) { s.ok++; s.chars += w.length; s.i++; kanaShow(); }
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
      summary(s.ok + ' palabras', [`${s.chars} kana por minuto${rec ? ' · ¡nuevo récord!' : ' · récord: ' + best}`].concat(s.skipped.slice(0, 5).map(w => `<span class="jp">${esc(w)}</span> = ${esc(Kana.toRomaji(w))}`)), startKana);
    }
  }

  // ---------- Listas ----------
  let curList = 'hard';
  function renderLists() {
    const ls = allLists(), sys = systemLists();
    let L = ls.find(l => String(l.id) === String(curList)) || ls[0]; curList = L.id;
    const custom = typeof L.id === 'number';
    app.innerHTML = `<div class="wrap"><div class="lists">
      <div class="list-nav">${sys.map(l => navBtn(l)).join('')}<div style="height:10px"></div>
        <div class="muted" style="font-size:12px;padding:0 12px;text-transform:uppercase;letter-spacing:.8px">Mis listas</div>
        ${S.lists.map(l => navBtn(l)).join('') || '<div class="muted" style="padding:8px 12px;font-size:13px">Aún no tienes listas.</div>'}
        <button id="newlist" style="color:var(--accent2)">+ Nueva lista</button></div>
      <div class="list-main">
        <div class="list-head"><h2>${esc(L.name)} <span class="muted" style="font-size:14px">${L.items.length}</span></h2>
          ${custom ? `<button class="btn small ghost" id="ren">Renombrar</button><button class="btn small ghost" id="del">Borrar</button><button class="btn small" id="learnL">Aprender nuevas de aquí</button>` : ''}
          <button class="btn small primary" id="prac" ${L.items.length ? '' : 'disabled'}>Practicar</button></div>
        ${custom ? `<div class="search"><input id="q" placeholder="Buscar para agregar: kanji, kana, romaji o español…" autocomplete="off"><div class="results hidden" id="res"></div></div>` : ''}
        <div class="table">${L.items.length ? L.items.map(id => BY.get(id)).filter(Boolean).map(v => row(v, custom ? '×' : '')).join('') : `<div class="muted" style="padding:20px">${custom ? 'Busca palabras arriba para agregarlas, o usa «+ Lista» mientras estudias.' : 'Esta lista se llena sola mientras estudias.'}</div>`}</div>
      </div></div></div>`;
    app.querySelectorAll('[data-list]').forEach(b => b.onclick = () => { curList = isNaN(+b.dataset.list) ? b.dataset.list : +b.dataset.list; renderLists(); });
    $('#newlist').onclick = () => { const n = prompt('Nombre de la lista'); if (n && n.trim()) { curList = newList(n).id; renderLists(); } };
    $('#prac').onclick = () => freeDialog(String(L.id));
    app.querySelectorAll('.row [data-rm]').forEach(b => b.onclick = () => { L.items = L.items.filter(i => i !== +b.dataset.rm); save(); renderLists(); });
    app.querySelectorAll('.row [data-say]').forEach(b => b.onclick = () => say(BY.get(+b.dataset.say)));
    if (!custom) return;
    $('#ren').onclick = () => { const n = prompt('Nuevo nombre', L.name); if (n && n.trim()) { L.name = n.trim().slice(0, 40); save(); renderLists(); } };
    $('#del').onclick = () => { if (confirm('¿Borrar la lista «' + L.name + '»? Las palabras y tu progreso no se borran.')) { S.lists = S.lists.filter(x => x !== L); if (S.settings.src === 'L' + L.id) S.settings.src = 'N5'; save(); curList = 'hard'; renderLists(); } };
    $('#learnL').onclick = () => { S.settings.src = 'L' + L.id; save(); go('study'); startLearn(); };
    const q = $('#q'), res = $('#res');
    q.addEventListener('input', () => {
      const t = q.value.trim(); if (!t) { res.classList.add('hidden'); return; }
      const hits = search(t).slice(0, 40);
      res.innerHTML = hits.map(v => row(v, L.items.includes(v.id) ? '✓' : '+')).join('') +
        `<div class="row" style="grid-template-columns:1fr"><button class="btn small ghost" id="mk">+ Crear palabra propia «${esc(t)}»</button></div>`;
      res.classList.remove('hidden');
      res.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const id = +b.dataset.add; if (!L.items.includes(id)) { L.items.push(id); save(); } b.textContent = '✓'; refreshTable(); });
      $('#mk').onclick = () => customWordDialog(t, v => { L.items.push(v.id); save(); renderLists(); });
    });
    q.addEventListener('keydown', e => { if (e.key === 'Escape') { q.value = ''; res.classList.add('hidden'); } });
    document.addEventListener('mousedown', function off(e) { if (!res.isConnected) return document.removeEventListener('mousedown', off); if (!e.target.closest('.search')) res.classList.add('hidden'); });
    function refreshTable() { app.querySelector('.table').innerHTML = L.items.map(id => BY.get(id)).filter(Boolean).map(v => row(v, '×')).join(''); app.querySelector('.list-head h2 span').textContent = L.items.length; app.querySelectorAll('.table [data-rm]').forEach(b => b.onclick = () => { L.items = L.items.filter(i => i !== +b.dataset.rm); save(); refreshTable(); }); }
  }
  function navBtn(l) { return `<button data-list="${l.id}" class="${String(l.id) === String(curList) ? 'on' : ''}">${esc(l.name)}<span>${l.items.length}</span></button>`; }
  function status(v) {
    if (!isLearned(v.id)) return '<span class="pill new">nueva</span>';
    if (isHard(v.id)) return '<span class="pill hard">difícil</span>';
    const r = Math.round(FSRS.retrievability(S.cards[v.id + ':r']) * 100); return `<span class="pill lrn">aprendida · ${r}%</span>`;
  }
  function row(v, act) {
    const btn = act === '×' ? `<button class="icon" data-rm="${v.id}" title="Quitar">×</button>` : act === '+' ? `<button class="icon" data-add="${v.id}" title="Agregar" style="color:var(--accent2)">+</button>` : act === '✓' ? '<span class="muted">✓</span>' : `<button class="icon" data-say="${v.id}" title="Escuchar">🔊</button>`;
    return `<div class="row"><span class="w">${esc(v.w)}</span><span class="r">${v.w !== v.r ? esc(v.r) : ''}</span><span>${esc(v.es)}</span>${status(v)}${btn}</div>`;
  }
  function search(t) {
    const low = t.toLowerCase(), kana = /^[a-z' -]+$/i.test(t) ? Kana.norm(Kana.toKana(low, true)) : Kana.norm(t);
    const sc = v => {
      if (v.w === t || Kana.norm(v.r) === kana) return 0;
      if (v.w.includes(t) || (kana && Kana.norm(v.r).startsWith(kana))) return 1;
      if (new RegExp('(^|[ ,;(])' + low.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(v.es.toLowerCase())) return 2;
      if (v.es.toLowerCase().includes(low)) return 3;
      if (v.en.toLowerCase().includes(low)) return 4;
      return 9;
    };
    return VOC.map(v => [sc(v), v]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  function customWordDialog(seed, onDone) {
    const isJp = !/^[a-z' -]+$/i.test(seed);
    openModal(`<h2>Palabra propia</h2><div class="muted" style="font-size:13px">Para palabras de Duolingo u otras fuentes que no estén en la lista N5–N4.</div>
      <div class="field">Japonés (kanji o kana)<input id="cw" value="${isJp ? esc(seed) : ''}" placeholder="例: 天ぷら"></div>
      <div class="field">Lectura (romaji o kana)<input id="cr" class="jp" placeholder="tenpura"></div>
      <div class="field">Significado<input id="ce" value="${isJp ? '' : esc(seed)}" placeholder="tempura"></div>
      <div class="field">Tipo<select id="ct"><option value="">Otro / sustantivo</option><option value="v1">Verbo ichidan (る)</option><option value="v5">Verbo godan (う)</option><option value="vs">Sustantivo + する</option><option value="adj-i">Adjetivo い</option><option value="adj-na">Adjetivo な</option></select></div>
      <div class="modal-actions"><button class="btn" id="cx">Cancelar</button><button class="btn primary" id="ok">Crear</button></div>`, box => {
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
    const d = new Date(), seed = d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
    const pool = window.VOCAB.filter(v => v.w.length > 1 && !/[～〜]/.test(v.w)), v = pool[(seed * 7919) % pool.length];
    app.innerHTML = `<div class="wrap"><div class="disc">
      <div class="side">
        <div class="panel wotd"><h3>Palabra del día</h3><div class="word ${sizeCls(v.w)}">${esc(v.w)}</div><div class="reading">${v.w !== v.r ? esc(v.r) : ''}</div><div class="meaning" style="font-size:19px">${esc(v.es)}</div>
          <div class="tools" style="justify-content:flex-start;margin-top:10px"><button class="btn small" id="wsay">🔊 Escuchar</button><button class="btn small" id="wadd">+ Lista</button></div></div>
        <div class="panel"><h3>Buscar una palabra en…</h3><input id="lq" placeholder="palabra en japonés o romaji" style="width:100%"><div class="lookup">${window.LOOKUPS.map((l, i) => `<button class="btn small" data-lk="${i}">${esc(l.n)}</button>`).join('')}</div></div>
      </div>
      <div class="link-groups">${window.LINKS.map(g => `<div class="panel"><h3>${esc(g.group)}</h3>${g.items.map(l => `<a href="${l.u}" target="_blank" rel="noopener">${esc(l.n)}<small>${esc(l.d)}</small></a>`).join('')}</div>`).join('')}</div>
    </div></div>`;
    $('#wsay').onclick = () => say(v);
    $('#wadd').onclick = () => addToListPrompt(v);
    const lq = $('#lq'); kanaInput(lq);
    app.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => { const q = finalKana(lq) || v.w; window.open(window.LOOKUPS[+b.dataset.lk].u.replace('{q}', encodeURIComponent(q)), '_blank', 'noopener'); });
  }
  function addToListPrompt(v) {
    openModal(`<h2>Agregar «${esc(v.w)}» a…</h2><div class="list-nav">${S.lists.map(l => `<button data-l="${l.id}">${esc(l.name)}<span>${l.items.includes(v.id) ? '✓' : l.items.length}</span></button>`).join('')}<button data-l="new" style="color:var(--accent2)">+ Nueva lista…</button></div>`, box => {
      box.querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
        let l = b.dataset.l === 'new' ? (() => { const n = prompt('Nombre de la lista'); return n && newList(n); })() : S.lists.find(x => x.id == b.dataset.l);
        if (!l) return; if (!l.items.includes(v.id)) l.items.push(v.id); save(); closeModal(); toast('Agregada a «' + l.name + '»');
      });
    });
  }

  // ---------- Ajustes, copia de seguridad ----------
  function openSettings() {
    const s = S.settings;
    openModal(`<h2>Ajustes</h2>
      <div class="field">Palabras nuevas por lote<span><input type="range" id="np" min="5" max="15" value="${s.newPer}"> <b id="npv">${s.newPer}</b></span></div>
      <div class="field">Meta diaria (respuestas)<select id="goal">${[10, 20, 30, 50, 80].map(n => `<option ${n == s.goal ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="field">Retención objetivo<select id="ret"><option value="0.85">85 % (menos repasos)</option><option value="0.9">90 % (recomendado)</option><option value="0.95">95 % (más repasos)</option></select></div>
      <div class="field">Mostrar lectura en el frente<input type="checkbox" id="sr" ${s.showReading ? 'checked' : ''}></div>
      <div class="field">Mostrar significado en inglés<input type="checkbox" id="se" ${s.showEn ? 'checked' : ''}></div>
      <div class="field">Audio automático<input type="checkbox" id="au" ${s.autoAudio ? 'checked' : ''}></div>
      <div class="field">Tema<select id="th"><option value="dark">Oscuro</option><option value="light">Claro</option></select></div>
      <div class="field">Copia de seguridad<span><button class="btn small" id="ex">Descargar</button> <button class="btn small" id="im">Importar…</button></span></div>
      <div class="field">Borrar todo el progreso<button class="btn small" id="rs" style="color:var(--bad)">Reiniciar</button></div>
      <div class="hint" style="margin-top:10px">Atajos: 1–4 calificar o elegir · Espacio voltear · Enter seguir · A audio · L agregar a lista · Esc salir</div>
      <div class="modal-actions"><button class="btn primary" id="ok">Listo</button></div>`, box => {
      const g = id => box.querySelector(id);
      g('#ret').value = String(s.retention); g('#th').value = s.theme;
      g('#np').oninput = () => g('#npv').textContent = g('#np').value;
      g('#ex').onclick = exportData; g('#im').onclick = importData;
      g('#rs').onclick = () => { if (confirm('¿Borrar TODO tu progreso, listas y racha? Esto no se puede deshacer (salvo que tengas una copia).')) { localStorage.removeItem(KEY); S = structuredClone(DEFAULTS); rebuildVocab(); save(true); closeModal(); applyTheme(); renderStreak(); go('study'); } };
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
    setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Copia descargada');
    if (!session && tab === 'study') renderHome();
  }
  function importData() {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = () => {
      const f = inp.files[0]; if (!f) return;
      f.text().then(t => {
        const d = JSON.parse(t); if (!d || !d.v || !d.cards) throw new Error('archivo no válido');
        if (!confirm('Esto reemplaza tu progreso actual con el de la copia. ¿Seguir?')) return;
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
