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
    durum: { n: 'Vergeelde Dürüm Döner', dmg: 0, rate: 0.56, melee: true, unique: true },   // knuppel-wapen: alleen te krijgen door alle dürüm döners van een stad te vinden
    klapper: { n: 'Klapperjonko', dmg: 0, rate: 1.0, sfx: 'klapper', max: 24, smoke: true },
    rpg: { n: 'Bazooka', dmg: 0, rate: 1.5, sfx: 'rpg', max: 8, rocket: true },
  });
  const WORDER = ['fist', 'durum', 'pistol', 'uzi', 'shotgun', 'klapper', 'rpg'];
  const LEVELS = [0, 1, 3, 6, 10, 15];

  function fresh() {
    return {
      city: 'kets', M: null, t: 17.3, day: 1, money: 500, wanted: 0, heat: 0, wantedT: 0, bust: 0,
      cur: 'fist', wep: { fist: 1 }, ammo: {}, stats: { fat: 22, muscle: 20, kills: 0, wasted: 0, busted: 0 },
      outfit: 0, owned: { 0: 1 }, hood: true, hairStyle: 'short', hairCol: '#1a1410',
      mIdx: 0, mission: null, unlocked: { kets: true, tilly: false, eindje: false },
      collected: { kets: [], tilly: [], eindje: [] }, bonus: {}, tracks: {}, finished: false, garage: { kets: null, tilly: null, eindje: null }, garageHint: {},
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
  const RUNOVER_SP = 18;
  function carPush(e, r, z, ped) {
    for (const c of S.cars) {
      const D = GT.CARS[c.type]; if (!D || c.rm) continue;
      if (ped && c.driver === 'player' && Math.abs(c.sp) > RUNOVER_SP) continue;   // rijdende auto van de speler: die rijdt ze over (zie updatePlayerCar), niet duwen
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
    for (const e of S.peds) { if (e.dead || e.inCar || e.rm || e.towBy) continue; carPush(e, 4, 0, true); }
  }
  function dirOf(vx, vy) { return Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'r' : 'l') : vy > 0 ? 'd' : 'u'; }
  function look() {
    const base = GT.CAST.ketser.look, o = GT.OUTFITS[S.outfit];
    const f = S.stats.fat;
    const l = { skin: base.skin, hair: S.hairCol, style: S.hood ? 'hood' : S.hairStyle, shirt: o.shirt, pants: o.pants, shoes: base.shoes, acc: base.acc, hoodie: !!o.hoodie, fat: f < 35 ? 0 : f < 65 ? 1 : 2, mouth: 0 };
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
    const keep = ['city', 't', 'day', 'money', 'cur', 'wep', 'ammo', 'stats', 'outfit', 'owned', 'hood', 'hairStyle', 'hairCol', 'mIdx', 'unlocked', 'collected', 'bonus', 'tracks', 'finished', 'inv', 'item', 'rpgFound', 'garage', 'garageHint'];
    const o = {}; keep.forEach((k) => (o[k] = S[k]));
    o.v = 2; GT.store.set('save', o);
  };
  GT.hasSave = () => !!GT.store.get('save', null);
  GT.loadGame = function () {
    const o = GT.store.get('save', null); if (!o) return GT.newGame();
    Object.keys(S).forEach((k) => delete S[k]);
    Object.assign(S, fresh(), o);
    S.look = look;
    S.wep = S.wep || { fist: 1 }; if (Object.keys(S.bonus || {}).some((k) => S.bonus[k])) S.wep.durum = 1;   // wie alle dürüms van een stad had, heeft het dürüm-wapen
    if ((o.v || 1) < 2 && S.mIdx > 3) S.mIdx++;   // v2: extra missie 'Sleep Het Weg' op plek 4 (na IJsco-Run)
    GT.loadCity(S.city, 'save');
    S.tracks = S.tracks || {};
    toast('Spel geladen. Je bent terug in ' + S.M.name + '. Niemand heeft je gemist.', 3000);
  };

  /* ---------- stad laden ---------- */
  GT.loadCity = function (id, how, carKeep) {
    S.city = id;
    S.M = maps[id] || (maps[id] = GT.buildMap(id));
    const M = S.M;
    S.cars = []; S.peds = []; S.bullets = []; S.rockets = []; S.pickups = []; S.parts = []; S.floats = []; S.npcs = []; S.skids = [];
    if (GT.extras) GT.extras.droomSpot(M, id);
    // eerst jouw eigen hatchback thuis (hoort altijd te staan), dan de bijzondere wagens, dan de rest: wat op een ander voertuig zou komen te staan wordt overgeslagen
    if ((how === 'start' || how === 'save') && id === 'kets') GT.spawnCar('hatch', '#3a7bd5', M.pois.home.x + 56, M.pois.home.y + 28, 0, { parked: true, free: true });
    // zeldzame wagens die in een garagebox staan, staan niet ook nog eens buiten; wat je net over de weg meebrengt ook niet
    const pk = M.parked.filter((c) => !((c.type === 'droom' || c.type === 'hover') && ((carKeep && carKeep.car && carKeep.car.type === c.type) || GT.garageHas(c.type))));
    pk.filter((c) => c.type === 'droom' || c.type === 'hover').forEach((c) => GT.spawnCar(c.type, c.color, c.x, c.y, c.ang, { parked: true, free: true }));
    pk.filter((c) => c.type !== 'droom' && c.type !== 'hover').forEach((c) => GT.spawnCar(c.type, c.color, c.x, c.y, c.ang, { parked: true, guard: true }));
    M.collect.forEach((c) => { if (!S.collected[id].includes(c.id)) S.pickups.push({ x: c.x, y: c.y, kind: 'gold', cid: c.id, t: Math.random() * 6 }); });
    if (id === 'tilly' && !S.rpgFound && GT.radio) {   // verstopt: achter de oude fabriek
      const bp = GT.radio.spot(M, [5, 50]) || GT.radio.spot(M, [8, 52]);
      if (bp) S.pickups.push({ x: bp.x, y: bp.y, kind: 'wrpg', w: 'rpg', n: 3, t: Math.random() * 6, rpgSpot: true });
    }
    GT.radio && GT.radio.placeTapes(M, id);   // verborgen cassettes met onuitgebrachte tracks
    // minimap
    const [mc, mx] = GT.spr.mk(M.w, M.h);
    for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
      const t = M.tiles[y * M.w + x];
      mx.fillStyle = t === TL.ROAD ? '#58535f' : t === TL.WALK ? '#c9b99c' : t === TL.SAND ? '#e8d49b' : t === TL.WATER ? '#2f8f9f' : t === TL.BRICK ? '#b4684a' : t === TL.ASPH ? '#6a6672' : '#5f9a3a';
      mx.fillRect(x, y, 1, 1);
    }
    M.blds.forEach((b) => { mx.fillStyle = b.poi === 'garagebox' ? '#7fa8e8' : b.poi && GT.SHOPS[b.poi] ? '#e8a23a' : '#b86a58'; mx.fillRect(b.bx, b.by, b.bw, b.bh); });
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
    if (carKeep && carKeep.car) {
      const k = carKeep.car;
      const c = GT.spawnCar(k.type, k.col, sx, sy, k.ang0 != null ? k.ang0 : Math.PI / 2, {});
      c.hp = k.hp; c.driver = 'player'; c.sp = 20; S.p.car = c; c.ai = null; c.parked = false;
      GT.carEvict(c); S.cars = S.cars.filter((o) => !o.rm);   // jouw auto gaat voor: wat daar toevallig stond is weg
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
    if (o.guard || o.free) {   // nooit op een ander voertuig neerzetten: guard = overslaan, free = dichtstbijzijnde vrije plek zoeken
      const sp = GT.carSpot(type, x, y, ang || 0, o.guard ? 0 : 72, !!o.guard);
      if (sp) { x = sp[0]; y = sp[1]; }
      else if (o.guard) return null;
      else GT.carBlockers(type, x, y, ang || 0, null, 1).forEach((b) => { if (!b.mission && b.driver !== 'player') b.rm = true; });
    }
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
    const order = dirs.slice().sort(() => Math.random() - 0.5), pose = (d) => [tx * T + 8 - DY[d] * LANE, ty * T + 8 + DX[d] * LANE];
    let d = -1, pp = null;
    for (const dd of order) { pp = pose(dd); if (GT.carFree(type, pp[0], pp[1], dd * Math.PI / 2, null, 1.5)) { d = dd; break; } }
    if (d < 0) {
      if (!(o && o.mission)) return null;       // gewone auto: niet spawnen als er geen plek is
      d = order[0]; pp = pose(d);               // missieauto: maak plek (wie er staat verdwijnt)
      GT.carBlockers(type, pp[0], pp[1], d * Math.PI / 2, null, 1.5).forEach((b) => { if (!b.mission && b.driver !== 'player') b.rm = true; });
    }
    const c = GT.spawnCar(type, (o && o.col) || undefined, pp[0], pp[1], d * Math.PI / 2, o);
    c.driver = 'ai'; c.ai = { tx, ty, dir: d, prog: 0, mode: (o && o.mode) || 'route' };
    c.sp = GT.CARS[type].v * 0.4;
    c.zin = zonesAt(c.x, c.y, c.ang, GT.CARS[type], []);
    return c;
  };
  function ccenter(c) { return [c.ai.tx * T + 8, c.ai.ty * T + 8]; }

  /* ---------- kruispuntzones ----------
     Een kruispunt = wegtegel met >= 3 wegburen; aaneengesloten kruispunttegels vormen samen een zone.
     Verkeer op rails mag een zone alleen binnenrijden als er geen auto met een DWARSE rijrichting in zit
     (een-voor-een: zo kunnen vier auto's elkaar nooit in een kruispunt klemrijden). */
  const ZINF = 5.5;
  const LANE = 6.5;          // rijstrook-afstand vanaf het wegmidden (tegenliggers: 13 px uit elkaar, auto's max. 13 breed)
  function zoneMap(M) {
    if (M.zone) return M.zone;
    const W = M.w, H = M.h, rc = M.roadC, z = new Int16Array(W * H), cand = new Uint8Array(W * H);
    const isR = (x, y) => x >= 2 && y >= 2 && x < W - 2 && y < H - 2 && rc[y * W + x] === 1;
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      if (!isR(x, y)) continue;
      let n = 0; for (let d = 0; d < 4; d++) if (isR(x + DX[d], y + DY[d])) n++;
      if (n >= 3) cand[y * W + x] = 1;
    }
    let id = 0;
    for (let i = 0; i < W * H; i++) {
      if (!cand[i] || z[i]) continue;
      id++; const st = [i]; z[i] = id;
      while (st.length) {
        const j = st.pop(), x = j % W, y = (j / W) | 0;
        for (let d = 0; d < 4; d++) { const k = (y + DY[d]) * W + x + DX[d]; if (cand[k] && !z[k]) { z[k] = id; st.push(k); } }
      }
    }
    M.zone = z; return z;
  }
  function zonesAt(x, y, ang, D, out) {
    out.length = 0; const M = S.M, z = zoneMap(M), W = M.w, H = M.h;
    const ca = Math.abs(Math.cos(ang)), sa = Math.abs(Math.sin(ang));
    const hx = ca * D.l * 0.5 + sa * D.w * 0.5 + ZINF, hy = sa * D.l * 0.5 + ca * D.w * 0.5 + ZINF;   // + ZINF: de rijstrook van dwarsverkeer steekt ~5 px buiten de kruispunttegel uit
    const x0 = Math.floor((x - hx) / T), x1 = Math.floor((x + hx) / T), y0 = Math.floor((y - hy) / T), y1 = Math.floor((y + hy) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
      const id = z[ty * W + tx]; if (id && out.indexOf(id) < 0) out.push(id);
    }
    return out;
  }
  const _zl = [], _zl2 = [];
  function isRail(c) { return !!(c.ai && c.driver === 'ai' && c.ai.mode !== 'chase' && !c.wreck && !c.rm); }
  /* begin van elk frame: wie zit er nu in welke kruispuntzone */
  function zonePrep() {
    if (!S.M) return;
    zoneMap(S.M); S.zocc = {}; S.zwant = S.zwant || {};
    for (const c of S.cars) {
      if (!isRail(c)) { c.zin = null; continue; }
      const zs = zonesAt(c.x, c.y, c.ang, GT.CARS[c.type], c.zin || (c.zin = []));
      for (let i = 0; i < zs.length; i++) (S.zocc[zs[i]] || (S.zocc[zs[i]] = [])).push(c);
    }
  }
  function zoneBusy(c, z) {
    const occ = S.zocc && S.zocc[z], ax = c.ai.dir & 1;
    if (occ) for (const o of occ) if (o !== c && o.ai && !o.rm && (o.ai.dir & 1) !== ax) return true;
    const w = S.zwant && S.zwant[z];       // wie het langst staat te wachten mag eerst
    if (w && w.c !== c && !w.c.rm && w.c.ai && S.time - w.t < 0.25 && (w.c.ai.dir & 1) !== ax && (w.c.zwT || 0) > (c.zwT || 0) + 0.4) return true;
    return false;
  }
  function zoneWait(c, z) {
    const zw = S.zwant || (S.zwant = {}), w = zw[z];
    if (!w || w.c === c || w.c.rm || S.time - w.t >= 0.25 || (c.zwT || 0) >= (w.c.zwT || 0)) zw[z] = { c, t: S.time };
  }
  /* diepste overlap van deze pose met een ander voertuig (0 = vrij) */
  let _penO = null;
  function maxPen(c, D) {
    let m = 0; _penO = null;
    for (const o of S.cars) {
      if (o === c || o.rm) continue;
      const Do = GT.CARS[o.type]; if (!Do) continue;
      if (Math.abs(o.x - c.x) > (D.l + Do.l) * 0.5 + 2 || Math.abs(o.y - c.y) > (D.l + Do.l) * 0.5 + 2) continue;
      const h = obbHit(c, D, o, Do, 0, 1); if (h && h[2] > m) { m = h[2]; _penO = o; }
    }
    return m;
  }

  /* verkeer op rails. Harde regels: (1) nooit door een ander voertuig heen, (2) een kruispunt maar een-voor-een voor dwarsverkeer.
     De beweging wordt eerst uitgerekend en daarna gecontroleerd; faalt de controle dan blijft de auto gewoon staan waar hij stond. */
  const _nw = [];
  function aiGet(c, a) { const ai = c.ai; a[0] = ai.tx; a[1] = ai.ty; a[2] = ai.dir; a[3] = ai.prog; a[4] = c.x; a[5] = c.y; a[6] = c.ang; a[7] = ai.ox || 0; a[8] = ai.oy || 0; }
  function aiSet(c, a) { const ai = c.ai; ai.tx = a[0]; ai.ty = a[1]; ai.dir = a[2]; ai.prog = a[3]; c.x = a[4]; c.y = a[5]; c.ang = a[6]; ai.ox = a[7]; ai.oy = a[8]; }
  function aiRoute(c, dt) {
    const D = GT.CARS[c.type], ai = c.ai, s0 = c._s0 || (c._s0 = []), nw = _nw;
    aiGet(c, s0);
    aiRouteMove(c, dt);
    aiGet(c, nw);
    // ---- controle van de nieuwe pose ----
    const zin = c.zin || (c.zin = []);
    let pen0 = -1;
    const lim = () => {   // toegestane diepte: nooit dieper in een ander voertuig dan de oude pose
      if (pen0 < 0) { const x = c.x, y = c.y, a = c.ang; c.x = s0[4]; c.y = s0[5]; c.ang = s0[6]; pen0 = maxPen(c, D); c.x = x; c.y = y; c.ang = a; }
      return pen0 + 0.02;
    };
    const tryPose = () => {   // -1 = kruispunt bezet, anders de diepste overlap
      const zs = zonesAt(c.x, c.y, c.ang, D, _zl);
      for (let i = 0; i < zs.length; i++) if (zin.indexOf(zs[i]) < 0 && zoneBusy(c, zs[i])) { zoneWait(c, zs[i]); c.zwT = (c.zwT || 0) + dt; return -1; }
      return maxPen(c, D);
    };
    let p = tryPose(), ok = p >= 0 && (p <= 0.02 || p <= lim());
    if (!ok && (nw[4] !== s0[4] || nw[5] !== s0[5])) {   // wel verder langs de rails, maar met de oude hoek (een scheve auto na een bocht is breder en raakt anderen)
      c.ang = s0[6]; p = tryPose(); ok = p >= 0 && (p <= 0.02 || p <= lim());
    }
    if (!ok) {   // blijf staan; rechtdraaien op de plek mag alleen als dat niet dieper in iemand gaat
      aiSet(c, s0); c.sp = 0; if (c.yieldT > 0) c.yieldT = 0;
      if (nw[6] !== s0[6]) { c.ang = nw[6]; if (maxPen(c, D) > lim()) c.ang = s0[6]; }
      const tgt = ai.dir * Math.PI / 2, tilt = GT.angDiff(c.ang, tgt);   // blijft hij scheef staan, dan klapt hij na 0,35 s recht (de rechte stand is vrij, anders was hij al geblokkeerd)
      if (tilt > 0.03 || tilt < -0.03) {
        c.rotT = (c.rotT || 0) + dt;
        if (c.rotT > 0.35) { const a0 = c.ang; c.ang = a0 + tilt; if (maxPen(c, D) > lim()) c.ang = a0; else c.rotT = 0; }
      } else c.rotT = 0;
    } else {
      c.rotT = 0;
      const zs = zonesAt(c.x, c.y, c.ang, D, _zl), zo = S.zocc || (S.zocc = {});
      for (let i = 0; i < zs.length; i++) if (zin.indexOf(zs[i]) < 0) { (zo[zs[i]] || (zo[zs[i]] = [])).push(c); c.zwT = 0; }
      zin.length = 0; for (let i = 0; i < zs.length; i++) zin.push(zs[i]);
    }
    // laatste redmiddel tegen echt vastgelopen verkeer: verdwijnen (nooit door anderen heen rijden)
    if (c.sp < 3 && !c.mission) {
      c.stkT = (c.stkT || 0) + dt;
      const P = pos(), far = dist(c.x, c.y, P.x, P.y) > 230;
      if (c.stkT > (far ? 18 : 110)) c.rm = true;
    } else c.stkT = 0;
  }
  function aiRouteMove(c, dt) {
    const D = GT.CARS[c.type], ai = c.ai, M = S.M;
    const cruise = D.v * (ai.mode === 'flee' ? 0.72 : 0.42);
    // obstakel vooruit? (in het assenstelsel van de auto: voor + zijwaarts; tegenliggers op de andere rijstrook blokkeren niet)
    const ca = Math.cos(c.ang), sa = Math.sin(c.ang), pdx = D.l * 0.5 + 10, ahx = c.x + ca * pdx, ahy = c.y + sa * pdx;
    const look = 9 + Math.max(0, c.sp) * 0.17;   // sneller = verder vooruit kijken (de remweg past dan in de kijkafstand)
    let block = false, by = 0, pedBlk = null; // by: 1 = speler in de weg, 2 = andere auto/kruispunt, 3 = voetganger
    for (const o of S.cars) {
      if (o === c || o.rm) continue;
      const dx = o.x - c.x, dy = o.y - c.y; if (dx > 70 || dx < -70 || dy > 70 || dy < -70) continue;
      const isP = o === S.p.car;
      const fw = dx * ca + dy * sa, lt = -dx * sa + dy * ca;
      const dAng = Math.abs(Math.sin(o.ang - c.ang)), cAng = Math.abs(Math.cos(o.ang - c.ang));
      const od = GT.CARS[o.type] || D;
      const hf = (cAng * od.l + dAng * od.w) * 0.5, hl = (cAng * od.w + dAng * od.l) * 0.5;
      if (fw > 0 && fw - hf < D.l * 0.5 + look && Math.abs(lt) < Math.min(10.5, (D.w * 0.5 + hl) * 0.8)) { block = true; by = isP ? 1 : 2; break; }
    }
    if (!block && !S.p.car && Math.abs(S.p.x - ahx) < 10 && Math.abs(S.p.y - ahy) < 10) { block = true; by = 1; }
    if (!block) for (const e of S.peds) { if (!e.dead && Math.abs(e.x - ahx) < 9 && Math.abs(e.y - ahy) < 9) { block = true; by = 3; pedBlk = e; break; } }
    // kruispunt vooruit dat bezet is door dwarsverkeer: vroeg afremmen en voor de zone wachten
    if (!block) {
      const adv = 2 + Math.max(0, c.sp) * 0.17, zs2 = zonesAt(c.x + ca * adv, c.y + sa * adv, c.ang, D, _zl2);
      for (let i = 0; i < zs2.length; i++) {
        const z = zs2[i];
        if ((!c.zin || c.zin.indexOf(z) < 0) && zoneBusy(c, z)) { block = true; by = 2; zoneWait(c, z); c.zwT = (c.zwT || 0) + dt; break; }
      }
    }
    // voetganger in de weg maakt na een tijdje plaats (stapt opzij, loodrecht op de rijrichting)
    if (block && by === 3 && c.sp < 5) {
      const bt = c.blkT || 0;
      if (bt > 1.8 && pedBlk) {
        const side = ((pedBlk.x - c.x) * -sa + (pedBlk.y - c.y) * ca) >= 0 ? 1 : -1;
        pedBlk.x += -sa * side * 26 * dt; pedBlk.y += ca * side * 26 * dt;
        if (bt > 3.2 && pedBlk.state !== 'flee' && pedBlk.kind === 'civ') { pedBlk.state = 'flee'; pedBlk.t = 3; pedBlk.fx = c.x; pedBlk.fy = c.y; }
      }
    }
    // staat de speler (in een auto) te lang in de weg, dan zet de bestuurder zijn auto een stukje achteruit zodat jij weer kunt wegkomen
    if (block && by === 1 && S.p.car && c.sp < 5 && (c.blkT || 0) > 3.0 && ai.mode !== 'flee') {
      const bk = D.l * 0.5 + 8;
      if (GT.carFree(c.type, c.x - ca * bk, c.y - sa * bk, c.ang, c, 0.5)) { c.yieldT = 2.4; c.blkT = 0; c.hn = 0; }
    }
    if (c.yieldT > 0) {
      c.yieldT -= dt; c.sp += (-26 - c.sp) * Math.min(1, dt * 6);
    } else if (block && ai.mode !== 'flee') {
      c.sp = Math.max(0, c.sp - 260 * dt);
      if (c.sp < 5) { // claxon alleen op relevante momenten (zie A.honk: afstand, cooldowns, max. 1 tegelijk)
        c.blkT = (c.blkT || 0) + dt; const t = c.blkT, h = c.hn | 0;
        if (by === 1) { if (h === 0 && t > 0.9) { c.hn = 1; A.honk(c, 'tap'); } else if (h === 1 && t > 2.0) { c.hn = 2; A.honk(c, 'long'); } else if (h === 2 && t > 2.9) { c.hn = 3; A.honk(c, 'double'); } }
        else if (by === 3) { if (h === 0 && t > 1.1) { c.hn = 1; if (Math.random() < 0.45) A.honk(c, 'tap'); } }
        else if (h === 0 && t > 2.4) { c.hn = 1; if (Math.random() < 0.15) A.honk(c, 'tap'); }
      }
    } else if (block) {   // wegvluchtende (missie)auto: remt wel, maar claxonneert niet
      c.sp = Math.max(0, c.sp - 260 * dt); if (c.sp < 5) c.blkT = (c.blkT || 0) + dt;
    } else {
      c.blkT = 0; c.hn = 0; c.zwT = 0; c.sp += (cruise - c.sp) * Math.min(1, dt * 1.4);
      const pc = S.p.car; // bijna-aanrijding: zwaar geclaxonneerd door de ander
      if (pc && pc !== c && Math.abs(pc.sp) > 90 && Math.abs(pc.x - c.x) < 30 && Math.abs(pc.y - c.y) < 30 && Math.random() < dt * 3) A.honk(c, 'near');
    }
    ai.prog += (c.sp * dt) / T;
    while (ai.prog < 0) {   // achteruit rijden: terug naar de vorige tegel (alleen als daar weg is)
      const px2 = ai.tx - DX[ai.dir], py2 = ai.ty - DY[ai.dir];
      if (roadOK(px2, py2)) { ai.tx = px2; ai.ty = py2; ai.prog += 1; } else { ai.prog = 0; c.sp = 0; c.yieldT = 0; break; }
    }
    while (ai.prog >= 1) {
      ai.prog -= 1; ai.tx += DX[ai.dir]; ai.ty += DY[ai.dir];
      const back = (ai.dir + 2) % 4;
      let opts = routeDirs(ai.tx, ai.ty, back);
      if (!opts.length) {   // doodlopend wegeinde: buiten beeld rijdt het verkeer gewoon weg (een U-bocht in een smalle weg zou anderen klemzetten)
        if (!c.mission && dist(c.x, c.y, pos().x, pos().y) > 150) { c.rm = true; return; }
        ai.dir = back; continue;
      }
      if (ai.mode === 'flee') {
        const pp = pos(); let best = opts[0], bd = -1;
        opts.forEach((d) => { const dd = dist(pp.x, pp.y, (ai.tx + DX[d] * 4) * T, (ai.ty + DY[d] * 4) * T) + Math.random() * 40; if (dd > bd) { bd = dd; best = d; } });
        ai.dir = best;
      } else if (opts.includes(ai.dir) && Math.random() < 0.65) { /* rechtdoor */ } else ai.dir = pick(opts);
    }
    const a0 = ccenter(c);
    const rx = -DY[ai.dir] * LANE, ry = DX[ai.dir] * LANE;
    if (ai.ox || ai.oy) { const k = Math.exp(-2.6 * dt); ai.ox *= k; ai.oy *= k; if (Math.abs(ai.ox) + Math.abs(ai.oy) < 0.05) { ai.ox = 0; ai.oy = 0; } }
    c.x = a0[0] + (DX[ai.dir] * ai.prog * T) + rx + (ai.ox || 0); c.y = a0[1] + (DY[ai.dir] * ai.prog * T) + ry + (ai.oy || 0);
    const ta = ai.dir * Math.PI / 2;
    c.ang += GT.angDiff(c.ang, ta) * Math.min(1, dt * 11);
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
  /* botsing tussen voertuigen: echte (gedraaide) autovormen. SAT op de vier assen; MTV = kleinste verschuiving die ze uit elkaar haalt.
     Auto's raken elkaar dus aan de buitenrand (neus/flank/achterkant) en niet pas als hun middelpunten bijna op elkaar liggen. */
  function obbHit(c, Dc, o, Do, mg, lw) {
    mg = mg || 0; if (lw == null) lw = 0.4;
    const cc = Math.cos(c.ang), cs = Math.sin(c.ang), oc = Math.cos(o.ang), os = Math.sin(o.ang);
    const dx = o.x - c.x, dy = o.y - c.y;
    const chl = Dc.l * 0.5 - 0.2 + mg, chw = Dc.w * 0.5 - 0.1 + mg, ohl = Do.l * 0.5 - 0.2 + mg, ohw = Do.w * 0.5 - 0.1 + mg;
    const ax = [cc, -cs, oc, -os], ay = [cs, cc, os, oc];
    let best = 1e9, bw = 1e9, bx = 0, by = 0;
    for (let i = 0; i < 4; i++) {
      const X = ax[i], Y = ay[i];
      const rc = chl * Math.abs(X * cc + Y * cs) + chw * Math.abs(-X * cs + Y * cc);
      const ro = ohl * Math.abs(X * oc + Y * os) + ohw * Math.abs(-X * os + Y * oc);
      const dd = dx * X + dy * Y, ov = rc + ro - Math.abs(dd);
      if (ov <= 0) return null;
      const wgt = (i === 1 || i === 3) ? lw : 1;    // zijwaartse uitwijking krijgt de voorkeur bij een half-overlappende aanrijding: auto's glijden langs elkaar i.p.v. dood te lopen
      if (ov * wgt < bw) { bw = ov * wgt; best = ov; const sg = dd >= 0 ? 1 : -1; bx = X * sg; by = Y * sg; }
    }
    return [bx, by, best];
  }
  /* Wie staat er op deze plek? (alle voertuigen, ook wrakken en geparkeerde auto's; mg = extra marge in px) */
  GT.carBlockers = function (type, x, y, ang, ign, mg) {
    const D = GT.CARS[type], f = { x, y, ang }, out = []; mg = mg == null ? 1 : mg;
    for (const o of S.cars) {
      if (o === ign || o.rm) continue;
      const Do = GT.CARS[o.type]; if (!Do) continue;
      if (Math.abs(o.x - x) > (D.l + Do.l) * 0.5 + 4 || Math.abs(o.y - y) > (D.l + Do.l) * 0.5 + 4) continue;
      if (obbHit(f, D, o, Do, mg, 1)) out.push(o);
    }
    return out;
  };
  GT.carFree = (type, x, y, ang, ign, mg) => GT.carBlockers(type, x, y, ang, ign, mg).length === 0;
  /* het eerste vrije plekje rond (x,y) voor een auto van dit type (spiraal), of null */
  /* staat een auto van dit type (deels) op een wegtegel? Daar mag niets blijvend geparkeerd staan: het verkeer rijdt er langs rails en zou er eeuwig achter blijven staan */
  function onRoad(type, x, y, ang) {
    const M = S.M, D = GT.CARS[type], ca = Math.abs(Math.cos(ang)), sa = Math.abs(Math.sin(ang));
    const hx = ca * D.l * 0.5 + sa * D.w * 0.5 + 5.5, hy = sa * D.l * 0.5 + ca * D.w * 0.5 + 5.5;   // + 5,5: breedste verkeer steekt zo ver buiten het wegdek uit
    for (let ty = Math.floor((y - hy) / T); ty <= Math.floor((y + hy) / T); ty++) for (let tx = Math.floor((x - hx) / T); tx <= Math.floor((x + hx) / T); tx++) if (tx >= 0 && ty >= 0 && tx < M.w && ty < M.h && M.roadC[ty * M.w + tx] === 1) return true;
    return false;
  }
  GT.carOnRoad = onRoad;
  GT.carSpot = function (type, x, y, ang, rmax, nowall) {
    const D = GT.CARS[type], ok = (px, py) => GT.carFree(type, px, py, ang, null, 1.2) && (nowall || carProbesFree(D, px, py, ang)) && !onRoad(type, px, py, ang);
    if (ok(x, y)) return [x, y];
    for (let r = 4; r <= (rmax == null ? 64 : rmax); r += 4) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + r * 0.3, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (ok(px, py)) return [px, py]; }
    return null;
  };
  /* haal alles weg wat in deze auto staat (bv. bij aankomst in een nieuwe stad: jouw auto gaat voor) */
  GT.carEvict = function (c) {
    GT.carBlockers(c.type, c.x, c.y, c.ang, c, 1).forEach((b) => { if (!b.mission && b.driver !== 'player') b.rm = true; });
  };
  GT.obbHit = (c, o) => obbHit(c, GT.CARS[c.type], o, GT.CARS[o.type]);
  GT.obbDepth = (c, o) => { const h = obbHit(c, GT.CARS[c.type], o, GT.CARS[o.type], 0, 1); return h ? h[2] : 0; };   // ware indringdiepte (testhaak)
  function carVsCars(c, dt) {
    const Dc = GT.CARS[c.type]; if (!Dc) return;
    for (const o of S.cars) {
      if (o === c || o.rm || o.towBy === c || c.towBy === o) continue;
      const Do = GT.CARS[o.type]; if (!Do) continue;
      if (Math.abs(o.x - c.x) > (Dc.l + Do.l) * 0.5 + 2 || Math.abs(o.y - c.y) > (Dc.l + Do.l) * 0.5 + 2) continue;
      const h = obbHit(c, Dc, o, Do); if (!h) continue;
      const nx = h[0], ny = h[1], depth = h[2] + 0.02;
      const rail = isRail(o);        // verkeer rijdt op rails: wordt opzij geschoven (ai.ox/oy) en veert daarna terug
      const mc = Dc.l * Dc.w, mo = Do.l * Do.w * (rail ? 1.6 : o.wreck ? 3 : o.parked ? 1.4 : 1);
      const wc = mo / (mc + mo);                                                       // aandeel van de verschuiving dat c moet doen
      const px = c.x, py = c.y;
      let ax = nx * depth * (1 - wc), ay = ny * depth * (1 - wc);                     // gewenste verschuiving van o
      if (rail) {
        const ai = o.ai, bx = ai.ox || 0, by = ai.oy || 0; let tx = bx + ax, ty = by + ay; const m = Math.hypot(tx, ty);
        if (m > 22) { tx *= 22 / m; ty *= 22 / m; }
        ax = tx - bx; ay = ty - by;
        if (carProbesFree(Do, o.x + ax, o.y + ay, o.ang)) { ai.ox = tx; ai.oy = ty; } else { ax = 0; ay = 0; }
      } else if (carProbesFree(Do, o.x + ax, o.y + ay, o.ang)) { /* vrij */ } else { ax = 0; ay = 0; }   // niet in een muur duwen
      o.x += ax; o.y += ay;
      c.x -= nx * depth - ax; c.y -= ny * depth - ay;                                  // c doet de rest
      if (!carProbesFree(Dc, c.x, c.y, c.ang)) { c.x = px; c.y = py; }
      // snelheden langs de contactnormaal
      const ccs = Math.cos(c.ang), csn = Math.sin(c.ang), ocs = Math.cos(o.ang), osn = Math.sin(o.ang);
      const vcx = ccs * c.sp - csn * (c.sl || 0), vcy = csn * c.sp + ccs * (c.sl || 0);
      const vox = ocs * (o.sp || 0) - osn * (o.sl || 0), voy = osn * (o.sp || 0) + ocs * (o.sl || 0);
      const closing = (vcx - vox) * nx + (vcy - voy) * ny;                           // > 0 = ze rijden op elkaar in
      if (closing > 0) {
        const e = 0.22, jn = (1 + e) * closing / (1 / mc + 1 / (rail ? mo * 2 : mo));
        const nvcx = vcx - jn / mc * nx, nvcy = vcy - jn / mc * ny;
        c.sp = nvcx * ccs + nvcy * csn; c.sl = -nvcx * csn + nvcy * ccs;
        if (!rail) { const nvox = vox + jn / mo * nx, nvoy = voy + jn / mo * ny; o.sp = GT.clamp(nvox * ocs + nvoy * osn, -170, 170); if (o.sl != null) o.sl = -nvox * osn + nvoy * ocs; }
        if (closing > 38 && c.hitT <= 0) {
          const dmg = closing * 0.095;
          c.hp -= dmg * 0.7 * (mo / (mc + mo) > 0.5 ? 1 : 0.8); o.hp -= dmg; c.hitT = 0.25; o.hitT = 0.25;
          const qx = c.x + (o.x - c.x) * 0.5, qy = c.y + (o.y - c.y) * 0.5;
          A.sfx('crash', { x: c.x, y: c.y, i: closing / 200 }); S.shake = Math.min(7, closing / 30);
          GT.puff(qx, qy, '#ffd070', 6, 70, 0.3, 1);
          if (c.driver === 'player') { GT.crime('crash', c.x, c.y); if (o.driver === 'ai' && o.ai) { o.ai.blockT = 1; } GT.missions && GT.missions.onRam(o, closing); }
          if (o.driver === 'ai' && !o.mission && rail) { o.sp *= 0.3; }
        }
      }
    }
  }
  /* ---------- harde regel: voertuigen mogen nooit in elkaar zitten ----------
     Na alle bewegingen van een frame wordt elk overlappend paar (ware autovormen) uit elkaar gehaald.
     Verkeer op rails schuift via ai.ox/oy (max. 22 px), geparkeerde auto's / wrakken / losse auto's worden verplaatst,
     nooit in een muur. Lukt dat toch niet (klem), dan verdwijnt na 0,6 s het minst belangrijke voertuig. */
  const RAILCAP = 22, _nv = [0, 0];
  function massOf(c, D) { return D.l * D.w * (isRail(c) ? 1.6 : c.wreck ? 3 : c.parked ? 1.4 : 1); }
  function nudgeCar(c, D, mx, my) {
    _nv[0] = 0; _nv[1] = 0;
    if (Math.abs(mx) + Math.abs(my) < 1e-4) return _nv;
    if (isRail(c)) {
      const ai = c.ai, bx = ai.ox || 0, by = ai.oy || 0; let tx = bx + mx, ty = by + my; const m = Math.hypot(tx, ty);
      if (m > RAILCAP) { tx *= RAILCAP / m; ty *= RAILCAP / m; }
      const ax = tx - bx, ay = ty - by;
      if (!carProbesFree(D, c.x + ax, c.y + ay, c.ang)) return _nv;
      ai.ox = tx; ai.oy = ty; c.x += ax; c.y += ay; _nv[0] = ax; _nv[1] = ay; return _nv;
    }
    if (!carProbesFree(D, c.x + mx, c.y + my, c.ang)) return _nv;
    c.x += mx; c.y += my; _nv[0] = mx; _nv[1] = my; return _nv;
  }
  function separatePair(a, Da, b, Db, h) {
    const nx = h[0], ny = h[1], d = h[2] + 0.03;            // n wijst van a naar b
    const ma = massOf(a, Da), mb = massOf(b, Db), wa = mb / (ma + mb);
    let v = nudgeCar(b, Db, nx * d * (1 - wa), ny * d * (1 - wa));
    let remx = nx * d - v[0], remy = ny * d - v[1];         // wat a nog moet oplossen
    v = nudgeCar(a, Da, -remx, -remy);
    remx += v[0]; remy += v[1];                             // wat er nog over is (a kon niet weg, bv. muur)
    if (Math.abs(remx) + Math.abs(remy) > 0.02) nudgeCar(b, Db, remx, remy);
  }
  function resolveCars(dt) {
    const cars = S.cars, n = cars.length;
    for (let it = 0; it < 4; it++) {
      let any = false;
      for (let i = 0; i < n; i++) {
        const a = cars[i]; if (a.rm) continue; const Da = GT.CARS[a.type]; if (!Da) continue;
        for (let j = i + 1; j < n; j++) {
          const b = cars[j]; if (b.rm || a.towBy === b || b.towBy === a) continue; const Db = GT.CARS[b.type]; if (!Db) continue;
          if (Math.abs(a.x - b.x) > (Da.l + Db.l) * 0.5 + 2 || Math.abs(a.y - b.y) > (Da.l + Db.l) * 0.5 + 2) continue;
          const h = obbHit(a, Da, b, Db, 0, 1); if (!h || h[2] < 0.005) continue;
          separatePair(a, Da, b, Db, h); any = true;
        }
      }
      if (!any) break;
    }
    // wat nu nog overlapt zit klem: de minst belangrijke verdwijnt (nooit twee voertuigen in elkaar laten staan)
    for (const c of cars) { c._ovP = c.ovT || 0; c.ovT = 0; }
    for (let i = 0; i < n; i++) {
      const a = cars[i]; if (a.rm) continue; const Da = GT.CARS[a.type]; if (!Da) continue;
      for (let j = i + 1; j < n; j++) {
        const b = cars[j]; if (b.rm || a.towBy === b || b.towBy === a) continue; const Db = GT.CARS[b.type]; if (!Db) continue;
        if (Math.abs(a.x - b.x) > (Da.l + Db.l) * 0.5 + 2 || Math.abs(a.y - b.y) > (Da.l + Db.l) * 0.5 + 2) continue;
        const h = obbHit(a, Da, b, Db, 0, 1); if (!h || h[2] < 0.15) continue;
        a.ovT = a._ovP + dt; b.ovT = b._ovP + dt;
        const rank = (c) => c.driver === 'player' ? 9 : c.mission || c.towBy ? 8 : (c.ai && c.ai.mode === 'chase') ? 7 : c.parked ? 4 : isRail(c) ? 3 : c.wreck ? 1 : 2;
        const v = rank(a) <= rank(b) ? a : b;
        if (v.ovT > 0.6 && rank(v) < 7) { v.rm = true; if (GT.dbgOv) GT.dbgOv.rm++; }
      }
    }
  }
  GT.resolveCars = resolveCars;
  function carSolid(c) { return c.driver === 'player' || (c.ai && c.ai.mode === 'chase'); }

  function updateCar(c, dt) {
    c.hitT = Math.max(0, c.hitT - dt);
    if (c.wh > 0 && c.driver !== 'player') c.wh = Math.max(0, c.wh - dt * 3);
    if (c.wreck) { c.sp *= 0.9; c.ud += dt; if (c.towBy) c.ud = 0; if (c.ud > 25) c.rm = true; return; }
    const D = GT.CARS[c.type];
    if (c.hp <= 0) { explodeCar(c); return; }
    if (c.burnT > 0) {   // brandende auto: vlammen, schade, uiteindelijk een knal (en zo springt het vuur over op de volgende)
      c.burnT -= dt; c.hp -= 24 * dt; c.burnP = (c.burnP || 0) - dt;
      if (c.burnP <= 0) {
        c.burnP = 0.06;
        S.parts.push({ x: c.x + (Math.random() - 0.5) * D.l * 0.6, y: c.y + (Math.random() - 0.5) * D.w * 0.6, vx: (Math.random() - 0.5) * 10, vy: -8, life: 0.4, max: 0.4, col: '#ffa020', size: 1, g: 0, fl: true });
        if (Math.random() < 0.4) GT.puff(c.x, c.y - 6, '#2e2e2e', 1, 10, 0.9, 2, 1);
      }
      if (c.driver === 'player' && !c.fireWarn) { c.fireWarn = true; toast('Je auto staat in brand! Eruit, nu!', 2400); }
    }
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
      c.x += Math.cos(c.ang) * c.sp * dt; c.y += Math.sin(c.ang) * c.sp * dt; carCollideWorld(c, ox, oy, dt); carVsCars(c, dt);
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
    if (J.active && !kbd && !GT.camTP) {   // third-person: de joystick werkt als stuur + gas (omhoog = gas, omlaag = rem/achteruit), want de camera zit achter de auto
      if (jm > 0.15) {
        const w = GT.scr2world(J.x, J.y), tg = Math.atan2(w.y, w.x), diff = GT.angDiff(c.ang, tg), ad = Math.abs(diff);
        if (c._rev) { if (ad < 1.45) c._rev = false; } else if (ad > 1.95 && c.sp < 40) c._rev = true; else if (ad > 2.6) c._rev = true;
        const mg = Math.min(1, jm * 1.15);
        if (!c._rev) { st = GT.clamp(diff / 0.5, -1, 1); thr = mg * (1 - 0.4 * Math.min(1, ad / 1.6)); }
        else if (c.sp > 22) { thr = -1; st = GT.clamp(diff / 0.5, -1, 1) * 0.3; }    // eerst afremmen, dan achteruit
        else { st = -GT.clamp(GT.angDiff(c.ang, tg + Math.PI) / 0.5, -1, 1); thr = -mg; }
      } else { thr = 0; st = 0; c._rev = false; }
    } else if (!kbd) c._rev = false;
    /* motor: wheelie (X / SPRING-knop) = voorwiel omhoog, sneller; te lang volhouden mag niet (afkoelen) */
    if (D.moto) {
      c.whCd = Math.max(0, (c.whCd || 0) - dt);
      const want = IN.down.jump && c.sp > 28 && thr > 0.05 && !brake && c.whCd <= 0;
      c.whT = want ? (c.whT || 0) + dt : Math.max(0, (c.whT || 0) - dt * 0.6);
      if (c.whT > 7) { c.whCd = 1.5; c.whT = 3; toast('Je motor zakt door zijn voorwiel. Even afkoelen.', 1600); }
      const prev = c.wh || 0; c.wh = prev + ((want ? 1 : 0) - prev) * Math.min(1, dt * (want ? 4.5 : 6));
      if (want && prev < 0.5 && c.wh >= 0.5) { A.sfx('skid', { x: c.x, y: c.y }); GT.puff(c.x - Math.cos(c.ang) * 6, c.y - Math.sin(c.ang) * 6, '#d8d8d8', 5, 40, 0.5, 2, 1); }
    }
    const vmax = D.v * (1 + 0.38 * (c.wh || 0));
    if (thr > 0.05) { if (c.sp < 0) c.sp += D.a * 2.4 * thr * dt; else c.sp += D.a * thr * dt * (1 + 0.5 * (c.wh || 0)) * (1 - c.sp / (vmax * 1.15)); }
    else if (thr < -0.05) { if (c.sp > 0) c.sp -= D.a * 2.5 * -thr * dt; else c.sp -= D.a * 0.55 * -thr * dt; }
    else c.sp *= 1 - Math.min(1, 0.9 * dt);
    /* handrem-slip: rem + sturen bij tempo = de achterkant breekt uit; je houdt je snelheid grotendeels vast */
    const aSp0 = Math.abs(c.sp), hand = !D.hover && brake && aSp0 > 55 && Math.abs(st) > 0.2;
    if (brake) c.sp *= 1 - Math.min(1, (hand ? 0.85 : 3.2) * dt);
    c.sp = GT.clamp(c.sp, -D.v * 0.38, vmax);
    const grip = D.hover ? Math.min(1, 0.4 + Math.abs(c.sp) / 60) : Math.min(1, Math.abs(c.sp) / 45), sgn = c.sp >= 0 ? 1 : -1;
    const dAng = st * D.t * grip * sgn * (1 - Math.abs(c.sp) / D.v * 0.3) * dt * (brake && Math.abs(c.sp) > 60 ? (hand ? 1.4 : 1.5) : 1) * (1 - 0.45 * (c.wh || 0));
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
    if (c.tow) towStep(c, ox, oy, dt, dAng);
    // aanrijden voetgangers
    if (Math.abs(c.sp) > RUNOVER_SP) for (const e of S.peds) {
      if (e.dead || e.inCar || e.rm || e.hitT > 0.06 || e.towBy === c) continue;
      if (Math.abs(e.x - c.x) > D.l * 0.5 + 8 || Math.abs(e.y - c.y) > D.l * 0.5 + 8) continue;
      const lc = carLoc(c, e.x, e.y);
      if (Math.abs(lc[0]) < D.l * 0.5 + 2.5 && Math.abs(lc[1]) < D.w * 0.5 + 3.5 && GT.airZ(e) < 6) {
        const was = e.hp, dr = c.sp >= 0 ? 1 : -1; GT.hurtPed(e, Math.abs(c.sp) * 0.55, 'car', Math.cos(c.ang) * 90 * dr, Math.sin(c.ang) * 90 * dr);
        GT.puff(e.x, e.y - 8, '#ffe060', 5, 60, 0.4, 1);
        if (e.hp <= 0 && was > 0) GT.crime('runover', e.x, e.y, e);
        c.sp *= 0.94;
      }
    }
    p.x = c.x; p.y = c.y;
    if (c.type === 'droom') GT.extras.flame(c, dt);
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
    if (c.tow) towRelease(c, true);
    GT.explode(c.x, c.y);
    if (S.p.car === c) { S.p.car = null; A.setEngine(false); S.p.x = c.x + 14; S.p.y = c.y + 6; GT.hurtPlayer(35, 'boom'); }
    if (c.mission && GT.missions) GT.missions.onCarLost(c);
  }
  GT.explode = function (x, y, big) {
    A.sfx('boom', { x: x, y: y }); S.shake = big ? 18 : 12; S.flash = big ? 0.35 : 0.25;
    GT.puff(x, y, '#ffb030', big ? 34 : 22, big ? 150 : 120, 0.6, 3); GT.puff(x, y, '#ff5a20', big ? 22 : 14, big ? 110 : 90, 0.7, 3); GT.puff(x, y, '#444', big ? 18 : 12, 50, 1.2, 4, 1);
    for (let i = 0; i < (big ? 18 : 10); i++) { const a = Math.random() * 7, sp = 40 + Math.random() * 90, l = 0.35 + Math.random() * 0.3; S.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: l, max: l, col: '#ffa020', size: 1, g: 0, fl: true }); }
    const R = big ? 66 : 48, RC = big ? 72 : 56;
    S.peds.forEach((e) => { if (!e.dead && dist(e.x, e.y, x, y) < R) GT.hurtPed(e, big ? 140 : 90, 'boom', (e.x - x) * 3, (e.y - y) * 3); });
    // auto's in de buurt: schade neemt af met de afstand; wie het overleeft vat vlam en ontploft even later (kettingreactie)
    S.cars.forEach((o) => {
      if (o.wreck || o.hp <= 0) return;
      const D = GT.CARS[o.type] || { l: 24 }, d = Math.max(0, dist(o.x, o.y, x, y) - D.l * 0.25);
      if (d >= RC) return;
      const k = 1 - d / RC; o.hp -= (big ? 260 : 80) * k + (big ? 25 : 10); o.hitT = 0.2;
      if (o.hp > 0 && k > 0.25) o.burnT = Math.max(o.burnT || 0, 1.2 + 3.8 * k + Math.random() * 1.5);   // alleen wie dichtbij staat vat vlam
    });
    if (!S.p.car && dist(S.p.x, S.p.y, x, y) < (big ? 50 : 42)) GT.hurtPlayer(big ? 45 : 35, 'boom');
    GT.crime('explode', x, y);
  };

  /* ---------- bazooka-raketten ---------- */
  function updateRockets(dt) {
    if (!S.rockets || !S.rockets.length) return;
    for (const r of S.rockets) {
      const steps = Math.max(1, Math.ceil(Math.hypot(r.vx, r.vy) * dt / 3)), sdt = dt / steps; let boom = false;
      for (let i = 0; i < steps && !boom; i++) {
        r.x += r.vx * sdt; r.y += r.vy * sdt; r.t += sdt; r.life -= sdt;
        if (r.t > 0.05 && solidAt(r.x, r.y)) boom = true;
        if (!boom) for (const e of S.peds) { if (!e.dead && !e.inCar && Math.abs(e.x - r.x) < 6 && Math.abs(e.y - r.y) < 7) { boom = true; break; } }
        if (!boom) for (const c of S.cars) {
          if (c.rm || c === S.p.car) continue;
          const D = GT.CARS[c.type]; if (!D || Math.abs(c.x - r.x) > D.l || Math.abs(c.y - r.y) > D.l) continue;
          const lc = carLoc(c, r.x, r.y);
          if (Math.abs(lc[0]) < D.l * 0.5 + 1 && Math.abs(lc[1]) < D.w * 0.5 + 1) { boom = true; if (!c.wreck) { c.hp = Math.min(c.hp, 0); c.hitT = 0.2; } break; }
        }
        if (r.life <= 0) boom = true;
      }
      r.tr -= dt;
      if (r.tr <= 0) { r.tr = 0.025; S.parts.push({ x: r.x - r.vx * 0.012, y: r.y - r.vy * 0.012 - 4, vx: -r.vx * 0.05 + (Math.random() - 0.5) * 8, vy: -r.vy * 0.05 + (Math.random() - 0.5) * 8, life: 0.9, max: 0.9, col: pick(['#cfcfcf', '#e6e6e6', '#b8b8b8']), size: 1.6, g: 1 }); S.parts.push({ x: r.x - r.vx * 0.006, y: r.y - r.vy * 0.006, vx: 0, vy: 0, life: 0.18, max: 0.18, col: '#ffb030', size: 1, g: 0, fl: true }); }
      if (boom) { r.dead = true; GT.explode(r.x, r.y, true); }
    }
    S.rockets = S.rockets.filter((r) => !r.dead);
  }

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
  GT.hurtPlayer = function (d, src, kind) {
    const p = S.p; if (S.state !== 'play') return;
    if (p.hurtT > 0 && src !== 'boom') return;
    let abs = Math.min(S.p.armor, d * 0.6); p.armor -= abs; p.hp -= d - abs; p.hurtT = 0.35;
    A.impact(src === 'bullet' ? 'shot' : src === 'car' ? 'run' : src === 'boom' ? 'burn' : (kind || 'slag'), null, { kill: p.hp <= 0 }); S.shake = Math.max(S.shake, 3);   // zelf geraakt: geluid van de klap + een mannenstem
    GT.puff(p.x, p.y - 10, '#ffffff', 4, 40, 0.3, 1);
    if (p.hp <= 0) GT.wasted();
  };
  GT.wasted = function () {
    if (S.state !== 'play') return;
    S.state = 'over'; S.stats.wasted++; A.setEngine(false); A.setSiren(false); A.sfx('lose');
    if (S.p.car) {   // zat je in een auto, dan lig je naast het voertuig op straat
      const c = S.p.car, D = GT.CARS[c.type], sd = D.w * 0.5 + 6; S.p.x = c.x - Math.sin(c.ang) * sd; S.p.y = c.y + Math.cos(c.ang) * sd;
      if (!GT.solidAt(S.M, S.p.x, S.p.y)) { /* ok */ } else { S.p.x = c.x; S.p.y = c.y; }
      c.driver = null; S.p.car = null;
    }
    S.p.fx = S.p.fx || 0;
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
    if (where === 'police') { const lose = Math.min(S.money, Math.floor(S.money * 0.1) + 50); S.money -= lose; S.wep = S.wep.durum ? { fist: 1, durum: 1 } : { fist: 1 }; S.ammo = {}; S.cur = 'fist'; GT.ui.toast('Je wapens zijn in beslag genomen en je betaalt $' + lose + ' boete.', 4000); }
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
  /* ---------- onbewapend vechten: combo (stoot, stoot, trap, ...), Boston crab en aan de oren trekken ---------- */
  const COMBO = ['pr', 'pl', 'k1', 'pr', 'k2'];   // pr/pl = stoot rechts/links, k1 = trap, k2 = hoge trap; daarna volgt de Boston crab
  const MOVES = {
    pr: { dur: 0.32, rate: 0.38, mul: 1, kb: 55, reach: 11, rad: 14 },
    pl: { dur: 0.32, rate: 0.36, mul: 0.3, kb: 25, reach: 11, rad: 14 },
    k1: { dur: 0.42, rate: 0.42, mul: 0.45, kb: 40, reach: 14, rad: 16 },
    k2: { dur: 0.46, rate: 0.46, mul: 0.55, kb: 55, reach: 15, rad: 17 },
    dw: { dur: 0.5, rate: 0.58, mul: 2.2, kb: 85, reach: 16, rad: 20 },   // zwaai met de vergeelde dürüm döner: zwaar, groot bereik, flinke terugslag
  };
  function crabTarget() {
    const p = S.p; let best = null, bd = 24;
    for (const e of S.peds) {
      if (e.dead || e.inCar || e.rm || e.crab || e.earBy || e.mission || e.sleeping) continue;
      const d = dist(e.x, e.y, p.x + p.fx * 6, p.y + p.fy * 5); if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  /* wat een poppetje doet nadat je hem loslaat of hij tikt af */
  function pedReact(v, text, flee) {
    if (!v || v.dead) return;
    if (text) GT.bark(v, text, 2.8);
    if (v.kind === 'civ') {
      if (!flee && Math.random() < 0.3) { v.state = 'fight'; v.hostile = true; }
      else { v.state = 'flee'; v.t = 5; v.fx = S.p.x; v.fy = S.p.y; }
    } else if (v.kind === 'thug' || v.kind === 'security') v.state = 'fight';
  }
  function startCrab(v) {
    const p = S.p, dx = v.x - p.x, dy = v.y - p.y, d = Math.hypot(dx, dy) || 1, fx = dx / d, fy = dy / d;
    const cr = { v, t: 0, dur: 2.7, nt: 0.5, fx, fy, ang: Math.atan2(fy, fx), hp0: p.hp, n: 0 };
    p.crab = cr; v.crab = cr; p.fx = fx; p.fy = fy; p.dir = dirOf(fx, fy); p.atkT = 0; p.cd = 99;
    A.impact('kick', v); GT.puff(v.x, v.y - 8, '#ffe060', 6, 60, 0.35, 1);
    if (v.kind === 'cop' || v.kind === 'me') GT.crime('copassault', v.x, v.y, v); else if (!v.hostile) GT.crime('assault', v.x, v.y, v);
  }
  function endCrab() {
    const p = S.p, cr = p.crab; if (!cr) return;
    const v = cr.v; p.crab = null; p.combo = 0; p.comboT = 0; p.cd = 0.7;
    if (v) { v.crab = null; v.poseAng = null; v.stunT = 0.55; pedReact(v, v.hp <= v.maxHp * 0.3 ? 'IK TIK AF! IK TIK AF!' : null, true); }
  }
  function updateCrab(dt) {
    const p = S.p, cr = p.crab, v = cr.v;
    if (!v || v.dead || v.rm || p.hp <= 0 || p.hp < cr.hp0 - 4) { endCrab(); return; }
    cr.t += dt; p.fx = -cr.fx; p.fy = -cr.fy; p.dir = dirOf(p.fx, p.fy); p.anim = 0;   // jij kijkt naar zijn voeten
    v.poseAng = cr.ang;
    moveEnt(p, (v.x + cr.fx * 7.2 - p.x) * 9, (v.y + cr.fy * 7.2 - p.y) * 9, dt, 4.5);   // je zit/staat op zijn onderrug
    while (cr.t >= cr.nt && cr.t < cr.dur) {
      cr.nt += 0.5; cr.n++;
      const dmg = Math.min(Math.max(0, v.hp - 1), v.maxHp * 0.16); v.hp -= dmg; v.hitT = 0.15;
      A.impact('crab', v, { v: 0.8 }); GT.puff(v.x, v.y - 6, '#ffe060', 3, 40, 0.3, 1); S.shake = Math.max(S.shake, 1.5);
      if (cr.n === 1 || cr.n === 3) GT.bark(v, pick(GT.TXT.crabBark), 1.5);
    }
    if (cr.t >= cr.dur) endCrab();
  }
  /* aan de oren trekken: G (of OOR) vasthouden; lopen sleept het slachtoffer mee; loslaten = 'Au, vuile kutlul!' */
  function earTarget() {
    const p = S.p; let best = null, bd = 15.5;
    for (const e of S.peds) {
      if (e.dead || e.inCar || e.rm || e.crab || e.earBy || e.sleeping) continue;
      const d = dist(e.x, e.y, p.x, p.y); if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function startEar(v) {
    const p = S.p, dx = v.x - p.x, dy = v.y - p.y, d = Math.hypot(dx, dy) || 1;
    p.fx = dx / d; p.fy = dy / d; p.dir = dirOf(p.fx, p.fy);
    GT.bark(p, 'Ik pak je bij je oor', 2.2);
    p.ear = { v, t: 0 }; v.earBy = p.ear; v.stunT = 0; v.state = v.state === 'sit' ? 'walk' : v.state; v.smk = 0;
    A.impact('ear', v, { v: 0.7 });
    if (v.kind === 'cop' || v.kind === 'me') GT.crime('copassault', v.x, v.y, v); else if (!v.hostile) GT.crime('assault', v.x, v.y, v);
  }
  function releaseEar() {
    const p = S.p, er = p.ear; if (!er) return;
    const v = er.v; p.ear = null;
    if (v) { v.earBy = null; v.poseAng = null; v.stunT = 0.3; if (!v.dead) { A.impact('ear', v); pedReact(v, 'Au, vuile kutlul!', false); } }
  }
  function updateEar(dt) {
    const p = S.p, er = p.ear, v = er.v;
    if (!v || v.dead || v.rm || p.car || p.hp <= 0 || !IN.down.ear || dist(v.x, v.y, p.x, p.y) > 24) { releaseEar(); return; }
    er.t += dt;
    const qx = p.x + p.fx * 6 + p.fy * 3.4, qy = p.y + p.fy * 6 - p.fx * 3.4;   // vlak voor je rechterhand
    const dx = qx - v.x, dy = qy - v.y, d = Math.hypot(dx, dy);
    if (d > 0.8) { const sp = Math.min(d / dt, 140); moveEnt(v, dx / d * sp, dy / d * sp, dt, 3.6); if (d > 2) v.anim += dt * 8; }
    v.poseAng = Math.atan2(p.y - v.y, p.x - v.x) + Math.PI / 2;
  }
  /* de eigenlijke klap of trap (wordt een fractie na het begin van de animatie uitgedeeld, als de voet/vuist er is) */
  function doMelee(mk, n) {
    const p = S.p, wd = WEAPONS.fist, mv = MOVES[mk], kick = mk.charAt(0) === 'k';
    let hit = false;
    const px = p.x + p.fx * mv.reach, py = p.y - 6 + p.fy * (mv.reach - 3);
    const base = wd.dmg * (1 + S.stats.muscle / 100 * 0.9);
    S.peds.forEach((e) => {
      if (e.dead || e.crab || e.earBy) return;
      if (dist(e.x, e.y - 6, px, py) < mv.rad) {
        hit = true;
        // eerste klap telt vol; de rest van de combo is een stuk zachter en maakt het slachtoffer nooit af, zodat de Boston crab altijd nog kan
        let dmg = base * mv.mul; if (n >= 1) dmg = Math.min(dmg, Math.max(0, e.hp - 2));
        GT.hurtPed(e, dmg, 'p', p.fx * mv.kb, p.fy * mv.kb, kick ? 'kick' : mk === 'pl' || mk === 'dw' ? 'slap' : 'punch'); GT.puff(e.x, e.y - (kick ? 6 : 10), mk === 'dw' ? '#e8d27a' : '#ffe060', kick ? 6 : mk === 'dw' ? 8 : 4, 50, 0.3, 1);
        if (!e.mission && !e.dead) {
          e.stunT = 0.62;   // even beduusd: blijft binnen bereik voor de volgende klap
          if (kick) { e.kickT = 0.6; e.kv = [p.fx * 55, p.fy * 55]; e.poseAng = Math.atan2(p.fy, p.fx); e._kp = true; }   // schop onder de kont: draait zich om, sprint naar voren
        }
        if (e.kind === 'cop' || e.kind === 'me') GT.crime('copassault', e.x, e.y, e); else if (!e.hostile) GT.crime('assault', e.x, e.y, e);
      }
    });
    if (hit) { p.combo = n + 1; p.comboT = 1.05; } else { p.combo = 0; p.comboT = 0; }
  }
  function attack() {
    const p = S.p, wd = WEAPONS[S.cur];
    if (S.cur === 'klapper') { GT.extras.klapper(); return; }
    if (S.cur === 'fist' || S.cur === 'durum') {
      if (p.crab || p.ear) return;
      const dw = S.cur === 'durum';
      let n = dw ? 0 : p.combo | 0;
      if (!dw && n >= COMBO.length) {   // lange combo: Boston crab op wie er vlakbij staat
        const v = crabTarget();
        if (v) { startCrab(v); return; }
        n = 0;
      }
      const mk = dw ? 'dw' : COMBO[n], mv = MOVES[mk], kick = mk.charAt(0) === 'k';
      p.atkK = mk; p.atkDur = mv.dur; p.atkT = mv.dur; A.sfx('whoosh');
      // de klap/trap landt pas als de voet of vuist er is (zelfde moment als de animatie); eerst een uitvalspas naar het dichtstbijzijnde slachtoffer
      let tv = null, bd = 1e9; const px = p.x + p.fx * mv.reach, py = p.y - 6 + p.fy * (mv.reach - 3);
      for (const e of S.peds) { if (e.dead || e.crab || e.earBy || e.inCar || e.rm) continue; const d = dist(e.x, e.y - 6, px, py); if (d < mv.rad && d < bd) { bd = d; tv = e; } }
      if (tv) { const dx = tv.x - p.x, dy = tv.y - p.y, dd = Math.hypot(dx, dy) || 1; p.fx = dx / dd; p.fy = dy / dd; p.dir = dirOf(p.fx, p.fy); p.lunge = { v: tv, t: 0.16 }; }
      p.mel = { mk, n, t: kick ? 0.17 : dw ? 0.24 : 0.075 };   // de dürüm landt pas na de uithaal
      p.cd = mv.rate;
    } else {
      if ((S.ammo[S.cur] || 0) <= 0) { A.sfx('beep'); p.cd = 0.3; toast('Geen kogels meer. Je staat er als een idioot bij. Ammu-Piet heeft meer.', 1800); return; }
      S.ammo[S.cur]--;
      if (wd.rocket) {   // bazooka: een raket die bij de eerste klap ontploft
        let ang = Math.atan2(p.fy, p.fx);
        const tg = nearestTarget(200, 0.5); if (tg) ang = Math.atan2(tg.y - p.y, tg.x - p.x);
        S.rockets.push({ x: p.x + Math.cos(ang) * 6, y: p.y + Math.sin(ang) * 6, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230, life: 2.2, t: 0, tr: 0 });
        p.atkT = 0.2; p.cd = wd.rate; A.sfx('rpg', { x: p.x, y: p.y }); S.shake = Math.max(S.shake, 5); S.gunT = 0.8;
        GT.puff(p.x - Math.cos(ang) * 6, p.y - 6 - Math.sin(ang) * 6, '#d8d8d8', 8, 40, 0.6, 3, 1);
        GT.crime('gunfire', p.x, p.y);
        if (tg) { p.fx = Math.cos(ang); p.fy = Math.sin(ang); p.dir = dirOf(p.fx, p.fy); }
        return;
      }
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
    if (c.towBy) towRelease(c.towBy, true);
    c.driver = 'player'; c.ai = null; c.parked = false; c.siren = false; p.car = c; c.sp = Math.max(0, c.sp * 0.3);
    A.sfx('door'); GT.missions && GT.missions.onEnterCar(c);
    GT.ui && GT.ui.carName(c.name || GT.CARS[c.type].n);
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

  /* ---------- tractor: een voertuig of persoon aanhaken en slepen ----------
     Haakpunt achter de tractor; wat daar staat kan met ACTIE worden aangehaakt en blijft via een stijve trekstang vastzitten
     (volgt als een aanhanger, ook achteruit) tot je met ACTIE weer loskoppelt.
     Fysica: het gesleepte ding heeft een 'wielas'-punt R dat de haak H achtervolgt op vaste afstand Lb (trekstang + lichaam):
     R = H - normalize(H - R_oud) * Lb. De stand van het ding is de richting R->H, dus een rechte weg geeft meteen een rechte aanhanger
     en in bochten snijdt hij het hoekje af zoals een echte aanhanger (geen eigen 'draaitraagheid' meer). */
  const TGAP = 5, THITCH = 1.5;
  const tName = (o) => o.type ? (o.name || GT.CARS[o.type].n) : (o.dead ? 'lijk' : o.kind === 'cop' || o.kind === 'me' ? 'agent' : 'voetganger');
  const towDim = (o) => { if (o.type) { const L = GT.CARS[o.type].l; return { ae: L / 2, ax: L * 0.2, gap: TGAP, ped: false }; } return { ae: 8, ax: 0, gap: 4, ped: true }; };
  function hitchPt(c) { const d = GT.CARS[c.type].l / 2 + THITCH; return [c.x - Math.cos(c.ang) * d, c.y - Math.sin(c.ang) * d]; }
  function towCandidate(c) {
    if (c.type !== 'tractor' || c.tow || c.wreck) return null;
    const h = hitchPt(c); let best = null, bd = 9.5;
    for (const o of S.cars) {
      if (o === c || o.rm || o.towBy || o.tow || o.driver || o.ai) continue;
      const d = GT.carEdgeDist(o, h[0], h[1]);
      if (o.noHook) { if (d > 22) o.noHook = false; continue; }   // net losgekoppeld: pas weer aan te haken als je er even van weg bent geweest
      if (d < bd) { bd = d; best = o; }
    }
    for (const e of S.peds) {   // ook poppetjes (levend, bewusteloos of dood) kunnen aan de trekhaak
      if (e.rm || e.inCar || e.crab || e.earBy || e.towBy || e.mission) continue;
      const d = dist(e.x, e.y, h[0], h[1]) - 4;
      if (e.noHook) { if (d > 22) e.noHook = false; continue; }
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  function towAttach(c, o) {
    const dm = towDim(o), h = hitchPt(c);
    let e = 1, ang;
    if (dm.ped) ang = Math.atan2(h[1] - o.y, h[0] - o.x);
    else {
      ang = o.ang; const Dt = GT.CARS[o.type], cs = Math.cos(o.ang), sn = Math.sin(o.ang);
      const df = Math.hypot(o.x + cs * Dt.l / 2 - h[0], o.y + sn * Dt.l / 2 - h[1]), db = Math.hypot(o.x - cs * Dt.l / 2 - h[0], o.y - sn * Dt.l / 2 - h[1]);
      e = df <= db ? 1 : -1;
    }
    const rx = o.x - e * Math.cos(ang) * dm.ax, ry = o.y - e * Math.sin(ang) * dm.ax;   // wielas-punt: aan de kant die van de haak af wijst
    o.towEnd = e; o.towBy = c; o.sp = 0; o.sl = 0;
    c.tow = { car: o, k: 0, blockT: 0, rx, ry, d0: Math.hypot(h[0] - rx, h[1] - ry), a0: ang, dust: 0 };
    A.sfx('door'); A.sfx('select');
    if (dm.ped) {
      o.state = o.state === 'sit' ? 'walk' : o.state; o.stunT = 0; o.smk = 0; o.hostile = false; o.poseAng = ang;
      if (!o.dead) GT.bark(o, pick(['HÉ! WAT DOE JE?!', 'Haal dat touw eraf!', 'Ik ben geen aanhanger!']), 2.2);
      if (!o.dead) { if (o.kind === 'cop' || o.kind === 'me') GT.crime('copassault', o.x, o.y, o); else GT.crime('assault', o.x, o.y, o); }
      toast('Vastgebonden aan de trekhaak: ' + tName(o) + '. Druk op ' + (document.body.classList.contains('touch') ? 'KOPPEL' : 'E') + ' om los te koppelen.', 2800);
    } else toast('Aangehaakt: ' + tName(o) + '. ' + (document.body.classList.contains('touch') ? 'KOPPEL' : 'E') + ' = loskoppelen.', 2400);
  }
  function towRelease(c, quiet) {
    const t = c.tow; if (!t) return; const o = t.car;
    c.tow = null;
    if (o) {
      o.towBy = null; o.towEnd = 0; o.noHook = true; o.sp = 0; o.sl = 0;
      if (!o.type) {   // persoon: komt overeind en rent weg (of blijft liggen)
        o.poseAng = null; o.stunT = 0.5;
        if (!o.dead && !o.rm) { if (o.kind === 'civ') { o.state = 'flee'; o.t = 6; o.fx = c.x; o.fy = c.y; } GT.bark(o, pick(['Gek! Je bent gek!', 'Mijn rug...', 'Ik zie je nog wel!']), 2.5); }
      }
    }
    if (!quiet) { A.sfx('door'); toast('Losgekoppeld: ' + (o ? tName(o) : 'sleep'), 1800); }
  }
  GT.towRelease = towRelease;
  function towStep(c, ox, oy, dt, dAng) {
    const t = c.tow, o = t.car, ped = !!o && !o.type;
    if (!o || o.rm || !(ped ? S.peds : S.cars).includes(o) || (ped && o.inCar)) { c.tow = null; if (o) { o.towBy = null; o.poseAng = null; } return; }
    const dm = towDim(o), e = o.towEnd || 1, Lb = dm.gap + dm.ae + dm.ax;
    let h = hitchPt(c), ux = h[0] - t.rx, uy = h[1] - t.ry, m = Math.hypot(ux, uy);
    if (m < 0.001) { ux = Math.cos(c.ang); uy = Math.sin(c.ang); m = 1; }
    // niet verder inklappen dan ~70 graden (de aanhanger zou door de tractor heen draaien): dan draait de tractor niet verder die kant op
    const rel = GT.angDiff(c.ang, Math.atan2(uy, ux));
    if (Math.abs(rel) > 1.2 && rel * (dAng || 0) < 0) { c.ang -= dAng; h = hitchPt(c); ux = h[0] - t.rx; uy = h[1] - t.ry; m = Math.hypot(ux, uy) || 1; }
    ux /= m; uy /= m;
    t.k = Math.min(1, t.k + dt * 3.2);   // zacht aantrekken zodat aanhaken niet 'knalt'
    const k = t.k * t.k * (3 - 2 * t.k), Lt = t.d0 + (Lb - t.d0) * k;
    const nrx = h[0] - ux * Lt, nry = h[1] - uy * Lt, hang = Math.atan2(uy, ux);
    const tgt = e > 0 ? hang : hang + Math.PI, nang = t.k < 1 ? t.a0 + GT.angDiff(t.a0, tgt) * k : tgt;
    const nx = nrx + e * Math.cos(nang) * dm.ax, ny = nry + e * Math.sin(nang) * dm.ax;
    const free = ped ? !blockedC(nx, ny, 3.4) : carProbesFree(GT.CARS[o.type], nx, ny, nang);
    if (free || t.k < 1) {
      t.rx = nrx; t.ry = nry; o.x = nx; o.y = ny; t.blockT = 0;
      if (ped) { o.poseAng = hang; o.dir = Math.abs(ux) > Math.abs(uy) ? (ux > 0 ? 'r' : 'l') : uy > 0 ? 'd' : 'u'; } else o.ang = nang;
      t.ex = nx + ux * dm.ae; t.ey = ny + uy * dm.ae;   // waar de trekstang aan het gesleepte ding vastzit
      if (ped && Math.abs(c.sp) > 25) { t.dust -= dt; if (t.dust <= 0) { t.dust = 0.12; GT.puff(nx - ux * 5, ny - 2, '#b8a888', 3, 18, 0.45, 1); } }
    } else {   // klem: de tractor kan niet verder (muur achter de aanhanger)
      c.x = ox; c.y = oy; c.ang -= dAng || 0; c.sp *= 0.3; S.p.x = c.x; S.p.y = c.y; t.blockT += dt;
      if (t.blockT > 1.5) { towRelease(c); toast('De trekstang klemt tegen een obstakel: losgekoppeld.', 2200); }
    }
    o.sp = 0; o.sl = 0;
  }

  /* ---------- garagebox: per stad plek voor 1 voertuig, bewaard in je savegame ---------- */
  const gName = (g) => g.name || GT.CARS[g.type].n;
  GT.garageHas = (type) => { const g = S.garage; return !!g && Object.keys(g).some((k) => g[k] && g[k].type === type); };
  function garageStore(c) {
    const p = S.p, M = S.M, gp = M.pois.garagebox; if (!gp || p.car !== c) return;
    const forMission = !!(c.mission && GT.missions.wantsGarage(c));   // de gestolen missie-auto mag er juist wél in
    if ((c.mission && !forMission) || c.wreck) { toast(c.wreck ? 'Een wrak past niet in de garagebox.' : 'Deze auto is nodig voor je missie, die kan niet de garage in.', 2200); return; }
    S.garage = S.garage || {}; const old = S.garage[S.city];
    S.garage[S.city] = { type: c.type, col: c.col, name: c.name || null };
    if (forMission) GT.missions.onGarage(c);
    p.car = null; c.driver = null; A.setEngine(false); S.cars = S.cars.filter((o) => o !== c);
    p.x = gp.x; p.y = gp.y + 6; p.fy = 1; p.fx = 0; p.dir = 'd';
    A.sfx('door'); for (let i = 0; i < 4; i++) GT.puff(gp.x + rand(-14, 14), gp.y - 6, '#cfd3da', 3, 24, 0.5, 1);
    if (old) {   // wisselen: wat er stond komt eruit en staat voor de deur
      const sp = GT.spawnCar(old.type, old.col, gp.x, gp.y + 22, Math.PI / 2, { free: true }); if (old.name) sp.name = old.name;
      toast('Gestald: ' + gName(c) + '. Eruit gehaald en gratis gerepareerd: ' + gName(old) + '.', 3600);
    } else toast('Gestald in je garagebox in ' + M.name + ': ' + gName(c) + '. Hij blijft hier staan, ook als je het spel opslaat.', 3600);
    GT.save();
  }
  function garageTake() {
    const p = S.p, M = S.M, gp = M.pois.garagebox, g = S.garage && S.garage[S.city]; if (!gp || !g || p.car) return;
    S.garage[S.city] = null;
    const c = GT.spawnCar(g.type, g.col, gp.x, gp.y + 22, Math.PI / 2, { free: true }); if (g.name) c.name = g.name;
    A.sfx('door'); for (let i = 0; i < 4; i++) GT.puff(gp.x + rand(-14, 14), gp.y - 6, '#cfd3da', 3, 24, 0.5, 1);
    enterCar(c); toast('Uit de garagebox gehaald (gratis gerepareerd): ' + gName(g), 2800);
    GT.save();
  }

  function interactions() {
    const p = S.p, M = S.M;
    S.prompt = ''; S.act = null; S.promptBtn = '';
    if (S.state !== 'play') return;
    const gp = M.pois.garagebox, gslot = S.garage && S.garage[S.city];
    if (gp && !S.garageHint[S.city] && !S.mission && dist(p.x, p.y, gp.x, gp.y) < 75) {   // eenmalig per stad: wat is dat blauwe gebouwtje?
      S.garageHint[S.city] = true;
      toast('Jouw garagebox in ' + M.name + '! Rij er met een auto naartoe en druk op ACTIE: dan staat hij veilig. Elke stad heeft er één.', 5200);
    }
    if (p.car) {
      const c = p.car;
      if (c.tow && Math.abs(c.sp) < 60) { S.prompt = 'Druk op {K} om los te koppelen: ' + tName(c.tow.car); S.promptBtn = 'KOPPEL'; S.act = () => towRelease(c); return; }
      if (c.type === 'tractor' && !c.tow && Math.abs(c.sp) < 45) { const tc = towCandidate(c); if (tc) { S.prompt = 'Druk op {K} om aan te koppelen: ' + tName(tc); S.promptBtn = 'KOPPEL'; S.act = () => towAttach(c, tc); return; } }
      if (gp && !c.tow && Math.abs(c.sp) < 60 && dist(c.x, c.y, gp.x, gp.y) < 30 && !c.wreck) {   // bij de garagedeur: ACTIE = auto stallen (of wisselen)
        S.prompt = gslot ? 'Garagebox: wissel met ' + gName(gslot) : 'Auto in de garagebox zetten'; S.act = () => garageStore(c); return;
      }
      if (Math.abs(c.sp) < 60) { S.prompt = 'Uitstappen'; S.act = exitCar; }
      return;
    }
    let best = null, bd = 28;
    if (gp) { const d = dist(p.x, p.y, gp.x, gp.y); if (d < bd) { bd = d; best = gslot ? { d, prompt: 'Auto uit de garagebox halen: ' + gName(gslot), act: garageTake } : { d, prompt: 'Garagebox (leeg)', act: () => toast('Rij met een auto naar de garagedeur en druk op ACTIE: dan staat hij veilig in je garagebox.', 3200) }; } }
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
      if (d < 26 && d < bd) { bd = d; best = { d, prompt: 'Instappen: ' + (c.name || GT.CARS[c.type].n), act: () => enterCar(c) }; }
    }
    if (best) { S.prompt = best.prompt; S.act = best.act; }
  }

  function updatePlayer(dt) {
    const p = S.p;
    p.hurtT = Math.max(0, p.hurtT - dt); p.atkT = Math.max(0, p.atkT - dt); p.cd = Math.max(0, (p.cd || 0) - dt);
    if (IN.hit('wpn') && !p.car) cycleWeapon();
    if (p.bark) { p.bark.t -= dt; if (p.bark.t <= 0) p.bark = null; }
    if (p.comboT > 0) { p.comboT -= dt; if (p.comboT <= 0) p.combo = 0; }
    if (p.car && (p.ear || p.crab)) { if (p.ear) releaseEar(); if (p.crab) endCrab(); }
    if (IN.hit('act') && S.act && !p.ear && !p.crab) S.act();
    GT.extras.player(dt);
    if (p.car || p.crab || p.ear) { p.mel = null; p.lunge = null; }
    if (p.lunge) {   // uitvalspas: de speler schuift naar het slachtoffer toe tot de voet/vuist erbij kan
      const lg = p.lunge; lg.t -= dt; const v = lg.v; if (lg.t <= 0 || !v || v.dead || v.rm) p.lunge = null;
      else { const dx = v.x - p.x, dy = v.y - p.y, d = Math.hypot(dx, dy) || 1; if (d > 8.7) moveEnt(p, dx / d * 130, dy / d * 130, dt, 4.5); }
    }
    if (p.mel) { p.mel.t -= dt; if (p.mel.t <= 0) { const m = p.mel; p.mel = null; doMelee(m.mk, m.n); } }
    if (p.car) {
      if (IN.hit('radio')) GT.ui.radio();
      return;
    }
    A.setEngine(false);
    if (p.crab) { updateCrab(dt); return; }
    if (IN.hit('ear') && !p.ear && S.cur === 'fist' && GT.airZ(p) < 3 && !p.stand) { const v = earTarget(); if (v) startEar(v); }
    const sw = GT.scr2world(IN.ax(), IN.ay()), ax = sw.x, ay = sw.y;   // scherm-relatief (schuine camera): joystick omhoog = schermboven
    const sprint = IN.down.sprint;
    let sp = (sprint ? 100 : 62) * (1 - S.stats.fat / 100 * 0.25) * GT.extras.speedMul() * (p.ear ? 0.8 : 1);
    const mag = Math.min(1, Math.hypot(ax, ay));
    if (mag > 0.05) {
      const nx = ax / (Math.hypot(ax, ay) || 1), ny = ay / (Math.hypot(ax, ay) || 1);
      p.fx = nx; p.fy = ny; p.dir = dirOf(nx, ny);
      const wb = GT.extras.wobble();
      moveEnt(p, nx * sp * mag + wb[0], ny * sp * mag + wb[1], dt, 4.5);
      p.anim += dt * (sprint ? 12 : 8);
      S.stats.fat = Math.max(0, S.stats.fat - dt * (sprint ? 0.12 : 0.02));
    } else p.anim = 0;
    if (p.ear) updateEar(dt);
    if (IN.down.atk && p.cd <= 0 && !p.ear) attack();
    if (p.stand) { const lc = carLoc(p.stand, p.x, p.y); p.sl = lc[0]; p.sv = lc[1]; }   // plek op het dak, voor het meerijden
  }
  function cycleWeapon() {
    const have = WORDER.filter((w) => S.wep[w]); if (have.length < 2) return;
    S.cur = have[(have.indexOf(S.cur) + 1) % have.length]; if (S.p) { S.p.combo = 0; S.p.comboT = 0; }
    A.sfx('select'); toast(WEAPONS[S.cur].n, 900);
  }
  GT.cycleWeapon = cycleWeapon;

  /* ---------- voetgangers ---------- */
  let pid = 1;
  GT.spawnPed = function (kind, x, y, o) {
    o = o || {};
    const lk = kind === 'thug' && o.look ? o.look : kind === 'cop' ? GT.LOOKS.cop : kind === 'me' ? GT.LOOKS.me : kind === 'thug' ? GT.LOOKS.thug : kind === 'security' ? GT.LOOKS.security : o.look || GT.randomLook();
    const hp = kind === 'me' ? 90 : kind === 'cop' ? 55 : kind === 'security' ? 60 : kind === 'thug' ? 45 : 36;
    const e = { id: pid++, kind, x, y, hp, maxHp: hp, dir: 'd', anim: 0, look: lk, state: o.state || 'walk', vx: 0, vy: 0, t: Math.random() * 2, spd: rand(20, 30), dead: false, hitT: 0, cd: 0, bark: null, hostile: !!o.hostile, mission: !!o.mission, noCrime: !!o.noCrime, weapon: o.weapon || null, fx: 0, fy: 0 };
    if (o.state === 'flee') { e.t = 4; e.fx = S.p.x; e.fy = S.p.y; }
    S.peds.push(e); return e;
  };
  /* wie een wapen bij zich heeft laat het vallen als hij uitgeschakeld wordt (altijd): pak het op om het zelf te gebruiken */
  const DROPS = { pistol: ['wpistol', 'pistol', 8, 16], uzi: ['wuzi', 'uzi', 20, 40], shotgun: ['wshotgun', 'shotgun', 5, 10], rpg: ['wrpg', 'rpg', 1, 2], klapper: ['wklapper', 'klapper', 4, 8] };
  GT.dropWeapon = function (e) {
    const w = e.drop || e.weapon || (e.kind === 'cop' || e.kind === 'security' ? 'pistol' : e.kind === 'me' ? 'uzi' : null); if (!w || !DROPS[w]) return;
    const d = DROPS[w], n = d[2] + Math.floor(Math.random() * (d[3] - d[2] + 1));
    let x = e.x + 5, y = e.y + 1;
    if (blockedC(x, y, 3)) { x = e.x; y = e.y; }
    S.pickups.push({ x, y, kind: d[0], w: d[1], n, t: 0, life: 120 });
  };
  GT.hurtPed = function (e, dmg, src, kx, ky, snd) {
    if (e.dead) return;
    A.impact(snd === 'bullet' ? 'shot' : snd === 'kick' ? 'kick' : snd === 'slap' ? 'klap' : snd === 'punch' ? 'slag' : snd === 'fire' ? 'burn' : src === 'car' ? 'run' : src === 'boom' ? 'burn' : 'slag', e, { kill: e.hp - dmg <= 0 });   // geluid + stem (man/vrouw) per soort klap; bij een dodelijke klap een laatste kreun + lichaam dat neerkomt
    if (e.chill > 0) { e.chill = 0; e.sleeping = false; }
    e.hp -= dmg; e.hitT = 0.15; e.hitIn = 0; e.atkT = 0;   // wie geraakt wordt, mist zijn eigen klap
    if (e.junk && e.hp > 0 && Math.random() < 0.4) GT.bark(e, pick(GT.TXT.junkHit), 2.4);
    if (e.state === 'sit' && e.hp > 0) { e.state = 'flee'; e.t = 6; e.fx = S.p.x; e.fy = S.p.y; e.smk = 0; }
    if (kx || ky) moveEnt(e, kx * 0.2, ky * 0.2, 0.2, 4);
    if (e.hp <= 0) {
      e.dead = true; e.state = 'dead'; e.t = 0; S.stats.kills += src === 'p' || src === 'car' || src === 'boom' ? 1 : 0;
      GT.puff(e.x, e.y - 8, '#ffe060', 6, 70, 0.5, 1); GT.puff(e.x, e.y - 8, '#fff', 4, 50, 0.4, 1);
      if (e.kind === 'civ' || e.kind === 'thug') S.pickups.push({ x: e.x, y: e.y, kind: 'cash', val: GT.irand(5, 60), t: 0 });
      GT.dropWeapon(e);
      if (e.kind === 'cop' || e.kind === 'me') { if (Math.random() < 0.5) S.pickups.push({ x: e.x, y: e.y, kind: 'armor', t: 0 }); if (src === 'p') GT.crime('killcop', e.x, e.y, e); }
      else if (src === 'p' && !e.hostile) GT.crime('kill', e.x, e.y, e);
      if (Math.random() < 0.1 && e.kind === 'civ') S.pickups.push({ x: e.x + 4, y: e.y, kind: 'heart', t: 0 });
      if (e.mission && GT.missions) GT.missions.onKill(e);
      return;
    }
    if (src === 'p' || src === 'car') {
      if (e.kind === 'civ') { if (Math.random() < 0.3) { e.state = 'fight'; e.hostile = true; GT.bark(e, pick(GT.TXT.barkHit), 2); } else { e.state = 'flee'; e.t = 5; e.fx = S.p.x; e.fy = S.p.y; GT.bark(e, pick(GT.TXT.barkFlee), 2); } }
      else if (e.kind === 'thug' || e.kind === 'security') e.state = 'fight';
    }
    if (src === 'p' && (e.kind === 'civ')) { for (const o of S.peds) if (o !== e && o.kind === 'civ' && !o.dead && dist(o.x, o.y, e.x, e.y) < 70 && o.state !== 'flee') { o.state = 'flee'; o.t = 4; o.fx = e.x; o.fy = e.y; } }
  };

  /* ---------- poppetjes zijn massief: voor elkaar en voor de speler; en ze lopen om elkaar heen ---------- */
  const PED_R = 3.6, PLR_R = 4.5;
  function pedSolid(e) { return !e.dead && !e.inCar && !e.rm; }
  function stepFree(e, nx, ny, r) { if (!blockedC(nx, ny, r)) { e.x = nx; e.y = ny; return true; } return false; }
  function pedSeparate() {
    const P = S.p, ps = S.peds, onFoot = !P.car && GT.airZ(P) < 6;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i]; if (!pedSolid(a)) continue;
      if (onFoot && !a.crab && !a.earBy) {   // speler tegen poppetje: de speler wordt het meest tegengehouden, het poppetje wordt een beetje opzij geduwd
        const dx = a.x - P.x, dy = a.y - P.y, mn = PED_R + PLR_R;
        if (Math.abs(dx) < mn && Math.abs(dy) < mn) {
          const d = Math.hypot(dx, dy) || 0.01;
          if (d < mn) {
            const nx = dx / d, ny = dy / d, ov = mn - d;
            const aOK = stepFree(a, a.x + nx * ov * 0.3, a.y + ny * ov * 0.3, 3.6);
            stepFree(P, P.x - nx * ov * (aOK ? 0.7 : 1), P.y - ny * ov * (aOK ? 0.7 : 1), PLR_R) || stepFree(P, P.x - nx * ov * 0.5, P.y, PLR_R) || stepFree(P, P.x, P.y - ny * ov * 0.5, PLR_R);
            a.ppT = 0.4;
          }
        }
      }
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j]; if (!pedSolid(b)) continue;
        const dx = b.x - a.x, dy = b.y - a.y, mn = PED_R * 2;
        if (Math.abs(dx) >= mn || Math.abs(dy) >= mn) continue;
        const d = Math.hypot(dx, dy) || 0.01; if (d >= mn) continue;
        const nx = dx / d, ny = dy / d, ov = (mn - d) * 0.5;
        const bOK = stepFree(b, b.x + nx * ov, b.y + ny * ov, 3.6), aOK = stepFree(a, a.x - nx * ov, a.y - ny * ov, 3.6);
        if (!bOK && aOK) stepFree(a, a.x - nx * ov, a.y - ny * ov, 3.6); else if (!aOK && bOK) stepFree(b, b.x + nx * ov, b.y + ny * ov, 3.6);
        a.ppT = b.ppT = 0.4;
      }
    }
  }
  GT.pedSeparate = pedSeparate;
  /* iets of iemand vlak voor me? geeft de kant waarlangs ik ze kan omlopen (+1 / -1), of 0 */
  function pedAhead(e, vx, vy) {
    const P = S.p; let best = 0, bf = 99;
    const chk = (ox, oy, rr) => {
      const rx = ox - e.x, ry = oy - e.y, f = rx * vx + ry * vy;
      if (f <= 0 || f > 14 + rr) return;
      const cr = rx * vy - ry * vx;           // < 0: links van mij (in schermrichting), > 0: rechts
      if (Math.abs(cr) < PED_R + rr + 1.5 && f < bf) { bf = f; best = cr > 0 ? -1 : 1; if (Math.abs(cr) < 0.8) best = e.id % 2 ? 1 : -1; }
    };
    for (const o of S.peds) { if (o === e || !pedSolid(o)) continue; if (Math.abs(o.x - e.x) > 30 || Math.abs(o.y - e.y) > 30) continue; chk(o.x, o.y, PED_R); }
    if (!P.car) chk(P.x, P.y, PLR_R);
    return best;
  }
  /* richting (vx,vy) draaien om obstakels (poppetjes) heen; onthoudt de gekozen kant even zodat ze niet heen en weer wiebelen */
  function pedSteer(e, vx, vy, dt) {
    if (e.sideT > 0) e.sideT -= dt;
    const side = pedAhead(e, vx, vy);
    if (side) { e.side = side; e.sideT = 0.7; }
    if (e.sideT > 0 && e.side) {
      const a = e.side * (e.stkLvl > 1 ? 1.45 : 0.95), c = Math.cos(a), sn = Math.sin(a);
      const nx = vx * c - vy * sn, ny = vx * sn + vy * c;
      // niet de muur in sturen
      if (!blockedC(e.x + nx * 7, e.y + ny * 7, 3.6)) return [nx, ny];
      const a2 = -a, c2 = Math.cos(a2), s2 = Math.sin(a2), mx = vx * c2 - vy * s2, my = vx * s2 + vy * c2;
      if (!blockedC(e.x + mx * 7, e.y + my * 7, 3.6)) { e.side = -e.side; return [mx, my]; }
    }
    return [vx, vy];
  }
  /* een poppetje slaat of schopt: de animatie loopt (e.atkT) en de schade landt na e.hitIn */
  function npcStrike(e, dx, dy, dmg) {
    const kk = ['pr', 'pl', 'pr', 'k1'][(Math.random() * 4) | 0];
    e.atkK = kk; e.atkDur = kk === 'k1' ? 0.42 : 0.34; e.atkT = e.atkDur; e.hitIn = kk === 'k1' ? 0.17 : 0.1; e.hitDmg = dmg; e.atkAng = Math.atan2(dy, dx);
  }
  function updatePed(e, dt) {
    const p = S.p, pp = pos();
    if (e.dead) { if (!e.towBy) e.t += dt; if (e.t > 12) e.rm = true; return; }
    e.hitT = Math.max(0, e.hitT - dt); e.cd = Math.max(0, e.cd - dt);
    if (e.atkT > 0) e.atkT -= dt;
    if (e.hitIn > 0) {   // de klap/trap van een poppetje landt halverwege zijn animatie, alleen als jij er dan nog binnen bereik staat
      e.hitIn -= dt;
      if (e.hitIn <= 0 && !e.dead) { if (!p.car && dist(e.x, e.y, p.x, p.y) < 15 && !(GT.airZ(p) > 4)) { GT.hurtPlayer(e.hitDmg || 5, 'melee', e.atkK === 'pl' ? 'klap' : e.atkK === 'k1' ? 'kick' : 'slag'); } }
    }
    if (e.bark) { e.bark.t -= dt; if (e.bark.t <= 0) e.bark = null; }
    if (e.crab) { if (S.p.crab === e.crab) return; e.crab = null; e.poseAng = null; }   // in de Boston crab: vast
    if (e.earBy) { if (S.p.ear === e.earBy) return; e.earBy = null; e.poseAng = null; }   // aan zijn oren getrokken: vast
    if (e.towBy) { if (e.towBy.tow && e.towBy.tow.car === e) return; e.towBy = null; e.poseAng = null; }   // vastgebonden aan de tractor: de tractor bepaalt waar hij ligt
    if (e.kickT > 0) { e.kickT -= dt; if (e.kv) { const k = Math.max(0, e.kickT / 0.6); moveEnt(e, e.kv[0] * k, e.kv[1] * k, dt, 3.6); } }
    if (e.stunT > 0) { e.stunT -= dt; if (e.stunT <= 0 && e._kp) { e._kp = false; e.poseAng = null; e.kickT = 0; } return; }
    if (e.chill > 0 && GT.extras.chillTick(e, dt)) return;
    if (e.burnT > 0) { GT.extras.burnTick(e, dt); if (e.dead) return; if (e.state !== 'fight' && e.kind !== 'cop') { const a = (e.id * 1.7 + S.time * 6); const hit = moveEnt(e, Math.cos(a) * 80, Math.sin(a) * 80, dt, 4); e.anim += dt * 14; e.dir = dirOf(Math.cos(a), Math.sin(a)); return; } }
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
    if (e.state === 'fight' && e.weapon === 'klapper') {   // Berookte Edwin: houdt afstand, blaast rook, slaat alleen als je heel dichtbij komt
      e.blowT = Math.max(0, (e.blowT || 0) - dt);
      if (d > 46) { spd = e.spd; vx = dx / d; vy = dy / d; } else if (d < 26) { spd = e.spd * 0.8; vx = -dx / d; vy = -dy / d; }
      if (e.cd <= 0 && d < 86) { e.cd = 2.4; GT.extras.edwinBlow(e); if (Math.random() < 0.6) GT.bark(e, pick(GT.TXT.edwinBark), 2.8); }
      if (d < 13 && !p.car && e.cd < 1.2 && !(e.atkT > 0) && !(GT.airZ(p) > 4)) { npcStrike(e, dx, dy, 4); e.cd = Math.max(e.cd, 1.2); }
    } else if (e.state === 'fight') {
      const ranged = e.weapon === 'pistol';
      const stop = ranged ? 90 : 9.5;
      if (d > stop) { spd = ranged ? 52 : 74; vx = dx / d; vy = dy / d; }
      if (ranged) {
        if (d < 200 && e.cd <= 0) {
          e.cd = 1.1; const a = Math.atan2(pp.y - 8 - (e.y - 8), pp.x - e.x) + (Math.random() - 0.5) * 0.3;
          S.bullets.push({ x: e.x, y: e.y - 8, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, dmg: 5, own: 'e', life: 0.9 }); A.sfx('shot', { x: e.x, y: e.y });
        }
      } else if (d < 13 && e.cd <= 0 && !(e.atkT > 0) && !p.car && !(GT.airZ(p) > 4)) { e.cd = 0.95; npcStrike(e, dx, dy, e.kind === 'thug' ? 5 : 6); }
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
      }
    }
    if (spd > 0) {
      const st = pedSteer(e, vx, vy, dt); vx = st[0]; vy = st[1];
      const ox = e.x, oy = e.y;
      const hit = moveEnt(e, vx * spd, vy * spd, dt, 4);
      e.anim += dt * (spd > 50 ? 12 : 7); e.dir = dirOf(vx, vy);
      if (hit && e.state === 'walk') e.t = 0;
      // vast? (nauwelijks vooruitgekomen): na ~1 s om het obstakel heen sturen, na ~3 s een heel andere kant op
      const mv = Math.hypot(e.x - ox, e.y - oy);
      if (mv < spd * dt * 0.35) e.stk = (e.stk || 0) + dt; else e.stk = Math.max(0, (e.stk || 0) - dt * 1.5);
      if (e.stk > 0.9 && !(e.stkLvl >= 1)) { e.stkLvl = 1; e.side = (Math.random() < 0.5 ? 1 : -1); e.sideT = 1.4; if (e.state === 'walk') e.t = Math.min(e.t, 0.3); }
      if (e.stk > 3) {
        e.stk = 0; e.stkLvl = 2; e.side = -(e.side || 1); e.sideT = 2.2;
        if (e.state === 'walk' || e.state === 'idle') { e.vx = -e.vx; e.vy = -e.vy; e.t = rand(1.5, 3); }
        else if (e.state === 'flee') { e.fx = e.x + (Math.random() - 0.5) * 120; e.fy = e.y + (Math.random() - 0.5) * 120; }
      }
      if (e.stk === 0) e.stkLvl = 0;
    } else { e.anim = 0; e.stk = Math.max(0, (e.stk || 0) - dt); }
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
            b.life = 0; GT.hurtPed(e, b.dmg, 'p', b.vx * 0.3, b.vy * 0.3, 'bullet'); GT.puff(b.x, b.y, '#ffe060', 3, 50, 0.3, 1);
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
      k.t = (k.t || 0) + dt; if (k.life && k.t > k.life) { k.rm = true; return; }
      if (dist(P.x, P.y, k.x, k.y) < (S.p.car ? 16 : 11)) {
        if (k.kind === 'cash') { GT.addMoney(k.val); k.rm = true; }
        else if (k.kind === 'heart') { S.p.hp = Math.min(100, S.p.hp + 30); A.sfx('pickup'); GT.floatText(k.x, k.y - 10, '+30 HP', '#ff8a8a'); k.rm = true; }
        else if (k.kind === 'armor') { S.p.armor = Math.min(100, S.p.armor + 50); A.sfx('pickup'); GT.floatText(k.x, k.y - 10, 'PANTSER', '#8ab8ff'); k.rm = true; }
        else if (k.kind === 'gold') {
          S.collected[S.city].push(k.cid); k.rm = true; A.sfx('gold');
          const n = S.collected[S.city].length; GT.addMoney(100 + n * 20, true); GT.floatText(k.x, k.y - 14, 'DÖNER ' + n + '/10', '#ffe070');
          toast('Vergeelde dürüm döner ' + n + '/10 in ' + S.M.name + ' opgepeuzeld. Hij was al weken oud. +$' + (100 + n * 20), 2600);
          if (n >= 10 && !S.bonus[S.city]) { S.bonus[S.city] = true; GT.addMoney(1000, true); toast('Alle vergeelde dürüm döners in ' + S.M.name + ' gevonden! Je maag is een kerkhof. +$1000 en eeuwige roem.', 5000); A.sfx('win');
            if (!S.wep.durum) { S.wep.durum = 1; S.cur = 'durum'; setTimeout(() => toast('NIEUW WAPEN: Vergeelde Dürüm Döner! Een bewaard exemplaar, keihard geworden. Zwaait als een knuppel. Niet te koop, alleen hiervoor. Wissel met de wapenknop.', 6500), 5200); } }
        } else if (k.kind === 'tape') { k.rm = true; GT.radio.unlock(k.tid);
        } else if (k.kind === 'hoed') { k.rm = true; A.sfx('pickup'); GT.missions && GT.missions.onCollect(k); }
        else if (k.w) {   // een weapon die iemand liet vallen
          const wd = WEAPONS[k.w], had = !!S.wep[k.w];
          S.wep[k.w] = 1; S.ammo[k.w] = Math.min(wd.max || 99, (S.ammo[k.w] || 0) + (k.n || 5)); if (!had) S.cur = k.w;
          k.rm = true; A.sfx('pickup'); GT.floatText(k.x, k.y - 12, wd.n.toUpperCase() + ' +' + (k.n || 5), '#bfe0ff');
          if (k.rpgSpot) { S.rpgFound = true; toast('Een BAZOOKA! Achter een fabriek in Tilly. Wie laat dat nou slingeren? Gebruik hem op auto\'s. Of op niks. Hij is vooral luid.', 5200); A.sfx('win'); GT.save && GT.save(); }
          else toast((had ? 'Extra munitie: ' : 'Je raapt op: ') + wd.n + ' (+' + (k.n || 5) + ')', 1800);
        }
        else if (k.kind === 'ammo') { S.cur !== 'fist' && !WEAPONS[S.cur].melee && (S.ammo[S.cur] = Math.min(WEAPONS[S.cur].max || 99, (S.ammo[S.cur] || 0) + (S.cur === 'rpg' ? 2 : 20))); k.rm = true; A.sfx('pickup'); }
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
    let wantC = (GT.dbgTraffic || 8) - traf; tries = 0;   // dbgTraffic: alleen voor testen
    while (wantC > 0 && tries++ < 80) {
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
          if (c) { c.driver = 'cop'; c.ai = { mode: 'chase', t: 0 }; c.col = GT.CARS[type].cols[0]; c.siren = true; c.sp = 70; const a0 = c.ang; c.ang = Math.atan2(P.y - c.y, P.x - c.x); if (!GT.carFree(type, c.x, c.y, c.ang, c, 0.3)) c.ang = a0; }
        }
        if (S.wanted >= 5 && S.cars.filter((c) => c.type === 'copHover' && !c.wreck).length < 2) { // bij 5 sterren komen er politie-hovercrafts
          for (let i = 0; i < 12; i++) {
            const aa = Math.random() * 6.283, dd = rand(260, 380), x = P.x + Math.cos(aa) * dd, y = P.y + Math.sin(aa) * dd;
            if (hoverSolid(x, y) || S.cars.some((o) => dist(o.x, o.y, x, y) < 40) || !GT.carFree('copHover', x, y, Math.atan2(P.y - y, P.x - x), null, 2)) continue;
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
    zonePrep();
    S.cars.forEach((c) => { if (c.driver !== 'player') updateCar(c, dt); });
    resolveCars(dt);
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
      zonePrep();
      S.cars.forEach((c) => updateCar(c, dt));
      resolveCars(dt);
      S.peds.forEach((e) => updatePed(e, dt));
      pedSeparate();
      carSupport();
      updateBullets(dt);
      updateRockets(dt); updatePickups(dt); copLogic(dt);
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
    if (GT.gfx3d && GT.r3d && GT.r3d.tpUpdate) GT.r3d.tpUpdate(dt);   // third-person: camerahoek (en daarmee de besturing) volgt je kijkrichting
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
      if (S.wanted <= 1) { S.wanted = 0; S.heat = 0; }   // bij 2 sterren of meer neem je de politie mee: pas bij 1 ster ben je ze kwijt
      if (S.mission && S.mission.cars) S.mission.cars = [];
      GT.loadCity(to, how, how === 'road' ? Object.assign({ from }, car ? { car } : { from }) : null);
      S.p.hp = hp; S.p.armor = armor; S.state = 'play';
      if (how === 'road' && S.p.car) { const ANG = { 'tilly>kets': Math.PI / 2, 'kets>tilly': -Math.PI / 2, 'eindje>tilly': Math.PI, 'tilly>eindje': 0 }; S.p.car.ang = ANG[from + '>' + to] || 0; GT.carEvict(S.p.car); S.cars = S.cars.filter((o) => !o.rm); }
      GT.ui.toast('Welkom in ' + S.M.name + '!', 2500);
    });
  };
})();
