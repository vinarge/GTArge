/* GTArge - core: helpers, input (toetsenbord + touch), audio (modern, zacht), opslag, opslag */
(function () {
  'use strict';
  const GT = (window.GT = window.GT || {});
  GT.TILE = 16;
  GT.view = { w: 384, h: 216 };

  /* ---------- helpers ---------- */
  GT.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  GT.lerp = (a, b, t) => a + (b - a) * t;
  GT.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  GT.rand = (a, b) => a + Math.random() * (b - a);
  GT.irand = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  GT.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  GT.angDiff = (a, b) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  GT.seeded = function (seed) {
    let s = seed >>> 0;
    return function () {
      s += 0x6d2b79f5;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  GT.$ = (id) => document.getElementById(id);
  GT.camYaw = 0; GT.scr2world = (x, y) => ({ x, y }); GT.world2scr = (x, y) => ({ x, y }); // 2D: identiteit (r3d.js vervangt dit)

  /* ---------- opslag ---------- */
  GT.store = {
    get(k, d) {
      try { const v = localStorage.getItem('gtarge_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem('gtarge_' + k, JSON.stringify(v)); } catch (e) { /* privemodus */ }
    },
    del(k) { try { localStorage.removeItem('gtarge_' + k); } catch (e) {} },
  };

  /* ---------- input ---------- */
  const down = {}, pressed = {};
  const joy = { x: 0, y: 0, active: false, id: null, ox: 0, oy: 0 };
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right', Space: 'atk', KeyJ: 'atk', ShiftLeft: 'sprint', ShiftRight: 'sprint',
    KeyK: 'sprint', KeyE: 'act', Enter: 'act', KeyQ: 'wpn', KeyR: 'radio', Escape: 'pause', KeyP: 'pause', KeyH: 'horn', KeyT: 'radiotog', KeyX: 'jump', KeyF: 'flame', KeyU: 'use', KeyI: 'item', KeyG: 'ear', Equal: 'volup', NumpadAdd: 'volup', BracketRight: 'volup', Minus: 'voldn', Slash: 'voldn', NumpadSubtract: 'voldn', BracketLeft: 'voldn',
  };
  function press(k) { if (!down[k]) pressed[k] = true; down[k] = true; }
  function release(k) { down[k] = false; }
  GT.input = {
    down, pressed, joy,
    ax() { return GT.clamp((down.right ? 1 : 0) - (down.left ? 1 : 0) + joy.x, -1, 1); },
    ay() { return GT.clamp((down.down ? 1 : 0) - (down.up ? 1 : 0) + joy.y, -1, 1); },
    hit(k) { return !!pressed[k]; },
    endFrame() { for (const k in pressed) pressed[k] = false; },
    press, release,
    tap(k) { press(k); release(k); },   // losse tik (aanraakknop of systeem): 'pressed' blijft tot het einde van het frame, 'down' blijft niet hangen
  };
  window.addEventListener('keydown', (e) => {
    const k = KEYMAP[e.code];
    if (k) { press(k); if (!/INPUT|TEXTAREA/.test(document.activeElement.tagName)) e.preventDefault(); }
    GT.audio.init();
  });
  window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) release(k); });
  window.addEventListener('blur', () => { for (const k in down) down[k] = false; joy.x = joy.y = 0; });

  GT.initTouch = function () {
    const zone = GT.$('joyzone'), base = GT.$('joybase'), knob = GT.$('joyknob');
    const R = 46;
    function setKnob(dx, dy) { knob.style.transform = `translate(${dx}px,${dy}px)`; }
    zone.addEventListener('pointerdown', (e) => {
      if (joy.active) return;
      GT.audio.init();
      joy.active = true; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY;
      const r = zone.getBoundingClientRect();
      base.style.left = e.clientX - r.left - 55 + 'px';
      base.style.top = e.clientY - r.top - 55 + 'px';
      base.classList.add('on');
      zone.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    zone.addEventListener('pointermove', (e) => {
      if (!joy.active || e.pointerId !== joy.id) return;
      let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
      joy.x = Math.abs(dx) < 8 ? 0 : dx / R;
      joy.y = Math.abs(dy) < 8 ? 0 : dy / R;
      setKnob(dx, dy);
      e.preventDefault();
    });
    function end(e) {
      if (e.pointerId !== joy.id) return;
      joy.active = false; joy.x = joy.y = 0; joy.id = null;
      base.classList.remove('on'); setKnob(0, 0);
    }
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
    document.querySelectorAll('[data-btn]').forEach((b) => {
      const k = b.dataset.btn;
      b.addEventListener('pointerdown', (e) => { GT.audio.init(); press(k); b.classList.add('held'); e.preventDefault(); });
      const up = (e) => { release(k); b.classList.remove('held'); };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  };

  /* audio: zie js/audio.js (geluidsmotor v3) */
})();
