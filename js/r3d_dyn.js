/* GTArge - 3D: bewegende dingen (personen, auto's, pickups, kogels, deeltjes, markeringen) en de tekst-overlay */
(function () {
  'use strict';
  const GT = window.GT, THREE = window.THREE, S = GT.S, T = 16;
  const R = (GT.r3d = GT.r3d || {});
  const hx = R.hx, mulc = R.mulc, mixc = R.mixc;
  const PI = Math.PI;

  /* ---------- kleine 3x4-matrix helpers (geen allocaties per frame) ---------- */
  const M3 = () => new Float64Array(12);
  function ident(o) { o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0; o[4] = 0; o[5] = 1; o[6] = 0; o[7] = 0; o[8] = 0; o[9] = 0; o[10] = 1; o[11] = 0; return o; }
  const tmpM = M3();
  function mul(a, b, o) {
    const t = tmpM;
    for (let r = 0; r < 3; r++) {
      const a0 = a[r * 4], a1 = a[r * 4 + 1], a2 = a[r * 4 + 2];
      t[r * 4] = a0 * b[0] + a1 * b[4] + a2 * b[8];
      t[r * 4 + 1] = a0 * b[1] + a1 * b[5] + a2 * b[9];
      t[r * 4 + 2] = a0 * b[2] + a1 * b[6] + a2 * b[10];
      t[r * 4 + 3] = a0 * b[3] + a1 * b[7] + a2 * b[11] + a[r * 4 + 3];
    }
    for (let i = 0; i < 12; i++) o[i] = t[i];
    return o;
  }
  function tr(o, x, y, z) { ident(o); o[3] = x; o[7] = y; o[11] = z; return o; }
  function rotY(o, a) { const c = Math.cos(a), s = Math.sin(a); ident(o); o[0] = c; o[2] = s; o[8] = -s; o[10] = c; return o; }
  function rotZ(o, a) { const c = Math.cos(a), s = Math.sin(a); ident(o); o[0] = c; o[1] = -s; o[4] = s; o[5] = c; return o; }
  function rotX(o, a) { const c = Math.cos(a), s = Math.sin(a); ident(o); o[5] = c; o[6] = -s; o[9] = s; o[10] = c; return o; }

  /* ---------- dynamische mesh ---------- */
  class Dyn {
    constructor(maxV, material, rgba) {
      this.max = maxV; this.n = 0; this.cs = rgba ? 4 : 3;
      this.pos = new Float32Array(maxV * 3); this.nor = new Float32Array(maxV * 3); this.col = new Float32Array(maxV * this.cs); this.uv = new Float32Array(maxV * 2);
      const g = new THREE.BufferGeometry();
      this.ap = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
      this.an = new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage);
      this.ac = new THREE.BufferAttribute(this.col, this.cs).setUsage(THREE.DynamicDrawUsage);
      this.au = new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', this.ap); g.setAttribute('normal', this.an); g.setAttribute('color', this.ac); g.setAttribute('uv', this.au);
      g.setDrawRange(0, 0);
      this.geo = g; this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false;
      this.u0 = 0.01; this.v0 = 0.99;
    }
    reset() { this.n = 0; }
    vert(x, y, z, nx, ny, nz, c, a, u, v) {
      const i = this.n++, p = i * 3, k = i * this.cs;
      this.pos[p] = x; this.pos[p + 1] = y; this.pos[p + 2] = z; this.nor[p] = nx; this.nor[p + 1] = ny; this.nor[p + 2] = nz;
      this.col[k] = c[0]; this.col[k + 1] = c[1]; this.col[k + 2] = c[2]; if (this.cs === 4) this.col[k + 3] = a;
      this.uv[i * 2] = u; this.uv[i * 2 + 1] = v;
    }
    /* vlak uit 4 hoekpunten (wereld), met normaal; uv = [u0,v0,u1,v1] */
    face(a, b, c, d, nx, ny, nz, col, alpha, uv) {
      const u0 = uv[0], v0 = uv[1], u1 = uv[2], v1 = uv[3];
      this.vert(a[0], a[1], a[2], nx, ny, nz, col, alpha, u0, v0); this.vert(b[0], b[1], b[2], nx, ny, nz, col, alpha, u1, v0); this.vert(c[0], c[1], c[2], nx, ny, nz, col, alpha, u1, v1);
      this.vert(a[0], a[1], a[2], nx, ny, nz, col, alpha, u0, v0); this.vert(c[0], c[1], c[2], nx, ny, nz, col, alpha, u1, v1); this.vert(d[0], d[1], d[2], nx, ny, nz, col, alpha, u0, v1);
    }
    /* doos met middelpunt in de lokale oorsprong van matrix m en halve afmetingen (hx,hy,hz). o.fuv = uv-rechthoek voor de +x kant */
    box(m, hx_, hy_, hz_, col, fuv, bottom, notop) {
      if (this.n + 30 > this.max) return;
      if (typeof col === 'string') col = hx(col);
      const P = (x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
      const N = (x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z];
      const X = hx_, Y = hy_, Z = hz_, w = this.white;
      let n = N(1, 0, 0); this.face(P(X, -Y, Z), P(X, -Y, -Z), P(X, Y, -Z), P(X, Y, Z), n[0], n[1], n[2], col, 1, fuv || w);
      n = N(-1, 0, 0); this.face(P(-X, -Y, -Z), P(-X, -Y, Z), P(-X, Y, Z), P(-X, Y, -Z), n[0], n[1], n[2], col, 1, w);
      n = N(0, 0, 1); this.face(P(-X, -Y, Z), P(X, -Y, Z), P(X, Y, Z), P(-X, Y, Z), n[0], n[1], n[2], col, 1, w);
      n = N(0, 0, -1); this.face(P(X, -Y, -Z), P(-X, -Y, -Z), P(-X, Y, -Z), P(X, Y, -Z), n[0], n[1], n[2], col, 1, w);
      if (!notop) { n = N(0, 1, 0); this.face(P(-X, Y, Z), P(X, Y, Z), P(X, Y, -Z), P(-X, Y, -Z), n[0], n[1], n[2], col, 1, w); }
      if (bottom) { n = N(0, -1, 0); this.face(P(-X, -Y, -Z), P(X, -Y, -Z), P(X, -Y, Z), P(-X, -Y, Z), n[0], n[1], n[2], col, 1, w); }
    }
    /* afgeknotte piramide (auto-cabine): onder- en bovenrechthoek in lokale coördinaten */
    frustum(m, x0, x1, z0, z1, y0, tx0, tx1, tz0, tz1, y1, sideCol, topCol, glassCol) {
      if (this.n + 30 > this.max) return;
      if (typeof sideCol === 'string') sideCol = hx(sideCol); if (typeof topCol === 'string') topCol = hx(topCol); if (typeof glassCol === 'string') glassCol = hx(glassCol);
      const P = (x, y, z) => [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
      const A = P(x0, y0, z1), B = P(x1, y0, z1), C = P(x1, y0, z0), D = P(x0, y0, z0), a = P(tx0, y1, tz1), b = P(tx1, y1, tz1), c = P(tx1, y1, tz0), d = P(tx0, y1, tz0);
      const w = this.white, nrm = (p, q, r) => { const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; };
      const gl = glassCol || sideCol;
      let n = nrm(A, B, b); this.face(A, B, b, a, n[0], n[1], n[2], gl, 1, w);       // +z zijkant
      n = nrm(C, D, d); this.face(C, D, d, c, n[0], n[1], n[2], gl, 1, w);               // -z zijkant
      n = nrm(B, C, c); this.face(B, C, c, b, n[0], n[1], n[2], gl, 1, w);               // voor (+x), voorruit
      n = nrm(D, A, a); this.face(D, A, a, d, n[0], n[1], n[2], gl, 1, w);               // achter (-x)
      n = nrm(a, b, c); this.face(a, b, c, d, n[0], n[1], n[2], topCol, 1, w);           // dak
    }
    /* vlak vlak plat op de grond, gedraaid; voor schaduwen, ringen, lichtvlekken */
    flat(cx, y, cz, ang, len, wid, uv, col, alpha) {
      if (this.n + 6 > this.max) return;
      const c = Math.cos(ang), s = Math.sin(ang), hl = len / 2, hw = wid / 2;
      const p = (lx, lz) => [cx + lx * c - lz * s, y, cz + lx * s + lz * c];
      this.face(p(-hl, hw), p(hl, hw), p(hl, -hw), p(-hl, -hw), 0, 1, 0, col, alpha, uv);
    }
    /* camera-vlak (sprite die naar de camera kijkt) */
    sprite(x, y, z, w, h, uv, col, alpha, anchorBottom) {
      if (this.n + 6 > this.max) return;
      const b = R.bb, hw = w / 2, y0 = anchorBottom ? 0 : -h / 2, y1 = y0 + h;   // b = camera-rechts (0..2), camera-omhoog (3..5), naar de kijker toe (6..8)
      const rx = b[0] * hw, ry = b[1] * hw, rz = b[2] * hw, u0x = b[3] * y0, u0y = b[4] * y0, u0z = b[5] * y0, u1x = b[3] * y1, u1y = b[4] * y1, u1z = b[5] * y1;
      const a = [x - rx + u0x, y - ry + u0y, z - rz + u0z], bb = [x + rx + u0x, y + ry + u0y, z + rz + u0z], c = [x + rx + u1x, y + ry + u1y, z + rz + u1z], d = [x - rx + u1x, y - ry + u1y, z - rz + u1z];
      this.face(a, bb, c, d, b[6], b[7], b[8], col, alpha, uv);
    }
    commit() {
      this.geo.setDrawRange(0, this.n);
      this.ap.needsUpdate = this.an.needsUpdate = this.ac.needsUpdate = this.au.needsUpdate = true;
    }
  }

  /* ---------- opzet ---------- */
  let solid, silh, fxA, fxB, built = false, faces, fxt;
  function setup() {
    built = true;
    const sc = R.scene();
    faces = R.tex.faces(); fxt = R.tex.fx();
    const wc = faces.cell(0);
    solid = new Dyn(150000, new THREE.MeshLambertMaterial({ vertexColors: true, map: faces.tex }), false);
    solid.white = [(wc[0] + wc[2]) / 2, (wc[1] + wc[3]) / 2, (wc[0] + wc[2]) / 2 + 0.0001, (wc[1] + wc[3]) / 2 + 0.0001];
    solid.mesh.castShadow = true; solid.mesh.receiveShadow = true; solid.mesh.renderOrder = 1;
    sc.add(solid.mesh);
    silh = new Dyn(1200, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthFunc: THREE.GreaterDepth, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false);
    silh.white = solid.white; silh.mesh.renderOrder = 9; sc.add(silh.mesh);
    fxA = new Dyn(12000, new THREE.MeshBasicMaterial({ vertexColors: true, map: fxt.tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }), true);
    fxA.mesh.renderOrder = 2; sc.add(fxA.mesh);
    fxB = new Dyn(16000, new THREE.MeshBasicMaterial({ vertexColors: true, map: fxt.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }), true);
    fxB.mesh.renderOrder = 4; sc.add(fxB.mesh);
    fxB.glow = null;
    R.CY = Math.cos(52 * PI / 180); R.SY = Math.sin(52 * PI / 180);
  }
  const FUV = (k) => fxt.uv(k);

  /* ---------- personen ---------- */
  const sm = { m: M3(), a: M3(), b: M3(), c: M3(), d: M3() };
  const white = [1, 1, 1];
  const mix = (c, t, w) => [c[0] + ((w || 1) - c[0]) * t, c[1] + ((w || 1) - c[1]) * t, c[2] + ((w || 1) - c[2]) * t];
  function faceCell(acc) {
    if (acc.includes('shades')) return 2; if (acc.includes('glasses')) return 3; if (acc.includes('beard')) return 5; if (acc.includes('stache')) return 4; if (acc.includes('grill')) return 7; return 1;
  }
  const lookCache = new WeakMap();
  function prep(look) {
    let q = lookCache.get(look); if (q) return q;
    q = {
      skin: hx(look.skin || '#e0ac82'), hair: hx(look.hair || '#222222'), shirt: hx(look.shirt || '#888888'), pants: hx(look.pants || '#2a4a8a'), shoes: hx(look.shoes || '#eeeeee'),
      cap: hx(look.cap || '#223a8a'), acc: look.acc || [], fat: look.thin ? -0.55 : look.fat | 0, style: look.style || 'short', long: look.long !== false, hoodie: !!look.hoodie,
    };
    q.face = faceCell(q.acc); q.fuv = faces.cell(q.face);
    lookCache.set(look, q); return q;
  }
  let plKey = '', plLook = null;
  function playerLook() {
    const f = S.stats.fat, k = S.outfit + '|' + S.hood + '|' + S.hairStyle + '|' + S.hairCol + '|' + (f < 35 ? 0 : f < 65 ? 1 : 2);
    if (k !== plKey) { plKey = k; plLook = GT.playerLook(); }
    return plLook;
  }
  function normA(a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }
  const DIRA = { r: 0, d: PI / 2, l: PI, u: -PI / 2 };

  /* tekent een persoon; o = {x,y(grond-y),z,ang,swing,arms:{r:angle,l:angle},gun,dead,flash,alpha}
     PS = schaal: poppetjes zijn iets kleiner dan voorheen (verhouding tot auto's en gebouwen). Alle maten hieronder zijn 'ongeschaald'. */
  const PS = 0.86;
  function person(d, q, o) {
    const fat = q.fat, tw = 3.1 + fat * 0.9, td = 1.9 + fat * 0.45, flash = o.flash ? 0.65 : 0;
    const C = (c) => { if (typeof c === 'string') c = hx(c); return flash ? mix(c, flash) : c; };
    const base = sm.a, mm = sm.m, pm = sm.b, t = sm.c, rm = sm.d;
    rotY(rm, -o.ang); tr(t, o.x, o.y, o.z); mul(t, rm, base);
    if (o.dead) { rotZ(rm, -PI / 2 * o.dead); mul(base, rm, base); base[7] += 2.3 * o.dead * PS; }
    else if (o.lean) { rotZ(rm, o.lean); mul(base, rm, base); }   // voorovergebogen (junks)
    if (o.sit) base[7] -= 5.1 * PS;                                  // zittend op de grond
    const part = (px, py, pz, ang, cx, cy, cz, hx_, hy_, hz_, col, fuv) => { // pivot (px,py,pz), swing 'ang' om z-as, doos op (cx,cy,cz) t.o.v. pivot
      rotZ(rm, ang); tr(t, px * PS, py * PS, pz * PS); mul(t, rm, pm); mul(base, pm, mm);
      tr(t, cx * PS, cy * PS, cz * PS); mul(mm, t, pm); d.box(pm, hx_ * PS, hy_ * PS, hz_ * PS, C(col), fuv);
    };
    const sw = o.swing, sl = tw * 0.52;
    // benen (bovenbeen dik, onderbeen smaller) + schoenen
    let lA = o.sit ? 1.38 - (o.lean || 0) : sw, lB = o.sit ? 1.38 - (o.lean || 0) : -sw;
    const lw = 1.2 + fat * 0.12;
    if (o.kick) { lA = (o.kickA || 1.35) * o.kick + sw * (1 - o.kick); lB = -0.3 * o.kick - sw * (1 - o.kick); }   // trap: rechterbeen naar voren
    if (o.legs) { lA = o.legs[0]; lB = o.legs[1]; }                                                                 // vaste standen (Boston crab)
    [[-1.65, lA], [1.65, lB]].forEach((l) => {
      part(0, 7.2, l[0], l[1], 0, -1.95, 0, lw + 0.12, 2.0, lw, q.pants);
      part(0, 7.2, l[0], l[1], 0.1, -5.35, 0, lw - 0.18, 1.8, lw - 0.2, q.pants);
      part(0, 7.2, l[0], l[1], 0.65, -6.75, 0, 2.0, 0.5, lw - 0.02, q.shoes);
    });
    // bekken, middel en borst: smal in de taille, breder bij de schouders
    part(0, 0, 0, 0, 0, 7.7, 0, td + 0.1, 0.9, tw * 0.8 + 0.1, q.pants);
    part(0, 0, 0, 0, 0, 9.9, 0, td * 0.9, 1.6, tw * 0.8, q.shirt);
    part(0, 0, 0, 0, 0, 12.1, 0, td, 1.55, tw, q.shirt);
    part(0, 0, 0, 0, 0, 14.2, 0, 0.95, 0.8, 0.95, q.skin);                       // nek
    part(0, 0, 0, 0, 0, 13.3, -(tw + 0.7), 1.05, 0.8, 1.1, q.shirt);             // schouderrondingen
    part(0, 0, 0, 0, 0, 13.3, tw + 0.7, 1.05, 0.8, 1.1, q.shirt);
    // armen (schouder op y=13.1)
    const sleeveH = q.long ? 2.8 : 1.5, handCol = q.skin, ar = o.arms || { r: -sw * 0.9, l: sw * 0.9 };
    [[-1, ar.r], [1, ar.l]].forEach((a) => {
      const side = a[0], ang = a[1];
      if (o.sm > 0 && side === -1) return;   // rechterarm wordt apart getekend (hand naar mond)
      part(0, 13.1, side * (tw + 0.9), ang, 0, -sleeveH / 2 - 0.2, 0, 0.9, sleeveH / 2 + 0.2, 0.9, q.shirt);
      part(0, 13.1, side * (tw + 0.9), ang, 0, -sleeveH - 1.9 - 0.2, 0, 0.75, 1.9, 0.75, q.long ? mulc(q.shirt, 0.95) : handCol);
      part(0, 13.1, side * (tw + 0.9), ang, 0, -6.3, 0, 0.8, 0.85, 0.8, handCol);
    });
    // rechterarm gebogen: hand bij de mond (roken / eten / klapperjonko)
    if (o.sm > 0) {
      const k = o.sm, a1 = 1.0 * k, a2 = 3.07 * k, L1 = 3.4, L2 = 4.05, zz = -(tw + 0.9);
      part(0, 13.1, zz, a1, 0, -L1 / 2, 0, 0.95, L1 / 2, 0.95, q.shirt);
      const ex = Math.sin(a1) * L1, ey = 13.1 - Math.cos(a1) * L1;
      part(ex, ey, zz, a2, 0, -L2 / 2, 0, 0.8, L2 / 2, 0.8, q.long ? mulc(q.shirt, 0.95) : handCol);
      const hxp = ex + Math.sin(a2) * L2, hyp = ey - Math.cos(a2) * L2, sk = o.smK, zi = zz + 1.2;
      if (sk === 'klapper') { part(0, 0, 0, 0, hxp + 1.7, hyp + 0.5, zi, 2.8, 0.85, 0.85, '#efe6c8'); part(0, 0, 0, 0, hxp + 4.7, hyp + 0.5, zi, 0.6, 0.95, 0.95, o.fire ? '#ffd23a' : '#ff6a20'); }
      else if (sk === 'edible') { part(0, 0, 0, 0, hxp + 0.5, hyp + 0.3, zi, 1.0, 0.7, 1.0, '#6b3e22'); part(0, 0, 0, 0, hxp + 0.5, hyp + 1.05, zi, 0.8, 0.15, 0.8, '#3fae4a'); }
      else if (sk === 'hasj') { part(0, 0, 0, 0, hxp + 0.9, hyp + 0.3, zi, 1.0, 0.45, 0.45, '#5a3a22'); part(0, 0, 0, 0, hxp + 1.9, hyp + 0.3, zi, 0.2, 0.55, 0.55, '#ff7a2a'); }
      else if (sk === 'pipe') { part(0, 0, 0, 0, hxp + 1.4, hyp + 0.3, zi, 1.6, 0.26, 0.26, '#d8eef0'); part(0, 0, 0, 0, hxp + 3.1, hyp + 0.3, zi, 0.75, 0.75, 0.75, '#eef6f6'); part(0, 0, 0, 0, hxp + 3.1, hyp + 0.3, zi, 0.5, 0.5, 0.5, o.fire ? '#ff9a3a' : '#ff6a20'); }
      else { part(0, 0, 0, 0, hxp + 1.2, hyp + 0.3, zi, 1.3, 0.3, 0.3, '#f4eedc'); part(0, 0, 0, 0, hxp + 2.6, hyp + 0.3, zi, 0.2, 0.34, 0.34, '#ff7a2a'); }
    }
    // wapen in de rechterhand (zijde -z = rechts van het figuur?)  -> we gebruiken arms.r
    if (o.gun && !(o.sm > 0)) {
      const g = o.gun, len = g === 'rpg' ? 6.4 : g === 'shotgun' ? 5.2 : g === 'uzi' ? 3.2 : g === 'klapper' ? 3.0 : 2.6;
      part(0, 13.1, -(tw + 0.9), ar.r, 0, -6.3 - len, 0, g === 'klapper' ? 0.95 : g === 'rpg' ? 1.5 : 0.75, len, g === 'klapper' ? 0.95 : g === 'rpg' ? 1.5 : 0.65, g === 'shotgun' ? '#3a3a42' : g === 'klapper' ? '#efe6c8' : g === 'rpg' ? '#4a6a3a' : '#23232c');
      if (g === 'klapper') part(0, 13.1, -(tw + 0.9), ar.r, 0, -6.3 - 2 * len - 0.4, 0, 1.05, 0.45, 1.05, '#ff6a20');
      if (g === 'shotgun') part(0, 13.1, -(tw + 0.9), ar.r, 0, -5.2, 0, 0.9, 1.9, 0.85, '#6b4524');
      if (g === 'uzi') part(0, 13.1, -(tw + 0.9), ar.r, 0, -8.4, 0.0, 0.8, 1.1, 0.5, '#18181e');
    }
    // accessoires op het lijf
    const acc = q.acc;
    const front = (cy, h, w2, col, dx) => part(0, 0, 0, 0, td + 0.08 + (dx || 0), cy, 0, 0.12, h, w2, col);
    if (acc.includes('tie')) front(11.6, 2.0, 0.55, '#b02030');
    if (acc.includes('bow')) front(13.0, 0.5, 1.0, '#b02030');
    if (acc.includes('chain')) { front(12.4, 0.4, 2.0, '#f0c030'); front(11.5, 0.5, 0.4, '#f0c030'); }
    if (acc.includes('apron')) front(9.3, 2.6, tw - 0.5, '#f4f0e8', 0.02);
    if (acc.includes('badge')) front(11.4, 0.6, 0.6, '#f0d040', 0.05);
    if (acc.includes('stripe')) front(10.6, 0.35, tw, '#f2f2f2', 0.03);
    if (q.hoodie) part(0, 0, 0, 0, -td - 0.4, 12.6, 0, 0.7, 1.1, tw * 0.8, q.shirt);
    // hoofd: ovaal (smal kaakje, hoge schedel), oren
    const HY = 17.1, hs = 2.35, hy = hs + 0.15, hz = hs - 0.2, top = HY + hy;
    if (q.style === 'hood') {
      part(0, 0, 0, 0, -0.35, HY + 0.1, 0, hs + 0.55, hy + 0.45, hz + 0.6, q.shirt);                 // capuchon
      part(0, 0, 0, 0, hs + 0.5, HY - 0.2, 0, 0.1, hs - 0.5, hz - 0.7, q.skin, q.fuv);               // gezicht in de opening
      part(0, 0, 0, 0, hs + 0.5, HY + hs - 0.1, 0, 0.35, 0.3, hz + 0.2, mulc(q.shirt, 0.8));         // rand
    } else {
      part(0, 0, 0, 0, 0, HY, 0, hs, hy, hz, q.skin, q.fuv);
      part(0, 0, 0, 0, 0.2, HY - hy + 0.1, 0, hs - 0.55, 0.55, hz - 0.45, q.skin);                    // kaak
      part(0, 0, 0, 0, -0.1, HY - 0.2, -(hz + 0.12), 0.45, 0.6, 0.2, mulc(q.skin, 0.94));            // oren
      part(0, 0, 0, 0, -0.1, HY - 0.2, hz + 0.12, 0.45, 0.6, 0.2, mulc(q.skin, 0.94));
      const st = q.style, H = q.hair;
      if (st === 'short' || st === 'comb') {
        part(0, 0, 0, 0, -0.1, top + 0.2, 0, hs + 0.1, 0.5, hz + 0.1, H);
        part(0, 0, 0, 0, -hs + 0.3, HY + 0.4, 0, 0.45, hy - 0.2, hz + 0.1, H);
        part(0, 0, 0, 0, 0, HY + 0.7, -hz - 0.05, hs, hy - 0.7, 0.15, H); part(0, 0, 0, 0, 0, HY + 0.7, hz + 0.05, hs, hy - 0.7, 0.15, H);
        if (st === 'comb') part(0, 0, 0, 0, 1.4, top + 1.0, 0, 1.3, 0.55, hz - 0.5, H);
      } else if (st === 'wild') {
        part(0, 0, 0, 0, -0.2, top + 1.0, 0, hs + 1.2, 1.5, hz + 1.3, H);
        part(0, 0, 0, 0, -hs - 0.2, HY + 1.0, 0, 1.0, hs, hz + 1.0, H);
      } else if (st === 'long') {
        part(0, 0, 0, 0, -0.1, top + 0.2, 0, hs + 0.12, 0.5, hz + 0.12, H);
        part(0, 0, 0, 0, -hs - 0.25, HY - 1.2, 0, 0.55, hs + 1.4, hz + 0.5, H);
        part(0, 0, 0, 0, 0, HY + 0.3, -hz - 0.2, hs, hs - 0.3, 0.45, H); part(0, 0, 0, 0, 0, HY + 0.3, hz + 0.2, hs, hs - 0.3, 0.45, H);
      } else if (st === 'bun') {
        part(0, 0, 0, 0, -0.1, top + 0.2, 0, hs + 0.1, 0.5, hz + 0.1, H); part(0, 0, 0, 0, -hs + 0.3, HY + 0.4, 0, 0.45, hy - 0.2, hz + 0.1, H);
        part(0, 0, 0, 0, -0.8, top + 1.8, 0, 1.1, 1.1, 1.1, H);
      } else if (st === 'beanie') {
        part(0, 0, 0, 0, 0, top + 0.7, 0, hs + 0.3, 1.0, hz + 0.3, q.cap); part(0, 0, 0, 0, 0, top - 0.3, 0, hs + 0.38, 0.55, hz + 0.38, mulc(q.cap, 1.18));
      }
    }
    // hoofddeksels
    if (acc.includes('cap') && q.style !== 'hood') { part(0, 0, 0, 0, 0, top + 0.45, 0, hs + 0.3, 0.85, hz + 0.3, q.cap); part(0, 0, 0, 0, hs + 1.1, top - 0.2, 0, 1.4, 0.25, hz - 0.4, mulc(q.cap, 0.75)); }
    if (acc.includes('strawhat')) { part(0, 0, 0, 0, 0, top + 0.3, 0, 4.6, 0.25, 4.6, '#e8cc70'); part(0, 0, 0, 0, 0, top + 1.1, 0, 2.2, 0.9, 2.2, '#d8b858'); }
    if (acc.includes('paperhat')) { part(0, 0, 0, 0, 0, top + 1.0, 0, hs + 0.1, 1.0, hz + 0.1, '#fafafa'); part(0, 0, 0, 0, 0, top + 0.25, 0, hs + 0.2, 0.3, hz + 0.2, '#d33'); }
    if (acc.includes('icehat')) { part(0, 0, 0, 0, 0, top + 1.0, 0, hs + 0.1, 1.0, hz + 0.1, '#f8a8c8'); part(0, 0, 0, 0, 0, top + 0.25, 0, hs + 0.2, 0.3, hz + 0.2, '#fff'); }
    return base;
  }
  function personSilhouette(d, o) {
    const rm = sm.d, t = sm.c, base = sm.a, pm = sm.b, c = [1.0, 0.88, 0.25];
    rotY(rm, -o.ang); tr(t, o.x, o.y, o.z); mul(t, rm, base);
    tr(t, 0, 3.7 * PS, 0); mul(base, t, pm); d.box(pm, 3.0 * PS, 3.8 * PS, 3.6 * PS, c, null, false, true);
    tr(t, 0, 10.6 * PS, 0); mul(base, t, pm); d.box(pm, 3.0 * PS, 3.5 * PS, 5.6 * PS, c, null, false, true);
    tr(t, 0, 17.0 * PS, 0); mul(base, t, pm); d.box(pm, 4.0 * PS, 3.6 * PS, 4.0 * PS, c);
  }

  function pedPose(e, dt, isP) {
    const r = e._r || (e._r = { ang: e.dir ? DIRA[e.dir] : 0, amp: 0, pa: e.anim, gy: null });
    let target;
    if (isP && (e.fx || e.fy)) target = Math.atan2(e.fy, e.fx); else target = DIRA[e.dir] != null ? DIRA[e.dir] : r.ang;
    if (e.poseAng != null) target = e.poseAng;   // vastgehouden (oren / Boston crab): hoek wordt van buitenaf bepaald
    if (e.dead) target = r.ang;
    const da = normA(target - r.ang); r.ang = normA(r.ang + da * Math.min(1, dt * 16));
    const moving = Math.abs(e.anim - r.pa) > 1e-4 && !e.dead; r.pa = e.anim;
    r.amp += ((moving ? 1 : 0) - r.amp) * Math.min(1, dt * 14);
    r.sw = Math.sin(e.anim * PI) * 0.75 * r.amp;
    return r;
  }

  /* ---------- auto's ---------- */
  const CARDEF = {
    // l = lengte, w = breedte; cabine: begin/einde als fractie vanaf de achterkant, hoogte
    hatch: { body: [1.6, 5.2], cs: 0.2, ce: 0.8, ch: 3.6, fs: 0.18, bs: 0.06 },
    sedan: { body: [1.6, 5.2], cs: 0.28, ce: 0.76, ch: 3.4, fs: 0.14, bs: 0.1 },
    sport: { body: [1.2, 4.4], cs: 0.34, ce: 0.7, ch: 2.6, fs: 0.2, bs: 0.14 },
    taxi: { body: [1.6, 5.2], cs: 0.28, ce: 0.76, ch: 3.4, fs: 0.14, bs: 0.1 },
    cop: { body: [1.6, 5.2], cs: 0.28, ce: 0.76, ch: 3.4, fs: 0.14, bs: 0.1 },
    droom: { body: [1.4, 4.4], cs: 0.2, ce: 0.8, ch: 4.6, fs: 0.34, bs: 0.3 },
  };
  const GLASS = hx('#2c3850'), GLASS2 = hx('#5d7899');
  function car(d, c, o) {
    const TY = GT.CARS[c.type], L = TY.l, W = TY.w, hl = L / 2, hw = W / 2, type = c.type;
    const fl = o.flash ? 0.6 : 0;
    const col0 = c.wreck ? hx('#33302f') : hx(c.col), col = fl ? mix(col0, fl) : col0, roof = mulc(col, 1.1), dark = mulc(col, 0.62);
    const base = sm.a, t = sm.c, rm = sm.d, pm = sm.b;
    rotY(rm, -c.ang); tr(t, o.x, o.y, o.z); mul(t, rm, base);
    const B = (cx, cy, cz, X, Y, Z, cc) => { tr(t, cx, cy, cz); mul(base, t, pm); d.box(pm, X, Y, Z, cc); };
    const wheel = (cx, cz, r, wd) => B(cx, r, cz, r, r, wd, '#16151a');
    const silhY = [0.4, 1];
    if (type === 'bike') {   // Gilera Runner 180 (scooter): rood/zwart, beenschild, instaplage, brede zit, kan een wheelie (draaipunt bij het achterwiel)
      if (c.wh > 0.01) {
        tr(t, -4.8, 0, 0); mul(base, t, pm); rotZ(rm, c.wh * 0.66); mul(pm, rm, sm.m); tr(t, 4.8, 0, 0); mul(sm.m, t, base);
      }
      const BK = '#1a1a1e', SIL = '#b8bec8', TAIL = o.brake ? '#ff3a2a' : '#8a1212';
      wheel(-4.8, 0, 2.3, 0.8); wheel(5.2, 0, 2.3, 0.8);                                                   // kleine scooterwielen
      B(-4.8, 2.3, 0.82, 1.0, 1.0, 0.06, SIL); B(5.2, 2.3, 0.82, 1.0, 1.0, 0.06, SIL);                     // velgen
      B(0.6, 2.75, 0, 2.7, 0.3, 1.2, BK);                                                                   // vloer (instaplage)
      B(-3.4, 4.7, 0, 3.4, 1.7, 1.25, col); B(-3.4, 3.2, 0, 3.0, 0.35, 1.3, BK);                              // motorkap onder de zit + zwarte rand
      B(-6.6, 6.0, 0, 1.2, 0.7, 1.15, col); B(-7.8, 5.9, 0, 0.12, 0.4, 0.7, TAIL);                           // staartstuk + achterlicht
      B(-2.8, 6.65, 0, 3.6, 0.5, 1.05, BK);                                                                  // lange zwarte zit
      B(-5.6, 3.0, 1.55, 2.0, 0.42, 0.42, '#9aa0a8');                                                        // knalpot
      B(3.4, 5.6, 0, 0.7, 2.8, 1.7, col); B(3.4, 3.3, 0, 0.75, 0.5, 1.2, BK);                                // beenschild (groot rood paneel) + zwarte onderkant
      B(3.8, 8.7, 0, 1.3, 0.7, 1.8, col); B(4.95, 5.9, 0, 0.12, 0.7, 1.0, '#fff0b0'); B(4.4, 8.6, 0, 0.12, 0.4, 1.2, '#1a2030');   // stuurkap, koplamp op het schild, klein scherm
      B(5.1, 3.9, 0, 0.3, 1.7, 0.3, SIL); B(5.6, 4.1, 0, 1.4, 0.32, 0.95, col);                              // voorvork + voorspatbord
      B(3.4, 9.55, 0, 0.3, 0.25, 2.7, '#222'); B(3.4, 9.55, 2.6, 0.35, 0.3, 0.4, BK); B(3.4, 9.55, -2.6, 0.35, 0.3, 0.4, BK);   // stuur + handgrepen
      B(3.0, 10.6, 2.1, 0.15, 0.7, 0.15, SIL); B(3.0, 10.6, -2.1, 0.15, 0.7, 0.15, SIL); B(3.0, 11.4, 2.2, 0.2, 0.4, 0.5, '#8a929c'); B(3.0, 11.4, -2.2, 0.2, 0.4, 0.5, '#8a929c');   // spiegels
      // rijder: rechtop, voeten op de vloer
      B(-2.4, 9.3, 0, 1.0, 2.0, 1.45, '#2a2a40'); B(-2.2, 12.6, 0, 1.45, 1.35, 1.45, '#e8e8f0'); B(-0.7, 12.7, 0, 0.35, 0.65, 1.25, '#1a2030');   // romp, helm, vizier
      for (let sd = -1; sd <= 1; sd += 2) {
        B(-0.6, 7.55, sd * 0.85, 2.3, 0.55, 0.5, '#2a3a58'); B(1.9, 5.3, sd * 0.85, 0.55, 2.35, 0.5, '#2a3a58'); B(2.4, 3.2, sd * 0.85, 1.0, 0.28, 0.55, '#16161a');   // bovenbeen, onderbeen, schoen
        B(0.5, 10.1, sd * 1.7, 2.9, 0.4, 0.4, '#2a2a40');                                                                                                                // arm naar het stuur
      }
      return base;
    }
    if (TY.hover) { // hovercraft: luchtkussen, romp, cabine met ventilator; de 'verrookte' variant heeft een wietplant op het dak
      const cop = type === 'copHover', leaf = (cx, cy, cz, a, len, wd, cc) => { tr(t, cx + Math.cos(a) * len / 2, cy, cz + Math.sin(a) * len / 2); mul(base, t, pm); rotY(rm, -a); mul(pm, rm, sm.m); d.box(sm.m, len / 2, 0.14, wd, cc); };
      B(0, 1.5, 0, hl, 1.5, hw, '#26262c'); B(0, 3.2, 0, hl - 0.6, 0.35, hw - 0.6, '#3a3a44');
      B(0, 5.4, 0, hl - 1.6, 1.8, hw - 1.6, col); B(hl - 1.0, 5.2, 0, 1.0, 1.3, hw - 3.4, dark); B(0, 7.25, 0, hl - 2.2, 0.2, hw - 2.2, roof);
      B(2.2, 9.6, 0, 6.4, 2.3, hw - 5, col); B(2.2, 12.0, 0, 6.6, 0.22, hw - 4.8, roof); B(8.7, 9.9, 0, 0.1, 1.5, hw - 5.7, GLASS2);
      for (let sd = -1; sd <= 1; sd += 2) { B(2.2, 10.1, sd * (hw - 5 + 0.06), 5.2, 1.1, 0.05, GLASS); B(0, 5.5, sd * (hw - 1.6 + 0.06), hl - 3, 1.0, 0.05, cop ? '#1c2a60' : '#e02f2f'); if (!cop) { B(0, 4.5, sd * (hw - 1.6 + 0.07), hl - 3, 0.35, 0.05, '#ffd23f'); B(0, 6.5, sd * (hw - 1.6 + 0.07), hl - 3, 0.35, 0.05, '#2e9a34'); } }
      // ventilator (draait)
      B(-hl + 3.4, 8.6, 0, 0.3, 3.6, 0.3, '#3a3a44'); for (let sd = -1; sd <= 1; sd += 2) B(-hl + 3.4, 8.6, sd * 3.7, 0.3, 3.6, 0.3, '#3a3a44'); B(-hl + 3.4, 12.2, 0, 0.3, 0.3, 4, '#3a3a44'); B(-hl + 3.4, 5.0, 0, 0.3, 0.3, 4, '#3a3a44');
      const fa = S.time * 34 + c.id * 1.7; for (let k = 0; k < 2; k++) { tr(t, -hl + 3.4, 8.6, 0); mul(base, t, pm); rotX(rm, fa + k * PI / 2); mul(pm, rm, sm.m); d.box(sm.m, 0.12, 3.3, 0.45, '#b8bec8'); }
      if (!cop) { // wietplant in een pot
        B(2.2, 12.9, 0, 1.3, 0.7, 1.3, '#b5651d'); B(2.2, 15.2, 0, 0.22, 1.6, 0.22, '#2f7a2f');
        for (let k = 0; k < 7; k++) { const a = k * PI * 2 / 7 + 0.3; leaf(2.2, 14.6, 0, a, k % 2 ? 3.2 : 4.4, 0.4, k % 2 ? '#2e9a34' : '#46b848'); leaf(2.2, 16.3, 0, a + 0.45, 2.8, 0.34, k % 2 ? '#3aa83e' : '#2e9a34'); }
        B(2.2, 17.8, 0, 0.7, 0.9, 0.7, '#5cc84a');
      }
      const roofY = 12.2;
      [-1, 1].forEach((sd) => { B(hl - 0.5, 5.4, sd * (hw - 4), 0.12, 0.6, 1.0, '#fff2a0'); B(-hl + 0.7, 5.4, sd * (hw - 4), 0.12, 0.6, 1.0, o.brake ? '#ff4a3a' : '#c01c1c'); });
      if (c.siren && !c.wreck) { const on = Math.floor(S.time * 7) % 2; B(2.2, roofY + 0.6, -1.9, 1.0, 0.6, 1.5, on ? '#ff3a3a' : '#7a1818'); B(2.2, roofY + 0.6, 1.9, 1.0, 0.6, 1.5, on ? '#2a3aaa' : '#3a7aff'); B(2.2, roofY + 0.2, 0, 0.9, 0.2, 3.9, '#222'); }
      return base;
    }
    if (type === 'tractor') {
      B(0, 0.9, 0, hl - 1, 0.7, hw - 2, '#1c1a22');
      B(hl * 0.45, 4.2, 0, hl * 0.5, 2.3, 3.4, col); B(hl * 0.45, 6.7, 0, hl * 0.5, 0.25, 3.0, roof);
      B(-hl * 0.2, 5.0, 0, 3.6, 1.0, hw - 2, col);
      B(-hl * 0.35, 9.6, 0, 3.8, 0.35, hw - 2.5, '#d6d6d6');
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach((p) => B(-hl * 0.35 + p[0] * 3.2, 7.6, p[1] * (hw - 3.2), 0.4, 2.0, 0.4, '#d6d6d6'));
      B(-hl * 0.35, 6.4, 0, 1.4, 0.5, 2.2, '#222');
      wheel(-hl + 4.2, -hw + 1.6, 4.2, 1.5); wheel(-hl + 4.2, hw - 1.6, 4.2, 1.5);
      wheel(hl - 3.6, -hw + 3.2, 2.7, 1.1); wheel(hl - 3.6, hw - 3.2, 2.7, 1.1);
      B(hl - 1.5, 8.6, 0, 0.4, 1.8, 0.4, '#222'); B(hl - 0.3, 5.1, -2.2, 0.3, 0.6, 0.8, '#fff2a0'); B(hl - 0.3, 5.1, 2.2, 0.3, 0.6, 0.8, '#fff2a0');
      return base;
    }
    // onderkant + wielen
    B(0, 0.9, 0, hl - 1.5, 0.7, hw - 1.4, '#17151c');
    const wx = type === 'bus' ? [hl * 0.62, -hl * 0.55] : [hl * 0.58, -hl * 0.58];
    const wr = type === 'bus' ? 2.6 : type === 'van' || type === 'icecream' || type === 'me' ? 2.5 : 2.2;
    wx.forEach((x) => { wheel(x, -hw + 0.2, wr, 0.95); wheel(x, hw - 0.2, wr, 0.95); });
    const tall = type === 'van' || type === 'icecream' || type === 'me', bus = type === 'bus';
    let roofY;
    if (bus) {
      B(0, 7.4, 0, hl, 5.2, hw, col); roofY = 12.6;
      B(0, 12.7, 0, hl - 1.5, 0.3, hw - 1.4, mulc(col, 1.12));
      for (let s = -1; s <= 1; s += 2) { const z = s * (hw + 0.06); for (let i = 0; i < 6; i++) B(-hl + 7 + i * 6.8, 8.9, z, 2.6, 1.5, 0.05, GLASS2); B(0, 5.6, z, hl - 0.5, 0.35, 0.05, '#f4f4f4'); }
      B(hl + 0.05, 8.9, 0, 0.05, 1.8, hw - 1.0, GLASS2); B(hl + 0.05, 4.5, 0, 0.05, 0.7, hw - 1.2, '#222');
      B(-hl * 0.2, 13.3, 0, 4, 0.5, 3.4, '#b9bec6'); B(hl - 1.5, 11.4, 0, 0.08, 0.8, hw - 1.6, '#ffd23f');
    } else if (tall) {
      const hh = type === 'van' ? 9.3 : 9.8;
      B(-3.2, 5.6, 0, hl - 3.2, 3.8, hw, col); roofY = 9.4;
      B(hl - 3.6, 3.6, 0, 3.6, 1.8, hw - 0.4, col);
      tr(t, 0, 0, 0); mul(base, t, pm);
      d.frustum(pm, hl - 6.8, hl - 3.0, -hw + 0.7, hw - 0.7, 5.2, hl - 4.4, hl - 3.0, -hw + 1.3, hw - 1.3, 9.2, col, roof, GLASS2);
      for (let s = -1; s <= 1; s += 2) B(hl - 5.4, 7.0, s * (hw + 0.06), 1.9, 1.1, 0.05, GLASS);
      B(0, 9.4, 0, hl - 5.2, 0.28, hw - 0.5, roof);
      if (type === 'van') for (let s = -1; s <= 1; s += 2) B(-1, 5.0, s * (hw + 0.06), hl - 6, 0.3, 0.05, '#2f6ad8');
      if (type === 'icecream') { for (let s = -1; s <= 1; s += 2) B(-2, 4.2, s * (hw + 0.06), hl - 7, 0.9, 0.05, '#5ba4e6'); B(-2, 11.8, 0, 2.3, 1.1, 2.3, '#e8c38a'); B(-2, 13.6, 0, 2.7, 1.2, 2.7, '#f6a8c8'); B(-2, 15.2, 0, 1.6, 0.8, 1.6, '#fff'); }
      if (type === 'me') { for (let s = -1; s <= 1; s += 2) B(-2, 6.4, s * (hw + 0.06), hl - 6, 0.35, 0.05, '#fff'); }
    } else {
      const cfg = CARDEF[type] || CARDEF.sedan, y0 = cfg.body[0], y1 = cfg.body[1];
      B(0, (y0 + y1) / 2, 0, hl, (y1 - y0) / 2, hw, col);
      B(hl - 0.1, (y1 + y0) / 2 + 0.3, 0, 0.1, (y1 - y0) / 2 - 0.8, hw - 0.4, mulc(col, 0.85)); // grille/bumper
      B(0, y1 + 0.02, 0, hl - 0.3, 0.12, hw - 0.5, roof);
      const cx0 = -hl + cfg.cs * L, cx1 = -hl + cfg.ce * L;
      tr(t, 0, 0, 0); mul(base, t, pm);
      d.frustum(pm, cx0, cx1, -hw + 0.9, hw - 0.9, y1, cx0 + cfg.bs * L, cx1 - cfg.fs * L, -hw + 1.6, hw - 1.6, y1 + cfg.ch, GLASS, roof, GLASS);
      roofY = y1 + cfg.ch;
      // voorruit iets lichter + stijlen
      B((cx0 + cx1) / 2 + 0.2, roofY + 0.03, 0, (cx1 - cx0) / 2 - (cfg.fs + cfg.bs) * L / 2 - 0.1, 0.1, hw - 1.7, roof);
      if (type === 'sport') { B(0, y1 + 0.2, 0, hl - 1, 0.1, 0.8, '#fff'); B(0, y1 + 0.22, 1.6, hl - 1, 0.1, 0.35, '#fff'); B(0, y1 + 0.22, -1.6, hl - 1, 0.1, 0.35, '#fff'); }
      if (type === 'taxi') B(0, roofY + 0.9, 0, 1.6, 0.9, 2.5, '#fff6d0');
      if (type === 'cop') { for (let s = -1; s <= 1; s += 2) B(0, 3.5, s * (hw + 0.06), hl - 1.5, 0.55, 0.05, '#1c2a60'); B(hl * 0.45, 5.3, 0, 3.0, 0.1, hw - 1.4, '#2a2a30'); }
      if (type === 'droom') {   // kever met regenboogstrepen, bloem op het dak en dikke spatborden
        const rb = ['#ff5a8a', '#ffd23f', '#5ae0a0', '#5a9aff'];
        for (let s = -1; s <= 1; s += 2) { rb.forEach((cc, i) => B(0, 2.0 + i * 0.62, s * (hw + 0.07), hl - 1.2, 0.3, 0.05, cc)); [-1, 1].forEach((e2) => B(e2 * hl * 0.58, 2.5, s * (hw - 0.1), 3.6, 1.5, 0.55, mulc(col, 0.9))); }
        B(-1, y1 + cfg.ch + 0.25, 0, 0.9, 0.2, 0.9, '#ffd23f'); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d4) => B(-1 + d4[0] * 1.0, y1 + cfg.ch + 0.25, d4[1] * 1.0, 0.5, 0.18, 0.5, '#ffffff'));
      }
    }
    // lampen
    const hy = bus ? 3.6 : tall ? 3.6 : 3.2;
    [-1, 1].forEach((s) => { B(hl + 0.05, hy, s * (hw - 2.0), 0.12, 0.7, 1.1, '#fff2a0'); B(-hl - 0.05, hy, s * (hw - 2.0), 0.12, 0.6, 1.0, o.brake ? '#ff4a3a' : '#c01c1c'); });
    // sirene
    if (c.siren && !c.wreck) {
      const on = Math.floor(S.time * 7) % 2;
      B(-0.5, roofY + 0.6, -1.9, 1.0, 0.6, 1.5, on ? '#ff3a3a' : '#7a1818'); B(-0.5, roofY + 0.6, 1.9, 1.0, 0.6, 1.5, on ? '#2a3aaa' : '#3a7aff');
      B(-0.5, roofY + 0.2, 0, 0.9, 0.2, 3.9, '#222');
    }
    return base;
  }
  function carSilhouette(d, c, o) {
    const TY = GT.CARS[c.type], t = sm.c, rm = sm.d, base = sm.a, pm = sm.b, hgt = c.type === 'bus' ? 12 : c.type === 'bike' ? 14 : 8;
    rotY(rm, -c.ang); tr(t, o.x, o.y, o.z); mul(t, rm, base);
    tr(t, 0, hgt / 2, 0); mul(base, t, pm); d.box(pm, TY.l / 2, hgt / 2, TY.w / 2, [0.45, 0.85, 1.0]);
  }

  /* ---------- hoofdupdate ---------- */
  let lastT = 0;
  const gh = (M, x, z) => R.groundH(M, x, z);
  R.dyn = {
    update(M, night) {
      if (!built) setup();
      const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000 || 0.016); lastT = now;
      solid.reset(); silh.reset(); fxA.reset(); fxB.reset();
      const cam = R.cam, tpv = R.camTP, vx0 = cam.x - (tpv ? 340 : 280), vx1 = cam.x + (tpv ? 340 : 280), vz0 = cam.z - (tpv ? 340 : 230), vz1 = cam.z + (tpv ? 340 : 260);
      const inV = (x, z) => x > vx0 && x < vx1 && z > vz0 && z < vz1;
      const pl = S.p, drawnPlayer = pl && !pl.car;
      R.pickEntities = []; // voor debug
      /* bandensporen (vlakke donkere streepjes op de grond; vervagen na ~24 s) */
      if (S.skids) {
        for (let i = S.skids.length - 1; i >= 0; i--) {
          const k = S.skids[i], age = S.time - k.t;
          if (age > 24) { S.skids.splice(0, i + 1); break; }
        }
        for (const k of S.skids) {
          const mx = (k.x1 + k.x2) / 2, mz = (k.y1 + k.y2) / 2; if (!inV(mx, mz)) continue;
          const age = S.time - k.t, ln = Math.hypot(k.x2 - k.x1, k.y2 - k.y1) + 0.6;
          fxB.flat(mx, gh(M, mx, mz) + 0.22, mz, Math.atan2(k.y2 - k.y1, k.x2 - k.x1), ln, 1.9, FUV('white'), [0.06, 0.05, 0.07], 0.7 * k.a * Math.min(1, (24 - age) / 8));
        }
      }
      /* auto's */
      for (const c of S.cars) {
        if (!inV(c.x, c.y)) continue;
        const gy = gh(M, c.x, c.y), o = { x: c.x, y: gy, z: c.y, flash: c.hitT > 0 && Math.floor(c.hitT * 40) % 2, brake: c._brake };
        const HV = GT.CARS[c.type].hover;
        if (HV) o.y = gy + 3.2 + Math.sin(S.time * 4.2 + c.id) * 0.45;
        car(solid, c, o);
        if (c.driver === 'player') carSilhouette(silh, c, o);
        if (HV && !c.wreck) { // stofkussen/spray onder de hovercraft en rook uit de ramen van de verrookte variant
          const cs0 = Math.cos(c.ang), sn0 = Math.sin(c.ang), spd = Math.min(1, Math.abs(c.sp) / 150);
          fxB.flat(c.x, gy + 0.4, c.y, c.ang, 44, 30, FUV('glow'), [0.85, 0.92, 0.96], 0.1 + 0.16 * spd);
          if (c.type === 'hover') for (let k = 0; k < 8; k++) {
            const ph = (S.time * 0.42 + k / 8 + c.id * 0.173) % 1, sd = k % 2 ? 1 : -1, lx = 2.2 + ((k >> 1) % 3 - 1) * 2.6, lz = sd * (4.5 + ph * 9);
            fxB.sprite(c.x + cs0 * lx - sn0 * lz, gy + 13 + ph * 16, c.y + sn0 * lx + cs0 * lz, 6 + ph * 17, 6 + ph * 17, FUV('glow'), [0.82, 0.9, 0.8], 0.7 * Math.pow(1 - ph, 1.2) * Math.min(1, ph * 7));
          }
        }
        // gloed: sirenes, wrakken, koplampen
        const TY = GT.CARS[c.type];
        if (c.siren && !c.wreck) {
          const on = Math.floor(S.time * 7) % 2, cs = Math.cos(c.ang), sn = Math.sin(c.ang), side = [-sn * 2, cs * 2];
          fxB.sprite(c.x + side[0], gy + 11, c.y + side[1], 22, 22, FUV('glow'), on ? [1, 0.2, 0.2] : [0.2, 0.3, 1], 0.55);
          fxB.sprite(c.x - side[0], gy + 11, c.y - side[1], 22, 22, FUV('glow'), on ? [0.2, 0.3, 1] : [1, 0.2, 0.2], 0.55);
        }
        if (c.wreck) fxB.sprite(c.x, gy + 8, c.y, 18, 18, FUV('glow'), [1, 0.5, 0.15], 0.45 + 0.25 * Math.sin(S.time * 14));
        if (c.type === 'droom' && !c.wreck) { const ts = S.time * 1.6; fxB.sprite(c.x, gy + 9, c.y, 34, 34, FUV('glow'), [0.8 + 0.2 * Math.sin(ts), 0.55 + 0.35 * Math.sin(ts + 2.1), 0.9 + 0.1 * Math.sin(ts + 4.2)], 0.3 + 0.12 * Math.sin(S.time * 3)); }
        if (night > 0.15 && !c.wreck && (c.driver === 'player' || c.driver === 'ai' || c.driver === 'cop')) {
          const cs = Math.cos(c.ang), sn = Math.sin(c.ang), L = TY.l, a = Math.min(0.7, night * 0.95);
          fxB.flat(c.x + cs * (L / 2 + 17), gy + 0.3, c.y + sn * (L / 2 + 17), c.ang, 46, 30, FUV('glow'), [1, 0.95, 0.65], a);
          fxB.sprite(c.x + cs * (L / 2 + 1) - sn * 3.5, gy + 4, c.y + sn * (L / 2 + 1) + cs * 3.5, 9, 9, FUV('glow'), [1, 0.95, 0.7], a);
          fxB.sprite(c.x + cs * (L / 2 + 1) + sn * 3.5, gy + 4, c.y + sn * (L / 2 + 1) - cs * 3.5, 9, 9, FUV('glow'), [1, 0.95, 0.7], a);
        }
      }
      /* personen */
      const drawPed = (e, look, isP, hurtBlink) => {
        const gyT = gh(M, e.x, e.y - 1), r = pedPose(e, dt, isP);
        r.gy = r.gy == null ? gyT : r.gy + (gyT - r.gy) * Math.min(1, dt * 14);
        const q = prep(look);
        const o = { x: e.x, y: r.gy, z: e.y, ang: r.ang, swing: r.sw, flash: hurtBlink, dead: 0, gun: null, arms: null };
        if (e.dead || (isP && S.state === 'over' && e.hp <= 0)) { e._fall = Math.min(1, (e._fall || 0) + dt * 5); o.dead = e._fall; }   // KO: de held ligt op de grond tijdens het KO-scherm
        else {
          const vCrab = !isP && e.crab; if (e.sleeping || vCrab) e._fall = Math.min(1, (e._fall || 0) + dt * (vCrab ? 5 : 3)); else if (e._fall > 0) e._fall = Math.max(0, e._fall - dt * 3);
          if (e._fall > 0) o.dead = e._fall;
          if (vCrab) { const f = e._fall || 0, w = Math.sin(S.time * 22) * 0.35; o.legs = [-1.05 * f, -1.05 * f]; o.arms = { r: 2.6 + w * f, l: 2.6 - w * f }; }   // slachtoffer van de Boston crab: benen omhoog, tikt af
          if (isP) {
            if (S.cur !== 'fist') { o.gun = S.cur; o.arms = { r: PI / 2 * 0.95, l: -r.sw * 0.4 }; }
            else if (e.crab) { o.arms = { r: 1.2, l: 1.2 }; o.lean = 0.34; o.legs = [0.6, -0.5]; }   // Boston crab: achterover leunen, benen van de ander omhoog getrokken
            else if (e.ear) { o.arms = { r: 1.95, l: r.sw * 0.9 }; }                                   // rechterhand omhoog naar het oor
            else if (e.atkT > 0) {
              const k = e.atkK || 'pr', ph = Math.min(1, 1 - e.atkT / (e.atkDur || 0.32)), a = Math.sin(ph * PI), ex = Math.min(1, a * 1.8);
              if (k === 'k1' || k === 'k2') { o.kick = a; o.kickA = k === 'k2' ? 1.75 : 1.35; o.arms = { r: -0.6 * a, l: 0.9 * a }; o.lean = 0.28 * a; }
              else if (k === 'pl') o.arms = { r: r.sw * 0.9, l: PI / 2 * 0.95 * ex };
              else o.arms = { r: PI / 2 * 0.95 * ex, l: r.sw * 0.9 };
            }
            if (e.useT > 0) { o.sm = Math.min(1, (1.9 - e.useT) / 0.3, e.useT / 0.3); o.smK = e.useK; o.fire = true; }
            else if (S.cur === 'klapper' && e.atkT > 0) { o.sm = Math.min(1, (0.75 - e.atkT) / 0.18, e.atkT / 0.18); o.smK = 'klapper'; o.fire = e.atkT > 0.3; }
            if (e.z > 0) {
              o.y += e.z;
              if (e.z - (e.gz || 0) > 0.6) { o.swing = 0.85; if (!o.gun && !(o.sm > 0)) o.arms = { r: 2.5, l: 2.5 }; }
              fxB.flat(e.x, gyT + 0.25 + (e.gz || 0), e.y, 0, 7, 4, FUV('shadow'), [0.1, 0.05, 0.2], 0.4);
            }
          } else if (e.weapon === 'pistol' || e.kind === 'cop' || e.kind === 'me') {
            if (e.state === 'chase' || e.state === 'fight') { o.gun = 'pistol'; o.arms = { r: PI / 2 * 0.95, l: -r.sw * 0.4 }; }
          }
          if (!isP && e.weapon === 'klapper' && !e.dead && !e.sleeping) {   // Berookte Edwin: klapperjonko altijd bij de mond; blazen = hand naar voren
            if (e.blowT > 0.35) { o.gun = 'klapper'; o.arms = { r: PI / 2 * 0.95, l: -r.sw * 0.4 }; }
            else { o.sm = 1; o.smK = 'klapper'; o.fire = (S.time * 0.7 + e.id) % 2.5 < 0.5; }
          }
          if (!isP && e.state === 'fight' && !o.gun && e.atkAnim) o.arms = { r: PI / 2 * 0.9, l: 0 };
          if (!isP && e.junk) {
            o.lean = e.state === 'sit' ? -0.3 : -0.2; o.swing *= 0.55;
            if (e.state === 'sit') { o.sit = 1; o.swing = 0; if (!(e.smk > 0)) o.arms = { r: 1.0, l: 1.0 }; }
            if (e.smk > 0) { o.sm = Math.min(1, (1.9 - e.smk) / 0.3, e.smk / 0.3); o.smK = 'pipe'; o.fire = e.smk < 1.4 && e.smk > 0.4; if (!o.arms) o.arms = { r: 0, l: 1.0 }; }
            else if (e.state !== 'sit') o.arms = { r: 0.35, l: 0.5 };
          }
        }
        if (!isP && e.earBy) { o.gun = null; o.sm = 0; o.sit = 0; o.lean = 0; const w = Math.sin(S.time * 16 + e.id) * 0.25; o.arms = { r: 2.5 + w, l: 2.2 - w }; }   // aan zijn oor getrokken: armen in de lucht
        if (e.dead) { const a = e.t > 8 ? Math.max(0, 1 - (e.t - 8) / 4) : 1; if (a <= 0.02) return; }
        // bobbing bij lopen
        if (r.amp > 0.1) o.y += Math.abs(Math.sin(e.anim * PI)) * 0.5 * r.amp;
        person(solid, q, o);
        if (isP) personSilhouette(silh, o);
      };
      for (const e of S.peds) { if (!inV(e.x, e.y)) continue; drawPed(e, e.look, false, e.hitT > 0 && Math.floor(e.hitT * 40) % 2); }
      if (drawnPlayer) { const look = playerLook(); drawPed(pl, look, true, pl.hurtT > 0 && Math.floor(pl.hurtT * 30) % 2); }
      /* missie-geefpersoon + pijl */
      const gv = GT.missions.giver();
      if (gv && inV(gv.x, gv.y)) {
        const look = GT.CAST[gv.id].look, fake = gv._fake || (gv._fake = { x: gv.x, y: gv.y, dir: 'd', anim: 0, dead: false, fx: 0, fy: 0 });
        fake.x = gv.x; fake.y = gv.y; drawPed(fake, look, false, false);
        const bob = Math.sin(S.time * 4) * 1.5;
        fxA.sprite(gv.x, gh(M, gv.x, gv.y) + 24 + bob, gv.y, 8, 14, FUV('mark'), [1, 1, 1], 1);
      }
      /* pickups */
      for (const k of S.pickups) {
        if (!inV(k.x, k.y)) continue;
        const gy = gh(M, k.x, k.y), b = Math.sin((k.t || 0) * 4) * 1.5, kk = k.kind, sz = kk === 'tape' ? 14 : 12;
        fxB.flat(k.x, gy + 0.2, k.y, 0, 9, 5, FUV('shadow'), [0.1, 0.05, 0.2], 0.45);
        if (kk === 'gold') fxB.sprite(k.x, gy + 8 + b, k.y, 20, 20, FUV('glow'), [1, 0.88, 0.4], 0.35 + 0.15 * Math.sin((k.t || 0) * 6));
        if (kk === 'hoed') fxB.sprite(k.x, gy + 8 + b, k.y, 22, 22, FUV('glow'), [1, 0.88, 0.25], 0.4 + 0.2 * Math.sin((k.t || 0) * 6));
        if (kk.charAt(0) === 'w') fxB.sprite(k.x, gy + 8 + b, k.y, 20, 20, FUV('glow'), [0.7, 0.85, 1], 0.3 + 0.15 * Math.sin((k.t || 0) * 6));
        if (kk === 'tape') fxB.sprite(k.x, gy + 9 + b, k.y, 26, 26, FUV('glow'), [1, 0.4, 0.8], 0.45 + 0.2 * Math.sin((k.t || 0) * 6));
        fxA.sprite(k.x, gy + 3 + b, k.y, sz, sz, FUV(kk), [1, 1, 1], 1);
      }
      /* grondmarkeringen */
      const tg = GT.missions.target(), pulse = Math.sin(S.time * 4);
      const ring = (x, z, col, r) => { const rr = (r + pulse * 1.5) * 2.1; fxB.flat(x, gh(M, x, z) + 0.35, z, 0, rr, rr, FUV('ring'), col, 0.95); };
      for (const k in GT.SHOPS) { const o = M.pois[k]; if (o && o.door && inV(o.x, o.y)) ring(o.x, o.y, [1, 0.55, 0.78], 9); }
      if (S.city === 'kets' && M.pois[M.C.home] && inV(M.pois[M.C.home].x, M.pois[M.C.home].y)) { const o = M.pois[M.C.home]; ring(o.x, o.y, [0.55, 0.86, 1], 9); }
      if (tg) ring(tg.x, tg.y, [1, 0.88, 0.24], tg.kind === 'goto' ? 22 : 12);
      /* raketten */
      for (const r of S.rockets || []) {
        const sp = Math.hypot(r.vx, r.vy) || 1, ux = r.vx / sp, uy = r.vy / sp;
        fxB.sprite(r.x, 9, r.y + 2, 6, 6, FUV('glow'), [1, 0.7, 0.25], 0.7);
        for (let i = 0; i < 4; i++) fxB.sprite(r.x - ux * i * 1.6, 9, r.y + 2 - uy * i * 1.6, 3.2, 3.2, FUV('white'), i === 0 ? [1, 0.95, 0.8] : [0.62, 0.7, 0.55], 1);
      }
      /* kogels en deeltjes */
      for (const b of S.bullets) {
        const x = b.x, z = b.y + 6, y = 9;
        fxB.sprite(x, y, z, 2.2, 2.2, FUV('white'), [1, 0.96, 0.7], 1);
        fxB.sprite(x - b.vx * 0.02, y, z - b.vy * 0.02 * 1.0, 2.2, 2.2, FUV('white'), [1, 0.9, 0.5], 0.5);
      }
      for (const q of S.parts) {
        if (q.fl) {   // vlam: geel -> oranje -> rood, groeit en stijgt een beetje
          const a = GT.clamp(q.life / q.max, 0, 1), ag = 1 - a, fs = 2 + ag * 5.5, fc = ag < 0.3 ? [1, 0.93, 0.5] : ag < 0.62 ? [1, 0.6, 0.12] : [0.78, 0.2, 0.06];
          fxB.sprite(q.x, 7 + ag * 3, q.y + 6, fs, fs, FUV('white'), fc, Math.min(1, a * 1.6) * 0.95);
          continue;
        }
        const a = GT.clamp(q.life / q.max, 0, 1), s = Math.max(1.2, q.size * (q.g ? 1 + (1 - q.life / q.max) * 2 : 1) * 1.5), cl = hx(q.col);
        const rise = q.g ? (1 - a) * 6 : 0;
        fxB.sprite(q.x, 7 + rise, q.y + 6, s, s, FUV('white'), cl, a);
      }
      solid.commit(); silh.commit(); fxA.commit(); fxB.commit();
    },
    /* tekst-overlay op dezelfde lage resolutie */
    overlay(ctx) {
      const M = S.M, text = (str, x, y, col, sc) => { GT.font.draw(ctx, str, x + sc, y + sc, '#1c1424', sc); GT.font.draw(ctx, str, x, y, col, sc); };
      const bubble = (e, str, x, y) => {
        const sc = 2, w = GT.font.width(str, sc) + 10, bx = Math.round(x - w / 2), by = Math.round(y - 22);
        ctx.fillStyle = '#1c1424'; ctx.fillRect(bx - 2, by - 2, w + 4, 18); ctx.fillStyle = '#fffbe8'; ctx.fillRect(bx, by, w, 14); ctx.fillRect(Math.round(x) - 2, by + 14, 4, 4);
        GT.font.draw(ctx, str, bx + 5, by + 2, '#1c1424', sc);
      };
      for (const e of S.peds) {
        if (!e.bark || e.dead) continue;
        const p = R.project(e.x, gh(M, e.x, e.y) + 21, e.y); if (p[0] < -50 || p[0] > R.size().w + 50) continue;
        bubble(e, e.bark.text, p[0], p[1]);
      }
      for (const f of S.floats) {
        const p = R.project(f.x, 0, f.y); ctx.globalAlpha = GT.clamp(1.4 - f.t, 0, 1);
        const w = GT.font.width(f.text, 2); text(f.text, Math.round(p[0] - w / 2), Math.round(p[1]), f.col, 2);
      }
      ctx.globalAlpha = 1;
      if (S.flash > 0) { const sz = R.size(); ctx.fillStyle = 'rgba(255,240,200,' + Math.min(0.5, S.flash * 2) + ')'; ctx.fillRect(0, 0, sz.w, sz.h); }
    },
  };
})();
