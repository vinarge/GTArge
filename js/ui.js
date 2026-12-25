/* GTArge - UI: HUD, dialogen, winkels, minigames, menu's */
(function () {
  'use strict';
  const GT = window.GT, S = GT.S, A = GT.audio, IN = GT.input;
  const $ = GT.$;
  const UI = (GT.ui = {});
  const show = (id) => $(id).classList.remove('hidden');
  const hide = (id) => $(id).classList.add('hidden');
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const touch = () => document.body.classList.contains('touch');

  /* ---------- toasts / banner ---------- */
  UI.toast = function (text, ms) {
    const box = $('toasts'), d = document.createElement('div');
    d.className = 'toast'; d.textContent = text; box.appendChild(d);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, ms || 2600);
  };
  let carNameT = 0;
  UI.carName = function (text) {
    const d = $('carName'); if (!d) return;
    d.textContent = text; d.classList.add('on'); clearTimeout(carNameT);
    carNameT = setTimeout(() => d.classList.remove('on'), 2600);
  };
  UI.banner = function (title, sub) {
    $('bannerT').textContent = title; $('bannerS').textContent = sub || '';
    show('banner'); setTimeout(() => hide('banner'), 3200);
  };
  UI.wanted = function () { A.sfx('bad'); UI.toast('GEZOCHT: niveau ' + S.wanted + (S.wanted >= 3 ? ' - ze komen met meer!' : ''), 2200); };
  UI.fade = function (mid) {
    const f = $('fade'); f.classList.add('on');
    setTimeout(() => { mid(); setTimeout(() => f.classList.remove('on'), 120); }, 480);
  };

  /* ---------- dialoog ---------- */
  let dlg = null;
  UI.dialog = function (lines, cb) {
    dlg = { lines, i: 0, pos: 0, cb, full: false };
    S.state = 'dialog'; S.prevAct = S.act;
    show('dlg'); renderDlg();
  };
  function renderDlg() {
    const l = dlg.lines[dlg.i], c = GT.CAST[l[0]];
    $('dlgName').textContent = c.name;
    const pc = $('dlgPort').getContext('2d'); pc.imageSmoothingEnabled = false; pc.clearRect(0, 0, 32, 32); pc.drawImage(GT.spr.portrait(c.port), 0, 0);
    dlg.pos = 0; dlg.full = false; dlg.text = l[1]; dlg.lastB = 0; dlg.pitch = c.pitch || 200 + ((c.name || '').length * 37) % 160;
    $('dlgText').textContent = '';
    $('dlg').classList.toggle('right', l[0] === 'ketser');
  }
  function advDlg() {
    if (!dlg) return;
    if (!dlg.full) { dlg.pos = dlg.text.length; dlg.full = true; $('dlgText').textContent = dlg.text; return; }
    dlg.i++; A.sfx('select');
    if (dlg.i >= dlg.lines.length) { const cb = dlg.cb; dlg = null; hide('dlg'); S.state = 'play'; cb && cb(); }
    else renderDlg();
  }

  /* ---------- game over schermen ---------- */
  let overCb = null, overReady = false;
  UI.over = function (kind, text, cb) {
    overCb = cb; overReady = false;
    $('over').className = kind; $('overTitle').textContent = kind === 'busted' ? 'AANGEHOUDEN' : 'KO!';
    $('overText').textContent = text; show('over');
    $('view').classList.toggle('gray', kind === 'busted');
    setTimeout(() => { overReady = true; $('overHint').style.opacity = 1; }, 1400); $('overHint').style.opacity = 0;
  };
  function endOver() {
    if (!overReady) return; overReady = false; hide('over'); $('view').classList.remove('gray');
    const cb = overCb; overCb = null; UI.fade(() => cb && cb());
  }

  /* ---------- radio ---------- */
  UI.radio = function () { GT.radio.press(); };
  UI.radioChanged = function () { last.rn = null; };

  /* ---------- winkels ---------- */
  function heal(n) { S.p.hp = Math.min(100, S.p.hp + n); }
  function fat(n) { S.stats.fat = GT.clamp(S.stats.fat + n, 0, 100); }
  function items(id) {
    const arr = [];
    const W = GT.WEAPONS, add = (t, d, price, go, ok) => arr.push({ t, d, price, go, ok });
    if (id === 'frietkot') {
      add('Vergeelde dürüm döner', '+25 HP, +2 vet', 8, () => { heal(25); fat(2); return 'Hij kijkt je aan. Niet terugkijken. Ahmet: "Drie weken oud. Dat is geen datum, dat is een kwaliteit."'; });
      add('Teringhete saus', '+10 HP, +1 vet', 3, () => { heal(10); fat(1); return 'Je mond brandt. Je ziel brandt mee. Ahmet: "Dat is de saus. Nee, ik heb geen melk."'; });
      add('Ondergezeken pizza', '+60 HP, +6 vet', 15, () => { heal(60); fat(6); return 'Hij is ondergezeken. Maar warm. Dat is meer dan je vader ooit was.'; });
      add('Over de datum B-merk cola', '+20 HP, +2 vet', 4, () => {
        heal(20); fat(2);
        if (Math.random() < 0.25) { S.p.hp = Math.max(1, S.p.hp - 14); return 'Over de datum. Je maag stemt tegen. Ahmet: "Dat is democratie."'; }
        return 'Het schuimt niet meer. Het zucht. Net als jij.';
      });
    } else if (id === 'home') {
      add('Slapen tot 08:00 (opslaan)', 'Herstelt je HP en slaat het spel op', 0, () => {
        S.t = 8; S.day++; S.p.hp = 100; const hot = S.wanted >= 2; if (!hot) { S.wanted = 0; S.heat = 0; }   // slapen helpt alleen tegen 1 ster; vanaf 2 sterren blijft de politie op je letten
        GT.save(); return hot ? 'Je slaapt als een roos. Mama maakt ontbijt. Buiten staat nog steeds de politie.' : 'Je slaapt als een roos. Mama maakt ontbijt.';
      });
      add('Mama\'s soep', '+50 HP (gratis)', 0, () => { heal(50); return 'Mama: "Je bent te mager. Eet nog wat. Ik kijk wel."'; });
    } else if (id === 'kapper') {
      add(S.hood ? 'Capuchon afdoen' : 'Capuchon opdoen', 'Gratis', 0, () => { S.hood = !S.hood; return S.hood ? 'Capuchon op. Mysterieus.' : 'Capuchon af. Daar is je kapsel!'; });
      [['short', 'Kort'], ['afro', 'Afro'], ['wild', 'Wild'], ['long', 'Lang'], ['bald', 'Kaal']].forEach((h) => add('Kapsel: ' + h[1], 'Zichtbaar zonder capuchon', 30, () => { S.hairStyle = h[0]; S.hood = false; return 'Karin: "Mooi geworden. Beter dan je gezicht. Dat is geen compliment."'; }, () => S.hairStyle !== h[0] || S.hood));
      GT.HAIRCOLS.forEach((c, i) => add('Haarkleur ' + ['zwart', 'bruin', 'grijs', 'blond', 'roze', 'blauw', 'rood', 'wit'][i], '', 30, () => { S.hairCol = c; S.hood = false; return 'Dat staat je. Niet goed. Wel stoer.'; }, () => S.hairCol !== c));
    } else if (id === 'gym') {
      add('Bankdrukken', '+8 spieren, -4 vet', 50, () => { S.stats.muscle = Math.min(100, S.stats.muscle + 8); fat(-4); return 'Trainer Tjeerd: "Nog één! Je vader zei dat ook. Toen ging hij weg."'; });
      add('Hardlopen', '-8 vet', 30, () => { fat(-8); return 'Je bent buiten adem. Zo voelt dus leven.'; });
      add('Eiwitshake', '+20 HP, +2 spieren', 20, () => { heal(20); S.stats.muscle = Math.min(100, S.stats.muscle + 2); return 'Smaakt naar krijt en ambitie. Meer krijt.'; });
    } else if (id === 'wapens') {
      [['pistol', 200, 30, 40], ['uzi', 500, 100, 80], ['shotgun', 700, 16, 60]].forEach((w) => {
        const have = S.wep[w[0]];
        if (!have) add(W[w[0]].n, 'Incl. ' + w[2] + ' kogels', w[1], () => { S.wep[w[0]] = 1; S.ammo[w[0]] = (S.ammo[w[0]] || 0) + w[2]; S.cur = w[0]; return 'Piet: "Niet tegen m\'n moeder zeggen."'; });
        else add('Munitie ' + W[w[0]].n + ' (+' + w[2] + ')', 'Je hebt er nu ' + (S.ammo[w[0]] || 0), w[3], () => { S.ammo[w[0]] = Math.min(W[w[0]].max, (S.ammo[w[0]] || 0) + w[2]); return 'Gevuld. Gebruik met mate. Of met buurman.'; });
      });
      if (S.wep.rpg) add('Raketten bazooka (+2)', 'Je hebt er nu ' + (S.ammo.rpg || 0), 250, () => { S.ammo.rpg = Math.min(W.rpg.max, (S.ammo.rpg || 0) + 2); return 'Piet: "Waar heb je die vandaan?! ...Ik wil het niet weten. Hier, twee. Niet in de winkel."'; });
      add('Kogelvrij vest', 'Pantser naar 100', 150, () => { S.p.armor = 100; return 'Piet: "Die zit als gegoten. Of niet. Teruggave kan niet. Doden ook niet."'; });
    } else if (id === 'crackschuur') {
      const IT = GT.extras.ITEMS;
      GT.extras.KEYS.forEach((k) => add(IT[k].n + ' (1x)', IT[k].d + ' - je hebt er ' + ((S.inv && S.inv[k]) || 0), IT[k].price, () => { S.inv = S.inv || {}; S.inv[k] = (S.inv[k] || 0) + 1; if (!(S.inv[S.item] > 0)) S.item = k; return IT[k].buy + ' (Gebruiken: U of de GEBRUIK-knop.)'; }));
      if (!S.wep.klapper) add('KLAPPERJONKO', 'Wapen. Blaast rook: wie het inademt wordt chill en valt in slaap. Agenten ook. Incl. 8 trekjes', 150, () => { S.wep.klapper = 1; S.ammo.klapper = (S.ammo.klapper || 0) + 8; S.cur = 'klapper'; return 'Menno: "Niet op je eigen mensen richten. Of wel. Dan heb je tenminste rust."'; });
      else add('Navulling klapperjonko (+8 trekjes)', 'Je hebt er nu ' + (S.ammo.klapper || 0), 75, () => { S.ammo.klapper = Math.min(GT.WEAPONS.klapper.max, (S.ammo.klapper || 0) + 8); return 'Menno: "Gevuld. Ademt u maar rustig. Niet u. Hij."'; });
    } else if (id === 'kleren') {
      GT.OUTFITS.forEach((o, i) => {
        if (S.owned[i]) add(o.n, S.outfit === i ? 'Aan' : 'Aantrekken', 0, () => { S.outfit = i; return 'Kees: "Dat staat. Echt waar. Ik meen het."'; }, () => S.outfit !== i);
        else add(o.n, 'Nieuw', o.price, () => { S.owned[i] = 1; S.outfit = i; return 'Kees: "Past als gegoten. Bijna."'; });
      });
    } else if (id === 'spray') {
      add('Politie-ontsnapper (jas overspuiten)', 'Zet je gezochtniveau op 0', 100, () => { GT.setWanted(0); S.heat = 0; S.peds = S.peds.filter((e) => e.kind !== 'cop' && e.kind !== 'me'); S.cars = S.cars.filter((c) => !(c.ai && c.ai.mode === 'chase')); return 'Sjaak: "Wie? Niemand heeft je hier gezien."'; }, () => S.wanted > 0);
    } else if (id === 'station') {
      Object.keys(GT.CITIES).forEach((k) => {
        if (k === S.city) return;
        if (S.unlocked[k]) add('Trein naar ' + GT.CITIES[k].name, 'Reistijd: precies zo lang als een fade', 20, () => { UI.closeShop(true); GT.travel(k, 'train'); return null; });
        else add(GT.CITIES[k].name + ' (nog niet bereikbaar)', 'Speel de verhaalmissies', 0, () => 'Nog niet bereikbaar.', () => false);
      });
    }
    return arr;
  }
  let shopId = null;
  UI.shop = function (id) {
    if (id === 'casino') { return UI.slots(); }
    shopId = id; S.state = 'shop'; show('shop'); drawShop(id === 'frietkot' && S.city === 'tilly' ? 'Ik ben de neef van Gekke Ahmet. Zelfde menu. Zelfde saus. Andere neef. Hij is ook gek, maar op een nettere manier. Wat mag het zijn?' : GT.SHOPS[id] ? GT.SHOPS[id].hello : 'Welkom thuis, schat.');
  };
  function drawShop(msg) {
    const id = shopId, info = GT.SHOPS[id] || { title: 'THUIS', who: 'mama' };
    $('shopTitle').textContent = id === 'frietkot' && S.city === 'tilly' ? 'DE NEEF VAN GEKKE AHMET' : info.title;
    const pc = $('shopPort').getContext('2d'); pc.imageSmoothingEnabled = false; pc.clearRect(0, 0, 32, 32); pc.drawImage(GT.spr.portrait(GT.CAST[info.who].port), 0, 0);
    $('shopMsg').textContent = msg;
    $('shopMoney').textContent = '$' + S.money;
    const box = $('shopItems'); box.innerHTML = '';
    items(id).forEach((it) => {
      const b = document.createElement('button');
      const ok = it.ok ? it.ok() : true;
      b.className = 'item' + (ok ? '' : ' off');
      b.innerHTML = '<span class="n">' + esc(it.t) + '</span><span class="d">' + esc(it.d || '') + '</span><span class="p">' + (it.price ? '$' + it.price : 'gratis') + '</span>';
      b.onclick = () => {
        if (!ok) return;
        if (S.money < it.price) { A.sfx('bad'); return drawShop('Te weinig geld. Kom terug als je rijker bent. Of crimineler.'); }
        S.money -= it.price; const r = it.go(); A.sfx(it.price ? 'cash' : 'ok');
        if (r !== null && S.state === 'shop') drawShop(r || 'Dank je wel!');
      };
      box.appendChild(b);
    });
  }
  UI.closeShop = function (silent) { if (S.state !== 'shop') return; hide('shop'); S.state = 'play'; shopId = null; };

  /* ---------- gokkast ---------- */
  const SYM = [['🍟', 30, 5], ['🍺', 25, 8], ['🥔', 20, 12], ['7️⃣', 15, 25], ['💰', 10, 60]];
  let bet = 10, spinning = false;
  UI.slots = function () {
    S.state = 'shop'; show('slots'); shopId = null; slotMsg('Croupier Cor: "Welkom bij Kansino. De bank wint altijd. Net als mijn ex."'); updSlots();
  };
  function slotMsg(t) { $('slotMsg').textContent = t; }
  function updSlots() { $('slotMoney').textContent = '$' + S.money; document.querySelectorAll('#slots .bet').forEach((b) => b.classList.toggle('sel', +b.dataset.bet === bet)); }
  function rollSym() { let r = Math.random() * 100, a = 0; for (const s of SYM) { a += s[1]; if (r < a) return s; } return SYM[0]; }
  function spin() {
    if (spinning) return;
    if (S.money < bet) { A.sfx('bad'); return slotMsg('Je hebt niet genoeg geld. De bank lacht.'); }
    S.money -= bet; spinning = true; updSlots();
    const reels = [$('r0'), $('r1'), $('r2')], res = [rollSym(), rollSym(), rollSym()];
    let n = 0;
    const iv = setInterval(() => {
      n++; A.sfx('slot');
      reels.forEach((r, i) => { r.textContent = n > 10 + i * 6 ? res[i][0] : GT.pick(SYM)[0]; });
      if (n > 22) {
        clearInterval(iv); spinning = false;
        let win = 0;
        if (res[0][0] === res[1][0] && res[1][0] === res[2][0]) win = bet * res[0][2];
        else if (res[0][0] === res[1][0] || res[1][0] === res[2][0] || res[0][0] === res[2][0]) win = Math.floor(bet * 0.5);
        if (win > bet) { S.money += win; A.sfx('win'); slotMsg('JACKPOT! +$' + win + '! Croupier Cor wordt bleek.'); }
        else if (win > 0) { S.money += win; A.sfx('cash'); slotMsg('Twee gelijk: je krijgt $' + win + ' terug. De bank zucht.'); }
        else { A.sfx('bad'); slotMsg(GT.pick(['Niks. Maar dat voelt wel bekend.', 'De bank wint. Altijd.', 'Pech! Dat was je kapsalon.', 'Net niet. Maar dat zegt de bank elke keer.'])); }
        updSlots();
      }
    }, 70);
  }

  /* ---------- rap battle ---------- */
  const LINES = [
    ['bitterbal', 'Ik ben Big Bitterbal: knapperig, heet en vet. Jij bent een ongelukje met een capuchon.'], ['ketser', 'Ik ben Ketser. Ik heb meer bars dan jij vrienden. Dat zijn er nul. Reken maar na.'],
    ['bitterbal', 'Jouw flow is een kapsalon: veel te veel, en niemand heeft erom gevraagd.'], ['ketser', 'Jouw flow is een wachtkamer. Vol mensen die hopen dat het snel voorbij is.'],
    ['bitterbal', 'Ga naar huis, jochie. Mama heeft soep gemaakt. En een briefje van je vader. Het is een afscheid.'], ['ketser', 'Mama zegt dat jij de saus bent. Goedkoop, overbodig, en je verbergt wat eronder zit.'],
    ['bitterbal', 'Mijn naam staat op een muur in Eindje. Die van jou op een lijst. Bij de gemeente.'], ['ketser', 'Mijn naam staat op niks. Ik zit onder je huid. Net als je eczeem.'],
  ];
  let rap = null;
  UI.rap = function (foe, cb) {
    S.state = 'shop'; show('rap');
    const cvs = $('rapCv'), ctx = cvs.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const beat = 0.58, notes = [], lanes = [0, 1, 2, 3];
    let tt = beat * 4;   // vier tellen intro, daarna vallen de noten precies op de maat
    for (let i = 0; i < 32; i++) { notes.push({ lane: GT.irand(0, 3), t: tt, hit: null }); tt += (i % 8 === 7) ? beat * 2 : beat * (Math.random() < 0.25 ? 0.5 : 1); }
    A.init(); A.beat(true, beat);
    rap = { cb, ctx, notes, start: performance.now(), hits: 0, miss: 0, combo: 0, hpP: 100, hpF: 100, over: false, raf: 0, flash: [0, 0, 0, 0], total: notes.length, line: 0, foe };
    $('rapTitle').textContent = 'RAP BATTLE: Ketser vs Big Bitterbal';
    const loop = () => { if (!rap) return; rapFrame(); if (rap) rap.raf = requestAnimationFrame(loop); };
    rap.raf = requestAnimationFrame(loop);
  };
  function rapHit(lane) {
    if (!rap || rap.over) return; const now = (performance.now() - rap.start) / 1000; rap.flash[lane] = 0.15;
    let best = null, bd = 0.2;
    rap.notes.forEach((n) => { if (n.hit === null && n.lane === lane && Math.abs(n.t - now) < bd) { bd = Math.abs(n.t - now); best = n; } });
    if (best) { best.hit = bd < 0.08 ? 2 : 1; rap.hits++; rap.combo++; rap.hpF = Math.max(0, rap.hpF - 100 / rap.total * 1.5); A.sfx('rapHit', { lane, perfect: bd < 0.08 }); rap.msg = bd < 0.08 ? 'PERFECT!' : 'GOED'; rap.msgT = 0.4; }
    else { rap.combo = 0; A.sfx('rapMiss'); rap.hpP = Math.max(0, rap.hpP - 3); }
  }
  function rapFrame() {
    const r = rap, c = r.ctx, now = (performance.now() - r.start) / 1000, W = 360, H = 200, hitY = 160, fall = 1.25;
    c.fillStyle = '#14101e'; c.fillRect(0, 0, W, H);
    for (let l = 0; l < 4; l++) { c.fillStyle = l % 2 ? '#1c1730' : '#221b38'; c.fillRect(60 + l * 60, 0, 60, H); }
    c.fillStyle = '#ffe13c'; c.fillRect(60, hitY, 240, 2);
    const col = ['#ff5a8a', '#5affc8', '#5ab8ff', '#ffe13c'];
    const arrow = (lane, y, a) => {
      c.globalAlpha = a; c.fillStyle = col[lane]; const x = 90 + lane * 60;
      c.beginPath();
      if (lane === 0) { c.moveTo(x - 12, y); c.lineTo(x + 8, y - 12); c.lineTo(x + 8, y + 12); }
      else if (lane === 1) { c.moveTo(x, y + 12); c.lineTo(x - 12, y - 8); c.lineTo(x + 12, y - 8); }
      else if (lane === 2) { c.moveTo(x, y - 12); c.lineTo(x - 12, y + 8); c.lineTo(x + 12, y + 8); }
      else { c.moveTo(x + 12, y); c.lineTo(x - 8, y - 12); c.lineTo(x - 8, y + 12); }
      c.fill(); c.globalAlpha = 1;
    };
    for (let l = 0; l < 4; l++) { arrow(l, hitY + 1, r.flash[l] > 0 ? 1 : 0.28); r.flash[l] = Math.max(0, r.flash[l] - 0.016); }
    r.notes.forEach((n) => {
      const y = hitY - (n.t - now) / fall * hitY;
      if (n.hit === null && now - n.t > 0.2) { n.hit = 0; r.miss++; r.combo = 0; r.hpP = Math.max(0, r.hpP - 100 / r.total * 1.3); }
      if (n.hit === null && y > -20 && y < H + 10) arrow(n.lane, y, 1);
      else if (n.hit > 0 && now - n.t < 0.25) { c.fillStyle = '#fff'; c.fillRect(90 + n.lane * 60 - 10, hitY - 6, 20, 12); }
    });
    // levensbalken
    const bar = (x, v, colr) => { c.fillStyle = '#000'; c.fillRect(x, 8, 100, 8); c.fillStyle = colr; c.fillRect(x + 1, 9, Math.max(0, v - 1), 6); };
    bar(8, r.hpP, '#5aff8a'); bar(252, r.hpF, '#ff5a5a');
    c.fillStyle = '#fff'; c.font = '10px "Jersey 15", sans-serif'; c.fillText('KETSER', 8, 28); c.fillText('BITTERBAL', 252, 28);
    c.font = '12px "Jersey 15", sans-serif'; c.fillStyle = '#ffe13c'; c.fillText('COMBO ' + r.combo, 140, 28);
    if (r.msgT > 0) { r.msgT -= 0.016; c.fillStyle = '#fff'; c.fillText(r.msg, 150, 140); }
    const li = Math.min(LINES.length - 1, Math.floor(Math.max(0, now - 1) / 3.6));
    const L = LINES[li]; $('rapLine').textContent = GT.CAST[L[0]].name + ': ' + L[1]; $('rapLine').className = L[0];
    if (now < 1.6) { c.fillStyle = '#fff'; c.font = '20px "Jersey 15", sans-serif'; c.fillText(now < 0.8 ? 'KLAAR?' : 'BEATS!', 135, 100); }
    const done = now > r.notes[r.notes.length - 1].t + 0.6 || r.hpP <= 0 || r.hpF <= 0;
    if (done) {
      r.over = true; cancelAnimationFrame(r.raf); A.beat(false);
      const ratio = r.hits / r.total, win = (ratio >= 0.6 && r.hpP > 0) || r.hpF <= 0;
      const cb = r.cb; rap = null;
      c.fillStyle = 'rgba(0,0,0,0.7)'; c.fillRect(0, 0, W, H); c.fillStyle = win ? '#5aff8a' : '#ff5a5a'; c.font = '22px "Jersey 15", sans-serif'; c.fillText(win ? 'GEWONNEN!' : 'VERLOREN', 100, 90);
      c.fillStyle = '#fff'; c.font = '12px "Jersey 15", sans-serif'; c.fillText(Math.round(ratio * 100) + '% geraakt (60% nodig)', 80, 115);
      setTimeout(() => { hide('rap'); S.state = 'play'; cb(win); }, 1900);
    }
  }
  window.addEventListener('keydown', (e) => {
    if (!rap) return;
    const m = { ArrowLeft: 0, KeyA: 0, ArrowDown: 1, KeyS: 1, ArrowUp: 2, KeyW: 2, ArrowRight: 3, KeyD: 3 };
    if (e.code in m) { rapHit(m[e.code]); e.preventDefault(); }
  }, true);

  /* ---------- einde, pauze, titel ---------- */
  UI.ending = function () {
    S.state = 'shop'; show('ending');
    $('endText').innerHTML = GT.ENDING.map((t, i) => (i === 0 ? '<h2>' + esc(t) + '</h2>' : '<p>' + esc(t) + '</p>')).join('') + '<p class="stat">Kills: ' + S.stats.kills + ' - Aangehouden: ' + S.stats.busted + ' - KO: ' + S.stats.wasted + ' - Geld: $' + S.money + '</p>';
  };
  const camLabel = () => 'Camera: ' + (GT.r3d && GT.r3d.camMode === 'schuin' ? 'schuin' : GT.r3d && GT.r3d.camMode === 'derde' ? 'third-person' : 'recht');
  function pause(on) {
    if (on) { S.state = 'paused'; show('pause'); $('btnCam').textContent = camLabel(); if (GT._fsLabel) GT._fsLabel(); $('btnSound').textContent = 'Geluid: ' + (A.muted ? 'uit' : 'aan'); }
    else { hide('pause'); S.state = 'play'; }
  }
  UI.title = function () {
    S.state = 'title'; show('title'); hide('hud'); $('btnContinue').style.display = GT.hasSave() ? '' : 'none';
    document.body.classList.remove('ingame'); A.quiet(); A.beat(false);
    // 3D: levende straat als achtergrond (laag vliegende camera); 2D: de oude getekende titelplaat
    const t3 = !!(GT.gfx3d && GT.r3d && GT.r3d.active());
    if (t3 && !S.p) { GT._demo = true; try { GT.newGame(); S.state = 'title'; S.t = 18.4; } catch (e) { /* */ } GT._demo = false; }
    if (t3 && S.p) S.t = 18.4;
    document.body.classList.toggle('t3d', t3 && !!S.p);
  };
  function startGame(cont) {
    A.init(); hide('title'); show('hud'); document.body.classList.add('ingame'); document.body.classList.remove('t3d');
    $('view').classList.remove('gray');
    if (cont) GT.loadGame(); else GT.newGame();
    S.state = 'play';
  }
  function drawTitleArt() {
    const cv = $('titleArt'), c = cv.getContext('2d'); cv.width = 320; cv.height = 180; c.imageSmoothingEnabled = false;
    const bands = ['#4a2a6a', '#7a3a7a', '#b04a7a', '#e8607a', '#f08a6a', '#f8b060', '#fbd870', '#fff2a0'];
    for (let i = 0; i < bands.length; i++) { c.fillStyle = bands[i]; c.fillRect(0, i * 12, 320, 14); }
    const rnd = GT.seeded(5);
    for (let i = 0; i < 40; i++) { c.fillStyle = rnd() > 0.5 ? '#5a2a7a' : '#d05a8a'; c.fillRect(rnd() * 320, 6 + rnd() * 60, 20 + rnd() * 50, 2 + rnd() * 2); }
    c.fillStyle = '#fff8d8'; c.beginPath(); c.arc(130, 96, 13, 0, 7); c.fill(); c.fillStyle = 'rgba(255,248,216,0.35)'; c.beginPath(); c.arc(130, 96, 24, 0, 7); c.fill();
    c.fillStyle = '#2a8f8f'; c.fillRect(0, 108, 320, 72);
    for (let i = 0; i < 120; i++) { c.fillStyle = rnd() > 0.5 ? '#fff8d8' : '#7ad0d0'; const y = 112 + rnd() * 66, spread = (y - 108) * 0.9; c.fillRect(130 + (rnd() - 0.5) * spread * 1.4, y, 2 + rnd() * 5, 1); }
    c.fillStyle = '#e8a878'; c.beginPath(); c.moveTo(0, 108); c.lineTo(210, 108); c.lineTo(250, 116); c.lineTo(320, 112); c.lineTo(320, 118); c.lineTo(0, 118); c.fill();
    for (let i = 0; i < 28; i++) { const x = i * 11 + rnd() * 6, h = 8 + rnd() * 16; c.fillStyle = i % 4 ? '#3a2a4a' : '#4a2a3a'; c.fillRect(x, 104 - h, 8 + rnd() * 4, h + 4); if (i % 3 === 0) { c.fillStyle = '#2a6a3a'; c.fillRect(x + 2, 96 - h, 6, 4); } }
    c.fillStyle = '#4a3020'; c.fillRect(0, 150, 90, 5); for (let i = 0; i < 8; i++) c.fillRect(i * 12 + 2, 150, 4, 14);
    c.fillStyle = '#1a0f26'; for (let i = 0; i < 8; i++) c.fillRect(20 + i * 30 + rnd() * 10, 18 + rnd() * 40, 3, 1);
  }

  /* ---------- HUD ---------- */
  const last = {};
  function set(id, key, val, fn) { if (last[key] !== val) { last[key] = val; fn($(id), val); } }
  UI.tick = function (dt) {
    // dialoog
    if (dlg) {
      if (!dlg.full) { dlg.pos = Math.min(dlg.text.length, dlg.pos + dt * 55); $('dlgText').textContent = dlg.text.slice(0, Math.floor(dlg.pos)); if (dlg.pos >= dlg.text.length) dlg.full = true; const n = Math.floor(dlg.pos); if (n - (dlg.lastB || 0) >= 3 && !dlg.full) { dlg.lastB = n; if (/[a-zA-Z]/.test(dlg.text[n - 1] || '')) A.blip(dlg.pitch); } }
      if (IN.hit('act') || IN.hit('atk')) advDlg();
    }
    if (S.state === 'over' && (IN.hit('act') || IN.hit('atk'))) endOver();
    if (IN.hit('pause')) {
      if (S.state === 'play') pause(true);
      else if (S.state === 'paused') pause(false);
      else if (S.state === 'shop' && shopId !== undefined) { UI.closeShop(); hide('slots'); }
    }
    // audio volgt de situatie
    if (A.ctx) { if (S.state !== 'play' || !(S.p && S.p.car)) A.setEngine(false); if (S.state !== 'play') A.setSiren(false); }
    if (A.update) A.update(dt);
    if (IN.hit('radiotog') && S.state === 'play' && S.p && S.p.car) GT.radio.toggle();
    if (S.state === 'play' && S.p && S.p.car) { if (IN.hit('volup')) GT.radio.volStep(0.1); if (IN.hit('voldn')) GT.radio.volStep(-0.1); }
    GT.radio.tick(dt);
    if (!S.p || S.state === 'title') { IN.endFrame(); return; }
    const p = S.p;
    set('hpBar', 'hp', Math.round(p.hp), (e, v) => (e.style.width = Math.max(0, v) + '%'));
    set('arBar', 'ar', Math.round(p.armor), (e, v) => { e.style.width = v + '%'; e.parentNode.style.display = v > 0 ? '' : 'none'; });
    { const fc = p.car && p.car.type === 'droom' ? p.car : null, fb = $('fuBox');
      if (fb) { fb.style.display = fc ? '' : 'none'; if (fc) { $('fuBar').style.width = Math.max(0, Math.round(fc.fuel == null ? 100 : fc.fuel)) + '%'; fb.classList.toggle('lock', !!fc.fuelLock); fb.classList.toggle('low', fc.fuel != null && fc.fuel < 22); } } }
    set('money', 'mo', S.money, (e, v) => (e.textContent = '$' + v));
    set('clock', 'cl', GT.clockText(), (e, v) => (e.textContent = v));
    set('stars', 'st', S.wanted, (e, v) => { e.innerHTML = [1, 2, 3, 4, 5].map((n) => '<i class="' + (n <= v ? 'on' : '') + '"><svg viewBox="0 0 24 24" width="1em" height="1em"><polygon points="12,2.4 14.9,8.9 22,9.5 16.6,14.2 18.3,21.2 12,17.5 5.7,21.2 7.4,14.2 2,9.5 9.1,8.9"/></svg></i>').join(''); document.body.classList.toggle('wanted', v > 0); });
    const w = S.cur, ammo = w === 'fist' || (GT.WEAPONS[w] && GT.WEAPONS[w].melee) ? '' : S.ammo[w] || 0;
    set('wepImg', 'w', w, (e, v) => (e.src = GT.icons[v === 'fist' ? 'fist' : v]));
    set('wepAmmo', 'wa', ammo, (e, v) => (e.textContent = v === '' ? '∞' : v));
    const ex = GT.extras, itemTxt = ex.total() > 0 && S.inv[S.item] > 0 ? S.item + ':' + S.inv[S.item] : (ex.total() > 0 ? ex.avail()[0] + ':' + S.inv[ex.avail()[0]] : '');
    set('itemChip', 'ic', itemTxt, (e, v) => { e.style.display = v ? '' : 'none'; if (v) { const k = v.split(':')[0]; e.textContent = (touch() ? '' : '[U] ') + ex.ITEMS[k].n + ' x' + v.split(':')[1]; } });
    document.body.classList.toggle('hasitem', ex.total() > 0);
    if (!GT.gfx3d) ex.css2d(); else if (ex._css) { const v = $('view'); if (v) v.style.filter = ''; ex._css = false; }
    set('radioName', 'rn', GT.radio.hud(), (e, v) => (e.textContent = v));
    S.objT = (S.objT || 0) - dt;
    if (S.objT <= 0) { S.objT = 0.2; set('objective', 'ob', GT.missions.objective(), (e, v) => { e.textContent = v; e.style.display = v ? '' : 'none'; }); }
    { /* aanraakknoppen: per situatie alleen wat nu zin heeft (lopen / rijden / motor / vlammenwerper-auto) */
      const cr = S.p && S.p.car, mode = cr ? 'car' + (cr.type === 'bike' ? ' moto' : cr.type === 'droom' ? ' flame' : '') : 'foot';
      if (mode !== last.mode) {
        last.mode = mode; const cl = document.body.classList; ['m-foot', 'm-car', 'm-moto', 'm-flame'].forEach((c) => cl.remove(c)); mode.split(' ').forEach((m) => cl.add('m-' + m));
        const lab = (b, t) => { const e = document.querySelector('#btns [data-btn="' + b + '"]'); if (e) e.innerHTML = t; };
        lab('atk', cr ? 'REM' : 'SLA'); last.al = null; lab('jump', cr ? 'WHEELIE' : 'SPRING'); lab('wpn', cr ? '&#128293;<br>VUUR' : 'WAPEN');
      }
    }
    { const al = S.promptBtn || (S.p && S.p.car ? 'UIT' : 'ACTIE'); if (al !== last.al) { last.al = al; const eb = document.querySelector('#btns [data-btn="act"]'); if (eb) eb.innerHTML = al; } }
    set('prompt', 'pr', (touch() ? 't' : 'd') + (S.promptBtn || '') + '|' + S.prompt, (e, val) => {
      // '{K}' = de toets (E) op een computer of de naam van de actieknop op een telefoon: 'Druk op E om aan te koppelen'
      const v = val.slice(val.indexOf('|') + 1);
      e.textContent = !v ? '' : v.indexOf('{K}') >= 0 ? v.replace('{K}', touch() ? (S.promptBtn || 'ACTIE') : 'E') : (touch() ? '▶ ' : '[E] ') + v;
      e.style.display = v ? '' : 'none'; document.body.classList.toggle('canact', !!v);
    });
    set('bust', 'bu', Math.round(S.bust * 20), (e, v) => { e.style.display = v > 0 ? '' : 'none'; e.firstChild.style.width = v * 5 + '%'; });
    set('cityName', 'ci', S.M ? S.M.name : '', (e, v) => (e.textContent = v));
    IN.endFrame();
  };

  UI.init = function () {
    drawTitleArt();
    $('itemChip').onclick = () => GT.extras.cycle(true);
    $('btnNew').onclick = () => { if (GT.hasSave() && !confirm('Een nieuw spel overschrijft je opgeslagen spel. Doorgaan?')) return; GT.store.del('save'); startGame(false); };
    $('btnContinue').onclick = () => startGame(true);
    const helpTab = (t) => { document.querySelectorAll('#help .tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === t)); document.querySelectorAll('#help .tabp').forEach((p) => p.classList.toggle('on', p.dataset.tab === t)); };
    document.querySelectorAll('#help .tab').forEach((b) => (b.onclick = () => helpTab(b.dataset.tab)));
    const openHelp = () => { helpTab(touch() ? 'phone' : (S.p && S.p.car ? 'car' : 'foot')); show('help'); };
    $('btnHelp').onclick = openHelp;
    $('btnHelpClose').onclick = () => hide('help');
    $('btnSound0').onclick = () => { A.init(); A.setMuted(!A.muted); $('btnSound0').textContent = 'Geluid: ' + (A.muted ? 'uit' : 'aan'); };
    $('btnSound0').textContent = 'Geluid: ' + (A.muted ? 'uit' : 'aan');
    $('btnResume').onclick = () => pause(false);
    $('btnSave').onclick = () => { GT.save(); UI.toast('Spel opgeslagen.', 1500); };
    $('btnSound').onclick = () => { A.setMuted(!A.muted); $('btnSound').textContent = 'Geluid: ' + (A.muted ? 'uit' : 'aan'); };
    $('btnHelp2').onclick = openHelp;
    $('btnCam').onclick = () => { if (GT.r3d && GT.r3d.setCam) { GT.r3d.setCam(GT.r3d.camMode === 'recht' ? 'schuin' : GT.r3d.camMode === 'schuin' ? 'derde' : 'recht'); $('btnCam').textContent = camLabel(); } };
    $('btnRadio').onclick = () => { GT.radio.panel(); show('radioPanel'); };
    $('btnRadioOn').onclick = () => { if (!(S.p && S.p.car)) return; GT.radio.toggle(); GT.radio.panel(); };
    $('btnRadioClose').onclick = () => hide('radioPanel');
    $('rvUp').addEventListener('pointerdown', (e) => { GT.radio.volStep(0.1); e.preventDefault(); e.stopPropagation(); });
    $('rvDn').addEventListener('pointerdown', (e) => { GT.radio.volStep(-0.1); e.preventDefault(); e.stopPropagation(); });
    $('radioVol').addEventListener('input', (e) => { A.init(); GT.radio.setVol(+e.target.value / 100); });
    $('radioVol').value = Math.round(A.radioVol * 100); $('radioVolV').textContent = Math.round(A.radioVol * 100) + '%';
    $('btnQuit').onclick = () => { GT.save(); hide('pause'); UI.title(); };
    $('shopClose').onclick = () => UI.closeShop();
    $('slotClose').onclick = () => { if (spinning) return; hide('slots'); S.state = 'play'; };
    $('slotSpin').onclick = spin;
    document.querySelectorAll('#slots .bet').forEach((b) => (b.onclick = () => { bet = +b.dataset.bet; updSlots(); }));
    $('dlg').addEventListener('pointerdown', (e) => { advDlg(); e.preventDefault(); });
    $('over').addEventListener('pointerdown', endOver);
    document.querySelectorAll('#rapPad [data-lane]').forEach((b) => b.addEventListener('pointerdown', (e) => { rapHit(+b.dataset.lane); e.preventDefault(); }));
    $('endClose').onclick = () => { hide('ending'); S.state = 'play'; };
    $('btnPauseT').addEventListener('pointerdown', (e) => { A.init(); IN.tap('pause'); e.preventDefault(); });
    { /* volledig scherm: alleen via het pauzemenu (niet meer naast de pauzeknop, waar je er per ongeluk op tikte). De melding 'sleep vanaf de bovenkant...' komt van de browser zelf en is niet te verbergen of in te korten. */
      const d = document.documentElement, can = !!(d.requestFullscreen && document.fullscreenEnabled !== false);
      document.body.classList.toggle('canfs', can);
      const fsLabel = () => 'Volledig scherm: ' + (document.fullscreenElement ? 'aan' : 'uit');
      GT._fsLabel = () => { $('btnFullM').textContent = fsLabel(); };
      $('btnFullM').onclick = () => {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else d.requestFullscreen({ navigationUI: 'hide' }).then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* */ } }).catch(() => {});
      };
      document.addEventListener('fullscreenchange', GT._fsLabel);
    }
    UI.title();
  };
})();
