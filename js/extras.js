/* GTArge - extra's: springen, inventaris uit De Crackschuur (roken/eten + trip), klapperjonko (chill-status), zeldzame droomauto */
(function () {
  'use strict';
  const GT = window.GT, S = GT.S, A = GT.audio, IN = GT.input, T = 16;
  const X = (GT.extras = { timers: [] });
  const toast = (t, ms) => GT.ui && GT.ui.toast(t, ms);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- spullen uit de coffeeshop ---------- */
  X.ITEMS = {
    wiet: {
      n: 'Wiet-joint', d: 'Rustige trip, ongeveer een minuut', price: 20, dur: 55, peak: 0.6, delay: 0, hp: 8, cough: 0.3,
      buy: 'Menno: "Hij is zelf gedraaid. Min of meer. Hij heeft een vorm."',
      say: 'Je steekt hem op. Hij smaakt naar een tuinmeubel met dromen.',
    },
    hasj: {
      n: 'Hasj-pijpje', d: 'Zwaarder en trager, ongeveer driekwart minuut', price: 30, dur: 45, peak: 0.85, delay: 0, hp: 5, cough: 0.45,
      buy: 'Menno: "Dit is het goede spul. Het andere spul is ook goed. Dit is het goedere."',
      say: 'Zwaar spul. Je ogen sluiten even uit beleefdheid.',
    },
    edible: {
      n: 'Space cake', d: 'Duurt even voor hij werkt. Daarna duurt hij lang', price: 45, dur: 85, peak: 1.0, delay: 12, hp: 20, cough: 0,
      buy: 'Menno: "Eet er niet twee. Iedereen eet er twee. Eet er niet twee."',
      say: 'Je eet het koekje. Het smaakt naar brownie en spijt.',
    },
  };
  X.KEYS = ['wiet', 'hasj', 'edible'];
  const EMPTY = ['Je zakken zijn leeg. Alleen een kauwgom uit 2019.', 'Niks bij je. Zelfs je eigen gedachten zijn weg.', 'Leeg. De Crackschuur is open tot de zon er genoeg van heeft.'];
  const HALL = ['De lucht kijkt terug.', 'Dat huis ademt. Ik zeg niks.', 'Elke auto heeft een gezicht. Ze kijken teleurgesteld.', 'Je hand is een dier. Een rustig dier.', 'De zon is een pannenkoek. Niemand durft het te zeggen.', 'Alles klopt. Dat is het enge.', 'Je schaduw loopt een stukje voor. Hij heeft haast.', 'Je vergeet waarom je rent. Het rennen blijft.'];
  const COMEDOWN = ['Je zakt terug naar de werkelijkheid. Ze is nog steeds hetzelfde. Jammer.', 'De wereld is weer scherp. Daar had je niet om gevraagd.', 'Het is voorbij. Je hebt trek in een dürüm döner. En in begrip.'];
  const CIVCHILL = ['CHILL MAN.', 'WAUW. KLEUREN.', 'IK GA ZITTEN.', 'ALLES IS GOED.', 'IK VOEL MIJN HANDEN.', 'MOOIE LUCHT.'];
  const COPCHILL = ['IK WAS IETS VAN PLAN.', 'WIE IS DE POLITIE?', 'ARRESTEREN IS ZO DRUK.', 'MIJN PET IS ZACHT.', 'IK HEB GEEN HAAST.'];
  const WAKE = ['WAT? WIE? WAAR?', 'IK HEB GESLAPEN.', 'IK DROOMDE VAN KAAS.', 'HEB IK IETS GEMIST?'];

  X.total = () => X.KEYS.reduce((n, k) => n + ((S.inv && S.inv[k]) || 0), 0);
  X.avail = () => X.KEYS.filter((k) => S.inv && S.inv[k] > 0);
  X.cycle = function (sound) {
    const a = X.avail();
    if (!a.length) { toast(pick(EMPTY), 2200); return; }
    S.item = a[(a.indexOf(S.item) + 1) % a.length];
    if (sound) A.sfx('select');
    toast(X.ITEMS[S.item].n + ' x' + S.inv[S.item], 1000);
  };

  /* ---------- gebruiken (roken / eten) ---------- */
  const USE_T = 1.9;
  X.use = function () {
    const p = S.p; if (!p || p.car || p.useT > 0) return;
    let k = S.item;
    if (!k || !(S.inv[k] > 0)) { const a = X.avail(); if (!a.length) { A.sfx('beep'); toast(pick(EMPTY), 2200); return; } k = S.item = a[0]; }
    if ((S.tripT || 0) > 120) { A.sfx('beep'); toast('Zo is het wel genoeg voor nu. Echt.', 2200); return; }
    S.inv[k]--; p.useT = USE_T; p.useK = k; p.useDone = false;
    A.sfx(k === 'edible' ? 'eat' : 'smoke', k === 'edible' ? undefined : { v: 1.6 });
    if (S.inv[k] <= 0) { const a = X.avail(); if (a.length) S.item = a[0]; }
  };
  function startTrip(k) {
    const it = X.ITEMS[k];
    const go = () => {
      const was = (S.tripT || 0) > 0;
      S.tripGoal = Math.min(1, Math.max(S.tripGoal || 0, it.peak) + (was ? 0.1 : 0));
      S.tripT = Math.min(150, (S.tripT || 0) + it.dur);
      if (!was) toast(it.say, 3200);
    };
    S.p.hp = Math.min(100, S.p.hp + it.hp);
    if (it.delay) { X.timers.push({ t: it.delay, f: go }); toast(it.say + ' Nog niks. Dat is normaal. Wacht even.', 3600); }
    else go();
  }
  function useStep(p, dt) {
    p.useT -= dt;
    const t = USE_T - p.useT;
    if (!p.useDone && t >= 1.0) {
      p.useDone = true;
      const k = p.useK, it = X.ITEMS[k];
      if (k !== 'edible') {
        A.sfx('exhale');
        for (let i = 0; i < 9; i++) S.parts.push({ x: p.x + p.fx * 5, y: p.y - 6 + p.fy * 5, vx: p.fx * (10 + Math.random() * 22) + (Math.random() - 0.5) * 14, vy: p.fy * (6 + Math.random() * 12) - 8 - Math.random() * 10, life: 1.3, max: 1.5, col: pick(['#e8e8f0', '#cfd4dc', '#d8ead0']), size: 1.2, g: 1 });
        if (Math.random() < it.cough) { A.sfx('cough'); GT.floatText(p.x, p.y - 24, 'KUCH KUCH', '#fff'); }
      }
      startTrip(k);
    }
    if (p.useT <= 0) { p.useT = 0; p.useK = null; }
  }

  /* ---------- springen + per-frame speler ---------- */
  X.player = function (dt) {
    const p = S.p; if (!p) return;
    if (!p.car) {
      p.jcd = Math.max(0, (p.jcd || 0) - dt);
      /* ondergrond: de grond (0) of het dak van een auto waar je boven/op staat */
      const top = GT.carTop ? GT.carTop(p.x, p.y, p.z || 0, 2.5) : null, fl = top ? GT.carRoofH(top) : 0;
      p.gz = fl;
      if (IN.hit('jump') && p.z <= fl + 0.02 && !(p.vz > 0) && p.jcd <= 0 && !(p.useT > 0)) {
        p.vz = 132; p.z = fl + 0.01; p.jcd = 0.12; A.sfx('jump');
        S.jumps = (S.jumps || 0) + 1;
        if (S.jumps === 1) toast('Je kunt springen! Dat kon al die tijd. Niemand zei iets.', 3600);
      }
      if (p.z > fl + 0.02 || p.vz > 0) {
        p.vz -= 500 * dt; p.z += p.vz * dt;
        if (p.z <= fl && p.vz <= 0) {
          p.z = fl; p.vz = 0; A.sfx('land'); GT.puff(p.x, p.y - 2 + (fl ? -fl : 0), fl ? '#cfd6dc' : '#d8cfae', 4, 26, 0.35, 1);        }
      } else { p.z = fl; p.vz = 0; }
      if (IN.hit('item')) X.cycle(true);
      if (IN.hit('use')) X.use();
      if (p.useT > 0) useStep(p, dt);
    } else { p.z = 0; p.vz = 0; p.gz = 0; p.stand = null; p.useT = 0; }
  };
  /* beweegsnelheid-factor: sprong geeft vaart, trip en roken remmen */
  X.speedMul = function () {
    const p = S.p; let m = 1;
    if ((p.z || 0) - (p.gz || 0) > 0.5) m *= 1.2;
    if (p.useT > 0) m *= 0.4;
    m *= 1 - 0.18 * (S.trip || 0);
    return m;
  };
  /* dromerig zijwaarts zweven bij een trip */
  X.wobble = function () {
    const k = S.trip || 0; if (k < 0.2) return [0, 0];
    const t = S.time;
    return [Math.sin(t * 1.3) * 9 * k, Math.cos(t * 1.7) * 7 * k];
  };

  /* ---------- trip-verloop (elke speel-frame) ---------- */
  X.update = function (dt) {
    for (let i = X.timers.length - 1; i >= 0; i--) { const o = X.timers[i]; o.t -= dt; if (o.t <= 0) { X.timers.splice(i, 1); o.f(); } }
    if (S.tripT > 0) { S.tripT -= dt; if (S.tripT <= 0) { S.tripT = 0; S.tripGoal = 0; toast(pick(COMEDOWN), 3600); } }
    const goal = S.tripT > 0 ? S.tripGoal : 0, rate = goal > S.trip ? 0.16 : 0.11;
    S.trip = clamp((S.trip || 0) + clamp(goal - (S.trip || 0), -rate * dt, rate * dt), 0, 1);
    if (S.trip < 0.003 && goal === 0) S.trip = 0;
    if (S.trip > 0.45) { S.hallT = (S.hallT == null ? 6 : S.hallT) - dt; if (S.hallT <= 0) { S.hallT = 14 + Math.random() * 10; toast(pick(HALL), 3400); } }
    S.zT = (S.zT || 0) - dt;
    if (S.zT <= 0) { S.zT = 1.1; for (const e of S.peds) if (e.sleeping && !e.dead) GT.floatText(e.x + 3, e.y - 22, 'Z', '#cfe8ff'); }
  };
  X.reset = function () { S.tripT = 0; S.tripGoal = 0; X.timers.length = 0; if (S.p) { S.p.useT = 0; S.p.z = 0; S.p.vz = 0; } };

  /* 2D-terugval voor het trip-effect (in 3D doet de shader dit) */
  X.css2d = function () {
    const el = GT.$('view'); if (!el) return;
    const k = S.trip || 0;
    if (k < 0.01) { if (X._css) { el.style.filter = ''; X._css = false; } return; }
    const t = performance.now() / 1000; X._css = true;
    el.style.filter = 'hue-rotate(' + Math.round(Math.sin(t * 0.6) * 80 * k) + 'deg) saturate(' + (1 + k * 1.4).toFixed(2) + ') contrast(' + (1 + k * 0.2).toFixed(2) + ') blur(' + (k * (1.0 + 0.6 * Math.sin(t * 1.3))).toFixed(1) + 'px)';
  };

  /* ---------- klapperjonko: rookwolk, doelwit wordt chill en valt in slaap ---------- */
  X.chill = function (e) {
    if (e.dead || e.chill > 0) return false;
    const cop = e.kind === 'cop' || e.kind === 'me';
    e.chillMax = cop ? 24 : 16; e.chill = e.chillMax; e.sleeping = false; e.hostile = false;
    if (e.state === 'fight' || e.state === 'flee' || e.state === 'chase') e.state = 'walk';
    e.t = 0; e.wt = 0; e.vx = e.vy = 0;
    A.sfx('chill', { x: e.x, y: e.y });
    GT.bark(e, pick(cop ? COPCHILL : CIVCHILL), 2.6);
    return true;
  };
  /* geeft true terug zolang het poppetje met chillen bezig is (de gewone AI slaat het dan over) */
  X.chillTick = function (e, dt) {
    e.chill -= dt;
    if (e.chill <= 0) { e.chill = 0; e.sleeping = false; e.state = 'walk'; e.t = 0; e.vx = e.vy = 0; GT.bark(e, pick(WAKE), 2.4); return true; }
    if (e.chill < e.chillMax * 0.62) {
      if (!e.sleeping) { e.sleeping = true; A.sfx('snore', { x: e.x, y: e.y }); GT.bark(e, 'ZZZ', 3); }
      e.anim = 0; return true;
    }
    e.wt = (e.wt || 0) - dt;
    if (e.wt <= 0) { e.wt = 0.8 + Math.random() * 1.2; const a = Math.random() * 6.283; e.wvx = Math.random() < 0.35 ? 0 : Math.cos(a); e.wvy = e.wvx ? Math.sin(a) : 0; }
    if (e.wvx || e.wvy) {
      GT.moveEnt(e, e.wvx * 16, e.wvy * 16, dt, 4); e.anim += dt * 4;
      e.dir = Math.abs(e.wvx) > Math.abs(e.wvy) ? (e.wvx > 0 ? 'r' : 'l') : e.wvy > 0 ? 'd' : 'u';
    } else e.anim = 0;
    return true;
  };
  X.klapper = function () {
    const p = S.p;
    if ((S.ammo.klapper || 0) <= 0) { A.sfx('beep'); p.cd = 0.4; toast('Je klapperjonko is op. Menno heeft navullingen.', 2200); return; }
    S.ammo.klapper--; p.atkT = 0.75; p.cd = 1.0; A.sfx('klapper');
    let fx = p.fx, fy = p.fy, best = null, bd = 90;
    for (const e of S.peds) { // beetje richthulp
      if (e.dead) continue; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d < bd && (dx * fx + dy * fy) / (d || 1) > 0.6) { bd = d; best = e; }
    }
    if (best) { const d = Math.hypot(best.x - p.x, best.y - p.y) || 1; fx = (best.x - p.x) / d; fy = (best.y - p.y) / d; p.fx = fx; p.fy = fy; }
    let n = 0;
    for (const e of S.peds) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d < 60 && (dx * fx + dy * fy) / (d || 1) > 0.76 && X.chill(e)) n++;
    }
    for (let i = 0; i < 20; i++) {
      const sp = 28 + Math.random() * 62, off = (Math.random() - 0.5) * 0.9, c = Math.cos(off), s = Math.sin(off);
      S.parts.push({ x: p.x + fx * 7, y: p.y - 6 + fy * 7, vx: (fx * c - fy * s) * sp, vy: (fx * s + fy * c) * sp - 6, life: 1.1, max: 1.4, col: pick(['#eeeef4', '#d4d9e0', '#d8ead0', '#e6e0f0']), size: 1.3, g: 1 });
    }
    if (n) toast(n > 1 ? n + ' mensen zijn ineens heel chill.' : 'Chill.', 1400);
  };

  /* ---------- de zeldzame droomauto: staat vast in Tilly, bij de oude fabriek ---------- */
  X.droomSpot = function (M, city) {
    if (city !== 'tilly' || M._droom !== undefined) return;
    M._droom = null;
    const f = M.pois && M.pois.fabriek; if (!f) return;
    const ok = (x, y) => { // vrij vlak voor een auto (± 22 x 12)
      for (const o of [[-12, -7], [12, -7], [-12, 7], [12, 7], [0, 0]]) { const tx = Math.floor((x + o[0]) / T), ty = Math.floor((y + o[1]) / T); if (GT.solidAt(M, x + o[0], y + o[1])) return false; const t = M.tiles[ty * M.w + tx]; if (t === GT.TL.WATER || t === GT.TL.ROAD) return false; }
      for (let s = 1; s <= 5; s++) if (GT.solidAt(M, x + 0.62 * 12 * s, y + 0.79 * 12 * s)) return false;   // geen gebouw tussen camera (zuidoost) en auto
      return true;
    };
    for (let r = 2; r < 16; r++) for (let a = 0; a < 16; a++) {
      const ang = 0.785 + a / 16 * 6.283, x = Math.round(f.x + Math.cos(ang) * r * T), y = Math.round(f.y + Math.sin(ang) * r * T);
      if (ok(x, y)) { M._droom = { type: 'droom', color: '#ff8ad8', x, y, ang: Math.PI * 0.5 + 0.35 }; M.parked.push(M._droom); return; }
    }
  };


  /* ---------- vlammenwerper op de Droomkever ----------
     vuurknop (F, Q of de WAPEN-knop op je telefoon) = vlammen uit de neus. De tank (balk onder je levensbalk) loopt leeg
     terwijl je vuurt en vult daarna langzaam vanzelf weer bij. Leeg = even niet meer kunnen vuren tot er genoeg in zit. */
  const FLAME_COL = ['#fff6b0', '#ffe060', '#ffc030', '#ff9a20', '#ff7a18'];
  X.flame = function (c, dt) {
    const D = GT.CARS[c.type];
    if (c.fuel == null) { c.fuel = 100; c.fuelCd = 0; c.fuelLock = false; c.flT = 0; }
    const want = !!(IN.down.flame || IN.down.wpn);
    if (c.fuelLock && c.fuel >= 22) c.fuelLock = false;
    const fire = want && !c.fuelLock && c.fuel > 0;
    c.fuelCd = Math.max(0, c.fuelCd - dt);
    if (fire) {
      c.fuel = Math.max(0, c.fuel - 21 * dt); c.fuelCd = 0.8;
      if (c.fuel <= 0) { c.fuelLock = true; A.sfx('beep'); }
    } else if (c.fuelCd <= 0) c.fuel = Math.min(100, c.fuel + 8 * dt);
    c.firing = fire;
    A.setFlame && A.setFlame(fire ? 1 : 0);
    if (!fire) return;
    const co = Math.cos(c.ang), si = Math.sin(c.ang), nx = c.x + co * (D.l * 0.5 + 1), ny = c.y + si * (D.l * 0.5 + 1), L = 66;
    // vlammen (deeltjes)
    c.flT += dt;
    while (c.flT > 0.011) {
      c.flT -= 0.011;
      const a = c.ang + (Math.random() - 0.5) * 0.26, sp = 150 + Math.random() * 50 + Math.max(0, c.sp) * 0.7, life = 0.26 + Math.random() * 0.14;
      S.parts.push({ x: nx, y: ny, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, col: pick(FLAME_COL), size: 1.4, g: 0, fl: true });
    }
    // schade in de kegel
    const hit = (e, dmg) => { if (S.time - (e._ft || -9) < 0.12) return false; e._ft = S.time; GT.hurtPed(e, dmg, 'p', co * 30, si * 30, 'fire'); e.burnT = 2.6; e.burnTick = 0; return true; };
    let any = false;
    for (const e of S.peds) {
      if (e.dead || e.inCar || e.rm) continue;
      const rx = e.x - nx, ry = e.y - ny; if (rx * rx + ry * ry > (L + 10) * (L + 10)) continue;
      const f = rx * co + ry * si, cr = Math.abs(-rx * si + ry * co);
      if (f > -4 && f < L && cr < 5 + Math.max(0, f) * 0.26) { any = true; if (hit(e, 7) && (e.kind === 'cop' || e.kind === 'me')) GT.crime('copassault', e.x, e.y, e); }
    }
    for (const o of S.cars) {
      if (o === c || o.wreck || o.rm) continue;
      const Do = GT.CARS[o.type]; const rx = o.x - nx, ry = o.y - ny; if (rx * rx + ry * ry > (L + Do.l) * (L + Do.l)) continue;
      const f = rx * co + ry * si, cr = Math.abs(-rx * si + ry * co);
      if (f > -Do.l * 0.5 && f < L + Do.l * 0.5 && cr < Do.w * 0.5 + 5 + Math.max(0, f) * 0.2) {
        any = true; o.hp -= 58 * dt; o.hitT = Math.max(o.hitT, 0.05);
        if (Math.random() < dt * 14) GT.puff(o.x + (Math.random() - 0.5) * Do.l * 0.6, o.y + (Math.random() - 0.5) * Do.w * 0.6, pick(FLAME_COL), 1, 22, 0.35, 2, 1);
        if (o.ai && o.ai.mode === 'route' && o.driver === 'ai') o.ai.blockT = Math.max(o.ai.blockT || 0, 0.4);
      }
    }
    if (any) { c.crT = (c.crT || 0) - dt; if (c.crT <= 0) { c.crT = 0.6; GT.crime('assault', nx + co * 30, ny + si * 30); } }
    S.shake = Math.max(S.shake, 0.6);
  };
  /* brandende poppetjes: rennen in paniek en nemen nog even schade */
  X.burnTick = function (e, dt) {
    if (!(e.burnT > 0)) return false;
    e.burnT -= dt; e.burnTick = (e.burnTick || 0) - dt;
    if (Math.random() < dt * 22) S.parts.push({ x: e.x + (Math.random() - 0.5) * 5, y: e.y - 2, vx: (Math.random() - 0.5) * 12, vy: -6, life: 0.45, max: 0.45, col: pick(FLAME_COL), size: 1.2, g: 0, fl: true });
    if (e.burnTick <= 0) { e.burnTick = 0.4; GT.hurtPed(e, 3.2, 'boom', 0, 0); }
    return true;
  };

  /* ---------- Berookte Edwin: blaast rook uit zijn klapperjonko; wie het inademt wordt high (trager, wazig) ---------- */
  let edwinToastT = -99;
  X.edwinBlow = function (e) {
    const p = S.p, pp = p.car || p, dx = pp.x - e.x, dy = pp.y - e.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    e.blowT = 0.9; e.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : dy > 0 ? 'd' : 'u';
    A.sfx('klapper', { x: e.x, y: e.y });
    for (let i = 0; i < 16; i++) {
      const a = Math.atan2(uy, ux) + (Math.random() - 0.5) * 0.7, sp = 26 + Math.random() * 36;
      S.parts.push({ x: e.x + ux * 7, y: e.y - 8 + uy * 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, life: 1.5, max: 1.7, col: pick(['#eeeef4', '#d4d9e0', '#d8ead0', '#e6e0f0']), size: 2.0, g: 1 });
    }
    if (d < 64 && GT.airZ(p) < 6) {
      const was = (S.tripT || 0) > 0;
      S.tripGoal = Math.min(1, Math.max(S.tripGoal || 0, 0.6) + (was ? 0.08 : 0));
      S.tripT = Math.min(150, (S.tripT || 0) + 9);
      if (S.time - edwinToastT > 9) { edwinToastT = S.time; toast(pick(['Edwin blaast rook in je gezicht. Alles wordt zacht.', 'Je ademt in. Dat was niet je bedoeling. Het is nu wel gebeurd.', 'Rook. Overal rook. Ook in je gedachten.']), 2600); }
    }
  };

  /* ---------- junks: sjofele types die rondschuifelen of met een crackpijp op de grond zitten ---------- */
  const JSKIN = ['#cbb59c', '#bfa48a', '#d4c0a8', '#b89a80'], JHAIR = ['#3a3028', '#5a4a3a', '#8a8a80', '#2a2420'], JSHIRT = ['#6a6a5a', '#7a5a4a', '#4a5a5a', '#8a8068', '#5a4a58'], JPANTS = ['#3a3a3a', '#4a4038', '#2e3a44'];
  X.junkLook = function () {
    const r = Math.random(), ac = r < 0.3 ? ['stache'] : r < 0.5 ? ['beard'] : [];
    return { skin: pick(JSKIN), hair: pick(JHAIR), style: pick(['wild', 'short', 'long', 'beanie', 'wild']), cap: '#4a4a3a', shirt: pick(JSHIRT), pants: pick(JPANTS), shoes: '#5a4a3a', acc: ac, thin: true, long: true };
  };
  X.spawnJunk = function (x, y, sit, look) {
    const e = GT.spawnPed('civ', x, y, { look: look || X.junkLook() });
    e.junk = sit ? 2 : 1; e.spd = 11 + Math.random() * 5; e.smkT = 1 + Math.random() * 4; e.smk = 0;
    if (sit) { e.state = 'sit'; e.dir = pick(['d', 'd', 'l', 'r']); }
    return e;
  };
  /* true = verder bijwerken overslaan (zittende junk) */
  X.junkTick = function (e, dt, d) {
    const TX = GT.TXT;
    if (e.state !== 'sit') {
      if ((e.state === 'walk' || e.state === 'idle') && d < 75 && !e.bark && !S.p.car && Math.random() < dt * 0.22) GT.bark(e, pick(TX.junkBeg), 3.2);
      return false;
    }
    e.anim = 0;
    if (e.smk > 0) {
      e.smk -= dt;
      if (e.smk <= 0) { A.sfx('exhale', { x: e.x, y: e.y }); GT.puff(e.x + 5, e.y - 12, '#d8d8d0', 5, 18, 1.3, 2); if (Math.random() < 0.35) { A.sfx('cough', { x: e.x, y: e.y }); if (d < 90) GT.floatText(e.x, e.y - 26, 'KUCH', '#ddd'); } }
    } else if ((e.smkT -= dt) <= 0) { e.smk = 1.9; e.smkT = 4 + Math.random() * 4; A.sfx('smoke', { x: e.x, y: e.y }); }
    if (d < 60 && !e.bark && !S.p.car && Math.random() < dt * 0.18) GT.bark(e, pick(TX.junkSit), 3.4);
    return true;
  };
  /* houdt 2 rondlopende en 2 zittende junks in de buurt van de speler */
  X.junkPopulate = function (initial, view, pos, tileAt, solidAt) {
    const TL = GT.TL; let jw = 0, js = 0;
    S.peds.forEach((e) => { if (e.junk && !e.dead) { if (e.junk === 1) jw++; else js++; } });
    for (const sit of [false, true]) {
      let want = 2 - (sit ? js : jw), tries = 0;
      while (want > 0 && tries++ < 50) {
        const a = Math.random() * 6.283, d = initial ? 60 + Math.random() * 240 : view + 20 + Math.random() * 360, x = pos.x + Math.cos(a) * d, y = pos.y + Math.sin(a) * d, t = tileAt(x, y);
        if (solidAt(x, y) || t === TL.ROAD || t === TL.WATER || (sit && t === TL.BRICK)) continue;
        if (S.peds.some((o) => !o.dead && Math.hypot(o.x - x, o.y - y) < 14)) continue;
        X.spawnJunk(x, y, sit); want--;
      }
    }
  };
})();
