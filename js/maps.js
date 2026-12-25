/* GTArge - kaartgenerator: De Kets, Tilly, Eindje */
(function () {
  'use strict';
  const GT = window.GT, S = GT.spr, T = 16;
  const TL = (GT.TL = { GRASS: 0, ROAD: 1, WALK: 2, SAND: 3, WATER: 4, BRICK: 5, ASPH: 6 });

  /* bouwplannen per stad. fill[rij][kolom], pois = gebouwen die tegen de onderkant van een blok staan */
  const CITIES = (GT.CITIES = {
    kets: {
      name: 'De Kets', w: 96, h: 72, seed: 101, vr: [20, 48, 74], hr: [14, 38, 58], theme: 'suburb',
      fill: [['houses', 'houses', 'houses', 'sand'], ['houses', 'houses', 'houses', 'sand'], ['park', 'houses', 'houses', 'sand'], ['parking', 'houses', 'houses', 'sand']],
      exits: [{ side: 'n', road: 1, to: 'tilly', label: 'TILLY' }],
      arrive: { tilly: [48, 3], start: null },
      pois: [
        { id: 'home', blk: [0, 1], dx: 6, w: 6, h: 5, kind: 'house', wall: '#ecdcb6', roof: '#a85a3a', doorCol: '#2f6d9b', shutters: '#3a7a5a' },
        { id: 'frietkot', blk: [1, 1], dx: 3, w: 5, h: 4, kind: 'shop', sign: 'GEKKE AHMET', signCol: '#ffd23f', awning: '#e8403a', wall: '#f2d9a0', roof: '#c0392b' },
        { id: 'kapper', blk: [1, 1], dx: 12, w: 5, h: 4, kind: 'shop', sign: 'KAPSALON KARIN', signCol: '#ff8ad8', awning: '#c050a0', wall: '#f0e0f0', roof: '#8a5a8a' },
        { id: 'gym', blk: [1, 2], dx: 2, w: 6, h: 5, kind: 'shop', sign: 'SPIERBAL GYM', signCol: '#6fb4ff', awning: '#3a6ad0', wall: '#d8dce4', roof: '#6a7078' },
        { id: 'wapens', blk: [1, 2], dx: 12, w: 5, h: 4, kind: 'shop', sign: 'AMMU-PIET', signCol: '#ff6a4a', awning: '#333', wall: '#7a7f88', roof: '#4a4f58' },
        { id: 'crackschuur', blk: [1, 2], dx: 19, w: 6, h: 5, kind: 'shop', sign: 'DE CRACKSCHUUR', signCol: '#9dff6a', awning: '#2f7a3a', wall: '#a8432e', roof: '#4a3a3a' },
        { id: 'kleren', blk: [2, 2], dx: 3, w: 5, h: 4, kind: 'shop', sign: 'KLEDING KEES', signCol: '#7fffd4', awning: '#2aa88a', wall: '#e0ece4', roof: '#6a8a78' },
        { id: 'casino', blk: [2, 2], dx: 11, w: 6, h: 4, kind: 'shop', sign: 'KANSINO', signCol: '#ff4a8a', awning: '#8a1a5a', wall: '#3a2a4a', roof: '#2a1a3a' },
        { id: 'station', blk: [2, 1], dx: 6, w: 7, h: 4, kind: 'shop', sign: 'STATION', signCol: '#ffffff', awning: '#2f5bd8', wall: '#f0d040', roof: '#6a7078', glassDoor: true },
        { id: 'police', blk: [0, 0], dx: 3, w: 9, h: 5, kind: 'flat', sign: 'POLITIE', signCol: '#8fb8ff', emblem: 'stripe', wall: '#e8ecf4', roof: '#7a8494', glassDoor: true },
        { id: 'hospital', blk: [1, 0], dx: 3, w: 10, h: 6, kind: 'tall', sign: 'ZIEKENHUIS', signCol: '#ff8a8a', emblem: 'cross', wall: '#f4f6f8', roof: '#c4cad2', glassDoor: true },
        { id: 'spray', blk: [2, 0], dx: 3, w: 7, h: 4, kind: 'shop', sign: 'SPUIT EN ZO', signCol: '#ffd23f', awning: '#555', wall: '#c8d0d8', roof: '#8a9098' },
        { id: 'garagebox', blk: [0, 1], dx: 13, w: 4, h: 3, kind: 'shop', garage: true, door: false, sign: 'GARAGE', signCol: '#ffd23f', wall: '#8d98a8', roof: '#3a3f4c' },
        { id: 'gerrie', blk: [1, 1], dx: 3, top: 3, w: 6, h: 5, kind: 'house', wall: '#d8e4ec', roof: '#5a5f6a', doorCol: '#6a4a2a', shutters: '#9a4a4a' },
      ],
      free: { park: [9, 48], zand: [84, 32], garage: [9, 66], ijsco: [48, 22], hangplek: [8, 47] },
      signs: [{ k: 'town', at: [50, 4], items: [{ t: 'DE KETS' }] }, { k: 'dir', at: [46, 16], items: [{ t: 'TILLY', a: 'u' }, { t: 'EINDJE', a: 'u' }] }, { k: 'dir', at: [72, 40], items: [{ t: 'TILLY', a: 'u' }, { t: 'EINDJE', a: 'u' }] }, { k: 'dir', at: [18, 60], items: [{ t: 'TILLY', a: 'u' }] }], townRand: { t: 'DE KETS', n: 2 },
      lanes: [{ k: 'road', w: 34, c: [[74, 4], [80, 5], [86, 7], [89, 10], [84, 14]] }, { k: 'road', w: 34, c: [[74, 46], [80, 45], [86, 47], [90, 51], [86, 55], [80, 58]] }, { k: 'path', w: 14, c: [[1, 53], [5, 51], [9, 53], [13, 51], [17, 53]] }],
      home: 'home',
    },
    tilly: {
      name: 'Tilly', w: 96, h: 72, seed: 202, vr: [20, 48, 76], hr: [14, 36, 58], theme: 'city',
      water: [{ x0: 0, y0: 24, x1: 95, y1: 27 }],
      fill: [['apts', 'apts', 'apts', 'apts'], ['apts', 'apts', 'apts', 'apts'], ['fact', 'plaza', 'apts', 'apts'], ['fact', 'apts', 'park', 'apts']],
      exits: [{ side: 's', road: 1, to: 'kets', label: 'DE KETS' }, { side: 'e', road: 1, to: 'eindje', label: 'EINDJE', hr: true }],
      arrive: { kets: [48, 68], eindje: [93, 36] },
      pois: [
        { id: 'station', blk: [0, 1], dx: 3, w: 8, h: 4, kind: 'shop', sign: 'STATION TILLY', signCol: '#ffffff', awning: '#2f5bd8', wall: '#f0d040', roof: '#6a7078', glassDoor: true },
        { id: 'garagebox', blk: [0, 1], dx: 13, w: 4, h: 3, kind: 'shop', garage: true, door: false, sign: 'GARAGE', signCol: '#ffd23f', wall: '#8d98a8', roof: '#3a3f4c' },
        { id: 'theater', blk: [1, 1], dx: 3, w: 10, h: 5, kind: 'flat', sign: 'SCHOUWBURG', signCol: '#ffd23f', emblem: 'flag', wall: '#b83a4a', roof: '#6a2a3a', glassDoor: true },
        { id: 'frietkot', blk: [1, 1], dx: 15, w: 5, h: 4, kind: 'shop', sign: 'DE NEEF VAN GEKKE AHMET', signCol: '#ffd23f', awning: '#e8403a', wall: '#f2d9a0', roof: '#c0392b' },
        { id: 'casino', blk: [2, 1], dx: 4, w: 7, h: 4, kind: 'shop', sign: 'CASINO KRUIK', signCol: '#ff4a8a', awning: '#8a1a5a', wall: '#3a2a4a', roof: '#2a1a3a' },
        { id: 'kapper', blk: [2, 1], dx: 14, w: 5, h: 4, kind: 'shop', sign: 'SNIP EN SNAP', signCol: '#ff8ad8', awning: '#c050a0', wall: '#f0e0f0', roof: '#8a5a8a' },
        { id: 'gym', blk: [1, 2], dx: 3, w: 6, h: 5, kind: 'shop', sign: 'IJZERSTAD GYM', signCol: '#6fb4ff', awning: '#3a6ad0', wall: '#d8dce4', roof: '#6a7078' },
        { id: 'wapens', blk: [1, 2], dx: 12, w: 5, h: 4, kind: 'shop', sign: 'AMMU-PIET 2', signCol: '#ff6a4a', awning: '#333', wall: '#7a7f88', roof: '#4a4f58' },
        { id: 'crackschuur', blk: [1, 2], dx: 19, w: 6, h: 5, kind: 'shop', sign: 'DE CRACKSCHUUR', signCol: '#9dff6a', awning: '#2f7a3a', wall: '#a8432e', roof: '#4a3a3a' },
        { id: 'kleren', blk: [2, 2], dx: 4, w: 5, h: 4, kind: 'shop', sign: 'KLEDING KEES', signCol: '#7fffd4', awning: '#2aa88a', wall: '#e0ece4', roof: '#6a8a78' },
        { id: 'police', blk: [0, 0], dx: 4, w: 9, h: 5, kind: 'flat', sign: 'POLITIE', signCol: '#8fb8ff', emblem: 'stripe', wall: '#e8ecf4', roof: '#7a8494', glassDoor: true },
        { id: 'spray', blk: [1, 0], dx: 3, w: 7, h: 4, kind: 'shop', sign: 'SPUIT EN ZO', signCol: '#ffd23f', awning: '#555', wall: '#c8d0d8', roof: '#8a9098' },
        { id: 'hospital', blk: [2, 0], dx: 3, w: 10, h: 6, kind: 'tall', sign: 'ZIEKENHUIS', signCol: '#ff8a8a', emblem: 'cross', wall: '#f4f6f8', roof: '#c4cad2', glassDoor: true },
      ],
      free: { plein: [36, 47], kade: [48, 29], fabriek: [8, 46], bus: [48, 20] },
      signs: [{ k: 'town', at: [91, 34], items: [{ t: 'TILLY' }] }, { k: 'town', at: [50, 66], items: [{ t: 'TILLY' }] }, { k: 'dir', at: [46, 60], items: [{ t: 'DE KETS', a: 'd' }] }, { k: 'dir', at: [74, 38], items: [{ t: 'EINDJE', a: 'r' }] }, { k: 'dir', at: [18, 38], items: [{ t: 'EINDJE', a: 'r' }, { t: 'DE KETS', a: 'd' }] }], townRand: { t: 'TILLY', n: 2 },
      lanes: [{ k: 'road', w: 34, c: [[48, 64], [54, 67], [60, 64], [66, 68], [72, 65], [76, 66]] }],
      home: 'station',
    },
    eindje: {
      name: 'Eindje', w: 96, h: 72, seed: 303, vr: [16, 44, 72], hr: [14, 38, 60], theme: 'modern',
      fill: [['offices', 'offices', 'offices', 'offices'], ['offices', 'offices', 'stadium', 'offices'], ['parking', 'offices', 'parking', 'park'], ['offices', 'park', 'offices', 'parking']],
      exits: [{ side: 'w', road: 1, to: 'tilly', label: 'TILLY', hr: true }],
      arrive: { tilly: [3, 38] },
      pois: [
        { id: 'station', blk: [0, 1], dx: 3, w: 8, h: 4, kind: 'shop', sign: 'STATION EINDJE', signCol: '#ffffff', awning: '#2f5bd8', wall: '#f0d040', roof: '#6a7078', glassDoor: true },
        { id: 'garagebox', blk: [1, 1], dx: 12, w: 3, h: 3, kind: 'shop', garage: true, door: false, sign: 'GARAGE', signCol: '#ffd23f', wall: '#8d98a8', roof: '#3a3f4c' },
        { id: 'stadion', blk: [2, 1], dx: 3, w: 16, h: 8, kind: 'flat', roofType: 'oval', sign: 'STADION', signCol: '#ff6a6a', wall: '#aab4c0', roof: '#6a7078', glassDoor: true },
        { id: 'gemeentehuis', blk: [1, 0], dx: 5, w: 12, h: 6, kind: 'house', sign: 'GEMEENTEHUIS', signCol: '#ffd23f', emblem: 'flag', wall: '#e8dcc0', roof: '#5a5f78', chimney: false, glassDoor: true, doorCol: '#2a2a40' },
        { id: 'club', blk: [1, 1], dx: 4, w: 7, h: 4, kind: 'shop', sign: 'CLUB NEON', signCol: '#ff4aff', awning: '#6a1a8a', wall: '#2a1a4a', roof: '#1a1030' },
        { id: 'frietkot', blk: [1, 1], dx: 15, w: 5, h: 4, kind: 'shop', sign: 'GEKKE AHMET 040', signCol: '#ffd23f', awning: '#e8403a', wall: '#f2d9a0', roof: '#c0392b' },
        { id: 'kapper', blk: [3, 1], dx: 2, w: 5, h: 4, kind: 'shop', sign: 'KNIP KLUB', signCol: '#ff8ad8', awning: '#c050a0', wall: '#f0e0f0', roof: '#8a5a8a' },
        { id: 'casino', blk: [3, 1], dx: 9, w: 7, h: 4, kind: 'shop', sign: 'LICHT CASINO', signCol: '#ffe34a', awning: '#8a6a1a', wall: '#3a3a4a', roof: '#2a2a3a' },
        { id: 'gym', blk: [1, 2], dx: 3, w: 6, h: 5, kind: 'shop', sign: 'LICHTSTAD GYM', signCol: '#6fb4ff', awning: '#3a6ad0', wall: '#d8dce4', roof: '#6a7078' },
        { id: 'wapens', blk: [1, 2], dx: 13, w: 5, h: 4, kind: 'shop', sign: 'AMMU-PIET 3', signCol: '#ff6a4a', awning: '#333', wall: '#7a7f88', roof: '#4a4f58' },
        { id: 'crackschuur', blk: [1, 2], dx: 20, w: 6, h: 5, kind: 'shop', sign: 'DE CRACKSCHUUR', signCol: '#9dff6a', awning: '#2f7a3a', wall: '#a8432e', roof: '#4a3a3a' },
        { id: 'kleren', blk: [3, 2], dx: 3, w: 5, h: 4, kind: 'shop', sign: 'KLEDING KEES', signCol: '#7fffd4', awning: '#2aa88a', wall: '#e0ece4', roof: '#6a8a78' },
        { id: 'police', blk: [0, 0], dx: 3, w: 8, h: 5, kind: 'flat', sign: 'POLITIE', signCol: '#8fb8ff', emblem: 'stripe', wall: '#e8ecf4', roof: '#7a8494', glassDoor: true },
        { id: 'hospital', blk: [2, 0], dx: 3, w: 10, h: 6, kind: 'tall', sign: 'ZIEKENHUIS', signCol: '#ff8a8a', emblem: 'cross', wall: '#f4f6f8', roof: '#c4cad2', glassDoor: true },
        { id: 'spray', blk: [3, 0], dx: 3, w: 7, h: 4, kind: 'shop', sign: 'SPUIT EN ZO', signCol: '#ffd23f', awning: '#555', wall: '#c8d0d8', roof: '#8a9098' },
      ],
      free: { plein: [30, 48], campus: [88, 48], steeg: [10, 50] },
      signs: [{ k: 'town', at: [5, 40], items: [{ t: 'EINDJE' }] }, { k: 'dir', at: [14, 40], items: [{ t: 'TILLY', a: 'l' }, { t: 'DE KETS', a: 'l' }] }, { k: 'dir', at: [42, 16], items: [{ t: 'TILLY', a: 'l' }] }, { k: 'dir', at: [70, 62], items: [{ t: 'TILLY', a: 'l' }] }], townRand: { t: 'EINDJE', n: 2 },
      lanes: [{ k: 'road', w: 34, c: [[16, 66], [22, 64], [28, 68], [34, 64], [40, 67], [44, 66]] }, { k: 'road', w: 34, c: [[44, 42], [50, 44], [56, 48], [62, 50], [67, 55], [72, 57]] }, { k: 'path', w: 14, c: [[75, 44], [80, 46], [84, 43], [90, 44], [93, 47]] }],
      home: 'station',
    },
  });

  /* Catmull-Rom: stuurpunten (px) -> dichte polyline */
  GT.laneSample = function (P) {
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], n = Math.max(6, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 4));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    out.push(P[P.length - 1]); return out;
  };
  /* tekent de bochtige wegen/paden vloeiend op de grondtextuur (sc = texels per wereld-pixel); het rasterwegennet blijft ongemoeid */
  GT.paintLanes = function (g, M, sc, hiQ) {
    const C = M.C, rnd = GT.seeded(C.seed + 5);
    (M.lanes || []).forEach((L) => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      L.pts.forEach((q) => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
      const m = L.w + 10; x0 = Math.floor(x0 - m); y0 = Math.floor(y0 - m); x1 = Math.ceil(x1 + m); y1 = Math.ceil(y1 + m);
      const cw = Math.round((x1 - x0) * sc), ch = Math.round((y1 - y0) * sc), cc = document.createElement('canvas'); cc.width = cw; cc.height = ch;
      const q = cc.getContext('2d'); q.scale(sc, sc); q.translate(-x0, -y0); q.lineJoin = 'round';
      const trace = () => { q.beginPath(); L.pts.forEach((p, i) => (i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]))); };
      const road = L.k === 'road', edge = road ? '#8a8696' : '#a8946c', fill = road ? (hiQ ? '#4f4a58' : '#58535f') : '#d2bf96';
      q.lineCap = 'butt'; trace(); q.strokeStyle = edge; q.lineWidth = L.w + 3; q.stroke();
      trace(); q.strokeStyle = road ? '#3a3642' : '#bba682'; q.lineWidth = L.w + 1; q.stroke();
      trace(); q.strokeStyle = fill; q.lineWidth = L.w - 1; q.stroke();
      const sp = road ? ['#47424f', '#625d6a', '#3e3a46'] : ['#bba682', '#e4d6b2', '#c4af88'];
      for (let i = 0; i < L.pts.length; i += 2) for (let k = 0; k < 3; k++) { const p = L.pts[i], a = rnd() * 6.283, d = (rnd() - 0.5) * (L.w - 4); q.fillStyle = sp[(rnd() * sp.length) | 0]; q.fillRect(p[0] + Math.cos(a + 1.57) * d, p[1] + Math.sin(a + 1.57) * d, 1 + (rnd() > 0.7 ? 1 : 0), 1); }
      if (road) { trace(); q.setLineDash([9, 9]); q.strokeStyle = '#ecc83e'; q.lineWidth = 2; q.stroke(); q.setLineDash([]); }
      // het rasterwegennet houdt zijn eigen asfalt: daar de bocht weggummen
      q.globalCompositeOperation = 'destination-out';
      C.vr.forEach((c) => q.fillRect((c - 1) * T, 0, 3 * T, M.ph));
      C.hr.forEach((c) => q.fillRect(0, (c - 1) * T, M.pw, 3 * T));
      g.drawImage(cc, 0, 0, cw, ch, x0 * sc, y0 * sc, cw, ch);
    });
  };

  GT.buildMap = function (id) {
    const C = CITIES[id], w = C.w, h = C.h, rnd = GT.seeded(C.seed);
    const tiles = new Uint8Array(w * h), solid = new Uint8Array(w * h), occ = new Uint8Array(w * h), roadC = new Uint8Array(w * h);
    const M = { id, name: C.name, w, h, tiles, solid, roadC, cv: new Uint8Array(w * h), under: new Uint8Array(w * h), lanes: [], statics: [], pois: {}, blds: [], exits: [], parked: [], lines: [], collect: [], pw: w * T, ph: h * T, C };
    const I = (x, y) => y * w + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    const R = (a, b) => a + rnd() * (b - a);
    const RI = (a, b) => Math.floor(R(a, b + 1));
    const PK = (a) => a[Math.floor(rnd() * a.length)];

    /* basis: gras, water, trottoirs, wegen */
    (C.water || []).forEach((r) => {
      for (let y = r.y0 - 1; y <= r.y1 + 1; y++) for (let x = r.x0; x <= r.x1; x++) if (inb(x, y)) { tiles[I(x, y)] = y >= r.y0 && y <= r.y1 ? TL.WATER : TL.WALK; occ[I(x, y)] = 1; }
    });
    const bands = [];
    C.vr.forEach((c) => { for (let y = 0; y < h; y++) for (let x = c - 2; x <= c + 2; x++) if (inb(x, y)) { bands.push([x, y, c - x, 'v']); } });
    C.hr.forEach((c) => { for (let x = 0; x < w; x++) for (let y = c - 2; y <= c + 2; y++) if (inb(x, y)) { bands.push([x, y, c - y, 'h']); } });
    bands.forEach((b) => { tiles[I(b[0], b[1])] = TL.WALK; occ[I(b[0], b[1])] = 1; });
    bands.forEach((b) => { if (Math.abs(b[2]) <= 1) tiles[I(b[0], b[1])] = TL.ROAD; });
    C.vr.forEach((c) => { for (let y = 0; y < h; y++) roadC[I(c, y)] = 1; });
    C.hr.forEach((c) => { for (let x = 0; x < w; x++) roadC[I(x, c)] = 1; });
    /* lijst met wegmidden-tegels: handig om verkeer en politie op een echte weg te laten verschijnen */
    M.roadList = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (roadC[I(x, y)] && tiles[I(x, y)] === TL.ROAD) M.roadList.push([x, y]);

    /* blokken */
    const cols = [], rows = [];
    for (let i = 0; i <= C.vr.length; i++) cols.push([i === 0 ? 1 : C.vr[i - 1] + 3, i === C.vr.length ? w - 2 : C.vr[i] - 3]);
    for (let j = 0; j <= C.hr.length; j++) rows.push([j === 0 ? 1 : C.hr[j - 1] + 3, j === C.hr.length ? h - 2 : C.hr[j] - 3]);
    const blk = (i, j) => ({ x0: cols[i][0], x1: cols[i][1], y0: rows[j][0], y1: rows[j][1] });

    const markOcc = (x, y, bw, bh, m) => { for (let yy = y - m; yy < y + bh + m; yy++) for (let xx = x - m; xx < x + bw + m; xx++) if (inb(xx, yy)) occ[I(xx, yy)] = 1; };
    const freeRect = (x, y, bw, bh, m) => { for (let yy = y - m; yy < y + bh + m; yy++) for (let xx = x - m; xx < x + bw + m; xx++) { if (!inb(xx, yy) || occ[I(xx, yy)]) return false; } return true; };

    function placeB(bx, by, bw, bh, spec, poi) {
      const sp = Object.assign({ w: bw, h: bh, seed: poi ? poi.length * 13 + bw : Math.floor(rnd() * 99999) }, spec);
      const spr = S.building(sp);
      M.statics.push({ k: 'b', x: bx * T + bw * 8, y: (by + bh) * T, spr, fx: bx * T, fy: (by + bh) * T - spr.h, fw: bw * T, fh: bh * T, wallH: spr.wallH, key: sp });
      for (let yy = by; yy < by + bh; yy++) for (let xx = bx; xx < bx + bw; xx++) if (inb(xx, yy)) solid[I(xx, yy)] = 1;
      markOcc(bx, by, bw, bh, 1);
      M.blds.push({ bx, by, bw, bh, poi, kind: sp.kind, emblem: sp.emblem, roofType: sp.roofType });
      if (poi) { M.pois[poi] = { x: (bx + Math.floor(bw / 2)) * T + 8, y: (by + bh) * T + 8, door: true }; }
    }
    function addTree(tx, ty, kind) {
      if (!inb(tx, ty) || occ[I(tx, ty)] || solid[I(tx, ty)]) return false;
      const t = S.tree(kind, Math.floor(rnd() * 6));
      M.statics.push({ k: 't', x: tx * T + 8, y: ty * T + 15, spr: t, kind });
      solid[I(tx, ty)] = 1; occ[I(tx, ty)] = 1; return true;
    }
    function addProp(kind, px, py) {
      const p = S.prop(kind);
      M.statics.push({ k: 'p', x: px, y: py, spr: p, kind });
    }

    /* ondergrond per blok */
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < cols.length; i++) {
      const b = blk(i, j), kind = C.fill[j][i];
      let t = TL.GRASS;
      if (kind === 'sand') t = TL.SAND; else if (kind === 'plaza') t = TL.BRICK; else if (kind === 'parking') t = TL.ASPH;
      else if (kind === 'apts' || kind === 'offices' || kind === 'fact') t = TL.WALK; /* stad = verhard, geen gras */
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (!occ[I(x, y)] && tiles[I(x, y)] !== TL.WATER) tiles[I(x, y)] = t;
      if (kind === 'parking') { /* rand van parkeerplaats blijft grasvrij */ }
    }
    /* kronkelwegen en paden: vloeiende bochten in de open blokken (de rest van de kaart is een raster) */
    (C.lanes || []).forEach((L) => {
      const pts = GT.laneSample(L.c.map((q) => [q[0] * T + 8, q[1] * T + 8])), rad = L.w / 2, rr = Math.ceil(rad / T) + 1;
      M.lanes.push({ k: L.k, w: L.w, pts });
      pts.forEach((q) => {
        const tx0 = Math.floor(q[0] / T), ty0 = Math.floor(q[1] / T);
        for (let ty = ty0 - rr; ty <= ty0 + rr; ty++) for (let tx = tx0 - rr; tx <= tx0 + rr; tx++) {
          if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 1) continue;
          const d = Math.hypot(tx * T + 8 - q[0], ty * T + 8 - q[1]), i = I(tx, ty);
          if (d <= rad + T * 0.9) occ[i] = 1;
          if (L.k === 'road' && d <= rad - 1 && tiles[i] !== TL.WATER && !M.cv[i]) { M.cv[i] = 1; M.under[i] = tiles[i]; tiles[i] = TL.ROAD; }
        }
      });
    });
    /* vrije punten reserveren */
    const free = {};
    for (const k in C.free) { free[k] = C.free[k]; M.pois[k] = { x: C.free[k][0] * T + 8, y: C.free[k][1] * T + 8 }; markOcc(C.free[k][0] - 2, C.free[k][1] - 2, 5, 5, 0); }

    /* gebouwen met vaste functie (winkels, ziekenhuis, ...) */
    C.pois.forEach((p) => {
      const b = blk(p.blk[0], p.blk[1]);
      const bx = b.x0 + p.dx, by = p.top != null ? b.y0 + p.top : b.y1 - p.h + 1;
      const spec = Object.assign({}, p); delete spec.id; delete spec.blk; delete spec.dx; delete spec.top; delete spec.w; delete spec.h;
      placeB(bx, by, p.w, p.h, spec, p.id);
      /* tegelpad voor de deur bij vrijstaande huizen */
      if (p.top != null) { for (let k = 0; k < 3; k++) { const px = bx + Math.floor(p.w / 2), py = by + p.h + k; if (inb(px, py) && tiles[I(px, py)] === TL.GRASS) { tiles[I(px, py)] = TL.WALK; } } }
    });

    /* de verrookte hovercraft: geparkeerd aan de gracht, achter Snip en Snap (Tilly) */
    if (id === 'tilly') {
      const k = M.blds.find((q) => q.poi === 'kapper');
      if (k) {
        const hx0 = (k.bx + Math.floor(k.bw / 2)) * T + 8, hy0 = (k.by - 2) * T + 8;
        M.parked.push({ type: 'hover', color: '#8fd14a', x: hx0, y: hy0, ang: -Math.PI / 2 });
        M.pois.hover = { x: hx0, y: hy0 };
      }
    }
    /* wegwijzers en plaatsnaamborden */
    {
      const signOK = (tx, ty) => {
        if (tx < 2 || ty < 2 || tx >= w - 2 || ty >= h - 2) return false;
        const i = I(tx, ty), t = tiles[i];
        if (solid[i] || M.cv[i] || (t !== TL.WALK && t !== TL.GRASS && t !== TL.SAND) || (t !== TL.WALK && occ[i])) return false;
        const px = tx * T + 8, py = ty * T + 15;
        return !M.statics.some((q) => q.k !== 'b' && Math.hypot(q.x - px, q.y - py) < 14);
      };
      const placeSign = (k, at, items) => {
        const kind = k === 'dir' ? 'dirsign' : 'townsign';
        for (let r = 0; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const tx = at[0] + dx, ty = at[1] + dy;
          if (signOK(tx, ty)) {
            // plaatsnaamborden hangen met één paal op het trottoir en steken uit boven de weg: sx = kant van de dichtstbijzijnde weg (-1/1, 0 = geen)
            let sx = 0;
            if (kind === 'townsign') for (let q = 1; q <= 8 && !sx; q++) { if (tx + q < w && tiles[I(tx + q, ty)] === TL.ROAD) sx = 1; else if (tx - q >= 0 && tiles[I(tx - q, ty)] === TL.ROAD) sx = -1; }
            M.statics.push({ k: 'p', x: tx * T + 8, y: ty * T + 15, spr: S.signSprite(items, kind), kind, items, sx }); solid[I(tx, ty)] = 1; return true;
          }
        }
        return false;
      };
      (C.signs || []).forEach((q) => placeSign(q.k, q.at, q.items));
      if (C.townRand) for (let n = 0, tries = 0; n < C.townRand.n && tries < 60; tries++) { // hier en daar nog een bord langs de weg
        const vc = PK(C.vr), ty = RI(6, h - 8), side = rnd() > 0.5 ? 2 : -2;
        if (placeSign('town', [vc + side, ty], [{ t: C.townRand.t }])) n++;
      }
    }

    /* invulling */
    const WALLS = ['#ecdcb6', '#f0e4b8', '#d8e4ec', '#e4cfc8', '#cfe0cc', '#f0d8c0'];
    const ROOFS = ['#8a5a3a', '#a85a3a', '#5a5f6a', '#7a4a3a', '#6a5a4a', '#8a3a3a'];
    const BRICKW = ['#b4684a', '#a86a58', '#c8a888', '#9a8a7a', '#c08060'];
    const GLASSW = ['#9ab8c8', '#c8d4dc', '#8aa8b8', '#b8c8d0'];
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < cols.length; i++) {
      const b = blk(i, j), kind = C.fill[j][i], bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
      const tries = Math.floor((bw * bh) / 12);
      const house = () => {
        for (let n = 0; n < tries; n++) {
          const hw = RI(5, 6), hh = RI(4, 5), x = RI(b.x0 + 1, b.x1 - hw - 1), y = RI(b.y0 + 1, b.y1 - hh - 3);
          if (!freeRect(x, y, hw, hh + 2, 1)) continue;
          placeB(x, y, hw, hh, { kind: 'house', wall: PK(WALLS), roof: PK(ROOFS), shutters: rnd() > 0.5 ? PK(['#3a7a5a', '#9a4a4a', '#3a5a9a']) : null, doorCol: PK(['#c8402a', '#2f6d9b', '#6a4a2a', '#3a7a5a']) });
          const dx = x + Math.floor(hw / 2);
          for (let k = 0; k < 2; k++) if (inb(dx, y + hh + k) && !solid[I(dx, y + hh + k)]) tiles[I(dx, y + hh + k)] = TL.WALK;
          addProp('mailbox', (x + hw) * T - 4, (y + hh + 1) * T - 2);
          if (rnd() > 0.6) addProp('flowers', x * T + 18, (y + hh) * T + 12);
          if (rnd() > 0.7) { const car = PK(['hatch', 'sedan', 'hatch']); M.parked.push({ type: car, color: PK(GT.CARS[car].cols), x: (x + hw + 1) * T, y: (y + hh + 1) * T, ang: Math.PI / 2 }); }
        }
      };
      /* compacte stadsbebouwing: rij na rij gebouwen, met een straatje ertussen */
      const bigb = (cols2, kindName, rf) => {
        for (let y = b.y0 + 1; y + 5 <= b.y1; ) {
          const bh2 = RI(5, 6);
          for (let x = b.x0 + 1; x + 6 <= b.x1; ) {
            const bw2 = RI(6, 9);
            if (x + bw2 <= b.x1 && y + bh2 <= b.y1 && freeRect(x, y, bw2, bh2, 0)) {
              placeB(x, y, bw2, bh2, Object.assign({ kind: typeof kindName === 'function' ? kindName() : kindName, wall: PK(cols2), roof: PK(['#7a8088', '#8a9098', '#6a7078']), awning: rnd() > 0.7 ? PK(['#e8403a', '#2f5bd8', '#2aa88a']) : null, glassDoor: true }, rf || {}));
              x += bw2 + 1;
            } else x += 1;
          }
          y += bh2 + 2;
        }
      };
      if (kind === 'houses') house();
      else if (kind === 'apts') bigb(BRICKW, () => (rnd() > 0.5 ? 'tall' : 'flat'));
      else if (kind === 'fact') bigb(['#a8754a', '#9a6a44'], 'flat', { roofType: 'saw', emblem: 'chimneys' });
      else if (kind === 'offices') bigb(GLASSW, () => (rnd() > 0.4 ? 'tall' : 'flat'));
      else if (kind === 'sand') {
        const pond = { x: b.x0 + 3, y: b.y0 + Math.floor(bh / 2) - 3, w: 11, h: 7 };
        if (j === 1) {
          for (let y = pond.y; y < pond.y + pond.h; y++) for (let x = pond.x; x < pond.x + pond.w; x++) if (!(x === pond.x && (y === pond.y || y === pond.y + pond.h - 1)) && !(x === pond.x + pond.w - 1 && (y === pond.y || y === pond.y + pond.h - 1))) { tiles[I(x, y)] = TL.WATER; }
          markOcc(pond.x, pond.y, pond.w, pond.h, 1);
          [[-1, 1], [pond.w, 2], [-1, 5], [pond.w, 4]].forEach((o) => addProp('palmpot', (pond.x + o[0]) * T + 8, (pond.y + o[1]) * T + 14));
          addProp('tent', (pond.x + 4) * T, (pond.y - 2) * T + 8); markOcc(pond.x + 3, pond.y - 3, 4, 2, 0);
          [[1, -2], [8, -2], [2, pond.h + 1], [7, pond.h + 1]].forEach((o) => addProp('parasol', (pond.x + o[0]) * T + 8, (pond.y + o[1]) * T + 16));
        }
        for (let n = 0; n < bw * bh * 0.025; n++) addTree(RI(b.x0, b.x1), RI(b.y0, b.y1), 'pine');
      } else if (kind === 'park') {
        for (let n = 0; n < bw * bh * 0.07; n++) addTree(RI(b.x0, b.x1), RI(b.y0, b.y1), 'oak');
        const cx = b.x0 + Math.floor(bw / 2), cy = b.y0 + Math.floor(bh / 2);
        for (let x = b.x0; x <= b.x1; x++) if (!solid[I(x, cy)]) tiles[I(x, cy)] = TL.WALK;
        for (let y = b.y0; y <= b.y1; y++) if (!solid[I(cx, y)]) tiles[I(cx, y)] = TL.WALK;
        addProp('bench', cx * T - 24, cy * T - 4); addProp('bench', cx * T + 40, cy * T - 4); addProp('picnic', (cx + 3) * T, (cy + 3) * T);
      } else if (kind === 'plaza') {
        for (let n = 0; n < 6; n++) { addProp('bench', (b.x0 + 2 + n * 3) * T, b.y0 * T + 22); }
        for (let n = 0; n < 10; n++) addTree(RI(b.x0, b.x1), RI(b.y0, b.y1), 'oak');
      } else if (kind === 'stadium') { /* gebouw via poi */ }
      else if (kind === 'parking') {
        for (let y = b.y0 + 1; y + 2 <= b.y1; y += 3) for (let x = b.x0 + 1; x + 1 <= b.x1; x += 2) {
          if (occ[I(x, y)]) continue;
          if (rnd() > 0.45) { const car = PK(['hatch', 'sedan', 'van', 'hatch', 'sport']); M.parked.push({ type: car, color: PK(GT.CARS[car].cols), x: x * T + 16, y: y * T + 20, ang: Math.PI / 2 }); }
        }
      }
      /* losse natuur en objecten */
      const dens = kind === 'houses' ? 0.035 : kind === 'park' || kind === 'sand' ? 0 : 0.012;
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
        if (occ[I(x, y)] || tiles[I(x, y)] === TL.WATER) continue;
        const r = rnd();
        if (kind === 'houses' || kind === 'apts' || kind === 'offices') {
          if (r < dens) addTree(x, y, rnd() > 0.2 ? 'oak' : 'pine');
          else if (r < dens + 0.04 && tiles[I(x, y)] === TL.GRASS) { M.statics.push({ k: 'p', x: x * T + 8, y: y * T + 14, spr: S.tree('bush', Math.floor(rnd() * 4)), kind: 'bush' }); }
        } else if (kind === 'park' && r < 0.04) M.statics.push({ k: 'p', x: x * T + 8, y: y * T + 14, spr: S.tree('bush', Math.floor(rnd() * 4)), kind: 'bush' });
      }
      if (id === 'kets' && i === 2 && j === 1) { addProp('tesign', (b.x0 + 12) * T, (b.y0 + 2) * T); markOcc(b.x0 + 12, b.y0 + 1, 3, 2, 0); }
      if (id === 'kets' && i === 1 && j === 2) { addProp('billboard', (b.x0 + 10) * T, (b.y0 + 4) * T); }
    }

    /* palen + stroomdraden langs de wegen (net als in de screenshots) */
    const poleAt = (tx, ty) => {
      if (!inb(tx, ty) || solid[I(tx, ty)] || tiles[I(tx, ty)] === TL.WATER || tiles[I(tx, ty)] === TL.ROAD) return null;
      const p = S.prop('pole');
      M.statics.push({ k: 'p', x: tx * T + 8, y: ty * T + 15, spr: p, kind: 'pole' }); solid[I(tx, ty)] = 1;
      return [tx * T + 8, ty * T + 15 - 36];
    };
    C.vr.forEach((c, vi) => {
      [c + 3, c - 3].forEach((tx, si) => {
        let last = null;
        for (let y = 4; y < h - 2; y += 9) {
          const top = poleAt(tx, y);
          if (top && last) for (let k = 0; k < 3; k++) M.lines.push([last[0] - 6 + k * 6, last[1] + 3 + (k === 1 ? 5 : 0), top[0] - 6 + k * 6, top[1] + 3 + (k === 1 ? 5 : 0)]);
          if (top) last = top;
        }
      });
    });
    C.hr.forEach((c, hi) => {
      let last = null;
      for (let x = 4; x < w - 2; x += 10) {
        const top = poleAt(x, c - 3);
        if (top && last) { for (let k = 0; k < 3; k++) M.lines.push([last[0] - 6 + k * 6, last[1] + 3, top[0] - 6 + k * 6, top[1] + 3]); }
        if (top) last = top;
      }
    });
    /* lantaarns / stopborden (niet-solide decoratie op trottoirs) */
    C.vr.forEach((c) => { for (let y = 7; y < h - 2; y += 12) { if (tiles[I(c + 2, y)] === TL.WALK) addProp(C.theme === 'modern' ? 'light' : 'lamp', (c + 2) * T + 12, y * T + 15); } });
    C.hr.forEach((c) => { for (let x = 9; x < w - 2; x += 14) { if (tiles[I(x, c - 2)] === TL.WALK) addProp(C.theme === 'modern' ? 'light' : 'lamp', x * T + 4, (c - 2) * T + 15); } });
    C.vr.forEach((vc) => C.hr.forEach((hc) => { if (inb(vc + 2, hc + 2)) { addProp('stop', (vc + 2) * T + 8, (hc + 2) * T + 15); } }));
    C.vr.forEach((vc) => C.hr.forEach((hc) => { if (rnd() > 0.5 && tiles[I(vc - 2, hc - 2)] === TL.WALK) addProp('hydrant', (vc - 2) * T + 8, (hc - 2) * T + 14); }));

    /* kaartrand */
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (x === 0 || y === 0 || x === w - 1 || y === h - 1) solid[I(x, y)] = 1;
    C.exits.forEach((e) => {
      const rc = e.hr ? C.hr[e.road] : C.vr[e.road];
      let r;
      if (e.side === 'n') { r = { x: (rc - 2) * T, y: 0, w: 5 * T, h: 3 * T }; for (let x = rc - 2; x <= rc + 2; x++) solid[I(x, 0)] = 0; }
      else if (e.side === 's') { r = { x: (rc - 2) * T, y: (h - 3) * T, w: 5 * T, h: 3 * T }; for (let x = rc - 2; x <= rc + 2; x++) solid[I(x, h - 1)] = 0; }
      else if (e.side === 'e') { r = { x: (w - 3) * T, y: (rc - 2) * T, w: 3 * T, h: 5 * T }; for (let y = rc - 2; y <= rc + 2; y++) solid[I(w - 1, y)] = 0; }
      else { r = { x: 0, y: (rc - 2) * T, w: 3 * T, h: 5 * T }; for (let y = rc - 2; y <= rc + 2; y++) solid[I(0, y)] = 0; }
      M.exits.push(Object.assign(r, { to: e.to, label: e.label, side: e.side }));
    });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (tiles[I(x, y)] === TL.WATER) solid[I(x, y)] = 1;
    // struiken langs de rand
    for (let x = 0; x < w; x += 2) { if (!roadC[I(x, 0)] && tiles[I(x, 0)] !== TL.ROAD && tiles[I(x, 0)] !== TL.WALK) M.statics.push({ k: 'p', x: x * T + 8, y: 14, spr: S.tree('bush', x % 4), kind: 'bush' }); }

    /* verzamelbare vergeelde dürüm döners */
    let guard = 0;
    while (M.collect.length < 10 && guard++ < 2000) {
      const x = RI(3, w - 4), y = RI(3, h - 4), t = tiles[I(x, y)];
      if (solid[I(x, y)] || t === TL.ROAD || t === TL.WATER) continue;
      if (M.collect.some((c) => Math.hypot(c.x - x * T, c.y - y * T) < 300)) continue;
      M.collect.push({ x: x * T + 8, y: y * T + 10, id: M.collect.length });
    }

    /* ---------- grondlaag tekenen ---------- */
    const [gc, g] = S.mk(w * T, h * T);
    M.ground = gc;
    const gn = GT.seeded(C.seed + 7);
    const P = GT.pal;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = M.cv[I(x, y)] ? M.under[I(x, y)] : tiles[I(x, y)], px = x * T, py = y * T;
      const base = t === TL.GRASS ? P.grass[0] : t === TL.ROAD ? P.road[0] : t === TL.WALK ? P.walk[0] : t === TL.SAND ? P.sand[0] : t === TL.WATER ? P.water[0] : t === TL.BRICK ? P.brick[0] : P.asphalt[0];
      S.rect(g, base, px, py, T, T);
      const pal = t === TL.GRASS ? P.grass : t === TL.ROAD ? P.road : t === TL.WALK ? P.walk : t === TL.SAND ? P.sand : t === TL.WATER ? P.water : t === TL.BRICK ? P.brick : P.asphalt;
      const n = t === TL.GRASS ? 14 : t === TL.SAND ? 10 : t === TL.WATER ? 4 : 6;
      for (let k = 0; k < n; k++) S.rect(g, pal[1 + Math.floor(gn() * (pal.length - 1))], px + Math.floor(gn() * 15), py + Math.floor(gn() * 15), 1 + (gn() > 0.7 ? 1 : 0), 1);
      if (t === TL.GRASS && gn() > 0.82) { const tx = px + 2 + Math.floor(gn() * 11), ty = py + 3 + Math.floor(gn() * 9); S.rect(g, '#4c7f2c', tx, ty, 1, 3); S.rect(g, '#4c7f2c', tx + 2, ty + 1, 1, 2); S.rect(g, '#9ccb5e', tx + 1, ty, 1, 2); }
      if (t === TL.WALK) { S.rect(g, '#b3a387', px + 15, py, 1, T); S.rect(g, '#b3a387', px, py + 15, T, 1); }
      if (t === TL.BRICK) { for (let r = 0; r < 4; r++) { S.rect(g, '#8c4c34', px, py + r * 4 + 3, T, 1); S.rect(g, '#8c4c34', px + ((r % 2) * 8 + 5) % 16, py + r * 4, 1, 3); } }
      if (t === TL.WATER) { if (gn() > 0.5) S.rect(g, '#7ad0d0', px + Math.floor(gn() * 10), py + Math.floor(gn() * 14), 4, 1); }
      if (t === TL.ROAD) {
        const nb = (dx, dy) => (inb(x + dx, y + dy) ? tiles[I(x + dx, y + dy)] : TL.ROAD);
        if (nb(0, -1) === TL.WALK || nb(0, -1) === TL.GRASS) S.rect(g, '#7a7684', px, py, T, 1);
        if (nb(0, 1) === TL.WALK || nb(0, 1) === TL.GRASS) S.rect(g, '#3a3640', px, py + 15, T, 1);
        if (nb(-1, 0) === TL.WALK || nb(-1, 0) === TL.GRASS) S.rect(g, '#7a7684', px, py, 1, T);
        if (nb(1, 0) === TL.WALK || nb(1, 0) === TL.GRASS) S.rect(g, '#3a3640', px + 15, py, 1, T);
      }
    }
    /* wegmarkeringen */
    const isRC = (x, y) => inb(x, y) && roadC[I(x, y)] && tiles[I(x, y)] === TL.ROAD;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!isRC(x, y)) continue;
      const vert = C.vr.includes(x), hor = C.hr.includes(y);
      if (vert && hor) continue;
      if (vert) { S.rect(g, '#e8c33a', x * T + 7, y * T + 1, 2, 6); S.rect(g, '#e8c33a', x * T + 7, y * T + 9, 2, 6); }
      if (hor) { S.rect(g, '#e8c33a', x * T + 1, y * T + 7, 6, 2); S.rect(g, '#e8c33a', x * T + 9, y * T + 7, 6, 2); }
    }
    C.vr.forEach((vc) => C.hr.forEach((hc) => {
      [-2, 2].forEach((o) => {
        for (let dx = -1; dx <= 1; dx++) for (let i = 0; i < 4; i++) { const px = (vc + dx) * T, py = (hc + o) * T; S.rect(g, '#e8e6e0', px + 1 + i * 4, py + 3, 2, 10); }
        for (let dy = -1; dy <= 1; dy++) for (let i = 0; i < 4; i++) { const px = (vc + o) * T, py = (hc + dy) * T; S.rect(g, '#e8e6e0', px + 3, py + 1 + i * 4, 10, 2); }
      });
    }));
    /* parkeervakken */
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (tiles[I(x, y)] === TL.ASPH) { if (x % 2 === 1) S.rect(g, '#e8e6e0', x * T, y * T, 1, T); if (y % 3 === 0) S.rect(g, '#e8e6e0', x * T, y * T, T, 1); }
    GT.paintLanes(g, M, 1, false);
    /* schaduwen (naar rechtsonder, zoals in de referentie) */
    g.fillStyle = 'rgba(40,24,72,0.30)';
    M.statics.forEach((s) => {
      if (s.k === 'b') {
        const hh = s.wallH + 6, dx = Math.round(hh * 0.7), dy = Math.round(hh * 0.45);
        g.beginPath(); g.moveTo(s.fx + s.fw, s.fy + s.spr.h - s.wallH); g.lineTo(s.fx + s.fw + dx, s.fy + s.spr.h - s.wallH + dy); g.lineTo(s.fx + s.fw + dx, s.fy + s.spr.h + dy); g.lineTo(s.fx + s.fw, s.fy + s.spr.h); g.fill();
        g.fillRect(s.fx + dx, s.fy + s.spr.h, s.fw, dy);
      } else if (s.k === 't') {
        if (s.kind === 'palm') { g.beginPath(); g.ellipse(s.x + 12, s.y - 4, 16, 6, 0, 0, 7); g.fill(); }
        else { g.beginPath(); g.ellipse(s.x + 12, s.y - 2, s.kind === 'pine' ? 9 : 15, 6, 0, 0, 7); g.fill(); }
      } else if (s.k === 'p') {
        if (s.kind === 'pole') { g.beginPath(); g.moveTo(s.x - 2, s.y); g.lineTo(s.x + 1, s.y); g.lineTo(s.x + 26, s.y + 14); g.lineTo(s.x + 23, s.y + 14); g.fill(); }
        else if (s.kind === 'bush') { g.beginPath(); g.ellipse(s.x + 5, s.y - 1, 8, 3, 0, 0, 7); g.fill(); }
        else if (['lamp', 'light', 'stop'].includes(s.kind)) { g.fillRect(s.x, s.y - 1, 10, 2); }
        else if (['bench', 'picnic', 'tent', 'parasol', 'billboard', 'tesign'].includes(s.kind)) { g.fillRect(s.x - s.spr.w / 2 + 4, s.y - 2, s.spr.w, 4); }
      }
    });
    M.statics.sort((a, b) => a.y - b.y);
    M.statics.forEach((s) => { s.draw = s; });
    return M;
  };

  /* handige hulpmiddelen */
  GT.solidAt = function (M, px, py) {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h) return true;
    return M.solid[ty * M.w + tx] === 1;
  };
  GT.findSpot = function (M, x, y, r, opt) {
    opt = opt || {};
    for (let n = 0; n < 60; n++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * r;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      const tx = Math.floor(px / T), ty = Math.floor(py / T);
      if (tx < 1 || ty < 1 || tx >= M.w - 1 || ty >= M.h - 1) continue;
      const i = ty * M.w + tx;
      if (M.solid[i]) continue;
      const t = M.tiles[i];
      if (t === TL.WATER) continue;
      if (opt.road && t !== TL.ROAD) continue;
      if (opt.walk && (t === TL.ROAD)) continue;
      return { x: px, y: py };
    }
    return { x, y };
  };
})();
