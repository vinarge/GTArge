/* GTArge - Radio Arge.: staat standaard AAN in de auto. R = volgend nummer (i.p.v. van zender wisselen), T = radio uit/aan.
   Een mix van oude tracks (Vin Arge), nieuwe tracks (Arge.) en onuitgebrachte tracks die de speler als verborgen cassettebandje kan vinden.
   De muziek loopt met een zachte overgang (crossfade) in elkaar over en valt stil zodra je uit de auto stapt of pauzeert. */
(function () {
  const GT = window.GT, S = GT.S, A = GT.audio, T = 16, TL = GT.TL;
  const R = (GT.radio = { on: GT.store.get('radio', true), cur: null, queue: [], qi: 0, sig: '', cue: null, active: false, slot: 0, els: [], gains: [], tw: [], timers: [], advancing: false, lastId: null });
  const lin = (db) => Math.pow(10, db / 20);
  const unlocked = (t) => !t.unlock || !!(S.tracks && S.tracks[t.id]);
  const toast = (t, ms) => GT.ui && GT.ui.toast(t, ms);
  R.list = () => GT.TRACKS.filter((t) => unlocked(t) && !t.exclusive);   // exclusieve tracks zitten niet in de gewone rotatie
  const inDroom = () => !!(S.p && S.p.car && S.p.car.type === 'droom');
  R.byId = (id) => GT.TRACKS.find((t) => t.id === id);
  R.label = (t) => t.title + ' · ' + t.artist + (t.cat === 'onuitgebracht' ? ' [ONUITGEBRACHT]' : '');
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---- speellijst: willekeurig, maar de soorten wisselen elkaar af (oud, nieuw, onuitgebracht, ...) ---- */
  R.build = function () {
    const groups = {};
    R.list().forEach((t) => (groups[t.cat] = groups[t.cat] || []).push(t));
    Object.keys(groups).forEach((k) => shuffle(groups[k]));
    const cats = shuffle(Object.keys(groups)), q = [];
    let more = true;
    while (more) { more = false; cats.forEach((c) => { if (groups[c].length) { q.push(groups[c].shift().id); more = true; } }); }
    // het nummer dat nu speelt mag er niet meteen weer achteraan komen
    if (R.cur && q.length > 1 && q[0] === R.cur.id) q.push(q.shift());
    R.queue = q; R.qi = 0; R.sig = R.list().map((t) => t.id).join('|');
  };
  R.pick = function () {
    if (inDroom()) return R.byId('droomland');
    if (R.cue) { const t = R.byId(R.cue); R.cue = null; if (t && unlocked(t)) return t; }
    if (!R.queue.length || R.sig !== R.list().map((t) => t.id).join('|') || R.qi >= R.queue.length) R.build();
    let t = R.byId(R.queue[R.qi++]);
    if (R.cur && t && t.id === R.cur.id && R.queue.length > 1) t = R.byId(R.queue[R.qi++ % R.queue.length]);
    return t;
  };

  /* ---- spelers: twee audio-elementen voor de overgang ---- */
  R.ensure = function () {
    if (R.els.length) return true;
    A.init();
    for (let i = 0; i < 2; i++) {
      const el = new Audio(); el.preload = 'auto'; el.loop = false;
      let g = null;
      if (A.ctx && location.protocol !== 'file:') {
        try { const src = A.ctx.createMediaElementSource(el); g = A.ctx.createGain(); g.gain.value = 0; src.connect(g); g.connect(A.radioBus || A.music); } catch (e) { g = null; }
      }
      el.addEventListener('ended', () => { if (R.els[R.slot] === el && R.active) R.next(true); });
      R.els.push(el); R.gains.push(g); R.tw.push(null);
    }
    return true;
  };
  /* volume naar v (lineair) in secs seconden; zonder WebAudio via element.volume */
  R.vol = function (i, v, secs) {
    const g = R.gains[i], el = R.els[i];
    if (g && A.ctx) {
      const t = A.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(v, t + Math.max(0.02, secs));
    } else { R.bv[i] = v / 1.45; R.tw[i] = { from: el.volume, to: Math.min(1, R.bv[i] * Math.min(1, A.radioVol)), t: 0, d: Math.max(0.02, secs) }; }
  };
  R.start = function (track, fade) {
    if (!track || !R.ensure()) return;
    const old = R.slot, nw = R.els[old].src && !R.els[old].paused ? 1 - old : old;
    const el = R.els[nw];
    if (nw !== old) { R.vol(old, 0, fade); R.timers.push({ t: fade + 0.1, f: () => { if (R.slot !== old) R.els[old].pause(); } }); }
    if (track.exclusive && !(S.tracks && S.tracks[track.id])) {   // eerste keer gehoord: staat nu in je lijst
      S.tracks = S.tracks || {}; S.tracks[track.id] = true;
      GT.ui && GT.ui.banner && GT.ui.banner('ONUITGEBRACHT GEVONDEN', track.title + ' (' + track.artist + ')'); A.sfx('gold'); GT.save && GT.save();
    }
    el.src = track.file; el.currentTime = 0;
    const p = el.play(); if (p && p.catch) p.catch(() => { /* autoplay geblokkeerd: volgende gebaar probeert opnieuw */ });
    R.vol(nw, lin(track.gain || 0), fade);
    R.slot = nw; R.cur = track; R.advancing = false; R.lastId = track.id;
    toast('♪ RADIO ARGE. - ' + R.label(track), 3800);
    if (GT.ui && GT.ui.radioChanged) GT.ui.radioChanged();
  };
  R.next = function (auto) { R.start(R.pick(), auto ? 2.6 : 0.7); };
  R.enter = function () {
    if (!R.ensure()) return;
    const el = R.els[R.slot];
    if (R.cue || !R.cur || !el.src || R.cur.exclusive || inDroom()) { R.start(R.pick(), 0.8); return; }
    const p = el.play(); if (p && p.catch) p.catch(() => {});
    R.vol(R.slot, lin(R.cur.gain || 0), 0.7);
  };
  R.leave = function () {
    if (!R.els.length) return;
    const i = R.slot; R.vol(i, 0, 0.45);
    R.timers.push({ t: 0.6, f: () => { if (!R.active) R.els.forEach((e) => e.pause()); } });
  };

  /* ---- aan/uit en bediening ---- */
  R.toggle = function () {
    if (!(S.p && S.p.car)) return;   // de radio bedien je alleen vanuit een voertuig
    if (inDroom()) { toast('De radio van de Droomkever is vastgelast. Het is een kunstwerk, geen auto.', 2800); return; }
    R.on = !R.on; GT.store.set('radio', R.on);
    toast(R.on ? 'Radio Arge. aan' : 'Radio Arge. uit', 1800); A.sfx('select');
    if (GT.ui && GT.ui.radioChanged) GT.ui.radioChanged();
  };
  /* R-toets / RADIO-knop */
  R.press = function () {
    if (!(S.p && S.p.car)) { toast('Radio Arge. speelt in de auto. Stap in en druk op R voor het volgende nummer.', 2600); return; }
    if (inDroom()) { toast('Dit nummer draait alleen hier. Dat is het hele punt.', 2400); return; }
    A.init();
    if (!R.on) { R.on = true; GT.store.set('radio', true); return; }   // sync start het daarna zelf
    R.next(false);
  };
  /* radiovolume (0 - 150%, standaard 100%); onthoudt de stand */
  A.radioVol = Math.max(0, Math.min(1.5, +GT.store.get('radioVol', 1) || 0)); if (isNaN(A.radioVol)) A.radioVol = 1;
  R.volShow = 0; R.bv = [];
  R.setVol = function (v) {
    A.radioVol = Math.max(0, Math.min(1.5, Math.round(v * 20) / 20)); GT.store.set('radioVol', A.radioVol); R.volShow = 1.6;
    if (A.ctx && A.radioBus) A.radioBus.gain.setTargetAtTime(A.radioVol, A.ctx.currentTime, 0.04);
    R.els.forEach((el, i) => { if (!R.gains[i]) { R.tw[i] = null; el.volume = Math.max(0, Math.min(1, (R.bv[i] || 0) * Math.min(1, A.radioVol))); } });   // zonder WebAudio: alleen tot 100%
    const sl = document.getElementById('radioVol'), lb = document.getElementById('radioVolV');
    if (sl && +sl.value !== Math.round(A.radioVol * 100)) sl.value = Math.round(A.radioVol * 100); if (lb) lb.textContent = Math.round(A.radioVol * 100) + '%';
  };
  R.volStep = function (d) { A.init(); R.setVol(A.radioVol + d); };
  R.hud = function () { if (R.volShow > 0 && S.p && S.p.car) { const n = Math.round(A.radioVol * 10); return '♪ Volume ' + '▮'.repeat(Math.min(10, n)) + '▯'.repeat(Math.max(0, 10 - n)) + (n > 10 ? '+' : '') + ' ' + Math.round(A.radioVol * 100) + '%'; } return S.p && S.p.car ? (R.on || inDroom() ? (R.cur ? '♪ ' + R.cur.title + ' - ' + R.cur.artist : '♪ Radio Arge.') : '♪ radio uit (T)') : ''; };

  /* ---- elk beeld: start/stop op basis van de situatie ---- */
  R.tick = function (dt) {
    if (R.volShow > 0) R.volShow -= dt;
    const want = !!((R.on || inDroom()) && A.ctx && !A.muted && S.p && S.p.car && S.state === 'play');
    if (want && !R.active) { R.active = true; R.enter(); }
    else if (!want && R.active) { R.active = false; R.leave(); }
    for (let i = R.timers.length - 1; i >= 0; i--) { const o = R.timers[i]; o.t -= dt; if (o.t <= 0) { R.timers.splice(i, 1); o.f(); } }
    R.tw.forEach((w, i) => { if (!w) return; w.t += dt; const k = Math.min(1, w.t / w.d); R.els[i].volume = Math.max(0, Math.min(1, w.from + (w.to - w.from) * k)); if (k >= 1) R.tw[i] = null; });
    if (R.active && R.els.length && inDroom() !== !!(R.cur && R.cur.exclusive)) R.start(R.pick(), 1.0);
    if (R.active && R.els.length) {
      const el = R.els[R.slot];
      if (!R.advancing && el.duration && isFinite(el.duration) && el.duration - el.currentTime < 2.8) { R.advancing = true; R.next(true); }
    }
  };

  /* ---- onuitgebrachte tracks: verborgen cassettebandjes ---- */
  R.spot = function (M, anchor) {
    const ok = (tx, ty) => {
      if (tx < 1 || ty < 1 || tx >= M.w - 1 || ty >= M.h - 1) return false;
      const t = M.tiles[ty * M.w + tx]; if (t !== TL.GRASS && t !== TL.SAND) return false;
      return !GT.solidAt(M, tx * T + 8, ty * T + 8) && !GT.solidAt(M, tx * T + 2, ty * T + 2) && !GT.solidAt(M, tx * T + 14, ty * T + 14);
    };
    for (let r = 0; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (ok(anchor[0] + dx, anchor[1] + dy)) return { x: (anchor[0] + dx) * T + 8, y: (anchor[1] + dy) * T + 10 };
    }
    return null;
  };
  R.placeTapes = function (M, city) {
    GT.TRACKS.forEach((t) => {
      if (!t.unlock || t.unlock.city !== city || (S.tracks && S.tracks[t.id])) return;
      const p = R.spot(M, t.unlock.anchor);
      if (p) S.pickups.push({ x: p.x, y: p.y, kind: 'tape', tid: t.id, t: Math.random() * 6 });
    });
  };
  R.unlock = function (id) {
    const t = R.byId(id); if (!t) return;
    S.tracks = S.tracks || {}; S.tracks[id] = true; R.cue = id; R.sig = '';
    A.sfx('gold');
    GT.ui && GT.ui.banner && GT.ui.banner('ONUITGEBRACHT GEVONDEN', t.title + ' (' + t.artist + ')');
    toast('Cassette gevonden! "' + t.title + '" staat nu op Radio Arge. (' + GT.TRACKS.filter((x) => x.cat === 'onuitgebracht' && unlocked(x)).length + '/' + GT.TRACKS.filter((x) => x.cat === 'onuitgebracht').length + ' onuitgebracht)', 5200);
    if (R.active) R.start(R.pick(), 1.2); else toast('Stap in een auto: dan draait hij.', 3600);
    GT.save && GT.save();
  };

  /* ---- paneel in het pauzemenu ---- */
  R.panel = function () {
    const box = document.getElementById('radioList'); if (!box) return;
    box.textContent = '';
    const drive = !!(S.p && S.p.car);
    GT.TRACKS.forEach((t) => {
      const row = document.createElement('button'); row.className = 'trk ' + t.cat;
      if (unlocked(t)) {
        row.innerHTML = '<b></b><i></i><em></em>';
        row.children[0].textContent = (R.cur && R.cur.id === t.id ? '▶ ' : '♪ ') + t.title;
        row.children[1].textContent = t.artist; row.children[2].textContent = GT.TRACK_TAG[t.cat];
        if (t.exclusive) row.onclick = () => { A.sfx('select'); document.getElementById('radioNote').textContent = '"' + t.title + '" hoor je alleen in de Droomkever. Het staat nergens anders op.'; };
        else row.onclick = () => { R.cue = t.id; A.sfx('select'); document.getElementById('radioNote').textContent = '"' + t.title + '" start zodra je weer in de auto zit.'; };
      } else {
        row.classList.add('locked'); row.disabled = true;
        row.innerHTML = '<b></b><i></i><em></em>';
        row.children[0].textContent = '🔒 ??? ??? ???'; row.children[1].textContent = t.unlock ? t.unlock.hint : ''; row.children[2].textContent = GT.TRACK_TAG[t.cat];
      }
      if (!drive) { row.onclick = null; row.disabled = true; row.classList.add('ro'); }
      box.appendChild(row);
    });
    const un = GT.TRACKS.filter((x) => x.cat === 'onuitgebracht');
    document.getElementById('radioCount').textContent = 'Onuitgebracht gevonden: ' + un.filter(unlocked).length + ' / ' + un.length;
    const bo = document.getElementById('btnRadioOn'); bo.textContent = 'Radio: ' + (R.on ? 'aan' : 'uit'); bo.disabled = !drive;
    document.getElementById('radioNote').textContent = drive ? '' : 'De radio bedien je alleen vanuit een voertuig. Stap in en probeer het daar.';
  };
})();
