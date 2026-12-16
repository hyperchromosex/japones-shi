// FSRS-5 (Free Spaced Repetition Scheduler), el algoritmo por defecto de Anki.
// Calificaciones: 1 = Otra vez, 2 = Difícil, 3 = Bien, 4 = Fácil.
(function () {
  const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
    1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  const DECAY = -0.5, FACTOR = 19 / 81, DAY = 86400000;
  let RETENTION = 0.9, MAX_IVL = 3650;
  const clampD = d => Math.min(10, Math.max(1, d));
  const initS = g => W[g - 1];
  const initD = g => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1);
  const retr = (t, s) => Math.pow(1 + FACTOR * t / s, DECAY);
  const ivl = s => Math.min(MAX_IVL, Math.max(1, Math.round(s / FACTOR * (Math.pow(RETENTION, 1 / DECAY) - 1))));
  function nextD(d, g) {
    const dp = d - W[6] * (g - 3) * (10 - d) / 9;
    return clampD(W[7] * initD(4) + (1 - W[7]) * dp);
  }
  function recallS(d, s, r, g) {
    const hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
    return s * (Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy + 1);
  }
  function forgetS(d, s, r) {
    return Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
  }
  const shortS = (s, g) => s * Math.exp(W[17] * (g - 3 + W[18]));
  const fuzz = days => days < 3 ? days : Math.round(days * (0.95 + Math.random() * 0.1));

  // Devuelve una tarjeta nueva tras calificarla. card puede ser null (tarjeta nueva).
  // Si la respuesta es "Otra vez", la tarjeta vuelve en 10 minutos (paso de reaprendizaje).
  function review(card, g, now, noFuzz) {
    now = now || Date.now();
    const c = card ? { ...card } : { reps: 0, lapses: 0 };
    if (!card || !c.s) { c.s = initS(g); c.d = initD(g); }
    else {
      const elapsed = Math.max(0, (now - c.last) / DAY);
      if (elapsed < 1) { c.s = shortS(c.s, g); }
      else {
        const r = retr(elapsed, c.s);
        c.s = g === 1 ? forgetS(c.d, c.s, r) : recallS(c.d, c.s, r, g);
      }
      c.d = nextD(c.d, g);
    }
    c.reps++;
    if (g === 1) { if (card && card.s) c.lapses++; c.due = now + 10 * 60000; c.st = 'relearn'; }
    else {
      const days = noFuzz ? ivl(c.s) : fuzz(ivl(c.s));
      c.due = startOfDay(now) + days * DAY + 4 * 3600000; c.st = 'review';
    }
    c.last = now;
    return c;
  }
  function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  // Texto corto del intervalo que daría cada calificación
  function preview(card, now) {
    now = now || Date.now();
    return [1, 2, 3, 4].map(g => {
      if (g === 1) return '10 min';
      const c = review(card, g, now, true);
      const days = Math.round((c.due - startOfDay(now)) / DAY);
      return days < 30 ? days + ' d' : days < 365 ? (days / 30).toFixed(1).replace('.0', '') + ' m' : (days / 365).toFixed(1).replace('.0', '') + ' a';
    });
  }
  function setRetention(r) { RETENTION = r; }
  window.FSRS = { review, preview, retrievability: (c, now) => c && c.s ? retr(Math.max(0, ((now || Date.now()) - c.last) / DAY), c.s) : 0, setRetention, startOfDay, DAY };
})();
