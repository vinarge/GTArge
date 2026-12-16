/* GTArge - engine: spelstaat, wereld, speler, voertuigen, voetgangers, politie, wanted */
(function () {
  'use strict';
  const GT = window.GT, T = 16, TL = GT.TL, IN = GT.input, A = GT.audio;
  const S = (GT.S = {});
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  const WEAPONS = (GT.WEAPONS = {
    fist: { n: 'Vuisten', dmg: 14, rate: 0.38 },
    pistol: { n: 'Pistool', dmg: 20, rate: 0.3, spd: 340, spread: 0.03, life: 0.7, sfx: 'shot', max: 120 },
    uzi: { n: 'Uzi', dmg: 9, rate: 0.085, spd: 360, spread: 0.11, life: 0.6, sfx: 'uzi', max: 400 },
    shotgun: { n: 'Jachtgeweer', dmg: 12, rate: 0.85, spd: 300, spread: 0.28, life: 0.36, pellets: 5, sfx: 'shotgun', max: 60 },
    klapper: { n: 'Klapperjonko', dmg: 0, rate: 1.0, sfx: 'klapper', max: 24, smoke: true },
  });
  const WORDER = ['fist', 'pistol', 'uzi', 'shotgun', 'klapper'];
  const LEVELS = [0, 1, 3, 6, 10, 15];

  function fresh() {
    return {
      city: 'kets', M: null, t: 17.3, day: 1, money: 500, wanted: 0, heat: 0, wantedT: 0, bust: 0,
      cur: 'fist', wep: { fist: 1 }, ammo: {}, stats: { fat: 22, muscle: 20, kills: 0, wasted: 0, busted: 0 },
      outfit: 0, owned: { 0: 1 }, hood: true, hairStyle: 'short', hairCol: '#1a1410',
      mIdx: 0, mission: null, unlocked: { kets: true, tilly: false, eindje: false },
      collected: { kets: [], tilly: [], eindje: [] }, bonus: {}, tracks: {}, finished: false,
      cars: [], peds: [], bullets: [], pickups: [], parts: [], floats: [], npcs: [],
      cam: { x: 0, y: 0 }, shake: 0, time: 0, state: 'play', prompt: '', act: null, nid: 1, flash: 0,
      p: null, lastSave: 0, atkHeld: 0, exitMsgT: 0, gunT: 0,
      inv: { wiet: 0, hasj: 0, edible: 0 }, item: 'wiet', trip: 0, tripT: 0, tripGoal: 0, jumps: 0,
    };
  }
  const maps = {};
  const pos = () => (S.p.car ? S.p.car : S.p);
  GT.ppos = pos;
  const dist = GT.dist, rand = GT.rand, pick = GT.pick;

  /* ---------- helpers ---------- */
  function solidAt(x, y) { return GT.solidAt(S.M, x, y); }
  function tileAt(x, y) { const M = S.M, tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h) return TL.WATER; return M.tiles[ty * M.w + tx]; }
  function blockedC(x, y, r) { return solidAt(x - r, y - r * 0.5) || solidAt(x + r, y - r * 0.5) || solidAt(x - r, y + r * 0.35) || solidAt(x + r, y + r * 0.35); }
  function moveEnt(e, vx, vy, dt, r) {
    let hit = false;
    const nx = e.x + vx * dt; if (!blockedC(nx, e.y, r)) e.x = nx; else hit = true;
    const ny = e.y + vy * dt; if (!blockedC(e.x, ny, r)) e.y = ny; else hit = true;
    return hit;
  }
  GT.moveEnt = moveEnt;

  /* ---------- auto's zijn massief voor mensen; je kunt op het dak springen en staan ---------- */
  const ROOFH = { bus: 12.7, van: 9.4, icecream: 9.4, me: 9.4, sedan: 8.6, taxi: 8.6, cop: 8.6, hatch: 8.2, sport: 7, droom: 9, hover: 9, copHover: 9, bike: 6, tractor: 10 };
  GT.carRoofH = (c) => (c.wreck ? 5 : (ROOFH[c.type] || 8.6));
  /* lokale coordinaten (langs, dwars) van punt (x,y) in het assenstelsel van de auto */
  function carLoc(c, x, y) { const co = Math.cos(c.ang), si = Math.sin(c.ang), dx = x - c.x, dy = y - c.y; return [dx * co + dy * si, -dx * si + dy * co]; }
  /* auto waar je met je voeten op (of boven) het dak staat; r = marge rond de auto */
  GT.carTop = function (x, y, z, r) {
    let best = null, bh = -1;
    for (const c of S.cars) {
      const D = GT.CARS[c.type]; if (!D || c.rm) continue;
      const reach = D.l * 0.5 + r + 1; if (Math.abs(x - c.x) > reach || Math.abs(y - c.y) > reach) continue;
      const lc = carLoc(c, x, y); if (Math.abs(lc[0]) >= D.l * 0.5 - 0.5 + r || Math.abs(lc[1]) >= D.w * 0.5 + r) continue;
      const h = GT.carRoofH(c); if (z >= h - 0.6 && h > bh) { bh = h; best = c; }
    }
    return best;
  };
  /* afstand van een punt tot de rand van de auto (0 = erin) */
  GT.carEdgeDist = function (c, x, y) {
    const D = GT.CARS[c.type], lc = carLoc(c, x, y);
    return Math.hypot(Math.max(0, Math.abs(lc[0]) - D.l * 0.5), Math.max(0, Math.abs(lc[1]) - D.w * 0.5));
  };
  GT.airZ = (p) => Math.max(0, (p.z || 0) - (p.gz || 0));
  /* duwt een persoon (straal r, voeten op hoogte z) uit alle auto's waar hij niet bovenop staat */
  function carPush(e, r, z) {
    for (const c of S.cars) {
      const D = GT.CARS[c.type]; if (!D || c.rm) continue;
      const reach = D.l * 0.5 + r + 1; if (Math.abs(e.x - c.x) > reach || Math.abs(e.y - c.y) > reach) continue;
      const lc = carLoc(c, e.x, e.y), u = lc[0], v = lc[1], hl = D.l * 0.5 - 0.5 + r, hw = D.w * 0.5 + r;
      if (Math.abs(u) >= hl || Math.abs(v) >= hw) continue;
      if (z >= GT.carRoofH(c) - 0.6) continue;
      const co = Math.cos(c.ang), si = Math.sin(c.ang);
      const opts = [[hl - u + 0.05, 1, 0], [hl + u + 0.05, -1, 0], [hw - v + 0.05, 0, 1], [hw + v + 0.05, 0, -1]].sort((a, b) => a[0] - b[0]);
      for (const o of opts) {
        const nu = u + o[1] * o[0], nv = v + o[2] * o[0], nx = c.x + nu * co - nv * si, ny = c.y + nu * si + nv * co;
        if (!blockedC(nx, ny, r)) { e.x = nx; e.y = ny; break; }
      }
    }
  }
  GT.carPush = carPush;
  function carSupport() {
    const p = S.p;
    if (!p.car) {
      const st = p.stand;
      if (st && !st.rm && p.sl != null && S.cars.indexOf(st) >= 0) {   // meerijden op het dak
        const co = Math.cos(st.ang), si = Math.sin(st.ang), nx = st.x + p.sl * co - p.sv * si, ny = st.y + p.sl * si + p.sv * co;
        if (!blockedC(nx, ny, 4.5)) { p.x = nx; p.y = ny; }
      }
      carPush(p, 4.5, p.z || 0);
      const top = GT.carTop(p.x, p.y, p.z || 0, 2.5);
      p.stand = top && (p.z || 0) <= GT.carRoofH(top) + 0.8 ? top : null;
    } else p.stand = null;
    for (const e of S.peds) { if (e.dead || e.inCar || e.rm) continue; carPush(e, 4, 0); }
  }
  function dirOf(vx, vy) { return Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'r' : 'l') : vy > 0 ? 'd' : 'u'; }
  function look() {
    const base = GT.CAST.ketser.look, o = GT.OUTFITS[S.outfit];
    const f = S.stats.fat;
    const l = { skin: base.skin, hair: S.hairCol, style: S.hood ? 'hood' : S.hairStyle, shirt: o.shirt, pants: o.pants, shoes: base.shoes, acc: base.acc, fat: f < 35 ? 0 : f < 65 ? 1 : 2 };
    return l;
  }
  GT.playerLook = look;
  S.look = look;

  GT.puff = function (x, y, col, n, spd, life, size, g) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = Math.random() * spd; S.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (g ? 20 : 0), life: life * (0.6 + Math.random() * 0.6), max: life, col, size: size || 1, g: g || 0 }); }
    if (S.parts.length > 400) S.parts.splice(0, 100);
  };
  GT.floatText = function (x, y, text, col) { S.floats.push({ x, y, text, col: col || '#fff', t: 0 }); };
  GT.bark = function (e, text, t) { e.bark = { text, t: t || 2 }; };
  GT.addMoney = function (n, quiet) {
    S.money = Math.max(0, S.money + n);
    if (!quiet && n > 0) { A.sfx('cash'); GT.floatText(S.p.x, S.p.y - 26, '+$' + n, '#8aff8a'); }
  };
  const toast = (t, ms) => GT.ui && GT.ui.toast(t, ms);

  /* ---------- nieuwe sessie ---------- */
  GT.newGame = function () {
    Object.keys(S).forEach((k) => delete S[k]);
    Object.assign(S, fresh());
    S.look = look;
    GT.loadCity('kets', 'start');
    if (!GT._demo) toast('Welkom in De Kets. Hier gebeurt niks. Loop naar eettent Gekke Ahmet. Daar gebeurt ook niks. Maar met teringhete saus.', 6000);
  };
  GT.save = function () {
    if (!S.p || GT._demo) return;   // demo-wereld van het titelscherm schrijft nooit over je opslag heen
    const keep = ['city', 't', 'day', 'money', 'cur', 'wep', 'ammo', 'stats', 'outfit', 'owned', 'hood', 'hairStyle', 'hairCol', 'mIdx', 'unlocked', 'collected', 'bonus', 'tracks', 'finished', 'inv', 'item'];
    const o = {}; keep.forEach((k) => (o[k] = S[k]));
    o.v = 1; GT.store.set('save', o);
  };
  GT.hasSave = () => !!GT.store.get('save', null);
  GT.loadGame = function () {
    const o = GT.store.get('save', null); if (!o) return GT.newGame();
    Object.keys(S).forEach((k) => delete S[k]);
    Object.assign(S, fresh(), o);
    S.look = look;
    GT.loadCity(S.city, 'save');
    S.tracks = S.tracks || {};
    toast('Spel geladen. Je bent terug in ' + S.M.name + '. Niemand heeft je gemist.', 3000);
  };

  /* ---------- stad laden ---------- */
  GT.loadCity = function (id, how, carKeep) {
    S.city = id;
    S.M = maps[id] || (maps[id] = GT.buildMap(id));
    const M = S.M;
    S.cars = []; S.peds = []; S.bullets = []; S.pickups = []; S.parts = []; S.floats = []; S.npcs = []; S.skids = [];
    if (GT.extras) GT.extras.droomSpot(M, id);
    M.parked.forEach((c) => { if (c.type === 'droom' && carKeep && carKeep.car && carKeep.car.type === 'droom') return; GT.spawnCar(c.type, c.color, c.x, c.y, c.ang, { parked: true }); });
    M.collect.forEach((c) => { if (!S.collected[id].includes(c.id)) S.pickups.push({ x: c.x, y: c.y, kind: 'gold', cid: c.id, t: Math.random() * 6 }); });
    GT.radio && GT.radio.placeTapes(M, id);   // verborgen cassettes met onuitgebrachte tracks
    // minimap
    const [mc, mx] = GT.spr.mk(M.w, M.h);
    for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
      const t = M.tiles[y * M.w + x];
      mx.fillStyle = t === TL.ROAD ? '#58535f' : t === TL.WALK ? '#c9b99c' : t === TL.SAND ? '#e8d49b' : t === TL.WATER ? '#2f8f9f' : t === TL.BRICK ? '#b4684a' : t === TL.ASPH ? '#6a6672' : '#5f9a3a';
      mx.fillRect(x, y, 1, 1);
    }
    M.blds.forEach((b) => { mx.fillStyle = b.poi && GT.SHOPS[b.poi] ? '#e8a23a' : '#b86a58'; mx.fillRect(b.bx, b.by, b.bw, b.bh); });
    M.mini = mc;
    let sx, sy;
    const poi = (k) => M.pois[k];
    if (how === 'start' || how === 'save') { const h = poi(M.C.home); sx = h.x; sy = h.y + 6; }
    else if (how === 'train') { const h = poi('station'); sx = h.x; sy = h.y + 6; }
    else if (how === 'road') { const a = M.C.arrive[carKeep && carKeep.from] || [48, 4]; sx = a[0] * T + 8; sy = a[1] * T + 8; }
    else { const h = poi('station') || poi(M.C.home); sx = h.x; sy = h.y + 6; }
    S.p = { x: sx, y: sy, hp: how === 'save' ? 100 : (S.p ? S.p.hp : 100), armor: S.p ? S.p.armor : 0, dir: 'd', fx: 0, fy: 1, anim: 0, car: null, atkT: 0, hurtT: 0, aim: 0 };
    if (how === 'start') S.p.hp = 100;
    S.cam.x = sx - GT.view.w / 2; S.cam.y = sy - GT.view.h / 2;
    if (how === 'start' || how === 'save') {
      if (id === 'kets') GT.spawnCar('hatch', '#3a7bd5', M.pois.home.x + 56, M.pois.home.y + 28, 0, { parked: true });
    }
    if (carKeep && carKeep.car) {
      const k = carKeep.car;
      const c = GT.spawnCar(k.type, k.col, sx, sy, k.ang0 != null ? k.ang0 : Math.PI / 2, {});
      c.hp = k.hp; c.driver = 'player'; c.sp = 20; S.p.car = c; c.ai = null; c.parked = false;
    }
    GT.fillPopulation(true);
    if (GT.missions) GT.missions.onCity();
    GT.save();
  };

  /* ---------- voertuigen ---------- */
  let cid = 1;
  GT.spawnCar = function (type, col, x, y, ang, o) {
    o = o || {};
    const D = GT.CARS[type];
    const c = { id: cid++, type, col: col || GT.pick(D.cols), x, y, ang: ang || 0, sp: 0, hp: D.hp, maxHp: D.hp, driver: null, ai: null, parked: !!o.parked, mission: !!o.mission, smoke: 0, siren: false, hitT: 0, wreck: false, ramT: 0, ud: o.ud || 0, w: D.w, l: D.l };
    S.cars.push(c); return c;
  };
  function roadOK(tx, ty) { const M = S.M; return tx >= 2 && ty >= 2 && tx < M.w - 2 && ty < M.h - 2 && M.roadC[ty * M.w + tx] === 1; }
  function routeDirs(tx, ty, notBack) {
    const out = [];
    for (let d = 0; d < 4; d++) if (roadOK(tx + DX[d], ty + DY[d]) && d !== notBack) out.push(d);
    return out;
  }
  GT.spawnTraffic = function (x, y, o) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (!roadOK(tx, ty)) return null;
    const dirs = routeDirs(tx, ty, -1); if (!dirs.length) return null;
    const type = (o && o.type) || pick(['hatch', 'hatch', 'sedan', 'sedan', 'taxi', 'van', 'bus', 'tractor', 'bike', 'sport']);
    const d = pick(dirs);
    const c = GT.spawnCar(type, (o && o.col) || undefined, tx * T + 8, ty * T + 8, d * Math.PI / 2, o);
    c.driver = 'ai'; c.ai = { tx, ty, dir: d, prog: 0, mode: (o && o.mode) || 'route' };
    c.sp = GT.CARS[type].v * 0.4;
    return c;
  };
  function ccenter(c) { return [c.ai.tx * T + 8, c.ai.ty * T + 8]; }

  function aiRoute(c, dt) {
    const D = GT.CARS[c.type], ai = c.ai, M = S.M;
    const cruise = D.v * (ai.mode === 'flee' ? 0.72 : 0.42);
    // obstakel vooruit?
    const ahx = c.x + Math.cos(c.ang) * 22, ahy = c.y + Math.sin(c.ang) * 22;
    let block = false, by = 0; // by: 1 = speler in de weg, 2 = andere auto, 3 = voetganger
    for (const o of S.cars) { if (o !== c && !o.wreck && Math.abs(o.x - ahx) < 13 && Math.abs(o.y - ahy) < 13) { block = true; by = o === S.p.car ? 1 : 2; break; } }
    if (!block && !S.p.car && Math.abs(S.p.x - ahx) < 10 && Math.abs(S.p.y - ahy) < 10) { block = true; by = 1; }
    if (!block) for (const e of S.peds) { if (!e.dead && Math.abs(e.x - ahx) < 9 && Math.abs(e.y - ahy) < 9) { block = true; by = 3; break; } }
    if (block && ai.mode !== 'flee') {
      c.sp = Math.max(0, c.sp - 260 * dt);
      if (c.sp < 5) { // claxon alleen op relevante momenten (zie A.honk: afstand, cooldowns, max. 1 tegelijk)
        c.blkT = (c.blkT || 0) + dt; const t = c.blkT, h = c.hn | 0;
        if (by === 1) { if (h === 0 && t > 0.9) { c.hn = 1; A.honk(c, 'tap'); } else if (h === 1 && t > 3.6) { c.hn = 2; A.honk(c, 'long'); } else if (h === 2 && t > 8) { c.hn = 3; A.honk(c, 'double'); } }
        else if (by === 3) { if (h === 0 && t > 1.1) { c.hn = 1; if (Math.random() < 0.45) A.honk(c, 'tap'); } }
        else if (h === 0 && t > 2.4) { c.hn = 1; if (Math.random() < 0.15) A.honk(c, 'tap'); }
      }
    } else {
      c.blkT = 0; c.hn = 0; c.sp += (cruise - c.sp) * Math.min(1, dt * 1.4);
      const pc = S.p.car; // bijna-aanrijding: zwaar geclaxonneerd door de ander
      if (pc && pc !== c && Math.abs(pc.sp) > 90 && Math.abs(pc.x - c.x) < 30 && Math.abs(pc.y - c.y) < 30 && Math.random() < dt * 3) A.honk(c, 'near');
    }
    ai.prog += (c.sp * dt) / T;
    while (ai.prog >= 1) {
      ai.prog -= 1; ai.tx += DX[ai.dir]; ai.ty += DY[ai.dir];
      const back = (ai.dir + 2) % 4;
      let opts = routeDirs(ai.tx, ai.ty, back);
      if (!opts.length) { ai.dir = back; continue; }
      if (ai.mode === 'flee') {
        const pp = pos(); let best = opts[0], bd = -1;
        opts.forEach((d) => { const dd = dist(pp.x, pp.y, (ai.tx + DX[d] * 4) * T, (ai.ty + DY[d] * 4) * T) + Math.random() * 40; if (dd > bd) { bd = dd; best = d; } });
        ai.dir = best;
      } else if (opts.includes(ai.dir) && Math.random() < 0.65) { /* rechtdoor */ } else ai.dir = pick(opts);
    }
    const a0 = ccenter(c), nx = ai.tx + DX[ai.dir], ny = ai.ty + DY[ai.dir];
    const rx = -DY[ai.dir] * 6, ry = DX[ai.dir] * 6;
    c.x = a0[0] + (DX[ai.dir] * ai.prog * T) + rx; c.y = a0[1] + (DY[ai.dir] * ai.prog * T) + ry;
    const ta = ai.dir * Math.PI / 2;
    c.ang += GT.angDiff(c.ang, ta) * Math.min(1, dt * 7);
  }

  /* een hovercraft glijdt ook over water (maar niet de kaart af) */
  function hoverSolid(x, y) {
    const M = S.M, tx = Math.floor(x / T), ty = Math.floor(y / T);
    if (tx < 1 || ty < 1 || tx >= M.w - 1 || ty >= M.h - 1) return true;
    const i = ty * M.w + tx;
    return M.tiles[i] === TL.WATER ? false : M.solid[i] === 1;
  }
  /* ---------- slippen ----------
     snelheid = langs de neus (c.sp) + dwars (c.sl). Sturen draait de neus, de snelheidsvector blijft even hangen;
     grip (gk) trekt de dwarse snelheid weer weg. Lage grip = glijden. Zware slip scheurt bandensporen + rook + gekrijs. */
  function carSlip(c, D, dt, dAng, gk) {
    const sp0 = c.sp, sl0 = c.sl || 0, ca = Math.cos(dAng), sa = Math.sin(dAng);
    let sp = sp0 * ca + sl0 * sa, sl = sl0 * ca - sp0 * sa;
    const mag = Math.hypot(sp, sl), slN = sl * Math.exp(-gk * dt), scrub = Math.abs(sl - slN);
    const spN = (sp >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, mag * mag - slN * slN));
    c.sp = spN - (spN >= 0 ? 1 : -1) * scrub * 0.3;    // het wegglijden kost snelheid
    c.sl = GT.clamp(slN, -D.v, D.v);
  }
  S.skids = S.skids || [];
  /* bandensporen achter de achterwielen + rook + gekrijs; speler = aanhoudend geluid, andere auto's = losse piep */
  function skidFx(c, D, dt, isPlayer) {
    const sl = Math.abs(c.sl || 0), braking = isPlayer && c._brake2 && Math.abs(c.sp) > 90;
    const lvl = GT.clamp((sl - 16) / 40, 0, 1);
    const act = lvl > 0.02 || braking;
    if (isPlayer) A.setSkid(act ? Math.max(lvl, braking ? 0.35 : 0) : 0);
    else if (lvl > 0.25 && (c._sqAt || 0) < S.time) { c._sqAt = S.time + 1.2 + Math.random(); A.sfx('skid', { x: c.x, y: c.y, v: 0.5 + lvl * 0.5 }); }
    if (!act) { c._skp = null; return; }
    const co = Math.cos(c.ang), si = Math.sin(c.ang), bx = c.x - co * D.l * 0.32, by = c.y - si * D.l * 0.32, wz = D.w * 0.38;
    const wh = [[bx - si * wz, by + co * wz], [bx + si * wz, by - co * wz]];
    if (c._skp) for (let i = 0; i < 2; i++) {
      const a = c._skp[i], b = wh[i];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1.2) { S.skids.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], t: S.time, a: Math.max(0.35, lvl) }); c._skp[i] = b; }
    } else c._skp = wh;
    if (S.skids.length > 700) S.skids.splice(0, S.skids.length - 700);
    c._smT = (c._smT || 0) - dt;
    if (lvl > 0.15 && c._smT <= 0) { c._smT = 0.06; const w = wh[(Math.random() * 2) | 0]; GT.puff(w[0], w[1] - 1, GT.pick(['#e4e4e4', '#d2d2d2', '#c2c2c2']), 1, 9, 0.7, 2, 1); }
  }
  /* vastgezette auto (bv. door een andere auto in een muur geduwd): zet hem op de dichtstbijzijnde vrije plek */
  function carProbesFree(D, x, y, ang) {
    const hl = D.l * 0.42, sf = D.hover ? hoverSolid : (px, py) => GT.solidAt(S.M, px, py);
    return !(sf(x + Math.cos(ang) * hl, y + Math.sin(ang) * hl) || sf(x - Math.cos(ang) * hl, y - Math.sin(ang) * hl) || sf(x, y));
  }
  function carUnstick(c, D) {
    if (carProbesFree(D, c.x, c.y, c.ang)) return false;
    for (let r = 3; r <= 24; r += 3) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r; if (carProbesFree(D, x, y, c.ang)) { c.x = x; c.y = y; c.sp = 0; c.sl = 0; return true; } }
    for (const da of [0.5, -0.5, 1.0, -1.0, 1.57, -1.57]) if (carProbesFree(D, c.x, c.y, c.ang + da)) { c.ang += da; c.sp = 0; c.sl = 0; return true; }
    return false;
  }
  function carCollideWorld(c, ox, oy, dt, oa) {
    const D = GT.CARS[c.type], hl = D.l * 0.42, solidAt = D.hover ? hoverSolid : (x, y) => GT.solidAt(S.M, x, y);
    const px = c.x + Math.cos(c.ang) * hl, py = c.y + Math.sin(c.ang) * hl;
    const bx = c.x - Math.cos(c.ang) * hl, by = c.y - Math.sin(c.ang) * hl;
    if (solidAt(px, py) || solidAt(bx, by) || solidAt(c.x, c.y)) {
      const imp0 = Math.abs(c.sp);
      if (imp0 < 70) {
        /* zacht contact: langs de muur schuiven (eerst x, dan y) i.p.v. dood te blijven staan; zo blijft niemand op een hoekje hangen */
        const cs = Math.cos(c.ang), sn = Math.sin(c.ang), nx = c.x, ny = c.y;
        const fr = (x, y) => !(solidAt(x + cs * hl, y + sn * hl) || solidAt(x - cs * hl, y - sn * hl) || solidAt(x, y));
        let slid = false;
        if (fr(nx, oy)) { c.y = oy; slid = true; } else if (fr(ox, ny)) { c.x = ox; slid = true; }
        if (slid) {
          if (oa != null) c.ang = oa;
          if (imp0 > 30 && c.hitT <= 0) { c.hp -= imp0 * 0.06; c.hitT = 0.25; A.sfx('crash', { x: c.x, y: c.y, i: imp0 / 300 }); S.shake = Math.min(4, imp0 / 30); }
          c.sp *= 0.9; c.sl = (c.sl || 0) * 0.9;
          return false;
        }
      }
      c.x = ox; c.y = oy; if (oa != null) c.ang = oa;
      const imp = Math.abs(c.sp);
      if (imp > 30) {
        c.hp -= imp * 0.12; c.hitT = 0.2; A.sfx('crash', { x: c.x, y: c.y, i: imp / 220 }); S.shake = Math.min(8, imp / 25);
        GT.puff(px, py, '#ffd070', 6, 60, 0.3, 1);
        if (c.driver === 'player' && imp > 90) GT.crime('crash', c.x, c.y);
      }
      c.sp *= -0.3; c.sl = (c.sl || 0) * -0.3;
      return true;
    }
    return false;
  }
  function carVsCars(c, dt) {
    for (const o of S.cars) {
      if (o === c || o.wreck) continue;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy), minD = (c.l + o.l) * 0.32;
      if (d < minD && d > 0.01) {
        const nx = dx / d, ny = dy / d, push = (minD - d) * 0.5;
        if (!o.ai || o.ai.mode !== 'route') { o.x += nx * push; o.y += ny * push; } else if (!o.parked) { /* verkeer wordt niet geduwd */ }
        if (!o.parked || true) { c.x -= nx * push * (o.parked ? 2 : 1); c.y -= ny * push * (o.parked ? 2 : 1); }
        const rel = Math.abs(c.sp) + Math.abs(o.sp || 0);
        if (rel > 40 && c.hitT <= 0) {
          const dmg = rel * 0.09;
          c.hp -= dmg * 0.7; o.hp -= dmg; c.hitT = 0.25; o.hitT = 0.25;
          A.sfx('crash', { x: c.x, y: c.y, i: rel / 200 }); S.shake = Math.min(7, rel / 30);
          GT.puff((c.x + o.x) / 2, (c.y + o.y) / 2, '#ffd070', 6, 70, 0.3, 1);
          if (c.driver === 'player') { GT.crime('crash', c.x, c.y); if (o.driver === 'ai' && o.ai) { o.ai.blockT = 1; } GT.missions && GT.missions.onRam(o, rel); }
          if (o.driver === 'ai' && !o.mission) { o.sp *= 0.3; }
          c.sp *= 0.55;
        }
      }
    }
  }
  function carSolid(c) { return c.driver === 'player' || (c.ai && c.ai.mode === 'chase'); }

  function updateCar(c, dt) {
    c.hitT = Math.max(0, c.hitT - dt);
    if (c.wreck) { c.sp *= 0.9; c.ud += dt; if (c.ud > 25) c.rm = true; return; }
    const D = GT.CARS[c.type];
    if (c.hp <= 0) { explodeCar(c); return; }
    if (c.hp < c.maxHp * 0.4) {   // rook uit de motorkap: lichtgrijs/wit bij lichte schade, steeds donkerder (roet) bij zware schade
      c.smoke -= dt;
      if (c.smoke <= 0) {
        const f = c.hp / c.maxHp, heavy = f < 0.2;
        c.smoke = heavy ? 0.08 : 0.12;
        GT.puff(c.x + Math.cos(c.ang) * 8, c.y + Math.sin(c.ang) * 8 - 4, pick(heavy ? ['#2e2e2e', '#3c3c3c', '#4a4a4a', '#5a5a5a'] : ['#b8b8b8', '#c8c8c8', '#a4a4a4', '#d6d6d6']), 1, 14, heavy ? 1.1 : 0.9, heavy ? 3 : 2, 1);
      }
    }
    if (c.driver === 'player') return updatePlayerCar(c, dt);
    if (c.ai && c.ai.mode === 'chase') return updateCopCar(c, dt);
    if (c.ai) { if (c.ai.blockT > 0) { c.ai.blockT -= dt; c.sp = Math.max(0, c.sp - 200 * dt); return; } aiRoute(c, dt); return; }
    // geparkeerd / losstaand: rol uit
    if (Math.abs(c.sp) > 1) {
      const ox = c.x, oy = c.y; c.sp *= 1 - Math.min(1, 1.6 * dt);
      c.x += Math.cos(c.ang) * c.sp * dt; c.y += Math.sin(c.ang) * c.sp * dt; carCollideWorld(c, ox, oy, dt);
    }
    if (c.parked) { /* blijft staan */ }
  }
  function updatePlayerCar(c, dt) {
    const D = GT.CARS[c.type], p = S.p;
    carUnstick(c, D);
    let thr = GT.clamp(-IN.ay(), -1, 1), st = GT.clamp(IN.ax(), -1, 1);
    const brake = IN.down.atk || IN.down.sprint;
    c._brake2 = !!brake;
    /* touch: de joystick wijst waar je heen wilt (zoals te voet); de auto bepaalt zelf vooruit/achteruit en hoe hij stuurt */
    const J = IN.joy, jm = Math.hypot(J.x, J.y), kbd = IN.down.up || IN.down.down || IN.down.left || IN.down.right;
    if (J.active && !kbd) {
      if (jm > 0.15) {
        const w = GT.scr2world(J.x, J.y), tg = Math.atan2(w.y, w.x), diff = GT.angDiff(c.ang, tg), ad = Math.abs(diff);
        if (c._rev) { if (ad < 1.45) c._rev = false; } else if (ad > 1.95 && c.sp < 40) c._rev = true; else if (ad > 2.6) c._rev = true;
        const mg = Math.min(1, jm * 1.15);
        if (!c._rev) { st = GT.clamp(diff / 0.5, -1, 1); thr = mg * (1 - 0.4 * Math.min(1, ad / 1.6)); }
        else if (c.sp > 22) { thr = -1; st = GT.clamp(diff / 0.5, -1, 1) * 0.3; }    // eerst afremmen, dan achteruit
        else { st = -GT.clamp(GT.angDiff(c.ang, tg + Math.PI) / 0.5, -1, 1); thr = -mg; }
      } else { thr = 0; st = 0; c._rev = false; }
    } else if (!kbd) c._rev = false;
    if (thr > 0.05) { if (c.sp < 0) c.sp += D.a * 2.4 * thr * dt; else c.sp += D.a * thr * dt * (1 - c.sp / (D.v * 1.15)); }
    else if (thr < -0.05) { if (c.sp > 0) c.sp -= D.a * 2.5 * -thr * dt; else c.sp -= D.a * 0.55 * -thr * dt; }
    else c.sp *= 1 - Math.min(1, 0.9 * dt);
    /* handrem-slip: rem + sturen bij tempo = de achterkant breekt uit; je houdt je snelheid grotendeels vast */
    const aSp0 = Math.abs(c.sp), hand = !D.hover && brake && aSp0 > 55 && Math.abs(st) > 0.2;
    if (brake) c.sp *= 1 - Math.min(1, (hand ? 0.85 : 3.2) * dt);
    c.sp = GT.clamp(c.sp, -D.v * 0.38, D.v);
    const grip = D.hover ? Math.min(1, 0.4 + Math.abs(c.sp) / 60) : Math.min(1, Math.abs(c.sp) / 45), sgn = c.sp >= 0 ? 1 : -1;
    const dAng = st * D.t * grip * sgn * (1 - Math.abs(c.sp) / D.v * 0.3) * dt * (brake && Math.abs(c.sp) > 60 ? (hand ? 1.4 : 1.5) : 1);
    c.ang += dAng;
    const ox = c.x, oy = c.y;
    if (D.hover) { // zweeft: glijdt na bij het sturen
      const tx = Math.cos(c.ang) * c.sp, ty = Math.sin(c.ang) * c.sp, k = Math.min(1, dt * 2.4);
      c.hvx = (c.hvx == null ? tx : c.hvx) + (tx - (c.hvx == null ? tx : c.hvx)) * k; c.hvy = (c.hvy == null ? ty : c.hvy) + (ty - (c.hvy == null ? ty : c.hvy)) * k;
      c.x += c.hvx * dt; c.y += c.hvy * dt;
    } else {
      const aSp = Math.abs(c.sp), fast = GT.clamp((aSp - D.v * 0.6) / (D.v * 0.4), 0, 1);
      carSlip(c, D, dt, dAng, hand ? 1.1 : 20 - 14 * fast * Math.abs(st));
      c.x += (Math.cos(c.ang) * c.sp - Math.sin(c.ang) * c.sl) * dt; c.y += (Math.sin(c.ang) * c.sp + Math.cos(c.ang) * c.sl) * dt;
      skidFx(c, D, dt, true);
    }
    if (carCollideWorld(c, ox, oy, dt) && D.hover) { c.hvx = 0; c.hvy = 0; }
    carVsCars(c, dt);
    // aanrijden voetgangers
    if (Math.abs(c.sp) > 42) for (const e of S.peds) {
      if (e.dead || e.inCar) continue;
      if (Math.abs(e.x - c.x) < 12 && Math.abs(e.y - c.y) < 12 && dist(e.x, e.y, c.x, c.y) < c.l * 0.45) {
        const was = e.hp; GT.hurtPed(e, Math.abs(c.sp) * 0.55, 'car', Math.cos(c.ang) * 90, Math.sin(c.ang) * 90);
        A.sfx('punch', { x: e.x, y: e.y }); GT.puff(e.x, e.y - 8, '#ffe060', 5, 60, 0.4, 1);
        if (e.hp <= 0 && was > 0) GT.crime('runover', e.x, e.y, e);
        c.sp *= 0.94;
      }
    }
    p.x = c.x; p.y = c.y;
    if (IN.hit('horn')) A.sfx('horn');
    A.setEngine(true, Math.abs(c.sp) / D.v, c.type);
    if (S.wanted === 0 || true) { /* geen speciale regels */ }
  }
  /* ---------- slimme politie ----------
     kostenveld (Dijkstra over de tegels) vanaf de speler, apart voor auto's, hovercrafts en agenten te voet.
     Is er vrij zicht op de speler dan gaat de politie er recht op af, anders volgt hij het kostenveld om gebouwen,
     bomen en andere obstakels heen (met zichtlijn-afsnijding zodat het er soepel uitziet). */
  const nav = { ground: { d: null, t: -9, tx: -1, ty: -1, M: null }, hover: { d: null, t: -9, tx: -1, ty: -1, M: null }, foot: { d: null, t: -9, tx: -1, ty: -1, M: null } };
  const NAVD = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function navPass(kind, i) { const M = S.M; return M.solid[i] !== 1 || (kind === 'hover' && M.tiles[i] === TL.WATER); }
  function nearestPass(kind, tx, ty) {
    const M = S.M, W = M.w, H = M.h;
    for (let r = 0; r <= 8; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = tx + dx, y = ty + dy; if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
      if (navPass(kind, y * W + x)) return y * W + x;
    }
    return -1;
  }
  function navField(kind) {
    const f = nav[kind], M = S.M, W = M.w, H = M.h, P = pos(), ptx = Math.floor(P.x / T), pty = Math.floor(P.y / T);
    if (f.d && f.M === M && S.time - f.t < 0.25) return f;
    if (f.d && f.M === M && f.tx === ptx && f.ty === pty && S.time - f.t < 1.5) return f;
    if (!f.d || f.d.length !== W * H) f.d = new Int16Array(W * H);
    const d = f.d; d.fill(-1); f.M = M; f.t = S.time; f.tx = ptx; f.ty = pty;
    const st = nearestPass(kind, ptx, pty); if (st < 0) return f;
    const B = [[], [], [], []]; let c = 0, left = 1; d[st] = 0; B[0].push(st);
    while (left > 0) {
      const q = B[c & 3];
      while (q.length) {
        const i = q.pop(); left--;
        if (d[i] !== c) continue;
        const x = i % W, y = (i / W) | 0;
        for (let k = 0; k < 4; k++) {
          const nx = x + NAVD[k][0], ny = y + NAVD[k][1]; if (nx < 1 || ny < 1 || nx >= W - 1 || ny >= H - 1) continue;
          const ni = ny * W + nx; if (!navPass(kind, ni)) continue;
          const nc = c + (M.roadC[ni] === 1 || kind === 'hover' ? 2 : 3);
          if (d[ni] < 0 || nc < d[ni]) { d[ni] = nc; B[nc & 3].push(ni); left++; }
        }
      }
      c++;
    }
    return f;
  }
  function blockedFor(kind, x, y) { return kind === 'hover' ? hoverSolid(x, y) : GT.solidAt(S.M, x, y); }
  function lineClear(kind, x0, y0, x1, y1, r) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 1) return true;
    const ux = dx / L, uy = dy / L, px = -uy * r, py = ux * r, n = Math.ceil(L / 5);
    for (let k = 1; k <= n; k++) {
      const t = Math.min(L, k * 5), x = x0 + ux * t, y = y0 + uy * t;
      if (blockedFor(kind, x, y) || blockedFor(kind, x + px, y + py) || blockedFor(kind, x - px, y - py)) return false;
    }
    return true;
  }
  const _wp = { x: 0, y: 0, direct: true };
  GT.navTarget = function (kind, x, y, r, tx, ty) {
    _wp.direct = false; _wp.x = tx; _wp.y = ty;
    if (lineClear(kind, x, y, tx, ty, r)) { _wp.direct = true; return _wp; }
    const f = navField(kind), M = S.M, W = M.w, d = f.d;
    let cur = Math.floor(y / T) * W + Math.floor(x / T);
    if (!d || !(d[cur] >= 0)) return _wp;                        // geen route bekend: rechtuit proberen (de vastzit-logica redt de rest)
    let bx = -1, by = 0, first = true;
    for (let s = 0; s < 10; s++) {
      let nb = -1, nd = d[cur]; const cx = cur % W, cy = (cur / W) | 0;
      for (let k = 0; k < 4; k++) { const ni = (cy + NAVD[k][1]) * W + cx + NAVD[k][0]; if (d[ni] >= 0 && d[ni] < nd) { nd = d[ni]; nb = ni; } }
      if (nb < 0) break;
      cur = nb; const wx = (cur % W) * T + 8, wy = ((cur / W) | 0) * T + 8;
      if (first || lineClear(kind, x, y, wx, wy, r)) { bx = wx; by = wy; first = false; } else break;
    }
    if (bx >= 0) { _wp.x = bx; _wp.y = by; }
    return _wp;
  };

  function updateCopCar(c, dt) {
    const D = GT.CARS[c.type], P = pos(), kind = D.hover ? 'hover' : 'ground', ai = c.ai;
    const dd = dist(P.x, P.y, c.x, c.y);
    ai.t = (ai.t || 0) + dt; ai.hitT = Math.max(0, (ai.hitT || 0) - dt);
    carUnstick(c, D);
    if ((S.wanted === 0 && dd > 380) || (D.hover && S.wanted < 5 && dd > 300)) { c.rm = true; return; }
    const wp = GT.navTarget(kind, c.x, c.y, D.hover ? 8 : 7, P.x, P.y), ta = Math.atan2(wp.y - c.y, wp.x - c.x);
    let tgtSp = D.v * (S.wanted >= 3 ? 0.95 : 0.8);
    let diff = GT.angDiff(c.ang, ta);
    tgtSp *= GT.clamp(1.2 - Math.abs(diff) / 1.4, 0.4, 1);         // voor een scherpe bocht van het gas
    if (ai.rev > 0) { ai.rev -= dt; tgtSp = -D.v * 0.35; diff = ai.rs ? ai.rs : -diff; }
    if (dd < 40 && !S.p.car && wp.direct) tgtSp = 0;
    // vast komen te zitten (tegen iets aan met gas erop): even achteruit, de neus de andere kant op
    if (!(ai.rev > 0) && tgtSp > 25 && Math.abs(c.sp) < 9) {
      ai.stk = (ai.stk || 0) + dt;
      if (ai.stk > 0.6) { ai.stk = 0; ai.rev = 1.0; ai.nStuck = (ai.nStuck || 0) + 1; ai.rs = ai.nStuck > 1 ? (Math.random() < 0.5 ? 1 : -1) : 0; }
    } else ai.stk = 0;
    c.sp += (tgtSp - c.sp) * Math.min(1, dt * 1.6);
    const st = GT.clamp(diff, -1, 1); let dAng = st * D.t * Math.min(1, Math.abs(c.sp) / 50) * (c.sp >= 0 ? 1 : -1) * dt;
    const oa = c.ang; c.ang += dAng;
    if (!carProbesFree(D, c.x, c.y, c.ang)) { c.ang = oa; dAng = 0; }     // draaien tegen een obstakel aan kan niet: eerst even terug (anders blijft hij hangen op een hoekje)
    const ox = c.x, oy = c.y;
    if (D.hover) { c.x += Math.cos(c.ang) * c.sp * dt; c.y += Math.sin(c.ang) * c.sp * dt; }
    else {
      const fast = GT.clamp((Math.abs(c.sp) - D.v * 0.55) / (D.v * 0.45), 0, 1);
      carSlip(c, D, dt, dAng, 18 - 11 * fast * Math.abs(st));      // met vol gas de bocht in = uitbreken en bandensporen
      c.x += (Math.cos(c.ang) * c.sp - Math.sin(c.ang) * c.sl) * dt; c.y += (Math.sin(c.ang) * c.sp + Math.cos(c.ang) * c.sl) * dt;
      skidFx(c, D, dt, false);
    }
    if (carCollideWorld(c, ox, oy, dt, c.ang)) { if (ai.hitT > 0) { ai.rev = 0.9; ai.stuck = (ai.stuck || 0) + 1; ai.rs = 0; } ai.hitT = 0.7; }
    else if (Math.abs(c.sp) > 40) ai.nStuck = 0;
    carVsCars(c, dt);
    // aanrijden speler (te voet)
    if (!S.p.car && dist(c.x, c.y, S.p.x, S.p.y) < 11 && Math.abs(c.sp) > 40 && S.p.hurtT <= 0) GT.hurtPlayer(Math.abs(c.sp) * 0.15, 'car');
    // agenten stappen uit als de speler te voet is
    if (!S.p.car && dd < 70 && S.wanted > 0 && !c.ai.dropped) {
      c.ai.dropped = true; c.driver = null; c.ai = null; c.sp *= 0.2; c.siren = true;
      for (let i = 0; i < 2; i++) GT.spawnPed(c.type === 'me' ? 'me' : 'cop', c.x + (i ? 8 : -8), c.y + 6, {});
    }
  }
  function explodeCar(c) {
    c.wreck = true; c.hp = 0; c.ud = 0; c.col = '#2b2b30'; c.driver = c.driver === 'player' ? null : c.driver; c.ai = null; c.siren = false;
    GT.explode(c.x, c.y);
    if (S.p.car === c) { S.p.car = null; A.setEngine(false); S.p.x = c.x + 14; S.p.y = c.y + 6; GT.hurtPlayer(35, 'boom'); }
    if (c.mission && GT.missions) GT.missions.onCarLost(c);
  }
  GT.explode = function (x, y) {
    A.sfx('boom', { x: x, y: y }); S.shake = 12; S.flash = 0.25;
    GT.puff(x, y, '#ffb030', 22, 120, 0.6, 3); GT.puff(x, y, '#ff5a20', 14, 90, 0.7, 3); GT.puff(x, y, '#444', 12, 50, 1.2, 4, 1);
    S.peds.forEach((e) => { if (!e.dead && dist(e.x, e.y, x, y) < 48) GT.hurtPed(e, 90, 'boom', (e.x - x) * 3, (e.y - y) * 3); });
    S.cars.forEach((o) => { if (!o.wreck && dist(o.x, o.y, x, y) < 44 && o.hp > 0) o.hp -= 50; });
    if (!S.p.car && dist(S.p.x, S.p.y, x, y) < 42) GT.hurtPlayer(35, 'boom');
    GT.crime('explode', x, y);
  };

  /* ---------- crime en wanted ---------- */
  const HEAT = { assault: 0.5, kill: 1.6, killcop: 3.2, carjack: 1.6, gunfire: 0.35, crash: 0.2, explode: 2.2, runover: 1.2, copassault: 1.5 };
  GT.crime = function (kind, x, y, who) {
    if (who && who.noCrime) return;
    let w = S.wanted > 0;
    if (!w) for (const e of S.peds) { if (e.dead || e.hostile) continue; const dd = dist(e.x, e.y, x, y); if ((e.kind === 'cop' || e.kind === 'me') ? dd < 280 : dd < 110) { w = true; if (e.kind === 'civ' && Math.random() < 0.5) { GT.bark(e, 'Ik bel de politie!', 2); } break; } }
    S.heat += (HEAT[kind] || 0.2) * (w ? 1 : 0.15);
    let lvl = 0; for (let i = 1; i < LEVELS.length; i++) if (S.heat >= LEVELS[i]) lvl = i;
    if (lvl > S.wanted) { S.wanted = lvl; S.wantedT = 0; GT.ui && GT.ui.wanted(); }
  };
  GT.setWanted = function (l) { S.wanted = l; S.heat = LEVELS[l]; S.wantedT = 0; };

  /* ---------- speler ---------- */
  GT.hurtPlayer = function (d, src) {
    const p = S.p; if (S.state !== 'play') return;
    if (p.hurtT > 0 && src !== 'boom') return;
    let abs = Math.min(S.p.armor, d * 0.6); p.armor -= abs; p.hp -= d - abs; p.hurtT = 0.35;
    A.sfx('hurt'); S.shake = Math.max(S.shake, 3);
    GT.puff(p.x, p.y - 10, '#ffffff', 4, 40, 0.3, 1);
    if (p.hp <= 0) GT.wasted();
  };
  GT.wasted = function () {
    if (S.state !== 'play') return;
    S.state = 'over'; S.stats.wasted++; A.setEngine(false); A.setSiren(false); A.sfx('lose');
    if (S.mission) GT.missions.fail('Je bent KO gegaan.');
    GT.ui.over('wasted', pick(GT.TXT.wasted), () => respawn('hospital'));
  };
  GT.busted = function () {
    if (S.state !== 'play') return;
    S.state = 'over'; S.stats.busted++; A.setEngine(false); A.setSiren(false); A.sfx('lose');
    if (S.mission) GT.missions.fail('Je bent aangehouden.');
    GT.ui.over('busted', pick(GT.TXT.busted), () => respawn('police'));
  };
  function respawn(where) {
    const M = S.M, h = M.pois[where] || M.pois.station;
    if (S.p.car) { S.p.car.driver = null; S.p.car = null; }
    S.p.x = h.x; S.p.y = h.y + 6; S.p.hp = 100; S.p.armor = 0; S.p.hurtT = 1;
    if (where === 'police') { const lose = Math.min(S.money, Math.floor(S.money * 0.1) + 50); S.money -= lose; S.wep = { fist: 1 }; S.ammo = {}; S.cur = 'fist'; GT.ui.toast('Je wapens zijn in beslag genomen en je betaalt $' + lose + ' boete.', 4000); }
    else { const lose = Math.min(S.money, 100); S.money -= lose; GT.ui.toast('Ziekenhuisrekening: $' + lose + ' (eigen risico).', 3500); }
    S.wanted = 0; S.heat = 0; S.bust = 0; GT.extras.reset();
    S.peds = S.peds.filter((e) => e.kind !== 'cop' && e.kind !== 'me');
    S.cars = S.cars.filter((c) => !(c.ai && c.ai.mode === 'chase'));
    S.t = (S.t + 3) % 24;
    S.state = 'play'; GT.fillPopulation(true);
    S.cam.x = S.p.x - GT.view.w / 2; S.cam.y = S.p.y - GT.view.h / 2;
    GT.save();
  }
  function nearestTarget(range, cone) {
    let best = null, bd = range;
    for (const e of S.peds) {
      if (e.dead) continue;
      const dx = e.x - S.p.x, dy = e.y - S.p.y, d = Math.hypot(dx, dy);
      if (d > bd) continue;
      const dot = (dx * S.p.fx + dy * S.p.fy) / (d || 1);
      if (dot < Math.cos(cone)) continue;
      bd = d; best = e;
    }
    return best;
  }
  function attack() {
    const p = S.p, wd = WEAPONS[S.cur];
    if (S.cur === 'klapper') { GT.extras.klapper(); return; }
    if (S.cur === 'fist') {
      p.atkT = 0.32; A.sfx('punch');
      let hit = false;
      const px = p.x + p.fx * 11, py = p.y - 6 + p.fy * 8;
      const dmg = wd.dmg * (1 + S.stats.muscle / 100 * 0.9);
      S.peds.forEach((e) => {
        if (e.dead) return;
        if (dist(e.x, e.y - 6, px, py) < 14) { hit = true; const was = e.hp; GT.hurtPed(e, dmg, 'p', p.fx * 90, p.fy * 90); GT.puff(e.x, e.y - 10, '#ffe060', 4, 50, 0.3, 1); if (e.kind === 'cop' || e.kind === 'me') GT.crime('copassault', e.x, e.y, e); else if (!e.hostile) GT.crime('assault', e.x, e.y, e); }
      });
      S.cars.forEach((c) => { if (c.driver === 'ai' && c.ai && c.ai.mode !== 'chase' && dist(c.x, c.y, px, py) < 14 && c.sp < 12) { /* carjack via act */ } });
      p.cd = wd.rate;
    } else {
      if ((S.ammo[S.cur] || 0) <= 0) { A.sfx('beep'); p.cd = 0.3; toast('Geen kogels meer. Je staat er als een idioot bij. Ammu-Piet heeft meer.', 1800); return; }
      S.ammo[S.cur]--;
      let ang = Math.atan2(p.fy, p.fx);
      const tg = nearestTarget(170, 0.7);
      if (tg) ang = Math.atan2(tg.y - 8 - (p.y - 8), tg.x - p.x);
      const n = wd.pellets || 1;
      for (let i = 0; i < n; i++) {
        const a = ang + (Math.random() - 0.5) * wd.spread * 2;
        S.bullets.push({ x: p.x + Math.cos(ang) * 8, y: p.y - 8 + Math.sin(ang) * 8, vx: Math.cos(a) * wd.spd, vy: Math.sin(a) * wd.spd, dmg: wd.dmg, own: 'p', life: wd.life });
      }
      p.atkT = 0.12; p.cd = wd.rate; A.sfx(wd.sfx); S.shake = Math.max(S.shake, S.cur === 'shotgun' ? 3 : 1);
      GT.puff(p.x + Math.cos(ang) * 10, p.y - 8 + Math.sin(ang) * 10, '#ffe08a', 3, 40, 0.12, 1);
      S.gunT = 0.5; GT.crime('gunfire', p.x, p.y);
      if (tg) { p.fx = Math.cos(ang); p.fy = Math.sin(ang); p.dir = dirOf(p.fx, p.fy); }
    }
  }
  GT.enterCar = (c) => enterCar(c);
  function enterCar(c) {
    const p = S.p;
    if (c.wreck) return;
    if (c.driver === 'ai' || c.ai) {
      if (c.ai && c.ai.mode !== 'chase' && c.driver === 'ai') { const e = GT.spawnPed('civ', c.x + 12, c.y + 6, { state: 'flee' }); GT.bark(e, pick(GT.TXT.barkCarjack), 2.5); GT.crime('carjack', c.x, c.y); }
      else if (c.ai && c.ai.mode === 'chase') GT.crime('carjack', c.x, c.y);
    }
    c.driver = 'player'; c.ai = null; c.parked = false; c.siren = false; p.car = c; c.sp = Math.max(0, c.sp * 0.3);
    A.sfx('door'); GT.missions && GT.missions.onEnterCar(c);
    toast(GT.CARS[c.type].n, 1200);
  }
  function exitCar() {
    const c = S.p.car, p = S.p; if (!c) return;
    const sx = -Math.sin(c.ang), sy = Math.cos(c.ang);
    let spots = [[sx * 15, sy * 15], [-sx * 15, -sy * 15], [Math.cos(c.ang) * -22, Math.sin(c.ang) * -22]];
    let ok = null;
    for (const s of spots) { if (!blockedC(c.x + s[0], c.y + s[1] + 4, 5)) { ok = s; break; } }
    if (!ok) { toast('Geen ruimte om uit te stappen.', 1200); return; }
    p.x = c.x + ok[0]; p.y = c.y + ok[1] + 4; c.driver = null; p.car = null; A.setEngine(false); A.sfx('door');
  }

  function interactions() {
    const p = S.p, M = S.M;
    S.prompt = ''; S.act = null;
    if (S.state !== 'play') return;
    if (p.car) {
      if (Math.abs(p.car.sp) < 60) { S.prompt = 'Uitstappen'; S.act = exitCar; }
      return;
    }
    let best = null, bd = 28;
    // missiestart
    const m = GT.MISSIONS[S.mIdx];
    if (m && !S.mission && m.city === S.city && M.pois[m.start]) {
      const o = M.pois[m.start], d = dist(p.x, p.y, o.x, o.y);
      if (d < bd) { best = { d, prompt: 'Praten met ' + GT.CAST[m.giver].name + ' - missie: ' + m.title, act: () => GT.missions.start(m) }; bd = d; }
    }
    for (const k in GT.SHOPS) {
      const o = M.pois[k]; if (!o || !o.door) continue;
      const d = dist(p.x, p.y, o.x, o.y);
      if (d < bd) { bd = d; best = { d, prompt: GT.SHOPS[k].title, act: () => GT.ui.shop(k) }; }
    }
    const h = M.pois[M.C.home];
    if (S.city === 'kets' && h) { const d = dist(p.x, p.y, h.x, h.y); if (d < bd) { bd = d; best = { d, prompt: 'Thuis (Mama)', act: () => GT.ui.shop('home') }; } }
    for (const c of S.cars) {
      if (c.wreck) continue;
      let d = dist(p.x, p.y, c.x, c.y);
      if (d >= 26 && GT.carEdgeDist(c, p.x, p.y) < 10) d = 24;   // tegen de neus of staart van een lange auto
      if (d < 26 && d < bd) { bd = d; best = { d, prompt: 'Instappen: ' + GT.CARS[c.type].n, act: () => enterCar(c) }; }
    }
    if (best) { S.prompt = best.prompt; S.act = best.act; }
  }

  function updatePlayer(dt) {
    const p = S.p;
    p.hurtT = Math.max(0, p.hurtT - dt); p.atkT = Math.max(0, p.atkT - dt); p.cd = Math.max(0, (p.cd || 0) - dt);
    if (IN.hit('wpn')) cycleWeapon();
    if (IN.hit('act') && S.act) S.act();
    GT.extras.player(dt);
    if (p.car) {
      if (IN.hit('radio')) GT.ui.radio();
      return;
    }
    A.setEngine(false);
    const sw = GT.scr2world(IN.ax(), IN.ay()), ax = sw.x, ay = sw.y;   // scherm-relatief (schuine camera): joystick omhoog = schermboven
    const sprint = IN.down.sprint;
    let sp = (sprint ? 100 : 62) * (1 - S.stats.fat / 100 * 0.25) * GT.extras.speedMul();
    const mag = Math.min(1, Math.hypot(ax, ay));
    if (mag > 0.05) {
      const nx = ax / (Math.hypot(ax, ay) || 1), ny = ay / (Math.hypot(ax, ay) || 1);
      p.fx = nx; p.fy = ny; p.dir = dirOf(nx, ny);
      const wb = GT.extras.wobble();
      moveEnt(p, nx * sp * mag + wb[0], ny * sp * mag + wb[1], dt, 4.5);
      p.anim += dt * (sprint ? 12 : 8);
      S.stats.fat = Math.max(0, S.stats.fat - dt * (sprint ? 0.12 : 0.02));
    } else p.anim = 0;
    if (IN.down.atk && p.cd <= 0) attack();
    if (IN.hit('radio')) GT.ui.radio();
    if (p.stand) { const lc = carLoc(p.stand, p.x, p.y); p.sl = lc[0]; p.sv = lc[1]; }   // plek op het dak, voor het meerijden
  }
  function cycleWeapon() {
    const have = WORDER.filter((w) => S.wep[w]); if (have.length < 2) return;
    S.cur = have[(have.indexOf(S.cur) + 1) % have.length];
    A.sfx('select'); toast(WEAPONS[S.cur].n, 900);
  }
  GT.cycleWeapon = cycleWeapon;

  /* ---------- voetgangers ---------- */
  let pid = 1;
  GT.spawnPed = function (kind, x, y, o) {
    o = o || {};
    const lk = kind === 'cop' ? GT.LOOKS.cop : kind === 'me' ? GT.LOOKS.me : kind === 'thug' ? GT.LOOKS.thug : kind === 'security' ? GT.LOOKS.security : o.look || GT.randomLook();
    const hp = kind === 'me' ? 90 : kind === 'cop' ? 55 : kind === 'security' ? 60 : kind === 'thug' ? 45 : 36;
    const e = { id: pid++, kind, x, y, hp, maxHp: hp, dir: 'd', anim: 0, look: lk, state: o.state || 'walk', vx: 0, vy: 0, t: Math.random() * 2, spd: rand(20, 30), dead: false, hitT: 0, cd: 0, bark: null, hostile: !!o.hostile, mission: !!o.mission, noCrime: !!o.noCrime, weapon: o.weapon || null, fx: 0, fy: 0 };
    if (o.state === 'flee') { e.t = 4; e.fx = S.p.x; e.fy = S.p.y; }
    S.peds.push(e); return e;
  };
  GT.hurtPed = function (e, dmg, src, kx, ky) {
    if (e.dead) return;
    if (e.chill > 0) { e.chill = 0; e.sleeping = false; }
    e.hp -= dmg; e.hitT = 0.15;
    if (e.junk && e.hp > 0 && Math.random() < 0.4) GT.bark(e, pick(GT.TXT.junkHit), 2.4);
    if (e.state === 'sit' && e.hp > 0) { e.state = 'flee'; e.t = 6; e.fx = S.p.x; e.fy = S.p.y; e.smk = 0; }
    if (kx || ky) moveEnt(e, kx * 0.2, ky * 0.2, 0.2, 4);
    if (e.hp <= 0) {
      e.dead = true; e.state = 'dead'; e.t = 0; S.stats.kills += src === 'p' || src === 'car' || src === 'boom' ? 1 : 0;
      GT.puff(e.x, e.y - 8, '#ffe060', 6, 70, 0.5, 1); GT.puff(e.x, e.y - 8, '#fff', 4, 50, 0.4, 1);
      if (e.kind === 'civ' || e.kind === 'thug') S.pickups.push({ x: e.x, y: e.y, kind: 'cash', val: GT.irand(5, 60), t: 0 });
      if (e.kind === 'cop' || e.kind === 'me') { if (Math.random() < 0.5) S.pickups.push({ x: e.x, y: e.y, kind: 'armor', t: 0 }); if (src === 'p') GT.crime('killcop', e.x, e.y, e); }
      else if (src === 'p' && !e.hostile) GT.crime('kill', e.x, e.y, e);
      if (Math.random() < 0.1 && e.kind === 'civ') S.pickups.push({ x: e.x + 4, y: e.y, kind: 'heart', t: 0 });
      if (e.mission && GT.missions) GT.missions.onKill(e);
      return;
    }
    A.sfx('hurt');
    if (src === 'p' || src === 'car') {
      if (e.kind === 'civ') { if (Math.random() < 0.3) { e.state = 'fight'; e.hostile = true; GT.bark(e, pick(GT.TXT.barkHit), 2); } else { e.state = 'flee'; e.t = 5; e.fx = S.p.x; e.fy = S.p.y; GT.bark(e, pick(GT.TXT.barkFlee), 2); } }
      else if (e.kind === 'thug' || e.kind === 'security') e.state = 'fight';
    }
    if (src === 'p' && (e.kind === 'civ')) { for (const o of S.peds) if (o !== e && o.kind === 'civ' && !o.dead && dist(o.x, o.y, e.x, e.y) < 70 && o.state !== 'flee') { o.state = 'flee'; o.t = 4; o.fx = e.x; o.fy = e.y; } }
  };
  function updatePed(e, dt) {
    const p = S.p, pp = pos();
    if (e.dead) { e.t += dt; if (e.t > 12) e.rm = true; return; }
    e.hitT = Math.max(0, e.hitT - dt); e.cd = Math.max(0, e.cd - dt);
    if (e.bark) { e.bark.t -= dt; if (e.bark.t <= 0) e.bark = null; }
    if (e.chill > 0 && GT.extras.chillTick(e, dt)) return;
    const dx = pp.x - e.x, dy = pp.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (e.junk && GT.extras.junkTick(e, dt, d)) return;
    let vx = 0, vy = 0, spd = 0;
    if (e.kind === 'cop' || e.kind === 'me') {
      if (S.wanted > 0) {
        e.state = 'chase';
        const stop = e.kind === 'me' ? 46 : 64;
        const wp = GT.navTarget('foot', e.x, e.y, 3.5, pp.x, pp.y);   // om muren/obstakels heen, rechtdoor bij vrij zicht
        if (d > stop || !wp.direct) {
          spd = e.kind === 'me' ? 70 : 66; const wx = wp.x - e.x, wy = wp.y - e.y, wl = Math.hypot(wx, wy) || 1; vx = wx / wl; vy = wy / wl;
          if (wl < 1.5) spd = 0;
        }
        else if (d < 28 && !p.car) { /* dichtbij: aanhouden */ }
        if (d < 190 && e.cd <= 0 && (S.wanted >= 1)) {
          e.cd = e.kind === 'me' ? 0.75 : 1.1;
          const a = Math.atan2(pp.y - 8 - (e.y - 8), pp.x - e.x) + (Math.random() - 0.5) * 0.35;
          S.bullets.push({ x: e.x, y: e.y - 8, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, dmg: e.kind === 'me' ? 7 : 5, own: 'e', life: 0.8 });
          A.sfx('shot', { x: e.x, y: e.y });
        }
        if (!p.car && d < 15 && S.state === 'play' && !(GT.airZ(p) > 2)) S.bust += dt * 0.75 / Math.max(1, S.wanted > 3 ? 1 : 1);
      } else if (e.state !== 'walk' && e.state !== 'idle') { e.state = 'walk'; }
    }
    if (e.kind === 'thug' || e.kind === 'security') {
      if (e.state === 'guard') { if (d < 150) { e.state = 'fight'; } }
      else if (e.state === 'fight' || e.hostile) e.state = 'fight';
    }
    if (e.state === 'fight') {
      const ranged = e.weapon === 'pistol';
      const stop = ranged ? 90 : 12;
      if (d > stop) { spd = ranged ? 52 : 74; vx = dx / d; vy = dy / d; }
      if (ranged) {
        if (d < 200 && e.cd <= 0) {
          e.cd = 1.1; const a = Math.atan2(pp.y - 8 - (e.y - 8), pp.x - e.x) + (Math.random() - 0.5) * 0.3;
          S.bullets.push({ x: e.x, y: e.y - 8, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, dmg: 5, own: 'e', life: 0.9 }); A.sfx('shot', { x: e.x, y: e.y });
        }
      } else if (d < 15 && e.cd <= 0 && !p.car && !(GT.airZ(p) > 4)) { e.cd = 0.9; GT.hurtPlayer(e.kind === 'thug' ? 5 : 6, 'melee'); A.sfx('punch', { x: e.x, y: e.y }); }
      else if (p.car && d < 14 && e.cd <= 0) { e.cd = 1; p.car.hp -= 3; }
    } else if (e.state === 'flee') {
      e.t -= dt; const fx = e.x - e.fx, fy = e.y - e.fy, fd = Math.hypot(fx, fy) || 1; vx = fx / fd; vy = fy / fd; spd = 72;
      if (e.t <= 0) { e.state = 'walk'; e.t = 1; }
    } else if (e.state === 'walk' || e.state === 'idle' || e.state === 'chase') {
      if (e.state === 'chase') { /* behandeld boven */ }
      else if (e.state === 'idle') { e.t -= dt; if (e.t <= 0) { e.state = 'walk'; e.t = 0; } }
      else {
        e.t -= dt;
        if (e.t <= 0 || (e.vx === 0 && e.vy === 0)) {
          let tries = 0, ok = false;
          while (tries++ < 8 && !ok) {
            const a = Math.random() < 0.7 ? Math.floor(Math.random() * 4) * Math.PI / 2 : Math.random() * 6.283;
            e.vx = Math.cos(a); e.vy = Math.sin(a);
            const t1 = tileAt(e.x + e.vx * 20, e.y + e.vy * 20);
            ok = !solidAt(e.x + e.vx * 14, e.y + e.vy * 14) && t1 !== TL.ROAD && t1 !== TL.WATER;
            if (tileAt(e.x, e.y) === TL.ROAD) ok = true;
          }
          e.t = rand(1.5, 4);
          if (Math.random() < 0.25) { e.state = 'idle'; e.t = rand(1, 3); }
          if (Math.random() < 0.012 && e.kind === 'civ' && d < 120) GT.bark(e, pick(GT.TXT.barkIdle), 2.5);
        }
        vx = e.vx; vy = e.vy; spd = e.spd;
        if (d < 14 && e.kind === 'civ' && !p.car) { vx = 0; vy = 0; }
      }
    }
    if (spd > 0) {
      const hit = moveEnt(e, vx * spd, vy * spd, dt, 4);
      e.anim += dt * (spd > 50 ? 12 : 7); e.dir = dirOf(vx, vy);
      if (hit && e.state === 'walk') e.t = 0;
    } else e.anim = 0;
    // geraakt door auto van speler? (gedaan in speler-auto)
  }

  /* ---------- kogels ---------- */
  function updateBullets(dt) {
    S.bullets.forEach((b) => {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (solidAt(b.x, b.y + 8)) { b.life = 0; GT.puff(b.x, b.y, '#ffd070', 2, 30, 0.2, 1); return; }
      if (b.own === 'p') {
        for (const e of S.peds) {
          if (e.dead) continue;
          if (Math.abs(e.x - b.x) < 6 && Math.abs(e.y - 8 - b.y) < 9) {
            b.life = 0; GT.hurtPed(e, b.dmg, 'p', b.vx * 0.3, b.vy * 0.3); GT.puff(b.x, b.y, '#ffe060', 3, 50, 0.3, 1);
            if (!e.hostile && e.kind !== 'cop' && e.kind !== 'me') GT.crime('assault', e.x, e.y, e); else if (e.kind === 'cop' || e.kind === 'me') GT.crime('copassault', e.x, e.y, e);
            break;
          }
        }
        if (b.life > 0) for (const c of S.cars) { if (!c.wreck && c.driver !== 'player' && dist(b.x, b.y + 4, c.x, c.y) < c.l * 0.4) { b.life = 0; c.hp -= b.dmg * 0.5; c.hitT = 0.1; GT.puff(b.x, b.y, '#ffd070', 3, 50, 0.2, 1); break; } }
      } else {
        const P = pos();
        if (S.p.car) { if (dist(b.x, b.y + 4, P.x, P.y) < 14) { b.life = 0; P.hp -= b.dmg * 0.35; P.hitT = 0.1; A.sfx('crash'); } }
        else if (Math.abs(S.p.x - b.x) < 6 && Math.abs(S.p.y - 8 - b.y) < 9 && !(GT.airZ(S.p) > 9)) { b.life = 0; GT.hurtPlayer(b.dmg, 'bullet'); }
      }
    });
    S.bullets = S.bullets.filter((b) => b.life > 0);
  }

  /* ---------- pickups ---------- */
  function updatePickups(dt) {
    const P = pos();
    S.pickups.forEach((k) => {
      k.t = (k.t || 0) + dt;
      if (dist(P.x, P.y, k.x, k.y) < (S.p.car ? 16 : 11)) {
        if (k.kind === 'cash') { GT.addMoney(k.val); k.rm = true; }
        else if (k.kind === 'heart') { S.p.hp = Math.min(100, S.p.hp + 30); A.sfx('pickup'); GT.floatText(k.x, k.y - 10, '+30 HP', '#ff8a8a'); k.rm = true; }
        else if (k.kind === 'armor') { S.p.armor = Math.min(100, S.p.armor + 50); A.sfx('pickup'); GT.floatText(k.x, k.y - 10, 'PANTSER', '#8ab8ff'); k.rm = true; }
        else if (k.kind === 'gold') {
          S.collected[S.city].push(k.cid); k.rm = true; A.sfx('gold');
          const n = S.collected[S.city].length; GT.addMoney(100 + n * 20, true); GT.floatText(k.x, k.y - 14, 'DÖNER ' + n + '/10', '#ffe070');
          toast('Vergeelde dürüm döner ' + n + '/10 in ' + S.M.name + ' opgepeuzeld. Hij was al weken oud. +$' + (100 + n * 20), 2600);
          if (n >= 10 && !S.bonus[S.city]) { S.bonus[S.city] = true; GT.addMoney(1000, true); toast('Alle vergeelde dürüm döners in ' + S.M.name + ' gevonden! Je maag is een kerkhof. +$1000 en eeuwige roem.', 5000); A.sfx('win'); }
        } else if (k.kind === 'tape') { k.rm = true; GT.radio.unlock(k.tid);
        } else if (k.kind === 'hoed') { k.rm = true; A.sfx('pickup'); GT.missions && GT.missions.onCollect(k); }
        else if (k.kind === 'ammo') { S.cur !== 'fist' && (S.ammo[S.cur] = (S.ammo[S.cur] || 0) + 20); k.rm = true; A.sfx('pickup'); }
      }
    });
    S.pickups = S.pickups.filter((k) => !k.rm);
  }

  /* ---------- populatie en politie ---------- */
  GT.fillPopulation = function (initial) {
    const M = S.M, P = pos();
    const cnt = (f) => S.peds.filter(f).length;
    const view = Math.max(GT.view.w, GT.view.h) * 0.6;
    const civN = cnt((e) => e.kind === 'civ' && !e.dead);
    let want = 16 - civN, tries = 0;
    while (want > 0 && tries++ < 60) {
      const a = Math.random() * 6.283, d = initial ? rand(40, 300) : rand(view + 20, 380);
      const x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d, t = tileAt(x, y);
      if (solidAt(x, y) || t === TL.ROAD || t === TL.WATER) continue;
      GT.spawnPed('civ', x, y, {}); want--;
    }
    if (GT.extras && GT.extras.junkPopulate) GT.extras.junkPopulate(initial, view, P, tileAt, solidAt);
    const traf = S.cars.filter((c) => c.ai && c.ai.mode === 'route').length;
    let wantC = 8 - traf; tries = 0;
    while (wantC > 0 && tries++ < 40) {
      const sp = randRoadSpot(P, initial ? 60 : view + 40, initial ? 330 : 420);
      if (!sp || S.cars.some((c) => dist(c.x, c.y, sp.x, sp.y) < 40)) continue;
      if (GT.spawnTraffic(sp.x, sp.y)) wantC--;
    }
  };
  /* kiest een willekeurig wegmidden op een bepaalde afstand van de speler (verkeer en politie spawnen altijd op een echte weg) */
  function randRoadSpot(P, minD, maxD) {
    const L = S.M.roadList; if (!L || !L.length) return null;
    for (let i = 0; i < 80; i++) {
      const r = L[(Math.random() * L.length) | 0], x = r[0] * T + 8, y = r[1] * T + 8, d = dist(x, y, P.x, P.y);
      if (d >= minD && d <= maxD) return { x, y };
    }
    return null;
  }
  function copLogic(dt) {
    S.wantedT += dt;
    const P = pos();
    if (S.wanted > 0) {
      const cops = S.peds.filter((e) => (e.kind === 'cop' || e.kind === 'me') && !e.dead), awake = cops.filter((e) => !(e.chill > 0));
      const copCars = S.cars.filter((c) => c.ai && c.ai.mode === 'chase' && !c.wreck);
      const wf = [0, 2, 3, 3, 3, 4][S.wanted], wc = [0, 0, 1, 2, 2, 3][S.wanted];
      S.spawnT = (S.spawnT || 0) - dt;
      if (S.spawnT <= 0) {
        S.spawnT = S.wanted >= 3 ? 1.6 : 2.2;
        const a = Math.random() * 6.283, d = rand(260, 380);
        if (copCars.length < wc) {
          const sp = randRoadSpot(P, 240, 420);
          const type = S.wanted >= 4 && Math.random() < 0.5 ? 'me' : 'cop';
          const c = sp && GT.spawnTraffic(sp.x, sp.y, { type, mode: 'route' });
          if (c) { c.driver = 'cop'; c.ai = { mode: 'chase', t: 0 }; c.col = GT.CARS[type].cols[0]; c.siren = true; c.sp = 70; c.ang = Math.atan2(P.y - c.y, P.x - c.x); }
        }
        if (S.wanted >= 5 && S.cars.filter((c) => c.type === 'copHover' && !c.wreck).length < 2) { // bij 5 sterren komen er politie-hovercrafts
          for (let i = 0; i < 12; i++) {
            const aa = Math.random() * 6.283, dd = rand(260, 380), x = P.x + Math.cos(aa) * dd, y = P.y + Math.sin(aa) * dd;
            if (hoverSolid(x, y) || S.cars.some((o) => dist(o.x, o.y, x, y) < 40)) continue;
            const c = GT.spawnCar('copHover', '#f2f2f2', x, y, Math.atan2(P.y - y, P.x - x), {});
            c.driver = 'cop'; c.ai = { mode: 'chase', t: 0 }; c.siren = true; c.sp = 80; break;
          }
        }
        if (cops.length < wf) {
          for (let i = 0; i < 8; i++) { const x = P.x + Math.cos(a + i * 0.35) * d, y = P.y + Math.sin(a + i * 0.35) * d; if (!solidAt(x, y) && tileAt(x, y) !== TL.WATER) { GT.spawnPed(S.wanted >= 4 && Math.random() < 0.5 ? 'me' : 'cop', x, y, {}); break; } }
        }
      }
      // heat daalt alleen als geen agent dichtbij is
      let near = false;
      for (const e of awake) if (dist(e.x, e.y, P.x, P.y) < 230) { near = true; break; }
      if (!near) for (const c of copCars) if (dist(c.x, c.y, P.x, P.y) < 260) { near = true; break; }
      if (near) S.wantedT = 0;
      else if (S.wantedT > 6) {
        S.heat -= dt * (S.wanted > 3 ? 0.8 : 1.4);
        let lvl = 0; for (let i = 1; i < LEVELS.length; i++) if (S.heat >= LEVELS[i]) lvl = i;
        if (lvl < S.wanted) { S.wanted = lvl; if (lvl === 0) { S.heat = 0; toast('Je hebt de politie afgeschud.', 2500); A.sfx('ok'); } }
      }
      if (S.p.car && Math.abs(S.p.car.sp) < 30) { for (const e of awake) if (dist(e.x, e.y, P.x, P.y) < 16) { S.bust += dt * 0.6; break; } }
      if (S.bust >= 1) { S.bust = 0; GT.busted(); }
      else if (S.bust > 0) S.bust = Math.max(0, S.bust - dt * 0.25);
    } else {
      S.heat = Math.max(0, S.heat - dt * 0.3); S.bust = 0;
      S.peds.forEach((e) => { if ((e.kind === 'cop' || e.kind === 'me') && dist(e.x, e.y, P.x, P.y) > 380) e.rm = true; });
    }
    const sir = S.wanted > 0 && S.cars.some((c) => c.siren && c.ai && c.ai.mode === 'chase' && dist(c.x, c.y, P.x, P.y) < 360);
    A.setSiren(sir ? Math.max(0.15, 1 - Math.min(...S.cars.filter((c) => c.siren && c.ai && c.ai.mode === 'chase').map((c) => dist(c.x, c.y, P.x, P.y))) / 360) : 0);
  }

  /* ---------- hoofd-update ---------- */
  /* levende wereld achter het titelscherm (alleen verkeer + voetgangers, geen spelerslogica) */
  GT.attract = function (dt) {
    if (!S.p) return;
    S.time += dt;
    if (!S.attractInit) { S.attractInit = true; GT.fillPopulation(true); }
    S.cars.forEach((c) => { if (c.driver !== 'player') updateCar(c, dt); });
    S.peds.forEach((e) => { if (e.kind === 'civ') updatePed(e, dt); });
    S.fillT = (S.fillT || 0) - dt; if (S.fillT <= 0) { S.fillT = 1.2; GT.fillPopulation(false); }
    S.cars = S.cars.filter((c) => !c.rm); S.peds = S.peds.filter((e) => !e.rm && (e.kind === 'civ' ? dist(e.x, e.y, pos().x, pos().y) < 560 : true));
    S.parts.forEach((q) => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * 40 * dt; q.life -= dt; }); S.parts = S.parts.filter((q) => q.life > 0);
  };
  GT.update = function (dt) {
    if (!S.p) return;
    S.time += dt;
    if (S.state === 'play') {
      S.t += dt / 75; if (S.t >= 24) { S.t -= 24; S.day++; }
      interactions();
      updatePlayer(dt); GT.extras.update(dt);
      S.cars.forEach((c) => updateCar(c, dt));
      S.peds.forEach((e) => updatePed(e, dt));
      carSupport();
      updateBullets(dt); updatePickups(dt); copLogic(dt);
      if (GT.missions) GT.missions.update(dt);
      S.fillT = (S.fillT || 0) - dt; if (S.fillT <= 0) { S.fillT = 1.2; GT.fillPopulation(false); }
      S.cars = S.cars.filter((c) => { if (c.rm && S.p.car === c) return true; return !c.rm; });
      S.peds = S.peds.filter((e) => !e.rm && (e.mission || e.kind === 'cop' || e.kind === 'me' || dist(e.x, e.y, pos().x, pos().y) < 560));
      S.cars = S.cars.filter((c) => c.mission || c.driver === 'player' || c.parked || c.wreck || dist(c.x, c.y, pos().x, pos().y) < 700);
      // uitgangen
      exits(dt);
      S.lastSave += dt; if (S.lastSave > 45) { S.lastSave = 0; GT.save(); }
      // gebied waar je hongerig wordt
      S.stats.fat = Math.max(0, S.stats.fat - dt * 0.004);
    }
    S.parts.forEach((q) => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += q.g * 40 * dt; q.life -= dt; });
    S.parts = S.parts.filter((q) => q.life > 0);
    S.floats.forEach((f) => { f.t += dt; f.y -= 14 * dt; }); S.floats = S.floats.filter((f) => f.t < 1.4);
    S.shake = Math.max(0, S.shake - dt * 20); S.flash = Math.max(0, S.flash - dt);
    const P = pos(), tx = P.x - GT.view.w / 2 + (S.p.car ? Math.cos(S.p.car.ang) * S.p.car.sp * 0.25 : 0), ty = P.y - GT.view.h / 2 + (S.p.car ? Math.sin(S.p.car.ang) * S.p.car.sp * 0.25 : 0) - 6;
    const k = Math.min(1, dt * (S.p.car ? 4 : 6));
    S.cam.x += (tx - S.cam.x) * k; S.cam.y += (ty - S.cam.y) * k;
    S.cam.x = GT.clamp(S.cam.x, -20, S.M.pw - GT.view.w + 20); S.cam.y = GT.clamp(S.cam.y, -20, S.M.ph - GT.view.h + 20);
  };

  function exits(dt) {
    const P = pos(), M = S.M;
    S.exitMsgT = Math.max(0, S.exitMsgT - dt);
    for (const e of M.exits) {
      if (P.x > e.x && P.x < e.x + e.w && P.y > e.y && P.y < e.y + e.h) {
        const edgeIn = (e.side === 'n' && P.y < 18) || (e.side === 's' && P.y > M.ph - 18) || (e.side === 'e' && P.x > M.pw - 18) || (e.side === 'w' && P.x < 18);
        if (!edgeIn) continue;
        if (S.unlocked[e.to]) { GT.travel(e.to, 'road'); return; }
        if (S.exitMsgT <= 0) { S.exitMsgT = 3; toast('Deze snelweg naar ' + e.label + ' is nog afgesloten. Speel eerst de verhaalmissies.', 3000); A.sfx('bad'); }
        const sx = e.side === 'e' ? -1 : e.side === 'w' ? 1 : 0, sy = e.side === 's' ? -1 : e.side === 'n' ? 1 : 0;
        P.x += sx * 30; P.y += sy * 30; if (S.p.car) { S.p.car.sp = -30; S.p.x = P.x; S.p.y = P.y; }
      }
    }
  }
  GT.travel = function (to, how) {
    if (S.state === 'travel') return;
    const from = S.city, st = S.state; S.state = 'travel'; A.setEngine(false); A.setSiren(false);
    const car = S.p.car ? { type: S.p.car.type, col: S.p.car.col, hp: S.p.car.hp, ang0: how === 'road' ? Math.PI / 2 : 0, from } : null;
    if (car) { if (from === 'kets') car.ang0 = Math.PI / 2; }
    GT.ui.fade(() => {
      const hp = S.p.hp, armor = S.p.armor;
      S.wanted = 0; S.heat = 0; if (S.mission && S.mission.cars) S.mission.cars = [];
      GT.loadCity(to, how, how === 'road' ? Object.assign({ from }, car ? { car } : { from }) : null);
      S.p.hp = hp; S.p.armor = armor; S.state = 'play';
      if (how === 'road' && S.p.car) { const ANG = { 'tilly>kets': Math.PI / 2, 'kets>tilly': -Math.PI / 2, 'eindje>tilly': Math.PI, 'tilly>eindje': 0 }; S.p.car.ang = ANG[from + '>' + to] || 0; }
      GT.ui.toast('Welkom in ' + S.M.name + '!', 2500);
    });
  };
})();
