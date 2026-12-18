/* GTArge - 3D: alle texturen worden procedureel getekend (geen externe bestanden).
   Dichtheid: 2 texels per wereldeenheid = ongeveer 1 texel per scherm-pixel op de lage resolutie. */
(function () {
  'use strict';
  const GT = window.GT, THREE = window.THREE, T = 16, TL = GT.TL;
  const R = (GT.r3d = GT.r3d || {});
  const TX = (R.tex = {});
  const D = 2; // texels per eenheid
  const TS = T * D; // texels per tegel

  function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
  const px = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  function mkTex(c, o) {
    o = o || {};
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = o.mip ? THREE.NearestMipmapLinearFilter : THREE.NearestFilter;
    t.generateMipmaps = !!o.mip;
    if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    if (o.aniso) t.anisotropy = o.aniso;
    t.needsUpdate = true;
    return t;
  }
  TX.mk = mkTex;

  /* ---------- grond (hele stad in 1 texture) ---------- */
  TX.ground = function (M, scale) {
    const sc = scale || D, ts = T * sc;
    const W = M.w * ts, H = M.h * ts;
    const [c, g] = cvs(W, H);
    const tiles = M.tiles, w = M.w, h = M.h, rnd = GT.seeded(M.C.seed + 11), P = GT.pal;
    const I = (x, y) => y * w + x, inb = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    const col = {
      grass: ['#6fa93c', '#78b343', '#629b34', '#86be4a', '#559030', '#98cb58'],
      road: ['#4f4a58', '#58535f', '#47424f', '#625d6a'],
      walk: ['#cdbd9f', '#c2b194', '#d6c8ad', '#b9a98d'],
      sand: ['#ecd9a0', '#e2cd8d', '#f2e2ae', '#d9c27f'],
      water: ['#2f8f93', '#37a0a4', '#287f86', '#59c0bf'],
      brick: ['#b4684a', '#a65e43', '#c07656', '#98543c'],
      asph: ['#5a5662', '#625e6c', '#524e5a', '#6c6876'],
    };
    const S1 = sc; // 1 oude pixel = sc texels
    const rr = (a, b) => a + rnd() * (b - a);
    const pick = (a) => a[(rnd() * a.length) | 0];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = M.cv && M.cv[I(x, y)] ? M.under[I(x, y)] : tiles[I(x, y)], ox = x * ts, oy = y * ts;
      let pal, n = 10, base;
      if (t === TL.GRASS) { pal = col.grass; n = 26; } else if (t === TL.ROAD) { pal = col.road; n = 9; } else if (t === TL.WALK) { pal = col.walk; n = 8; }
      else if (t === TL.SAND) { pal = col.sand; n = 22; } else if (t === TL.WATER) { pal = col.water; n = 5; } else if (t === TL.BRICK) { pal = col.brick; n = 5; } else { pal = col.asph; n = 8; }
      // lage-frequentie variatie per tegel zodat vlakken niet 'plat' ogen
      const v = Math.sin(x * 0.9 + y * 0.37) * Math.cos(y * 0.71 - x * 0.23);
      base = pal[v > 0.55 ? 3 % pal.length : v < -0.55 ? 2 % pal.length : 0];
      px(g, base, ox, oy, ts, ts);
      for (let k = 0; k < n; k++) px(g, pick(pal), ox + ((rnd() * ts) | 0), oy + ((rnd() * ts) | 0), 1 + (rnd() > 0.65 ? 1 : 0) * S1, 1);
      if (t === TL.GRASS) {
        // grassprietjes zoals in de referentie
        const tufts = rnd() > 0.55 ? 2 : 1;
        for (let k = 0; k < tufts; k++) {
          if (rnd() > 0.7) continue;
          const tx = ox + 3 + ((rnd() * (ts - 8)) | 0), ty = oy + 5 + ((rnd() * (ts - 9)) | 0);
          px(g, '#3f7a28', tx, ty, 1, 4); px(g, '#4a8a2f', tx + 2, ty + 1, 1, 3); px(g, '#8fc455', tx + 1, ty - 1, 1, 3); px(g, '#3f7a28', tx - 1, ty + 1, 1, 2);
        }
        if (rnd() > 0.93) { const fx = ox + 4 + ((rnd() * (ts - 8)) | 0), fy = oy + 4 + ((rnd() * (ts - 8)) | 0); px(g, pick(['#f6e45a', '#ffffff', '#f08acb', '#f0a05a']), fx, fy, 2, 2); }
      }
      if (t === TL.WALK) { px(g, '#a89878', ox + ts - 1, oy, 1, ts); px(g, '#a89878', ox, oy + ts - 1, ts, 1); px(g, '#a89878', ox + ts / 2, oy, 1, ts); px(g, '#a89878', ox, oy + ts / 2, ts, 1); px(g, '#e0d4ba', ox + 1, oy + 1, ts / 2 - 2, 1); px(g, '#e0d4ba', ox + ts / 2 + 1, oy + ts / 2 + 1, ts / 2 - 2, 1); }
      if (t === TL.BRICK) { for (let r = 0; r < 8; r++) { px(g, '#7e3e2a', ox, oy + r * 4 + 3, ts, 1); px(g, '#7e3e2a', ox + ((r % 2) * 8 + 5) % ts, oy + r * 4, 1, 3); px(g, '#7e3e2a', ox + ((r % 2) * 8 + 21) % ts, oy + r * 4, 1, 3); } }
      if (t === TL.WATER) { for (let k = 0; k < 3; k++) if (rnd() > 0.35) px(g, rnd() > 0.5 ? '#8fdada' : '#7ad0d0', ox + ((rnd() * (ts - 8)) | 0), oy + ((rnd() * ts) | 0), 4 + ((rnd() * 5) | 0), 1); }
      if (t === TL.SAND) { if (rnd() > 0.7) { const rx = ox + ((rnd() * (ts - 10)) | 0), ry = oy + ((rnd() * ts) | 0); px(g, '#d0b878', rx, ry, 8, 1); px(g, '#f6eac0', rx + 1, ry - 1, 6, 1); } }
      if (t === TL.ROAD) {
        const nb = (dx, dy) => (inb(x + dx, y + dy) ? tiles[I(x + dx, y + dy)] : TL.ROAD);
        const edge = (c) => nb(c[0], c[1]) !== TL.ROAD;
        if (edge([0, -1])) px(g, '#7e7a8a', ox, oy, ts, 2);
        if (edge([0, 1])) px(g, '#34303c', ox, oy + ts - 2, ts, 2);
        if (edge([-1, 0])) px(g, '#7e7a8a', ox, oy, 2, ts);
        if (edge([1, 0])) px(g, '#34303c', ox + ts - 2, oy, 2, ts);
        if (rnd() > 0.93) { const cx = ox + ((rnd() * (ts - 8)) | 0), cy = oy + ((rnd() * (ts - 8)) | 0); px(g, '#3e3a46', cx, cy, 5, 1); px(g, '#3e3a46', cx + 4, cy + 1, 1, 3); }
      }
    }
    // wegmarkeringen
    const C = M.C, roadC = M.roadC;
    const isRC = (x, y) => inb(x, y) && roadC[I(x, y)] && tiles[I(x, y)] === TL.ROAD;
    const Y = '#ecc83e';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!isRC(x, y)) continue;
      const vert = C.vr.includes(x), hor = C.hr.includes(y);
      if (vert && hor) continue;
      const ox = x * ts, oy = y * ts;
      if (vert) { px(g, Y, ox + ts / 2 - 2, oy + 2, 4, ts / 2 - 4); px(g, Y, ox + ts / 2 - 2, oy + ts / 2 + 2, 4, ts / 2 - 4); }
      if (hor) { px(g, Y, ox + 2, oy + ts / 2 - 2, ts / 2 - 4, 4); px(g, Y, ox + ts / 2 + 2, oy + ts / 2 - 2, ts / 2 - 4, 4); }
    }
    C.vr.forEach((vc) => C.hr.forEach((hc) => {
      [-2, 2].forEach((o) => {
        for (let dx = -1; dx <= 1; dx++) for (let i = 0; i < 4; i++) { const ox = (vc + dx) * ts, oy = (hc + o) * ts; px(g, '#eeeae0', ox + 2 + i * 8, oy + 6, 4, 20); }
        for (let dy = -1; dy <= 1; dy++) for (let i = 0; i < 4; i++) { const ox = (vc + o) * ts, oy = (hc + dy) * ts; px(g, '#eeeae0', ox + 6, oy + 2 + i * 8, 20, 4); }
      });
    }));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (tiles[I(x, y)] === TL.ASPH) {
      if (x % 2 === 1) px(g, '#ebe8e0', x * ts, y * ts, 2, ts);
      if (y % 3 === 0) px(g, '#ebe8e0', x * ts, y * ts, ts, 2);
    }
    if (GT.paintLanes) GT.paintLanes(g, M, sc, true);
    return c;
  };

  /* ---------- detail-texturen voor muren en daken: grijswaarden, worden met de kleur vermenigvuldigd ---------- */
  function detail(name, f) {
    const [c, x] = cvs(32, 32); f(x); return mkTex(c, { repeat: true, mip: true });
  }
  const gs = (v) => { v = Math.max(0, Math.min(255, Math.round(v * 255))); return 'rgb(' + v + ',' + v + ',' + v + ')'; };
  TX.detail = function () {
    if (TX._d) return TX._d;
    const rnd = GT.seeded(77);
    const d = {};
    d.siding = detail('siding', (x) => {
      px(x, gs(0.96), 0, 0, 32, 32);
      for (let r = 0; r < 8; r++) { px(x, gs(0.8), 0, r * 4 + 3, 32, 1); px(x, gs(1), 0, r * 4, 32, 1); }
      for (let i = 0; i < 24; i++) px(x, gs(0.9 + rnd() * 0.08), (rnd() * 30) | 0, (rnd() * 32) | 0, 2 + ((rnd() * 4) | 0), 1);
    });
    d.brick = detail('brick', (x) => {
      px(x, gs(0.72), 0, 0, 32, 32);
      for (let r = 0; r < 8; r++) for (let i = 0; i < 4; i++) { const ox = ((r % 2) * 4 + i * 8) % 32; px(x, gs(0.86 + rnd() * 0.14), ox, r * 4, 7, 3); }
    });
    d.stucco = detail('stucco', (x) => {
      px(x, gs(0.95), 0, 0, 32, 32);
      for (let i = 0; i < 60; i++) px(x, gs(0.86 + rnd() * 0.14), (rnd() * 32) | 0, (rnd() * 32) | 0, 1 + ((rnd() * 2) | 0), 1);
    });
    d.shingle = detail('shingle', (x) => {
      px(x, gs(0.9), 0, 0, 32, 32);
      for (let r = 0; r < 5; r++) {
        const y0 = r * 6 + 1, off = (r % 2) * 5;
        for (let i = -1; i < 5; i++) { px(x, gs(0.8 + rnd() * 0.2), i * 10 + off, y0, 9, 5); }
        px(x, gs(0.6), 0, y0 + 5, 32, 1);
        for (let i = -1; i < 5; i++) px(x, gs(0.65), i * 10 + off + 9, y0, 1, 6);
      }
    });
    d.tar = detail('tar', (x) => {
      px(x, gs(0.92), 0, 0, 32, 32);
      for (let i = 0; i < 90; i++) px(x, gs(0.78 + rnd() * 0.22), (rnd() * 32) | 0, (rnd() * 32) | 0, 1, 1);
    });
    d.metal = detail('metal', (x) => {
      px(x, gs(0.95), 0, 0, 32, 32);
      for (let i = 0; i < 8; i++) { px(x, gs(0.78), i * 4, 0, 1, 32); px(x, gs(1), i * 4 + 1, 0, 1, 32); }
    });
    return (TX._d = d);
  };

  /* ---------- gezichten (atlas, cellen van 12x12) ---------- */
  const FC = 12;
  TX.FACE_CELL = FC;
  TX.faces = function () {
    if (TX._f) return TX._f;
    const [c, x] = cvs(FC * 4, FC * 4);
    const cell = (i) => [(i % 4) * FC, ((i / 4) | 0) * FC];
    const dot = (i, a, b, w, h, col) => { const o = cell(i); px(x, col, o[0] + a, o[1] + b, w, h); };
    const base = (i) => { const o = cell(i); px(x, '#ffffff', o[0], o[1], FC, FC); };
    for (let i = 0; i < 16; i++) base(i);
    const EY = '#1a1822', MO = '#8a4040', BR = '#6a5a52';
    // 1 = standaard
    const std = (i) => { dot(i, 3, 5, 2, 2, EY); dot(i, 7, 5, 2, 2, EY); dot(i, 3, 4, 2, 1, BR); dot(i, 7, 4, 2, 1, BR); dot(i, 5, 7, 1, 2, '#d8bfae'); dot(i, 4, 9, 4, 1, MO); };
    std(1);
    // 2 = zonnebril
    base(2); dot(2, 1, 4, 10, 3, '#101018'); dot(2, 5, 4, 2, 1, '#101018'); dot(2, 2, 4, 2, 1, '#5a6a8a'); dot(2, 7, 4, 2, 1, '#5a6a8a'); dot(2, 4, 9, 4, 1, MO);
    // 3 = bril
    base(3); dot(3, 2, 4, 4, 1, '#26262e'); dot(3, 2, 7, 4, 1, '#26262e'); dot(3, 2, 4, 1, 4, '#26262e'); dot(3, 5, 4, 1, 4, '#26262e'); dot(3, 6, 4, 4, 1, '#26262e'); dot(3, 6, 7, 4, 1, '#26262e'); dot(3, 6, 4, 1, 4, '#26262e'); dot(3, 9, 4, 1, 4, '#26262e'); dot(3, 3, 5, 2, 2, EY); dot(3, 7, 5, 2, 2, EY); dot(3, 4, 9, 4, 1, MO);
    // 4 = snor
    base(4); dot(4, 3, 5, 2, 2, EY); dot(4, 7, 5, 2, 2, EY); dot(4, 3, 4, 2, 1, BR); dot(4, 7, 4, 2, 1, BR); dot(4, 3, 8, 6, 1, '#3a2a20'); dot(4, 4, 9, 4, 1, MO);
    // 5 = baard
    base(5); dot(5, 3, 5, 2, 2, EY); dot(5, 7, 5, 2, 2, EY); dot(5, 0, 7, 12, 5, '#40302a'); dot(5, 3, 7, 6, 1, '#d8bfae'); dot(5, 4, 9, 4, 1, MO);
    // 6 = boos
    base(6); dot(6, 3, 5, 2, 2, EY); dot(6, 7, 5, 2, 2, EY); dot(6, 2, 3, 3, 1, '#2a2020'); dot(6, 3, 4, 2, 1, '#2a2020'); dot(6, 7, 4, 2, 1, '#2a2020'); dot(6, 7, 3, 3, 1, '#2a2020'); dot(6, 4, 9, 4, 1, MO); dot(6, 3, 10, 1, 1, MO); dot(6, 8, 10, 1, 1, MO);
    // 7 = grill
    base(7); dot(7, 3, 5, 2, 2, EY); dot(7, 7, 5, 2, 2, EY); dot(7, 4, 8, 4, 2, '#f0c030'); dot(7, 4, 8, 4, 1, '#fff2a0');
    // 8 = verbaasd / kapperszaak: grote ogen
    base(8); dot(8, 3, 4, 2, 3, EY); dot(8, 7, 4, 2, 3, EY); dot(8, 3, 3, 2, 1, BR); dot(8, 7, 3, 2, 1, BR); dot(8, 5, 8, 2, 2, MO);
    // 9 = kap-opening (skin-gezicht voor hoodie): zelfde als standaard met donkerder rand
    std(9);
    const t = mkTex(c, { mip: false });
    return (TX._f = { tex: t, canvas: c, cell: (i) => { const o = cell(i); return [o[0] / (FC * 4), 1 - (o[1] + FC) / (FC * 4), (o[0] + FC) / (FC * 4), 1 - o[1] / (FC * 4)]; } });
  };

  /* ---------- sprite-atlas: pickups, markeringen, ringen, gloed en blobschaduw ---------- */
  TX.fx = function () {
    if (TX._x) return TX._x;
    const [c, x] = cvs(128, 128);
    const cells = {};
    const kinds = ['gold', 'cash', 'heart', 'armor', 'hoed', 'ammo', 'case', 'beer'];
    kinds.forEach((k, i) => { const s = GT.spr.pickup(k); x.drawImage(s.img, i * 16 + 2, 2); cells[k] = [i * 16, 0, 16, 16]; });
    // cassettebandje (voor Radio Arge.)
    { const o = 8 * 16 - 0; /* alleen als ruimte; plaats op rij 2 */ }
    x.clearRect(0, 16, 128, 112);
    // pijl / uitroepteken (missiemarkering)
    px(x, '#1c1424', 1, 17, 7, 13); px(x, '#ffe13c', 2, 18, 5, 8); px(x, '#ffe13c', 2, 27, 5, 2); px(x, '#fff8b0', 3, 19, 1, 6);
    cells.mark = [0, 16, 8, 14];
    // cassettebandje
    px(x, '#1c1424', 9, 18, 15, 11); px(x, '#d8d0c0', 10, 19, 13, 9); px(x, '#e0508a', 10, 19, 13, 3); px(x, '#1c1424', 12, 23, 3, 3); px(x, '#1c1424', 18, 23, 3, 3); px(x, '#f6efdc', 13, 24, 1, 1); px(x, '#f6efdc', 19, 24, 1, 1);
    cells.tape = [9, 17, 16, 13];
    // wapens die je kunt oprapen (vrije hoek onder de gloed/schaduw)
    ['wpistol', 'wuzi', 'wshotgun', 'wrpg', 'wklapper'].forEach((k, i) => { const cx = (i % 4) * 16, cy = 32 + Math.floor(i / 4) * 16; x.drawImage(GT.spr.pickup(k).img, cx + 2, cy + 2); cells[k] = [cx, cy, 16, 16]; });
    // blobschaduw (zacht, gedithered)
    for (let r = 0; r < 14; r++) for (let q = 0; q < 28; q++) {
      const dx = (q - 13.5) / 14, dy = (r - 6.5) / 7, d = Math.sqrt(dx * dx + dy * dy);
      const a = d < 0.55 ? 1 : d < 0.8 ? ((q + r) % 2 ? 0.8 : 0.45) : d < 1 ? ((q + r) % 2 ? 0.25 : 0) : 0;
      if (a > 0) { x.fillStyle = 'rgba(255,255,255,' + a + ')'; x.fillRect(32 + q, 16 + r, 1, 1); }
    }
    cells.shadow = [32, 16, 28, 14];
    // gloed: ronde, in stappen
    for (let r = 0; r < 48; r++) for (let q = 0; q < 48; q++) {
      const dx = (q - 23.5) / 24, dy = (r - 23.5) / 24, d = Math.sqrt(dx * dx + dy * dy);
      if (d >= 1) continue; const a = Math.pow(1 - d, 1.6); const stepped = Math.round(a * 7) / 7;
      x.fillStyle = 'rgba(255,255,255,' + stepped + ')'; x.fillRect(64 + q, 16 + r, 1, 1);
    }
    cells.glow = [64, 16, 48, 48];
    // ring (grondmarkering)
    {
      const cx = 32, cy = 32; const ring = (r0, r1, a) => { for (let r = 0; r < 64; r++) for (let q = 0; q < 64; q++) { const d = Math.hypot(q - 31.5, r - 31.5); if (d >= r0 && d <= r1) { x.fillStyle = 'rgba(255,255,255,' + a + ')'; x.fillRect(q, 64 + r, 1, 1); } } };
      for (let r = 0; r < 64; r++) for (let q = 0; q < 64; q++) { const d = Math.hypot(q - 31.5, r - 31.5); if (d < 28) { x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(q, 64 + r, 1, 1); } }
      ring(28, 31.5, 1); ring(25, 27, 0.0);
    }
    cells.ring = [0, 64, 64, 64];
    // wit vlakje voor deeltjes
    px(x, '#fff', 120, 8, 4, 4); cells.white = [120, 8, 4, 4];
    const t = mkTex(c, {});
    const uv = (k) => { const q = cells[k]; return [(q[0] + 0.5) / 128, 1 - (q[1] + q[3] - 0.5) / 128, (q[0] + q[2] - 0.5) / 128, 1 - (q[1] + 0.5) / 128]; };
    return (TX._x = { tex: t, cells, uv, canvas: c });
  };

  /* ---------- bordjes (tekst) ---------- */
  TX.signs = function () {
    const [c, x] = cvs(1024, 512);
    const S = { canvas: c, x, cx: 0, cy: 0, rowH: 0, map: {}, tex: null };
    S.add = function (text, col) {
      const key = text + '|' + col;
      if (S.map[key]) return S.map[key];
      const sc = 2, tw = GT.font.width(text, sc) + 8 * sc / 2 + 4, th = 5 * sc + 8;
      if (S.cx + tw > 1024) { S.cx = 0; S.cy += S.rowH + 2; S.rowH = 0; }
      const ox = S.cx, oy = S.cy; S.cx += tw + 2; S.rowH = Math.max(S.rowH, th);
      px(x, '#1c1c28', ox, oy, tw, th); px(x, col, ox, oy, tw, 2); px(x, col, ox, oy + th - 2, tw, 2); px(x, '#24243a', ox + 2, oy + 2, tw - 4, th - 4);
      GT.font.draw(x, text, ox + 6, oy + 4, col, sc);
      return (S.map[key] = { x: ox, y: oy, w: tw, h: th, uw: tw / 2, uh: th / 2 });
    };
    /* wegwijzer (blauw, wit) en plaatsnaambord (wit, zwart) met optionele pijl */
    S.addX = function (text, kind, arrow) {
      const key = 'X|' + text + '|' + kind + '|' + (arrow || '');
      if (S.map[key]) return S.map[key];
      const sc = 2, town = kind === 'town', aw = arrow ? 20 : 0, tw = GT.font.width(text, sc) + 12 + aw, th = 22;
      if (S.cx + tw > 1024) { S.cx = 0; S.cy += S.rowH + 2; S.rowH = 0; }
      const ox = S.cx, oy = S.cy; S.cx += tw + 2; S.rowH = Math.max(S.rowH, th);
      const bg = town ? '#f6f4ea' : '#1d4fa6', fg = town ? '#1c1c28' : '#ffffff';
      px(x, fg, ox, oy, tw, th); px(x, bg, ox + 2, oy + 2, tw - 4, th - 4);
      GT.font.draw(x, text, ox + 6 + (arrow === 'l' ? aw : 0), oy + 6, fg, sc);
      if (arrow) {
        x.save(); x.translate(arrow === 'l' ? ox + 12 : ox + tw - 12, oy + th / 2); x.rotate({ r: 0, d: Math.PI / 2, l: Math.PI, u: -Math.PI / 2 }[arrow]);
        x.fillStyle = fg; x.fillRect(-7, -1.5, 10, 3); x.beginPath(); x.moveTo(2, -5.5); x.lineTo(9, 0); x.lineTo(2, 5.5); x.fill(); x.restore();
      }
      return (S.map[key] = { x: ox, y: oy, w: tw, h: th, uw: tw / 2, uh: th / 2 });
    };
    S.finish = function () { S.tex = mkTex(c, {}); return S.tex; };
    S.uv = function (r) { return [(r.x + 0.5) / 1024, 1 - (r.y + r.h - 0.5) / 512, (r.x + r.w - 0.5) / 1024, 1 - (r.y + 0.5) / 512]; };
    return S;
  };

  /* ---------- gloed-textuur voor lantaarns (zacht, rond) ---------- */
  TX.glowTex = function () {
    if (TX._g) return TX._g;
    const [c, x] = cvs(64, 64);
    const gr = x.createRadialGradient(32, 32, 1, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
    return (TX._g = t);
  };
})();
