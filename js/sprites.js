/* GTArge - sprites: alle pixel art wordt procedureel getekend (origineel, geen externe assets) */
(function () {
  'use strict';
  const GT = window.GT;
  const S = (GT.spr = {});

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  }
  function rect(x, c, px, py, w, h) { x.fillStyle = c; x.fillRect(px | 0, py | 0, w | 0, h | 0); }
  function disc(x, c, cx, cy, r) {
    x.fillStyle = c;
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy + r * 0.5)));
      x.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
    }
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = GT.clamp((n >> 16) + amt, 0, 255), g = GT.clamp(((n >> 8) & 255) + amt, 0, 255), b = GT.clamp((n & 255) + amt, 0, 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  S.mk = mk; S.rect = rect; S.disc = disc; S.shade = shade;

  /* ---------- palet ---------- */
  GT.pal = {
    grass: ['#6f9d3a', '#79a843', '#648f34', '#85b24b'],
    road: ['#4d4955', '#555160', '#46424e'],
    walk: ['#c9b99c', '#bfae90', '#d3c4a8'],
    sand: ['#e8d49b', '#dfc98a', '#efdda8'],
    water: ['#2f8f8f', '#37a0a0', '#287f84'],
    brick: ['#b4684a', '#a65e43', '#c07656'],
    asphalt: ['#5a5662', '#625e6c'],
  };

  /* ---------- pixel font 3x5 (hoofdletters, cijfers, leestekens) ---------- */
  const GL = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
    F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
    K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
    P: '110101110100100', Q: '010101101111011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
    U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
    Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
    4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
    9: '111101111001110', '.': '000000000000010', ',': '000000000010100', '!': '010010010000010', '-': '000000111000000', "'": '010010000000000',
    '&': '010101010101011', '$': '011110010011110', ':': '000010000010000', '?': '110001010000010', ' ': '000000000000000',
    '/': '001001010100100', '+': '000010111010000', '(': '010100100100010', ')': '010001001001010', '#': '101111101111101',
  };
  GT.font = {
    width(t, sc) { return t.length * 4 * (sc || 1) - (sc || 1); },
    draw(x, t, px, py, col, sc) {
      sc = sc || 1; x.fillStyle = col || '#fff';
      t = String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
      for (let i = 0; i < t.length; i++) {
        const g = GL[t[i]] || GL['?'];
        for (let k = 0; k < 15; k++) if (g[k] === '1') x.fillRect(px + (i * 4 + (k % 3)) * sc, py + Math.floor(k / 3) * sc, sc, sc);
      }
    },
  };

  /* ---------- mensen ---------- */
  const pc = {};
  S.person = function (o, dir, fr) {
    const key = (o._k || (o._k = JSON.stringify(o))) + dir + fr;
    if (pc[key]) return pc[key];
    const [c, x] = mk(16, 22);
    drawPerson(x, o, dir === 'l' ? 'r' : dir, fr);
    if (dir === 'l') {
      const [c2, x2] = mk(16, 22);
      x2.translate(16, 0); x2.scale(-1, 1); x2.drawImage(c, 0, 0);
      return (pc[key] = c2);
    }
    return (pc[key] = c);
  };
  function drawHair(x, o, dir) {
    const h = o.hair || '#2a1c14', st = o.style || 'short';
    const back = dir === 'u', side = dir === 'r';
    const hl = shade(h, 25);
    if (st === 'bald') { rect(x, shade(o.skin, 22), 6, 2, 2, 1); return; }
    if (st === 'short') {
      rect(x, h, 5, 1, 6, 2);
      if (back) rect(x, h, 5, 1, 6, 6);
      else if (side) rect(x, h, 5, 1, 4, 5);
      else { rect(x, h, 5, 3, 1, 2); rect(x, h, 10, 3, 1, 2); }
    } else if (st === 'afro') {
      rect(x, h, 3, 1, 10, 5); rect(x, h, 4, 0, 8, 1); rect(x, h, 4, 6, 8, 1);
      if (!back && !side) { rect(x, o.skin, 5, 4, 6, 3); }
      if (side) { rect(x, o.skin, 9, 4, 3, 3); }
      rect(x, hl, 5, 1, 2, 1);
    } else if (st === 'wild') {
      rect(x, h, 3, 0, 10, 4); rect(x, h, 4, 4, 1, 3); rect(x, h, 11, 4, 1, 3); rect(x, hl, 5, 0, 1, 1); rect(x, hl, 9, 1, 1, 1);
      rect(x, h, 2, 1, 1, 2); rect(x, h, 13, 0, 1, 2);
      if (back) rect(x, h, 4, 3, 8, 5);
    } else if (st === 'long') {
      rect(x, h, 5, 1, 6, 2);
      rect(x, h, 4, 2, 1, 7); rect(x, h, 11, 2, 1, 7);
      if (back) rect(x, h, 4, 1, 8, 8);
    } else if (st === 'bun') {
      rect(x, h, 5, 1, 6, 2); rect(x, h, 6, 0, 4, 1); rect(x, h, 7, -1, 2, 1);
      if (back) rect(x, h, 5, 1, 6, 5);
      else if (side) rect(x, h, 5, 1, 3, 5);
      else { rect(x, h, 5, 3, 1, 2); rect(x, h, 10, 3, 1, 2); }
    } else if (st === 'comb') {
      rect(x, h, 5, 1, 6, 1); rect(x, h, 5, 2, 2, 2); rect(x, h, 9, 2, 2, 2);
      if (back) rect(x, h, 5, 1, 6, 5);
    } else if (st === 'beanie') {
      rect(x, o.cap || '#222', 4, 0, 8, 3); rect(x, shade(o.cap || '#222', 20), 4, 3, 8, 1);
      if (back) rect(x, o.cap || '#222', 4, 0, 8, 6);
    }
  }
  function drawPerson(x, o, dir, fr) {
    const skin = o.skin || '#e0ac82', shirt = o.shirt || '#888', pants = o.pants || '#2a4a8a', shoes = o.shoes || '#eee';
    const fat = o.fat | 0, side = dir === 'r', back = dir === 'u';
    const step = fr === 1 ? 1 : fr === 2 ? -1 : 0;
    const sh = shade(shirt, -28), pd = shade(pants, -28);
    const acc = o.acc || [];
    if (!side) {
      const lo = step > 0 ? -1 : 0, ro = step < 0 ? -1 : 0;
      rect(x, pants, 5, 15 + lo, 3, 5); rect(x, pd, 7, 15 + lo, 1, 5);
      rect(x, pants, 8, 15 + ro, 3, 5); rect(x, pd, 10, 15 + ro, 1, 5);
      rect(x, shoes, 5, 20 + lo, 3, 2); rect(x, shoes, 8, 20 + ro, 3, 2);
      const tw = 8 + fat * 2, tx = 8 - tw / 2;
      rect(x, shirt, tx, 8, tw, 7); rect(x, sh, tx, 14, tw, 1);
      if (o.hoodie && !back) rect(x, sh, 7, 8, 2, 2);
      const la = step > 0 ? 1 : 0, ra = step < 0 ? 1 : 0;
      const sleeve = o.long === false ? 3 : 5;
      rect(x, shirt, tx - 2, 8 + la, 2, sleeve); rect(x, skin, tx - 2, 8 + la + sleeve, 2, 6 - sleeve);
      rect(x, shirt, tx + tw, 8 + ra, 2, sleeve); rect(x, skin, tx + tw, 8 + ra + sleeve, 2, 6 - sleeve);
      if (acc.includes('apron') && !back) { rect(x, '#f4f0e8', tx + 1, 9, tw - 2, 6); }
      if (acc.includes('tie') && !back) { rect(x, '#b02030', 7, 8, 2, 5); }
      if (acc.includes('bow') && !back) { rect(x, '#b02030', 6, 8, 4, 1); }
      if (acc.includes('chain') && !back) { rect(x, '#f0c030', 6, 8, 4, 1); rect(x, '#f0c030', 7, 9, 2, 1); }
      if (acc.includes('badge') && !back) { rect(x, '#f0d040', tx + 1, 10, 2, 2); }
      if (acc.includes('stripe') && !back) { rect(x, '#f2f2f2', tx, 11, tw, 1); }
      // hoofd
      if (o.style === 'hood') {
        rect(x, shirt, 4, 1, 8, 8); rect(x, sh, 4, 8, 8, 1);
        if (!back) { rect(x, skin, 6, 3, 4, 5); rect(x, '#1a1a1a', 7, 5, 1, 1); rect(x, '#1a1a1a', 9 - 1, 5, 1, 1); rect(x, '#1a1a1a', 7, 4, 1, 1); rect(x, '#1a1a1a', 8, 4, 1, 1); }
      } else {
        rect(x, skin, 5, 2, 6, 6);
        rect(x, shade(skin, -18), 5, 7, 6, 1);
        drawHair(x, o, dir);
        if (!back) {
          rect(x, '#1b1b1b', 6, 5, 1, 1); rect(x, '#1b1b1b', 9, 5, 1, 1);
          if (acc.includes('shades')) rect(x, '#101018', 5, 4, 6, 2);
          if (acc.includes('glasses')) { rect(x, '#202020', 5, 4, 3, 1); rect(x, '#202020', 8, 4, 3, 1); }
          if (acc.includes('stache')) rect(x, o.hair || '#222', 6, 6, 4, 1);
          if (acc.includes('beard')) { rect(x, o.hair || '#222', 5, 6, 6, 2); }
          if (acc.includes('grill')) rect(x, '#f0c030', 7, 7, 2, 1);
        }
      }
      if (acc.includes('cap') && o.style !== 'hood') {
        const cc = o.cap || '#223a8a';
        rect(x, cc, 5, 0, 6, 3); if (!back) rect(x, shade(cc, -25), 5, 3, 6, 1);
      }
      if (acc.includes('strawhat')) { rect(x, '#e8cc70', 3, 2, 10, 1); rect(x, '#d8b858', 5, 0, 6, 2); }
      if (acc.includes('paperhat')) { rect(x, '#fafafa', 5, 0, 6, 2); rect(x, '#d33', 5, 2, 6, 1); }
      if (acc.includes('icehat')) { rect(x, '#f8a8c8', 5, 0, 6, 2); rect(x, '#fff', 5, 2, 6, 1); }
    } else {
      // zijaanzicht (kijkt naar rechts)
      const lx = 6 + (step > 0 ? 2 : step < 0 ? -1 : 0), rx = 6 + (step > 0 ? -1 : step < 0 ? 2 : 0);
      rect(x, pd, rx, 15, 3, 5); rect(x, pants, lx, 15, 3, 5);
      rect(x, shoes, rx, 20, 4, 2); rect(x, shoes, lx, 20, 4, 2);
      const tw = 6 + fat * 2;
      rect(x, shirt, 5, 8, tw, 7); rect(x, sh, 5, 14, tw, 1);
      if (acc.includes('apron')) rect(x, '#f4f0e8', 5 + tw - 2, 9, 2, 6);
      const ax = 6 + (step > 0 ? 1 : step < 0 ? -1 : 0);
      rect(x, shirt, ax, 8, 3, 5); rect(x, skin, ax, 13, 3, 1);
      if (o.style === 'hood') {
        rect(x, shirt, 4, 1, 7, 8); rect(x, skin, 9, 3, 2, 5); rect(x, '#1a1a1a', 10, 5, 1, 1);
      } else {
        rect(x, skin, 5, 2, 6, 6); rect(x, skin, 11, 5, 1, 1);
        drawHair(x, o, 'r');
        rect(x, '#1b1b1b', 9, 5, 1, 1);
        if (acc.includes('shades')) rect(x, '#101018', 8, 4, 3, 2);
        if (acc.includes('glasses')) rect(x, '#202020', 8, 4, 3, 1);
        if (acc.includes('stache')) rect(x, o.hair || '#222', 9, 6, 3, 1);
        if (acc.includes('beard')) rect(x, o.hair || '#222', 8, 6, 3, 2);
      }
      if (acc.includes('cap') && o.style !== 'hood') { const cc = o.cap || '#223a8a'; rect(x, cc, 5, 0, 6, 3); rect(x, shade(cc, -25), 10, 3, 3, 1); }
      if (acc.includes('strawhat')) { rect(x, '#e8cc70', 3, 2, 10, 1); rect(x, '#d8b858', 5, 0, 6, 2); }
      if (acc.includes('paperhat')) { rect(x, '#fafafa', 5, 0, 6, 2); rect(x, '#d33', 5, 2, 6, 1); }
      if (acc.includes('icehat')) { rect(x, '#f8a8c8', 5, 0, 6, 2); rect(x, '#fff', 5, 2, 6, 1); }
    }
  }
  S.shade = shade;

  /* ---------- portretten (dialoogvakjes) ---------- */
  const ptc = {};
  S.portrait = function (o) {
    const key = JSON.stringify(o);
    if (ptc[key]) return ptc[key];
    const [c, x] = mk(32, 32);
    rect(x, o.bg || '#8fb8c8', 0, 0, 32, 32);
    rect(x, shade(o.bg || '#8fb8c8', -20), 0, 26, 32, 6);
    const skin = o.skin || '#e0ac82', hair = o.hair || '#2a1c14';
    // schouders / kleding
    rect(x, o.shirt || '#555', 4, 24, 24, 8); rect(x, shade(o.shirt || '#555', -25), 4, 30, 24, 2);
    if (o.hoodie) { rect(x, o.shirt, 3, 22, 26, 10); }
    if ((o.acc || []).includes('tie')) { rect(x, '#b02030', 15, 24, 3, 8); }
    if ((o.acc || []).includes('bow')) { rect(x, '#b02030', 12, 23, 8, 3); rect(x, '#8a1020', 15, 23, 2, 3); }
    if ((o.acc || []).includes('apron')) { rect(x, '#f4f0e8', 9, 25, 14, 7); }
    if ((o.acc || []).includes('chain')) { rect(x, '#f0c030', 11, 24, 10, 2); rect(x, '#f0c030', 14, 26, 4, 2); }
    // nek + hoofd
    rect(x, shade(skin, -20), 13, 20, 6, 5);
    const hw = o.fat ? 18 : 16;
    rect(x, skin, 16 - hw / 2, 5, hw, 17);
    rect(x, shade(skin, -14), 16 - hw / 2, 19, hw, 3);
    // oren
    rect(x, skin, 16 - hw / 2 - 1, 11, 1, 4); rect(x, skin, 16 + hw / 2, 11, 1, 4);
    // haar
    const st = o.style || 'short';
    if (st === 'short') { rect(x, hair, 7, 3, 18, 5); rect(x, hair, 7, 8, 2, 4); rect(x, hair, 23, 8, 2, 4); }
    else if (st === 'bald') { rect(x, shade(skin, 30), 11, 6, 4, 2); }
    else if (st === 'wild') { rect(x, hair, 4, 1, 24, 8); rect(x, hair, 3, 4, 3, 8); rect(x, hair, 26, 4, 3, 8); rect(x, shade(hair, 30), 8, 2, 3, 2); rect(x, shade(hair, 30), 17, 1, 4, 2); rect(x, hair, 6, 9, 3, 5); rect(x, hair, 23, 9, 3, 5); }
    else if (st === 'bun') { rect(x, hair, 7, 3, 18, 5); rect(x, hair, 11, 0, 10, 4); rect(x, hair, 7, 8, 2, 5); rect(x, hair, 23, 8, 2, 5); }
    else if (st === 'comb') { rect(x, hair, 8, 4, 16, 2); rect(x, hair, 7, 6, 3, 6); rect(x, hair, 22, 6, 3, 6); rect(x, shade(skin, 20), 12, 4, 8, 1); }
    else if (st === 'beanie') { rect(x, o.cap || '#222', 6, 2, 20, 7); rect(x, shade(o.cap || '#222', 25), 6, 8, 20, 2); }
    else if (st === 'hood') { rect(x, o.shirt, 5, 2, 22, 22); rect(x, skin, 9, 8, 14, 14); rect(x, shade(o.shirt, -30), 9, 7, 14, 2); }
    else if (st === 'afro') { rect(x, hair, 4, 1, 24, 11); rect(x, skin, 9, 8, 14, 12); }
    // pet
    const acc = o.acc || [];
    if (acc.includes('cap')) { const cc = o.cap || '#223a8a'; rect(x, cc, 7, 3, 18, 5); rect(x, shade(cc, -30), 7, 8, 20, 2); rect(x, '#f0d040', 14, 4, 3, 3); }
    if (acc.includes('paperhat')) { rect(x, '#fafafa', 8, 1, 16, 6); rect(x, '#d33', 8, 7, 16, 2); }
    if (acc.includes('icehat')) { rect(x, '#f8a8c8', 8, 1, 16, 6); rect(x, '#fff', 8, 7, 16, 2); }
    // ogen
    const ey = 12;
    if (acc.includes('shades')) { rect(x, '#0c0c14', 8, ey - 1, 7, 4); rect(x, '#0c0c14', 17, ey - 1, 7, 4); rect(x, '#0c0c14', 15, ey, 2, 1); rect(x, '#445', 9, ey - 1, 2, 1); rect(x, '#445', 18, ey - 1, 2, 1); }
    else {
      rect(x, '#fff', 9, ey, 5, 3); rect(x, '#fff', 18, ey, 5, 3);
      const look = o.look === 'side' ? 1 : 0;
      rect(x, '#18181c', 11 + look, ey, 2, 3); rect(x, '#18181c', 20 + look, ey, 2, 3);
      const br = o.brows || 'flat';
      if (br === 'flat') { rect(x, hair, 9, ey - 2, 5, 1); rect(x, hair, 18, ey - 2, 5, 1); }
      else if (br === 'angry') { rect(x, hair, 9, ey - 2, 5, 1); rect(x, hair, 11, ey - 1, 3, 1); rect(x, hair, 18, ey - 2, 5, 1); rect(x, hair, 18, ey - 1, 3, 1); }
      else if (br === 'raised') { rect(x, hair, 9, ey - 3, 5, 1); rect(x, hair, 18, ey - 4, 5, 1); }
      else if (br === 'happy') { rect(x, hair, 9, ey - 3, 5, 1); rect(x, hair, 18, ey - 3, 5, 1); }
    }
    if (acc.includes('glasses')) { rect(x, '#20202a', 8, ey - 1, 7, 1); rect(x, '#20202a', 8, ey + 3, 7, 1); rect(x, '#20202a', 8, ey - 1, 1, 5); rect(x, '#20202a', 14, ey - 1, 1, 5); rect(x, '#20202a', 17, ey - 1, 7, 1); rect(x, '#20202a', 17, ey + 3, 7, 1); rect(x, '#20202a', 17, ey - 1, 1, 5); rect(x, '#20202a', 23, ey - 1, 1, 5); rect(x, '#20202a', 15, ey, 2, 1); }
    // neus
    rect(x, shade(skin, -28), 15, 15, 2, 3);
    // snor / baard
    if (acc.includes('stache')) { rect(x, hair, 11, 18, 10, 2); }
    if (acc.includes('beard')) { rect(x, hair, 8, 17, 16, 5); rect(x, shade(skin, -10), 13, 19, 6, 1); }
    // mond
    const m = o.mouth || 'smile';
    if (acc.includes('beard')) { rect(x, '#5a2a2a', 14, 20, 4, 1); }
    else if (m === 'smile') { rect(x, '#7a2a2a', 12, 20, 8, 1); rect(x, '#7a2a2a', 11, 19, 1, 1); rect(x, '#7a2a2a', 20, 19, 1, 1); }
    else if (m === 'flat') { rect(x, '#7a2a2a', 12, 20, 8, 1); }
    else if (m === 'frown') { rect(x, '#7a2a2a', 12, 19, 8, 1); rect(x, '#7a2a2a', 11, 20, 1, 1); rect(x, '#7a2a2a', 20, 20, 1, 1); }
    else if (m === 'open') { rect(x, '#5a1a1a', 12, 19, 8, 3); rect(x, '#fff', 12, 19, 8, 1); }
    else if (m === 'grin') { rect(x, '#fff', 11, 19, 10, 2); rect(x, '#7a2a2a', 11, 21, 10, 1); }
    if (acc.includes('grill')) { rect(x, '#f0c030', 12, 19, 8, 2); rect(x, '#b8901c', 12, 20, 8, 1); }
    // rand
    x.strokeStyle = '#1c1c28'; x.lineWidth = 1; x.strokeRect(0.5, 0.5, 31, 31);
    return (ptc[key] = c);
  };
  S.portraitURL = function (o) { return S.portrait(o).toDataURL(); };

  /* ---------- voertuigen ---------- */
  GT.CARS = {
    hatch: { n: 'Duffe Bak', l: 22, w: 12, v: 140, a: 120, t: 2.8, hp: 90, cols: ['#d94f3a', '#3a7bd5', '#e8c33a', '#4aa86b', '#d8d8d8', '#9b59b6'] },
    sedan: { n: 'Besjefte Wagon', l: 27, w: 13, v: 150, a: 115, t: 2.5, hp: 110, cols: ['#8aa0b8', '#b03030', '#2f6d4a', '#c9b99c', '#303844'] },
    sport: { n: 'Opgefokte Ketsflitser', l: 26, w: 12, v: 215, a: 190, t: 3.0, hp: 90, cols: ['#f5a623', '#e02f2f', '#2f7bf0'] },
    van: { n: 'Verschrikkelijke Begaaibak', l: 31, w: 13, v: 125, a: 85, t: 2.0, hp: 140, cols: ['#ececec'] },
    icecream: { n: 'Aangekoekte Ijsbak', l: 31, w: 13, v: 135, a: 100, t: 2.1, hp: 150, cols: ['#f6efdc'] },
    taxi: { n: 'Veel te dure en standaard te late zwarte taxi', l: 27, w: 13, v: 160, a: 130, t: 2.6, hp: 110, cols: ['#1d1d22'] },
    cop: { n: 'Bonzende Boevenbak', l: 27, w: 13, v: 190, a: 160, t: 2.9, hp: 120, cols: ['#f2f2f2'] },
    me: { n: 'Flinke Klapperbak', l: 33, w: 15, v: 170, a: 120, t: 2.2, hp: 260, cols: ['#2d3a52'] },
    bus: { n: 'Uit de baarmoeder getrokken kutbus', l: 46, w: 13, v: 105, a: 55, t: 1.5, hp: 240, cols: ['#e07a2a'] },
    tractor: { n: 'Ouwe Mesttrekker', l: 22, w: 13, v: 80, a: 50, t: 2.2, hp: 170, cols: ['#3fa04a'] },
    hover: { n: 'Groene Heer', l: 30, w: 18, v: 205, a: 150, t: 3.3, hp: 110, cols: ['#8fd14a'], hover: true },
    copHover: { n: 'Zwetende Blauwe Zweefmobiel', l: 30, w: 18, v: 225, a: 175, t: 3.3, hp: 150, cols: ['#f2f2f2'], hover: true },
    droom: { n: 'Vurige Droomkever', l: 22, w: 12, v: 170, a: 150, t: 3.0, hp: 130, cols: ['#ff8ad8'] },
    bike: { n: 'Afgetrapte 180 cc', l: 15, w: 6, v: 175, a: 150, t: 3.6, hp: 40, moto: true, cols: ['#c8201e'] },
  };
  const carBase = {};
  function drawCarBase(type, col) {
    const T = GT.CARS[type], L = T.l, W = T.w;
    const [c, x] = mk(L + 6, W + 6);
    const ox = 3, oy = 3;
    const dark = shade(col, -45), mid = shade(col, -22), lite = shade(col, 30);
    if (type === 'bike') {
      rect(x, '#111', ox, oy + 1, 3, 3); rect(x, '#111', ox + L - 4, oy + 1, 3, 3);
      rect(x, col, ox + 2, oy + 2, L - 5, 1); rect(x, '#333', ox + 4, oy, 2, 5); rect(x, '#e2b08a', ox + 4, oy + 1, 3, 3); rect(x, '#2a2a40', ox + 3, oy + 1, 2, 3);
      return c;
    }
    if (T.hover) { // hovercraft (2D): rubberen schort, romp, cabine, ventilator en wietplant
      const cop = type === 'copHover';
      rect(x, '#2a2a30', ox, oy + 1, L, W - 2); rect(x, col, ox + 1, oy + 2, L - 2, W - 4); rect(x, shade(col, -30), ox + 1, oy + W - 4, L - 2, 2); rect(x, lite, ox + 2, oy + 2, L - 5, 1);
      rect(x, '#33405a', ox + L * 0.5, oy + 4, L * 0.28, W - 8); rect(x, '#6a86ad', ox + L * 0.5 + 1, oy + 5, 2, 2);
      rect(x, '#d8dce4', ox + 2, oy + 4, 5, W - 8); rect(x, '#555', ox + 4, oy + 3, 1, W - 6);
      if (cop) { rect(x, '#1c2a60', ox + 8, oy + 3, L - 14, 2); rect(x, '#1c2a60', ox + 8, oy + W - 5, L - 14, 2); rect(x, '#ff3a3a', ox + L * 0.38, oy + 2, 3, 2); rect(x, '#3a7aff', ox + L * 0.38, oy + W - 4, 3, 2); }
      else { const gx = ox + L * 0.34, gy = oy + W / 2 - 1; rect(x, '#2e9a34', gx - 4, gy, 9, 2); rect(x, '#2e9a34', gx, gy - 4, 2, 9); rect(x, '#46b848', gx - 3, gy - 3, 2, 2); rect(x, '#46b848', gx + 3, gy - 3, 2, 2); rect(x, '#46b848', gx - 3, gy + 3, 2, 2); rect(x, '#46b848', gx + 3, gy + 3, 2, 2); rect(x, '#d8d8d0', ox + L * 0.52, oy + 1, 3, 2); }
      return c;
    }
    const wheelsY = [0, W - 2];
    const wl = type === 'tractor' ? 6 : 5, wh = type === 'tractor' ? 4 : 3;
    // wielen
    const wx = type === 'bus' ? [L * 0.18, L * 0.7] : type === 'tractor' ? [1, L - 8] : [L * 0.15, L * 0.7];
    wx.forEach((px) => {
      if (type === 'tractor') {
        const big = px < 4;
        rect(x, '#151515', ox + px, oy - 1, big ? 7 : 5, 4); rect(x, '#151515', ox + px, oy + W - 3, big ? 7 : 5, 4);
      } else { rect(x, '#151515', ox + px, oy - 1, wl, 3); rect(x, '#151515', ox + px, oy + W - 2, wl, 3); }
    });
    // carrosserie
    rect(x, col, ox + 1, oy + 1, L - 2, W - 2);
    rect(x, col, ox, oy + 2, L, W - 4);
    rect(x, mid, ox + 1, oy + W - 3, L - 2, 2);
    rect(x, lite, ox + 2, oy + 1, L - 5, 1);
    if (type === 'tractor') {
      rect(x, col, ox + L * 0.45, oy + 3, L * 0.55 - 1, W - 6);
      rect(x, '#d6d6d6', ox + 3, oy + 4, L * 0.35, W - 8);
      rect(x, '#222', ox + L * 0.35, oy + 5, 3, 5);
      rect(x, '#e8c33a', ox + 2, oy + 3, 2, 2);
      return c;
    }
    // cabine
    const cs = type === 'sport' ? L * 0.34 : type === 'van' || type === 'icecream' || type === 'me' ? L * 0.1 : type === 'bus' ? 3 : L * 0.28;
    const ce = type === 'sport' ? L * 0.7 : type === 'van' || type === 'icecream' || type === 'me' ? L * 0.9 : type === 'bus' ? L - 3 : L * 0.74;
    const roof = type === 'cop' ? '#e9e9ef' : shade(col, 18);
    rect(x, roof, ox + cs, oy + 3, ce - cs, W - 6);
    rect(x, shade(roof, 18), ox + cs + 1, oy + 3, ce - cs - 2, 1);
    // ramen
    const glass = '#33405a', glassL = '#6a86ad';
    if (type === 'bus') {
      for (let i = 0; i < 6; i++) { rect(x, glass, ox + 6 + i * 6, oy + 1, 4, 2); rect(x, glass, ox + 6 + i * 6, oy + W - 3, 4, 2); }
      rect(x, glass, ox + L - 5, oy + 3, 3, W - 6);
      rect(x, '#fff', ox + 4, oy + 5, L - 10, W - 10); rect(x, '#d8d8d8', ox + 8, oy + 7, 8, 2);
    } else {
      rect(x, glass, ox + ce, oy + 2, 3, W - 4); rect(x, glassL, ox + ce + 1, oy + 3, 1, 2);
      if (type === 'van' || type === 'icecream' || type === 'me') { rect(x, glass, ox + ce - 5, oy + 3, 4, W - 6); }
      else { rect(x, glass, ox + cs - 2, oy + 3, 2, W - 6); }
      if (type === 'van' || type === 'icecream') rect(x, glassL, ox + cs, oy + 4, 5, 1);
    }
    // koplampen / achterlichten
    rect(x, '#fff2a0', ox + L - 1, oy + 2, 2, 2); rect(x, '#fff2a0', ox + L - 1, oy + W - 4, 2, 2);
    rect(x, '#e02020', ox - 1, oy + 2, 2, 2); rect(x, '#e02020', ox - 1, oy + W - 4, 2, 2);
    // speciaal
    if (type === 'sport') { rect(x, '#fff', ox + 2, oy + W / 2 - 2, L - 4, 1); rect(x, '#fff', ox + 2, oy + W / 2 + 1, L - 4, 1); rect(x, '#b8321c', ox + 2, oy + W / 2 - 1, L - 4, 2); }
    if (type === 'taxi') { rect(x, '#fff', ox + L * 0.4, oy + 5, 5, 3); rect(x, '#222', ox + L * 0.4 + 1, oy + 6, 3, 1); rect(x, '#222', ox + 3, oy + W / 2, L - 6, 1); }
    if (type === 'cop' || type === 'me') {
      rect(x, '#1c2a60', ox + 1, oy + 4, L - 2, 1); rect(x, '#1c2a60', ox + 1, oy + W - 5, L - 2, 1);
      if (type === 'cop') { rect(x, '#2a2a30', ox + 3, oy + 3, L * 0.24, W - 6); rect(x, '#2a2a30', ox + L * 0.8, oy + 3, 3, W - 6); }
      rect(x, '#fff', ox + L * 0.5 - 3, oy + 1, 6, 1);
    }
    if (type === 'icecream') {
      rect(x, '#5ba4e6', ox + 3, oy + 3, L - 6, 2); rect(x, '#5ba4e6', ox + 3, oy + W - 5, L - 6, 2);
      rect(x, '#f6a8c8', ox + L * 0.45, oy + 5, 5, 4); rect(x, '#e8c38a', ox + L * 0.45 + 1, oy + 8, 3, 2); rect(x, '#fff', ox + L * 0.45 + 1, oy + 5, 1, 1);
    }
    if (type === 'van') { rect(x, '#2f6ad8', ox + 3, oy + 3, L - 6, 1); rect(x, '#2f6ad8', ox + 3, oy + W - 4, L - 6, 1); }
    if (type === 'me') { rect(x, '#fff', ox + 4, oy + 5, 10, 1); }
    return c;
  }
  function silhouette(src, col) {
    const [c, x] = mk(src.width, src.height);
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  const carFrames = {};
  const NF = 32;
  S.car = function (type, col) {
    const key = type + col;
    if (carFrames[key]) return carFrames[key];
    const base = drawCarBase(type, col);
    const sz = Math.ceil(Math.hypot(base.width, base.height)) + 2;
    const frames = [];
    for (let i = 0; i < NF; i++) {
      const [c, x] = mk(sz, sz);
      x.translate(sz / 2, sz / 2); x.rotate((i / NF) * Math.PI * 2); x.drawImage(base, -base.width / 2, -base.height / 2);
      frames.push({ img: c, sil: silhouette(c, shade(col, -70)), sh: silhouette(c, 'rgba(25,15,50,0.34)') });
    }
    return (carFrames[key] = { frames, size: sz });
  };
  S.NF = NF;

  /* ---------- bomen en struiken ---------- */
  const treeCache = {};
  S.tree = function (kind, v) {
    const key = kind + v;
    if (treeCache[key]) return treeCache[key];
    const rnd = GT.seeded(v * 977 + kind.length * 31);
    let w, h, c, x;
    if (kind === 'oak') {
      w = 38; h = 44; [c, x] = mk(w, h);
      rect(x, '#6b4524', 17, 26, 5, 18); rect(x, '#8a5a30', 17, 26, 2, 18); rect(x, '#4e3118', 21, 28, 1, 16);
      rect(x, '#5a3a1c', 13, 36, 4, 2); rect(x, '#5a3a1c', 22, 38, 5, 2);
      const blobs = [];
      for (let i = 0; i < 8; i++) blobs.push([19 + (rnd() - 0.5) * 20, 16 + (rnd() - 0.5) * 12, 6 + rnd() * 5]);
      blobs.push([19, 16, 11]);
      blobs.forEach((b) => disc(x, '#3c6e2a', Math.round(b[0] + 1), Math.round(b[1] + 2), Math.round(b[2])));
      blobs.forEach((b) => disc(x, '#4f8a35', Math.round(b[0]), Math.round(b[1]), Math.round(b[2])));
      blobs.forEach((b) => disc(x, '#69a444', Math.round(b[0] - 1.5), Math.round(b[1] - 2), Math.round(b[2] * 0.7)));
      for (let i = 0; i < 26; i++) rect(x, rnd() > 0.5 ? '#86c156' : '#336224', 6 + rnd() * 26, 4 + rnd() * 24, 2, 1);
    } else if (kind === 'pine') {
      w = 26; h = 46; [c, x] = mk(w, h);
      rect(x, '#5a3a1c', 11, 34, 4, 12);
      for (let t = 0; t < 4; t++) {
        const y0 = 2 + t * 8, half = 5 + t * 2;
        for (let r = 0; r < 12; r++) {
          const hw = Math.round((r / 11) * half) + 1;
          rect(x, t % 2 ? '#2f6a3a' : '#3a7d44', 13 - hw, y0 + r, hw * 2, 1);
          rect(x, '#245a30', 13 + Math.floor(hw * 0.35), y0 + r, Math.ceil(hw * 0.65), 1);
        }
      }
      for (let i = 0; i < 10; i++) rect(x, '#5ca868', 8 + rnd() * 10, 6 + rnd() * 26, 2, 1);
    } else if (kind === 'palm') {
      w = 40; h = 50; [c, x] = mk(w, h);
      for (let i = 0; i < 28; i++) { const px = 19 + Math.round(Math.sin(i / 9) * 2.2); rect(x, i % 4 < 2 ? '#8a6a3a' : '#6e5230', px, 49 - i, 3, 1); }
      const cx = 20 + 2, cy = 20;
      for (let f = 0; f < 8; f++) {
        const ang = (f / 8) * Math.PI * 2 + 0.2;
        for (let r = 2; r < 17; r++) {
          const droop = (r * r) / 38;
          const px = Math.round(cx + Math.cos(ang) * r), py = Math.round(cy + Math.sin(ang) * r * 0.55 + droop);
          rect(x, r % 5 < 2 ? '#2f8a3a' : '#3fa04a', px, py, 3, 2); rect(x, '#2a7a34', px, py + 2, 2, 1);
        }
      }
      disc(x, '#7a5a30', cx, cy + 3, 2);
    } else { // bush
      w = 18; h = 14; [c, x] = mk(w, h);
      disc(x, '#3c6e2a', 9, 8, 6); disc(x, '#4f8a35', 8, 7, 5); disc(x, '#69a444', 6, 5, 3);
      for (let i = 0; i < 6; i++) rect(x, rnd() > 0.4 ? '#86c156' : '#e0524a', 3 + rnd() * 11, 3 + rnd() * 7, 1, 1);
    }
    return (treeCache[key] = { img: c, w, h, ox: w / 2, oy: h });
  };

  /* ---------- gebouwen ---------- */
  const bcache = {};
  S.building = function (s) {
    const key = JSON.stringify(s);
    if (bcache[key]) return bcache[key];
    const rnd = GT.seeded((s.seed || 1) * 131 + s.w * 7 + s.h);
    const W = s.w * 16, F = s.h * 16;
    const tall = s.kind === 'tall';
    const wallH = s.wallH || (tall ? 30 : s.kind === 'house' ? 14 : 17);
    const Ht = F + (tall ? 14 : 8);
    const [c, x] = mk(W, Ht);
    const roofH = Ht - wallH;
    const wall = s.wall || '#e6dcc8', roof = s.roof || '#8a5a3a';
    // dak
    const rt = s.roofType || (s.kind === 'house' ? 'pitch' : 'flat');
    if (rt === 'pitch') {
      rect(x, roof, 0, 0, W, roofH);
      rect(x, shade(roof, 22), 0, 0, W, Math.floor(roofH / 2));
      for (let y = 2; y < roofH; y += 3) rect(x, shade(roof, y < roofH / 2 ? -14 : -30), 0, y, W, 1);
      rect(x, shade(roof, 40), 0, Math.floor(roofH / 2), W, 1);
      rect(x, shade(roof, -45), 0, roofH - 2, W, 2);
      rect(x, shade(roof, -20), 0, 0, 1, roofH); rect(x, shade(roof, -20), W - 1, 0, 1, roofH);
      if (s.chimney !== false) { const cx = Math.floor(W * (0.2 + rnd() * 0.55)); rect(x, '#9a4a3a', cx, 2, 6, 9); rect(x, '#b86a58', cx, 2, 6, 2); rect(x, '#5a2a22', cx + 1, 3, 4, 1); }
    } else if (rt === 'saw') {
      rect(x, '#8a8f96', 0, 0, W, roofH);
      for (let i = 0; i < Math.floor(W / 10); i++) { rect(x, '#aab0b8', i * 10, 0, 6, roofH); rect(x, '#6a7078', i * 10 + 6, 0, 4, roofH); rect(x, '#9fd3e8', i * 10 + 1, 2, 4, 2); }
      rect(x, '#5a6068', 0, roofH - 2, W, 2);
    } else if (rt === 'oval') {
      rect(x, '#6a7078', 0, 0, W, roofH);
      x.fillStyle = '#d2d6dc'; x.beginPath(); x.ellipse(W / 2, roofH / 2, W / 2 - 1, roofH / 2 - 1, 0, 0, 7); x.fill();
      x.fillStyle = '#4f9a3a'; x.beginPath(); x.ellipse(W / 2, roofH / 2, W / 2 - 14, roofH / 2 - 11, 0, 0, 7); x.fill();
      x.strokeStyle = '#e8f5e0'; x.lineWidth = 1; x.strokeRect(W / 2 - 16, roofH / 2 - 8, 32, 16); x.beginPath(); x.moveTo(W / 2, roofH / 2 - 8); x.lineTo(W / 2, roofH / 2 + 8); x.stroke();
    } else {
      rect(x, shade(roof, -5), 0, 0, W, roofH);
      rect(x, shade(roof, 28), 0, 0, W, 2); rect(x, shade(roof, 28), 0, 0, 2, roofH); rect(x, shade(roof, 28), W - 2, 0, 2, roofH);
      rect(x, shade(roof, -35), 0, roofH - 3, W, 3);
      rect(x, shade(roof, -14), 3, 3, W - 6, roofH - 7);
      const n = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) { const ax = 6 + rnd() * (W - 22), ay = 5 + rnd() * Math.max(2, roofH - 18); rect(x, '#b9bec6', ax, ay, 8, 6); rect(x, '#8d939c', ax, ay + 4, 8, 2); rect(x, '#d9dde3', ax + 1, ay + 1, 6, 1); }
      if (rnd() > 0.5) { rect(x, '#9fd3e8', W - 20, 6, 12, 8); rect(x, '#c8ecf8', W - 19, 7, 4, 2); }
    }
    if (s.emblem === 'cross') { rect(x, '#fff', W / 2 - 9, roofH / 2 - 9, 18, 18); rect(x, '#d22', W / 2 - 3, roofH / 2 - 7, 6, 14); rect(x, '#d22', W / 2 - 7, roofH / 2 - 3, 14, 6); }
    if (s.emblem === 'stripe') { rect(x, '#2f5bd8', 0, roofH - 9, W, 3); rect(x, '#f2f2f2', 0, roofH - 6, W, 1); }
    if (s.emblem === 'chimneys') { [0.15, 0.4].forEach((p) => { rect(x, '#8a4a3a', W * p, 3, 7, 12); rect(x, '#b86a58', W * p, 3, 7, 3); rect(x, '#333', W * p + 1, 4, 5, 2); }); }
    if (s.emblem === 'flag') { rect(x, '#ccc', W - 16, 0, 1, 14); rect(x, '#c33', W - 15, 1, 7, 2); rect(x, '#fff', W - 15, 3, 7, 2); rect(x, '#2f5bd8', W - 15, 5, 7, 2); }
    // muur
    const wy = Ht - wallH;
    rect(x, wall, 0, wy, W, wallH);
    rect(x, shade(wall, 18), 0, wy, W, 1);
    rect(x, shade(wall, -40), 0, wy, W, 2);
    rect(x, shade(wall, -30), 0, Ht - 2, W, 2);
    rect(x, shade(wall, -18), W - 2, wy + 2, 2, wallH - 4);
    // ramen
    const doorX = Math.floor(s.w / 2) * 16 + 5;
    const rows = tall ? 2 : 1;
    const nWin = Math.max(1, Math.floor((W - 8) / 14));
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < nWin; i++) {
        const wx2 = 5 + i * Math.floor((W - 10) / nWin) + 1, wyy = wy + 4 + r * 12;
        if (r === rows - 1 && wx2 + 8 > doorX - 2 && wx2 < doorX + 8) continue;
        if (wyy + 7 > Ht - 3) continue;
        rect(x, '#f6f6f2', wx2 - 1, wyy - 1, 10, 9);
        rect(x, '#8cc4de', wx2, wyy, 8, 7);
        rect(x, '#c6ecf8', wx2, wyy, 3, 2);
        rect(x, '#6aa0bc', wx2 + 4, wyy, 1, 7);
        if (s.shutters) { rect(x, s.shutters, wx2 - 3, wyy - 1, 2, 9); rect(x, s.shutters, wx2 + 9, wyy - 1, 2, 9); }
      }
    }
    // deur
    if (s.door !== false) {
      const dh = Math.min(11, wallH - 3);
      rect(x, '#2a1c14', doorX - 1, Ht - dh - 3, 8, dh + 1);
      rect(x, s.doorCol || '#c8402a', doorX, Ht - dh - 2, 6, dh);
      rect(x, shade(s.doorCol || '#c8402a', 30), doorX, Ht - dh - 2, 2, dh);
      rect(x, '#f0d040', doorX + 4, Ht - 8, 1, 1);
      if (s.kind === 'shop' || s.glassDoor) { rect(x, '#8cc4de', doorX + 1, Ht - dh - 1, 4, 5); }
      rect(x, '#9a9288', doorX - 2, Ht - 2, 10, 2);
    }
    // luifel
    if (s.awning) {
      const aw = Math.min(W - 6, 56), ax = Math.floor(W / 2 - aw / 2);
      for (let i = 0; i < aw; i += 4) { rect(x, i % 8 < 4 ? s.awning : '#f4f4f4', ax + i, wy + 2, 4, 5); }
      rect(x, shade(s.awning, -50), ax, wy + 7, aw, 1);
    }
    // bordje op het dak
    if (s.sign) {
      const t = s.sign.toUpperCase(), tw = GT.font.width(t) + 7, bx = Math.floor(W / 2 - tw / 2);
      const by = Math.max(0, roofH - 11);
      rect(x, '#1c1c28', bx, by, tw, 10); rect(x, s.signCol || '#ffd23f', bx + 1, by + 1, tw - 2, 1);
      rect(x, '#24243a', bx + 1, by + 2, tw - 2, 7);
      GT.font.draw(x, t, bx + 3, by + 3, s.signCol || '#ffd23f', 1);
    }
    return (bcache[key] = { img: c, w: W, h: Ht, F, wallH });
  };

  /* ---------- props ---------- */
  const propCache = {};
  /* 2D-wegwijzer / plaatsnaambord (zelfde inhoud als in 3D) */
  S.signSprite = function (items, kind) {
    const key = 'sign|' + kind + '|' + items.map((i) => i.t + (i.a || '')).join(','), town = kind === 'townsign';
    if (propCache[key]) return propCache[key];
    const bw = Math.max.apply(null, items.map((i) => GT.font.width(i.t) + 6 + (i.a ? 8 : 0))), bh = 9, postH = town ? 8 : 14, w = bw + 2, h = items.length * bh + postH + 2;
    const [c, x] = mk(w, h);
    rect(x, '#6a6f78', Math.floor(w / 2) - 1, items.length * bh, 2, postH + 2);
    items.forEach((it, i) => {
      const y0 = i * bh, bg = town ? '#f6f4ea' : '#1d4fa6', fg = town ? '#1c1c28' : '#ffffff';
      rect(x, fg, 1, y0, bw, bh - 1); rect(x, bg, 2, y0 + 1, bw - 2, bh - 3);
      GT.font.draw(x, it.t, 4 + (it.a === 'l' ? 8 : 0), y0 + 2, fg, 1);
      if (it.a) { const ax = it.a === 'l' ? 4 : bw - 6, ay = y0 + 4; rect(x, fg, ax, ay, 5, 1); if (it.a === 'r') { rect(x, fg, ax + 3, ay - 1, 1, 3); rect(x, fg, ax + 4, ay - 2, 1, 5); } else if (it.a === 'l') { rect(x, fg, ax, ay - 1, 1, 3); rect(x, fg, ax - 1, ay - 2, 1, 5); } else if (it.a === 'u') { rect(x, fg, ax + 2, ay - 2, 1, 5); rect(x, fg, ax + 1, ay - 2, 3, 1); } else { rect(x, fg, ax + 2, ay - 2, 1, 5); rect(x, fg, ax + 1, ay + 2, 3, 1); } }
    });
    return (propCache[key] = { img: c, w, h, ox: w / 2, oy: h, solid: true });
  };
  S.prop = function (kind) {
    if (propCache[kind]) return propCache[kind];
    let w, h, c, x, solid = false;
    switch (kind) {
      case 'pole':
        [c, x] = mk(20, 44); w = 20; h = 44;
        rect(x, '#5a3a1e', 9, 4, 3, 40); rect(x, '#7a5230', 9, 4, 1, 40);
        rect(x, '#5a3a1e', 2, 6, 17, 2); rect(x, '#5a3a1e', 4, 11, 13, 2);
        rect(x, '#dcdcdc', 3, 4, 2, 2); rect(x, '#dcdcdc', 16, 4, 2, 2); rect(x, '#dcdcdc', 6, 9, 2, 2); rect(x, '#dcdcdc', 13, 9, 2, 2);
        solid = true; break;
      case 'lamp':
        [c, x] = mk(16, 36); w = 16; h = 36;
        rect(x, '#3a3a44', 7, 6, 2, 30); rect(x, '#3a3a44', 7, 5, 8, 2); rect(x, '#ffe9a0', 11, 7, 5, 2); rect(x, '#2a2a30', 6, 33, 4, 3);
        solid = true; break;
      case 'mailbox':
        [c, x] = mk(10, 14); w = 10; h = 14;
        rect(x, '#5a3a1e', 4, 6, 2, 8); rect(x, '#3a5ea8', 1, 1, 8, 6); rect(x, '#5a7ec8', 1, 1, 8, 2); rect(x, '#d22', 8, 0, 2, 3); break;
      case 'hydrant':
        [c, x] = mk(8, 10); w = 8; h = 10;
        rect(x, '#d22', 2, 2, 4, 8); rect(x, '#f44', 2, 2, 1, 8); rect(x, '#fff', 1, 4, 6, 1); rect(x, '#d22', 3, 0, 2, 2); rect(x, '#fff', 0, 5, 2, 2); break;
      case 'bench':
        [c, x] = mk(20, 12); w = 20; h = 12;
        rect(x, '#6b4524', 1, 2, 18, 3); rect(x, '#8a5a30', 1, 2, 18, 1); rect(x, '#6b4524', 1, 6, 18, 2); rect(x, '#333', 2, 8, 2, 4); rect(x, '#333', 16, 8, 2, 4); break;
      case 'bin':
        [c, x] = mk(8, 12); w = 8; h = 12;
        rect(x, '#4a5a4a', 1, 2, 6, 10); rect(x, '#6a7a6a', 1, 2, 2, 10); rect(x, '#2a3a2a', 0, 1, 8, 2); break;
      case 'stop':
        [c, x] = mk(14, 28); w = 14; h = 28; rect(x, '#999', 6, 8, 2, 20);
        disc(x, '#d22', 7, 6, 6); rect(x, '#fff', 3, 5, 8, 2); solid = true; break;
      case 'fence':
        [c, x] = mk(16, 12); w = 16; h = 12;
        for (let i = 0; i < 4; i++) { rect(x, '#f4f4f0', i * 4 + 1, 2, 3, 9); rect(x, '#d0d0c8', i * 4 + 3, 2, 1, 9); rect(x, '#f4f4f0', i * 4 + 1, 1, 1, 1); }
        rect(x, '#e8e8e0', 0, 4, 16, 1); rect(x, '#e8e8e0', 0, 8, 16, 1); solid = true; break;
      case 'hedge':
        [c, x] = mk(16, 14); w = 16; h = 14; rect(x, '#2f6a2a', 0, 3, 16, 11); rect(x, '#3f8a38', 0, 3, 16, 3); rect(x, '#245a22', 0, 12, 16, 2);
        for (let i = 0; i < 8; i++) rect(x, '#58a84a', i * 2, 4 + (i % 3), 1, 1); solid = true; break;
      case 'flowers':
        [c, x] = mk(16, 8); w = 16; h = 8; rect(x, '#6b4a2a', 0, 3, 16, 5);
        for (let i = 0; i < 7; i++) { rect(x, '#3f8a38', i * 2 + 1, 2, 1, 3); rect(x, ['#f0508a', '#f0d040', '#fff', '#a060e0'][i % 4], i * 2 + 1, 1, 2, 2); } break;
      case 'parasol':
        [c, x] = mk(24, 26); w = 24; h = 26; rect(x, '#ddd', 11, 8, 2, 18);
        for (let i = 0; i < 24; i += 4) { rect(x, i % 8 < 4 ? '#e8403a' : '#fff', i, 2, 4, 7); }
        rect(x, '#b02a2a', 2, 0, 20, 2); rect(x, '#ddd', 6, 18, 12, 3); break;
      case 'gnome':
        [c, x] = mk(8, 12); w = 8; h = 12; rect(x, '#d22', 2, 0, 4, 4); rect(x, '#e8c8a0', 2, 4, 4, 2); rect(x, '#eee', 2, 6, 4, 2); rect(x, '#2a5ad0', 2, 8, 4, 4); break;
      case 'picnic':
        [c, x] = mk(26, 16); w = 26; h = 16; rect(x, '#8a5a30', 2, 3, 22, 5); rect(x, '#a66f3c', 2, 3, 22, 1); rect(x, '#6b4524', 3, 8, 2, 7); rect(x, '#6b4524', 21, 8, 2, 7); rect(x, '#8a5a30', 0, 10, 26, 2); break;
      case 'cone':
        [c, x] = mk(8, 9); w = 8; h = 9; rect(x, '#f60', 2, 1, 4, 7); rect(x, '#fff', 2, 4, 4, 1); rect(x, '#e50', 0, 8, 8, 1); break;
      case 'tesign':
        [c, x] = mk(36, 26); w = 36; h = 26;
        rect(x, '#333', 5, 8, 2, 18); rect(x, '#333', 29, 8, 2, 18); rect(x, '#f4f4f4', 0, 0, 36, 14); rect(x, '#d22', 0, 0, 36, 1); rect(x, '#d22', 0, 13, 36, 1);
        GT.font.draw(x, 'TE HUUR', 4, 4, '#c22', 1); GT.font.draw(x, 'DE KETS', 5, 9, '#555', 1); break;
      case 'billboard':
        [c, x] = mk(40, 36); w = 40; h = 36;
        rect(x, '#555', 6, 16, 3, 20); rect(x, '#555', 31, 16, 3, 20); rect(x, '#222', 0, 0, 40, 20); rect(x, '#f6efdc', 2, 2, 36, 16);
        GT.font.draw(x, 'DURUM', 10, 4, '#c22', 1); GT.font.draw(x, 'SPECIAAL', 4, 11, '#222', 1); solid = true; break;
      case 'palmpot':
        [c, x] = mk(12, 14); w = 12; h = 14; rect(x, '#b5651d', 3, 9, 6, 5); rect(x, '#3fa04a', 1, 2, 10, 4); rect(x, '#2f8a3a', 4, 0, 4, 9); break;
      case 'tent':
        [c, x] = mk(30, 22); w = 30; h = 22; rect(x, '#fff', 0, 6, 30, 16); rect(x, '#e8403a', 0, 6, 30, 3); rect(x, '#e8403a', 0, 12, 30, 3); rect(x, '#2a2a40', 11, 14, 8, 8); rect(x, '#f0d040', 4, 0, 22, 6); solid = true; break;
      case 'light': // eindje lichtpaal
        [c, x] = mk(14, 40); w = 14; h = 40; rect(x, '#778', 6, 8, 2, 32); disc(x, '#fff7c0', 7, 6, 4); disc(x, '#ffe070', 7, 6, 2); solid = true; break;
      default:
        [c, x] = mk(4, 4);
    }
    return (propCache[kind] = { img: c, w, h, ox: w / 2, oy: h, solid });
  };

  /* ---------- pickups ---------- */
  S.pickup = function (kind) {
    const key = 'pk_' + kind;
    if (propCache[key]) return propCache[key];
    let c, x, w = 12, h = 12;
    [c, x] = mk(w, h);
    if (kind === 'gold') {
      /* vergeelde dürüm döner: dik opgerold, bleekgeel-bruin papier met vlekken; links steekt de vulling eruit */
      rect(x, '#5a4a1a', 2, 8, 9, 1); rect(x, '#b8a050', 2, 3, 9, 5); rect(x, '#d8c470', 2, 3, 9, 2); rect(x, '#efe39a', 3, 3, 4, 1); rect(x, '#9a8030', 2, 7, 9, 1);
      rect(x, '#7a5a18', 6, 5, 2, 1); rect(x, '#8a6a20', 9, 6, 1, 1); rect(x, '#8a6a20', 4, 4, 1, 1);
      rect(x, '#79a83a', 0, 3, 2, 2); rect(x, '#8a4a28', 0, 5, 2, 2); rect(x, '#e8e0c8', 1, 4, 1, 1); rect(x, '#5a2a14', 0, 6, 1, 1);
      rect(x, '#d8c470', 11, 4, 1, 3); rect(x, '#9a8030', 11, 6, 1, 1);
    } else if (kind === 'cash') {
      rect(x, '#1e6a2a', 2, 4, 8, 5); rect(x, '#3fa04a', 2, 4, 8, 4); rect(x, '#9fe0a0', 5, 5, 2, 2); rect(x, '#1e6a2a', 3, 5, 1, 1); rect(x, '#1e6a2a', 8, 6, 1, 1);
    } else if (kind === 'heart') {
      rect(x, '#e02040', 2, 3, 3, 3); rect(x, '#e02040', 7, 3, 3, 3); rect(x, '#e02040', 2, 5, 8, 2); rect(x, '#e02040', 3, 7, 6, 1); rect(x, '#e02040', 4, 8, 4, 1); rect(x, '#e02040', 5, 9, 2, 1); rect(x, '#ff7090', 3, 4, 1, 1);
    } else if (kind === 'armor') {
      rect(x, '#2a5ad0', 2, 2, 8, 6); rect(x, '#2a5ad0', 3, 8, 6, 2); rect(x, '#2a5ad0', 4, 10, 4, 1); rect(x, '#7aa0f0', 3, 3, 2, 3); rect(x, '#fff', 5, 4, 2, 4);
    } else if (kind === 'hoed') {
      rect(x, '#c82a8a', 2, 3, 8, 4); rect(x, '#f0d040', 2, 6, 8, 2); rect(x, '#2aa0d0', 1, 8, 10, 2); rect(x, '#fff', 4, 1, 4, 2); rect(x, '#f0d040', 5, 0, 2, 1);
    } else if (kind === 'ammo') {
      rect(x, '#6a5a2a', 2, 4, 8, 6); rect(x, '#caa84a', 3, 3, 2, 3); rect(x, '#caa84a', 6, 3, 2, 3); rect(x, '#8a7a3a', 2, 4, 8, 1);
    } else if (kind === 'case') {
      rect(x, '#222', 1, 3, 10, 7); rect(x, '#555', 1, 3, 10, 2); rect(x, '#f0c030', 5, 5, 2, 2);
    } else if (kind === 'tape') {
      rect(x, '#1c1424', 1, 2, 10, 8); rect(x, '#ff5aa8', 2, 3, 8, 3); rect(x, '#fff6e0', 3, 4, 2, 1); rect(x, '#fff6e0', 7, 4, 2, 1); rect(x, '#3a2c52', 3, 7, 6, 2); rect(x, '#ffe13c', 4, 8, 1, 1); rect(x, '#ffe13c', 7, 8, 1, 1);
    } else if (kind === 'wpistol') {
      rect(x, '#1a1a22', 1, 3, 10, 4); rect(x, '#2a2a34', 1, 3, 10, 3); rect(x, '#6a6a7a', 2, 3, 8, 1); rect(x, '#2a2a34', 2, 6, 4, 5); rect(x, '#6a4a2a', 2, 7, 3, 4);
    } else if (kind === 'wuzi') {
      rect(x, '#1a1a22', 0, 3, 12, 5); rect(x, '#2a2a34', 0, 3, 12, 4); rect(x, '#6a6a7a', 1, 3, 10, 1); rect(x, '#2a2a34', 3, 7, 3, 5); rect(x, '#2a2a34', 8, 7, 2, 3); rect(x, '#44444e', 10, 4, 2, 2);
    } else if (kind === 'wshotgun') {
      rect(x, '#44444e', 0, 3, 12, 2); rect(x, '#2a2a34', 0, 5, 9, 1); rect(x, '#6b4524', 6, 5, 5, 4); rect(x, '#8a5a30', 6, 5, 5, 1); rect(x, '#6b4524', 2, 6, 3, 2);
    } else if (kind === 'wrpg') {
      rect(x, '#2a3a24', 0, 3, 12, 5); rect(x, '#4a6a3a', 1, 3, 10, 2); rect(x, '#7a9a5a', 2, 3, 6, 1); rect(x, '#111', 0, 3, 1, 5); rect(x, '#8a2a1a', 11, 4, 1, 3); rect(x, '#2a2a34', 4, 8, 2, 3); rect(x, '#2a2a34', 8, 8, 2, 2);
    } else if (kind === 'wklapper') {
      rect(x, '#e6dcc0', 1, 4, 9, 4); rect(x, '#f8f2de', 1, 4, 9, 1); rect(x, '#cdbf9a', 1, 7, 9, 1); rect(x, '#4a8a3a', 4, 5, 2, 1); rect(x, '#ff7a2a', 10, 4, 2, 4); rect(x, '#ffd23a', 11, 5, 1, 2);
    } else if (kind === 'beer') {
      rect(x, '#e8a820', 3, 3, 5, 7); rect(x, '#fff', 3, 2, 5, 2); rect(x, '#e8a820', 8, 4, 2, 4); rect(x, '#fff3b0', 4, 4, 1, 4);
    }
    return (propCache[key] = { img: c, w, h, ox: w / 2, oy: h });
  };

  /* ---------- HUD iconen (data URLs) ---------- */
  GT.icons = {};
  (function () {
    function icon(name, w, h, f, sc) {
      const [c, x] = mk(w, h); f(x); GT.icons[name] = c.toDataURL();
    }
    icon('fist', 16, 12, (x) => { rect(x, '#e0ac82', 2, 3, 11, 7); rect(x, '#c48a60', 2, 8, 11, 2); rect(x, '#e0ac82', 3, 1, 9, 3); [4, 7, 10].forEach((i) => rect(x, '#a8704a', i, 2, 1, 4)); rect(x, '#e0ac82', 0, 5, 3, 3); });
    icon('pistol', 16, 12, (x) => { rect(x, '#2a2a34', 2, 3, 11, 3); rect(x, '#44444e', 2, 3, 11, 1); rect(x, '#2a2a34', 3, 6, 4, 5); rect(x, '#6a4a2a', 3, 7, 3, 4); rect(x, '#1a1a22', 12, 3, 2, 2); });
    icon('uzi', 16, 12, (x) => { rect(x, '#2a2a34', 1, 3, 13, 4); rect(x, '#44444e', 1, 3, 13, 1); rect(x, '#2a2a34', 4, 7, 3, 5); rect(x, '#2a2a34', 9, 7, 2, 3); rect(x, '#1a1a22', 13, 4, 2, 2); });
    icon('shotgun', 22, 12, (x) => { rect(x, '#44444e', 1, 4, 20, 2); rect(x, '#2a2a34', 1, 6, 14, 1); rect(x, '#6b4524', 0, 6, 8, 4); rect(x, '#8a5a30', 0, 6, 8, 1); rect(x, '#6b4524', 9, 7, 5, 2); });
    icon('klapper', 22, 12, (x) => { rect(x, '#e6dcc0', 1, 5, 17, 4); rect(x, '#f8f2de', 1, 5, 17, 1); rect(x, '#cdbf9a', 1, 8, 17, 1); rect(x, '#4a8a3a', 5, 6, 2, 1); rect(x, '#4a8a3a', 10, 7, 2, 1); rect(x, '#8a7a5a', 0, 6, 2, 2); rect(x, '#ff7a2a', 18, 5, 3, 4); rect(x, '#ffd23a', 20, 6, 1, 2); rect(x, '#d8d8e4', 19, 2, 2, 1); rect(x, '#b8b8c8', 17, 1, 2, 1); });
    icon('rpg', 24, 12, (x) => { rect(x, '#2a3a24', 1, 3, 21, 5); rect(x, '#4a6a3a', 2, 3, 19, 2); rect(x, '#7a9a5a', 3, 3, 8, 1); rect(x, '#111', 0, 2, 2, 7); rect(x, '#111', 21, 3, 2, 5); rect(x, '#8a2a1a', 22, 4, 1, 3); rect(x, '#2a2a34', 8, 8, 3, 4); rect(x, '#6a4a2a', 9, 8, 2, 3); rect(x, '#2a2a34', 15, 8, 2, 2); });
    icon('durum', 22, 12, (x) => {   // vergeelde dürüm: opgerold, geel van ouderdom, met schimmelvlekjes en slierten sla
      rect(x, '#d8c262', 2, 4, 15, 5); rect(x, '#ecdc8a', 2, 4, 15, 1); rect(x, '#b49c3c', 2, 8, 15, 1); rect(x, '#a88a3c', 5, 5, 2, 2); rect(x, '#a88a3c', 11, 6, 3, 2); rect(x, '#6a8a3a', 8, 5, 1, 1); rect(x, '#6a8a3a', 13, 4, 1, 1);
      rect(x, '#cfd2d8', 1, 4, 2, 5); rect(x, '#9a9ea8', 1, 8, 2, 1); rect(x, '#7a8a4a', 17, 3, 3, 3); rect(x, '#5a3a2a', 17, 6, 3, 2); rect(x, '#b0607a', 19, 5, 2, 1); rect(x, '#9aaa5a', 18, 2, 2, 1);
    });
    icon('bat', 18, 12, (x) => { rect(x, '#d8b070', 1, 5, 14, 3); rect(x, '#e8c888', 1, 5, 14, 1); rect(x, '#b08840', 13, 4, 4, 5); rect(x, '#333', 0, 5, 2, 3); });
  })();

  S.fx = {}; // spaar-plek voor losse effect-sprites
})();
