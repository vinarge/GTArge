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
    else if (S.p && S.state === 'title' && GT.gfx3d && document.body.classList.contains('t3d')) { GT.attract(dt); GT.r3d.renderTitle(dt); }
    GT.ui.tick(dt);
  }
  window.addEventListener('load', () => {
    if (isTouch()) document.body.classList.add('touch');
    window.addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
    GT.initRender(GT.$('game'), GT.$('mini'));
    GT.initGfx();
    GT.initTouch();
    GT.ui.init();
    // pixel-art plaatjes (titel, logo) altijd op een heel aantal keer vergroten, zodat de pixels egaal blijven
    GT.fitPix = () => document.querySelectorAll('img.pix[data-pixw]').forEach((im) => {
      const nw = im.naturalWidth || +im.getAttribute('width'), nh = im.naturalHeight || +im.getAttribute('height');
      const k = Math.max(1, Math.floor(Math.min(innerWidth * +im.dataset.pixw / nw, innerHeight * +im.dataset.pixh / nh)));
      im.style.width = nw * k + 'px'; im.style.height = nh * k + 'px';
    });
    document.querySelectorAll('img.pix').forEach((im) => im.addEventListener('load', GT.fitPix));
    GT.fitPix();
    window.addEventListener('resize', () => { GT.resize(); GT.fitPix(); });
    window.addEventListener('orientationchange', () => setTimeout(() => { GT.resize(); GT.fitPix(); }, 200));
    document.addEventListener('visibilitychange', () => { if (document.hidden && S.state === 'play') GT.input.press('pause'); });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
    requestAnimationFrame(frame);
    window.GTDEBUG = { S, GT };
  });
})();
