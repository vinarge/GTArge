/* GTArge - renderer */
(function () {
  'use strict';
  const GT = window.GT, S = GT.S, T = 16, NF = 32;
  let cv, ctx, mini, mctx;

  GT.initRender = function (canvas, miniCanvas) {
    cv = canvas; ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
    mini = miniCanvas; mctx = mini.getContext('2d'); mctx.imageSmoothingEnabled = false;
    GT.resize();
  };
  GT.resize = function () {
    if (GT.gfx3d && GT.r3d && GT.r3d.active()) { GT.r3d.resize(); return; }
    const iw = window.innerWidth, ih = window.innerHeight;
    const h = iw < 700 && iw > ih ? 190 : 216;
    const w = Math.round(GT.clamp(h * (iw / ih), 288, 480));
    GT.view.w = cv.width = w; GT.view.h = cv.height = h;
    ctx.imageSmoothingEnabled = false;
    const sc = Math.min(iw / w, ih / h);
    const vw = GT.$('view');
    vw.style.width = Math.floor(w * sc) + 'px'; vw.style.height = Math.floor(h * sc) + 'px';
  };
  /* De wereld wordt altijd in 3D getekend. De oude vlakke weergave bestaat alleen nog als stille noodoplossing
     voor een apparaat zonder WebGL (of als de grafische kaart halverwege wegvalt); er is geen keuze of knop meer voor. */
  GT.setGfx = function (mode) {
    const want3d = mode === '3d' && GT.r3d && GT.r3d.active && GT.r3d.active();
    GT.gfx3d = !!want3d;
    GT.$('view').classList.toggle('g3', GT.gfx3d);
    GT.resize();
    if (GT.S.p) { const P = GT.ppos(); GT.S.cam.x = P.x - GT.view.w / 2; GT.S.cam.y = P.y - GT.view.h / 2; }
  };
  GT.initGfx = function () {
    let ok = false;
    try { ok = !!(window.THREE && GT.r3d && GT.r3d.init && GT.r3d.supported() && GT.r3d.init(GT.$('game3d'), GT.$('ov3d'))); } catch (e) { ok = false; if (window.console) console.warn('3D niet beschikbaar:', e); }
    GT.setGfx(ok ? '3d' : '2d');
  };

  /* dag/nacht */
  const KEYS = [[0, [52, 62, 130]], [5, [60, 70, 140]], [6.5, [255, 206, 170]], [8, [255, 255, 255]], [16.5, [255, 255, 255]], [18, [255, 190, 130]], [19.5, [200, 130, 150]], [21, [70, 76, 150]], [24, [52, 62, 130]]];
  function tint(t) {
    for (let i = 1; i < KEYS.length; i++) if (t <= KEYS[i][0]) {
      const a = KEYS[i - 1], b = KEYS[i], k = (t - a[0]) / (b[0] - a[0]);
      return [a[1][0] + (b[1][0] - a[1][0]) * k, a[1][1] + (b[1][1] - a[1][1]) * k, a[1][2] + (b[1][2] - a[1][2]) * k];
    }
    return [255, 255, 255];
  }
  GT.dayTint = tint;
  GT.nightFactor = () => { const c = tint(S.t); return GT.clamp(1 - (c[0] + c[1] + c[2]) / 600, 0, 1); };
  GT.clockText = () => { const h = Math.floor(S.t), m = Math.floor((S.t - h) * 60); return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; };

  const gcache = {};
  function pl(look) { return GT.spr.person(look, 'd', 0); }
  let plKey = '', plLook = null;
  function playerLook() {
    const f = S.stats.fat, k = S.outfit + '|' + S.hood + '|' + S.hairStyle + '|' + S.hairCol + '|' + (f < 35 ? 0 : f < 65 ? 1 : 2);
    if (k !== plKey) { plKey = k; plLook = GT.playerLook(); }
    return plLook;
  }
  const text = (x, str, px, py, col, sc) => { GT.font.draw(x, str, px + 1, py + 1, '#1c1424', sc); GT.font.draw(x, str, px, py, col, sc); };

  function drawPerson(e, look, cx, cy, isP) {
    const frame = e.anim > 0 ? 1 + (Math.floor(e.anim) % 2) : 0;
    const img = GT.spr.person(look, e.dir, frame);
    const x = Math.round(e.x - cx), y = Math.round(e.y - cy);
    ctx.fillStyle = 'rgba(30,18,60,0.3)'; ctx.beginPath(); ctx.ellipse(x + 3, y, 6, 2.4, 0, 0, 7); ctx.fill();
    if (e.dead || e.sleeping) {
      ctx.save(); ctx.globalAlpha = e.dead && e.t > 8 ? Math.max(0, 1 - (e.t - 8) / 4) : 1; ctx.translate(x, y - 3); ctx.rotate(Math.PI / 2); ctx.drawImage(img, -8, -20); ctx.restore(); return;
    }
    if (e.hitT > 0 && Math.floor(e.hitT * 40) % 2) ctx.globalAlpha = 0.5;
    const zj = Math.round(e.z || 0);
    if (e.state === 'sit') { ctx.drawImage(img, 0, 0, 16, 15, x - 8, y - 15, 16, 15); ctx.fillStyle = '#d8eef0'; ctx.fillRect(x + 5, y - 9, 4, 1); if (e.smk > 0.4 && e.smk < 1.4) { ctx.fillStyle = '#ff9a3a'; ctx.fillRect(x + 9, y - 10, 2, 2); } ctx.globalAlpha = 1; return; }
    ctx.drawImage(img, x - 8, y - 21 - zj - (frame ? (Math.floor(e.anim * 2) % 2) : 0));
    ctx.globalAlpha = 1;
    // wapen / vuist
    if (isP && e.useT > 0) {   // hand bij de mond
      const k = e.useK; ctx.fillStyle = '#e8b890'; ctx.fillRect(x + Math.round(e.fx * 3) - 1, y - 14, 3, 3);
      ctx.fillStyle = k === 'edible' ? '#6b3e22' : '#f4eedc'; ctx.fillRect(x + Math.round(e.fx * 5), y - 14, 3, 2);
      if (k !== 'edible') { ctx.fillStyle = Math.floor(S.time * 8) % 2 ? '#ff7a2a' : '#ffd23a'; ctx.fillRect(x + Math.round(e.fx * 5) + 3, y - 14, 1, 2); }
    } else if (isP) {
      if (S.cur !== 'fist') {
        ctx.fillStyle = S.cur === 'klapper' ? '#efe6c8' : '#23232c';
        const ln = S.cur === 'rpg' ? 12 : S.cur === 'shotgun' ? 10 : S.cur === 'uzi' ? 7 : 6;
        for (let i = 3; i < ln; i += 2) ctx.fillRect(x + Math.round(e.fx * i) - 1, y - 9 + Math.round(e.fy * i) - 1, 2, 2);
        if (S.cur === 'klapper') { ctx.fillStyle = Math.floor(S.time * 8) % 2 ? '#ff7a2a' : '#ffd23a'; ctx.fillRect(x + Math.round(e.fx * 8) - 1, y - 9 + Math.round(e.fy * 8) - 1, 2, 2); }
      }
      if (e.atkT > 0 && S.cur === 'fist') {
        ctx.fillStyle = '#e8b890'; ctx.fillRect(x + Math.round(e.fx * 11) - 2, y - 10 + Math.round(e.fy * 8) - 2, 4, 4);
        ctx.fillStyle = '#ffe060'; ctx.fillRect(x + Math.round(e.fx * 14), y - 12 + Math.round(e.fy * 9), 2, 2);
      }
    } else if (e.weapon === 'pistol' || e.kind === 'cop' || e.kind === 'me') {
      ctx.fillStyle = '#23232c'; const ddx = e.dir === 'r' ? 1 : e.dir === 'l' ? -1 : 0, ddy = e.dir === 'd' ? 1 : e.dir === 'u' ? -1 : 0;
      if (e.state === 'chase' || e.state === 'fight') for (let i = 3; i < 7; i += 2) ctx.fillRect(x + ddx * i - 1, y - 9 + ddy * i - 1, 2, 2);
    }
    if (e.bark) {
      const t = e.bark.text, w = GT.font.width(t) + 6, bx = x - Math.floor(w / 2), by = y - 36;
      ctx.fillStyle = '#1c1424'; ctx.fillRect(bx - 1, by - 1, w + 2, 11); ctx.fillStyle = '#fffbe8'; ctx.fillRect(bx, by, w, 9); ctx.fillRect(x - 1, by + 9, 3, 2);
      GT.font.draw(ctx, t, bx + 3, by + 2, '#1c1424', 1);
    }
  }
  function drawCar(c, cx, cy, night) {
    const f = GT.spr.car(c.type, c.col), i = Math.round(((c.ang % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * NF) % NF, fr = f.frames[i];
    const x = Math.round(c.x - cx), y = Math.round(c.y - cy), h = f.size / 2;
    ctx.drawImage(fr.sh, x - h + 4, y - h + 1);
    ctx.drawImage(fr.sil, x - h, y - h + 1);
    if (c.hitT > 0 && Math.floor(c.hitT * 40) % 2) ctx.globalAlpha = 0.7;
    ctx.drawImage(fr.img, x - h, y - h - 2);
    ctx.globalAlpha = 1;
    if (c.siren && !c.wreck) {
      const on = Math.floor(S.time * 7) % 2, px = -Math.sin(c.ang) * 3, py = Math.cos(c.ang) * 3;
      ctx.fillStyle = on ? '#ff2a2a' : '#2a6aff'; ctx.fillRect(Math.round(x + px) - 1, Math.round(y - 5 + py) - 1, 2, 2);
      ctx.fillStyle = on ? '#2a6aff' : '#ff2a2a'; ctx.fillRect(Math.round(x - px) - 1, Math.round(y - 5 - py) - 1, 2, 2);
    }
    if (c.wreck) { ctx.fillStyle = 'rgba(255,120,30,' + (0.4 + 0.3 * Math.sin(S.time * 14)) + ')'; ctx.fillRect(x - 2, y - 7, 4, 3); }
  }

  GT.render2d = function () {
    const M = S.M; if (!M) return;
    const W = GT.view.w, H = GT.view.h;
    const sh = S.shake;
    const cx = Math.round(S.cam.x + (sh ? (Math.random() - 0.5) * sh : 0)), cy = Math.round(S.cam.y + (sh ? (Math.random() - 0.5) * sh : 0));
    ctx.fillStyle = '#1c2a1a'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(M.ground, cx, cy, W, H, 0, 0, W, H);
    const night = GT.nightFactor();

    // markers op de grond
    const tg = GT.missions.target();
    const bob = Math.sin(S.time * 4) * 2;
    function ring(x, y, col, r) {
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(Math.round(x - cx), Math.round(y - cy), r + Math.sin(S.time * 4) * 1.5, (r + Math.sin(S.time * 4) * 1.5) * 0.55, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = col.replace('1)', '0.22)'); ctx.fill();
    }
    for (const k in GT.SHOPS) { const o = M.pois[k]; if (o && o.door && Math.abs(o.x - cx - W / 2) < W && Math.abs(o.y - cy - H / 2) < H) ring(o.x, o.y, 'rgba(255,140,200,1)', 9); }
    if (S.city === 'kets' && M.pois[M.C.home]) { const o = M.pois[M.C.home]; ring(o.x, o.y, 'rgba(140,220,255,1)', 9); }
    if (tg) ring(tg.x, tg.y, 'rgba(255,225,60,1)', tg.kind === 'goto' ? 22 : 12);
    // bandensporen
    if (S.skids && S.skids.length) {
      ctx.lineWidth = 1; ctx.lineCap = 'butt';
      for (const k of S.skids) {
        const age = S.time - k.t; if (age > 24) continue;
        if (k.x1 < cx - 8 || k.x1 > cx + W + 8 || k.y1 < cy - 8 || k.y1 > cy + H + 8) continue;
        ctx.strokeStyle = 'rgba(18,16,22,' + (0.5 * k.a * Math.min(1, (24 - age) / 8)).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(Math.round(k.x1 - cx) + 0.5, Math.round(k.y1 - cy) + 0.5); ctx.lineTo(Math.round(k.x2 - cx) + 0.5, Math.round(k.y2 - cy) + 0.5); ctx.stroke();
      }
    }

    // lijst met objecten
    const list = [], glows = [];
    const vx0 = cx - 60, vx1 = cx + W + 60, vy0 = cy - 20, vy1 = cy + H + 130;
    for (const s of M.statics) {
      if (s.y < vy0 || s.y > vy1 + 40) continue;
      if (s.k === 'b') { if (s.fx + s.fw < cx - 4 || s.fx > cx + W + 4) continue; }
      else if (s.x < vx0 || s.x > vx1) continue;
      list.push({ y: s.y, s, t: 's' });
      if (night > 0.25 && (s.kind === 'lamp' || s.kind === 'light')) glows.push([s.x + (s.kind === 'lamp' ? 6 : 0), s.y - 30]);
    }
    for (const c of S.cars) if (c.x > vx0 && c.x < vx1 && c.y > vy0 && c.y < vy1) list.push({ y: c.y + 5, c, t: 'c' });
    for (const e of S.peds) if (e.x > vx0 && e.x < vx1 && e.y > vy0 && e.y < vy1) list.push({ y: e.y, e, t: 'e' });
    for (const k of S.pickups) if (k.x > vx0 && k.x < vx1 && k.y > vy0 && k.y < vy1) list.push({ y: k.y, k, t: 'k' });
    if (S.p && !S.p.car) list.push({ y: S.p.y, e: S.p, t: 'p' });
    const gv = GT.missions.giver();
    if (gv) list.push({ y: gv.y, g: gv, t: 'g' });
    list.sort((a, b) => a.y - b.y);

    for (const it of list) {
      if (it.t === 's') {
        const s = it.s;
        if (s.k === 'b') ctx.drawImage(s.spr.img, Math.round(s.fx - cx), Math.round(s.fy - cy));
        else ctx.drawImage(s.spr.img, Math.round(s.x - s.spr.ox - cx), Math.round(s.y - s.spr.oy - cy));
      } else if (it.t === 'c') drawCar(it.c, cx, cy, night);
      else if (it.t === 'e') drawPerson(it.e, it.e.look, cx, cy, false);
      else if (it.t === 'p') {
        const p = it.e;
        if (p.hurtT > 0 && Math.floor(p.hurtT * 30) % 2) ctx.globalAlpha = 0.5;
        drawPerson(p, playerLook(), cx, cy, true); ctx.globalAlpha = 1;
      } else if (it.t === 'g') {
        const g = it.g, look = GT.CAST[g.id].look, x = Math.round(g.x - cx), y = Math.round(g.y - cy);
        ctx.fillStyle = 'rgba(30,18,60,0.3)'; ctx.beginPath(); ctx.ellipse(x + 3, y, 6, 2.4, 0, 0, 7); ctx.fill();
        ctx.drawImage(GT.spr.person(look, 'd', 0), x - 8, y - 21);
        const by = y - 30 + Math.round(bob);
        ctx.fillStyle = '#1c1424'; ctx.fillRect(x - 2, by - 1, 5, 9); ctx.fillStyle = '#ffe13c'; ctx.fillRect(x - 1, by, 3, 5); ctx.fillRect(x - 1, by + 6, 3, 1);
      } else if (it.t === 'k') {
        const k = it.k, x = Math.round(k.x - cx), y = Math.round(k.y - cy), sp = GT.spr.pickup(k.kind);
        const b = Math.round(Math.sin((k.t || 0) * 4) * 1.5);
        ctx.fillStyle = 'rgba(30,18,60,0.3)'; ctx.fillRect(x - 4, y, 8, 2);
        if (k.kind === 'gold') { ctx.fillStyle = 'rgba(255,230,120,' + (0.25 + 0.15 * Math.sin((k.t || 0) * 6)) + ')'; ctx.beginPath(); ctx.arc(x, y - 6 + b, 8, 0, 7); ctx.fill(); }
        ctx.drawImage(sp.img, x - sp.ox, y - sp.oy - 2 + b);
        if (k.kind === 'hoed') { ctx.fillStyle = 'rgba(255,225,60,' + (0.3 + 0.2 * Math.sin((k.t || 0) * 6)) + ')'; ctx.beginPath(); ctx.arc(x, y - 6 + b, 9, 0, 7); ctx.fill(); }
      }
    }

    // stroomdraden
    ctx.strokeStyle = '#231c2c'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (const l of M.lines) {
      if ((l[0] < cx - 20 && l[2] < cx - 20) || (l[0] > cx + W + 20 && l[2] > cx + W + 20) || (l[1] > cy + H + 20 && l[3] > cy + H + 20) || (l[1] < cy - 80 && l[3] < cy - 80)) continue;
      const sag = Math.abs(l[0] - l[2]) > Math.abs(l[1] - l[3]) ? 5 : 3;
      ctx.moveTo(l[0] - cx, l[1] - cy);
      ctx.quadraticCurveTo((l[0] + l[2]) / 2 - cx, Math.max(l[1], l[3]) + sag - cy, l[2] - cx, l[3] - cy);
    }
    ctx.stroke();

    // kogels en deeltjes
    ctx.fillStyle = '#fff6b0';
    for (const b of S.bullets) { ctx.fillRect(Math.round(b.x - cx) - 1, Math.round(b.y - cy) - 1, 2, 2); ctx.fillStyle = 'rgba(255,230,120,0.5)'; ctx.fillRect(Math.round(b.x - b.vx * 0.02 - cx), Math.round(b.y - b.vy * 0.02 - cy), 2, 2); ctx.fillStyle = '#fff6b0'; }
    for (const q of S.parts) {
      ctx.globalAlpha = GT.clamp(q.life / q.max, 0, 1); ctx.fillStyle = q.col;
      const s = Math.max(1, Math.round(q.size * (q.g ? 1 + (1 - q.life / q.max) * 2 : 1)));
      ctx.fillRect(Math.round(q.x - cx), Math.round(q.y - cy), s, s);
    }
    ctx.globalAlpha = 1;
    for (const f of S.floats) { ctx.globalAlpha = GT.clamp(1.4 - f.t, 0, 1); text(ctx, f.text, Math.round(f.x - cx - GT.font.width(f.text) / 2), Math.round(f.y - cy), f.col, 1); }
    ctx.globalAlpha = 1;

    // dag/nacht
    const c = tint(S.t);
    if (c[0] + c[1] + c[2] < 760) {
      ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    }
    if (night > 0.15) {
      ctx.globalCompositeOperation = 'lighter';
      glows.forEach((g) => { const gr = ctx.createRadialGradient(g[0] - cx, g[1] - cy, 1, g[0] - cx, g[1] - cy + 14, 36); gr.addColorStop(0, 'rgba(255,220,130,' + 0.4 * night + ')'); gr.addColorStop(1, 'rgba(255,220,130,0)'); ctx.fillStyle = gr; ctx.fillRect(g[0] - cx - 40, g[1] - cy - 40, 80, 90); });
      for (const cr of S.cars) {
        if (cr.wreck || cr.x < cx - 40 || cr.x > cx + W + 40 || cr.y < cy - 40 || cr.y > cy + H + 40) continue;
        if (!(cr.driver === 'player' || cr.driver === 'ai' || cr.driver === 'cop')) continue;
        const fx = cr.x + Math.cos(cr.ang) * 28 - cx, fy = cr.y + Math.sin(cr.ang) * 28 - cy;
        const gr = ctx.createRadialGradient(fx, fy, 1, fx, fy, 30); gr.addColorStop(0, 'rgba(255,240,170,' + 0.45 * night + ')'); gr.addColorStop(1, 'rgba(255,240,170,0)'); ctx.fillStyle = gr; ctx.fillRect(fx - 32, fy - 32, 64, 64);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (S.flash > 0) { ctx.fillStyle = 'rgba(255,240,200,' + Math.min(0.5, S.flash * 2) + ')'; ctx.fillRect(0, 0, W, H); }
    drawMini();
  };

  GT.drawMini = drawMini;
  GT.render = function () {
    if (GT.gfx3d) { GT.r3d.render(); drawMini(); } else GT.render2d();
  };

  function drawMini() {
    const M = S.M, P = GT.ppos(); if (!M || !P) return;
    const R = 16, tx = P.x / T, ty = P.y / T, sc = 64 / (R * 2);
    const phi = GT.camYaw || 0, cph = Math.cos(phi), sph = Math.sin(phi), k = (phi || (GT.gfx3d && GT.r3d && GT.r3d.camMode === 'derde')) ? 1.5 : 1;   // gedraaid beeld: kaart meedraaien zodat 'omhoog' = schermboven
    mctx.fillStyle = '#10140e'; mctx.fillRect(0, 0, 64, 64);
    mctx.save(); mctx.translate(32, 32); mctx.rotate(phi);
    mctx.drawImage(M.mini, tx - R * k, ty - R * k, R * 2 * k, R * 2 * k, -32 * k, -32 * k, 64 * k, 64 * k);
    mctx.restore();
    // positie in minikaart-pixels (gedraaid), alleen binnen beeld
    const mp = (x, y) => { const dx = (x / T - tx) * sc, dy = (y / T - ty) * sc; return [32 + dx * cph - dy * sph, 32 + dx * sph + dy * cph]; };
    const bl = (x, y, col, s) => {
      const q = mp(x, y), mx = q[0], my = q[1];
      if (mx < 1 || my < 1 || mx > 63 || my > 63) return false;
      mctx.fillStyle = col; mctx.fillRect(Math.round(mx - s / 2), Math.round(my - s / 2), s, s); return true;
    };
    for (const e of S.peds) { if (e.dead) continue; if (e.kind === 'cop' || e.kind === 'me') bl(e.x, e.y, Math.floor(S.time * 6) % 2 ? '#ff4040' : '#4080ff', 3); else if (e.hostile && e.mission) bl(e.x, e.y, '#ff4040', 2); }
    for (const k2 of S.pickups) if (k2.kind === 'tape') bl(k2.x, k2.y, Math.floor(S.time * 3) % 2 ? '#ff5aa8' : '#ffe13c', 3);
    for (const c of S.cars) { if (c.ai && c.ai.mode === 'chase') bl(c.x, c.y, Math.floor(S.time * 6) % 2 ? '#ff4040' : '#4080ff', 3); }
    const gbx = S.M.pois.garagebox;   // vast garage-teken op de minimap (blauw vierkantje met G), zodat je hem altijd terugvindt
    if (gbx) {
      const q = mp(gbx.x, gbx.y), cx = GT.clamp(q[0], 5, 59), cy = GT.clamp(q[1], 5, 59);
      mctx.fillStyle = '#14101c'; mctx.fillRect(Math.round(cx) - 4, Math.round(cy) - 4, 8, 8);
      mctx.fillStyle = '#7fa8e8'; mctx.fillRect(Math.round(cx) - 3, Math.round(cy) - 3, 6, 6);
      mctx.fillStyle = '#14101c'; mctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 2, 3, 1); mctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 1, 4); mctx.fillRect(Math.round(cx) - 1, Math.round(cy) + 1, 3, 1); mctx.fillRect(Math.round(cx) + 1, Math.round(cy), 1, 2);
    }
    const tg = GT.missions.target();
    if (tg) {
      const q = mp(tg.x, tg.y), mx = q[0], my = q[1];
      const cl = (v) => GT.clamp(v, 3, 61);
      mctx.fillStyle = '#1c1424'; mctx.fillRect(Math.round(cl(mx)) - 3, Math.round(cl(my)) - 3, 6, 6);
      mctx.fillStyle = tg.kind === 'enemy' ? '#ff4040' : '#ffe13c'; mctx.fillRect(Math.round(cl(mx)) - 2, Math.round(cl(my)) - 2, 4, 4);
    }
    // speler als pijl
    const px = 32, py = 32, a = (S.p.car ? S.p.car.ang : Math.atan2(S.p.fy, S.p.fx)) + phi;
    mctx.save(); mctx.translate(px, py); mctx.rotate(a);
    mctx.fillStyle = '#1c1424'; mctx.beginPath(); mctx.moveTo(6, 0); mctx.lineTo(-4, -4); mctx.lineTo(-2, 0); mctx.lineTo(-4, 4); mctx.closePath(); mctx.fill();
    mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.moveTo(4, 0); mctx.lineTo(-3, -3); mctx.lineTo(-1, 0); mctx.lineTo(-3, 3); mctx.closePath(); mctx.fill();
    mctx.restore();
    // noorden-markering ('N') op de rand, meedraaiend
    { const nx = 32 + 27 * sph, ny = 32 - 27 * cph; mctx.fillStyle = '#1c1424'; mctx.fillRect(Math.round(nx) - 4, Math.round(ny) - 5, 9, 11); mctx.fillStyle = '#ff5a5a'; text(mctx, 'N', Math.round(nx) - 2, Math.round(ny) - 3, '#ff5a5a', 1); }
  }
})();
