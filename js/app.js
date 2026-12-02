/* Notenfinder — Noten lesen üben. Kein Build-Schritt, reines JavaScript. */
(() => {
  'use strict';

  const app = document.getElementById('app');
  const G = window.GLYPHS;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ───────── Speicher (nur auf diesem Gerät) ─────────
  const store = {
    get(k, d) { try { const v = localStorage.getItem('notenfinder:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('notenfinder:' + k, JSON.stringify(v)); } catch { /* privater Modus */ } },
  };
  const settings = Object.assign({ clef: 'both', accidentals: false, length: 20, labels: 'c', sound: true }, store.get('settings', {}));
  const best = store.get('best', {});
  const saveSettings = () => store.set('settings', settings);

  // ───────── Musiktheorie ─────────
  // Ein Ton: step 0–6 (C D E F G A H), oct (wissenschaftlich, C4 = eingestrichenes c), acc -1/0/+1, clef 'treble' | 'bass'
  const SEMI = [0, 2, 4, 5, 7, 9, 11];
  const DE = ['c', 'd', 'e', 'f', 'g', 'a', 'h'];
  const DE_SHARP = ['cis', 'dis', 'eis', 'fis', 'gis', 'ais', 'his'];
  const DE_FLAT = ['ces', 'des', 'es', 'fes', 'ges', 'as', 'b'];
  const EN = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const SHARP_OK = [0, 1, 3, 4, 5]; // cis dis fis gis ais
  const FLAT_OK = [1, 2, 4, 5, 6];  // des es ges as b
  const LOW = 36, HIGH = 84;        // Klaviatur C2 … C6
  const diat = (n) => n.oct * 7 + n.step;
  const midiOf = (n) => 12 * (n.oct + 1) + SEMI[n.step] + n.acc;
  const isBlack = (m) => [1, 3, 6, 8, 10].includes(m % 12);

  // Helmholtz-Schreibweise: C2 → C, C3 → c, C4 → c′, C5 → c″, C6 → c‴
  function helmholtz(base, oct) {
    if (oct <= 2) return base[0].toUpperCase() + base.slice(1);
    return base + ['', '′', '″', '‴', '⁗'][oct - 3];
  }
  function noteName(n) {
    const base = n.acc === 1 ? DE_SHARP[n.step] : n.acc === -1 ? DE_FLAT[n.step] : DE[n.step];
    return helmholtz(base, n.oct);
  }
  const sciName = (n) => EN[n.step] + (n.acc === 1 ? '♯' : n.acc === -1 ? '♭' : '') + n.oct;
  // Name einer gedrückten Taste (schwarze Tasten mit beiden Namen)
  function keyName(m) {
    const oct = Math.floor(m / 12) - 1, pc = m % 12;
    if (!isBlack(m)) return helmholtz(DE[SEMI.indexOf(pc)], oct);
    const step = SEMI.indexOf(pc - 1);
    return `${helmholtz(DE_SHARP[step], oct)} / ${helmholtz(DE_FLAT[step + 1], oct)}`;
  }

  // Tonvorrat: Violinschlüssel A3–C6, Bassschlüssel C2–E4 (je bis 2 Hilfslinien)
  function notePool() {
    const out = [];
    const add = (clef, from, to) => {
      for (let d = from; d <= to; d++) {
        const base = { clef, step: d % 7, oct: Math.floor(d / 7), acc: 0 };
        out.push(base);
        if (settings.accidentals) {
          if (SHARP_OK.includes(base.step)) out.push({ ...base, acc: 1 });
          if (FLAT_OK.includes(base.step)) out.push({ ...base, acc: -1 });
        }
      }
    };
    if (settings.clef !== 'bass') add('treble', 26, 42);
    if (settings.clef !== 'treble') add('bass', 14, 30);
    return out.filter((n) => midiOf(n) >= LOW && midiOf(n) <= HIGH);
  }
  function buildRound(n, from) {
    if (from) return shuffle(from.map((x) => ({ ...x })));
    const pool = notePool();
    const naturals = pool.filter((x) => x.acc === 0), accs = pool.filter((x) => x.acc !== 0);
    const list = [];
    while (list.length < n) {
      const src = accs.length && Math.random() < 0.4 ? accs : naturals;
      const pick = src[Math.floor(Math.random() * src.length)];
      const prev = list[list.length - 1];
      if (prev && midiOf(prev) === midiOf(pick)) continue; // nie zweimal dieselbe Taste hintereinander
      list.push(pick);
    }
    return list;
  }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // ───────── Notensatz (SVG) ─────────
  // Einheiten wie in der Schrift: 1 Zwischenraum = 250. y wächst nach unten.
  const SP = 250, HALF = 125;
  const TB = 1700;            // unterste Linie Violinsystem (e′)
  const BT = TB + 1250;       // oberste Linie Basssystem (a)
  const BB = BT + 1000;       // unterste Linie Basssystem (G)
  const RIGHT = 4300;         // rechter Rand des Systems
  const NX = 2700;            // Notenmitte x
  const yOf = (n) => n.clef === 'treble' ? TB - (diat(n) - 30) * HALF : BB - (diat(n) - 18) * HALF;

  function ledgerYs(n) {
    const d = diat(n), ys = [];
    if (n.clef === 'treble') {
      for (let l = 28; l >= d; l -= 2) ys.push(TB - (l - 30) * HALF);   // unter dem System
      for (let l = 40; l <= d; l += 2) ys.push(TB - (l - 30) * HALF);   // über dem System
    } else {
      for (let l = 28; l <= d; l += 2) ys.push(BB - (l - 18) * HALF);
      for (let l = 16; l >= d; l -= 2) ys.push(BB - (l - 18) * HALF);
    }
    return ys;
  }
  const glyph = (k, x, y, extra = '') => `<path transform="translate(${x} ${y}) scale(1 -1)" d="${G[k]}" ${extra}/>`;

  function staffSVG(n, state = '', mini = false) {
    let s = '';
    for (let i = 0; i < 5; i++) {
      s += `<rect x="150" y="${TB - i * SP - 11}" width="${RIGHT - 150}" height="22"/>`;
      s += `<rect x="150" y="${BB - i * SP - 11}" width="${RIGHT - 150}" height="22"/>`;
    }
    s += `<rect x="150" y="${TB - 4 * SP - 11}" width="26" height="${BB - TB + 4 * SP + 22}"/>`; // Akkoladenstrich
    s += `<rect x="${RIGHT - 26}" y="${TB - 4 * SP - 11}" width="26" height="${BB - TB + 4 * SP + 22}"/>`; // Schlussstrich
    s += `<path transform="translate(-30 ${BB}) scale(1.6 -${(BB - TB + 4 * SP) / 1000})" d="${G.brace}"/>`;
    s += glyph('gclef', 230, TB);
    s += glyph('fclef', 230, BB);
    if (n) {
      const y = yOf(n);
      const cls = state ? `class="note-${state}"` : '';
      for (const ly of ledgerYs(n)) s += `<rect x="${NX - 300}" y="${ly - 11}" width="600" height="22" ${cls}/>`;
      s += glyph('whole', NX - 257, y + 134, cls);
      if (n.acc === 1) s += glyph('sharp', NX - 257 - 340, y + 131, cls);
      if (n.acc === -1) s += glyph('flat', NX - 257 - 320, y + 95, cls);
    }
    const label = n ? `Note ${noteName(n)} im ${n.clef === 'treble' ? 'Violin' : 'Bass'}schlüssel` : 'Leeres Notensystem mit Violin- und Bassschlüssel';
    return `<svg viewBox="-60 0 ${RIGHT + 120} ${BB + 680}" role="img" aria-label="${esc(label)}" fill="currentColor"${mini ? ' class="mini-svg"' : ''}>${s}</svg>`;
  }

  // ───────── Klang ─────────
  let actx = null;
  function play(m, quiet = false) {
    if (!settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const f = 440 * Math.pow(2, (m - 69) / 12);
      const t = actx.currentTime, out = actx.createGain(), lp = actx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = Math.min(6000, f * 8);
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(quiet ? 0.12 : 0.28, t + 0.008);
      out.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      lp.connect(out).connect(actx.destination);
      [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.12]].forEach(([mul, type, amp]) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = type; o.frequency.value = f * mul; g.gain.value = amp;
        o.connect(g).connect(lp); o.start(t); o.stop(t + 1.7);
      });
    } catch { /* kein Audio */ }
  }
  function wrongBuzz() { if (navigator.vibrate) navigator.vibrate(60); }

  // ───────── Klaviatur ─────────
  function pianoHTML() {
    let whites = '', blacks = '', wi = 0;
    for (let m = LOW; m <= HIGH; m++) {
      if (isBlack(m)) {
        blacks += `<button class="key black" data-m="${m}" style="left:calc(${wi} * var(--w) - var(--bw) / 2);width:var(--bw)" aria-label="${esc(keyName(m))}"></button>`;
      } else {
        const name = keyName(m);
        const show = settings.labels === 'all' || (settings.labels === 'c' && m % 12 === 0);
        whites += `<button class="key white${m === 60 ? ' middle-c' : ''}" data-m="${m}" style="left:calc(${wi} * var(--w));width:var(--w)" aria-label="${esc(name)}">${show ? esc(name) : ''}</button>`;
        wi++;
      }
    }
    return `<div class="piano"><div class="piano-scroll"><div class="keys" data-whites="${wi}">${whites}${blacks}</div></div></div>`;
  }
  function sizePiano(root) {
    const keys = root.querySelector('.keys'), scroller = root.querySelector('.piano-scroll');
    const n = +keys.dataset.whites;
    const minW = window.matchMedia('(pointer: coarse)').matches ? 40 : 24; // Finger brauchen breitere Tasten als die Maus
    const w = Math.max(minW, Math.floor(scroller.clientWidth / n));
    keys.style.setProperty('--w', w + 'px');
    keys.style.setProperty('--bw', Math.round(w * 0.62) + 'px');
    keys.style.width = w * n + 'px';
    return { keys, scroller, w };
  }
  function centerOn(root, m) {
    const scroller = root.querySelector('.piano-scroll');
    const key = root.querySelector(`.key[data-m="${m}"]`);
    if (!key || scroller.scrollWidth <= scroller.clientWidth) return;
    scroller.scrollLeft = key.offsetLeft + key.offsetWidth / 2 - scroller.clientWidth / 2;
  }
  function revealKey(root, m) {
    const scroller = root.querySelector('.piano-scroll');
    const key = root.querySelector(`.key[data-m="${m}"]`);
    if (!key) return;
    const l = key.offsetLeft, r = l + key.offsetWidth;
    if (l < scroller.scrollLeft || r > scroller.scrollLeft + scroller.clientWidth) {
      scroller.scrollTo({ left: l + key.offsetWidth / 2 - scroller.clientWidth / 2, behavior: 'smooth' });
    }
  }

  // ───────── Startseite ─────────
  const sec = (ms) => (ms / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s';
  const bestKey = () => `${settings.clef}|${settings.accidentals ? 1 : 0}|${settings.length}`;
  function seg(key, options) {
    return `<div class="seg" role="group">${options.map(([v, label]) =>
      `<button data-set="${key}" data-val="${String(v)}" aria-pressed="${String(settings[key]) === String(v)}">${label}</button>`).join('')}</div>`;
  }
  function start() {
    cleanup();
    const b = best[bestKey()];
    const total = store.get('total', { rounds: 0, notes: 0 });
    const sample = { clef: 'treble', step: 4, oct: 4, acc: 0 }; // g′
    app.innerHTML = `
      <header class="hero">
        <h1>Notenfinder</h1>
        <p>Eine Note erscheint im Violin- oder Bassschlüssel. Tippe die passende Taste auf der Klaviatur, in der richtigen Oktave.</p>
      </header>
      <div class="preview">${staffSVG(sample)}</div>
      <section class="panel settings" aria-label="Einstellungen">
        <div class="setting"><div class="setting-head"><b>Schlüssel</b><small>Das Notensystem zeigt immer beide</small></div>
          ${seg('clef', [['both', 'Beide'], ['treble', 'Violin'], ['bass', 'Bass']])}</div>
        <div class="setting"><div class="setting-head"><b>Vorzeichen</b><small>Mit ♯ und ♭ zählen auch die schwarzen Tasten</small></div>
          ${seg('accidentals', [[false, 'Nur Stammtöne'], [true, 'Mit ♯ und ♭']])}</div>
        <div class="setting"><div class="setting-head"><b>Noten pro Runde</b></div>
          ${seg('length', [[10, '10'], [20, '20'], [30, '30']])}</div>
        <div class="setting"><div class="setting-head"><b>Tasten beschriften</b><small>Zur Orientierung auf der Klaviatur</small></div>
          ${seg('labels', [['none', 'Keine'], ['c', 'Nur C'], ['all', 'Alle weißen']])}</div>
        <div class="setting"><div class="setting-head"><b>Klavierton</b></div>
          ${seg('sound', [[true, 'An'], [false, 'Aus']])}</div>
      </section>
      <button class="btn" data-start>Runde starten · ${settings.length} Noten</button>
      <section class="records" aria-label="Deine Bestwerte">
        <div class="panel record"><span>Bestwert</span><b>${b ? b.pct + ' %' : '–'}</b><span>mit diesen Einstellungen</span></div>
        <div class="panel record"><span>Schnellste</span><b>${b && b.avg ? sec(b.avg) : '–'}</b><span>pro Note (bei 100 %)</span></div>
        <div class="panel record"><span>Gespielt</span><b>${total.rounds}</b><span>Runden, ${total.notes} Noten</span></div>
      </section>
      <p class="foot">Tonumfang C bis c‴ (C2–C6) mit bis zu zwei Hilfslinien · deutsche Notennamen</p>`;
    app.querySelectorAll('[data-set]').forEach((btn) => btn.onclick = () => {
      const k = btn.dataset.set, v = btn.dataset.val;
      settings[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v;
      saveSettings();
      start();
    });
    app.querySelector('[data-start]').onclick = () => game(buildRound(settings.length));
  }

  // ───────── Spiel ─────────
  let state = null;
  let onResize = null, onKey = null;
  function cleanup() {
    if (onResize) window.removeEventListener('resize', onResize);
    if (onKey) document.removeEventListener('keydown', onKey);
    onResize = onKey = null;
    if (state && state.timer) clearTimeout(state.timer);
    window.scrollTo(0, 0);
  }

  function game(round, retry = false) {
    cleanup();
    state = { round, i: 0, results: [], shownAt: 0, locked: false, timer: null, retry, startedAt: Date.now() };
    app.innerHTML = `
      <div class="game">
        <div class="bar"><h2>Notenfinder</h2><button class="ghost-btn" data-quit>Beenden</button></div>
        <div class="meter"><span data-count></span><div class="track"><i></i></div><span data-hits></span></div>
        <div class="sheet" data-sheet></div>
        <div class="feedback idle" data-fb aria-live="polite"></div>
        ${pianoHTML()}
        <p class="piano-hint">Klaviatur seitlich wischen · der Punkt markiert das eingestrichene c (c′)</p>
      </div>`;
    sizePiano(app);
    centerOn(app, 60);
    onResize = () => sizePiano(app);
    window.addEventListener('resize', onResize);
    app.querySelector('[data-quit]').onclick = () => (state.results.length ? results() : start());

    const keys = app.querySelector('.keys');
    keys.addEventListener('pointerdown', (e) => {
      const k = e.target.closest('.key');
      if (!k) return;
      k.classList.add('down');
      setTimeout(() => k.classList.remove('down'), 140);
      answer(+k.dataset.m, k);
    });
    // Tastatur: Enter/Leertaste = weiter
    onKey = (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && state.locked && state.waiting) { e.preventDefault(); next(); }
    };
    document.addEventListener('keydown', onKey);
    show();
  }

  function show() {
    const n = state.round[state.i];
    state.locked = false; state.waiting = false;
    app.querySelectorAll('.key.good, .key.bad').forEach((k) => k.classList.remove('good', 'bad'));
    app.querySelector('[data-sheet]').innerHTML = staffSVG(n);
    const fb = app.querySelector('[data-fb]');
    fb.className = 'feedback idle';
    fb.textContent = 'Welche Taste ist diese Note?';
    const hits = state.results.filter((r) => r.ok).length;
    app.querySelector('[data-count]').textContent = `${state.i + 1} / ${state.round.length}`;
    app.querySelector('[data-hits]').textContent = `${hits} ✓`;
    app.querySelector('.track > i').style.width = (state.i / state.round.length) * 100 + '%';
    state.shownAt = performance.now();
  }

  function answer(m, keyEl) {
    if (state.locked) return;
    state.locked = true;
    const n = state.round[state.i];
    const target = midiOf(n);
    const ok = m === target;
    const ms = performance.now() - state.shownAt;
    state.results.push({ note: n, pressed: m, ok, ms });
    play(m);
    const fb = app.querySelector('[data-fb]');
    const targetKey = app.querySelector(`.key[data-m="${target}"]`);
    app.querySelector('[data-sheet]').innerHTML = staffSVG(n, ok ? 'good' : 'bad');
    if (ok) {
      keyEl.classList.add('good');
      fb.className = 'feedback good';
      fb.innerHTML = `<span>Richtig: <span class="name">${esc(noteName(n))}</span> (${sciName(n)})</span>`;
      state.timer = setTimeout(next, 750);
    } else {
      wrongBuzz();
      keyEl.classList.add('bad');
      targetKey.classList.add('good');
      revealKey(app, target);
      state.waiting = true;
      fb.className = 'feedback bad';
      fb.innerHTML = `<span>Das war <span class="name">${esc(noteName(n))}</span> (${sciName(n)}). Gedrückt: ${esc(keyName(m))}</span><button class="btn" data-next>Weiter</button>`;
      fb.querySelector('[data-next]').onclick = next;
      setTimeout(() => play(target, true), 650);
    }
    app.querySelector('[data-hits]').textContent = `${state.results.filter((r) => r.ok).length} ✓`;
  }

  function next() {
    if (!state || !state.locked) return;
    clearTimeout(state.timer);
    state.i++;
    if (state.i >= state.round.length) return results();
    show();
  }

  // ───────── Ergebnis ─────────
  function results() {
    const rs = state.results;
    cleanup();
    const hits = rs.filter((r) => r.ok).length;
    const pct = rs.length ? Math.round((hits / rs.length) * 100) : 0;
    const okTimes = rs.filter((r) => r.ok).map((r) => r.ms);
    const avg = okTimes.length ? okTimes.reduce((a, b) => a + b, 0) / okTimes.length : 0;
    const complete = rs.length === state.round.length;
    let isBest = false;
    if (complete && !state.retry) {
      const k = bestKey(), prev = best[k];
      const better = !prev || pct > prev.pct || (pct === prev.pct && pct === 100 && avg && (!prev.avg || avg < prev.avg));
      if (better) { best[k] = { pct, avg: pct === 100 ? Math.round(avg) : (prev && prev.avg) || 0 }; store.set('best', best); isBest = true; }
      const total = store.get('total', { rounds: 0, notes: 0 });
      store.set('total', { rounds: total.rounds + 1, notes: total.notes + rs.length });
    }
    const verdict = pct === 100 ? 'Fehlerfrei. Vom Blatt gespielt!' : pct >= 85 ? 'Sehr gut gelesen.' : pct >= 65 ? 'Gut, du bist auf dem Weg.' : pct >= 40 ? 'Noch ein paar Runden, dann sitzt es.' : 'Übung macht den Meister. Fang mit einem Schlüssel an.';
    const missed = rs.filter((r) => !r.ok);
    // gleiche Note nur einmal auflisten
    const uniq = [...new Map(missed.map((r) => [`${r.note.clef}${midiOf(r.note)}${r.note.acc}`, r])).values()];
    app.innerHTML = `
      <div class="bar"><h2>Ergebnis</h2><button class="ghost-btn" data-home>Einstellungen</button></div>
      <section class="panel score">
        ${isBest ? '<span class="new-best">Neuer Bestwert</span>' : ''}
        <div class="pct">${pct} %</div>
        <h2>${verdict}</h2>
        <p>${hits} von ${rs.length} richtig${avg ? ` · Ø ${sec(avg)} pro richtiger Note` : ''}${state.retry ? ' · Wiederholungsrunde' : ''}</p>
      </section>
      <div class="btn-row">
        <button class="btn" data-again>Neue Runde</button>
        ${uniq.length ? `<button class="btn secondary" data-retry>${uniq.length} ${uniq.length === 1 ? 'Fehler' : 'Fehler'} üben</button>` : ''}
      </div>
      ${uniq.length ? `<div class="label">Diese Noten noch einmal ansehen</div>
      <section class="misses">${uniq.map((r) => `<div class="panel miss"><div class="mini">${staffSVG(r.note, 'bad', true)}</div>
        <b>${esc(noteName(r.note))} <small>(${sciName(r.note)})</small></b><small>${r.note.clef === 'treble' ? 'Violinschlüssel' : 'Bassschlüssel'} · du hast ${esc(keyName(r.pressed))} gedrückt</small></div>`).join('')}</section>` : ''}`;
    app.querySelector('[data-home]').onclick = start;
    app.querySelector('[data-again]').onclick = () => game(buildRound(settings.length));
    const rt = app.querySelector('[data-retry]');
    if (rt) rt.onclick = () => game(buildRound(0, uniq.map((r) => r.note)), true);
  }

  // ───────── Start ─────────
  start();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
