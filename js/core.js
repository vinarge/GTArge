/* GTArge - core: helpers, input (toetsenbord + touch), audio (modern, zacht), opslag, opslag */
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
    KeyK: 'sprint', KeyE: 'act', Enter: 'act', KeyQ: 'wpn', KeyR: 'radio', Escape: 'pause', KeyP: 'pause', KeyH: 'horn', KeyT: 'radiotog',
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

  /* ---------- audio: modern, zacht en kort ----------
     keten:  bronnen -> sfx-bus / muziek-bus -> compressor (limiter) -> master -> uitgang
     elk geluid heeft een zachte aanzet, een korte uitloop, een stemlimiet en een minimale tijd tussen herhalingen,
     zodat er nooit een brei of een hangende toon ontstaat. Hall = zelf gemaakte galm (geen bestanden nodig). */
  const A = (GT.audio = { ctx: null, master: null, music: null, sfxBus: null, rev: null, comp: null, muted: GT.store.get('muted', false), engine: null, siren: null, voices: 0, last: {}, inits: [] });
  const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  let noiseBuf = null;
  const LOUD = 0.8;

  A.init = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      const ctx = (A.ctx = new C());
      const comp = (A.comp = ctx.createDynamicsCompressor());
      comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
      A.master = ctx.createGain(); A.master.gain.value = A.muted ? 0 : LOUD;
      comp.connect(A.master); A.master.connect(ctx.destination);
      A.sfxBus = ctx.createGain(); A.sfxBus.gain.value = 0.9; A.sfxBus.connect(comp);
      A.music = ctx.createGain(); A.music.gain.value = 0.85; A.music.connect(comp);
      // galm: stereo-ruis die exponentieel uitdooft (1,5 s), donker gefilterd
      const rl = Math.floor(ctx.sampleRate * 1.5), imp = ctx.createBuffer(2, rl, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = imp.getChannelData(ch); let lp = 0; for (let i = 0; i < rl; i++) { const w = Math.random() * 2 - 1; lp += (w - lp) * 0.35; d[i] = lp * Math.pow(1 - i / rl, 3.2); } }
      const conv = ctx.createConvolver(); conv.buffer = imp;
      A.rev = ctx.createGain(); A.rev.gain.value = 1; const revOut = ctx.createGain(); revOut.gain.value = 0.55;
      A.rev.connect(conv); conv.connect(revOut); revOut.connect(comp);
      // ruis (roze-achtig: zachter dan wit)
      const nl = ctx.sampleRate * 2; noiseBuf = ctx.createBuffer(1, nl, ctx.sampleRate);
      const nd = noiseBuf.getChannelData(0); let b0 = 0, b1 = 0;
      for (let i = 0; i < nl; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; nd[i] = (b0 + b1 + w * 0.18) * 0.5; }
      A.inits.forEach((f) => { try { f(); } catch (e) { /* */ } });
    } catch (e) { A.ctx = null; }
  };
  A.setMuted = function (m) {
    A.muted = m; GT.store.set('muted', m);
    if (A.master) A.master.gain.setTargetAtTime(m ? 0 : LOUD, A.ctx.currentTime, 0.04);
    if (m) { A.setEngine(false); A.setSiren(false); }
    A.onMute && A.onMute(m);
  };
  /* zacht wegduiken van de muziek (bijv. bij een knal of een gesprek) */
  A.duck = function (to, secs) {
    if (!A.ctx || !A.music) return; const t = A.ctx.currentTime;
    A.music.gain.cancelScheduledValues(t); A.music.gain.setTargetAtTime(to, t, 0.03); A.music.gain.setTargetAtTime(0.85, t + (secs || 0.6), 0.25);
  };

  /* ---- bouwstenen ---- */
  function out(o, rv) {
    const ctx = A.ctx, g = ctx.createGain(); g.gain.value = o && o.g != null ? o.g : 1;
    let tail = g;
    if (o && o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); tail = p; }
    tail.connect(A.sfxBus);
    if (rv) { const s = ctx.createGain(); s.gain.value = rv; tail.connect(s); s.connect(A.rev); }
    return g;
  }
  function track(src, stopAt) { A.voices++; src.onended = () => { A.voices--; }; src.stop(stopAt); }
  /* toon: zachte aanzet (a), exponentiële uitloop (d); f -> f2 glijdt; lp = laagdoorlaat */
  function tone(dst, t, f, d, type, vol, o) {
    o = o || {}; const ctx = A.ctx, osc = ctx.createOscillator(), g = ctx.createGain(), a = o.a == null ? 0.006 : o.a;
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + d);
    if (o.det) osc.detune.value = o.det;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    let tail = osc; osc.connect(g);
    if (o.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; fl.Q.value = 0.5; g.connect(fl); tail = fl; } else tail = g;
    tail.connect(dst); osc.start(t); track(osc, t + a + d + 0.05);
  }
  /* ruisstoot door een filter dat meebeweegt (f0 -> f1) */
  function puff(dst, t, d, vol, type, f0, f1, o) {
    o = o || {}; const ctx = A.ctx, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), a = o.a == null ? 0.003 : o.a;
    s.buffer = noiseBuf; fl.type = type; fl.Q.value = o.q || 0.8;
    fl.frequency.setValueAtTime(f0, t); if (f1) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    s.connect(fl); fl.connect(g); g.connect(dst); s.start(t, Math.random() * 1.2); track(s, t + a + d + 0.05);
  }
  /* oude API voor losse aanroepen (blijft bestaan; wordt niet meer door het spel gebruikt) */
  A.tone = function (f, dur, type, vol, slide, delay) { if (!A.ctx || A.muted) return; tone(out(), A.ctx.currentTime + (delay || 0), f, dur, type === 'square' || type === 'sawtooth' ? 'triangle' : type, vol || 0.1, { f2: slide ? f + slide : 0 }); };

  /* minimale tijd (s) tussen twee keer hetzelfde geluid, en de prioriteit bij drukte */
  const GAP = { shot: 0.06, uzi: 0.055, shotgun: 0.12, punch: 0.09, hurt: 0.15, cash: 0.08, bad: 0.2, ok: 0.15, select: 0.04, crash: 0.12, boom: 0.25, horn: 0.3, door: 0.15, pickup: 0.08, gold: 0.1, win: 0.5, lose: 0.5, slot: 0.07, beep: 0.05, rapHit: 0.03, rapMiss: 0.1, blip: 0.045 };
  const VIP = { boom: 1, win: 1, lose: 1, crash: 1, shotgun: 1, hurt: 1, bad: 1, ok: 1 };

  /* o = {x,y} (positie in de wereld: dof + stereo), {v} = volumefactor 0..1, {lane,perfect} voor rapHit */
  A.sfx = function (name, o) {
    if (!A.ctx || A.muted) return;
    const ctx = A.ctx, now = ctx.currentTime;
    if (now - (A.last[name] || -9) < (GAP[name] || 0.05)) return;
    if (A.voices > 26 && !VIP[name]) return;
    if (A.voices > 40) return;
    let gain = o && o.v != null ? o.v : 1, pan = 0;
    if (o && o.x != null && GT.S.p) {
      const d = Math.hypot(o.x - GT.S.p.x, o.y - GT.S.p.y);
      gain *= Math.pow(clamp01(1 - d / 300), 1.4); pan = Math.max(-0.8, Math.min(0.8, (o.x - GT.S.p.x) / 200));
      if (gain < 0.03) return;
    }
    A.last[name] = now;
    const t = now + 0.005, S0 = { g: gain, pan };
    const E = (rv) => out(S0, rv);
    switch (name) {
      case 'shot': { const e = E(0.28); puff(e, t, 0.12, 0.65, 'bandpass', 2400, 700, { q: 0.9 }); tone(e, t, 170, 0.14, 'sine', 0.65, { f2: 55 }); puff(e, t + 0.012, 0.25, 0.12, 'lowpass', 1200, 300); break; }
      case 'uzi': { const e = E(0.12); puff(e, t, 0.05, 0.42, 'bandpass', 3000, 1100, { q: 1 }); tone(e, t, 150, 0.06, 'sine', 0.4, { f2: 80 }); break; }
      case 'shotgun': { const e = E(0.4); puff(e, t, 0.35, 0.65, 'lowpass', 3500, 250); tone(e, t, 120, 0.3, 'sine', 0.7, { f2: 40 }); puff(e, t + 0.02, 0.6, 0.1, 'lowpass', 800, 150); break; }
      case 'punch': { const e = E(0.05); puff(e, t, 0.07, 0.5, 'lowpass', 1400, 300); tone(e, t, 160, 0.1, 'sine', 0.65, { f2: 60 }); break; }
      case 'hurt': { const e = E(0.1); tone(e, t, 280, 0.16, 'triangle', 0.3, { f2: 170, lp: 1400 }); puff(e, t, 0.06, 0.16, 'lowpass', 900, 300); break; }
      case 'cash': { const e = E(0.35); tone(e, t, 1319, 0.22, 'sine', 0.2); tone(e, t, 2638, 0.12, 'sine', 0.05); tone(e, t + 0.07, 1760, 0.32, 'sine', 0.2); break; }
      case 'bad': { const e = E(0.15); tone(e, t, 196, 0.2, 'triangle', 0.3, { f2: 150, lp: 900 }); tone(e, t + 0.13, 147, 0.3, 'triangle', 0.3, { f2: 105, lp: 800 }); break; }
      case 'ok': { const e = E(0.35); tone(e, t, 659, 0.22, 'sine', 0.2); tone(e, t, 659 * 2, 0.1, 'sine', 0.04); tone(e, t + 0.09, 880, 0.34, 'sine', 0.2); break; }
      case 'select': { const e = E(0.08); tone(e, t, 820, 0.05, 'sine', 0.2, { f2: 700 }); break; }
      case 'beep': { const e = E(0); tone(e, t, 700, 0.04, 'sine', 0.16); break; }
      case 'crash': { const v = clamp01(o && o.i != null ? o.i : 0.7), e = E(0.2); puff(e, t, 0.1 + 0.18 * v, 0.2 + 0.45 * v, 'bandpass', 1800, 300, { q: 0.7 }); tone(e, t, 95, 0.2, 'sine', 0.2 + 0.4 * v, { f2: 38 }); puff(e, t + 0.02, 0.35, 0.06 + 0.08 * v, 'highpass', 3000, 5000); break; }
      case 'boom': { const e = E(0.6); puff(e, t, 0.9, 0.8, 'lowpass', 2000, 70); tone(e, t, 70, 0.8, 'sine', 0.8, { f2: 28 }); puff(e, t + 0.05, 1.2, 0.18, 'lowpass', 500, 80); A.duck(0.35, 0.9); break; }
      case 'horn': { const e = E(0.06); tone(e, t, 392, 0.3, 'triangle', 0.16, { a: 0.02, lp: 1800 }); tone(e, t, 494, 0.3, 'triangle', 0.16, { a: 0.02, lp: 1800 }); break; }
      case 'door': { const e = E(0.06); tone(e, t, 130, 0.09, 'sine', 0.5, { f2: 70 }); puff(e, t + 0.01, 0.05, 0.2, 'lowpass', 1200, 400); break; }
      case 'pickup': { const e = E(0.3); tone(e, t, 880, 0.14, 'sine', 0.18); tone(e, t + 0.06, 1319, 0.24, 'sine', 0.18); break; }
      case 'gold': { const e = E(0.5); [784, 988, 1175, 1568].forEach((f, i) => { tone(e, t + i * 0.06, f, 0.3, 'sine', 0.16); tone(e, t + i * 0.06, f * 2, 0.15, 'sine', 0.03); }); break; }
      case 'win': { const e = E(0.55); [523, 659, 784, 1047].forEach((f, i) => { tone(e, t + i * 0.09, f, 0.55, 'sine', 0.17, { a: 0.012 }); tone(e, t + i * 0.09, f, 0.45, 'triangle', 0.06); }); A.duck(0.5, 1.2); break; }
      case 'lose': { const e = E(0.45); tone(e, t, 330, 0.8, 'sawtooth', 0.12, { f2: 150, lp: 700, a: 0.02 }); tone(e, t, 82, 0.9, 'sine', 0.3, { f2: 45 }); A.duck(0.4, 1.4); break; }
      case 'slot': { const e = E(0.05); puff(e, t, 0.03, 0.5, 'bandpass', 1800 + Math.random() * 1600, 0, { q: 4 }); break; }
      case 'rapHit': { const e = E(0.35), f = [440, 523, 659, 784][(o && o.lane) | 0]; tone(e, t, f, 0.3, 'triangle', 0.22, { a: 0.008, lp: 2600 }); tone(e, t, f * 2, 0.18, 'sine', 0.06); if (o && o.perfect) tone(e, t + 0.03, f * 3, 0.25, 'sine', 0.05); break; }
      case 'rapMiss': { const e = E(0.1); tone(e, t, 120, 0.16, 'sine', 0.3, { f2: 70 }); break; }
      default: break;
    }
  };
  /* praatgeluidje per teken: korte zachte 'blip', toonhoogte per personage met een beetje variatie */
  A.blip = function (pitch) {
    if (!A.ctx || A.muted) return;
    const now = A.ctx.currentTime; if (now - (A.last.blip || -9) < GAP.blip) return; A.last.blip = now;
    const e = out({ g: 0.8 }, 0.05), f = (pitch || 260) * (0.94 + Math.random() * 0.12);
    tone(e, now + 0.003, f, 0.05, 'triangle', 0.14, { a: 0.004, f2: f * 0.97, lp: 2400 });
  };

  /* ---- motor: zacht gebrom dat meeloopt met de snelheid en bij stilstand bijna wegvalt ---- */
  A.setEngine = function (on, sf) {
    if (!A.ctx) return;
    const ctx = A.ctx, t = ctx.currentTime;
    if (on && !A.engine) {
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
      o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.value = 40; o2.frequency.value = 80;
      lp.type = 'lowpass'; lp.frequency.value = 160; lp.Q.value = 0.7; g.gain.value = 0;
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(A.sfxBus);
      n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 500; nf.Q.value = 0.6; ng.gain.value = 0; n.connect(nf); nf.connect(ng); ng.connect(A.sfxBus);
      o.start(); o2.start(); n.start();
      A.engine = { o, o2, lp, g, n, nf, ng };
    }
    const E = A.engine; if (!E) return;
    if (!on || A.muted) {
      E.g.gain.setTargetAtTime(0, t, 0.08); E.ng.gain.setTargetAtTime(0, t, 0.08);
      if (!on && !E.dying) { E.dying = true; const e = E; setTimeout(() => { try { e.o.stop(); e.o2.stop(); e.n.stop(); } catch (x) { /* */ } if (A.engine === e) A.engine = null; }, 400); }
      return;
    }
    E.dying = false; sf = clamp01(sf || 0);
    const gear = Math.min(3, Math.floor(sf * 4)), fr = sf * 4 - gear, f = 38 + gear * 11 + fr * 20;   // kleine 'versnellingen'
    E.o.frequency.setTargetAtTime(f, t, 0.07); E.o2.frequency.setTargetAtTime(f * 2.01, t, 0.07);
    E.lp.frequency.setTargetAtTime(150 + sf * 260, t, 0.1);
    E.g.gain.setTargetAtTime(0.012 + Math.pow(sf, 1.1) * 0.06, t, 0.1);
    E.nf.frequency.setTargetAtTime(350 + sf * 900, t, 0.1);
    E.ng.gain.setTargetAtTime(sf * sf * 0.07, t, 0.12);
  };

  /* ---- sirene: zachte twee-toons, hoorbaar naarmate de politie dichterbij is (prox 0..1, true = 1) ---- */
  A.setSiren = function (prox) {
    if (!A.ctx) return;
    const ctx = A.ctx, t = ctx.currentTime, v = prox === true ? 1 : +prox || 0;
    if (v > 0 && !A.siren) {
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = 700; o2.frequency.value = 1400; lp.type = 'lowpass'; lp.frequency.value = 2400; g.gain.value = 0;
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(A.sfxBus); o.start(); o2.start();
      A.siren = { o, o2, g };
    }
    const Sn = A.siren; if (!Sn) return;
    if (v <= 0 || A.muted) {
      Sn.g.gain.setTargetAtTime(0, t, 0.12);
      if (!Sn.dying) { Sn.dying = true; const s = Sn; setTimeout(() => { try { s.o.stop(); s.o2.stop(); } catch (x) { /* */ } if (A.siren === s) A.siren = null; }, 700); }
      return;
    }
    Sn.dying = false;
    const hi = Math.floor(t / 0.62) % 2, f = hi ? 880 : 660;
    Sn.o.frequency.setTargetAtTime(f, t, 0.035); Sn.o2.frequency.setTargetAtTime(f * 2, t, 0.035);
    Sn.g.gain.setTargetAtTime(0.012 + 0.03 * clamp01(v), t, 0.15);
  };

  /* ---- beat voor de rap-battle: rustige boom-bap, vast aan het ritme van de noten ---- */
  const CH = [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 64]], BASS = [33, 29, 36, 31];
  A.beat = function (on, beatLen) {
    if (A.beatTimer) { clearInterval(A.beatTimer); A.beatTimer = null; }
    if (!on || !A.ctx) return;
    const ctx = A.ctx, sp = beatLen / 4; let step = 0, nextT = ctx.currentTime + 0.01;
    A.beatStart = nextT;
    const tick = () => {
      while (nextT < ctx.currentTime + 0.2) {
        if (!A.muted) {
          const s = step % 16, bar = Math.floor(step / 16) % 4, t = nextT, e = out({ g: 0.9 }, 0.12);
          if (s === 0 || s === 6 || s === 10) { tone(e, t, 125, 0.22, 'sine', 0.55, { f2: 44, a: 0.002 }); }
          if (s === 4 || s === 12) { puff(e, t, 0.16, 0.26, 'bandpass', 1900, 1100, { q: 0.6 }); tone(e, t, 200, 0.09, 'sine', 0.18, { f2: 120 }); }
          if (s % 2 === 0) puff(e, t, 0.035, s % 4 === 2 ? 0.07 : 0.04, 'highpass', 7500, 0);
          if (s === 14) puff(e, t, 0.14, 0.05, 'highpass', 6500, 0);
          if (s === 0 || s === 6 || s === 10) tone(e, t, mtof(BASS[bar]), 0.4, 'sine', 0.3, { a: 0.01, lp: 400 });
          if (s === 0 || s === 8) CH[bar].forEach((n, i) => tone(e, t + i * 0.012, mtof(n), 0.55, 'triangle', 0.035, { a: 0.02, lp: 1800 }));
        }
        nextT += sp; step++;
      }
    };
    tick(); A.beatTimer = setInterval(tick, 40);
  };
  /* alles stil (pauze, titel, game over, reizen) */
  A.quiet = function () { A.setEngine(false); A.setSiren(false); };
})();
