/* GTArge - 3D: eenvoudige geometrie-bouwer (vlakke kleuren per hoekpunt, platte normalen) */
(function () {
  'use strict';
  const GT = window.GT, THREE = window.THREE;
  const R = (GT.r3d = GT.r3d || {});
  THREE.ColorManagement.enabled = false; // we werken direct in sRGB-waarden, zoals pixel art

  const hcache = {};
  const hx = (h) => {
    if (Array.isArray(h)) return h;
    if (hcache[h]) return hcache[h];
    let s = h.slice(1);
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];   // '#aaa' -> '#aaaaaa' (anders kleurde '#555' donkerblauw)
    const n = parseInt(s, 16);
    return (hcache[h] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
  };
  const mulc = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  R.hx = hx; R.mulc = mulc; R.mixc = mixc;

  class Geo {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
    get count() { return this.p.length / 3; }
    /* driehoek met platte normaal */
    tri(a, b, c, ca, cb, cc, uva, uvb, uvc) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      cb = cb || ca; cc = cc || ca;
      this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      this.c.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
      if (uva) this.u.push(uva[0], uva[1], uvb[0], uvb[1], uvc[0], uvc[1]); else this.u.push(0, 0, 0, 0, 0, 0);
    }
    /* vlak a,b,c,d tegen de klok in gezien van buiten. col = 1 kleur of 4 kleuren; uv = 4 uv-paren of null */
    quad(a, b, c, d, col, uv) {
      let c0, c1, c2, c3;
      if (Array.isArray(col[0])) { c0 = col[0]; c1 = col[1]; c2 = col[2]; c3 = col[3]; } else { c0 = c1 = c2 = c3 = col; }
      if (uv) { this.tri(a, b, c, c0, c1, c2, uv[0], uv[1], uv[2]); this.tri(a, c, d, c0, c2, c3, uv[0], uv[2], uv[3]); }
      else { this.tri(a, b, c, c0, c1, c2); this.tri(a, c, d, c0, c2, c3); }
    }
    /* doos. o: tex (wereld-uv's /16), sh (donkerder aan de onderkant), skip (string met n s e w t), top (kleur bovenkant) */
    box(x0, y0, z0, x1, y1, z1, col, o) {
      o = o || {};
      col = hx(col);
      const sh = o.sh == null ? 0.84 : o.sh, lo = sh < 1 ? mulc(col, sh) : col, sk = o.skip || '';
      const tex = o.tex, U = 1 / 16;
      const sides = [col, col], low = [lo, lo];
      // zuid (+z)
      if (!sk.includes('s')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [lo, lo, col, col], tex ? [[x0 * U, y0 * U], [x1 * U, y0 * U], [x1 * U, y1 * U], [x0 * U, y1 * U]] : null);
      // noord (-z)
      if (!sk.includes('n')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [lo, lo, col, col], tex ? [[x1 * U, y0 * U], [x0 * U, y0 * U], [x0 * U, y1 * U], [x1 * U, y1 * U]] : null);
      // oost (+x)
      if (!sk.includes('e')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [lo, lo, col, col], tex ? [[z1 * U, y0 * U], [z0 * U, y0 * U], [z0 * U, y1 * U], [z1 * U, y1 * U]] : null);
      // west (-x)
      if (!sk.includes('w')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [lo, lo, col, col], tex ? [[z0 * U, y0 * U], [z1 * U, y0 * U], [z1 * U, y1 * U], [z0 * U, y1 * U]] : null);
      // bovenkant
      if (!sk.includes('t')) { const tc = o.top ? hx(o.top) : col; this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], tc, o.tex || o.topTex ? [[x0 * U, z1 * U], [x1 * U, z1 * U], [x1 * U, z0 * U], [x0 * U, z0 * U]] : null); }
    }
    /* zadeldak, nok langs x. Geeft de hoogte van de nok terug */
    gable(x0, z0, x1, z1, y0, rise, col, o) {
      o = o || {};
      col = hx(col);
      const ovx = o.ovx == null ? 2 : o.ovx, ovz = o.ovz == null ? 3 : o.ovz, zm = (z0 + z1) / 2, U = 1 / 16;
      const xa = x0 - ovx, xb = x1 + ovx, za = z0 - ovz, zb = z1 + ovz, len = Math.hypot(zb - zm, rise);
      const lowc = mulc(col, 0.9), hic = mulc(col, 1.08);
      this.quad([xa, y0, zb], [xb, y0, zb], [xb, y0 + rise, zm], [xa, y0 + rise, zm], [lowc, lowc, hic, hic], [[xa * U, 0], [xb * U, 0], [xb * U, len * U], [xa * U, len * U]]);
      this.quad([xb, y0, za], [xa, y0, za], [xa, y0 + rise, zm], [xb, y0 + rise, zm], [lowc, lowc, hic, hic], [[xb * U, 0], [xa * U, 0], [xa * U, len * U], [xb * U, len * U]]);
      // dakrand (dikte)
      const ed = mulc(col, 0.55);
      this.quad([xa, y0 - 0.8, zb], [xb, y0 - 0.8, zb], [xb, y0, zb], [xa, y0, zb], ed);
      this.quad([xb, y0 - 0.8, za], [xa, y0 - 0.8, za], [xa, y0, za], [xb, y0, za], ed);
      return y0 + rise;
    }
    /* driehoekige gevelpunt links en rechts (zelfde kleur/uv als muur) */
    gableEnds(x0, z0, x1, z1, y0, rise, col, tex) {
      col = hx(col); const zm = (z0 + z1) / 2, lo = mulc(col, 0.84), U = 1 / 16;
      const uv = (z, y) => (tex ? [z * U, y * U] : null);
      this.tri([x0, y0, z0], [x0, y0, z1], [x0, y0 + rise, zm], lo, lo, col, uv(z0, y0), uv(z1, y0), uv(zm, y0 + rise));
      this.tri([x1, y0, z1], [x1, y0, z0], [x1, y0 + rise, zm], lo, lo, col, uv(z1, y0), uv(z0, y0), uv(zm, y0 + rise));
    }
    /* cilinder (zijkant + deksel), n zijden */
    cyl(cx, cz, r, y0, y1, n, col, o) {
      o = o || {}; col = hx(col); const lo = mulc(col, o.sh == null ? 0.85 : o.sh), tc = o.top ? hx(o.top) : col, r1 = o.r1 == null ? r : o.r1;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        const ax = cx + Math.cos(a0) * r, az = cz + Math.sin(a0) * r, bx = cx + Math.cos(a1) * r, bz = cz + Math.sin(a1) * r;
        const ax1 = cx + Math.cos(a0) * r1, az1 = cz + Math.sin(a0) * r1, bx1 = cx + Math.cos(a1) * r1, bz1 = cz + Math.sin(a1) * r1;
        this.quad([bx, y0, bz], [ax, y0, az], [ax1, y1, az1], [bx1, y1, bz1], [lo, lo, col, col]);
        if (!o.open) this.tri([cx, y1, cz], [bx1, y1, bz1], [ax1, y1, az1], tc);
      }
    }
    /* kegel */
    cone(cx, cz, r, y0, y1, n, col, o) {
      o = o || {}; col = hx(col); const lo = mulc(col, o.sh == null ? 0.8 : o.sh), alt = o.alt ? hx(o.alt) : null;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        const c = alt && i % 2 ? alt : col, l = alt && i % 2 ? mulc(alt, 0.8) : lo;
        this.tri([cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r], [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r], [cx, y1, cz], l, l, c);
      }
    }
    /* vlakke schijf (ellips) in het xz-vlak op hoogte y */
    disc(cx, cz, rx, rz, y, n, col) {
      col = hx(col);
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        this.tri([cx, y, cz], [cx + Math.cos(a1) * rx, y, cz + Math.sin(a1) * rz], [cx + Math.cos(a0) * rx, y, cz + Math.sin(a0) * rz], col);
      }
    }
    /* lowpoly-bol: ico-geometrie, platte normalen, kleur loopt van donker (onder) naar licht (boven) */
    blob(cx, cy, cz, rx, ry, rz, dark, light, rnd, detail, jitter) {
      const src = blobSrc(detail || 1), P = src.pos; dark = hx(dark); light = hx(light);
      const jit = jitter == null ? 0.12 : jitter;
      const tmp = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (let i = 0; i < P.length; i += 9) {
        for (let k = 0; k < 3; k++) {
          const x = P[i + k * 3], y = P[i + k * 3 + 1], z = P[i + k * 3 + 2];
          // zelfde hoekpunt = zelfde verstoring (hash op afgeronde positie) zodat de bol dicht blijft
          const h = hashv(x, y, z), s = 1 + (h - 0.5) * 2 * jit;
          tmp[k][0] = cx + x * rx * s; tmp[k][1] = cy + y * ry * s; tmp[k][2] = cz + z * rz * s;
        }
        const ny = (P[i + 1] + P[i + 4] + P[i + 7]) / 3;
        const t = Math.max(0, Math.min(1, ny * 0.5 + 0.55 + (rnd ? (rnd() - 0.5) * 0.35 : 0)));
        const c = mixc(dark, light, t);
        this.tri(tmp[0], tmp[1], tmp[2], c);
      }
    }
    /* naar BufferGeometry */
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
      g.computeBoundingSphere(); g.computeBoundingBox();
      return g;
    }
  }
  R.Geo = Geo;

  function hashv(x, y, z) {
    const a = Math.round(x * 1000), b = Math.round(y * 1000), c = Math.round(z * 1000);
    let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
    h = (h ^ (h >>> 13)) * 1274126177; h = h ^ (h >>> 16);
    return ((h >>> 0) % 10000) / 10000;
  }
  const bsrc = {};
  function blobSrc(d) {
    if (bsrc[d]) return bsrc[d];
    const g = new THREE.IcosahedronGeometry(1, d), ng = g.index ? g.toNonIndexed() : g;
    return (bsrc[d] = { pos: Array.from(ng.attributes.position.array) });
  }
})();
