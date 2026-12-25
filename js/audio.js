/* Grand Theft Arge - geluidsmotor v3
   Oorzaak van het oude 'ruis'-geluid: een compressor met automatische versterking (die ook de radiomuziek raakte) pompte de achtergrondruis
   en een ruis-galm omhoog zodra er iets klonk. Nu: muziek loopt ONGECOMPRIMEERD naar de mix, alle geluiden zijn zacht voorgerenderde buffers
   (geen ruis-galm, geen oscillator-grafen per klap), vaste limiter + zachte clipper op de eindmix, en een continu geluidsbed
   (wind, verkeer, vogels, voetstappen, motor ...). Alles wordt bij de start in stukjes gesynthetiseerd (geen bestanden nodig). */
(function () {
  'use strict';
  const GT = (window.GT = window.GT || {});
  const A = (GT.audio = { ctx: null, master: null, music: null, sfxBus: null, ambBus: null, muted: GT.store.get('muted', false), engine: null, siren: null, voices: 0, last: {}, inits: [], radioVol: 1, ready: false, B: {} });
  const TAU = Math.PI * 2, rnd = Math.random;
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const LOUD = 0.72, MUSIC = 2.1;
  const clampRV = (v) => Math.max(0, Math.min(1.5, Math.round(v * 20) / 20));
  let SR = 44100;

  /* ================= DSP-gereedschap ================= */
  const mk = (sec) => new Float32Array(Math.max(8, Math.round(sec * SR)));
  const wn = () => rnd() * 2 - 1;
  function bq(a, type, f, q) {
    const w = TAU * Math.min(f, SR * 0.45) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * (q || 0.707));
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
    const a0 = 1 + al, a1 = (-2 * c) / a0, a2 = (1 - al) / a0; b0 /= a0; b1 /= a0; b2 /= a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < a.length; i++) { const x = a[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y; }
    return a;
  }
  /* filter met meebewegende afsnijfrequentie (state-variable) */
  function sweep(a, mode, fn, q) {
    const k = 1 / (q || 0.8); let ic1 = 0, ic2 = 0;
    for (let i = 0; i < a.length; i++) {
      const g = Math.tan(Math.PI * Math.min(fn(i / SR), SR * 0.45) / SR), a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
      const v0 = a[i], v3 = v0 - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      a[i] = mode === 'lp' ? v2 : mode === 'bp' ? v1 * k : v0 - k * v1 - v2;
    }
    return a;
  }
  const lay = (dur, fn) => { const a = mk(dur); for (let i = 0; i < a.length; i++) a[i] = fn(i / SR, i); return a; };
  const nz = (dur, tau, atk) => lay(dur, (t) => wn() * Math.exp(-t / tau) * (atk && t < atk ? t / atk : 1));
  /* sinus die van f0 naar f1 glijdt (tijdconstante tf) met uitloop ta */
  function sws(dur, f0, f1, tf, ta, amp, atk) { let ph = 0; return lay(dur, (t) => { ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / tf)) / SR; return Math.sin(ph) * Math.exp(-t / ta) * (amp == null ? 1 : amp) * (atk && t < atk ? t / atk : 1); }); }
  function mix(dur, parts) { const o = mk(dur); parts.forEach((p) => { const a = p[0], g = p[1] == null ? 1 : p[1], off = Math.round((p[2] || 0) * SR); for (let i = 0; i < a.length && i + off < o.length; i++) o[i + off] += a[i] * g; }); return o; }
  function norm(a, p) { let m = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > m) m = v; } const k = m > 1e-6 ? (p || 0.9) / m : 0; for (let i = 0; i < a.length; i++) a[i] *= k; return a; }
  /* zachte begin/eind-fades (nooit een klik) + normaliseren */
  function fit(a, p) {
    norm(a, p); const n = a.length, f1 = Math.min(n >> 2, Math.round(0.003 * SR)), f2 = Math.min(n >> 1, Math.round(0.015 * SR));
    for (let i = 0; i < f1; i++) a[i] *= i / f1;
    for (let i = 0; i < f2; i++) a[n - 1 - i] *= i / f2;
    return a;
  }
  const sat = (a, d) => { const n = Math.tanh(d); for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * d) / n; return a; };
  /* naadloze lus: laatste xf seconden kruisen met het begin */
  function loopify(raw, xfSec) { const xf = Math.round(xfSec * SR), n = raw.length - xf, o = new Float32Array(n); o.set(raw.subarray(0, n)); for (let i = 0; i < xf; i++) { const w = (i / xf) * Math.PI / 2; o[i] = raw[i] * Math.sin(w) + raw[n + i] * Math.cos(w); } return o; }
  function rmsNorm(a, r) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; const k = r / Math.sqrt(s / a.length + 1e-12); for (let i = 0; i < a.length; i++) a[i] *= k; return a; }
  function pinkRaw(n) { const a = new Float32Array(n); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; for (let i = 0; i < n; i++) { const w = wn(); b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; a[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; } return a; }
  function bell(f, dur, o) { o = o || {}; const r = o.ratio || 3.5, ix = o.idx == null ? 2 : o.idx, tau = o.tau || dur / 5, a = mk(dur); for (let i = 0; i < a.length; i++) { const t = i / SR; a[i] = Math.sin(TAU * f * t + ix * Math.exp(-t / (tau * 0.5)) * Math.sin(TAU * f * r * t)) * Math.exp(-t / tau) * (t < 0.004 ? t / 0.004 : 1); } return a; }
  /* stem: gloed-zaagtand door formantfilters */
  function vox(dur, fa, fb, forms, breath, pw) {
    let ph = 0; breath = breath || 0;
    const src = lay(dur, (t) => { ph += (fa + (fb - fa) * Math.min(1, t / dur)) / SR; if (ph >= 1) ph -= 1; return (2 * ph - 1) * (1 - breath) + wn() * breath; });
    const out = mk(dur);
    forms.forEach((fm) => { const c = Float32Array.from(src); bq(c, 'bp', fm[0], fm[1] || 6); const g = fm[2] == null ? 1 : fm[2]; for (let i = 0; i < out.length; i++) out[i] += c[i] * g; });
    for (let i = 0; i < out.length; i++) { const t = i / SR; out[i] *= (t < 0.012 ? t / 0.012 : 1) * Math.pow(Math.max(0, 1 - t / dur), pw || 1.4); }
    return out;
  }

  /* menselijke stem voor pijn en schrik: zaagtand met toonhoogte-jitter en ademruis door brede, meebewegende klinkerfilters
     (geen smalle, neusachtige resonantie). v0 -> v1 = klinker begin -> eind, f0(u) = toonhoogte over de tijd (u 0..1), env(t,dur) = volume */
  const VOW = { a: [730, 1090, 2440], o: [450, 800, 2830], u: [330, 720, 2530], e: [530, 1840, 2480], ae: [660, 1700, 2400], uh: [520, 1190, 2390], i: [300, 2200, 3000], A: [850, 1250, 2500] };
  function voice(dur, f0, v0, v1, o) {
    o = o || {}; const fem = o.fem ? 1 : 0, fk = fem ? 1.16 : 1, br = o.breath == null ? 0.2 : o.breath, jit = o.jitter == null ? 0.03 : o.jitter, vib = o.vib || 0, vf = o.vf || 6;
    let ph = 0;
    const src = lay(dur, (t) => {
      const f = f0(t / dur) * (1 + jit * wn() + vib * Math.sin(TAU * vf * t)); ph += f / SR; if (ph >= 1) ph -= 1;
      return (ph * 2 - 1) * (1 - br) + wn() * br;
    });
    const out = mk(dur), a = VOW[v0] || VOW.a, b = VOW[v1] || VOW.a;
    [[0, 4, 1], [1, 5, 0.75], [2, 6, 0.28]].forEach((fm) => {
      const c = Float32Array.from(src);
      sweep(c, 'bp', (t) => { const u = Math.min(1, t / dur); return (a[fm[0]] + (b[fm[0]] - a[fm[0]]) * u) * fk; }, fm[1]);
      for (let i = 0; i < out.length; i++) out[i] += c[i] * fm[2];
    });
    const env = o.env || ((t) => (t < 0.008 ? t / 0.008 : 1) * Math.exp(-t / (dur * 0.38)));
    for (let i = 0; i < out.length; i++) out[i] *= env(i / SR, dur);
    if (o.drive) sat(out, o.drive);
    return bq(out, 'lp', 5200, 0.7);
  }
  /* stem onder pijn en schrik: glottispuls (afgeleide van een Rosenberg-golf: scherpe sluiting) met jitter per periode, toonhoogte-drift, kraak (om-en-om
     periodes), ruwheid (AM) en ademruis, door meebewegende klinkerfilters. f0(u) = toonhoogte, o.creak(u) / getal = kraak 0..1, o.rough = ruwheid 0..1,
     o.onset = hoeveelheid 'h'-ruis aan het begin. Geen vibrato: echte kreten zijn onregelmatig, zangerig klinkt als sirene of 'oink'. */
  function pain(dur, f0, v0, v1, o) {
    o = o || {}; const fem = o.fem ? 1 : 0, fk = fem ? 1.14 : 1, br = o.breath == null ? 0.2 : o.breath, jit = o.jitter == null ? 0.04 : o.jitter, rough = o.rough || 0, rf = o.rf || 72;
    const cr = typeof o.creak === 'function' ? o.creak : () => o.creak || 0, Tp = 0.42, Tn = o.pressed ? 0.1 : 0.17;
    let ph = 0, per = 0, amp = 1, n = 0, dr = 0;
    const src = lay(dur, (t) => {
      const u = t / dur; dr = dr * 0.999 + wn() * 0.0005;
      ph += f0(u) * (1 + dr + per) / SR;
      if (ph >= 1) { ph -= 1; n++; const c = cr(u); per = jit * 1.6 * wn() + (n & 1 ? 1 : -1) * c * 0.07; amp = 1 - rnd() * 0.2 - (n & 1 ? c * 0.45 : 0); }
      let g = 0; if (ph < Tp) g = 0.5 * Math.PI / Tp * Math.sin(Math.PI * ph / Tp); else if (ph < Tp + Tn) g = -Math.PI / (2 * Tn) * Math.sin(Math.PI / 2 * (ph - Tp) / Tn);
      return g * amp * (1 - br) * 0.4 + wn() * br * 1.6;
    });
    const out = mk(dur), a = VOW[v0] || VOW.a, b = VOW[v1] || VOW.a;
    [[0, 7, 1], [1, 9, 0.8], [2, 10, 0.45], [3, 11, 0.2]].forEach((fm) => {
      const c = Float32Array.from(src);
      sweep(c, 'bp', (t) => { const u = Math.min(1, t / dur); return fm[0] > 2 ? 3500 * fk : (a[fm[0]] + (b[fm[0]] - a[fm[0]]) * u) * fk; }, fm[1]);
      for (let i = 0; i < out.length; i++) out[i] += c[i] * fm[2];
    });
    if (rough) for (let i = 0; i < out.length; i++) out[i] *= 1 - rough * (0.5 + 0.5 * Math.sin(TAU * rf * i / SR));
    norm(out, 1);
    if (o.onset) { const hb = bq(nz(0.06, 0.014, 0.002), 'bp', 1800, 0.7); for (let i = 0; i < hb.length && i < out.length; i++) out[i] += hb[i] * o.onset; }
    const env = o.env || ((t, d) => Math.min(1, t / 0.008) * Math.exp(-t / (d * 0.4)));
    for (let i = 0; i < out.length; i++) out[i] *= env(i / SR, dur);
    if (o.drive) sat(out, o.drive);
    return bq(bq(out, 'hp', 70, 0.7), 'lp', 6200, 0.7);
  }
  const arc = (a, b, pk) => (u) => (a + (b - a) * u) * (1 + (pk || 0) * Math.sin(Math.PI * u));   // toonhoogte: van a naar b, met een boog

  /* ================= voorgerenderde geluiden ================= */
  const B = A.B, Q = [];
  const job = (fn) => Q.push(fn);
  const toBuf = (a) => { const b = A.ctx.createBuffer(1, a.length, SR); b.getChannelData(0).set(a); return b; };
  const def = (name, n, fn) => job(() => { B[name] = []; for (let i = 0; i < n; i++) B[name].push(toBuf(fn(i))); });
  function runQ(sync) {
    if (sync) { while (Q.length) Q.shift()(); A.ready = true; return; }
    (function step() { const t0 = performance.now(); while (Q.length && performance.now() - t0 < 14) { try { Q.shift()(); } catch (e) { console.error(e); } } if (Q.length) setTimeout(step, 6); else A.ready = true; })();
  }
  const J = () => 0.9 + rnd() * 0.2;
  const GU = {  // pistool, uzi, jachtgeweer: scherpe tik + lichaam + zacht uitdovend staartje (geen ruis-galm)
    shot: [0.011, 0.9, 220, 52, 0.035, 0.09, 0.9, 0.34, 0.9],
    uzi: [0.007, 0.8, 190, 70, 0.025, 0.05, 0.8, 0.22, 0.28],
    shotgun: [0.02, 1, 160, 40, 0.06, 0.16, 1.1, 0.34, 1.3],
  };
  function buildAll() {
    Object.keys(GU).forEach((k) => { const g = GU[k]; def(k, k === 'shotgun' ? 2 : 3, () => { const j = J(); const crack = bq(bq(nz(0.12, g[0] * j), 'hp', 900), 'lp', 7500), body = sws(0.35, g[2] * j, g[3], g[4], g[5], 1), tail = sweep(nz(g[8], g[7] * 0.7), 'lp', (t) => 2600 * Math.exp(-t * 5) + 240, 0.7); return fit(sat(mix(g[8] + 0.05, [[crack, 0.9], [body, 0.9], [tail, 0.34, 0.01]]), 1.4), 0.9); }); });
    def('punch', 4, () => { const j = J(); return fit(mix(0.3, [[sws(0.25, 140 * j, 48, 0.03, 0.07, 1), 1], [bq(nz(0.1, 0.02), 'lp', 1100), 0.7], [bq(nz(0.03, 0.006), 'bp', 2400, 1), 0.3]]), 0.9); });
    /* kogel in een lichaam: geen 'plink' of piep maar een dof, nat inslaggeluid: lijfdreun + klap op vlees + scherpe tik + nat plofje erachteraan */
    def('bhit', 5, (v) => { const j = J(); return fit(mix(0.26, [[sws(0.18, (118 + v * 6) * j, 50, 0.03, 0.05, 1, 0.002), 0.95], [bq(nz(0.1, 0.02, 0.001), 'bp', 620 + v * 110, 0.9), 0.8], [bq(nz(0.012, 0.0025, 0.0004), 'hp', 2400), 0.3], [bq(nz(0.1, 0.034, 0.01), 'bp', 360 + v * 30, 1.2), 0.5, 0.014], [bq(nz(0.035, 0.009, 0.002), 'bp', 1800, 1.4), 0.2, 0.05]]), 0.72); });
    // ---- botsgeluiden: elk soort klap klinkt anders (minstens 3 varianten, wisselend) ----
    def('klap', 4, (v) => { const j = J(); return fit(mix(0.14, [[bq(bq(nz(0.09, 0.013, 0.0008), 'bp', 2300 + v * 260, 1.1), 'hp', 1100), 1], [sws(0.05, 620 * j, 320, 0.01, 0.014, 0.5, 0.001), 0.4], [bq(nz(0.07, 0.02), 'lp', 650), 0.22]]), 0.8); });   // vlakke hand op vlees: scherp 'klap'
    def('trap', 3, (v) => { const j = J(); return fit(mix(0.34, [[sws(0.3, (110 + v * 9) * j, 38, 0.045, 0.1, 1, 0.002), 1], [bq(nz(0.15, 0.032, 0.002), 'lp', 720), 0.8], [bq(nz(0.09, 0.02), 'bp', 1500, 0.8), 0.25, 0.005]]), 0.9); });   // zware dof 'poef' + stofgeruis
    /* auto over iemand heen: zware dreun + metalen/plastic bumper-gekraak + botten die knappen, dan komt het lichaam dof neer */
    def('run', 4, (v) => { const j = J();
      const crunch = mk(0.2), bones = mk(0.2);
      for (let k = 0; k < 4; k++) { const b = bq(nz(0.07, 0.015, 0.0005), 'bp', 800 + rnd() * 1500, 1.1), o = Math.round((k * 0.014 + rnd() * 0.01) * SR), g = 0.85 - k * 0.15; for (let i = 0; i < b.length && i + o < crunch.length; i++) crunch[i + o] += b[i] * g; }
      for (let k = 0; k < 3; k++) { const b = bq(nz(0.01, 0.0012, 0.0002), 'hp', 2200 + rnd() * 1500), o = Math.round((0.012 + rnd() * 0.09) * SR); for (let i = 0; i < b.length && i + o < bones.length; i++) bones[i + o] += b[i] * (0.6 + rnd() * 0.4); }
      return fit(mix(0.6, [[sws(0.34, (108 + v * 7) * j, 34, 0.045, 0.12, 1.2, 0.001), 1], [bq(nz(0.1, 0.022, 0.001), 'bp', 250, 0.9), 0.9], [crunch, 0.55], [bones, 0.55], [sws(0.26, 74 * j, 32, 0.05, 0.1, 0.9, 0.002), 0.6, 0.17], [bq(nz(0.13, 0.04, 0.004), 'lp', 480), 0.5, 0.17], [sweep(nz(0.22, 0.08, 0.02), 'bp', (t) => 2300 * Math.exp(-t * 6) + 350, 0.8), 0.2, 0.19]]), 0.95); });
    /* lichaam valt op de grond: dof, wat kleding-geruis */
    def('bodyfall', 3, (v) => { const j = J(); return fit(mix(0.5, [[sws(0.32, (96 + v * 8) * j, 38, 0.05, 0.09, 1, 0.002), 1], [bq(nz(0.13, 0.03, 0.003), 'lp', 600), 0.7], [sweep(nz(0.3, 0.09, 0.02), 'bp', (t) => 1700 * Math.exp(-t * 5) + 300, 0.8), 0.28, 0.02], [bq(nz(0.04, 0.008), 'bp', 1100, 1), 0.22, 0.035]]), 0.8); });
    def('burnfx', 3, (v) => { const pops = mk(0.8); for (let k = 0; k < 14; k++) { const t0 = rnd() * 0.65, pp = bq(nz(0.012, 0.003), 'bp', 2200 + rnd() * 2200, 1.5); for (let i = 0; i < pp.length && i + Math.round(t0 * SR) < pops.length; i++) pops[i + Math.round(t0 * SR)] += pp[i] * (0.4 + rnd() * 0.6); } return fit(mix(0.8, [[sweep(nz(0.7, 0.24, 0.03), 'bp', (t) => 380 + 1300 * Math.exp(-t * 4) + v * 90, 0.9), 1], [pops, 0.7]]), 0.8); });   // vlammen: 'woesj' met geknetter
    def('whoosh', 3, (v) => fit(sweep(nz(0.17, 0.055, 0.025), 'bp', (t) => 700 + 1100 * Math.exp(-t * 16) + v * 120, 0.9), 0.55));   // lucht verplaatst door een zwaaiende arm of been
    // ---- stemmen: man ('vm_') en vrouw ('vf_'); hit = 'oef / au' bij klappen en trappen, shot = korte pijnkreun bij een kogel, run = schrikgil die door de klap wordt afgekapt,
    //      burn = ruwe gil in vlammen, die = laatste kreun/uitademing als je neergaat ----
    [0, 1].forEach((fem) => {
      const g = fem ? 'vf_' : 'vm_', K = fem ? 1.9 : 1, M = { fem };
      const wob = (n) => { const w = Array.from({ length: n + 2 }, () => wn()); return (u) => { const x = u * n, i = Math.floor(x); return w[i] + (w[i + 1] - w[i]) * (x - i); }; };   // trage, onregelmatige toonhoogte-zwabber (geen zangerige vibrato)
      def(g + 'hit', 4, (v) => { const j = J() * K, R = { oof: ['o', 'uh', 0.34, 0.16, 0.24], ugh: ['uh', 'uh', 0.3, 0.18, 0.2], ah: ['a', 'o', 0.24, 0.2, 0.28], hnf: ['uh', 'o', 0.6, 0.14, 0.16] }[['oof', 'ugh', 'ah', 'hnf'][v]];
        return fit(voice(R[3], arc(135 * j, 92 * j, v === 2 ? 0.18 : 0.05), R[0], R[1], Object.assign({ breath: R[2], jitter: v === 1 ? 0.06 : 0.03, env: (t, d) => (t < 0.006 ? t / 0.006 : 1) * Math.exp(-t / (d * R[4])) }, M)), 0.9); });
      // kogel: kort, geperst en dof; toonhoogte zakt direct, op het eind kraakt de stem. Geen vloeiende 'aah'.
      def(g + 'shot', 5, (v) => { const j = J() * K, R = [
        { d: 0.24, a: 175, b: 98, v0: 'uh', v1: 'uh', br: 0.3, cr: 0.55, pr: 1 },    // 'ugh!'
        { d: 0.30, a: 190, b: 104, v0: 'A', v1: 'uh', br: 0.26, cr: 0.6 },           // 'agh!'
        { d: 0.20, a: 150, b: 98, v0: 'uh', v1: 'o', br: 0.7, cr: 0.3 },             // 'hunh' (adem eruit)
        { d: 0.32, a: 168, b: 90, v0: 'o', v1: 'u', br: 0.32, cr: 0.8 },             // 'ooh'
        { d: 0.40, a: 200, b: 100, v0: 'A', v1: 'o', br: 0.3, cr: 0.75 }][v];        // 'aargh'
        return fit(pain(R.d, (u) => (R.b + (R.a - R.b) * Math.exp(-u * 4.5)) * j, R.v0, R.v1, Object.assign({ breath: R.br, jitter: 0.045, creak: (u) => R.cr * Math.max(0, (u - 0.35) / 0.65), pressed: R.pr, drive: 1.4, onset: 0.55, env: (t, d) => Math.min(1, t / 0.006) * Math.pow(Math.max(0, 1 - t / d), 0.7) }, M)), 0.92); });
      // aangereden: schrikgil, hoog en geperst, ruw; kort: hij wordt door de klap afgekapt
      def(g + 'run', 4, (v) => { const j = J() * K, R = [
        { d: 0.34, a: 250, p: 330, e: 205, v0: 'A', v1: 'a', br: 0.22, ro: 0.3 },     // 'AAH!'
        { d: 0.28, a: 230, p: 300, e: 190, v0: 'A', v1: 'uh', br: 0.42, ro: 0.2 },    // 'HAH!'
        { d: 0.36, a: 280, p: 360, e: 230, v0: 'e', v1: 'A', br: 0.2, ro: 0.35 },     // 'EEAH!'
        { d: 0.30, a: 215, p: 285, e: 170, v0: 'o', v1: 'A', br: 0.25, ro: 0.3 }][v]; // 'OAH!'
        const w = wob(5);
        return fit(pain(R.d, (u) => (R.a + (R.p - R.a) * (1 - Math.exp(-u * 14)) - (R.p - R.e) * u) * j * (1 + 0.03 * w(u)), R.v0, R.v1, Object.assign({ breath: R.br, jitter: 0.06, rough: R.ro, rf: 66 + v * 5, drive: 2, onset: 0.5, env: (t, d) => Math.min(1, t / 0.006) * (t > d - 0.03 ? Math.max(0, (d - t) / 0.03) : 1) * (1 - 0.25 * (t / d)) }, M)), 0.95); });
      // brandend: lange, ruwe, paniekerige gil met onregelmatige toonhoogte, adembreuken en een hees einde
      def(g + 'burn', 3, (v) => { const j = J() * K, d = [1.25, 1.45, 1.1][v], base = [320, 345, 300][v], w = wob(9), w2 = wob(23);
        const gaps = [[0.42, 0.07], [0.83, 0.08], [1.04, 0.06]].filter((x) => x[0] < d - 0.1);
        const o = pain(d, (u) => base * j * (1 + 0.2 * (1 - Math.exp(-u * 9)) + 0.09 * w(u) + 0.03 * w2(u)) * (1 - 0.4 * Math.max(0, (u - 0.82) / 0.18)), v === 1 ? 'a' : 'A', v === 2 ? 'ae' : 'a', Object.assign({ breath: 0.22, jitter: 0.08, rough: 0.35, rf: 78 + v * 6, creak: (u) => Math.max(0, (u - 0.85) / 0.15) * 0.8, drive: 2.3, onset: 0.4, env: (t) => { let e = Math.min(1, t / 0.012) * (t > d - 0.25 ? Math.max(0, (d - t) / 0.25) : 1); for (const gp of gaps) if (t > gp[0] && t < gp[0] + gp[1]) e *= 0.08; return e * (0.88 + 0.12 * Math.sin(TAU * 11 * t)); } }, M));
        gaps.forEach((gp) => { const ga = sweep(nz(gp[1] + 0.03, gp[1] * 0.6, 0.012), 'bp', (t) => 900 + 1300 * Math.min(1, t / gp[1]), 1); const off = Math.round(gp[0] * SR); for (let i = 0; i < ga.length && i + off < o.length; i++) o[i + off] += ga[i] * 0.55; });
        return fit(o, 0.92); });
      // doodgaan: lage, wegzakkende kreun met stemkraak en een laatste uitademing
      def(g + 'die', 3, (v) => { const j = J() * K, R = [{ d: 0.55, a: 125, b: 68, v0: 'uh', v1: 'o' }, { d: 0.7, a: 135, b: 62, v0: 'A', v1: 'uh' }, { d: 0.46, a: 118, b: 72, v0: 'o', v1: 'u' }][v];
        const o = pain(R.d, (u) => (R.b + (R.a - R.b) * Math.exp(-u * 3.2)) * j, R.v0, R.v1, Object.assign({ breath: 0.42, jitter: 0.06, creak: (u) => 0.25 + 0.75 * u, drive: 1.2, onset: 0.3, env: (t, d) => Math.min(1, t / 0.015) * Math.exp(-t / (d * 0.42)) * Math.min(1, (d - t) / 0.1) }, M));
        const ex = sweep(nz(0.35, 0.12, 0.03), 'bp', (t) => 800 - 350 * t, 0.7), off = Math.round(R.d * 0.45 * SR);
        const out = mk(R.d + 0.12); for (let i = 0; i < o.length; i++) out[i] += o[i] * 0.8; for (let i = 0; i < ex.length && i + off < out.length; i++) out[i + off] += ex[i] * 0.35;
        return fit(out, 0.85); });
    });
    def('select', 4, (v) => fit(mix(0.09, [[sws(0.07, 520 + v * 45, 430, 0.012, 0.02, 1, 0.001), 1], [bq(nz(0.03, 0.006), 'lp', 2200), 0.25]]), 0.8));
    def('beep', 2, (v) => fit(bell(960 + v * 90, 0.16, { idx: 0.6, tau: 0.04 }), 0.8));
    def('slot', 3, () => fit(bq(nz(0.05, 0.009), 'bp', 1500 + rnd() * 1700, 3), 0.8));
    def('cash', 2, (v) => fit(mix(0.6, [[bell(2349 + v * 40, 0.5, { ratio: 2.76, idx: 0.7, tau: 0.11 }), 1], [bell(3136, 0.4, { ratio: 2.76, idx: 0.5, tau: 0.09 }), 0.6, 0.07], [bq(nz(0.02, 0.004), 'bp', 4000, 1), 0.2]]), 0.85));
    def('buy', 2, () => fit(mix(0.75, [[bq(nz(0.03, 0.006), 'bp', 2800, 1), 0.5], [bell(2637, 0.6, { ratio: 2.76, idx: 0.7, tau: 0.16 }), 1, 0.03], [bell(3520, 0.5, { ratio: 2.76, idx: 0.5, tau: 0.13 }), 0.6, 0.1]]), 0.85));
    def('bad', 2, (v) => fit(mix(0.5, [[bq(sws(0.3, 196, 150, 0.2, 0.12, 1, 0.01), 'lp', 900), 1], [bq(sws(0.35, 147, 105, 0.2, 0.14, 1, 0.01), 'lp', 800), 1, 0.13]]), 0.8));
    def('ok', 1, () => fit(mix(0.9, [[bell(659, 0.7, { idx: 1.1, tau: 0.17 }), 1], [bell(880, 0.8, { idx: 1.1, tau: 0.2 }), 1, 0.09]]), 0.85));
    def('pickup', 2, (v) => fit(mix(0.8, [[bell(880 + v * 30, 0.4, { idx: 1, tau: 0.1 }), 1], [bell(1319 + v * 30, 0.6, { idx: 1, tau: 0.2 }), 1, 0.06]]), 0.85));
    def('gold', 1, () => fit(mix(1.2, [784, 988, 1175, 1568].map((f, i) => [bell(f, 0.7, { idx: 0.9, tau: 0.2 }), 1, i * 0.06])), 0.85));
    def('win', 1, () => fit(mix(1.9, [523, 659, 784, 1047].map((f, i) => [bell(f, 1.2, { idx: 0.8, tau: 0.4 }), 0.8, i * 0.1]).concat([[bq(sws(1.5, 262, 262, 1, 0.8, 0.5, 0.1), 'lp', 900), 0.5]])), 0.85));
    def('lose', 1, () => fit(mix(1.2, [[bq(sws(1.1, 330, 110, 0.5, 0.45, 0.7, 0.03), 'lp', 700), 1], [sws(1.1, 82, 45, 0.4, 0.5, 0.8, 0.02), 0.8]]), 0.85));
    [440, 523, 659, 784].forEach((f, l) => def('rapHit' + l, 1, () => fit(mix(0.6, [[bell(f, 0.5, { idx: 1.1, tau: 0.14 }), 1], [bell(f * 2, 0.4, { idx: 0.6, tau: 0.08 }), 0.3]]), 0.85)));
    def('rapPerf', 1, () => fit(bell(1568, 0.5, { idx: 0.5, tau: 0.1 }), 0.7));
    def('rapMiss', 1, () => fit(bq(sws(0.3, 120, 62, 0.06, 0.1, 1, 0.004), 'lp', 600), 0.8));
    def('crash', 3, () => { let bodies = []; for (let k = 0; k < 4; k++) { const f = 500 + rnd() * 2600, a = bq(nz(0.4, 0.05 + rnd() * 0.08), 'bp', f, 7); bodies.push([a, 0.7, rnd() * 0.05]); } const tink = []; for (let k = 0; k < 6; k++) tink.push([bell(3000 + rnd() * 3500, 0.2, { ratio: 2.3, idx: 0.4, tau: 0.05 }), 0.12, 0.03 + rnd() * 0.25]); return fit(mix(0.7, [[sws(0.3, 110, 40, 0.05, 0.1, 1), 1], [bq(nz(0.2, 0.03), 'lp', 1800), 0.6]].concat(bodies, tink)), 0.9); });
    def('boom', 2, () => fit(sat(mix(2.4, [[sweep(nz(2.2, 0.55), 'lp', (t) => 1800 * Math.exp(-t * 3.2) + 50, 0.8), 1], [sws(1.6, 70, 26, 0.35, 0.45, 1.1, 0.004), 1], [bq(lay(1.8, (t) => (rnd() < 0.002 ? wn() * Math.exp(-t / 0.5) : 0)), 'lp', 2500), 0.7, 0.1]]), 1.4), 0.9));
    const hornBuf = (len, rel) => lay(len, (t) => { let s = 0; for (let h = 1; h <= 7; h++) s += (Math.sin(TAU * 420 * h * t) + Math.sin(TAU * 531 * h * t)) / h; return s * (t < 0.012 ? t / 0.012 : 1) * (t > len - rel ? Math.max(0, (len - t) / rel) : 1); });
    def('hornS', 1, () => fit(bq(hornBuf(0.2, 0.05), 'lp', 2200), 0.85));
    def('hornD', 1, () => fit(bq(mix(0.46, [[hornBuf(0.15, 0.04), 1], [hornBuf(0.2, 0.05), 1, 0.25]]), 'lp', 2200), 0.85));
    def('horn', 1, () => { const a = lay(0.6, (t) => { let s = 0; for (let h = 1; h <= 7; h++) s += (Math.sin(TAU * 420 * h * t) + Math.sin(TAU * 531 * h * t)) / h; return s * (t < 0.015 ? t / 0.015 : 1) * (t > 0.45 ? Math.max(0, 1 - (t - 0.45) / 0.14) : 1); }); return fit(bq(a, 'lp', 2200), 0.85); });
    def('door', 2, () => fit(mix(0.28, [[sws(0.22, 150, 55, 0.03, 0.05, 1), 1], [bq(nz(0.12, 0.025), 'lp', 600), 0.7], [bq(nz(0.012, 0.003), 'hp', 2500), 0.25, 0.015]]), 0.9));
    def('carDoor', 2, () => fit(mix(0.4, [[sws(0.3, 120, 45, 0.04, 0.09, 1), 1], [bq(nz(0.15, 0.05), 'lp', 500), 0.8], [bq(nz(0.012, 0.003), 'hp', 2500), 0.35, 0.06], [bq(nz(0.01, 0.003), 'bp', 3200, 2), 0.25, 0.1]]), 0.9));
    /* voetstappen per ondergrond: 6 varianten elk */
    def('st_asph', 6, () => { const j = J(); return fit(mix(0.2, [[bq(nz(0.03, 0.006 * j, 0.0012), 'bp', 1700 * j, 0.8), 0.8], [sws(0.08, 270 * j, 150, 0.016, 0.022, 0.7, 0.002), 0.8], [bq(nz(0.1, 0.04, 0.008), 'lp', 1300), 0.2, 0.014], [bq(nz(0.02, 0.005, 0.001), 'bp', 2000, 0.9), 0.25, 0.085], [sws(0.05, 310 * j, 190, 0.012, 0.016, 0.4, 0.002), 0.3, 0.084]]), 0.5); });
    def('st_tile', 6, () => { const j = J(); return fit(mix(0.2, [[bq(nz(0.028, 0.005 * j, 0.0012), 'bp', 2000 * j, 0.8), 0.85], [sws(0.07, 300 * j, 170, 0.014, 0.02, 0.6, 0.002), 0.75], [bq(nz(0.09, 0.035, 0.008), 'lp', 1400), 0.16, 0.012], [bq(nz(0.018, 0.004, 0.001), 'bp', 2300, 0.9), 0.25, 0.08], [sws(0.045, 340 * j, 210, 0.011, 0.014, 0.35, 0.002), 0.28, 0.079]]), 0.5); });
    def('st_grass', 6, () => { const j = J(); return fit(mix(0.26, [[bq(bq(bq(nz(0.22, 0.075 * j, 0.04), 'bp', 1050 * j, 0.6), 'hp', 380), 'lp', 2600), 0.85], [bq(lay(0.2, (t) => (rnd() < 0.014 ? wn() * Math.exp(-t / 0.09) : 0)), 'bp', 2200, 0.7), 0.1, 0.015], [sws(0.09, 85, 52, 0.02, 0.03, 0.22, 0.008), 0.22, 0.01]]), 0.3); });
    def('st_sand', 6, () => { const j = J(); return fit(mix(0.26, [[bq(bq(nz(0.2, 0.06 * j, 0.01), 'hp', 1400), 'lp', 6000), 0.7], [bq(lay(0.2, (t) => (rnd() < 0.02 ? wn() * Math.exp(-t / 0.08) : 0)), 'hp', 2500), 0.5]]), 0.75); });
    def('st_water', 4, () => { const j = J(); return fit(mix(0.4, [[sweep(nz(0.35, 0.1, 0.01), 'bp', (t) => 500 + 1500 * t, 1.2), 0.8], [sws(0.15, 380 * j, 900 * j, 0.05, 0.04, 0.5, 0.004), 0.5]]), 0.8); });
    def('blip', 6, (v) => fit(vox(0.075, 260, 250, [[420 + v * 110, 5, 1], [1400 + v * 190, 7, 0.45]], 0.05, 0.9), 0.7));
    /* nieuwe gameplay-geluiden */
    def('jump', 2, () => { const j = J(); return fit(mix(0.3, [[vox(0.17, 150 * j, 240 * j, [[480, 6, 1], [920, 8, 0.7]], 0.15, 0.8), 1], [bq(nz(0.2, 0.06, 0.03), 'bp', 1400, 0.8), 0.25]]), 0.85); });
    def('skid', 3, () => { const f = 1250 + rnd() * 500; return fit(mix(0.7, [[bq(nz(0.7, 0.28, 0.06), 'bp', f, 7), 1], [bq(nz(0.7, 0.2, 0.05), 'bp', f * 1.5, 5), 0.5]]), 0.8); });
    def('land', 3, () => fit(mix(0.25, [[sws(0.2, 100, 48, 0.03, 0.06, 1), 1], [bq(nz(0.1, 0.02), 'lp', 900), 0.7], [bq(nz(0.04, 0.008), 'bp', 2000, 1), 0.3]]), 0.9));
    def('smoke', 2, () => fit(mix(1.1, [[sweep(lay(1.0, (t) => wn() * Math.sin(Math.PI * Math.min(1, t))), 'bp', (t) => 380 + 650 * t, 1.1), 1], [bq(lay(1.0, (t) => (t < 0.35 && rnd() < 0.005 ? wn() : 0)), 'bp', 1800, 0.8), 0.2]]), 0.55));
    def('exhale', 2, () => fit(sweep(nz(1.7, 0.5, 0.18), 'bp', (t) => 1200 - 500 * t, 0.8), 0.75));
    def('cough', 3, () => fit(mix(0.75, [[vox(0.14, 170, 110, [[700, 6, 1], [1300, 8, 0.7]], 0.45, 1), 1], [vox(0.18, 150, 95, [[650, 6, 1], [1250, 8, 0.7]], 0.5, 1.2), 0.9, 0.22], [bq(nz(0.5, 0.12), 'bp', 1800, 1.2), 0.15]]), 0.9));
    def('eat', 2, () => { const parts = []; [0, 0.17, 0.36].forEach((t0) => { parts.push([bq(nz(0.09, 0.02), 'bp', 1500 + rnd() * 900, 1.1), 0.8, t0]); parts.push([sws(0.07, 160, 90, 0.02, 0.03, 0.5), 0.6, t0]); }); return fit(mix(0.6, parts), 0.85); });
    def('klapper', 2, () => fit(mix(1.1, [[sweep(nz(1.0, 0.4, 0.08), 'lp', (t) => 4800 * Math.exp(-t * 1.7) + 700, 0.9), 1], [bq(lay(0.9, (t) => (rnd() < 0.004 ? wn() * Math.exp(-t / 0.4) : 0)), 'hp', 1500), 0.5], [sws(0.5, 95, 60, 0.15, 0.2, 0.7, 0.02), 0.5]]), 0.85));
    def('rpg', 2, () => fit(mix(1.3, [[sweep(nz(1.1, 0.5, 0.02), 'lp', (t) => 4200 * Math.exp(-t * 2.4) + 400, 0.9), 1], [sws(0.45, 150, 48, 0.02, 0.12, 0.9, 0.004), 0.9], [bq(nz(0.9, 0.3, 0.1), 'bp', 1400, 1), 0.35, 0.05]]), 0.9));
    def('chill', 1, () => { const parts = [196, 247, 294, 370, 494].map((f, i) => [sws(2.2, f * 1.002, f * 1.002, 1, 0.8, 0.4, 0.35), 0.5, i * 0.05]).concat([[sws(2.2, f2(196), f2(196), 1, 0.8, 0.4, 0.35), 0.4], [bell(1568, 1.6, { idx: 0.6, tau: 0.5 }), 0.25, 0.3]]); return fit(bq(mix(2.3, parts), 'lp', 1700), 0.75); });
    def('snore', 2, () => { const ex = bq(mix(1.3, [[lay(1.2, (t) => ((2 * ((48 * t) % 1) - 1) * 0.6 + wn() * 0.4) * Math.sin(Math.PI * Math.min(1, t / 1.2)) * (1 + 0.4 * Math.sin(TAU * 22 * t))), 1]]), 'lp', 420, 0.8); const inh = sweep(lay(1.1, (t) => wn() * Math.sin(Math.PI * Math.min(1, t / 1.1)) * (0.6 + 0.4 * Math.sin(TAU * 26 * t))), 'lp', (t) => 320 + 400 * t, 0.8); return fit(mix(2.6, [[inh, 0.8, 0], [ex, 1, 1.2]]), 0.8); });
    def('bell', 1, () => fit(mix(1.4, [[bell(2093, 1.0, { idx: 1.4, tau: 0.28 }), 1], [bell(2637, 0.9, { idx: 1.2, tau: 0.25 }), 0.8, 0.12]]), 0.85));
    def('tape', 2, () => fit(mix(0.3, [[bq(nz(0.02, 0.004), 'bp', 3000, 1), 0.6], [bq(nz(0.02, 0.004), 'bp', 2400, 1), 0.5, 0.07], [sws(0.14, 900, 1800, 0.05, 0.08, 0.3, 0.01), 0.35, 0.1]]), 0.8));
    def('dig', 2, () => fit(mix(0.5, [[bq(nz(0.35, 0.15, 0.03), 'bp', 800, 0.7), 0.7], [sws(0.15, 110, 60, 0.03, 0.06, 0.6), 0.6, 0.15]]), 0.8));
    /* beat-onderdelen voor de rap-battle */
    def('kick', 1, () => fit(mix(0.4, [[sws(0.35, 130, 42, 0.04, 0.12, 1), 1], [bq(nz(0.01, 0.003), 'lp', 3000), 0.3]]), 0.9));
    def('snare', 1, () => fit(mix(0.25, [[bq(nz(0.2, 0.05), 'bp', 1900, 0.6), 0.8], [sws(0.12, 210, 150, 0.03, 0.04, 0.5), 0.6]]), 0.9));
    def('hat', 1, () => fit(bq(nz(0.08, 0.015), 'hp', 7500), 0.8));
    const BASS = [33, 29, 36, 31], CH = [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 64]];
    BASS.forEach((n, i) => def('bass' + i, 1, () => { const f = mtof(n); return fit(bq(lay(0.5, (t) => Math.sin(TAU * f * t) * Math.exp(-t / 0.25) + 0.3 * Math.sin(TAU * 2 * f * t) * Math.exp(-t / 0.1)), 'lp', 500), 0.85); }));
    CH.forEach((c, i) => def('chord' + i, 1, () => fit(bq(mix(0.8, c.map((n, k) => [lay(0.75, (t) => (Math.sin(TAU * mtof(n) * t) + 0.12 * Math.sin(TAU * 3 * mtof(n) * t)) * Math.exp(-t / 0.35) * Math.min(1, t / 0.02)), 1, k * 0.012])), 'lp', 1800), 0.8)));
    /* buiten-geluiden (eenmalig) */
    def('bird', 7, () => { const a = mk(0.9), n = 2 + ((rnd() * 5) | 0), base = 1700 + rnd() * 1600, up = rnd() < 0.5; let t0 = 0.02; for (let c = 0; c < n; c++) { const d = 0.04 + rnd() * 0.06, f0 = base * (0.85 + rnd() * 0.4), f1 = f0 * (up ? 1.3 + rnd() * 0.4 : 0.6 + rnd() * 0.2), s0 = Math.round(t0 * SR), L = Math.round(d * SR); let ph = 0; for (let i = 0; i < L && s0 + i < a.length; i++) { const u = i / L, e = Math.sin(Math.PI * u); ph += TAU * (f0 + (f1 - f0) * u) / SR; a[s0 + i] += Math.sin(ph + 0.35 * Math.sin(ph * 2.01)) * e * e * 0.5; } t0 += d + 0.03 + rnd() * 0.07; } return fit(bq(bq(a, 'lp', 4200), 'lp', 4200), 0.6); });
    def('dog', 3, (v) => { const parts = []; const bk = v === 2 ? [0, 0.34] : [0, 0.3, 0.6]; bk.forEach((t0) => parts.push([vox(0.17, 420 * J(), 250, [[700, 5, 1], [1400, 7, 0.6], [2600, 8, 0.3]], 0.35, 1), 1, t0])); return fit(bq(mix(0.9, parts), 'lp', 3000), 0.8); });
    def('crow', 2, () => { const caw = (t0) => [lay(0.4, (t) => 0), 0, t0]; const one = vox(0.4, 620, 520, [[900, 6, 1], [1700, 8, 0.7]], 0.2, 0.7); for (let i = 0; i < one.length; i++) one[i] *= 0.65 + 0.35 * Math.sin(TAU * 70 * i / SR); return fit(mix(1.0, [[one, 1], [one, 0.9, 0.55]]), 0.8); });
    def('owl', 2, () => { const hoot = (d, f) => lay(d, (t) => Math.sin(TAU * f * t + 2 * Math.sin(TAU * 5 * t)) * Math.sin(Math.PI * Math.min(1, t / d)) * 0.8); return fit(bq(mix(2.0, [[hoot(0.35, 420), 1], [hoot(0.3, 400), 0.9, 0.55], [hoot(0.7, 370), 1, 1.1]]), 'lp', 900), 0.7); });
    def('farsiren', 1, () => { let ph = 0; const a = lay(7.5, (t) => { const hi = Math.floor(t / 0.7) % 2, tg = hi ? 880 : 660, dop = 1.03 - 0.06 * (t / 7.5); ph += TAU * tg * dop / SR; let s = 0; for (let h = 1; h <= 6; h++) s += Math.sin(ph * h) / h; return s * Math.pow(Math.sin(Math.PI * t / 7.5), 2); }); return fit(bq(a, 'lp', 1300), 0.6); });
    def('church', 1, () => fit(bq(mix(6.2, [[bell(196, 6, { ratio: 2.4, idx: 1.8, tau: 1.4 }), 1], [bell(392, 5, { ratio: 2.4, idx: 1, tau: 0.9 }), 0.4]]), 'lp', 2500), 0.8));
    /* lussen: roze ruis, krekels, geroezemoes, motoren */
    job(() => { B.pink = [toBuf(rmsNorm(loopify(pinkRaw(Math.round(SR * 6.5)), 0.5), 0.22))]; });
    job(() => { const raw = mk(7); for (let k = 0; k < 4; k++) { const f = 2700 + rnd() * 800, per = 0.65 + rnd() * 0.35, ph0 = rnd() * per, amp = 0.25 + rnd() * 0.15; for (let t0 = ph0; t0 < 7; t0 += per) for (let p = 0; p < 3 + (rnd() < 0.4 ? 1 : 0); p++) { const s0 = Math.round((t0 + p * 0.028) * SR), L = Math.round(0.014 * SR); for (let i = 0; i < L && s0 + i < raw.length; i++) raw[s0 + i] += Math.sin(TAU * f * i / SR) * Math.pow(Math.sin(Math.PI * i / L), 2) * amp; } } B.cricket = [toBuf(rmsNorm(loopify(bq(bq(raw, 'hp', 1800), 'lp', 3600), 0.5), 0.05))]; });
    job(() => { const N = Math.round(SR * 8.5), raw = new Float32Array(N); for (let v = 0; v < 6; v++) { const f0 = 105 + rnd() * 120, a = new Float32Array(N); let ph = 0, env = 0, tgt = 0, nextT = 0; const sy = 0.18 + rnd() * 0.1; for (let i = 0; i < N; i++) { const t = i / SR; if (t >= nextT) { tgt = rnd() < 0.3 ? 0 : 0.5 + rnd() * 0.5; nextT = t + sy * (0.7 + rnd() * 0.8) * (rnd() < 0.15 ? 3 : 1); } env += (tgt - env) * 0.0016; ph += (f0 * (1 + 0.12 * Math.sin(t * (0.8 + v * 0.13)))) / SR; if (ph >= 1) ph -= 1; a[i] = (2 * ph - 1) * env; } const c1 = bq(Float32Array.from(a), 'bp', 500 + rnd() * 200, 3), c2 = bq(Float32Array.from(a), 'bp', 1500 + rnd() * 400, 4); for (let i = 0; i < N; i++) raw[i] += c1[i] + 0.5 * c2[i]; } bq(raw, 'lp', 3000); B.babble = [toBuf(rmsNorm(loopify(raw, 0.5), 0.2))]; });
    const ENG = { hover: { f: 118, res: 760, tau: 0.005, jit: 0.34, click: 1.3, lp: 3400, drive: 1.3 }, car: { f: 38, res: 105, tau: 0.014, jit: 0.06, click: 0.35, lp: 1600, drive: 2.2 }, sport: { f: 58, res: 190, tau: 0.009, jit: 0.04, click: 0.5, lp: 2600, drive: 2.8 }, diesel: { f: 24, res: 80, tau: 0.022, jit: 0.1, click: 0.9, lp: 1200, drive: 1.8 }, bike: { f: 78, res: 330, tau: 0.006, jit: 0.07, click: 0.5, lp: 3200, drive: 2.5 } };
    Object.keys(ENG).forEach((k) => job(() => {
      const P = ENG[k], N = SR, a = new Float32Array(N), n = P.f, L = Math.round(0.12 * SR);
      for (let j = 0; j < n; j++) { const pos = (j / n + (rnd() - 0.5) * P.jit / n) * N, amp = (j % 2 ? 0.85 : 1) * (1 + (rnd() - 0.5) * P.jit * 3), s0 = Math.floor(pos); for (let i = 0; i < L; i++) { const t = i / SR, v = (Math.exp(-t / P.tau) * Math.sin(TAU * P.res * t) + P.click * wn() * Math.exp(-t / 0.0025)) * amp; a[(s0 + i + N) % N] += v; } }
      bq(a, 'lp', P.lp, 0.7); sat(a, P.drive); bq(a, 'hp', 28, 0.7); B['eng_' + k] = [toBuf(norm(a, 0.9))];
    }));
  }
  function f2(f) { return f * 0.5; }

  /* ================= keten en afspelen ================= */
  A.init = function (ctxIn, sync) {
    if (A.ctx) { if (A.ctx.resume && A.ctx.state === 'suspended') A.ctx.resume(); return; }
    try {
      let ctx = ctxIn;
      if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { ctx = new C({ latencyHint: 'playback' }); } catch (e) { ctx = new C(); } }
      A.ctx = ctx; SR = ctx.sampleRate;
      const pre = ctx.createGain(); pre.gain.value = 1;
      const lim = (A.lim = ctx.createDynamicsCompressor()); lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.14;
      const clip = ctx.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024) - 1, ax = Math.abs(x); cv[i] = ax < 0.75 ? x : Math.sign(x) * (0.75 + 0.25 * Math.tanh((ax - 0.75) / 0.25)); } clip.curve = cv; try { clip.oversample = '2x'; } catch (e) { /* */ }
      A.master = ctx.createGain(); A.master.gain.value = A.muted ? 0 : LOUD;
      pre.connect(lim); lim.connect(clip); clip.connect(A.master); A.master.connect(ctx.destination);
      // muziek: rechtstreeks naar de mix (geen compressor, geen galm)
      A.music = ctx.createGain(); A.music.gain.value = MUSIC; A.music.connect(pre);
      A.radioBus = ctx.createGain(); A.radioBus.gain.value = A.radioVol; A.radioBus.connect(A.music);   // alleen de autoradio: eigen volumeknop (0 - 150%)
      // sfx + geluidsbed: via de trip-filter (laagdoorlaat + zweverige echo, staat uit tot de trip begint)
      A.sfxBus = ctx.createGain(); A.sfxBus.gain.value = 0.9;
      A.fxBus = ctx.createGain(); A.fxBus.gain.value = 1; A.fxBus.connect(A.sfxBus);   // losse effecten: gaan zachter tijdens het rijden (radio en motor niet)
      A.ambBus = ctx.createGain(); A.ambBus.gain.value = 0; A.ambBus.connect(A.sfxBus);
      A.tripLP = ctx.createBiquadFilter(); A.tripLP.type = 'lowpass'; A.tripLP.frequency.value = 20000; A.tripLP.Q.value = 0.5;
      A.sfxBus.connect(A.tripLP); A.tripLP.connect(pre);
      const dl = ctx.createDelay(1), fb = ctx.createGain(), dlp = ctx.createBiquadFilter(), wet = (A.tripWet = ctx.createGain()), lfo = ctx.createOscillator(), lg = (A.tripLfoG = ctx.createGain());
      dl.delayTime.value = 0.28; fb.gain.value = 0.42; dlp.type = 'lowpass'; dlp.frequency.value = 2200; wet.gain.value = 0; lfo.frequency.value = 0.35; lg.gain.value = 0;
      A.tripLP.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(wet); wet.connect(pre); lfo.connect(lg); lg.connect(dl.delayTime); lfo.start();
      if (!B.pink) { buildAll(); runQ(!!sync); } else A.ready = true;
      A.inits.forEach((f) => { try { f(); } catch (e) { /* */ } });
    } catch (e) { console.error(e); A.ctx = null; }
  };
  A.setMuted = function (m) {
    A.muted = m; GT.store.set('muted', m);
    if (A.master) A.master.gain.setTargetAtTime(m ? 0 : LOUD, A.ctx.currentTime, 0.04);
    if (m) { A.setEngine(false); A.setSiren(false); }
    A.onMute && A.onMute(m);
  };
  A.duck = function (to, secs) {
    if (!A.ctx || !A.music) return; const t = A.ctx.currentTime;
    A.music.gain.cancelScheduledValues(t); A.music.gain.setTargetAtTime(MUSIC * to, t, 0.03); A.music.gain.setTargetAtTime(MUSIC, t + (secs || 0.6), 0.25);
  };
  const lastV = {};
  function pickB(name) { const L = B[name]; if (!L || !L.length) return null; let i = (rnd() * L.length) | 0; if (L.length > 1 && i === lastV[name]) i = (i + 1) % L.length; lastV[name] = i; return L[i]; }
  /* speelt een voorgerenderd geluid: o = {g, pan, rate, at (ctx-tijd), lp, vip} */
  function play(name, o) {
    o = o || {}; const ctx = A.ctx, buf = pickB(name); if (!ctx || !buf) return null;
    if (A.voices >= 30 && !o.vip) return null;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = o.rate || 1; g.gain.value = o.g == null ? 1 : o.g;
    let tail = g; s.connect(g);
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = 0.5; tail.connect(f); tail = f; }
    if (o.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); tail.connect(p); tail = p; }
    tail.connect(o.bus || A.fxBus || A.sfxBus);
    A.voices++; s.onended = () => { A.voices--; try { s.disconnect(); tail.disconnect(); } catch (e) { /* */ } };
    s.start(o.at || 0); return s;
  }
  A.play = play;

  const MAP = { shot: ['shot', 1.2], uzi: ['uzi', 1.09], shotgun: ['shotgun', 1.26], punch: ['punch', 1.66], hit: ['punch', 1.5], klap: ['klap', 1.5], trap: ['trap', 1.5], run: ['run', 1.7], burnfx: ['burnfx', 0.8], whoosh: ['whoosh', 0.55], vm_hit: ['vm_hit', 0.95], vf_hit: ['vf_hit', 0.95], vm_shot: ['vm_shot', 0.72], vf_shot: ['vf_shot', 0.72], vm_run: ['vm_run', 0.9], vf_run: ['vf_run', 0.9], vm_burn: ['vm_burn', 0.78], vf_burn: ['vf_burn', 0.78], bhit: ['bhit', 0.8], vm_die: ['vm_die', 1.2], vf_die: ['vf_die', 1.2], bodyfall: ['bodyfall', 0.85], cash: ['cash', 0.57], buy: ['buy', 0.49], bad: ['bad', 0.45], deny: ['bad', 0.42], ok: ['ok', 0.5], select: ['select', 1.4], beep: ['beep', 0.78], boom: ['boom', 0.96], horn: ['horn', 0.47], door: ['door', 1.5], carDoor: ['carDoor', 1.2], pickup: ['pickup', 0.58], gold: ['gold', 0.49], win: ['win', 0.48], lose: ['lose', 0.57], slot: ['slot', 1.26], rapMiss: ['rapMiss', 0.78], jump: ['jump', 0.84], land: ['land', 1.4], skid: ['skid', 0.5], smoke: ['smoke', 0.24], exhale: ['exhale', 0.48], cough: ['cough', 0.73], eat: ['eat', 0.54], klapper: ['klapper', 0.64], rpg: ['rpg', 0.85], chill: ['chill', 0.48], snore: ['snore', 0.4], bell: ['bell', 0.5], tape: ['tape', 0.75], dig: ['dig', 0.57] };
  const GAP = { shot: 0.06, uzi: 0.05, shotgun: 0.12, punch: 0.09, hit: 0.09, klap: 0.09, trap: 0.1, run: 0.2, burnfx: 0.6, whoosh: 0.08, vm_hit: 0.12, vf_hit: 0.12, vm_shot: 0.2, vf_shot: 0.2, vm_run: 0.3, vf_run: 0.3, vm_burn: 0.6, vf_burn: 0.6, bhit: 0.08, vm_die: 0.35, vf_die: 0.35, bodyfall: 0.1, cash: 0.08, bad: 0.2, deny: 0.2, ok: 0.15, select: 0.04, crash: 0.12, boom: 0.25, horn: 0.3, door: 0.15, carDoor: 0.15, pickup: 0.08, gold: 0.1, win: 0.5, lose: 0.5, slot: 0.07, beep: 0.05, rapHit: 0.03, rapMiss: 0.1, blip: 0.045, jump: 0.2, land: 0.15, skid: 0.5, smoke: 0.6, exhale: 0.6, cough: 0.5, eat: 0.3, klapper: 0.4, rpg: 0.3, snore: 1, bell: 0.3, buy: 0.2, tape: 0.3 };
  const VIP = { boom: 1, win: 1, lose: 1, crash: 1, shotgun: 1, vm_hit: 1, vf_hit: 1, vm_shot: 1, vf_shot: 1, vm_run: 1, vf_run: 1, vm_burn: 1, vf_burn: 1, vm_die: 1, vf_die: 1, bad: 1, ok: 1, buy: 1 };
  /* o = {x,y} (positie in de wereld: afstand + stereo), {v} = volumefactor, {i} = hevigheid, {lane,perfect} voor rapHit */
  A.sfx = function (name, o) {
    if (!A.ctx || A.muted || !A.ready) return;
    const ctx = A.ctx, now = ctx.currentTime;
    if (now - (A.last[name] || -9) < (GAP[name] || 0.05)) return;
    let gain = o && o.v != null ? o.v : 1, pan = 0, lp = 0;
    if (o && o.x != null && GT.S.p) {
      const d = Math.hypot(o.x - GT.S.p.x, o.y - GT.S.p.y);
      gain *= Math.pow(clamp01(1 - d / 300), 1.4); pan = Math.max(-0.8, Math.min(0.8, (o.x - GT.S.p.x) / 200));
      if (gain < 0.03) return; if (d > 110) lp = 7000 - d * 14;
    }
    A.last[name] = now;
    if (name === 'crash' || name === 'boom') gain *= GT.S.p && GT.S.p.car ? 1.5 : 1;   // botsing/ontploffing blijven goed hoorbaar ondanks de zachtere effecten in de auto
    const op = { g: gain, pan, lp, vip: !!VIP[name], rate: 1 };
    if (o && o.delay) op.at = now + o.delay;   // vertraagd afspelen (bv. het lichaam dat een tel later op de grond komt)
    if (name === 'crash') { const v = clamp01(o && o.i != null ? o.i : 0.7); op.g *= 0.35 + 0.8 * v; op.rate = 1.15 - 0.3 * v; play('crash', op); return; }
    if (name === 'rapHit') { const l = (o && o.lane) | 0; op.g *= 0.57; play('rapHit' + (l & 3), op); if (o && o.perfect) play('rapPerf', { g: 0.3 * gain, at: now + 0.02 }); return; }
    const m = MAP[name]; if (!m) return;
    op.g *= m[1]; op.rate = 0.97 + rnd() * 0.06;
    if (name === 'boom') A.duck(0.35, 0.9); else if (name === 'win') A.duck(0.5, 1.2); else if (name === 'lose') A.duck(0.4, 1.4);
    play(m[0], op);
  };
  /* botsing op een lichaam: eerst het geluid van de klap zelf (verschilt per soort), met een kleine vertraging de stem van het slachtoffer
     (man of vrouw, naar het uiterlijk van het poppetje). kind: slag | klap | kick | shot | run | burn | crab | ear. e = poppetje (of niets: de speler, een man) */
  const IMP = { slag: ['punch', 'hit'], klap: ['klap', 'hit'], kick: ['trap', 'hit'], shot: ['bhit', 'shot'], run: ['run', 'run'], burn: ['burnfx', 'burn'], crab: ['klap', 'hit'], ear: [null, 'hit'] };
  A.impact = function (kind, e, o) {
    if (!A.ctx || A.muted || !A.ready) return;
    const m = IMP[kind]; if (!m) return; o = o || {};
    const pos = e && e.x != null ? { x: e.x, y: e.y, v: o.v } : { v: o.v };
    if (m[0]) A.sfx(m[0], pos);
    const ent = e || GT.S.p || A, now = A.ctx.currentTime;
    const fem = e && e.look && e.look.fem, pre = fem ? 'vf_' : 'vm_';
    if (o.kill && kind !== 'run' && kind !== 'burn') {   // dodelijke klap: geen gewone pijnkreet maar een laatste kreun, daarna valt het lichaam
      ent._vT = now; A.sfx(pre + 'die', Object.assign({ delay: 0.05 }, pos)); A.sfx('bodyfall', Object.assign({ delay: 0.42 }, pos)); return;
    }
    if (now - (ent._vT || -9) < (kind === 'burn' ? 1.4 : kind === 'run' ? 0.8 : 0.22) && !o.kill) return;   // een poppetje schreeuwt niet bij elke klap opnieuw
    ent._vT = now;
    A.sfx(pre + m[1], pos);
    if (o.kill) A.sfx('bodyfall', Object.assign({ delay: kind === 'run' ? 0.5 : 0.9 }, pos));
  };

  /* claxons van het verkeer: alleen als het relevant is (dichtbij, niet allemaal tegelijk, vaste toonhoogte per auto) */
  A.honk = function (c, kind) {
    if (!A.ctx || A.muted || !A.ready || !GT.S.p) return false;
    const now = A.ctx.currentTime, P = GT.S.p, d = Math.hypot(c.x - P.x, c.y - P.y);
    if (d > 210 || now < (c._hnAt || 0) || now < (Amb.hornGate || 0)) return false;
    const g = Math.pow(clamp01(1 - d / 230), 1.4) * 0.4; if (g < 0.04) return false;
    if (!c.hornP) c.hornP = 0.9 + rnd() * 0.23;
    const nm = kind === 'long' ? 'horn' : kind === 'double' ? 'hornD' : 'hornS', len = kind === 'long' ? 0.6 : kind === 'double' ? 0.46 : 0.2;
    c._hnAt = now + (kind === 'tap' ? 1.6 : 8) + rnd() * (kind === 'tap' ? 1 : 5); Amb.hornGate = now + len / c.hornP + 0.7 + rnd() * 0.6; A.last.horn = now;
    play(nm, { g, pan: Math.max(-0.8, Math.min(0.8, (c.x - P.x) / 200)), lp: d > 110 ? 7000 - d * 14 : 0, rate: c.hornP });
    return true;
  };
  /* praatgeluidje per teken: zacht, 6 klankkleuren, toonhoogte per personage */
  A.blip = function (pitch) {
    if (!A.ctx || A.muted || !A.ready) return; const now = A.ctx.currentTime; if (now - (A.last.blip || -9) < GAP.blip) return; A.last.blip = now;
    play('blip', { g: 0.84, rate: Math.max(0.55, Math.min(2.4, (pitch || 260) / 260)) * (0.94 + rnd() * 0.12) });
  };

  /* ---- bandengekrijs: aanhoudend terwijl de speler slipt (level 0..1) ---- */
  A.setSkid = function (level) {
    if (!A.ctx || !A.ready) return;
    const ctx = A.ctx, t = ctx.currentTime; level = clamp01(level || 0);
    if (!A.skid) {
      if (level <= 0.02) return;
      const pk = B.pink && B.pink[0]; if (!pk) return;
      const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = pk; s.loop = true; s.playbackRate.value = 1.25; bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 6.5; hp.type = 'highpass'; hp.frequency.value = 650; g.gain.value = 0;
      s.connect(bp); bp.connect(hp); hp.connect(g); g.connect(A.sfxBus); s.start(0, rnd() * 5);
      A.skid = { s, bp, g, off: 0 };
    }
    const K = A.skid;
    K.g.gain.setTargetAtTime(level * 0.12, t, level > 0 ? 0.04 : 0.07);
    K.bp.frequency.setTargetAtTime(1250 + level * 750 + Math.sin(t * 21) * 110, t, 0.03);
    if (level <= 0.01) {
      if (!K.off) K.off = t; else if (t - K.off > 0.6) { try { K.s.stop(); K.g.disconnect(); } catch (e) { /* */ } A.skid = null; }
    } else K.off = 0;
  };

  /* ---- vlammenwerper: aanhoudend gesis/geraas terwijl je vuurt (level 0/1) ---- */
  A.setFlame = function (level) {
    if (!A.ctx || !A.ready) return;
    const ctx = A.ctx, t = ctx.currentTime; level = clamp01(level || 0);
    if (!A.flame) {
      if (level <= 0.02) return;
      const pk = B.pink && B.pink[0]; if (!pk) return;
      const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = pk; s.loop = true; s.playbackRate.value = 0.9; lp.type = 'lowpass'; lp.frequency.value = 1700; lp.Q.value = 0.8; hp.type = 'highpass'; hp.frequency.value = 160; g.gain.value = 0;
      s.connect(lp); lp.connect(hp); hp.connect(g); g.connect(A.sfxBus); s.start(0, rnd() * 5);
      A.flame = { s, lp, g, off: 0 };
    }
    const K = A.flame;
    K.g.gain.setTargetAtTime(level * (0.34 + 0.1 * Math.sin(t * 37) * Math.sin(t * 11)), t, level > 0 ? 0.03 : 0.08);
    K.lp.frequency.setTargetAtTime(1500 + Math.sin(t * 17) * 500 + Math.sin(t * 5.3) * 300, t, 0.03);
    if (level <= 0.01) {
      if (!K.off) K.off = t; else if (t - K.off > 0.6) { try { K.s.stop(); K.g.disconnect(); } catch (e) { /* */ } A.flame = null; }
    } else K.off = 0;
  };

  /* ---- motor: geluid volgt toerental/snelheid; model per voertuigtype ---- */
  const EK = { hover: ['hover', 1.05, 0.9], copHover: ['hover', 1.1, 1.0], bike: ['bike', 1, 0.9], sport: ['sport', 1, 1], bus: ['diesel', 1, 1.1], tractor: ['diesel', 0.9, 1.2], van: ['car', 0.85, 1], icecream: ['car', 0.9, 0.9] };
  A.setEngine = function (on, sf, type) {
    if (!A.ctx) return;
    const ctx = A.ctx, t = ctx.currentTime, ek = EK[type] || ['car', 1, 1];
    if (on && !A.muted && A.ready) {
      if (A.engine && A.engine.kind !== ek[0]) { A.setEngine(false); A.engine = null; }
      if (!A.engine) {
        const buf = B['eng_' + ek[0]] && B['eng_' + ek[0]][0], pk = B.pink && B.pink[0]; if (!buf || !pk) return;
        const s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        s.buffer = buf; s.loop = true; lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.6; g.gain.value = 0; s.connect(lp); lp.connect(g); g.connect(A.sfxBus);
        const rs = ctx.createBufferSource(), rl = ctx.createBiquadFilter(), rg = ctx.createGain(); rs.buffer = pk; rs.loop = true; rs.playbackRate.value = 0.8; rl.type = 'lowpass'; rl.frequency.value = 450; rg.gain.value = 0; rs.connect(rl); rl.connect(rg); rg.connect(A.sfxBus);
        const ws = ctx.createBufferSource(), wh = ctx.createBiquadFilter(), wg = ctx.createGain(); ws.buffer = pk; ws.loop = true; ws.playbackRate.value = 1.1; wh.type = 'highpass'; wh.frequency.value = 900; wg.gain.value = 0; ws.connect(wh); wh.connect(wg); wg.connect(A.sfxBus);
        s.start(0, rnd()); rs.start(0, rnd() * 5); ws.start(0, rnd() * 5);
        A.engine = { kind: ek[0], s, lp, g, rs, rl, rg, ws, wh, wg, lt: -1 };
      }
      const E = A.engine; E.dying = false; if (t - E.lt < 0.04) return; E.lt = t; sf = clamp01(sf || 0);
      const gear = Math.min(3, Math.floor(sf * 4)), fr = sf * 4 - gear, rate = (0.78 + gear * 0.12 + fr * 0.5) * ek[2];
      E.s.playbackRate.setTargetAtTime(rate, t, 0.06);
      E.lp.frequency.setTargetAtTime(650 + sf * 2300, t, 0.08);
      E.g.gain.setTargetAtTime((0.1 + 0.2 * sf) * ek[1], t, 0.1);
      E.rg.gain.setTargetAtTime(0.28 * Math.pow(sf, 1.3), t, 0.15); E.rl.frequency.setTargetAtTime(300 + sf * 500, t, 0.15);
      E.wg.gain.setTargetAtTime(0.16 * sf * sf, t, 0.2);
      return;
    }
    if (A.skid) A.setSkid(0);
    if (A.flame) A.setFlame(0);
    const E = A.engine; if (!E || E.dying) return; E.dying = true;
    E.g.gain.setTargetAtTime(0, t, 0.06); E.rg.gain.setTargetAtTime(0, t, 0.06); E.wg.gain.setTargetAtTime(0, t, 0.06);
    setTimeout(() => { try { E.s.stop(); E.rs.stop(); E.ws.stop(); E.g.disconnect(); E.rg.disconnect(); E.wg.disconnect(); } catch (x) { /* */ } if (A.engine === E) A.engine = null; }, 450);
  };

  /* ---- sirene: tweetonig 'tatü', hoorbaar naarmate de politie dichterbij is (prox 0..1, true = 1) ---- */
  A.setSiren = function (prox) {
    if (!A.ctx) return;
    const ctx = A.ctx, t = ctx.currentTime, v = prox === true ? 1 : +prox || 0;
    if (v > 0 && !A.siren && !A.muted) {
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o2.type = 'sawtooth'; o2.detune.value = 7; o.frequency.value = 660; o2.frequency.value = 660; lp.type = 'lowpass'; lp.frequency.value = 1500; lp.Q.value = 0.5; g.gain.value = 0;
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(A.sfxBus); o.start(); o2.start();
      A.siren = { o, o2, g, lp, hi: -1 };
    }
    const Sn = A.siren; if (!Sn) return;
    if (v <= 0 || A.muted) {
      Sn.g.gain.setTargetAtTime(0, t, 0.12);
      if (!Sn.dying) { Sn.dying = true; setTimeout(() => { try { Sn.o.stop(); Sn.o2.stop(); Sn.g.disconnect(); } catch (x) { /* */ } if (A.siren === Sn) A.siren = null; }, 700); }
      return;
    }
    Sn.dying = false;
    const hi = Math.floor(t / 0.7) % 2;
    if (hi !== Sn.hi) { Sn.hi = hi; const f = hi ? 880 : 660; Sn.o.frequency.setTargetAtTime(f, t, 0.03); Sn.o2.frequency.setTargetAtTime(f, t, 0.03); }
    Sn.g.gain.setTargetAtTime((0.02 + 0.05 * clamp01(v)) * (GT.S.p && GT.S.p.car ? 0.7 : 1), t, 0.15); Sn.lp.frequency.setTargetAtTime(900 + 900 * clamp01(v), t, 0.2);
  };

  /* ---- beat voor de rap-battle: rustige boom-bap, vast aan het ritme van de noten ---- */
  A.beat = function (on, beatLen) {
    if (A.beatTimer) { clearInterval(A.beatTimer); A.beatTimer = null; }
    if (!on || !A.ctx) return;
    const ctx = A.ctx, sp = beatLen / 4; let step = 0, nextT = ctx.currentTime + 0.01;
    A.beatStart = nextT;
    const tick = () => {
      while (nextT < ctx.currentTime + 0.2) {
        if (!A.muted && A.ready) {
          const s = step % 16, bar = Math.floor(step / 16) % 4, t = nextT, o = { at: t, vip: true };
          if (s === 0 || s === 6 || s === 10) { play('kick', { at: t, g: 0.55, vip: true }); play('bass' + bar, { at: t, g: 0.3, vip: true }); }
          if (s === 4 || s === 12) play('snare', { at: t, g: 0.3, vip: true });
          if (s % 2 === 0) play('hat', { at: t, g: s % 4 === 2 ? 0.09 : 0.06, vip: true });
          if (s === 0 || s === 8) play('chord' + bar, { at: t, g: 0.1, vip: true });
        }
        nextT += sp; step++;
      }
    };
    tick(); A.beatTimer = setInterval(tick, 40);
  };
  A.quiet = function () { A.setEngine(false); A.setSiren(false); };

  /* ================= continu geluidsbed (wordt elke frame vanuit UI.tick aangeroepen) ================= */
  const CITY = { kets: { wind: 0.55, hum: 0.3, traffic: 0.12, bird: 1, dog: 1, crow: 1, owl: 1, far: 0, church: 1 }, tilly: { wind: 0.35, hum: 0.55, traffic: 0.45, bird: 0.5, dog: 0.4, crow: 0.5, owl: 0, far: 0.6, church: 1 }, eindje: { wind: 0.3, hum: 0.75, traffic: 0.7, bird: 0.3, dog: 0.2, crow: 0.3, owl: 0, far: 1, church: 0 } };
  const Amb = { L: null, t: 0, nb: 0, nd: 0, nc: 0, no: 0, nf: 0, nh: 0, lastH: -1, px: null, py: null, acc: 0, slots: null, gust: 0.5, trip: 0, ps: 0 };
  function loopLayer(name, type, f, q, rate) {
    const ctx = A.ctx, buf = B[name] && B[name][0]; if (!buf) return null;
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate || 1; fl.type = type; fl.frequency.value = f; fl.Q.value = q || 0.6; g.gain.value = 0;
    s.connect(fl); fl.connect(g); g.connect(A.ambBus); s.start(0, rnd() * buf.duration * 0.9); return { s, f: fl, g };
  }
  function surf(x, y) {
    const M = GT.S.M; if (!M) return 'asph'; const T = GT.TILE, tx = Math.floor(x / T), ty = Math.floor(y / T), TL = GT.TL;
    if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h) return 'asph'; const t = M.tiles[ty * M.w + tx];
    return t === TL.GRASS ? 'grass' : t === TL.SAND ? 'sand' : t === TL.WATER ? 'water' : t === TL.WALK || t === TL.BRICK ? 'tile' : 'asph';
  }
  function step(x, y, own, sprint) {
    const P = GT.S.p, d = own ? 0 : Math.hypot(x - P.x, y - P.y); let g = own ? (sprint ? 0.62 : 0.5) : 0.2 * Math.pow(clamp01(1 - d / 150), 1.5); if (g < 0.008) return;
    Amb.ps = -Amb.ps || 1;
    const sf = surf(x, y); g *= sf === 'grass' ? 0.4 : sf === 'sand' ? 0.8 : (sf === 'asph' || sf === 'tile') ? 0.45 : 1;
    play('st_' + sf, { g, rate: 0.93 + rnd() * 0.14 + (sprint ? 0.05 : 0), pan: own ? 0.1 * Amb.ps : Math.max(-0.8, Math.min(0.8, (x - P.x) / 160)), lp: own ? 0 : 3500 });
  }
  A.update = function (dt) {
    if (!A.ctx || !A.ready || A.muted) return;
    const S = GT.S, ctx = A.ctx, now = ctx.currentTime, P = S.p, st = S.state;
    if (dt > 0.2) dt = 0.2;
    const act = st === 'play' || st === 'dialog' || st === 'shop' ? 1 : st === 'paused' ? 0.3 : st === 'title' ? 0.6 : 0.1;
    if (!Amb.L && B.pink && B.cricket && B.babble) {
      Amb.L = { wind: loopLayer('pink', 'lowpass', 450, 0.4, 1), hum: loopLayer('pink', 'lowpass', 130, 0.5, 0.7), traffic: loopLayer('pink', 'bandpass', 360, 0.5, 0.85), cricket: loopLayer('cricket', 'highpass', 2000, 0.5, 1), babble: loopLayer('babble', 'lowpass', 2600, 0.5, 1) };
      Amb.slots = [0, 1, 2].map(() => null);
    }
    // ---- trip: dromerig gefilterde, zwevende echo over sfx + geluidsbed ----
    const tr = S.trip || 0; Amb.trip += (tr - Amb.trip) * Math.min(1, dt * 2);
    if (Amb.trip > 0.003 || Amb.tripOn) {
      Amb.tripOn = Amb.trip > 0.003; const k = Amb.trip;
      A.tripLP.frequency.setTargetAtTime(20000 - k * 17500 + Math.sin(now * 0.7) * 700 * k, now, 0.1); A.tripWet.gain.setTargetAtTime(k * 0.5, now, 0.2); A.tripLfoG.gain.setTargetAtTime(0.006 * k, now, 0.3);
    }
    A.ambBus.gain.setTargetAtTime(0.9 * act * (P && P.car ? 0.65 : 1), now, 0.5);
    const car = P && P.car, onFoot = P && !car;
    A.fxBus.gain.setTargetAtTime(car ? 0.5 : 1, now, 0.35);
    // ---- voetstappen (speler) ----
    if (P && onFoot && st === 'play') {
      if (Amb.px != null) { const dx = P.x - Amb.px, dy = P.y - Amb.py, d = Math.hypot(dx, dy); if (d < 30 && !(P.z > 1)) { Amb.acc += d; const sprint = d / Math.max(dt, 0.001) > 80, sd = sprint ? 15 : 11.5; if (Amb.acc >= sd) { Amb.acc -= sd; step(P.x, P.y, true, sprint); } } else Amb.acc = 0; }
      Amb.px = P.x; Amb.py = P.y;
    } else { Amb.px = null; Amb.acc = 0; }
    // ---- voetstappen/gemurmel van anderen + verkeer ----
    let nPed = 0, stepped = 0;
    if (P && st === 'play' && S.peds) {
      for (let i = 0; i < S.peds.length; i++) {
        const e = S.peds[i]; if (e.dead) continue; const d2 = (e.x - P.x) * (e.x - P.x) + (e.y - P.y) * (e.y - P.y); if (d2 > 22500) { e._ax = null; continue; }
        if (d2 < 14400) nPed++;
        if (e._ax != null && stepped < 2) { const m = Math.hypot(e.x - e._ax, e.y - e._ay); if (m < 20) { e._acc = (e._acc || 0) + m; if (e._acc >= 11) { e._acc -= 11; stepped++; step(e.x, e.y, false, false); } } }
        e._ax = e.x; e._ay = e.y;
      }
    }
    Amb.t += dt; const slow = Amb.t >= 0.08; if (slow) Amb.t = 0;
    if (Amb.slots && P && st === 'play') {
      const cand = []; if (S.cars) for (let i = 0; i < S.cars.length; i++) { const c = S.cars[i]; if (c === car || c.parked || c.wreck || Math.abs(c.sp) < 12) continue; const dx = c.x - P.x, dy = c.y - P.y, d = Math.hypot(dx, dy); if (d < 280) cand.push([d, c, dx, dy]); }
      cand.sort((a, b) => a[0] - b[0]);
      for (let s = 0; s < 3; s++) {
        let sl = Amb.slots[s]; const cd = cand[s];
        if (!sl) { const buf = B.eng_car && B.eng_car[0]; if (!buf) continue; const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null; src.buffer = buf; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = 800; g.gain.value = 0; src.connect(lp); lp.connect(g); if (pn) { g.connect(pn); pn.connect(A.ambBus); } else g.connect(A.ambBus); src.start(0, rnd()); sl = Amb.slots[s] = { src, lp, g, pn }; }
        if (!cd) { sl.g.gain.setTargetAtTime(0, now, 0.25); continue; }
        const c = cd[1], d = cd[0], D = (GT.CARS && GT.CARS[c.type]) || {}, k = Math.min(1, Math.abs(c.sp) / (D.v || 120)), ek = EK[c.type] || ['car', 1, 1];
        const vr = (cd[2] * Math.cos(c.ang) + cd[3] * Math.sin(c.ang)) * c.sp / Math.max(d, 1);
        sl.src.playbackRate.setTargetAtTime((0.78 + 1.2 * k) * ek[2] * (ek[0] === 'diesel' ? 0.7 : ek[0] === 'bike' ? 1.5 : ek[0] === 'sport' ? 1.2 : 1) * (1 - vr / 520), now, 0.1);
        sl.g.gain.setTargetAtTime(Math.pow(clamp01(1 - d / 280), 2) * 0.32 * (0.4 + 0.6 * k), now, 0.15); sl.lp.frequency.setTargetAtTime(350 + 2400 * clamp01(1 - d / 280), now, 0.15);
        if (sl.pn) sl.pn.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, cd[2] / 160)), now, 0.1);
      }
    } else if (Amb.slots) Amb.slots.forEach((sl) => { if (sl) sl.g.gain.setTargetAtTime(0, now, 0.2); });
    // ---- continue lagen (wind, stadsgebrom, verkeer, krekels, geroezemoes) ----
    if (slow && Amb.L) {
      const L = Amb.L, cfg = CITY[S.city] || CITY.kets, h = S.t == null ? 12 : S.t, night = h < 5.5 || h >= 21, k = car ? 0.55 : 1;
      Amb.gust += (rnd() - 0.5) * 0.12; Amb.gust = Math.max(0, Math.min(1, Amb.gust));
      const set = (l, v, tc) => l.g.gain.setTargetAtTime(v, now, tc || 0.5);
      set(L.wind, 0.45 * cfg.wind * (0.55 + 0.9 * Amb.gust) * k, 0.8); L.wind.f.frequency.setTargetAtTime(320 + 350 * Amb.gust, now, 0.8);
      set(L.hum, 0.36 * cfg.hum * (night ? 0.7 : 1) * k); set(L.traffic, 0.28 * cfg.traffic * (night ? 0.45 : 1) * k, 0.8);
      set(L.cricket, night ? 0.09 * (S.city === 'kets' ? 1 : 0.4) * k : 0, 1.5);
      set(L.babble, 0.25 * Math.min(1, nPed / 5) * (0.5 + cfg.hum * 0.6) * (night ? 0.3 : 1) * (car ? 0.3 : 1), 0.6);
      if (Amb.trip > 0.02) { const wob = 1 + 0.03 * Amb.trip * Math.sin(now * 0.9); L.wind.s.playbackRate.setTargetAtTime(wob, now, 0.3); }
    }
    // ---- losse gebeurtenissen: vogels, hond, kraai, uil, verre sirene, klokken, claxon ----
    if (P && st === 'play') {
      const cfg = CITY[S.city] || CITY.kets, h = S.t == null ? 12 : S.t, night = h < 5.5 || h >= 21, vol = car ? 0.45 : 1, pn = () => rnd() * 1.6 - 0.8;
      if (!night && now >= Amb.nb) { Amb.nb = now + (2.6 + rnd() * 6) / Math.max(0.15, cfg.bird); if (h > 5.5 && h < 20.5) play('bird', { g: (0.04 + rnd() * 0.045) * vol, pan: pn(), rate: 0.9 + rnd() * 0.25, lp: 4000 }); }
      if (cfg.dog > 0.1 && now >= Amb.nd) { Amb.nd = now + (12 + rnd() * 25) / cfg.dog; play('dog', { g: 0.09 * vol, pan: pn(), rate: 0.9 + rnd() * 0.25, lp: 2600 }); }
      if (!night && cfg.crow > 0.1 && now >= Amb.nc) { Amb.nc = now + (14 + rnd() * 30) / cfg.crow; play('crow', { g: 0.08 * vol, pan: pn(), rate: 0.9 + rnd() * 0.2, lp: 3000 }); }
      if (night && cfg.owl > 0 && now >= Amb.no) { Amb.no = now + 14 + rnd() * 28; play('owl', { g: 0.1 * vol, pan: pn(), lp: 1500 }); }
      if (cfg.far > 0 && now >= Amb.nf) { Amb.nf = now + (30 + rnd() * 40) / cfg.far; play('farsiren', { g: 0.06 * cfg.far * vol, pan: pn() }); }
      if (cfg.far > 0 && now >= Amb.nh) { Amb.nh = now + (18 + rnd() * 40) / cfg.far; play('horn', { g: 0.05 * vol, pan: pn(), lp: 1600, rate: 0.95 + rnd() * 0.1 }); }
      const hi = Math.floor(h); if (Amb.lastH < 0) Amb.lastH = hi; else if (hi !== Amb.lastH) { Amb.lastH = hi; if (cfg.church && hi >= 8 && hi <= 21) { const n = Math.min(5, hi % 12 || 12); for (let i = 0; i < n; i++) play('church', { g: 0.08 * vol, at: now + 0.5 + i * 2.2, lp: 3000, pan: -0.3 }); } }
    }
  };
  /* proefmodus voor de tests: alles in één keer opbouwen op een gegeven (offline) context */
  A._buildSync = function (ctx) { A.ctx = null; Q.length = 0; A.init(ctx, true); };
})();
