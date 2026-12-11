/* GTArge - opstarten en hoofdlus */
(function () {
  'use strict';
  const GT = window.GT, S = GT.S;
  function isTouch() {
    return (window.matchMedia && matchMedia('(pointer:coarse)').matches) || 'ontouchstart' in window || navigator.maxTouchPoints > 0 || /[?&]touch=1/.test(location.search);
  }
  let last = performance.now();
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    if (S.p && S.state !== 'title' && S.state !== 'paused') { GT.update(dt); GT.render(); }
    GT.ui.tick(dt);
  }
  window.addEventListener('load', () => {
    if (isTouch()) document.body.classList.add('touch');
    window.addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
    GT.initRender(GT.$('game'), GT.$('mini'));
    GT.initTouch();
    GT.ui.init();
    window.addEventListener('resize', () => GT.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => GT.resize(), 200));
    document.addEventListener('visibilitychange', () => { if (document.hidden && S.state === 'play') GT.input.press('pause'); });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
    requestAnimationFrame(frame);
    window.GTDEBUG = { S, GT };
  });
})();
