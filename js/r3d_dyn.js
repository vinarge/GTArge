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

  /* ---------- tabellen en tijdelijke buffers voor de ronde bouwblokken (buis en bol) ---------- */
  const HPI = PI / 2, TABS = {};
  function tab(n) {
    let t = TABS[n]; if (t) return t;
    t = TABS[n] = { c: new Float64Array(n + 1), s: new Float64Array(n + 1) };
    for (let i = 0; i <= n; i++) { t.c[i] = Math.cos(i / n * 2 * PI); t.s[i] = Math.sin(i / n * 2 * PI); }
    return t;
  }
  const RP = new Float64Array(4096), RN = new Float64Array(4096), RU = new Float64Array(2048), RV = new Float64Array(2048), NOOPT = {};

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
    /* hoekpunt uit de tijdelijke ring-buffers (positie + normaal op index i) */
    pv(P, N, i, c, u, v) { this.vert(P[i], P[i + 1], P[i + 2], N[i], N[i + 1], N[i + 2], c, 1, u, v); }
    /* afgeknotte (elliptische) buis langs de lokale y-as, van y0 (straal rx0,rz0) naar y1 (rx1,rz1), middelpunt (cx,cz); gladde normalen.
       col = kleur onder, col1 = kleur boven (optioneel verloop); capT / capB = deksel boven / onder */
    tube(m, cx, cz, y0, y1, rx0, rz0, rx1, rz1, col, col1, seg, capT, capB, sq) {
      const N = seg, need = N * 6 + (capT ? N * 3 : 0) + (capB ? N * 3 : 0);
      if (this.n + need > this.max) return;
      if (typeof col === 'string') col = hx(col);
      col1 = col1 ? (typeof col1 === 'string' ? hx(col1) : col1) : col;
      const tb = tab(N), cs = tb.c, sn = tb.s, h = (y1 - y0) || 1e-6, sl = ((rx0 + rz0) - (rx1 + rz1)) * 0.5 / h, nl = Math.hypot(1, sl), P = RP, Nn = RN, N1 = N + 1;
      for (let r = 0; r < 2; r++) {
        const y = r ? y1 : y0, rx = r ? rx1 : rx0, rz = r ? rz1 : rz0;
        for (let k = 0; k <= N; k++) {
          const c = cs[k], s = sn[k];
          let lx, lz, nx, nz;
          if (sq) {   // afgeronde rechthoek (superellips met exponent sq): voor carrosserieen
            const ac = Math.abs(c), as = Math.abs(s), ee = 2 / sq, sc = c < 0 ? -1 : 1, ss = s < 0 ? -1 : 1;
            lx = cx + rx * sc * Math.pow(ac, ee); lz = cz + rz * ss * Math.pow(as, ee);
            nx = sc * Math.pow(ac, 2 - ee) / (rx || 1e-4); nz = ss * Math.pow(as, 2 - ee) / (rz || 1e-4);
          } else { lx = cx + rx * c; lz = cz + rz * s; nx = c / (rx || 1e-4); nz = s / (rz || 1e-4); }
          const l = (Math.hypot(nx, nz) || 1) * nl; nx /= l; nz /= l; const ny = sl / nl, i = (r * N1 + k) * 3;
          P[i] = m[0] * lx + m[1] * y + m[2] * lz + m[3]; P[i + 1] = m[4] * lx + m[5] * y + m[6] * lz + m[7]; P[i + 2] = m[8] * lx + m[9] * y + m[10] * lz + m[11];
          Nn[i] = m[0] * nx + m[1] * ny + m[2] * nz; Nn[i + 1] = m[4] * nx + m[5] * ny + m[6] * nz; Nn[i + 2] = m[8] * nx + m[9] * ny + m[10] * nz;
        }
      }
      const w = this.white, u = w[0], v = w[1];
      for (let k = 0; k < N; k++) {
        const a = k * 3, b = (k + 1) * 3, dd = (N1 + k) * 3, cc = (N1 + k + 1) * 3;
        this.pv(P, Nn, a, col, u, v); this.pv(P, Nn, dd, col1, u, v); this.pv(P, Nn, cc, col1, u, v);
        this.pv(P, Nn, a, col, u, v); this.pv(P, Nn, cc, col1, u, v); this.pv(P, Nn, b, col, u, v);
      }
      for (let e = 0; e < 2; e++) {
        if (!(e ? capT : capB)) continue;
        const y = e ? y1 : y0, cc = e ? col1 : col, sg = e ? 1 : -1, off = e * N1 * 3;
        const px = m[0] * cx + m[1] * y + m[2] * cz + m[3], py = m[4] * cx + m[5] * y + m[6] * cz + m[7], pz = m[8] * cx + m[9] * y + m[10] * cz + m[11];
        const nx = m[1] * sg, ny = m[5] * sg, nz = m[9] * sg;
        for (let k = 0; k < N; k++) {
          const a = off + k * 3, b = off + (k + 1) * 3;
          const s1 = e ? b : a, s2 = e ? a : b;   // bovenkant: (midden, k+1, k); onderkant: (midden, k, k+1)
          this.vert(px, py, pz, nx, ny, nz, cc, 1, u, v);
          this.vert(P[s1], P[s1 + 1], P[s1 + 2], nx, ny, nz, cc, 1, u, v); this.vert(P[s2], P[s2 + 1], P[s2 + 2], nx, ny, nz, cc, 1, u, v);
        }
      }
    }
    /* ellipsoide met middelpunt (cx,cy,cz), stralen (rx,ry,rz), nu x nv vlakjes, gladde normalen.
       o: lat0/lat1 (deel van de bol, radialen), keep(theta,phi) (welke vlakjes), prof(phi) (straalfactor, bv. kin), face (uv-cel van het gezicht, vlak geprojecteerd op de voorkant +x) */
    sph(m, cx, cy, cz, rx, ry, rz, col, nu, nv, o) {
      o = o || NOOPT;
      if (this.n + nu * nv * 6 > this.max) return;
      if (typeof col === 'string') col = hx(col);
      const l0 = o.lat0 != null ? o.lat0 : -HPI, l1 = o.lat1 != null ? o.lat1 : HPI, tb = tab(nu), cs = tb.c, sn = tb.s, P = RP, Nn = RN, w = this.white, fc = o.face, prof = o.prof, keep = o.keep, nu1 = nu + 1;
      const e = 0.5 / 48;
      for (let j = 0; j <= nv; j++) {
        const ph = l0 + (l1 - l0) * j / nv, cp = Math.cos(ph), sp = Math.sin(ph), pf = prof ? prof(ph) : 1;
        for (let k = 0; k <= nu; k++) {
          const c = cs[k], s = sn[k], dx = rx * pf * cp * c, dy = ry * sp, dz = rz * pf * cp * s, lx = cx + dx, ly = cy + dy, lz = cz + dz;
          let nx = cp * c / rx, ny = sp / ry, nz = cp * s / rz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
          const q = j * nu1 + k, i = q * 3;
          P[i] = m[0] * lx + m[1] * ly + m[2] * lz + m[3]; P[i + 1] = m[4] * lx + m[5] * ly + m[6] * lz + m[7]; P[i + 2] = m[8] * lx + m[9] * ly + m[10] * lz + m[11];
          Nn[i] = m[0] * nx + m[1] * ny + m[2] * nz; Nn[i + 1] = m[4] * nx + m[5] * ny + m[6] * nz; Nn[i + 2] = m[8] * nx + m[9] * ny + m[10] * nz;
          if (fc) {
            let fu = 0.5 - 0.5 * dz / rz, fv = 0.5 + 0.5 * dy / ry; fu = fu < e ? e : fu > 1 - e ? 1 - e : fu; fv = fv < e ? e : fv > 1 - e ? 1 - e : fv;
            RU[q] = fc[0] + (fc[2] - fc[0]) * fu; RV[q] = fc[1] + (fc[3] - fc[1]) * fv;
          }
        }
      }
      for (let j = 0; j < nv; j++) {
        const pa = l0 + (l1 - l0) * j / nv, pb = l0 + (l1 - l0) * (j + 1) / nv, southPole = Math.abs(Math.cos(pa)) < 1e-6, northPole = Math.abs(Math.cos(pb)) < 1e-6;
        for (let k = 0; k < nu; k++) {
          const th = (k + 0.5) / nu * 2 * PI;
          if (keep && !keep(th, (pa + pb) / 2)) continue;
          const qa = j * nu1 + k, qb = qa + 1, qd = qa + nu1, qc = qd + 1, front = fc && Math.cos(th) > 1e-3;
          const ua = front ? RU[qa] : w[0], va = front ? RV[qa] : w[1], ub = front ? RU[qb] : w[0], vb = front ? RV[qb] : w[1], uc = front ? RU[qc] : w[0], vc = front ? RV[qc] : w[1], ud = front ? RU[qd] : w[0], vd = front ? RV[qd] : w[1];
          if (!northPole) { this.pv(P, Nn, qa * 3, col, ua, va); this.pv(P, Nn, qd * 3, col, ud, vd); this.pv(P, Nn, qc * 3, col, uc, vc); }
          if (!southPole) { this.pv(P, Nn, qa * 3, col, ua, va); this.pv(P, Nn, qc * 3, col, uc, vc); this.pv(P, Nn, qb * 3, col, ub, vb); }
        }
      }
    }
    /* ring (torus) in het lokale y-z-vlak, as langs lokale x: hoofdellips (Ry,Rz) met middelpunt (cx,cy,cz), buisstraal r; voor de kaprand van een hoodie */
    torus(m, cx, cy, cz, Ry, Rz, r, col, nMaj, nMin) {
      if (this.n + nMaj * nMin * 6 > this.max) return;
      if (typeof col === 'string') col = hx(col);
      const P = RP, Nn = RN, w = this.white, tM = tab(nMaj), tm = tab(nMin), nm1 = nMin + 1;
      for (let i = 0; i <= nMaj; i++) {
        const ca = tM.c[i], sa = tM.s[i], L = Math.hypot(Ry * sa, Rz * ca) || 1, Ty = -Ry * sa / L, Tz = Rz * ca / L, ny = Rz * ca / L, nz = Ry * sa / L;   // Ty,Tz = raaklijn; (ny,nz) = naar buiten
        const py = cy + Ry * ca, pz = cz + Rz * sa;
        for (let k = 0; k <= nMin; k++) {
          const cb = tm.c[k], sb = tm.s[k], lx = cx + r * sb, ly = py + r * cb * ny, lz = pz + r * cb * nz, nx_ = sb, ny_ = cb * ny, nz_ = cb * nz, q = i * nm1 + k, j3 = q * 3;
          P[j3] = m[0] * lx + m[1] * ly + m[2] * lz + m[3]; P[j3 + 1] = m[4] * lx + m[5] * ly + m[6] * lz + m[7]; P[j3 + 2] = m[8] * lx + m[9] * ly + m[10] * lz + m[11];
          Nn[j3] = m[0] * nx_ + m[1] * ny_ + m[2] * nz_; Nn[j3 + 1] = m[4] * nx_ + m[5] * ny_ + m[6] * nz_; Nn[j3 + 2] = m[8] * nx_ + m[9] * ny_ + m[10] * nz_;
        }
      }
      for (let i = 0; i < nMaj; i++) for (let k = 0; k < nMin; k++) {
        const qa = i * nm1 + k, qb = qa + 1, qd = qa + nm1, qc = qd + 1, u = w[0], v = w[1];
        this.pv(P, Nn, qa * 3, col, u, v); this.pv(P, Nn, qd * 3, col, u, v); this.pv(P, Nn, qc * 3, col, u, v);
        this.pv(P, Nn, qa * 3, col, u, v); this.pv(P, Nn, qc * 3, col, u, v); this.pv(P, Nn, qb * 3, col, u, v);
      }
    }
    /* buis langs een gesloten lijn (pts = [x,y,z,...] in lokale coordinaten, tegen de klok in volgens het y-z-vlak): voor de kaprand die precies langs de rand van de kap loopt */
    loop(m, pts, r, col, nMin) {
      const nP = pts.length / 3; if (this.n + nP * nMin * 6 > this.max) return;
      if (typeof col === 'string') col = hx(col);
      let cx0 = 0, cy0 = 0, cz0 = 0; for (let i = 0; i < nP; i++) { cx0 += pts[i * 3]; cy0 += pts[i * 3 + 1]; cz0 += pts[i * 3 + 2]; } cx0 /= nP; cy0 /= nP; cz0 /= nP;
      const P = RP, Nn = RN, w = this.white, tm = tab(nMin), nm1 = nMin + 1;
      for (let i = 0; i <= nP; i++) {
        const a = (i % nP), p0 = ((i - 1 + nP) % nP) * 3, p1 = ((i + 1) % nP) * 3, o = a * 3;
        let tx = pts[p1] - pts[p0], ty = pts[p1 + 1] - pts[p0 + 1], tz = pts[p1 + 2] - pts[p0 + 2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        let rx = pts[o] - cx0, ry = pts[o + 1] - cy0, rz = pts[o + 2] - cz0; const dd = rx * tx + ry * ty + rz * tz; rx -= dd * tx; ry -= dd * ty; rz -= dd * tz; const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
        const bx = ry * tz - rz * ty, by = rz * tx - rx * tz, bz = rx * ty - ry * tx;   // Rr x T
        for (let k = 0; k <= nMin; k++) {
          const cb = tm.c[k], sb = tm.s[k], nx_ = sb * bx + cb * rx, ny_ = sb * by + cb * ry, nz_ = sb * bz + cb * rz, lx = pts[o] + r * nx_, ly = pts[o + 1] + r * ny_, lz = pts[o + 2] + r * nz_, j3 = (i * nm1 + k) * 3;
          P[j3] = m[0] * lx + m[1] * ly + m[2] * lz + m[3]; P[j3 + 1] = m[4] * lx + m[5] * ly + m[6] * lz + m[7]; P[j3 + 2] = m[8] * lx + m[9] * ly + m[10] * lz + m[11];
          Nn[j3] = m[0] * nx_ + m[1] * ny_ + m[2] * nz_; Nn[j3 + 1] = m[4] * nx_ + m[5] * ny_ + m[6] * nz_; Nn[j3 + 2] = m[8] * nx_ + m[9] * ny_ + m[10] * nz_;
        }
      }
      for (let i = 0; i < nP; i++) for (let k = 0; k < nMin; k++) {
        const qa = i * nm1 + k, qb = qa + 1, qd = qa + nm1, qc = qd + 1, u = w[0], v = w[1];
        this.pv(P, Nn, qa * 3, col, u, v); this.pv(P, Nn, qd * 3, col, u, v); this.pv(P, Nn, qc * 3, col, u, v);
        this.pv(P, Nn, qa * 3, col, u, v); this.pv(P, Nn, qc * 3, col, u, v); this.pv(P, Nn, qb * 3, col, u, v);
      }
    }
    commit() {
      this.geo.setDrawRange(0, this.n);
      this.ap.needsUpdate = this.an.needsUpdate = this.ac.needsUpdate = this.au.needsUpdate = true;
    }
  }

  /* ---------- opzet ---------- */
  let solid, silh, heroD, fxA, fxB, built = false, faces, fxt;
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
    silh.white = solid.white; silh.mesh.renderOrder = 3.5; sc.add(silh.mesh);
    /* de held en zijn voertuig staan in een eigen mesh die NA het silhouet wordt getekend (transparent=true met dekking 1): zo schijnt het gele silhouet alleen door muren en dergelijke heen, niet door de held zelf */
    heroD = new Dyn(30000, new THREE.MeshLambertMaterial({ vertexColors: true, map: faces.tex, transparent: true }), false);
    heroD.white = solid.white; heroD.mesh.castShadow = true; heroD.mesh.receiveShadow = true; heroD.mesh.renderOrder = 3.6; sc.add(heroD.mesh);
    fxA = new Dyn(12000, new THREE.MeshBasicMaterial({ vertexColors: true, map: fxt.tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }), true);
    fxA.mesh.renderOrder = 2; sc.add(fxA.mesh);
    fxB = new Dyn(16000, new THREE.MeshBasicMaterial({ vertexColors: true, map: fxt.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }), true);
    fxB.mesh.renderOrder = 4; sc.add(fxB.mesh);
    fxB.glow = null;
    R.CY = Math.cos(52 * PI / 180); R.SY = Math.sin(52 * PI / 180);
    R.dynStats = () => ({ solid: solid.n, hero: heroD.n, silh: silh.n, fxA: fxA.n, fxB: fxB.n });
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
    q.face = faceCell(q.acc); q.fuv = faces.cell(q.face); q.fem = !!look.fem; q.stype = look.stype;
    q.mouth = look.mouth != null ? look.mouth : (() => { const r = Math.random(); return r < 0.3 ? 0 : r < 0.5 ? 1 : r < 0.6 ? 2 : r < 0.8 ? 3 : r < 0.9 ? 4 : 5; })();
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
     PS = schaal: poppetjes zijn klein ten opzichte van auto's en gebouwen. Alle maten hieronder zijn 'ongeschaald'.
     Opbouw uit ronde bouwblokken (Dyn.tube = afgeknotte buis, Dyn.sph = ellipsoide): ovaal hoofd met neus en oren, getailleerd lijf,
     armen met schouder, elleboog en hand, benen met knie en schoen. Het wapen is een los voorwerp dat in de hand wordt gehouden. */
  const PS = 0.80, HIP = 6.5;
  const F1 = M3(), F2 = M3(), F3 = M3(), F4 = M3();
  let PLOD = 0;   // 1 = lagere detailstand voor personen (als er veel in beeld zijn)
  const jawProf = (ph) => ph >= 0 ? 1 : 1 - 0.1 * Math.pow(-ph / HPI, 1.6);
  const ANGC = { 1: 6, 2: 10, 3: 11, 4: 12, 5: 13, 7: 14, 9: 6 };   // gezichtscel -> boze variant
  const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const lite = (c, t) => [c[0] + (1 - c[0]) * t, c[1] + (1 - c[1]) * t, c[2] + (1 - c[2]) * t];
  const hairLim = (a, b) => (th, ph) => ph > a + b * Math.cos(th);
  const armBend = (a) => a < 0 ? 0.1 : a < 0.9 ? 0.1 + 0.45 * a : a < 1.4 ? 0.505 - 0.7 * (a - 0.9) : 0.15;
  function person(d, q, o) {
    const fat = q.fat, tw = 3.1 + fat * 0.9, td = 1.9 + fat * 0.45, flash = o.flash ? 0.65 : 0;
    const C = (c) => { if (typeof c === 'string') c = hx(c); return flash ? mix(c, flash) : c; };
    const base = sm.a, t = sm.c, rm = sm.d;
    rotY(rm, -o.ang); tr(t, o.x, o.y, o.z); mul(t, rm, base);
    if (o.dead) { rotZ(rm, -PI / 2 * o.dead); mul(base, rm, base); base[7] += Math.max(2.9, td * 1.28 * (1 + 0.09 * Math.max(0, fat)) + 0.2) * o.dead * PS; }
    else if (o.lean) { rotZ(rm, o.lean); mul(base, rm, base); }   // voorovergebogen (junks)
    if (o.sit) base[7] -= (HIP - 2.1) * PS;                                  // zittend op de grond
    // frame op pivot (px,py,pz) t.o.v. 'par', daarna gedraaid om de z-as (zwaaihoek)
    const fr = (par, px, py, pz, ang, out) => { tr(t, px * PS, py * PS, pz * PS); mul(par, t, out); if (ang) { rotZ(rm, ang); mul(out, rm, out); } return out; };
    const TB = (F, cx, cz, y0, y1, rx0, rz0, rx1, rz1, col, col1, seg, cT, cB) => d.tube(F, cx * PS, cz * PS, y0 * PS, y1 * PS, rx0 * PS, rz0 * PS, rx1 * PS, rz1 * PS, C(col), col1 ? C(col1) : null, seg, cT, cB);
    const SP = (F, cx, cy, cz, rx, ry, rz, col, nu, nv, op) => d.sph(F, cx * PS, cy * PS, cz * PS, rx * PS, ry * PS, rz * PS, C(col), nu, nv, op);
    const BX = (F, px, py, pz, hx_, hy_, hz_, col, ang) => { fr(F, px, py, pz, ang || 0, F4); d.box(F4, hx_ * PS, hy_ * PS, hz_ * PS, C(col)); };
    const lo = PLOD, S6 = lo ? 5 : 6, S8 = lo ? 6 : 8, HN = lo ? 8 : 12, HV = lo ? 6 : 8;
    /* klapperjonko: kegelvormig (smal filtertje, breed brandend uiteinde met as en gloed) en tussen duim en wijsvinger; F = frame met de lengte-as langs lokale y.
       Rook: onzichtbare 'deeltjes' die als functie van de tijd omhoog krullen vanaf de punt (geen opslag nodig). */
    const joint = (F, fire, seed, held) => {
      TB(F, 0, 0, -2.5, -1.5, 0.36, 0.36, 0.4, 0.4, '#cdbf9a', null, 6, false, false);                                  // filtertje
      TB(F, 0, 0, -1.5, 3.0, 0.4, 0.4, 0.9, 0.9, '#f1e9cc', null, lo ? 6 : 8, false, false);                              // kegel van vloeitjes
      if (!lo) TB(F, 0, 0, 1.2, 1.4, 0.7, 0.7, 0.72, 0.72, '#d9cfa8', null, 8, false, false);                              // plakrand
      TB(F, 0, 0, 3.0, 3.4, 0.9, 0.9, 0.78, 0.78, '#a8a090', fire ? '#ffb040' : '#ff6a20', lo ? 6 : 8, false, true);        // as met gloeiend uiteinde
      if (held) { SP(F, 0, -0.5, 0, 0.78, 0.62, 0.78, skin, 5, 3); SP(F, 0.5, -0.1, 0.45, 0.4, 0.55, 0.3, skin, 4, 3); }     // vingers die hem vasthouden
      const p0 = F, tipY = 3.5;
      const tx = (p0[0] * 0 + p0[1] * tipY * PS + p0[3]), ty = (p0[4] * 0 + p0[5] * tipY * PS + p0[7]), tz = (p0[8] * 0 + p0[9] * tipY * PS + p0[11]);
      const n = lo ? 3 : 5, T0 = S.time || 0;
      for (let i = 0; i < n; i++) {
        const age = ((T0 * (fire ? 0.9 : 0.55) + i / n + seed) % 1), a = (1 - age) * (fire ? 0.62 : 0.42), sz = (0.7 + age * 2.2) * PS * 1.2;
        fxB.sprite(tx + Math.sin(age * 7 + i * 2.1 + seed * 9) * age * 1.6, ty + age * 11 * PS * 1.2, tz + Math.cos(age * 6 + i * 1.7) * age * 1.2, sz, sz, FUV('white'), [0.88, 0.9, 0.92], a);
      }
    };
    const sw = o.swing, skin = q.skin, shirt = q.shirt, pants = q.pants;
    // ---- benen: heup, bovenbeen, knie, onderbeen, schoen ----
    let lA = o.sit ? 1.38 - (o.lean || 0) : sw, lB = o.sit ? 1.38 - (o.lean || 0) : -sw;
    if (o.kick) { lA = (o.kickA || 1.35) * o.kick + sw * (1 - o.kick); lB = -0.3 * o.kick - sw * (1 - o.kick); }   // trap: rechterbeen naar voren
    if (o.legs) { lA = o.legs[0]; lB = o.legs[1]; }                                                                 // vaste standen (Boston crab)
    const lz = (tw * 0.47 + 0.1) * (o.legSq != null ? o.legSq : 1), rTop = 1.6 + fat * 0.12, rKnee = 1.25 + fat * 0.06, LT = 3.4, LC = 2.9;
    [[-lz, lA, 0], [lz, lB, 1]].forEach((l) => {
      const a = l[1], straight = o.legs || o.sit, flex = o.legK != null ? o.legK : straight ? 0 : (o.kick && !l[2]) ? 0.12 : Math.max(0, -a) * 1.1 + Math.max(0, a) * 0.3;
      fr(base, 0, HIP, l[0], a, F1);
      TB(F1, 0, 0, -LT, 0, rKnee, rKnee, rTop, rTop, pants, null, S6, false, false);
      if (!lo) SP(F1, 0, 0, 0, rTop + 0.04, 1.3, rTop + 0.04, pants, 6, 3);
      fr(F1, 0, -LT, 0, -flex, F2);
      if (!lo) SP(F2, 0, 0, 0, rKnee + 0.05, rKnee + 0.05, rKnee + 0.05, pants, 6, 3);
      TB(F2, 0, 0, -LC, 0, 0.88, 0.88, rKnee, rKnee, pants, null, S6, false, false);
      fr(F2, 0, -LC, 0, -0.6 * (a - flex), F3);
      SP(F3, 0.7, 0.75, 0, 2.0, 0.95, 1.1, q.shoes, lo ? 6 : 7, lo ? 3 : 4);
    });
    // ---- romp: heupen, middel, borst, schouderlijn, nek ----
    const wk = 1 + 0.09 * Math.max(0, fat);
    const TR = [[6.3, td * 1.0, tw * 0.95], [8.4, td * 1.28 * wk, tw * 1.02], [10.4, td * 1.18 * wk, tw * 0.97], [12.2, td * 0.98, tw * 0.86], [13.3, td * 0.72, tw * 0.62], [14.4, 1.0, 1.05]];
    const rAt = (y) => { for (let i = 0; i < TR.length - 1; i++) if (y <= TR[i + 1][0]) { const k = Math.max(0, (y - TR[i][0]) / (TR[i + 1][0] - TR[i][0])); return [TR[i][1] + (TR[i + 1][1] - TR[i][1]) * k, TR[i][2] + (TR[i + 1][2] - TR[i][2]) * k]; } return [TR[5][1], TR[5][2]]; };
    for (let i = 0; i < TR.length - 1; i++) TB(base, 0, 0, TR[i][0], TR[i + 1][0], TR[i][1], TR[i][2], TR[i + 1][1], TR[i + 1][2], i === 0 ? pants : shirt, null, lo ? 8 : 10, i === 0, false);
    TB(base, 0, 0, 13.2, 15.3, 0.95, 1.0, 0.85, 0.9, skin, null, S6, false, false);                                  // nek
    // ---- armen: dunne buisarmen, schouder in het lijf ingebed, bij een hoodie met ribbelmanchet ----
    const hdy = q.hoodie || q.style === 'hood';
    const rib = hdy ? (lum(shirt) < 0.22 ? lite(shirt, 0.16) : mulc(shirt, 0.8)) : null;
    const AK = o.armK || 1, L1 = 3.4 * AK, L2 = 3.4 * AK, ar = o.arms || { r: -sw * 0.9, l: sw * 0.9 }, shZ = rAt(12.7)[1] + 0.2;
    const arm = (side, ang, bend, tlo) => {
      fr(base, 0, 12.7, side * shZ, ang, F1);
      const tl = tlo != null ? tlo : 0.13 * Math.max(0, 1 - Math.abs(ang) / 1.2);       // armen staan iets van het lijf af
      if (tl) { rotX(rm, -side * tl); mul(F1, rm, F1); }
      SP(F1, 0, 0, 0, 1.12, 1.12, 1.12, shirt, S6, lo ? 3 : 4);
      if (q.long) TB(F1, 0, 0, -L1, 0, 0.9, 0.9, 1.1, 1.1, shirt, null, S6, false, false);
      else { TB(F1, 0, 0, -2.0, 0, 1.0, 1.0, 1.1, 1.1, shirt, null, S6, false, true); TB(F1, 0, 0, -L1, -2.0, 0.84, 0.84, 1.0, 1.0, skin, null, S6, false, false); }
      fr(F1, 0, -L1, 0, bend, F2);
      if (!lo) SP(F2, 0, 0, 0, 0.92, 0.92, 0.92, q.long ? shirt : skin, 5, 3);
      TB(F2, 0, 0, -L2, 0, 0.72, 0.72, 0.9, 0.9, q.long ? mulc(shirt, 0.95) : skin, null, S6, false, false);
      if (rib && q.long) TB(F2, 0, 0, -L2 - 0.05, -L2 + 0.8, 0.88, 0.88, 0.8, 0.8, rib, null, S6, false, true);                // ribbelmanchet
      SP(F2, 0, -L2 - 0.3, 0, 0.9, 1.0, 0.85, skin, lo ? 4 : 5, lo ? 3 : 4);                                                       // hand
      return F2;
    };
    // beide handen naar een punt in de wereld (o.reach): tweedelige arm-IK, zodat de handen echt de enkels van het slachtoffer vasthouden
    let ik = null;
    if (o.reach) {
      const w = o.reach, dx = w[0] - base[3], dy = w[1] - base[7], dz = w[2] - base[11];
      ik = [(base[0] * dx + base[4] * dy + base[8] * dz) / PS, (base[1] * dx + base[5] * dy + base[9] * dz) / PS, (base[2] * dx + base[6] * dy + base[10] * dz) / PS];
    }
    [[-1, ar.r], [1, ar.l]].forEach((a) => {
      const side = a[0], ang = a[1];
      if (ik) {
        const ox = ik[0], oy = ik[1] - 12.7, oz = ik[2] + side * 0.9 - side * shZ, d3 = Math.hypot(ox, oy, oz) || 1, L2e = L2 + 0.3 * AK, dd = Math.min(d3, L1 + L2e - 0.05);
        const cb = Math.max(-1, Math.min(1, (dd * dd - L1 * L1 - L2e * L2e) / (2 * L1 * L2e))), b = Math.acos(cb), aa = Math.atan2(ox, -oy) - Math.atan2(L2e * Math.sin(b), L1 + L2e * cb);
        arm(side, aa, b, side * Math.asin(Math.max(-0.8, Math.min(0.8, oz / d3))));
        return;
      }
      if (o.sm > 0 && side === -1) return;   // rechterarm wordt apart getekend (hand naar mond)
      if (o.gun && side === -1) return;      // wapenarm: apart (arm + wapen in de hand)
      arm(side, ang, armBend(ang));
    });
    // rechterarm gebogen: hand bij de mond (roken / eten / klapperjonko)
    if (o.sm > 0) {
      const k = o.sm, a1 = 1.0 * k, a2 = 3.07 * k, zz = -shZ;
      arm(-1, a1, a2 - a1);
      const hxp = Math.sin(a1) * L1 + Math.sin(a2) * (L2 + 0.3), hyp = 12.7 - Math.cos(a1) * L1 - Math.cos(a2) * (L2 + 0.3), sk = o.smK, zi = zz + 1.5;
      if (sk === 'klapper') { fr(base, hxp + 0.9, hyp + 0.4, zi, -HPI + 0.55, F4); joint(F4, o.fire, (q.shirt[0] * 7) % 1, false); }   // vanuit de mond: schuin omhoog
      else if (sk === 'edible') { BX(base, hxp + 0.5, hyp + 0.3, zi, 1.0, 0.7, 1.0, '#6b3e22'); BX(base, hxp + 0.5, hyp + 1.05, zi, 0.8, 0.15, 0.8, '#3fae4a'); }
      else if (sk === 'hasj') { BX(base, hxp + 0.9, hyp + 0.3, zi, 1.0, 0.45, 0.45, '#5a3a22'); BX(base, hxp + 1.9, hyp + 0.3, zi, 0.2, 0.55, 0.55, '#ff7a2a'); }
      else if (sk === 'pipe') { BX(base, hxp + 1.4, hyp + 0.3, zi, 1.6, 0.26, 0.26, '#d8eef0'); SP(base, hxp + 3.1, hyp + 0.3, zi, 0.8, 0.8, 0.8, '#eef6f6', 6, 4); SP(base, hxp + 3.1, hyp + 0.55, zi, 0.5, 0.45, 0.5, o.fire ? '#ff9a3a' : '#ff6a20', 5, 3); }
      else { BX(base, hxp + 1.2, hyp + 0.3, zi, 1.3, 0.3, 0.3, '#f4eedc'); BX(base, hxp + 2.6, hyp + 0.3, zi, 0.2, 0.34, 0.34, '#ff7a2a'); }
    }
    // ---- wapen: los voorwerp in de rechterhand ----
    if (o.gun && !(o.sm > 0)) {
      const g = o.gun, a0 = ar.r, bend = 0.1, aTot = a0 + bend;
      const F = arm(-1, a0, bend);
      const gp = Math.max(-0.3, Math.min(0.45, aTot - HPI));                   // loop wijst langs de arm als die gestrekt voor je uit staat, anders schuin omlaag
      fr(F, 0, -L2 - 0.2, 0, gp - aTot, F3);                                     // wapen-frame: lokale +x = looprichting
      const GB = (px, py, pz, hx_, hy_, hz_, col, ang) => BX(F3, px, py, pz, hx_, hy_, hz_, col, ang);
      if (g === 'pistol') {
        GB(0.9, 0.55, 0, 1.7, 0.42, 0.3, '#34343e'); GB(0.55, 0.0, 0, 1.25, 0.22, 0.26, '#1d1d24'); GB(2.75, 0.55, 0, 0.28, 0.26, 0.2, '#0e0e12');
        GB(-0.35, -0.85, 0, 0.36, 1.0, 0.27, '#2a2630', 0.18); GB(0.45, -0.3, 0, 0.5, 0.06, 0.2, '#1d1d24');
      } else if (g === 'uzi') {
        GB(0.6, 0.35, 0, 1.5, 0.6, 0.45, '#1c1c24'); GB(2.4, 0.55, 0, 0.8, 0.18, 0.18, '#0e0e12'); GB(0.2, -1.25, 0, 0.3, 1.1, 0.3, '#101015'); GB(-0.5, -0.4, 0, 0.35, 0.75, 0.3, '#2a2630', 0.15); GB(-2.1, 0.4, 0, 0.7, 0.12, 0.3, '#2a2a30');
      } else if (g === 'shotgun') {
        GB(2.4, 0.5, 0, 2.9, 0.26, 0.26, '#3a3a42'); GB(1.7, 0.0, 0, 0.95, 0.36, 0.4, '#6b4524'); GB(-0.2, 0.35, 0, 0.9, 0.55, 0.4, '#2a2a32'); GB(-2.6, 0.1, 0, 2.0, 0.55, 0.38, '#7a5028', -0.12);
      } else if (g === 'rpg') {
        fr(F3, 0.6, 1.5, 0, -HPI, F4);   // buis langs lokale +x
        TB(F4, 0, 0, -4.6, 3.8, 0.95, 0.95, 0.95, 0.95, '#4a6a3a', null, 8, false, false); TB(F4, 0, 0, 3.8, 5.8, 0.95, 0.95, 1.55, 1.55, '#6b7a3a', '#8a9a4a', 8, false, true);
        TB(F4, 0, 0, -5.6, -4.6, 1.35, 1.35, 0.95, 0.95, '#2a2a2a', null, 8, false, false); GB(0.2, 0.1, 0, 0.35, 1.2, 0.3, '#2a2630', 0.1); GB(2.6, 2.75, 0, 0.5, 0.25, 0.25, '#222');
      } else if (g === 'klapper') {
        fr(F3, 0.3, 0.9, 0, -HPI + 0.85, F4);   // tussen de vingers, schuin omhoog (niet recht vooruit)
        joint(F4, o.fire, (q.shirt[0] * 7) % 1, true);
      } else if (g === 'durum') {   // vergeelde dürüm döner: opgerolde wrap in de vuist, schuin omhoog, vol vlekken, met slierten sla en vlees uit de top
        fr(F, 0, -L2 - 0.3, 0, 0.55, F3);   // lengte-as = verlengde van de arm (lokale -y), iets omhoog gekruld
        TB(F3, 0, 0, -9.2, 1.2, 1.35, 1.35, 1.3, 1.3, '#d9c365', '#c8b050', 10, false, true);
        TB(F3, 0, 0, -9.6, -9.1, 1.05, 1.05, 1.1, 1.1, '#7f8f4c', null, 8, false, false);                  // sla
        SP(F3, 0.25, -9.7, 0.1, 0.85, 0.5, 0.75, '#5c3b2b', 6, 4); SP(F3, -0.5, -9.6, 0.4, 0.6, 0.4, 0.55, '#b0607a', 5, 4); SP(F3, 0.4, -9.9, -0.5, 0.55, 0.4, 0.5, '#9aaa5a', 5, 4);
        TB(F3, 0, 0, -1.9, 0.5, 1.45, 1.45, 1.45, 1.45, '#cfd2d8', null, 10, false, false);               // folieband om de onderkant
        BX(F3, 1.34, -5.2, 0.2, 0.06, 1.3, 0.8, '#9a7a30'); BX(F3, -1.3, -6.8, -0.3, 0.06, 0.9, 0.7, '#a8862e'); BX(F3, 0.2, -3.6, 1.32, 0.9, 0.7, 0.06, '#8a6a28');   // vetvlekken
        SP(F3, 1.3, -7.8, 0.4, 0.2, 0.3, 0.3, '#6a8a3a', 4, 3); SP(F3, 0.5, -4.4, -1.28, 0.3, 0.2, 0.2, '#5a7a30', 4, 3);                                          // schimmel
      } else { GB(1.2, 0.3, 0, 1.8, 0.4, 0.3, '#23232c'); }
    }
    // ---- accessoires op het lijf ----
    const acc = q.acc;
    const onFront = (y, z, h, w2, col, dx) => {
      const xf = (yy) => { const r = rAt(yy); return r[0] * Math.sqrt(Math.max(0.05, 1 - (z / r[1]) * (z / r[1]))); };
      const x0 = xf(y - h), x1 = xf(y + h);
      BX(base, (x0 + x1) / 2 + (dx || 0.05), y, z, 0.12, h, w2, col, Math.atan2(x0 - x1, 2 * h));   // volgt de buik
    };
    if (acc.includes('tie')) { onFront(11.4, 0, 1.6, 0.55, '#b02030'); onFront(12.8, 0, 0.45, 0.75, '#b02030', 0.07); }
    if (acc.includes('bow')) { onFront(13.0, 0.55, 0.5, 0.6, '#b02030', 0.12); onFront(13.0, -0.55, 0.5, 0.6, '#b02030', 0.12); }
    if (acc.includes('chain')) { const r = rAt(12.9); TB(base, 0, 0, 12.55, 13.05, r[0] + 0.12, r[1] + 0.12, r[0] * 0.95 + 0.12, r[1] * 0.95 + 0.12, '#f0c030', null, 8, false, false); SP(base, rAt(11.9)[0] + 0.15, 11.8, 0, 0.38, 0.6, 0.42, '#f0c030', 6, 4); }
    if (acc.includes('apron')) { const r0 = rAt(7.6), r1 = rAt(11.2); TB(base, 0, 0, 7.6, 11.2, r0[0] + 0.13, r0[1] + 0.13, r1[0] + 0.13, r1[1] + 0.13, '#f4f0e8', null, 8, false, false); }
    if (acc.includes('badge')) onFront(11.2, 1.4, 0.6, 0.6, '#f0d040', 0.06);
    if (acc.includes('stripe')) { const r0 = rAt(10.4), r1 = rAt(10.9); TB(base, 0, 0, 10.4, 10.9, r0[0] + 0.1, r0[1] + 0.1, r1[0] + 0.1, r1[1] + 0.1, '#f2f2f2', null, 8, false, false); }
    if (hdy) {   // hoodie: buidelzak, trekkoordjes, ribbelrand onderaan
      const pk = lum(shirt) < 0.22 ? lite(shirt, 0.1) : mulc(shirt, 0.84), r8 = rAt(8.6), r6 = rAt(6.5);
      SP(base, r8[0] - 0.55, 8.3, 0, 1.0, 1.35, r8[1] * 0.72, pk, 8, lo ? 3 : 4);
      if (!lo) { onFront(11.9, 0.62, 0.95, 0.1, '#e8e8e8', 0.07); onFront(11.9, -0.62, 0.95, 0.1, '#e8e8e8', 0.07); }
      TB(base, 0, 0, 6.25, 7.1, r6[0] + 0.14, r6[1] + 0.14, rAt(7.1)[0] + 0.12, rAt(7.1)[1] + 0.12, rib, null, lo ? 8 : 10, false, false);
    }
    if (q.hoodie && q.style !== 'hood') {   // kap hangt naar beneden: dikke kraag om de nek en een plof stof achter in de nek
      TB(base, 0, 0, 13.0, 14.6, 2.3, 2.7, 1.9, 2.2, shirt, null, lo ? 8 : 10, false, false);
      SP(base, -2.05, 13.2, 0, 1.7, 1.5, 2.5, shirt, 8, lo ? 3 : 4);
    }
    // ---- hoofd: groot rond hoofd met flinke kin, grote ronde neus, witte bolle ogen ----
    const HY = 17.1, hs = 2.55, hy = 2.75, hz = 2.55, top = HY + hy, st = q.style, H = q.hair;
    const ang = o.angry ? 1 : 0, skinH = ang ? mixc(skin, [0.93, 0.2, 0.16], 0.42) : skin, sh = acc.includes('shades'), gl = acc.includes('glasses');
    const fuv = ang ? faces.cell(ANGC[q.face] || 6) : o.scared ? faces.cell(8) : q.fuv;
    SP(base, 0, HY, 0, hs, hy, hz, skinH, HN, HV, { face: fuv, prof: jawProf });
    SP(base, hs * 0.5, HY - hy * 0.68, 0, 1.3, 0.95, hz * 0.68, acc.includes('beard') ? '#40302a' : skinH, lo ? 6 : 8, lo ? 3 : 4);       // kin
    SP(base, hs - 0.1, HY - 0.75, 0, 0.9, 0.76, 0.7, mixc(skinH, [0.9, 0.35, 0.3], 0.14), lo ? 6 : 8, lo ? 3 : 5);                      // neus
    if (!lo) { SP(base, -0.1, HY - 0.2, -(hz - 0.02), 0.55, 0.75, 0.35, mulc(skinH, 0.94), 6, 3); SP(base, -0.1, HY - 0.2, hz - 0.02, 0.55, 0.75, 0.35, mulc(skinH, 0.94), 6, 3); }
    {   // ogen
      const ex = hs - 0.6, ey = HY + 0.3, ez = 0.92, ery = ang ? 0.6 : o.scared ? 1.0 : 0.8, pr = ang ? 0.2 : o.scared ? 0.17 : 0.28;
      [-1, 1].forEach((sd) => {
        const z = sd * ez;
        if (sh) { SP(base, ex + 0.05, ey, z, 0.6, 0.8, 0.98, '#14141c', lo ? 6 : 8, lo ? 3 : 5); return; }
        if (gl) SP(base, ex - 0.12, ey, z, 0.42, 1.2, 1.22, '#26262e', lo ? 6 : 8, lo ? 3 : 5);
        SP(base, ex, ey, z, 0.7, ery, 0.88, '#ffffff', lo ? 6 : 8, lo ? 3 : 5);
        if (lo) BX(base, ex + 0.66, ey - 0.1, z - sd * 0.3, 0.1, pr, pr * 0.9, '#121018');
        else SP(base, ex + 0.64, ey - 0.12, z - sd * 0.3, 0.14, pr, pr * 0.92, '#121018', 5, 3);
        if (ang) { fr(base, ex + 0.3, ey + ery * 0.85 + 0.14, z, 0, F4); rotX(rm, -sd * 0.5); mul(F4, rm, F4); d.box(F4, 0.22 * PS, 0.2 * PS, 1.05 * PS, C('#2a2020')); }   // gefronste wenkbrauwen
      });
    }
    {   // ---- mond (3D lippen, per persoon een andere) en snor ----
      const fxAt = (y) => Math.max(hs * 0.97 * Math.sqrt(Math.max(0, 1 - (y / hy) * (y / hy))), hs * 0.5 + 1.3 * Math.sqrt(Math.max(0, 1 - ((y + hy * 0.68) / 0.95) * ((y + hy * 0.68) / 0.95))));   // voorkant van het gezicht op hoogte y (t.o.v. HY)
      const hasSt = acc.includes('stache');
      if (hasSt) {
        const stc = mulc(H, 0.85), sy = -1.72, sx = fxAt(sy) + 0.05, ty = q.stype || 'thick', sg = lo ? 3 : 4;
        if (ty === 'pencil') SP(base, sx, HY + sy, 0, 0.3, 0.16, 1.35, stc, 8, sg);
        else if (ty === 'walrus') { SP(base, sx + 0.05, HY + sy - 0.1, 0, 0.62, 0.5, 1.7, stc, 8, sg); [-1, 1].forEach((sd) => SP(base, sx - 0.2, HY + sy - 0.7, sd * 1.35, 0.4, 0.55, 0.45, stc, 6, 3)); }
        else if (ty === 'handlebar') { SP(base, sx, HY + sy, 0, 0.38, 0.22, 1.15, stc, 8, sg); [-1, 1].forEach((sd) => SP(base, sx - 0.15, HY + sy + 0.32, sd * 1.55, 0.3, 0.38, 0.3, stc, 6, 3)); }
        else { SP(base, sx, HY + sy, 0, 0.52, 0.36, 1.5, stc, 8, sg); [-1, 1].forEach((sd) => SP(base, sx - 0.15, HY + sy - 0.3, sd * 1.3, 0.34, 0.4, 0.4, stc, 6, 3)); }
      }
      if (!ang && !o.scared) {   // boze/bange monden zitten in de gezichtstextuur; de rest krijgt echte lippen
        const my = hasSt ? -2.28 : -2.0, mx = fxAt(my) - 0.04, lip = q.fem ? '#c23a48' : mixc(skinH, [0.74, 0.26, 0.26], 0.5), dk = '#3a1012', mt = q.mouth | 0, g = lo ? 4 : 6;
        if (lo) SP(base, mx, HY + my, 0, 0.3, 0.2, 0.8, dk, 5, 3);
        else if (mt === 1) { SP(base, mx - 0.05, HY + my, 0, 0.3, 0.46, 1.05, dk, g, 4); BX(base, mx + 0.16, HY + my + 0.22, 0, 0.1, 0.12, 0.82, '#f4f0e0'); [-1, 1].forEach((sd) => SP(base, mx - 0.1, HY + my + 0.3, sd * 1.1, 0.26, 0.24, 0.3, lip, 5, 3)); }   // brede grijns met tanden
        else if (mt === 2) { SP(base, mx, HY + my, 0, 0.32, 0.52, 0.66, lip, g, 4); SP(base, mx + 0.1, HY + my, 0, 0.3, 0.34, 0.42, dk, g, 3); }   // 'o'-mondje
        else if (mt === 3) { SP(base, mx, HY + my, 0, 0.28, 0.12, 1.0, dk, g, 3); SP(base, mx - 0.02, HY + my - 0.24, 0, 0.3, 0.2, 0.72, lip, g, 3); }   // strak met onderlip
        else if (mt === 4) { SP(base, mx, HY + my - 0.04, -0.1, 0.3, 0.17, 0.78, lip, g, 3); SP(base, mx - 0.1, HY + my + 0.3, 0.95, 0.26, 0.22, 0.3, lip, 5, 3); SP(base, mx, HY + my - 0.05, -0.92, 0.24, 0.2, 0.28, dk, 5, 3); }   // scheve grijns
        else if (mt === 5) { SP(base, mx, HY + my + 0.16, 0, 0.34, 0.2, 0.8, lip, g, 3); SP(base, mx, HY + my - 0.14, 0, 0.36, 0.24, 0.78, lip, g, 3); SP(base, mx + 0.04, HY + my + 0.01, 0, 0.28, 0.07, 0.8, dk, g, 3); }   // volle lippen
        else { SP(base, mx, HY + my, 0, 0.32, 0.2, 0.78, lip, g, 3); SP(base, mx - 0.02, HY + my + 0.02, 0, 0.3, 0.08, 0.7, dk, g, 3); [-1, 1].forEach((sd) => SP(base, mx - 0.12, HY + my + 0.22, sd * 0.95, 0.26, 0.2, 0.3, lip, 5, 3)); }   // glimlach
      }
    }
    if (st === 'hood') {
      // kap: schelp (bol met een elliptische opening aan de voorkant) + dikke rand die exact langs de rand van die opening loopt (één geheel)
      const sx0 = -0.6, sy0 = HY + 0.3, rx_ = hs + 0.95, ry_ = hy + 0.85, rz_ = hz + 0.95, yo = -0.6, Ry = 2.9, Rz = 2.45;
      SP(base, sx0, sy0, 0, rx_, ry_, rz_, shirt, HN, HV, { keep: (th, ph) => { if (Math.cos(th) <= 0.1) return true; const yy = ry_ * Math.sin(ph) - yo, zz = rz_ * Math.cos(ph) * Math.sin(th); return (yy / Ry) * (yy / Ry) + (zz / Rz) * (zz / Rz) > 1; } });
      const nr = lo ? 16 : 24, pts = [];
      for (let i = 0; i < nr; i++) {
        const a = i / nr * 2 * PI, yy = yo + Ry * Math.cos(a), zz = Rz * Math.sin(a), s = Math.max(0.002, 1 - (yy / ry_) * (yy / ry_) - (zz / rz_) * (zz / rz_));
        pts.push((sx0 + rx_ * Math.sqrt(s)) * PS, (sy0 + yy) * PS, zz * PS);
      }
      d.loop(base, pts, 0.62 * PS, lum(shirt) < 0.22 ? lite(shirt, 0.1) : mulc(shirt, 0.9), lo ? 4 : 6);
      TB(base, 0, 0, 13.1, 14.8, 2.5, 2.8, 1.9, 2.2, shirt, null, lo ? 8 : 10, false, false);
    } else {
      const cap = (a, b, sx, sy, sz, ox, oy, col) => SP(base, ox, HY + oy, 0, hs + sx, hy + sy, hz + sz, col, HN, HV, { keep: hairLim(a, b) });
      if (st === 'short' || st === 'comb' || st === 'bun') cap(0.05, 0.5, 0.12, 0.1, 0.12, -0.1, 0.1, H);
      else if (st === 'wild') cap(-0.1, 0.5, 0.95, 0.8, 0.95, -0.2, 0.5, H);
      else if (st === 'long') { cap(-0.1, 0.5, 0.12, 0.1, 0.12, -0.1, 0.1, H); TB(base, -hs + 0.3, 0, HY - 5.2, HY + 0.6, 1.1, hz + 0.2, 1.3, hz + 0.4, H, null, 8, false, true); }
      else if (st === 'afro') cap(-0.25, 0.4, 1.2, 1.1, 1.2, -0.3, 0.5, H);
      if (st === 'comb') SP(base, 1.0, top - 0.1, 0, 1.5, 0.85, hz - 0.4, H, 8, 5);
      if (st === 'bun') SP(base, -1.0, top + 1.1, 0, 1.1, 1.1, 1.1, H, 8, 5);
      if (st === 'beanie') { cap(0.12, 0.05, 0.3, 0.3, 0.3, 0, 0.15, q.cap); TB(base, 0, 0, HY + 0.2, HY + 1.2, hs + 0.42, hz + 0.42, hs + 0.38, hz + 0.38, mulc(q.cap, 1.18), null, 12, false, false); }
    }
    // hoofddeksels
    if (acc.includes('cap') && st !== 'hood') {
      SP(base, -0.05, HY + 0.12, 0, hs + 0.32, hy + 0.28, hz + 0.32, q.cap, HN, HV, { keep: hairLim(0.34, 0.1) });
      SP(base, hs + 1.3, HY + 1.5, 0, 1.8, 0.2, hz - 0.1, mulc(q.cap, 0.75), 8, 3);
    }
    if (acc.includes('strawhat')) { TB(base, 0, 0, top - 0.05, top + 0.25, 4.7, 4.7, 4.5, 4.5, '#e8cc70', null, 12, true, true); SP(base, 0, top + 0.25, 0, 2.5, 1.6, 2.5, '#d8b858', 12, 5, { lat0: 0 }); TB(base, 0, 0, top + 0.2, top + 0.8, 2.52, 2.52, 2.42, 2.42, '#8a5a30', null, 12, false, false); }
    if (acc.includes('paperhat')) { TB(base, 0, 0, top - 0.3, top + 2.0, hs + 0.05, hz + 0.05, hs + 0.28, hz + 0.28, '#fafafa', null, 12, true, false); TB(base, 0, 0, top - 0.3, top + 0.4, hs + 0.08, hz + 0.08, hs + 0.1, hz + 0.1, '#d33', null, 12, false, false); }
    if (acc.includes('icehat')) { SP(base, 0, top - 0.3, 0, hs + 0.2, 1.8, hz + 0.2, '#f8a8c8', 12, 5, { lat0: 0 }); TB(base, 0, 0, top - 0.35, top + 0.25, hs + 0.22, hz + 0.22, hs + 0.2, hz + 0.2, '#fff', null, 12, false, false); }
    return base;
  }
  function personSilhouette(d, o) {
    const rm = sm.d, t = sm.c, base = sm.a, pm = sm.b, c = [1.0, 0.88, 0.25];
    rotY(rm, -o.ang); tr(t, o.x, o.y, o.z); mul(t, rm, base);
    tr(t, 0, 3.7 * PS, 0); mul(base, t, pm); d.box(pm, 3.0 * PS, 3.8 * PS, 3.6 * PS, c, null, false, true);
    tr(t, 0, 10.6 * PS, 0); mul(base, t, pm); d.box(pm, 3.0 * PS, 3.5 * PS, 5.6 * PS, c, null, false, true);
    tr(t, 0, 17.0 * PS, 0); mul(base, t, pm); d.box(pm, 4.0 * PS, 3.7 * PS, 4.2 * PS, c);
  }

  function pedPose(e, dt, isP) {
    const r = e._r || (e._r = { ang: e.dir ? DIRA[e.dir] : 0, amp: 0, pa: e.anim, gy: null });
    let target;
    if (isP && (e.fx || e.fy)) target = Math.atan2(e.fy, e.fx); else target = DIRA[e.dir] != null ? DIRA[e.dir] : r.ang;
    if (!isP && e.atkT > 0 && e.atkAng != null) target = e.atkAng;   // slaand/schoppend poppetje kijkt naar zijn slachtoffer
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
  /* trekstang tussen de tractor en het gesleepte voertuig: stang met oogje aan beide uiteinden */
  function towBar(d, c, gy) {
    const t = c.tow, o = t && t.car; if (!o || t.ex == null) return;
    const D1 = GT.CARS[c.type], cs = Math.cos(c.ang), sn = Math.sin(c.ang), ped = !o.type;
    const ax = c.x - cs * (D1.l / 2 - 1.5), az = c.y - sn * (D1.l / 2 - 1.5);
    const bx = t.ex, bz = t.ey;
    const len = Math.hypot(bx - ax, bz - az); if (len < 0.5) return;
    const a = Math.atan2(bz - az, bx - ax), y = gy + (ped ? 1.6 : 2.9), rm = sm.d, tm = sm.c, pm = sm.b;
    rotY(rm, -a); tr(tm, (ax + bx) / 2, y, (az + bz) / 2); mul(tm, rm, pm); d.box(pm, len / 2, ped ? 0.3 : 0.55, ped ? 0.3 : 0.55, ped ? '#8a6a3a' : '#2c2c32');
    tr(tm, ax, gy + 2.9, az); mul(tm, rm, pm); d.box(pm, 1.1, 0.95, 1.4, '#d6b23a');
    if (!ped) { tr(tm, bx, y, bz); mul(tm, rm, pm); d.box(pm, 1.1, 0.95, 1.4, '#d6b23a'); }
  }
  function car(d, c, o) {
    const TY = GT.CARS[c.type], L = TY.l, W = TY.w, hl = L / 2, hw = W / 2, type = c.type;
    const fl = o.flash ? 0.6 : 0;
    const col0 = c.wreck ? hx('#33302f') : hx(c.col), col = fl ? mix(col0, fl) : col0, roof = mulc(col, 1.1), dark = mulc(col, 0.62);
    const base = sm.a, t = sm.c, rm = sm.d, pm = sm.b;
    rotY(rm, -c.ang); tr(t, o.x, o.y, o.z); mul(t, rm, base);
    const B = (cx, cy, cz, X, Y, Z, cc) => { tr(t, cx, cy, cz); mul(base, t, pm); d.box(pm, X, Y, Z, cc); };
    const TIRE = '#16151a', RIM = '#c4cad2', HUB = '#6a7078';
    /* ronde wielen: band (cilinder) met lichte velg en naaf aan beide kanten */
    const wheel = (cx, cz, r, wd) => {
      tr(t, cx, r, cz); mul(base, t, pm); rotX(rm, HPI); mul(pm, rm, sm.m);   // lokale y-as van de buis -> wereld-z (as van het wiel)
      const M = sm.m, rr = r * 0.6;
      d.tube(M, 0, 0, -wd, wd, r, r, r, r, TIRE, TIRE, 10, true, true);
      d.tube(M, 0, 0, wd, wd + 0.08, rr, rr, rr, rr, RIM, RIM, 10, true, false); d.tube(M, 0, 0, -wd - 0.08, -wd, rr, rr, rr, rr, RIM, RIM, 10, false, true);
      d.tube(M, 0, 0, wd + 0.08, wd + 0.16, r * 0.22, r * 0.22, r * 0.22, r * 0.22, HUB, HUB, 6, true, false); d.tube(M, 0, 0, -wd - 0.16, -wd - 0.08, r * 0.22, r * 0.22, r * 0.22, r * 0.22, HUB, HUB, 6, false, true);
    };
    /* afgeronde carrosserie (rechthoek met ronde hoeken, afgeschuinde bovenrand): x-midden cx, y0..y1, halve lengte/breedte; cTop = kleur bovenkant */
    const RB = (cx, y0, y1, hlx, hwz, cc, ch, seg, cTop, sq) => {
      ch = ch == null ? 0.6 : ch; seg = seg || 24; sq = sq || 8; cTop = cTop || cc;
      tr(t, cx, 0, 0); mul(base, t, pm);
      d.tube(pm, 0, 0, y0, y1 - ch, hlx, hwz, hlx, hwz, cc, cc, seg, false, true, sq);
      d.tube(pm, 0, 0, y1 - ch, y1, hlx, hwz, hlx - ch, hwz - ch, cc, cTop, seg, true, false, sq);
    };
    const silhY = [0.4, 1];
    if (type === 'bike') {   // Gilera Runner 180 (scooter): rood/zwart, beenschild, instaplage, brede zit, kan een wheelie (draaipunt bij het achterwiel)
      if (c.wh > 0.01) {
        tr(t, -4.8, 0, 0); mul(base, t, pm); rotZ(rm, c.wh * 0.66); mul(pm, rm, sm.m); tr(t, 4.8, 0, 0); mul(sm.m, t, base);
      }
      const BK = '#1a1a1e', SIL = '#b8bec8', TAIL = o.brake ? '#ff3a2a' : '#8a1212';
      wheel(-4.8, 0, 2.3, 0.8); wheel(5.2, 0, 2.3, 0.8);                                                   // kleine scooterwielen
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
      RB(0, 0, 3, hl, hw, '#26262c', 0.7, 28, '#3a3a44', 6); RB(0, 3.0, 3.6, hl - 0.6, hw - 0.6, '#3a3a44', 0.1, 24, null, 6);
      RB(0, 3.6, 7.2, hl - 1.6, hw - 1.6, col, 0.7, 24, roof, 6); B(hl - 1.0, 5.2, 0, 1.0, 1.3, hw - 3.4, dark); B(0, 7.25, 0, hl - 2.2, 0.2, hw - 2.2, roof);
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
      RB(hl * 0.45, 1.9, 6.9, hl * 0.5, 3.4, col, 0.8, 20, roof);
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
      RB(0, 2.2, 12.6, hl, hw, col, 0.9, 32, mulc(col, 1.12), 10); roofY = 12.6;
      for (let s = -1; s <= 1; s += 2) { const z = s * (hw + 0.06); for (let i = 0; i < 6; i++) B(-hl + 7 + i * 6.8, 8.9, z, 2.6, 1.5, 0.05, GLASS2); B(0, 5.6, z, hl - 0.5, 0.35, 0.05, '#f4f4f4'); }
      B(hl + 0.05, 8.9, 0, 0.05, 1.8, hw - 1.0, GLASS2); B(hl + 0.05, 4.5, 0, 0.05, 0.7, hw - 1.2, '#222');
      B(-hl * 0.2, 13.3, 0, 4, 0.5, 3.4, '#b9bec6'); B(hl - 1.5, 11.4, 0, 0.08, 0.8, hw - 1.6, '#ffd23f');
    } else if (tall) {
      const hh = type === 'van' ? 9.3 : 9.8;
      RB(-3.2, 1.8, 9.4, hl - 3.2, hw, col, 0.8, 24, roof); roofY = 9.4;
      RB(hl - 3.6, 1.8, 5.4, 3.6, hw - 0.4, col, 0.9, 16);
      tr(t, 0, 0, 0); mul(base, t, pm);
      d.frustum(pm, hl - 6.8, hl - 3.0, -hw + 0.7, hw - 0.7, 5.2, hl - 4.4, hl - 3.0, -hw + 1.3, hw - 1.3, 9.2, col, roof, GLASS2);
      for (let s = -1; s <= 1; s += 2) B(hl - 5.4, 7.0, s * (hw + 0.06), 1.9, 1.1, 0.05, GLASS);
      if (type === 'van') for (let s = -1; s <= 1; s += 2) B(-1, 5.0, s * (hw + 0.06), hl - 6, 0.3, 0.05, '#2f6ad8');
      if (type === 'icecream') { for (let s = -1; s <= 1; s += 2) B(-2, 4.2, s * (hw + 0.06), hl - 7, 0.9, 0.05, '#5ba4e6'); B(-2, 11.8, 0, 2.3, 1.1, 2.3, '#e8c38a'); B(-2, 13.6, 0, 2.7, 1.2, 2.7, '#f6a8c8'); B(-2, 15.2, 0, 1.6, 0.8, 1.6, '#fff'); }
      if (type === 'me') { for (let s = -1; s <= 1; s += 2) B(-2, 6.4, s * (hw + 0.06), hl - 6, 0.35, 0.05, '#fff'); }
    } else {
      const cfg = CARDEF[type] || CARDEF.sedan, y0 = cfg.body[0], y1 = cfg.body[1];
      RB(0, y0, y1, hl, hw, col, 0.8, 24, roof);
      RB(hl - 0.5, y0 + 0.1, y0 + 1.6, 0.8, hw - 0.5, '#2a2a30', 0.25, 12); RB(-hl + 0.5, y0 + 0.1, y0 + 1.6, 0.8, hw - 0.5, '#2a2a30', 0.25, 12);   // bumpers
      B(hl - 0.1, (y1 + y0) / 2 + 0.3, 0, 0.1, (y1 - y0) / 2 - 0.8, hw - 1.8, mulc(col, 0.8)); // grille
      const cx0 = -hl + cfg.cs * L, cx1 = -hl + cfg.ce * L;
      tr(t, 0, 0, 0); mul(base, t, pm);
      d.frustum(pm, cx0, cx1, -hw + 0.9, hw - 0.9, y1, cx0 + cfg.bs * L, cx1 - cfg.fs * L, -hw + 1.6, hw - 1.6, y1 + cfg.ch, GLASS, roof, GLASS);
      roofY = y1 + cfg.ch;
      // voorruit iets lichter + stijlen
      B((cx0 + cx1) / 2 + 0.2, roofY + 0.03, 0, (cx1 - cx0) / 2 - (cfg.fs + cfg.bs) * L / 2 - 0.1, 0.1, hw - 1.7, roof);
      if (type === 'sport') { B(0, y1 + 0.2, 0, hl - 1, 0.1, 0.8, '#fff'); B(0, y1 + 0.22, 1.6, hl - 1, 0.1, 0.35, '#fff'); B(0, y1 + 0.22, -1.6, hl - 1, 0.1, 0.35, '#fff'); }
      if (type === 'taxi') B(0, roofY + 0.9, 0, 1.6, 0.9, 2.5, '#fff6d0');
      if (type === 'cop') { for (let s = -1; s <= 1; s += 2) B(0, 3.5, s * (hw + 0.06), hl - 2.8, 0.55, 0.05, '#1c2a60'); B(hl * 0.45, 5.3, 0, 3.0, 0.1, hw - 1.4, '#2a2a30'); }
      if (type === 'droom') {   // kever met regenboogstrepen, bloem op het dak en dikke spatborden
        const rb = ['#ff5a8a', '#ffd23f', '#5ae0a0', '#5a9aff'];
        for (let s = -1; s <= 1; s += 2) { rb.forEach((cc, i) => B(0, 2.0 + i * 0.62, s * (hw + 0.07), hl - 2.6, 0.3, 0.05, cc)); [-1, 1].forEach((e2) => B(e2 * hl * 0.58, 2.5, s * (hw - 0.1), 3.6, 1.5, 0.55, mulc(col, 0.9))); }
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
      solid.reset(); silh.reset(); heroD.reset(); fxA.reset(); fxB.reset();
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
        car(c.driver === 'player' ? heroD : solid, c, o);
        if (c.tow) towBar(c.driver === 'player' ? heroD : solid, c, o.y);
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
      const meleePose = (e, o, r) => {   // stoot of trap: zelfde animatie voor de speler en voor poppetjes die terugslaan
        const k = e.atkK || 'pr', ph = Math.min(1, 1 - e.atkT / (e.atkDur || 0.32)), a = Math.sin(ph * PI), ex = Math.min(1, a * 1.8);
        if (k === 'k1' || k === 'k2') { o.kick = a; o.kickA = k === 'k2' ? 1.85 : 1.55; o.arms = { r: -0.6 * a, l: 0.9 * a }; o.lean = 0.28 * a; }
        else if (k === 'pl') o.arms = { r: r.sw * 0.9, l: PI / 2 * 0.95 * ex };
        else o.arms = { r: PI / 2 * 0.95 * ex, l: r.sw * 0.9 };
      };
      const drawPed = (e, look, isP, hurtBlink) => {
        const gyT = gh(M, e.x, e.y - 1), r = pedPose(e, dt, isP);
        r.gy = r.gy == null ? gyT : r.gy + (gyT - r.gy) * Math.min(1, dt * 14);
        const q = prep(look);
        const o = { x: e.x, y: r.gy, z: e.y, ang: r.ang, swing: r.sw, flash: hurtBlink, dead: 0, gun: null, arms: null, angry: 0, scared: 0 };
        if (e.dead || (isP && S.state === 'over' && e.hp <= 0)) { e._fall = Math.min(1, (e._fall || 0) + dt * 5); o.dead = e._fall; }   // KO: de held ligt op de grond tijdens het KO-scherm
        else {
          const vCrab = !isP && e.crab; if (e.sleeping || vCrab || e.towBy) e._fall = Math.min(1, (e._fall || 0) + dt * (vCrab ? 5 : 3)); else if (e._fall > 0) e._fall = Math.max(0, e._fall - dt * 3);
          if (e._fall > 0) o.dead = e._fall;
          if (vCrab) { const f = e._fall || 0, w = Math.sin(S.time * 22) * 0.2; o.legs = [-1.2 * f, -1.2 * f]; o.legK = 1.2 * f; o.legSq = 1 - 0.7 * f; o.arms = { r: 2.9 + w * f, l: 2.9 - w * f }; }   // slachtoffer van de Boston crab: plat op de buik, benen gekruist en omhoog gevouwen, armen voor zich, tikt af
          if (isP) {
            if (S.cur === 'durum') {   // knuppel-zwaai: arm naar achter boven, dan snel naar voren/omlaag, terug naar rust
              o.gun = 'durum'; let ar = 1.05 + 0.05 * Math.sin(S.time * 3);
              if (e.atkT > 0) {
                const u = Math.min(1, 1 - e.atkT / (e.atkDur || 0.5)), sm = (x) => x * x * (3 - 2 * x);
                ar = u < 0.3 ? 1.05 + (2.75 - 1.05) * sm(u / 0.3) : u < 0.58 ? 2.75 + (0.45 - 2.75) * sm((u - 0.3) / 0.28) : 0.45 + (1.05 - 0.45) * sm((u - 0.58) / 0.42);
                o.lean = 0.32 * Math.sin(Math.min(1, Math.max(0, (u - 0.25) / 0.45)) * PI);
              }
              o.arms = { r: ar, l: -r.sw * 0.4 };
            } else if (S.cur !== 'fist') { o.gun = S.cur; o.arms = { r: PI / 2 * 0.95, l: -r.sw * 0.4 }; }
            else if (e.crab) {   // Boston crab: staat gespreid boven het slachtoffer (gezicht naar zijn voeten), leunt achterover en trekt zijn enkels naar zich toe
              const v = e.crab.v, vr = v && v._r;
              o.legs = [0.55, 0.55]; o.legK = 0.9; o.legSq = 2.4; o.lean = 0.3; o.armK = 1.55; o.angry = 1; o.arms = { r: 1.2, l: 1.2 };
              if (vr) {
                const vq = prep(v.look), vtd = 1.9 + vq.fat * 0.45, f = Math.min(1, v._fall || 0), lift = Math.max(2.9, vtd * 1.28 * (1 + 0.09 * Math.max(0, vq.fat)) + 0.2) * PS;
                const a = -1.2 * f, fl = 1.2 * f, hipS = HIP * PS, kA = hipS - 3.4 * PS * Math.cos(a), kH = lift - 3.4 * PS * Math.sin(a), t2 = a - fl;
                const aA = kA - 2.9 * PS * Math.cos(t2), aH = kH - 2.9 * PS * Math.sin(t2), ca = Math.cos(vr.ang), sa = Math.sin(vr.ang);
                o.reach = [v.x + ca * aA, vr.gy + aH, v.y + sa * aA];
              }
            }
            else if (e.ear) { o.arms = { r: 1.95, l: r.sw * 0.9 }; }                                   // rechterhand omhoog naar het oor
            else if (e.atkT > 0) meleePose(e, o, r);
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
          if (!isP && e.atkT > 0 && !o.gun && !(o.sm > 0)) meleePose(e, o, r);   // terugslaan: zichtbaar stompen of schoppen, in de maat met de schade
          if (!isP && e.junk) {
            o.lean = e.state === 'sit' ? -0.3 : -0.2; o.swing *= 0.55;
            if (e.state === 'sit') { o.sit = 1; o.swing = 0; if (!(e.smk > 0)) o.arms = { r: 1.0, l: 1.0 }; }
            if (e.smk > 0) { o.sm = Math.min(1, (1.9 - e.smk) / 0.3, e.smk / 0.3); o.smK = 'pipe'; o.fire = e.smk < 1.4 && e.smk > 0.4; if (!o.arms) o.arms = { r: 0, l: 1.0 }; }
            else if (e.state !== 'sit') o.arms = { r: 0.35, l: 0.5 };
          }
        }
        if (!isP && e.kickT > 0 && !e.dead) {   // schop onder de kont: vooroverbuigen, armen in de lucht, even omhoog gehipt, strompelende benen
          const k = Math.min(1, e.kickT / 0.6), w = Math.sin(S.time * 30 + e.id) * 0.3;
          o.gun = null; o.sm = 0; o.sit = 0; o.lean = -0.5 * Math.min(1, k * 1.8); o.arms = { r: 2.5 + w, l: 2.3 - w };
          o.legs = [0.55 * k, -0.75 * k]; o.y += Math.sin(Math.min(1, (1 - k) * 2.2) * PI) * 1.4; o.scared = 1;
        }
        // gezichtsuitdrukking: boos bij vechten/achtervolgen/slaan, bang bij vluchten
        if (isP) { if (e.atkT > 0 && !e.dead) o.angry = 1; else if (e.hurtT > 0) o.scared = 1; }
        else if (!e.dead && !e.sleeping) { if (e.state === 'fight' || e.state === 'chase' || e.angry > 0) o.angry = 1; else if (e.state === 'flee') o.scared = 1; }
        if (!isP && e.towBy && !e.dead) { o.scared = 1; o.gun = null; o.sm = 0; const w = Math.sin(S.time * 14 + e.id) * 0.5; o.arms = { r: 2.7 + w, l: 2.5 - w }; }   // vastgebonden aan de tractor: ligt op zijn rug en zwaait wanhopig met zijn armen
        if (!isP && e.earBy) { o.gun = null; o.sm = 0; o.sit = 0; o.lean = 0; const w = Math.sin(S.time * 16 + e.id) * 0.25; o.arms = { r: 2.5 + w, l: 2.2 - w }; }   // aan zijn oor getrokken: armen in de lucht
        if (e.dead) { const a = e.t > 8 ? Math.max(0, 1 - (e.t - 8) / 4) : 1; if (a <= 0.02) return; }
        // bobbing bij lopen
        if (r.amp > 0.1) o.y += Math.abs(Math.sin(e.anim * PI)) * 0.5 * r.amp;
        person(isP ? heroD : solid, q, o);
        if (isP) personSilhouette(silh, o);
      };
      { let nvis = 0; for (const e of S.peds) if (inV(e.x, e.y)) nvis++; PLOD = nvis > 16 ? 1 : 0; }   // veel personen in beeld: iets minder detail per persoon
      for (const e of S.peds) { if (!inV(e.x, e.y)) continue; drawPed(e, e.look, false, e.hitT > 0 && Math.floor(e.hitT * 40) % 2); }
      PLOD = 0;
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
      for (const b of S.bullets) {   // echte kogelvorm (koperen punt + messing huls) met een klein vlammetje/spoor erachter
        const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, x = b.x, z = b.y + 6, y = 9, a = Math.atan2(uy, ux);
        rotY(sm.d, -a); tr(sm.c, x, y, z); mul(sm.c, sm.d, sm.b);
        solid.sph(sm.b, 0.95, 0, 0, 1.45, 0.55, 0.55, hx('#c8844a'), 6, 4);
        tr(sm.c, -0.55, 0, 0); mul(sm.b, sm.c, sm.a); solid.box(sm.a, 0.85, 0.52, 0.52, hx('#d8b24a'));
        const fl = 0.85 + 0.3 * Math.sin(S.time * 60 + b.x * 0.7);
        fxB.sprite(x - ux * 2.6, y, z - uy * 2.6, 2.1 * fl, 1.5 * fl, FUV('white'), [1, 0.62, 0.16], 0.9);
        fxB.sprite(x - ux * 4.2, y, z - uy * 4.2, 1.6 * fl, 1.2 * fl, FUV('white'), [1, 0.78, 0.3], 0.6);
        fxB.sprite(x - ux * 5.6, y, z - uy * 5.6, 1.1, 0.9, FUV('white'), [1, 0.9, 0.55], 0.32);
        fxB.sprite(x - ux * 1.6, y, z - uy * 1.6, 1.3, 1.0, FUV('white'), [1, 0.97, 0.8], 1);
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
      solid.commit(); silh.commit(); heroD.commit(); fxA.commit(); fxB.commit();
    },
    /* tekst-overlay op dezelfde lage resolutie */
    overlay(ctx) {
      const M = S.M, text = (str, x, y, col, sc) => { GT.font.draw(ctx, str, x + sc, y + sc, '#1c1424', sc); GT.font.draw(ctx, str, x, y, col, sc); };
      const bubble = (e, str, x, y) => {
        const sc = 2, w = GT.font.width(str, sc) + 10, bx = Math.round(x - w / 2), by = Math.round(y - 22);
        ctx.fillStyle = '#1c1424'; ctx.fillRect(bx - 2, by - 2, w + 4, 18); ctx.fillStyle = '#fffbe8'; ctx.fillRect(bx, by, w, 14); ctx.fillRect(Math.round(x) - 2, by + 14, 4, 4);
        GT.font.draw(ctx, str, bx + 5, by + 2, '#1c1424', sc);
      };
      for (const e of S.peds.concat(S.p && !S.p.car ? [S.p] : [])) {
        if (!e.bark || e.dead) continue;
        const p = R.project(e.x, gh(M, e.x, e.y) + 18, e.y); if (p[0] < -50 || p[0] > R.size().w + 50) continue;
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
