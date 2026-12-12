/* GTArge - 3D-renderer: tekent de spelwereld in 3D op lage resolutie en schaalt hem pixelated op.
   Het spel zelf (botsingen, missies, AI) blijft 2D; hier wordt alleen de weergave anders. */
(function () {
  'use strict';
  const GT = window.GT, THREE = window.THREE, T = 16, S = GT.S;
  const R = (GT.r3d = GT.r3d || {});

  const PITCH = 52 * Math.PI / 180, FOV = 26, UPP = 0.5; // UPP = wereld-eenheden per renderpixel (midden van het scherm)
  const SIN = Math.sin(PITCH), COS = Math.cos(PITCH);
  let renderer = null, scene, camera, sun, hemi, cv3 = null, ov = null, octx = null, wrap = null;
  let world = null, worldKey = null, RW = 640, RH = 360, K = 2, ok = false, qual = 1;
  const tgt = new THREE.Vector3(), tmp = new THREE.Vector3();
  R.size = () => ({ w: RW, h: RH });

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
    GT.view.w = RW * UPP; GT.view.h = RH * UPP / SIN;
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

  R.render = function () {
    if (!ok) return;
    const M = S.M; if (!M) return;
    R.setCity(M);
    const sh = S.shake;
    // doelpunt van de camera (afgerond naar hele renderpixels, zodat de texturen niet 'zwemmen')
    let cx = S.cam.x + GT.view.w / 2 + (sh ? (Math.random() - 0.5) * sh : 0), cz = S.cam.y + GT.view.h / 2 + (sh ? (Math.random() - 0.5) * sh : 0);
    cx = Math.round(cx / UPP) * UPP; cz = Math.round(cz / (UPP / SIN)) * (UPP / SIN);
    tgt.set(cx, 0, cz);
    camera.position.set(cx, R.dist * SIN, cz + R.dist * COS);
    camera.lookAt(tgt);
    camera.updateMatrixWorld();
    R.cam = { x: cx, z: cz };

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
    renderer.render(scene, camera);
    // overlay (tekst, bubbels, markeringen)
    octx.clearRect(0, 0, RW, RH);
    R.dyn && R.dyn.overlay && R.dyn.overlay(octx);
  };

  /* projectie van een wereldpunt naar renderpixels */
  const pv = new THREE.Vector3();
  R.project = function (x, y, z) {
    pv.set(x, y, z).project(camera);
    return [(pv.x * 0.5 + 0.5) * RW, (-pv.y * 0.5 + 0.5) * RH];
  };
  R.camera = () => camera;
  R.scene = () => scene;
  R.renderer = () => renderer;
  R.active = () => ok;
})();
