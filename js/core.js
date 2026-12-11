/* GTArge - core: helpers, input (toetsenbord + touch), audio (chiptune radio + sfx), opslag */
(function () {
  'use strict';
  const GT = (window.GT = window.GT || {});
  GT.TILE = 16;
  GT.view = { w: 384, h: 216 };

  /* ---------- helpers ---------- */
  GT.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  GT.lerp = (a, b, t) => a + (b - a) * t;
  GT.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  GT.rand = (a, b) => a + Math.random() * (b - a);
  GT.irand = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  GT.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  GT.angDiff = (a, b) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  GT.seeded = function (seed) {
    let s = seed >>> 0;
    return function () {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  GT.$ = (id) => document.getElementById(id);

  /* ---------- opslag ---------- */
  GT.store = {
    get(k, d) {
      try { const v = localStorage.getItem('gtarge_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem('gtarge_' + k, JSON.stringify(v)); } catch (e) { /* privemodus */ }
    },
    del(k) { try { localStorage.removeItem('gtarge_' + k); } catch (e) {} },
  };

  /* ---------- input ---------- */
  const down = {}, pressed = {};
  const joy = { x: 0, y: 0, active: false, id: null, ox: 0, oy: 0 };
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right', Space: 'atk', KeyJ: 'atk', ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyK: 'sprint', KeyE: 'act', Enter: 'act', KeyQ: 'wpn', KeyR: 'radio', Escape: 'pause', KeyP: 'pause', KeyH: 'horn',
  };
  function press(k) { if (!down[k]) pressed[k] = true; down[k] = true; }
  function release(k) { down[k] = false; }
  GT.input = {
    down, pressed, joy,
    ax() { return GT.clamp((down.right ? 1 : 0) - (down.left ? 1 : 0) + joy.x, -1, 1); },
    ay() { return GT.clamp((down.down ? 1 : 0) - (down.up ? 1 : 0) + joy.y, -1, 1); },
    hit(k) { return !!pressed[k]; },
    endFrame() { for (const k in pressed) pressed[k] = false; },
    press, release,
  };
  window.addEventListener('keydown', (e) => {
    const k = KEYMAP[e.code];
    if (k) { press(k); if (!/INPUT|TEXTAREA/.test(document.activeElement.tagName)) e.preventDefault(); }
    GT.audio.init();
  });
  window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) release(k); });
  window.addEventListener('blur', () => { for (const k in down) down[k] = false; joy.x = joy.y = 0; });

  GT.initTouch = function () {
    const zone = GT.$('joyzone'), base = GT.$('joybase'), knob = GT.$('joyknob');
    const R = 46;
    function setKnob(dx, dy) { knob.style.transform = `translate(${dx}px,${dy}px)`; }
    zone.addEventListener('pointerdown', (e) => {
      if (joy.active) return;
      GT.audio.init();
      joy.active = true; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY;
      const r = zone.getBoundingClientRect();
      base.style.left = e.clientX - r.left - 55 + 'px';
      base.style.top = e.clientY - r.top - 55 + 'px';
      base.classList.add('on');
      zone.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    zone.addEventListener('pointermove', (e) => {
      if (!joy.active || e.pointerId !== joy.id) return;
      let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
      joy.x = Math.abs(dx) < 8 ? 0 : dx / R;
      joy.y = Math.abs(dy) < 8 ? 0 : dy / R;
      setKnob(dx, dy);
      e.preventDefault();
    });
    function end(e) {
      if (e.pointerId !== joy.id) return;
      joy.active = false; joy.x = joy.y = 0; joy.id = null;
      base.classList.remove('on'); setKnob(0, 0);
    }
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    document.querySelectorAll('[data-btn]').forEach((b) => {
      const k = b.dataset.btn;
      b.addEventListener('pointerdown', (e) => { GT.audio.init(); press(k); b.classList.add('held'); e.preventDefault(); });
      const up = (e) => { release(k); b.classList.remove('held'); };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  };

  /* ---------- audio ---------- */
  const A = (GT.audio = { ctx: null, master: null, music: null, muted: GT.store.get('muted', false), station: 0, step: 0, nextT: 0, timer: null, engine: null, siren: null });
  const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
  let noiseBuf = null;

  A.init = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      A.ctx = new C();
      A.master = A.ctx.createGain();
      A.master.gain.value = A.muted ? 0 : 0.55;
      A.master.connect(A.ctx.destination);
      A.music = A.ctx.createGain();
      A.music.gain.value = 0.3;
      A.music.connect(A.master);
      const len = A.ctx.sampleRate;
      noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      if (A.station) A.setStation(A.station);
    } catch (e) { A.ctx = null; }
  };
  A.setMuted = function (m) {
    A.muted = m; GT.store.set('muted', m);
    if (A.master) A.master.gain.value = m ? 0 : 0.55;
  };
  A.tone = function (f, dur, type, vol, slide, delay, dest) {
    if (!A.ctx || A.muted) return;
    const t = A.ctx.currentTime + (delay || 0);
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
    g.gain.setValueAtTime(vol == null ? 0.15 : vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest || A.master);
    o.start(t); o.stop(t + dur + 0.02);
  };
  A.noise = function (dur, vol, hp, delay, dest) {
    if (!A.ctx || A.muted || !noiseBuf) return;
    const t = A.ctx.currentTime + (delay || 0);
    const s = A.ctx.createBufferSource(), g = A.ctx.createGain(), f = A.ctx.createBiquadFilter();
    s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp || 200;
    g.gain.setValueAtTime(vol == null ? 0.2 : vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || A.master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  };
  A.sfx = function (name) {
    switch (name) {
      case 'shot': A.noise(0.12, 0.25, 800); A.tone(520, 0.12, 'square', 0.12, -420); break;
      case 'uzi': A.noise(0.06, 0.18, 1200); A.tone(380, 0.06, 'square', 0.08, -200); break;
      case 'shotgun': A.noise(0.3, 0.4, 300); A.tone(180, 0.25, 'sawtooth', 0.15, -140); break;
      case 'punch': A.noise(0.07, 0.25, 150); A.tone(140, 0.09, 'triangle', 0.25, -90); break;
      case 'hurt': A.tone(300, 0.18, 'square', 0.12, -200); break;
      case 'cash': A.tone(988, 0.07, 'square', 0.1); A.tone(1319, 0.14, 'square', 0.1, 0, 0.07); break;
      case 'bad': A.tone(200, 0.2, 'sawtooth', 0.12, -90); A.tone(150, 0.25, 'sawtooth', 0.12, -70, 0.15); break;
      case 'ok': A.tone(660, 0.08, 'square', 0.09); A.tone(880, 0.12, 'square', 0.09, 0, 0.08); break;
      case 'select': A.tone(740, 0.04, 'square', 0.07); break;
      case 'crash': A.noise(0.25, 0.35, 100); A.tone(90, 0.2, 'sawtooth', 0.2, -50); break;
      case 'boom': A.noise(0.7, 0.5, 60); A.tone(70, 0.6, 'sawtooth', 0.3, -50); break;
      case 'horn': A.tone(392, 0.35, 'square', 0.1); A.tone(494, 0.35, 'square', 0.1); break;
      case 'door': A.tone(220, 0.08, 'square', 0.1); A.noise(0.05, 0.15, 500, 0.02); break;
      case 'pickup': A.tone(880, 0.06, 'triangle', 0.15); A.tone(1175, 0.1, 'triangle', 0.15, 0, 0.06); break;
      case 'gold': [784, 988, 1175, 1568].forEach((f, i) => A.tone(f, 0.12, 'square', 0.1, 0, i * 0.07)); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => A.tone(f, 0.18, 'square', 0.12, 0, i * 0.1)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => A.tone(f, 0.22, 'sawtooth', 0.12, 0, i * 0.14)); break;
      case 'slot': A.tone(300 + Math.random() * 400, 0.03, 'square', 0.05); break;
      case 'beep': A.tone(1200, 0.05, 'square', 0.08); break;
    }
  };
  A.engine = null;
  A.setEngine = function (on, speedFrac) {
    if (!A.ctx) return;
    if (on && !A.engine) {
      const o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = 50; g.gain.value = 0;
      o.connect(g); g.connect(A.master); o.start();
      A.engine = { o, g };
    }
    if (A.engine) {
      const t = A.ctx.currentTime;
      if (!on || A.muted) { A.engine.g.gain.setTargetAtTime(0, t, 0.05); }
      else {
        A.engine.o.frequency.setTargetAtTime(48 + speedFrac * 90, t, 0.08);
        A.engine.g.gain.setTargetAtTime(0.04 + speedFrac * 0.035, t, 0.08);
      }
    }
  };
  A.setSiren = function (on) {
    if (!A.ctx) return;
    if (on && !A.siren) {
      const o = A.ctx.createOscillator(), g = A.ctx.createGain();
      o.type = 'square'; o.frequency.value = 700; g.gain.value = 0;
      o.connect(g); g.connect(A.master); o.start();
      A.siren = { o, g, t: 0 };
    }
    if (A.siren) {
      const t = A.ctx.currentTime;
      A.siren.g.gain.setTargetAtTime(on && !A.muted ? 0.018 : 0, t, 0.1);
      if (on) {
        A.siren.t += 1;
        A.siren.o.frequency.setTargetAtTime(Math.floor(A.siren.t / 24) % 2 ? 960 : 720, t, 0.02);
      }
    }
  };

  /* ---- radio: drie zenders (procedureel) ---- */
  A.STATIONS = [
    null,
    { name: 'Kets FM', desc: 'Alles wat je moeder ook leuk vindt', bpm: 118 },
    { name: 'Kruikenstad Beats', desc: 'Dikke bassen, dunne muren', bpm: 90 },
    { name: 'Lichtstad Techno', desc: 'Non-stop, zonder pauze, zonder zin', bpm: 132 },
  ];
  const ARP = [0, 7, 12, 7, 4, 12, 7, 4];
  A.setStation = function (n) {
    A.station = n; GT.store.set('station', n);
    if (A.timer) { clearInterval(A.timer); A.timer = null; }
    if (!n || !A.ctx) return;
    A.step = 0; A.nextT = A.ctx.currentTime + 0.1;
    A.timer = setInterval(A.schedule, 30);
  };
  A.schedule = function () {
    if (!A.ctx || !A.station) return;
    const st = A.STATIONS[A.station];
    const spb = 60 / st.bpm / 4;
    while (A.nextT < A.ctx.currentTime + 0.15) {
      A.playStep(A.station, A.step, A.nextT - A.ctx.currentTime);
      A.nextT += spb; A.step++;
    }
  };
  A.playStep = function (n, step, d) {
    if (A.muted) return;
    const bar = Math.floor(step / 16) % 4, s = step % 16, M = A.music;
    const T = (f, dur, type, vol, slide) => A.tone(f, dur, type, vol, slide || 0, d, M);
    const N = (dur, vol, hp) => A.noise(dur, vol, hp, d, M);
    const kick = () => T(150, 0.14, 'sine', 0.5, -120);
    const snare = () => { N(0.12, 0.25, 1500); T(190, 0.08, 'triangle', 0.2, -60); };
    const hat = (v) => N(0.03, v || 0.07, 7000);
    if (n === 1) {
      const prog = [0, -3, -7, -5], root = 48 + prog[bar];
      if (s % 4 === 0) kick();
      if (s === 4 || s === 12) snare();
      if (s % 2 === 0) hat(0.05);
      if ([0, 3, 6, 8, 11, 14].includes(s)) T(mtof(root - 12), 0.18, 'square', 0.17);
      T(mtof(root + 12 + ARP[s % 8]), 0.12, 'triangle', 0.14);
    } else if (n === 2) {
      const prog = [0, 0, -2, -5], root = 45 + prog[bar];
      if (s === 0 || s === 7 || s === 10) kick();
      if (s === 4 || s === 12) snare();
      if (s % 2 === 0 || s === 15) hat(0.06);
      if (s === 0 || s === 3 || s === 8 || s === 11) T(mtof(root - 12), 0.35, 'sine', 0.45, -2);
      if ([2, 9, 14].includes(s)) T(mtof(root + 24 + [0, 3, 7][(bar + s) % 3]), 0.2, 'triangle', 0.1);
    } else {
      const prog = [0, 0, -4, -2], root = 43 + prog[bar];
      if (s % 4 === 0) kick();
      if (s % 4 === 2) hat(0.09);
      if (s === 4 || s === 12) { N(0.08, 0.16, 2500); }
      if (s % 4 !== 0) T(mtof(root - 12), 0.09, 'sawtooth', 0.11);
      if ([3, 7, 10, 14].includes(s)) T(mtof(root + 24 + [0, 7, 12][(s + bar) % 3]), 0.1, 'square', 0.07);
    }
  };
})();
