/* GTArge - 3D: de vaste wereld (grond, stoepen, gebouwen, bomen, props, stroomdraden) uit de kaartgegevens opbouwen */
(function () {
  'use strict';
  const GT = window.GT, THREE = window.THREE, T = 16, TL = GT.TL;
  const R = (GT.r3d = GT.r3d || {});
  const Geo = R.Geo, hx = R.hx, mulc = R.mulc, mixc = R.mixc;
  const CH = 192; // chunkgrootte in eenheden (voor frustum culling)
  const WALKH = 1.0; // hoogte van de stoep boven de weg

  R.walkH = WALKH;
  R.groundH = function (M, x, z) {
    const tx = Math.floor(x / T), ty = Math.floor(z / T);
    if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h) return 0;
    const t = M.tiles[ty * M.w + tx];
    return t === TL.WALK || t === TL.BRICK ? WALKH : 0;
  };

  let MATS = null;
  function materials() {
    if (MATS) return MATS;
    const d = R.tex.detail();
    const L = (o) => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o));
    MATS = {
      plain: L({}),
      deco: L({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      siding: L({ map: d.siding }), brick: L({ map: d.brick }), stucco: L({ map: d.stucco }),
      shingle: L({ map: d.shingle }), tar: L({ map: d.tar }), metal: L({ map: d.metal }),
      leaf: L({}), frond: L({ side: THREE.DoubleSide }),
      lit: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      sign: new THREE.MeshBasicMaterial({ vertexColors: true, map: null }),
      pools: new THREE.MeshBasicMaterial({ vertexColors: true, map: null, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    };
    return MATS;
  }
  R.materials = materials;

  const rndAt = (x, y) => GT.seeded(((x * 73856093) ^ (y * 19349663)) >>> 0 || 1);
  const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; };

  R.buildWorld = function (M) {
    const MT = materials();
    const chunks = new Map();
    const signs = R.tex.signs();
    const signGeo = new Geo(), litGeo = new Geo(), poolGeo = new Geo();
    const lamps = []; // gloedpunten voor 's nachts
    const poles = [];
    const group = new THREE.Group();
    const w = M.w, h = M.h, pw = M.pw, ph = M.ph;

    function G(mat, x, z) {
      const cx = Math.floor(x / CH), cz = Math.floor(z / CH), key = cx + ',' + cz;
      let c = chunks.get(key); if (!c) { c = {}; chunks.set(key, c); }
      return c[mat] || (c[mat] = new Geo());
    }
    const tileAt = (x, z) => { const tx = Math.floor(x / T), ty = Math.floor(z / T); if (tx < 0 || ty < 0 || tx >= w || ty >= h) return -1; return M.tiles[ty * w + tx]; };
    const elev = (x, z) => { const t = tileAt(x, z); return t === TL.WALK || t === TL.BRICK ? WALKH : 0; };

    /* ===== grond ===== */
    const gtex = R.tex.ground(M, R.groundScale || 2);
    const gMat = new THREE.MeshLambertMaterial({ map: R.tex.mk(gtex, { mip: true, aniso: 4 }) });
    gMat.map.minFilter = THREE.LinearMipmapLinearFilter; // verkleind: zacht, vergroot: scherpe pixels
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), gMat);
    ground.rotation.x = -Math.PI / 2; ground.position.set(pw / 2, 0, ph / 2); ground.receiveShadow = true;
    group.add(ground);
    // buiten de kaart: donker gras, zodat je geen leegte ziet
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(pw + 1600, ph + 1600), new THREE.MeshLambertMaterial({ color: 0x3f6b2c }));
    outer.rotation.x = -Math.PI / 2; outer.position.set(pw / 2, -0.4, ph / 2); outer.receiveShadow = true;
    group.add(outer);

    /* ===== stoepen (verhoogd) met stoeprand ===== */
    {
      const g = new Geo(), curb = hx('#a89c8a'), curbLo = hx('#7e7466'), white = [1, 1, 1];
      const isHi = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return false; const t = M.tiles[y * w + x]; return t === TL.WALK || t === TL.BRICK; };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!isHi(x, y)) continue;
        const x0 = x * T, x1 = x0 + T, z0 = y * T, z1 = z0 + T, uv = (a, b) => [a / pw, 1 - b / ph];
        g.quad([x0, WALKH, z1], [x1, WALKH, z1], [x1, WALKH, z0], [x0, WALKH, z0], white, [uv(x0, z1), uv(x1, z1), uv(x1, z0), uv(x0, z0)]);
        if (!isHi(x, y + 1) && y + 1 < h) g.quad([x0, 0, z1], [x1, 0, z1], [x1, WALKH, z1], [x0, WALKH, z1], [curbLo, curbLo, curb, curb]);
        if (!isHi(x, y - 1) && y > 0) g.quad([x1, 0, z0], [x0, 0, z0], [x0, WALKH, z0], [x1, WALKH, z0], [curbLo, curbLo, curb, curb]);
        if (!isHi(x + 1, y) && x + 1 < w) g.quad([x1, 0, z1], [x1, 0, z0], [x1, WALKH, z0], [x1, WALKH, z1], [curbLo, curbLo, curb, curb]);
        if (!isHi(x - 1, y) && x > 0) g.quad([x0, 0, z0], [x0, 0, z1], [x0, WALKH, z1], [x0, WALKH, z0], [curbLo, curbLo, curb, curb]);
      }
      const gm = g.build(), m = new THREE.Mesh(gm, new THREE.MeshLambertMaterial({ vertexColors: true, map: gMat.map }));
      m.receiveShadow = true; m.castShadow = false; group.add(m);
    }

    /* ===== gebouwen ===== */
    const winFrame = hx('#f4f1e6'), glassTop = hx('#cfeefa'), glassBot = hx('#6ea6c4'), glassNight = hx('#2f4560');
    function window_(g, gd, x, y, z, ww, hh, o) { // zuidgevel
      o = o || {};
      const fz = z + 0.15, gz = z + 0.3, fr = o.frame ? hx(o.frame) : winFrame;
      g.quad([x - 1, y - 1, fz], [x + ww + 1, y - 1, fz], [x + ww + 1, y + hh + 1, fz], [x - 1, y + hh + 1, fz], fr);
      const gt = o.dark ? hx('#556a80') : glassTop, gb = o.dark ? hx('#26364a') : glassBot;
      g.quad([x, y, gz], [x + ww, y, gz], [x + ww, y + hh, gz], [x, y + hh, gz], [gb, gb, gt, gt]);
      g.quad([x + ww / 2 - 0.4, y, gz + 0.1], [x + ww / 2 + 0.4, y, gz + 0.1], [x + ww / 2 + 0.4, y + hh, gz + 0.1], [x + ww / 2 - 0.4, y + hh, gz + 0.1], fr);
      if (hh > 8) g.quad([x, y + hh * 0.5 - 0.4, gz + 0.1], [x + ww, y + hh * 0.5 - 0.4, gz + 0.1], [x + ww, y + hh * 0.5 + 0.4, gz + 0.1], [x, y + hh * 0.5 + 0.4, gz + 0.1], fr);
      // vensterbank
      gd.box(x - 1.5, y - 1.8, z, x + ww + 1.5, y - 0.9, z + 1.4, mulc(fr, 0.85), { sh: 1 });
      if (o.lit !== false && o.rnd && o.rnd() > 0.45) {
        const lc = o.rnd() > 0.5 ? [1, 0.78, 0.38] : [0.95, 0.62, 0.3];
        litGeo.quad([x, y, gz + 0.2], [x + ww, y, gz + 0.2], [x + ww, y + hh, gz + 0.2], [x, y + hh, gz + 0.2], lc);
        o.litChunk = true;
      }
    }
    const lit = (g, x, y, z, ww, hh, rnd, force) => { if (force || rnd() > 0.45) litGeo.quad([x, y, z + 0.4], [x + ww, y, z + 0.4], [x + ww, y + hh, z + 0.4], [x, y + hh, z + 0.4], rnd() > 0.5 ? [1, 0.78, 0.38] : [0.95, 0.62, 0.3]); };
    const windowL = window_;
    function addSign(text, col, cx, y, z, tilt, wmax) { // bord dat achterover leunt zodat het naar de camera kijkt
      const r = signs.add(text, col), uv = signs.uv(r), ww = Math.min(wmax || 70, r.uw), hh = r.uh * (ww / r.uw);
      const x0 = cx - ww / 2, x1 = cx + ww / 2, a = tilt * Math.PI / 180, dz = Math.sin(a) * hh, dy = Math.cos(a) * hh;
      const c = [1, 1, 1];
      signGeo.quad([x0, y, z], [x1, y, z], [x1, y + dy, z - dz], [x0, y + dy, z - dz], c, [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
      return { dy, dz, hh };
    }

    function building(s) {
      const k = s.key, x0 = s.fx, x1 = s.fx + s.fw, z1 = s.y, z0 = s.y - s.fh, W = x1 - x0, Dp = z1 - z0;
      const kind = k.kind, seed = k.seed || 1, rnd = GT.seeded(seed * 131 + k.w * 7 + k.h);
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const wallc = hx(k.wall || '#e6dcc8'), roofc = hx(k.roof || '#8a5a3a');
      const glassy = wallc[2] > wallc[0] + 0.03 && kind !== 'house';
      let H = kind === 'tall' ? 48 + (seed % 3) * 8 : kind === 'house' ? 25 : kind === 'shop' ? 27 : 30;
      if (k.roofType === 'oval') return stadium(s);
      const factory = k.roofType === 'saw';
      const wallMat = kind === 'house' ? 'siding' : factory ? 'brick' : kind === 'tall' ? (glassy ? 'stucco' : 'brick') : 'stucco';
      const g = (m) => G(m, cx, cz), gd = g('deco'), gp = g('plain');
      const doorCx = x0 + Math.floor(k.w / 2) * 16 + 8;
      g(wallMat).box(x0, 0, z0, x1, H, z1, wallc, { tex: true, sh: 0.74, skip: 't' });

      /* dak */
      if ((k.roofType || (kind === 'house' ? 'pitch' : 'flat')) === 'pitch') {
        const rise = 12 + ((rnd() * 4) | 0);
        g('shingle').gable(x0, z0, x1, z1, H, rise, roofc, { ovx: 2, ovz: 3 });
        g(wallMat).gableEnds(x0, z0, x1, z1, H, rise, wallc, true);
        if (k.chimney !== false) {
          const chx = x0 + 6 + rnd() * (W - 16);
          gp.box(chx, H + rise * 0.2, cz - 5, chx + 5, H + rise + 6, cz, '#9a4a3a', { sh: 0.9 });
          gp.box(chx - 0.8, H + rise + 6, cz - 5.8, chx + 5.8, H + rise + 7.4, cz + 0.8, '#b86a58', { sh: 1 });
          gp.box(chx + 1, H + rise + 7.4, cz - 4, chx + 4, H + rise + 7.8, cz - 1, '#2a2020', { sh: 1 });
        }
      } else if (k.roofType === 'saw') {
        const n = Math.max(2, Math.floor(W / 12)), tw = W / n, rise = 8;
        for (let i = 0; i < n; i++) {
          const xa = x0 + i * tw, xb = xa + tw, U = 1 / 16;
          g('metal').quad([xa, H, z1 + 1], [xb, H + rise, z1 + 1], [xb, H + rise, z0 - 1], [xa, H, z0 - 1], mulc(roofc, 1.05), [[xa * U, 0], [xb * U, 0], [xb * U, (z1 - z0) * U], [xa * U, (z1 - z0) * U]]);
          gp.quad([xb, H, z1 + 1], [xb, H, z0 - 1], [xb, H + rise, z0 - 1], [xb, H + rise, z1 + 1], [hx('#7aa8c0'), hx('#7aa8c0'), hx('#b8e0f0'), hx('#b8e0f0')]);
          gp.tri([xa, H, z1 + 1], [xb, H, z1 + 1], [xb, H + rise, z1 + 1], mulc(roofc, 0.8));
        }
        g('tar').box(x0 - 0.5, H - 1, z0 - 1, x1 + 0.5, H, z1 + 1, mulc(wallc, 0.7), { sh: 1 });
      } else {
        // plat dak met opstaande rand en dakspullen
        g('tar').quad([x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0], roofc, [[x0 / 16, z1 / 16], [x1 / 16, z1 / 16], [x1 / 16, z0 / 16], [x0 / 16, z0 / 16]]);
        const pc = mulc(wallc, 1.06), pa = 1.8;
        gp.box(x0, H, z1 - 1, x1, H + pa, z1, pc, { sh: 0.9, skip: 'n' });
        gp.box(x0, H, z0, x1, H + pa, z0 + 1, pc, { sh: 0.9, skip: 's' });
        gp.box(x0, H, z0 + 1, x0 + 1, H + pa, z1 - 1, pc, { sh: 0.9 });
        gp.box(x1 - 1, H, z0 + 1, x1, H + pa, z1 - 1, pc, { sh: 0.9 });
        const nAC = 1 + ((rnd() * 3) | 0);
        for (let i = 0; i < nAC; i++) {
          const ax = x0 + 6 + rnd() * (W - 20), az = z0 + 5 + rnd() * (Dp - 16);
          gp.box(ax, H, az, ax + 8, H + 4.5, az + 6, '#b9bec6', { sh: 0.85 });
          gp.box(ax + 0.5, H + 4.5, az + 0.5, ax + 7.5, H + 5, az + 5.5, '#8d939c', { sh: 1 });
          gd.box(ax + 1, H + 1, az + 6, ax + 7, H + 3.5, az + 6.2, '#6a7078', { sh: 1, skip: 'ntew' });
        }
        if (kind === 'tall' && rnd() > 0.4) {
          const wx = x1 - 14, wz = z0 + 8;
          gp.cyl(wx, wz, 4.5, H, H + 9, 8, '#a8836a', { sh: 0.8, top: '#7a5a4a' });
          gp.cone(wx, wz, 5.4, H + 9, H + 12.5, 8, '#6a4a3a');
          [[-3, -3], [3, -3], [-3, 3], [3, 3]].forEach((o) => gp.box(wx + o[0] - 0.4, H - 0.2, wz + o[1] - 0.4, wx + o[0] + 0.4, H + 1, wz + o[1] + 0.4, '#4a4a52', { sh: 1 }));
        }
        if (kind === 'tall' && rnd() > 0.5) { gp.box(x0 + 8, H, z1 - 7, x0 + 9, H + 14, z1 - 6, '#5a5a62', { sh: 1 }); gp.box(x0 + 5, H + 10, z1 - 7, x0 + 12, H + 10.8, z1 - 6, '#5a5a62', { sh: 1 }); }
      }

      /* emblemen */
      if (k.emblem === 'cross') {
        const ex = cx, ez = cz, y = H + 0.2, c = hx('#d22'), wh = hx('#fff');
        gd.quad([ex - 9, y, ez + 9], [ex + 9, y, ez + 9], [ex + 9, y, ez - 9], [ex - 9, y, ez - 9], wh);
        gd.quad([ex - 3, y + 0.15, ez + 8], [ex + 3, y + 0.15, ez + 8], [ex + 3, y + 0.15, ez - 8], [ex - 3, y + 0.15, ez - 8], c);
        gd.quad([ex - 8, y + 0.15, ez + 3], [ex + 8, y + 0.15, ez + 3], [ex + 8, y + 0.15, ez - 3], [ex - 8, y + 0.15, ez - 3], c);
      }
      if (k.emblem === 'stripe') {
        gd.quad([x0, H - 7, z1 + 0.2], [x1, H - 7, z1 + 0.2], [x1, H - 4, z1 + 0.2], [x0, H - 4, z1 + 0.2], hx('#2f5bd8'));
        gd.quad([x0, H - 4, z1 + 0.2], [x1, H - 4, z1 + 0.2], [x1, H - 3, z1 + 0.2], [x0, H - 3, z1 + 0.2], hx('#f2f2f2'));
      }
      if (k.emblem === 'chimneys') {
        [0.15, 0.4].forEach((p) => { const px = x0 + W * p; gp.cyl(px + 3, cz, 3.2, H, H + 30, 8, '#8a4a3a', { sh: 0.8, top: '#2a2224' }); gp.cyl(px + 3, cz, 3.8, H + 27, H + 30, 8, '#b86a58', { sh: 0.9, top: '#2a2224' }); });
      }
      if (k.emblem === 'flag') {
        const fx = x1 - 8, fz = z1 - 6;
        gp.box(fx, H, fz, fx + 1, H + 20, fz + 1, '#ccc', { sh: 1 });
        gd.quad([fx + 1, H + 18, fz + 0.5], [fx + 9, H + 18, fz + 0.5], [fx + 9, H + 20, fz + 0.5], [fx + 1, H + 20, fz + 0.5], hx('#c33'));
        gd.quad([fx + 1, H + 16, fz + 0.5], [fx + 9, H + 16, fz + 0.5], [fx + 9, H + 18, fz + 0.5], [fx + 1, H + 18, fz + 0.5], hx('#fff'));
        gd.quad([fx + 1, H + 14, fz + 0.5], [fx + 9, H + 14, fz + 0.5], [fx + 9, H + 16, fz + 0.5], [fx + 1, H + 16, fz + 0.5], hx('#2f5bd8'));
      }

      /* gevel: ramen */
      const wopt = { rnd }, glassH = 8, doorW = 7;
      const dark = !!(k.wall && (wallc[0] + wallc[1] + wallc[2]) < 1.3);
      if (kind === 'house') {
        const wpos = [x0 + 7, doorCx - 21, doorCx + 12, x1 - 14].filter((x, i, a) => x >= x0 + 4 && x + 8 <= x1 - 4 && Math.abs(x + 3.5 - doorCx) > 10 && a.indexOf(x) === i);
        wpos.forEach((x) => {
          windowL(gd, gd, x, 10, z1, 7, glassH, wopt);
          if (k.shutters) { const sc = hx(k.shutters); gd.box(x - 3.4, 9, z1, x - 1.4, 18, z1 + 0.8, sc, { sh: 1 }); gd.box(x + 8.4, 9, z1, x + 10.4, 18, z1 + 0.8, sc, { sh: 1 }); }
        });
      } else if (kind === 'shop' && k.garage) {
        /* garagebox: groot rolluik met lamellen, waarschuwingsband en een lamp erboven */
        const rw = Math.min(W - 6, 34), rh = 16, rx0 = doorCx - rw / 2, rx1 = doorCx + rw / 2, zz = z1 + 0.25;
        gd.quad([rx0 - 1.6, 0, zz], [rx1 + 1.6, 0, zz], [rx1 + 1.6, rh + 1.8, zz], [rx0 - 1.6, rh + 1.8, zz], hx('#262a32'));
        const nl = 8, sh = rh / nl;
        for (let i = 0; i < nl; i++) {
          const y0 = i * sh, c = i % 2 ? hx('#cdd2da') : hx('#aeb5c0');
          gd.quad([rx0, y0, z1 + 0.45], [rx1, y0, z1 + 0.45], [rx1, y0 + sh - 0.4, z1 + 0.45], [rx0, y0 + sh - 0.4, z1 + 0.45], [mulc(c, 0.85), mulc(c, 0.85), c, c]);
        }
        gd.box(rx0 + rw * 0.4, 5.2, z1, rx0 + rw * 0.6, 5.9, z1 + 1.2, '#2a2e36', { sh: 1 });   // handgreep
        const ns = Math.max(4, Math.round(rw / 3.4)), sw2 = (rw + 3.2) / ns;
        for (let i = 0; i < ns; i++) {
          const a = rx0 - 1.6 + i * sw2, c = i % 2 ? hx('#1c1c20') : hx('#f2c418');
          gd.quad([a, rh + 1.8, z1 + 0.3], [a + sw2, rh + 1.8, z1 + 0.3], [a + sw2, rh + 4.4, z1 + 0.3], [a, rh + 4.4, z1 + 0.3], c);
        }
        gd.box(doorCx - 1.5, rh + 5, z1, doorCx + 1.5, rh + 6.4, z1 + 3.2, '#3a3f4a', { sh: 1 });          // lamp
        litGeo.quad([doorCx - 1.2, rh + 5.1, z1 + 3.3], [doorCx + 1.2, rh + 5.1, z1 + 3.3], [doorCx + 1.2, rh + 6.2, z1 + 3.3], [doorCx - 1.2, rh + 6.2, z1 + 3.3], [1, 0.9, 0.6]);
        gd.box(x0 + 1, 0, z1, x1 - 1, 2.4, z1 + 0.6, mulc(wallc, 0.72), { sh: 1, skip: 'nt' });
      } else if (kind === 'shop') {
        const bw = 15, by = 4, bh = 11;
        const left = doorCx - 5 - bw - 3, right = doorCx + 5 + 3;
        [left, right].forEach((x) => { if (x >= x0 + 3 && x + bw <= x1 - 3) { window_(gd, gd, x, by, z1, bw, bh, { frame: '#e8e4d8', rnd }); lit(gd, x, by, z1, bw, bh, rnd, true); } });
        // etalage-onderkant
        gd.box(x0 + 1, 0, z1, x1 - 1, 3.2, z1 + 0.6, mulc(wallc, 0.72), { sh: 1, skip: 'nt' });
        // luifel (schuin, gestreept)
        if (k.awning || true) {
          const ac = hx(k.awning || '#e8403a'), aw = Math.min(W - 6, 56), ax0 = cx - aw / 2, n = Math.round(aw / 5), sw = aw / n, y1 = 21, y2 = 16.5, zz = z1 + 6.5;
          for (let i = 0; i < n; i++) {
            const c = i % 2 ? [0.96, 0.96, 0.94] : ac;
            gd.quad([ax0 + i * sw, y2, zz], [ax0 + (i + 1) * sw, y2, zz], [ax0 + (i + 1) * sw, y1, z1 + 0.3], [ax0 + i * sw, y1, z1 + 0.3], c);
          }
          gd.quad([ax0, y2 - 1.4, zz], [ax0 + aw, y2 - 1.4, zz], [ax0 + aw, y2, zz], [ax0, y2, zz], mulc(ac, 0.7));
        }
      } else { // flat / tall
        const floorH = kind === 'tall' ? 11.5 : 12, rows = Math.max(1, Math.floor((H - 6) / floorH));
        if (glassy && kind === 'tall') {
          // kantoorgevel: doorlopende raamstroken met stijlen
          for (let r = 0; r < rows; r++) {
            const y = 5 + r * floorH, hh = floorH - 4.5;
            if (r === 0) continue;
            gd.quad([x0 + 2, y, z1 + 0.25], [x1 - 2, y, z1 + 0.25], [x1 - 2, y + hh, z1 + 0.25], [x0 + 2, y + hh, z1 + 0.25], [hx('#27384c'), hx('#27384c'), hx('#7aa4c0'), hx('#7aa4c0')]);
            for (let x = x0 + 2; x < x1 - 2; x += 8) gd.quad([x, y, z1 + 0.35], [x + 0.9, y, z1 + 0.35], [x + 0.9, y + hh, z1 + 0.35], [x, y + hh, z1 + 0.35], mulc(wallc, 1.15));
            for (let x = x0 + 4; x < x1 - 4; x += 8) if (rnd() > 0.55) litGeo.quad([x, y, z1 + 0.5], [x + 7, y, z1 + 0.5], [x + 7, y + hh, z1 + 0.5], [x, y + hh, z1 + 0.5], [1, 0.8, 0.45]);
          }
        } else {
          const nWin = Math.max(1, Math.floor((W - 8) / 14)), step = (W - 10) / nWin;
          for (let r = 0; r < rows; r++) {
            const y = (r === 0 ? 4.5 : 4.5 + r * floorH);
            for (let i = 0; i < nWin; i++) {
              const wx = x0 + 5 + i * step + 1;
              if (r === 0 && wx + 8 > doorCx - 6 && wx < doorCx + 6) continue;
              windowL(gd, gd, wx, y, z1, 8, 7, wopt);
            }
          }
        }
        if (k.awning && kind !== 'shop') {
          const ac = hx(k.awning), aw = 22, ax0 = doorCx - aw / 2, n = 5, sw = aw / n, y1 = 15, y2 = 11.5, zz = z1 + 5;
          for (let i = 0; i < n; i++) gd.quad([ax0 + i * sw, y2, zz], [ax0 + (i + 1) * sw, y2, zz], [ax0 + (i + 1) * sw, y1, z1 + 0.3], [ax0 + i * sw, y1, z1 + 0.3], i % 2 ? [0.96, 0.96, 0.94] : ac);
        }
      }
      /* zijramen zodat de zijkanten niet leeg zijn */
      if (kind === 'house') {
        const zc = cz - 3;
        [[x1, 1], [x0, -1]].forEach((o) => {
          const x = o[0] + o[1] * 0.2;
          const f = (a, b, c2, d2, col) => { /* vlak op oost/west gevel */ };
          if (o[1] > 0) { gd.quad([x + 0.15, 10, zc + 3.5], [x + 0.15, 10, zc - 3.5], [x + 0.15, 18, zc - 3.5], [x + 0.15, 18, zc + 3.5], hx('#f4f1e6')); gd.quad([x + 0.3, 11, zc + 2.5], [x + 0.3, 11, zc - 2.5], [x + 0.3, 17, zc - 2.5], [x + 0.3, 17, zc + 2.5], [glassBot, glassBot, glassTop, glassTop]); }
          else { gd.quad([x - 0.15, 10, zc - 3.5], [x - 0.15, 10, zc + 3.5], [x - 0.15, 18, zc + 3.5], [x - 0.15, 18, zc - 3.5], hx('#f4f1e6')); gd.quad([x - 0.3, 11, zc - 2.5], [x - 0.3, 11, zc + 2.5], [x - 0.3, 17, zc + 2.5], [x - 0.3, 17, zc - 2.5], [glassBot, glassBot, glassTop, glassTop]); }
        });
      }

      /* deur */
      if (k.door !== false) {
        const dh = Math.min(12, H * 0.45), dc = hx(k.doorCol || '#c8402a'), dx0 = doorCx - doorW / 2, dx1 = doorCx + doorW / 2;
        gd.quad([dx0 - 1, 0, z1 + 0.2], [dx1 + 1, 0, z1 + 0.2], [dx1 + 1, dh + 1, z1 + 0.2], [dx0 - 1, dh + 1, z1 + 0.2], hx('#2a1c14'));
        gd.quad([dx0, 0, z1 + 0.35], [dx1, 0, z1 + 0.35], [dx1, dh, z1 + 0.35], [dx0, dh, z1 + 0.35], [mulc(dc, 0.8), mulc(dc, 0.8), dc, dc]);
        if (kind === 'shop' || k.glassDoor) gd.quad([dx0 + 1, dh * 0.35, z1 + 0.5], [dx1 - 1, dh * 0.35, z1 + 0.5], [dx1 - 1, dh - 1, z1 + 0.5], [dx0 + 1, dh - 1, z1 + 0.5], [glassBot, glassBot, glassTop, glassTop]);
        gd.quad([dx1 - 1.6, dh * 0.45, z1 + 0.6], [dx1 - 0.8, dh * 0.45, z1 + 0.6], [dx1 - 0.8, dh * 0.45 + 0.8, z1 + 0.6], [dx1 - 1.6, dh * 0.45 + 0.8, z1 + 0.6], hx('#f0d040'));
        gd.box(dx0 - 2, 0, z1, dx1 + 2, WALKH * 0.6, z1 + 2.2, '#9a9288', { sh: 1 });
        if (kind === 'house') { // klein afdakje boven de deur
          const rc = mulc(roofc, 0.9);
          g('shingle').quad([dx0 - 3, 15, z1 + 5.5], [dx1 + 3, 15, z1 + 5.5], [dx1 + 3, 18, z1 + 0.2], [dx0 - 3, 18, z1 + 0.2], rc, [[0, 0], [1, 0], [1, 0.5], [0, 0.5]]);
          gd.quad([dx0 - 3, 14, z1 + 5.5], [dx1 + 3, 14, z1 + 5.5], [dx1 + 3, 15, z1 + 5.5], [dx0 - 3, 15, z1 + 5.5], mulc(rc, 0.6));
        }
      }

      /* bord op het dak (leunt naar achteren, kijkt naar de camera) */
      if (k.sign) {
        const t = String(k.sign).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), top = H + (k.roofType ? 0 : 0) + (kind === 'tall' || kind === 'flat' ? 1.8 : 1.8);
        const sg = addSign(t, k.signCol || '#ffd23f', cx, top, z1 - 0.6, 28, Math.min(W - 4, 80));
        // steunen
        const sw = Math.min(W - 4, 80) / 2 - 4;
        gp.box(cx - sw, H, z1 - 1.6, cx - sw + 0.8, H + 1.8, z1 - 0.8, '#222', { sh: 1 });
        gp.box(cx + sw, H, z1 - 1.6, cx + sw + 0.8, H + 1.8, z1 - 0.8, '#222', { sh: 1 });
      }
    }

    function stadium(s) {
      const k = s.key, x0 = s.fx, x1 = s.fx + s.fw, z1 = s.y, z0 = s.y - s.fh, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = s.fw / 2 - 2, b = s.fh / 2 - 2, H = 26;
      const g = G('stucco', cx, cz), gp = G('plain', cx, cz), gd = G('deco', cx, cz), N = 36;
      const wc = hx(k.wall || '#aab4c0'), rim = hx('#d6dae0');
      const pt = (rx, rz, y, i) => { const t = (i / N) * Math.PI * 2; return [cx + Math.cos(t) * rx, y, cz + Math.sin(t) * rz]; };
      for (let i = 0; i < N; i++) {
        const lo = mulc(wc, 0.78);
        // buitenmuur
        const o0 = pt(a, b, 0, i), o1 = pt(a, b, 0, i + 1), t0 = pt(a, b, H, i), t1 = pt(a, b, H, i + 1);
        g.quad(o1, o0, t0, t1, [lo, lo, wc, wc], [[i * 4 / 16, 0], [(i + 1) * 4 / 16, 0], [(i + 1) * 4 / 16, H / 16], [i * 4 / 16, H / 16]]);
        // dakrand
        const i0 = pt(a - 12, b - 9, H, i), i1 = pt(a - 12, b - 9, H, i + 1);
        gp.quad(i0, i1, t1, t0, rim);
        // tribune (schuin naar beneden)
        const s0 = pt(a - 34, b - 25, 6, i), s1 = pt(a - 34, b - 25, 6, i + 1);
        const sc = i % 2 ? hx('#3a5ab8') : hx('#e8e8f0');
        gp.quad(i1, i0, s0, s1, [mulc(sc, 1.1), mulc(sc, 1.1), mulc(sc, 0.85), mulc(sc, 0.85)]);
      }
      // veld
      const pc = hx('#4f9a3a'); gp.disc(cx, cz, a - 34, b - 25, 6.2, N, pc);
      const lw = 0.5, fx0 = cx - (a - 46), fx1 = cx + (a - 46), fz0 = cz - (b - 34), fz1 = cz + (b - 34), lc = hx('#eef6e6');
      [[fx0, fz0, fx1, fz0 + lw], [fx0, fz1 - lw, fx1, fz1], [fx0, fz0, fx0 + lw, fz1], [fx1 - lw, fz0, fx1, fz1], [cx - lw / 2, fz0, cx + lw / 2, fz1]].forEach((r) => gd.quad([r[0], 6.5, r[3]], [r[2], 6.5, r[3]], [r[2], 6.5, r[1]], [r[0], 6.5, r[1]], lc));
      // lichtmasten
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((o) => {
        const px = cx + o[0] * (a - 8), pz = cz + o[1] * (b - 5);
        gp.box(px - 1, H, pz - 1, px + 1, H + 22, pz + 1, '#8a8f98', { sh: 1 });
        gp.box(px - 4, H + 22, pz - 2, px + 4, H + 26, pz + 2, '#e8ecf0', { sh: 0.9 });
        lamps.push([px, H + 24, pz, 1.6]);
      });
      // ingang (zuid, midden)
      const dxm = x0 + Math.floor(k.w / 2) * 16 + 8, sz = z1 - 4;
      gd.box(dxm - 14, 0, sz, dxm + 14, 12, sz + 3, '#7a808a', { sh: 0.85 });
      gd.quad([dxm - 5, 0, sz + 3.2], [dxm + 5, 0, sz + 3.2], [dxm + 5, 10, sz + 3.2], [dxm - 5, 10, sz + 3.2], hx('#1c1c24'));
      const sgn = addSign('STADION', k.signCol || '#ff6a6a', cx, 12.5, sz + 3.2, 20, 40);
    }

    M.statics.forEach((s) => {
      if (s.k === 'b') building(s);
    });

    /* ===== bomen en struiken ===== */
    const tcache = {};
    function tree(s) {
      const rnd = rndAt(Math.round(s.x), Math.round(s.y)), x = s.x, z = s.y, g = G('leaf', x, z), gp = G('plain', x, z);
      const kind = s.kind;
      if (kind === 'oak') {
        const th = 12 + rnd() * 3;
        gp.box(x - 1.8, 0, z - 1.8, x + 1.8, th, z + 1.8, '#6b4524', { sh: 0.6 });
        gp.box(x - 2.8, 0, z - 1.0, x + 2.8, 2.4, z + 1.0, '#6b4524', { sh: 0.6 });
        gp.box(x - 1.0, 0, z - 2.8, x + 1.0, 2.4, z + 2.8, '#6b4524', { sh: 0.6 });
        gp.box(x + 0.5, th - 5, z - 0.6, x + 5.5, th - 3.6, z + 0.6, '#6b4524', { sh: 1 });
        const dark = rnd() > 0.5 ? '#2f5f25' : '#35692a', light = rnd() > 0.5 ? '#8ccc58' : '#7cc050';
        g.blob(x, th + 10, z, 11, 9.5, 11, dark, light, rnd, 1, 0.16);
        const nb = 4 + ((rnd() * 3) | 0);
        for (let i = 0; i < nb; i++) {
          const a = rnd() * 6.283, r = 6 + rnd() * 5, yy = th + 4 + rnd() * 12, rr = 5 + rnd() * 3.5;
          g.blob(x + Math.cos(a) * r, yy, z + Math.sin(a) * r, rr, rr * 0.9, rr, dark, light, rnd, 0, 0.2);
        }
      } else if (kind === 'pine') {
        gp.box(x - 1.4, 0, z - 1.4, x + 1.4, 8, z + 1.4, '#5a3a1c', { sh: 0.6 });
        const cols = ['#2f6a3a', '#3a7d44', '#2a6034', '#418a4c'];
        for (let i = 0; i < 4; i++) g.cone(x, z, 9.5 - i * 1.7, 6 + i * 7, 19 + i * 7, 7, cols[i], { sh: 0.7 });
      } else if (kind === 'palm') {
        const lean = 0;
        const segs = 7;
        let px = x, pz = z;
        for (let i = 0; i < segs; i++) {
          const t0 = i / segs, t1 = (i + 1) / segs, y0 = t0 * 34, y1 = t1 * 34, ox0 = Math.sin(t0 * 1.6) * lean, ox1 = Math.sin(t1 * 1.6) * lean, r0 = 1.9 - t0 * 0.5, r1 = 1.9 - t1 * 0.5;
          const c = i % 2 ? '#8a6a3a' : '#6e5230';
          gp.cyl(x + ox0, z, r0, y0, y1, 5, c, { r1: r1, sh: 0.7, top: c, open: true });
          px = x + ox1;
        }
        const top = 34, f = G('frond', x, z);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * 6.283 + rnd() * 0.3, len = 15 + rnd() * 4, c1 = i % 2 ? '#2f8a3a' : '#3fa04a', c2 = '#7fd45a';
          const dx = Math.cos(a), dz = Math.sin(a), nx = -dz, nz = dx;
          const p0 = [px, top, z], m1 = [px + dx * len * 0.5, top + 3.2, z + dz * len * 0.5], m2 = [px + dx * len, top - 5, z + dz * len];
          const wv = 2.8;
          f.quad([p0[0] - nx * 0.6, p0[1], p0[2] - nz * 0.6], [p0[0] + nx * 0.6, p0[1], p0[2] + nz * 0.6], [m1[0] + nx * wv, m1[1], m1[2] + nz * wv], [m1[0] - nx * wv, m1[1], m1[2] - nz * wv], [hx(c1), hx(c1), hx(c2), hx(c2)]);
          f.tri([m1[0] - nx * wv, m1[1], m1[2] - nz * wv], [m1[0] + nx * wv, m1[1], m1[2] + nz * wv], m2, hx(c2), hx(c2), hx(c1));
        }
        gp.box(px - 1.4, top - 2.5, z - 1.4, px + 1.4, top, z + 1.4, '#7a5a30', { sh: 0.8 });
      }
    }
    function bush(s) {
      const rnd = rndAt(Math.round(s.x), Math.round(s.y)), g = G('leaf', s.x, s.y);
      g.blob(s.x - 1, 3.2, s.y - 1, 5, 3.8, 4.5, '#2f5f25', '#74b848', rnd, 0, 0.15);
      g.blob(s.x + 2.5, 2.6, s.y + 0.5, 3.6, 3, 3.4, '#35692a', '#86c458', rnd, 0, 0.15);
      if (rnd() > 0.55) { const gp = G('plain', s.x, s.y); for (let i = 0; i < 3; i++) { const fx = s.x - 3 + rnd() * 7, fz = s.y - 3 + rnd() * 6; gp.box(fx, 4.2 + rnd() * 1.5, fz, fx + 1, 5.2 + rnd() * 1.5, fz + 1, rnd() > 0.5 ? '#e0524a' : '#f6d85a', { sh: 1 }); } }
    }

    /* ===== props ===== */
    function roadSide(x, z) { // naar welke kant ligt de weg?
      const dirs = [[-1, 0], [1, 0], [0, 1], [0, -1]];
      for (let r = 1; r <= 3; r++) for (const d of dirs) if (tileAt(x + d[0] * T * r, z + d[1] * T * r) === TL.ROAD) return d;
      return [0, 1];
    }
    function prop(s) {
      const x = s.x, z = s.y, e = elev(x, z - 2), gp = G('plain', x, z), gd = G('deco', x, z), kd = s.kind;
      const rnd = rndAt(Math.round(x), Math.round(z));
      const B = (x0, y0, z0, x1, y1, z1, c, o) => gp.box(x + x0, e + y0, z + z0, x + x1, e + y1, z + z1, c, o);
      switch (kd) {
        case 'pole': poles.push({ x, z }); B(-1.3, 0, -1.3, 1.3, 46, 1.3, '#5a3a1e', { sh: 0.7 }); break;
        case 'lamp': case 'light': {
          const d = roadSide(x, z), modern = kd === 'light', hgt = modern ? 36 : 30;
          B(-1, 0, -1, 1, hgt, 1, modern ? '#7a8090' : '#3a3a44', { sh: 0.7 });
          B(-2, 0, -2, 2, 2.2, 2, modern ? '#5a6070' : '#2a2a30', { sh: 0.9 });
          const ax = d[0] * 7, az = d[1] * 7;
          B(Math.min(0, ax) - 0.6, hgt - 1, Math.min(0, az) - 0.6, Math.max(0, ax) + 0.6, hgt + 0.2, Math.max(0, az) + 0.6, modern ? '#7a8090' : '#3a3a44', { sh: 1 });
          gd.box(x + ax - 2.2 + (d[0] ? 0 : 0), e + hgt - 1.8, z + az - 2.2, x + ax + 2.2, e + hgt - 0.9, z + az + 2.2, modern ? '#fff7c0' : '#ffe9a0', { sh: 1 });
          lamps.push([x + ax, e + hgt - 2, z + az, modern ? 1.4 : 1]);
          break;
        }
        case 'mailbox': B(-0.6, 0, -0.6, 0.6, 7, 0.6, '#5a3a1e', { sh: 0.7 }); B(-2.6, 7, -2, 2.6, 11.2, 2, '#3a5ea8', { sh: 0.8 }); B(2.4, 8, -0.6, 3.2, 11.6, 0.6, '#d22', { sh: 1 }); break;
        case 'hydrant': B(-1.8, 0, -1.8, 1.8, 6, 1.8, '#d22', { sh: 0.7 }); B(-2.3, 6, -2.3, 2.3, 7.2, 2.3, '#e44', { sh: 1 }); B(-3.4, 3, -1, 3.4, 4.6, 1, '#d22', { sh: 1 }); B(-1.2, 7.2, -1.2, 1.2, 8.2, 1.2, '#d22', { sh: 1 }); break;
        case 'bench': B(-9, 3, -2.4, 9, 4.4, 2.4, '#8a5a30', { sh: 0.8 }); B(-9, 4.4, -2.8, 9, 8.6, -1.8, '#8a5a30', { sh: 0.8 }); B(-8, 0, -2, -6.6, 3, 2, '#333', { sh: 1 }); B(6.6, 0, -2, 8, 3, 2, '#333', { sh: 1 }); break;
        case 'bin': B(-2.6, 0, -2.6, 2.6, 7, 2.6, '#4a5a4a', { sh: 0.7 }); B(-3, 7, -3, 3, 8, 3, '#2a3a2a', { sh: 1 }); break;
        case 'stop': {
          B(-0.5, 0, -0.5, 0.5, 18, 0.5, '#999', { sh: 0.8 });
          const cz = z + 0.9, cy = e + 19.5, rr = 4.2;
          for (let i = 0; i < 8; i++) { const a0 = (i / 8) * 6.283 + 0.39, a1 = ((i + 1) / 8) * 6.283 + 0.39; gd.tri([x, cy, cz], [x + Math.cos(a0) * rr, cy + Math.sin(a0) * rr, cz], [x + Math.cos(a1) * rr, cy + Math.sin(a1) * rr, cz], hx('#d22')); }
          gd.quad([x - 3, cy - 0.7, cz + 0.1], [x + 3, cy - 0.7, cz + 0.1], [x + 3, cy + 0.7, cz + 0.1], [x - 3, cy + 0.7, cz + 0.1], hx('#fff'));
          break;
        }
        case 'fence': for (let i = 0; i < 4; i++) B(-8 + i * 4 + 0.4, 0, -0.5, -8 + i * 4 + 3, 7, 0.5, '#f4f4f0', { sh: 0.8 }); B(-8, 2.4, -0.7, 8, 3.2, 0.7, '#e8e8e0', { sh: 1 }); B(-8, 5, -0.7, 8, 5.8, 0.7, '#e8e8e0', { sh: 1 }); break;
        case 'hedge': G('leaf', x, z).blob(x, e + 3.5, z, 8, 3.8, 3.4, '#245a22', '#58a84a', rnd, 0, 0.12); break;
        case 'flowers': B(-8, 0, -2.4, 8, 1.8, 2.4, '#6b4a2a', { sh: 0.8 }); for (let i = 0; i < 7; i++) B(-7 + i * 2.2, 1.8, -1.2 + (i % 2) * 1.2, -6.2 + i * 2.2, 3.6 + (i % 3) * 0.6, -0.2 + (i % 2) * 1.2, ['#f0508a', '#f0d040', '#ffffff', '#a060e0'][i % 4], { sh: 1 }); break;
        case 'parasol': {
          B(-0.4, 0, -0.4, 0.4, 20, 0.4, '#ddd', { sh: 0.8 });
          gp.cone(x, z, 11, e + 17, e + 23, 8, '#e8403a', { alt: '#ffffff', sh: 0.8 });
          B(-5, 0, -5, 5, 1.4, 5, '#ddd', { sh: 1 });
          break;
        }
        case 'gnome': B(-1.6, 0, -1.6, 1.6, 4, 1.6, '#2a5ad0', { sh: 0.8 }); B(-1.6, 4, -1.6, 1.6, 6, 1.6, '#e8c8a0', { sh: 0.9 }); gp.cone(x, z, 1.8, e + 6, e + 10, 5, '#d22'); break;
        case 'picnic': B(-11, 5.4, -4, 11, 6.6, 4, '#8a5a30', { sh: 0.8 }); B(-11, 2.6, -7.5, 11, 3.6, -5, '#8a5a30', { sh: 0.8 }); B(-11, 2.6, 5, 11, 3.6, 7.5, '#8a5a30', { sh: 0.8 }); B(-8, 0, -3, -6.6, 5.4, 3, '#6b4524', { sh: 0.8 }); B(6.6, 0, -3, 8, 5.4, 3, '#6b4524', { sh: 0.8 }); break;
        case 'cone': gp.cone(x, z, 2.4, e, e + 7, 6, '#ff6a00'); B(-1.2, 3, -1.2, 1.2, 4, 1.2, '#fff', { sh: 1, skip: 't' }); break;
        case 'tesign': B(-15, 0, -0.5, -14, 14, 0.5, '#333', { sh: 0.8 }); B(14, 0, -0.5, 15, 14, 0.5, '#333', { sh: 0.8 }); {
          const r = signs.add('TE HUUR', '#d22'), uv = signs.uv(r), cz2 = z + 0.8, y0 = e + 6;
          signGeo.quad([x - 14, y0, cz2], [x + 14, y0, cz2], [x + 14, y0 + 10, cz2], [x - 14, y0 + 10, cz2], [1, 1, 1], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
        } break;
        case 'billboard': B(-17, 0, -1, -14, 24, 1, '#555', { sh: 0.8 }); B(14, 0, -1, 17, 24, 1, '#555', { sh: 0.8 }); B(-20, 20, -1.2, 20, 36, 1.2, '#222', { sh: 1 }); {
          const r = signs.add('DURUM SPECIAAL', '#d22'), uv = signs.uv(r), cz2 = z + 1.4, y0 = e + 21.5;
          signGeo.quad([x - 18, y0, cz2], [x + 18, y0, cz2], [x + 18, y0 + 13, cz2], [x - 18, y0 + 13, cz2], [1, 1, 1], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
        } break;
        case 'dirsign': case 'townsign': {
          const town = kd === 'townsign', n = s.items.length, bh = town ? 13 : 13.5, top = (town ? 31 : 20) + n * bh, k = town ? 1.15 : 0.95, sx = town ? (s.sx || 0) : 0;
          s.items.forEach((it, i) => {
            const r = signs.addX(it.t, town ? 'town' : 'dir', it.a), uv = signs.uv(r), ww = r.uw * k, hh = r.uh * k, y0 = e + top - (i + 1) * bh, a = 14 * Math.PI / 180, dz = Math.sin(a) * hh, dy = Math.cos(a) * hh, zf = z + 1.4;
            const bx = x + sx * (ww / 2 - 4), x0 = bx - ww / 2, x1 = bx + ww / 2;   // plaatsnaambord: hangt hoog en steekt uit over de weg, één paal op het trottoir
            signGeo.quad([x0, y0, zf], [x1, y0, zf], [x1, y0 + dy, zf - dz], [x0, y0 + dy, zf - dz], [1, 1, 1], [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
            if (town) {
              const a0 = Math.min(0, bx - x) - 1, a1 = Math.max(0, bx - x) + 1;
              B(a0, y0 - e + 1.2, -0.5, a1, y0 - e + 2.8, 1.0, '#6a6f78', { sh: 0.8 }); B(a0, y0 - e + dy - 3.2, -0.5, a1, y0 - e + dy - 1.6, 1.0, '#6a6f78', { sh: 0.8 });
              B(-1, 0, -1, 1, y0 - e + dy + 1.6, 1, '#6a6f78', { sh: 0.8 }); B(-1.6, 0, -1.6, 1.6, 2.4, 1.6, '#555a62', { sh: 0.8 });
            }
          });
          if (!town) B(-0.8, 0, -0.8, 0.8, top - 1, 0.8, '#6a6f78', { sh: 0.8 });
        } break;
        case 'palmpot': B(-3, 0, -3, 3, 5, 3, '#b5651d', { sh: 0.7 }); G('leaf', x, z).blob(x, e + 8, z, 5, 4, 5, '#2a7a34', '#6fc04e', rnd, 0, 0.2); break;
        case 'tent': B(-15, 0, -8, 15, 14, 8, '#fff', { sh: 0.8 }); B(-15.6, 14, -8.6, 15.6, 15.6, 8.6, '#f0d040', { sh: 1 }); B(-15, 5, 8, 15, 7, 8.4, '#e8403a', { sh: 1, skip: 'nt' }); B(-15, 9, 8, 15, 11, 8.4, '#e8403a', { sh: 1, skip: 'nt' }); gd.box(x - 4, e, z + 8.1, x + 4, e + 9, z + 8.3, '#2a2a40', { sh: 1, skip: 'ntew' }); break;
        default: break;
      }
    }

    M.statics.forEach((s) => {
      if (s.k === 't') tree(s);
      else if (s.k === 'p') { if (s.kind === 'bush') bush(s); else prop(s); }
    });

    /* ===== bouwen: chunks -> meshes ===== */
    chunks.forEach((c) => {
      for (const m in c) {
        const geo = c[m].build(), mesh = new THREE.Mesh(geo, MT[m]);
        mesh.castShadow = m !== 'deco' && m !== 'frond'; mesh.receiveShadow = true;
        group.add(mesh);
      }
    });
    if (litGeo.count) { const m = new THREE.Mesh(litGeo.build(), MT.lit); m.renderOrder = 3; group.add(m); }
    const sgTex = signs.finish(); MT.sign.map = sgTex; MT.sign.needsUpdate = true;
    if (signGeo.count) { const m = new THREE.Mesh(signGeo.build(), MT.sign); m.receiveShadow = false; m.castShadow = true; group.add(m); }

    /* ===== stroomdraden ===== */
    {
      const pos = [], key = (x, z) => Math.round(x) + ',' + Math.round(z), set = new Set(poles.map((p) => key(p.x, p.z)));
      const seg = (a, b, off, along) => {
        const N = 8, sag = Math.hypot(b.x - a.x, b.z - a.z) * 0.035;
        const y0 = R.groundH(M, a.x, a.z - 2) + (off === 0 ? 38.2 : 44.4);
        let prev = null;
        for (let i = 0; i <= N; i++) {
          const t = i / N, x = a.x + (b.x - a.x) * t + (along === 'z' ? off : 0), z = a.z + (b.z - a.z) * t + (along === 'x' ? off : 0), y = y0 - Math.sin(t * Math.PI) * sag;
          if (prev) pos.push(prev[0], prev[1], prev[2], x, y, z);
          prev = [x, y, z];
        }
      };
      poles.forEach((p) => {
        const n = poles.find((q) => Math.abs(q.x - p.x) < 1 && Math.abs(q.z - (p.z + 144)) < 1), e = poles.find((q) => Math.abs(q.z - p.z) < 1 && Math.abs(q.x - (p.x + 160)) < 1);
        [-6, 0, 6].forEach((off) => {
          if (n) seg(p, n, off, 'z');
          if (e) seg(p, e, off, 'x');
        });
      });
      // de losse arm-boxen hierboven zijn net aan 'plain' toegevoegd; chunks zijn al gebouwd, dus extra mesh voor de palen-armen
      // (we bouwen die opnieuw hieronder)
      if (pos.length) {
        const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x231c2c })); lines.frustumCulled = false; group.add(lines);
      }
    }
    // dwarsarmen (na de chunk-build, dus apart)
    {
      const ga = new Geo(), set = new Set(poles.map((p) => Math.round(p.x) + ',' + Math.round(p.z)));
      poles.forEach((p) => {
        const hz = set.has(Math.round(p.x + 160) + ',' + Math.round(p.z)) || set.has(Math.round(p.x - 160) + ',' + Math.round(p.z));
        const c = '#5a3a1e', e = R.groundH(M, p.x, p.z - 2);
        if (hz) { ga.box(p.x - 0.7, e + 43, p.z - 9, p.x + 0.7, e + 44.4, p.z + 9, c, { sh: 1 }); ga.box(p.x - 0.6, e + 37, p.z - 6.5, p.x + 0.6, e + 38.2, p.z + 6.5, c, { sh: 1 }); }
        else { ga.box(p.x - 9, e + 43, p.z - 0.7, p.x + 9, e + 44.4, p.z + 0.7, c, { sh: 1 }); ga.box(p.x - 6.5, e + 37, p.z - 0.6, p.x + 6.5, e + 38.2, p.z + 0.6, c, { sh: 1 }); }
        [-6, 0, 6].forEach((off) => { const ix = hz ? p.x : p.x + off, iz = hz ? p.z + off : p.z, yy = off === 0 ? 44.4 : 44.4; ga.box(ix - 0.5, e + yy, iz - 0.5, ix + 0.5, e + yy + 1.6, iz + 0.5, '#e6e6e6', { sh: 1 }); });
      });
      if (ga.count) { const m = new THREE.Mesh(ga.build(), MT.plain); m.castShadow = true; group.add(m); }
    }

    /* ===== lantaarn-gloed ('s nachts) ===== */
    const glowTex = R.tex.fx();
    let glowPts = null, poolMesh = null;
    if (lamps.length) {
      const pp = new Float32Array(lamps.length * 3);
      lamps.forEach((l, i) => { pp[i * 3] = l[0]; pp[i * 3 + 1] = l[1]; pp[i * 3 + 2] = l[2]; });
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
      glowPts = new THREE.Points(pg, new THREE.PointsMaterial({ map: R.tex.glowTex(), size: 34, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd890, opacity: 0 }));
      glowPts.frustumCulled = false; group.add(glowPts);
      const gpool = new Geo(), pc = [1, 0.8, 0.5];
      lamps.forEach((l) => { const e = elev(l[0], l[2]), r = 30 * l[3]; gpool.quad([l[0] - r, e + 0.25, l[2] + r], [l[0] + r, e + 0.25, l[2] + r], [l[0] + r, e + 0.25, l[2] - r], [l[0] - r, e + 0.25, l[2] - r], pc, [[0, 0], [1, 0], [1, 1], [0, 1]]); });
      MT.pools.map = R.tex.glowTex(); MT.pools.needsUpdate = true;
      poolMesh = new THREE.Mesh(gpool.build(), MT.pools); poolMesh.frustumCulled = false; poolMesh.renderOrder = 2; group.add(poolMesh);
    }

    return {
      group, lamps, glowPts, poolMesh, ground,
      dispose() { group.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); gMat.map.dispose(); gMat.dispose(); },
    };
  };
})();
