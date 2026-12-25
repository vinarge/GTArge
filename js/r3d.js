/* GTArge - 3D-renderer: tekent de spelwereld in 3D op lage resolutie en schaalt hem pixelated op.
   Het spel zelf (botsingen, missies, AI) blijft 2D; hier wordt alleen de weergave anders. */
(function () {
  'use strict';
  const GT = window.GT, THREE = window.THREE, T = 16, S = GT.S;
  const R = (GT.r3d = GT.r3d || {});

  const PITCH = 52 * Math.PI / 180, FOV = 26, UPP = 0.5; // UPP = wereld-eenheden per renderpixel (midden van het scherm)
  const SIN = Math.sin(PITCH), COS = Math.cos(PITCH);
  let YAW = 0, SY = 0, CY = 1; // camerahoek: 0 = recht van achteren, 38 = schuin; de wereld is YAW graden gedraaid t.o.v. het scherm
  const SKEW = 38 * Math.PI / 180;
  R.camMode = 'recht';   // 'recht' | 'schuin' | 'derde' (third-person: achter het personage/voertuig, draait mee met de kijkrichting)
  const FOV_TP = 62, TP = { h: -Math.PI / 2, init: true, d: -1, sky: null, skyN: -1, bg0: null };
  const applyLens = () => { if (!camera) return; const tp = R.camMode === 'derde'; camera.fov = tp ? FOV_TP : FOV; camera.near = tp ? 3 : 40; camera.far = tp ? 1500 : 1600; camera.updateProjectionMatrix(); };
  R.setCam = function (mode) {
    R.camMode = mode === 'schuin' ? 'schuin' : mode === 'derde' ? 'derde' : 'recht';
    if (R.camMode === 'derde') TP.init = true;
    else { YAW = R.camMode === 'schuin' ? SKEW : 0; SY = Math.sin(YAW); CY = Math.cos(YAW); }
    applyLens();
    try { localStorage.setItem('gtarge.cam', R.camMode); } catch (e) { /* geen opslag: dan blijft het bij deze sessie */ }
    if (R.updView) R.updView();
  };
  let renderer = null, scene, camera, sun, hemi, cv3 = null, ov = null, octx = null, wrap = null;
  let world = null, worldKey = null, RW = 640, RH = 360, K = 2, ok = false, qual = 1;
  const tgt = new THREE.Vector3(), tmp = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3();
  try { const m = localStorage.getItem('gtarge.cam'); if (m === 'schuin' || m === 'derde') R.setCam(m); } catch (e) { /* idem */ }
  R.size = () => ({ w: RW, h: RH });
  /* scherm <-> wereld: scherm-vector (rechts, omlaag) -> wereld-vector; identiteit in 2D */
  Object.defineProperty(GT, 'camYaw', { get: () => (GT.gfx3d && ok ? YAW : 0), configurable: true });
  Object.defineProperty(GT, 'camTP', { get: () => !!(GT.gfx3d && ok && R.camMode === 'derde'), configurable: true });
  GT.scr2world = (sx, sy) => (GT.gfx3d && ok ? { x: sx * CY + sy * SY, y: -sx * SY + sy * CY } : { x: sx, y: sy });
  GT.world2scr = (x, y) => (GT.gfx3d && ok ? { x: x * CY - y * SY, y: x * SY + y * CY } : { x, y });

  R.supported = function () {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  };

  R.init = function (canvas3d, overlay) {
    cv3 = canvas3d; ov = overlay; octx = ov.getContext('2d'); octx.imageSmoothingEnabled = false;
    wrap = cv3.parentNode;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv3, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    } catch (e) { renderer = null; return false; }
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setPixelRatio(1);
    const small = Math.min(screen.width, screen.height) < 700 || /Android|iPhone|iPad/i.test(navigator.userAgent);
    qual = small ? 0 : 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.BasicShadowMap; // harde, scherpe schaduwranden (pixel look)
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1c2a1a);
    camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 40, 1600);
    applyLens();
    hemi = new THREE.HemisphereLight(0x9aa6dc, 0x6a5a82, 1.0);
    scene.add(hemi);
    sun = new THREE.DirectionalLight(0xfff0d0, 1.0);
    sun.castShadow = true;
    const ss = small ? 1024 : 2048;
    sun.shadow.mapSize.set(ss, ss);
    const sc = sun.shadow.camera; sc.left = -330; sc.right = 330; sc.top = 290; sc.bottom = -290; sc.near = 20; sc.far = 1200;
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.35;
    scene.add(sun); scene.add(sun.target);
    R.shadowTexel = 660 / ss;
    renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ok = false; GT.setGfx && GT.setGfx('2d'); }, false);
    ok = true;
    R.resize();
    return true;
  };

  R.resize = function () {
    if (!ok) return;
    const dpr = window.devicePixelRatio || 1, iw = window.innerWidth, ih = window.innerHeight;
    const pw = iw * dpr, ph = ih * dpr;
    let k = Math.max(1, Math.round(ph / 350));
    while (ph / k > 420 && k < 12) k++;
    while (ph / k < 280 && k > 1) k--;
    K = k;
    let rw = Math.floor(pw / k), rh = Math.floor(ph / k);
    // beeldverhouding begrenzen (zwarte balken bij heel brede schermen)
    rw = Math.min(rw, Math.round(rh * 2.3));
    RW = rw; RH = rh;
    cv3.width = ov.width = RW; cv3.height = ov.height = RH;
    renderer.setSize(RW, RH, false);
    const cssW = RW * k / dpr, cssH = RH * k / dpr;
    wrap.style.width = cssW + 'px'; wrap.style.height = cssH + 'px';
    camera.aspect = RW / RH;
    R.dist = RH * UPP / (2 * Math.tan(FOV * Math.PI / 360));
    camera.updateProjectionMatrix();
    // virtuele kijkgrootte voor het volgen van de camera (spel-logica rekent in wereldeenheden)
    R.updView = () => { if (R.camMode === 'derde') { GT.view.w = GT.view.h = 400; return; } const w0 = RW * UPP, h0 = RH * UPP / SIN; GT.view.w = w0 * CY + h0 * SY; GT.view.h = w0 * SY + h0 * CY; }; // omhullende van het gedraaide beeld (spawn/cull-logica)
    R.updView();
    makePost();
    octx.imageSmoothingEnabled = false;
  };

  /* dag/nacht: kleur en richting van zon en omgevingslicht */
  const SUNBASE = [1.0, 0.88, 0.62], AMBSKY = [0.6, 0.62, 0.76], AMBGND = [0.44, 0.4, 0.5];
  function lighting() {
    const c = GT.dayTint ? GT.dayTint(S.t) : [255, 255, 255];
    const tn = [c[0] / 255, c[1] / 255, c[2] / 255], night = GT.nightFactor();
    const dayK = 1 - night;
    // zonshoogte: laag en lang in de avond (zoals de referentie)
    const hr = S.t, up = hr > 6 && hr < 20.5 ? Math.sin(Math.PI * (hr - 6) / 14.5) : 0;
    const elev = (night > 0.6 ? 46 : 12 + 30 * up) * Math.PI / 180;
    const az = 2.55; // zon staat linksonder (zuidwest): zuidgevels zijn verlicht, schaduwen vallen naar rechtsboven (zoals de referentie)
    tmp.set(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev));
    const k = 0.62 + night * 0.9;
    sun.color.setRGB(Math.min(1, SUNBASE[0] * tn[0] * (1 + night)), Math.min(1, SUNBASE[1] * tn[1] * (1 + night * 1.1)), Math.min(1, SUNBASE[2] * tn[2] * (1 + night * 0.6)));
    sun.intensity = (0.62 + 0.08 * dayK) * Math.PI; // r155+: geen automatische PI-factor meer
    const amb = 0.82 + 0.1 * dayK;
    hemi.color.setRGB(AMBSKY[0] * (0.55 + 0.45 * tn[0]) , AMBSKY[1] * (0.55 + 0.45 * tn[1]), AMBSKY[2] * (0.6 + 0.4 * tn[2]));
    hemi.groundColor.setRGB(AMBGND[0] * (0.5 + 0.5 * tn[0]), AMBGND[1] * (0.5 + 0.5 * tn[1]), AMBGND[2] * (0.6 + 0.4 * tn[2]));
    hemi.intensity = amb * (1 - night * 0.45) * Math.PI;
    return tmp;
  }

  /* ---------- nabewerking: cartoon-outlines (diepte-Laplace) + trip-effect ---------- */
  const post = { on: false, rt: null, a: null, b: null, cur: 0, mat: null, copy: null, scene: null, cam: null };
  R.outline = false;   // randen staan permanent uit (keuze van de ontwikkelaar); de opgeslagen instelling uit eerdere versies wordt genegeerd
  const POST_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const POST_F = [
    'precision highp float; precision highp sampler2D;',
    'varying vec2 vUv; uniform sampler2D tC, tD, tP; uniform vec2 uPx; uniform float uNear, uFar, uTrip, uTime, uOut, uGhost, uMode, uFade;',
    'float lz(vec2 uv){ float d = texture2D(tD, uv).x; return (2.0*uNear*uFar)/(uFar+uNear-(2.0*d-1.0)*(uFar-uNear)); }',
    'vec3 hue(vec3 c, float a){ vec3 k = vec3(0.57735); float co = cos(a), si = sin(a); return c*co + cross(k, c)*si + k*dot(k, c)*(1.0-co); }',
    'void main(){',
    '  vec2 uv = vUv; float T = uTrip;',
    '  if (T > 0.001) { vec2 c = uv - 0.5; uv = c*(1.0 - 0.04*T*sin(uTime*1.3)) + 0.5; uv += T*vec2(0.007*sin(uv.y*17.0 + uTime*2.1), 0.007*cos(uv.x*13.0 + uTime*1.7)); }',
    '  vec3 col = texture2D(tC, uv).rgb;',
    '  if (T > 0.001) { vec2 ab = vec2(uPx.x*(2.0+4.0*T), 0.0); col.r = texture2D(tC, uv + ab).r; col.b = texture2D(tC, uv - ab).b; }',
    '  if (uOut > 0.0) {',
    '    vec2 ox = vec2(uPx.x, 0.0), oy = vec2(0.0, uPx.y);',
    '    float zc = lz(uv), zl = lz(uv-ox), zr = lz(uv+ox), zu = lz(uv+oy), zd = lz(uv-oy);',
    '    float L0 = zl+zr+zu+zd-4.0*zc, zmin = min(min(zl,zr),min(zu,zd));',
    '    if (uMode > 0.5) {',
    '      float zmx = max(max(zl,zr),max(zu,zd));',
    '      if (zc < 560.0 && zmx - zc > 0.05*zc + 1.5 && zc - zmin < 0.02*zc) col = mix(col, col*0.26 + vec3(0.015, 0.0, 0.045), uOut);',
    '    } else if (zc - zmin < 2.5 && abs(L0) > max(0.3, 1.5e-6*zc*zc)) {',
    '      float zll = lz(uv-2.0*ox), zrr = lz(uv+2.0*ox), zuu = lz(uv+2.0*oy), zdd = lz(uv-2.0*oy);',
    '      float zlu = lz(uv-ox+oy), zru = lz(uv+ox+oy), zld = lz(uv-ox-oy), zrd = lz(uv+ox-oy);',
    '      float LL = zll+zc+zlu+zld-4.0*zl, LR = zc+zrr+zru+zrd-4.0*zr, LU = zlu+zru+zuu+zc-4.0*zu, LD = zld+zrd+zc+zdd-4.0*zd;',
    '      float e = 0.0;',
    '      if (L0 > 0.0) { if (L0 >= max(max(LL,LR),max(LU,LD))) e = smoothstep(0.35, 0.8, L0); }',
    '      else { if (L0 <= min(min(LL,LR),min(LU,LD))) e = 0.55*smoothstep(0.5, 1.2, -L0); }',
    '      col = mix(col, col*0.24 + vec3(0.015, 0.0, 0.045), e*uOut);',
    '    }',
    '  }',
    '  if (T > 0.001) {',
    '    col = hue(col, uTime*0.7*T + 0.6*T*sin(uTime*0.9));',
    '    float g = dot(col, vec3(0.3, 0.59, 0.11)); col = mix(vec3(g), col, 1.0 + 0.9*T);',
    '    col = mix(col, texture2D(tP, uv + vec2(0.0015, 0.001)*sin(uTime)).rgb, uGhost);',
    '    float vg = length(vUv - 0.5); col *= 1.0 - T*smoothstep(0.35 - 0.05*sin(uTime*1.1), 0.85, vg)*0.7;',
    '  }',
    '  gl_FragColor = vec4(col*uFade, 1.0);',
    '}',
  ].join('\n');
  function makePost() {
    try {
      post.on = false;
      if (!renderer || !(renderer.capabilities.isWebGL2 || renderer.extensions.has('WEBGL_depth_texture'))) return;
      ['rt', 'a', 'b'].forEach((k) => { if (post[k]) { post[k].dispose(); post[k] = null; } });
      const mkRT = (depth) => { const t = new THREE.WebGLRenderTarget(RW, RH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false }); if (depth) { t.depthTexture = new THREE.DepthTexture(RW, RH, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; } return t; };
      post.rt = mkRT(true); post.a = mkRT(false); post.b = mkRT(false);
      if (!post.mat) {
        post.mat = new THREE.ShaderMaterial({ vertexShader: POST_V, fragmentShader: POST_F, depthTest: false, depthWrite: false, uniforms: { tC: { value: null }, tD: { value: null }, tP: { value: null }, uPx: { value: new THREE.Vector2(1, 1) }, uNear: { value: 40 }, uFar: { value: 1600 }, uTrip: { value: 0 }, uTime: { value: 0 }, uOut: { value: 1 }, uGhost: { value: 0 }, uMode: { value: 0 }, uFade: { value: 1 } } });
        post.copy = new THREE.ShaderMaterial({ vertexShader: POST_V, fragmentShader: 'precision highp float; precision highp sampler2D; varying vec2 vUv; uniform sampler2D tC; void main(){ gl_FragColor = vec4(texture2D(tC, vUv).rgb, 1.0); }', depthTest: false, depthWrite: false, uniforms: { tC: { value: null } } });
        post.scene = new THREE.Scene(); post.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        post.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post.mat); post.quad.frustumCulled = false; post.scene.add(post.quad);
      }
      post.mat.uniforms.uPx.value.set(1 / RW, 1 / RH);
      post.on = true;
    } catch (e) { post.on = false; if (window.console) console.warn('nabewerking uit:', e); }
  }
  function renderPost(cam, mode, fade) {
    cam = cam || camera;
    const U = post.mat.uniforms, trip = Math.max(0, Math.min(1, S.trip || 0)) * 0.82, t = performance.now() / 1000;
    renderer.setRenderTarget(post.rt); renderer.render(scene, cam);
    U.tC.value = post.rt.texture; U.tD.value = post.rt.depthTexture; U.uNear.value = cam.near; U.uFar.value = cam.far; U.uMode.value = mode || 0; U.uFade.value = fade == null ? 1 : fade;
    U.uTrip.value = trip; U.uTime.value = t; U.uOut.value = R.outline ? 1 : 0; U.uGhost.value = 0.55 * trip;
    post.quad.material = post.mat;
    if (trip > 0.01) {
      const out = post.cur ? post.b : post.a, prev = post.cur ? post.a : post.b; U.tP.value = prev.texture;
      renderer.setRenderTarget(out); renderer.render(post.scene, post.cam);
      post.copy.uniforms.tC.value = out.texture; post.quad.material = post.copy;
      renderer.setRenderTarget(null); renderer.render(post.scene, post.cam); post.cur ^= 1;
    } else { U.tP.value = post.rt.texture; renderer.setRenderTarget(null); renderer.render(post.scene, post.cam); }
  }

  R.setCity = function (M) {
    const key = M.id;
    if (worldKey === key && world) return;
    if (world) { scene.remove(world.group); world.dispose && world.dispose(); }
    const t0 = performance.now();
    world = R.buildWorld(M); worldKey = key;
    scene.add(world.group);
    R.world = world;
    R.buildMs = Math.round(performance.now() - t0);
    R.afterCity && R.afterCity(M);
  };

  /* third-person: de camerahoek volgt de kijkrichting. Auto: de neus (met wat vertraging, dan zie je hem driften).
     Te voet: alleen als je beweegt draait de camera mee in de richting waarin je loopt; achteruit lopen (naar de camera toe) draait niet. */
  R.tpUpdate = function (dt) {
    if (R.camMode !== 'derde' || !ok || !S.p) return;
    const P = S.p, car = P.car;
    if (TP.init) {
      TP.init = false;
      TP.h = car ? car.ang : (P.fx || P.fy ? Math.atan2(P.fy, P.fx) : -Math.PI / 2); TP.d = -1;
    } else if (car) {
      if (car.sp > -14) TP.h += GT.angDiff(TP.h, car.ang) * Math.min(1, dt * 3.2);
    } else if (P.anim > 0) {
      const d = GT.angDiff(TP.h, Math.atan2(P.fy, P.fx));
      TP.h += GT.clamp(1.25 * Math.sin(d), -2, 2) * dt;
    }
    SY = -Math.cos(TP.h); CY = -Math.sin(TP.h); YAW = Math.atan2(SY, CY);
  };
  /* sprite-basis van de camera (rechts, omhoog, naar de kijker toe): billboards kijken zo naar elke camera */
  R.bb = [1, 0, 0, 0, Math.cos(PITCH), -Math.sin(PITCH), 0, Math.sin(PITCH), Math.cos(PITCH)];
  const setBB = (cam) => { const e = cam.matrixWorld.elements; R.bb = [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]]; };
  /* lucht voor de third-person-camera: verloop van dag naar nacht; de mist krijgt de kleur van de horizon */
  function tpSky(night, hr) {
    const key = Math.round(night * 24) * 100 + Math.round(hr * 2);
    if (TP.sky && TP.skyN === key) return;
    TP.skyN = key;
    if (!TP.sky) { const c = document.createElement('canvas'); c.width = 4; c.height = 96; TP.cv = c; TP.sky = new THREE.CanvasTexture(c); TP.sky.magFilter = THREE.NearestFilter; TP.sky.minFilter = THREE.NearestFilter; TP.sky.generateMipmaps = false; TP.fog = new THREE.Fog(0xffffff, 250, 640); }
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    let top = [84, 142, 226], hor = [206, 226, 244];
    const eve = hr > 17 && hr < 21 ? Math.sin(Math.PI * (hr - 17) / 4) : (hr > 5 && hr < 8 ? Math.sin(Math.PI * (hr - 5) / 3) : 0);
    top = mix(top, [120, 74, 150], eve * 0.8); hor = mix(hor, [248, 164, 104], eve * 0.85);
    top = mix(top, [8, 10, 34], night); hor = mix(hor, [34, 30, 66], night);
    const g = TP.cv.getContext('2d');
    for (let y = 0; y < 96; y++) {
      const t = y / 95, k = t < 0.42 ? t / 0.42 : 1;   // verloop tot de horizon, daaronder horizonkleur
      const c = mix(top, hor, Math.pow(k, 1.4));
      g.fillStyle = 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; g.fillRect(0, y, 4, 1);
    }
    TP.sky.needsUpdate = true; TP.fog.color.setRGB(hor[0] / 255, hor[1] / 255, hor[2] / 255);
  }
  let lastRT = 0;

  R.render = function () {
    if (!ok) return;
    const M = S.M; if (!M) return;
    R.setCity(M);
    if (title.on) { title.on = false; scene.fog = null; scene.background = title.bg; }
    const sh = S.shake;
    const nowT = performance.now(), rdt = Math.min(0.1, (nowT - lastRT) / 1000 || 0.016); lastRT = nowT;
    if (!TP.bg0) TP.bg0 = scene.background;
    if (R.camMode === 'derde') {
      // ---- third-person: camera achter en boven het personage/voertuig, kijkt vooruit ----
      const P = GT.ppos(), car = S.p.car, sp = car ? Math.abs(car.sp || 0) : 0, spk = Math.min(1, sp / 170);
      const fx = -SY, fz = -CY, ax = P.x, az = P.y, gy = R.groundH(M, ax, az);
      const cl = car ? (GT.CARS[car.type] || { l: 24 }).l : 0;
      const D = car ? 38 + cl * 1.1 + 34 * spk : 46, H = car ? 27 + cl * 0.25 + 8 * spk : 21, L = car ? 46 + 34 * spk : 30, Ht = car ? 4 : 5;
      // niet door gebouwen en boomkruinen heen kijken: loop de lijn achter het personage af en stop vlak voor het eerste massieve punt.
      // Is er te weinig ruimte (rug tegen een muur), dan schuift de camera niet in het lichaam maar omhoog: steeds meer van bovenaf (zoals de 'recht'-camera).
      const MG = 3, WT = GT.TL.WATER, sol = (x, z) => { const tx = Math.floor(x / 16), ty = Math.floor(z / 16); if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h) return true; const i = ty * M.w + tx; return M.solid[i] === 1 && M.tiles[i] !== WT; };   // water is niet massief: boven een meer (hovercraft) kijkt de camera gewoon over het water
      const clear = (x, z) => !sol(x, z) && !sol(x + MG, z) && !sol(x - MG, z) && !sol(x, z + MG) && !sol(x, z - MG);
      let d = 0; for (let t = 2; t <= D; t += 2) { if (!clear(ax - fx * t, az - fz * t)) break; d = t; }
      if (TP.d < 0 || d < TP.d) TP.d = d; else TP.d += (d - TP.d) * Math.min(1, rdt * 3);
      const lift = (D - TP.d) * (car ? 0.6 : 0.9), Lk = L * (0.45 + 0.55 * (TP.d / D));   // hoe meer de camera omhoog moet, hoe dichter het kijkpunt bij het personage (blijft in beeld)
      const sx = sh ? (Math.random() - 0.5) * sh * 0.6 : 0, sz = sh ? (Math.random() - 0.5) * sh * 0.6 : 0, sy = sh ? (Math.random() - 0.5) * sh * 0.4 : 0;
      const k = TP.d / D;
      eye.set(ax - fx * TP.d + sx, gy + H * (0.6 + 0.4 * k) + lift + sy, az - fz * TP.d + sz);
      look.set(ax + fx * Lk, gy + Ht, az + fz * Lk);
      camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(look); camera.updateMatrixWorld();
      R.cam = { x: ax + fx * 90, z: az + fz * 90 }; R.camTP = true;
      tgt.set(ax + fx * 100, 0, az + fz * 100);
      tpSky(GT.nightFactor(), S.t); scene.background = TP.sky; scene.fog = TP.fog;
    } else {
    R.camTP = false; if (scene.fog && !title.on) scene.fog = null; if (scene.background !== TP.bg0) scene.background = TP.bg0;
    // doelpunt van de camera (afgerond naar hele renderpixels, zodat de texturen niet 'zwemmen')
    let cx = S.cam.x + GT.view.w / 2 + (sh ? (Math.random() - 0.5) * sh : 0), cz = S.cam.y + GT.view.h / 2 + (sh ? (Math.random() - 0.5) * sh : 0);
    { // snap in schermassen (rechts = (CY,-SY), vooruit = (-SY,-CY))
      let u = cx * CY - cz * SY, v = -cx * SY - cz * CY;
      u = Math.round(u / UPP) * UPP; v = Math.round(v / (UPP / SIN)) * (UPP / SIN);
      cx = u * CY - v * SY; cz = -u * SY - v * CY;
    }
    tgt.set(cx, 0, cz);
    camera.position.set(cx + SY * R.dist * COS, R.dist * SIN, cz + CY * R.dist * COS);
    camera.up.set(0, 1, 0); camera.lookAt(tgt);
    camera.updateMatrixWorld();
    R.cam = { x: cx, z: cz };
    }
    setBB(camera);

    const toSun = lighting();
    // schaduwcamera meebewegen in stappen van 1 schaduwtexel (tegen flikkeren)
    tmp.normalize();
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tmp).normalize(), up = new THREE.Vector3().crossVectors(tmp, right).normalize();
    const st = tgt.clone().addScaledVector(new THREE.Vector3(-0.5, 0, -0.5).normalize(), 0); // iets naar de zon opschuiven
    st.x -= 40; st.z -= 50;
    const tr = st.dot(right), tu = st.dot(up), q = R.shadowTexel;
    st.addScaledVector(right, -(((tr % q) + q) % q)); st.addScaledVector(up, -(((tu % q) + q) % q));
    sun.position.copy(st).addScaledVector(tmp, 600);
    sun.target.position.copy(st); sun.target.updateMatrixWorld();

    const night = GT.nightFactor();
    // nachtelijke effecten
    const MT = R.materials();
    MT.lit.opacity = Math.min(1, night * 1.6);
    MT.pools.opacity = Math.min(0.55, night * 0.9);
    if (world.glowPts) world.glowPts.material.opacity = Math.min(0.8, night * 1.4);
    MT.sign.color.setScalar(0.62 + 0.38 * Math.min(1, night * 2));

    R.dyn && R.dyn.update(M, night);
    if (post.on) renderPost(); else renderer.render(scene, camera);
    // overlay (tekst, bubbels, markeringen)
    octx.clearRect(0, 0, RW, RH);
    R.dyn && R.dyn.overlay && R.dyn.overlay(octx);
  };

  /* ---------- titelscherm: laag vliegende vogelperspectief door de hoofdstraat van De Kets ---------- */
  const title = { on: false, cam: null, sky: null, bg: null, t: 0, road: null };
  function makeSky() {
    const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const bands = ['#3c2a78', '#5a3a8a', '#8a4a92', '#b8559a', '#e0687e', '#f08a66', '#f8b068', '#fbd078'];
    for (let i = 0; i < bands.length; i++) { g.fillStyle = bands[i]; g.fillRect(0, i * 9, 320, 10); }
    g.fillStyle = '#f4b27a'; g.fillRect(0, 70, 320, 110);                       // onder de horizon: mistkleur
    const rnd = GT.seeded(11);
    for (let i = 0; i < 34; i++) { const y = 6 + rnd() * 52, w = 18 + rnd() * 54, x = rnd() * 320; g.fillStyle = y > 34 ? '#e0687e' : '#6a3a90'; g.fillRect(x, y, w, 2 + rnd() * 2); g.fillStyle = 'rgba(255,214,150,.7)'; g.fillRect(x + 2, y + 2, w * 0.7, 1); }
    g.fillStyle = 'rgba(255,240,190,.25)'; g.beginPath(); g.arc(112, 62, 34, 0, 7); g.fill(); g.fillStyle = 'rgba(255,240,190,.4)'; g.beginPath(); g.arc(112, 62, 22, 0, 7); g.fill();
    g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(112, 62, 12, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
  }
  function findRoad(M) {
    const TL = GT.TL, sx = Math.floor(S.p.x / T), sy = Math.floor(S.p.y / T); let best = null;
    for (let ty = Math.max(1, sy - 8); ty < Math.min(M.h - 1, sy + 8); ty++) { let n = 0; for (let tx = Math.max(0, sx - 30); tx < Math.min(M.w, sx + 30); tx++) if (M.tiles[ty * M.w + tx] === TL.ROAD) n++; if (n >= 50) { if (!best) best = [ty, ty]; else if (ty === best[1] + 1) best[1] = ty; } }
    return best ? (best[0] + best[1] + 1) / 2 * T : S.p.y + 40;
  }
  R.renderTitle = function (dt) {
    if (!ok) return false;
    const M = S.M; if (!M || !S.p) return false;
    R.setCity(M);
    if (!title.cam) { title.cam = new THREE.PerspectiveCamera(62, RW / RH, 3, 1500); title.sky = makeSky(); }
    if (!title.on) { title.on = true; title.bg = scene.background; scene.background = title.sky; scene.fog = new THREE.Fog(0xffffff, 70, 520); scene.fog.color.setRGB(0.956, 0.698, 0.478); title.road = findRoad(M); title.t = 0; title.x0 = Math.min(M.pw - 100, Math.floor(S.p.x / T) * T + 560); }
    const cam = title.cam; cam.aspect = RW / RH; cam.updateProjectionMatrix();
    title.t += dt; const LEN = 22, t = title.t % LEN, loopT = title.t % LEN, x = title.x0 - 26 * t, rz = title.road;
    const fade = Math.min(1, loopT / 0.9, (LEN - loopT) / 0.9);
    const bob = Math.sin(title.t * 0.9) * 1.5, sway = Math.sin(title.t * 0.42) * 13;
    cam.position.set(x, 15 + bob + 2 * Math.sin(title.t * 0.37), rz + sway);
    cam.up.set(0.045 * Math.sin(title.t * 0.4), 1, 0).normalize();
    cam.lookAt(x - 120, 15 + bob - 12.5, rz + sway * 0.5 + 8 * Math.sin(title.t * 0.3)); cam.updateMatrixWorld(); setBB(cam);
    // het spel-personage en de bevolking volgen de camera (zodat er om ons heen leven is)
    S.p.x = x + 90; S.p.y = rz - 44; S.cam.x = x - 150 - GT.view.w / 2; S.cam.y = rz - GT.view.h / 2;
    R.cam = { x: x - 150, z: rz };
    tgt.set(x - 100, 0, rz);
    const toSun = lighting(); tmp.normalize();
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), tmp).normalize(), up = new THREE.Vector3().crossVectors(tmp, right).normalize();
    const st = tgt.clone(); st.x -= 40; st.z -= 50; const tr = st.dot(right), tu = st.dot(up), q = R.shadowTexel;
    st.addScaledVector(right, -(((tr % q) + q) % q)); st.addScaledVector(up, -(((tu % q) + q) % q));
    sun.position.copy(st).addScaledVector(tmp, 600); sun.target.position.copy(st); sun.target.updateMatrixWorld();
    const night = GT.nightFactor(), MT = R.materials();
    MT.lit.opacity = Math.min(1, night * 1.6); MT.pools.opacity = Math.min(0.55, night * 0.9); if (world.glowPts) world.glowPts.material.opacity = Math.min(0.8, night * 1.4); MT.sign.color.setScalar(0.62 + 0.38 * Math.min(1, night * 2));
    R.dyn && R.dyn.update(M, night);
    if (post.on) renderPost(cam, 1, fade); else renderer.render(scene, cam);
    octx.clearRect(0, 0, RW, RH);
    return true;
  };

  /* projectie van een wereldpunt naar renderpixels */
  const pv = new THREE.Vector3();
  R.project = function (x, y, z) {
    pv.set(x, y, z).project(camera);
    if (pv.z > 1 || pv.z < -1) return [-9999, -9999];   // achter de camera (third-person) of voorbij het zicht: buiten beeld
    return [(pv.x * 0.5 + 0.5) * RW, (-pv.y * 0.5 + 0.5) * RH];
  };
  R.camera = () => camera;
  R.scene = () => scene;
  R.renderer = () => renderer;
  R.active = () => ok;
})();
