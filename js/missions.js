/* GTArge - missie-runtime */
(function () {
  'use strict';
  const GT = window.GT, S = GT.S, A = GT.audio;
  const MS = (GT.missions = {});
  const toast = (t, ms) => GT.ui.toast(t, ms);

  const cur = () => (S.mission ? S.mission.m.steps[S.mission.i] : null);
  const stepCity = (st) => st.city || S.mission.m.city;
  const poiPos = (name, off) => { const o = S.M.pois[name]; return o ? { x: o.x + (off ? off[0] : 0), y: o.y + (off ? off[1] : 0) } : { x: S.p.x, y: S.p.y }; };

  MS.start = function (m) {
    GT.ui.dialog(m.intro, () => {
      S.mission = { m, i: 0, n: 0, hits: 0, car: null, t: 0, ramCd: 0, ents: [] };
      A.sfx('ok');
      toast('MISSIE: ' + m.title, 2600);
      begin();
    });
  };

  function begin() {
    const st = cur(); if (!st) return;
    const ms = S.mission; ms.n = 0; ms.hits = 0; ms.t = 0;
    if (stepCity(st) !== S.city) return; // pas starten als je in de goede stad bent
    const M = S.M;
    switch (st.t) {
      case 'kill': {
        const o = poiPos(st.at);
        for (let i = 0; i < st.n; i++) {
          const sp = GT.findSpot(M, o.x, o.y, st.who === 'security' ? 70 : 34, { walk: true });
          const e = GT.spawnPed(st.who, sp.x, sp.y, { state: 'guard', hostile: true, mission: true, noCrime: st.who === 'thug', weapon: st.who === 'security' ? 'pistol' : null });
          ms.ents.push(e);
        }
        if (st.boss) {   // de baas van de hangjongeren: Berookte Edwin, met zijn klapperjonko
          const sp = GT.findSpot(M, o.x, o.y, 22, { walk: true });
          const e = GT.spawnPed('thug', sp.x, sp.y, { state: 'guard', hostile: true, mission: true, noCrime: true, weapon: 'klapper', look: GT.CAST[st.boss].look });
          e.boss = st.boss; e.hp = e.maxHp = 70; e.spd = 24; e.story = st.boss; e.drop = 'klapper';
          ms.ents.push(e);
        }
        break;
      }
      case 'ram': {
        const o = poiPos(st.at);
        const c = GT.spawnTraffic(o.x, o.y, { type: st.car, mode: 'flee', mission: true });
        if (c) { c.mission = true; ms.car = c; c.hp = c.maxHp = 400; }
        break;
      }
      case 'getcar': {
        const o = poiPos(st.at, st.off), sp = GT.findSpot(M, o.x, o.y, 24, { walk: true });
        const c = GT.spawnCar(st.car, undefined, sp.x, sp.y, Math.PI / 2, { parked: true, mission: true, free: true });
        ms.car = c; if (st.car === 'sport') c.col = '#f5a623';
        if (st.junk) { // verhaal-junk zit naast het busje
          const js = GT.findSpot(M, sp.x - 22, sp.y + 6, 10, { walk: true });
          ms.junk = GT.extras.spawnJunk(js.x, js.y, true, GT.CAST[st.junk].look); ms.junk.mission = true; ms.junk.story = st.junk; ms.junk.dir = 'd'; ms.ents.push(ms.junk);
        }
        break;
      }
      case 'tow': {   // een kapot voertuig dat achter de tractor moet
        const o = poiPos(st.at, st.off), sp = GT.findSpot(M, o.x, o.y, 26, { walk: true });
        const c = GT.spawnCar(st.car, '#9a9788', sp.x, sp.y, Math.PI / 2 + 0.25, { parked: true, mission: true, free: true });
        c.name = st.name || null; ms.tow = c; ms.towHooked = false;
        break;
      }
      case 'towdrop':
        if (!ms.tow || ms.tow.rm || !S.cars.includes(ms.tow)) { ms.i--; return begin(); }   // het voertuig is weg (stad verlaten): opnieuw aanhaken
        break;
      case 'collect': {
        for (let i = 0; i < st.n; i++) {
          let sp = null;
          for (let k = 0; k < 40; k++) {
            const x = 80 + Math.random() * (M.pw - 160), y = 80 + Math.random() * (M.ph - 160);
            const q = GT.findSpot(M, x, y, 30, { walk: true });
            const tx = Math.floor(q.x / 16), ty = Math.floor(q.y / 16);
            if (!GT.solidAt(M, q.x, q.y) && M.tiles[ty * M.w + tx] !== GT.TL.ROAD && Math.hypot(q.x - S.p.x, q.y - S.p.y) > 160 && !S.pickups.some((p) => Math.hypot(p.x - q.x, p.y - q.y) < 120)) { sp = q; break; }
          }
          if (sp) S.pickups.push({ x: sp.x, y: sp.y, kind: 'hoed', t: Math.random() * 5 });
        }
        break;
      }
      case 'escape': if (st.level && S.wanted < st.level) { GT.setWanted(st.level); GT.ui.wanted(); } break;
      case 'wanted': GT.setWanted(st.level); GT.ui.wanted(); next(); break;
      case 'rap': GT.ui.rap(st.foe, (win) => { if (win) { A.sfx('win'); next(); } else { toast('Verloren! Praat opnieuw met Big Bitterbal om het nog eens te proberen.', 4000); S.mission = null; } }); break;
      default: break;
    }
  }
  function next() {
    const ms = S.mission; if (!ms) return;
    ms.i++; A.sfx('ok');
    if (ms.i >= ms.m.steps.length) return complete();
    begin();
  }
  function complete() {
    const m = S.mission.m, tw = S.mission.tow;
    GT.ui.dialog(m.outro, () => {
      if (tw) tw.mission = false;
      S.mission = null;
      GT.addMoney(m.reward, true);
      S.mIdx++;
      GT.ui.banner('MISSIE GESLAAGD', m.title + '  +$' + m.reward);
      A.sfx('win');
      if (m.unlock && !S.unlocked[m.unlock]) { S.unlocked[m.unlock] = true; setTimeout(() => toast('Nieuwe stad ontgrendeld: ' + GT.CITIES[m.unlock].name + '! Via het station of de snelweg.', 5500), 2600); }
      if (m.finale) { S.finished = true; setTimeout(() => GT.ui.ending(), 3200); }
      GT.save();
    });
  }
  MS.fail = function (msg) {
    if (!S.mission) return;
    const ms = S.mission;
    ms.ents.forEach((e) => { if (!e.dead) e.rm = true; });
    if (ms.car) ms.car.mission = false;
    if (ms.tow) ms.tow.mission = false;
    S.mission = null;
    setTimeout(() => { toast('MISSIE MISLUKT: ' + msg, 4500); }, 300);
  };
  MS.onCity = function () { if (S.mission && stepCity(cur()) === S.city) begin(); };
  MS.onKill = function (e) { if (S.mission && cur() && cur().t === 'kill') { S.mission.n++; } };
  MS.onCollect = function () {
    if (S.mission && cur() && cur().t === 'collect') { S.mission.n++; toast('Hoed ' + S.mission.n + '/' + cur().n, 1200); }
  };
  MS.onEnterCar = function () {};
  /* garagebox-stap: mag de missie-auto erin? en melden dat hij erin staat */
  MS.wantsGarage = function (c) { const st = cur(); return !!(S.mission && st && st.t === 'garage' && S.mission.car === c && stepCity(st) === S.city); };
  MS.onGarage = function (c) { if (MS.wantsGarage(c)) { S.mission.garaged = true; c.mission = false; return true; } return false; };
  MS.onCarLost = function (c) {
    if (!S.mission) return;
    if (S.mission.tow && c === S.mission.tow) return MS.fail('De kapotte camper is totaal vernield!');
    if (c === S.mission.car) { if (cur() && cur().t === 'ram') return MS.fail('Het busje is totaal vernield!'); MS.fail('De missie-auto is vernield!'); }
  };
  MS.onRam = function (o, rel) {
    const ms = S.mission, st = cur();
    if (!ms || !st || st.t !== 'ram' || o !== ms.car || ms.ramCd > 0 || rel < 45) return;
    ms.hits++; ms.ramCd = 0.9; A.sfx('boom');
    toast('BENG! (' + ms.hits + '/' + st.n + ')', 900);
    if (ms.hits >= st.n) {
      o.ai = null; o.sp = 0; o.driver = null; o.mission = false;
      const e = GT.spawnPed('civ', o.x + 14, o.y + 8, { look: GT.CAST.piet.look });
      e.state = 'flee'; e.t = 6; e.fx = S.p.x; e.fy = S.p.y;
      next();
    } else { o.sp *= 0.3; }
  };

  MS.update = function (dt) {
    const ms = S.mission; if (!ms) return;
    const st = cur(); if (!st) return;
    ms.ramCd = Math.max(0, ms.ramCd - dt); ms.t += dt;
    if (stepCity(st) !== S.city) return;
    const P = GT.ppos();
    switch (st.t) {
      case 'goto': {
        const o = poiPos(st.at);
        const inCar = !!S.p.car && (!ms.car || S.p.car === ms.car);
        if (Math.hypot(P.x - o.x, P.y - o.y) < (st.r || 30) && (!st.needCar || inCar)) next();
        break;
      }
      case 'kill': if (ms.n >= st.n + (st.boss ? 1 : 0)) next(); break;
      case 'getcar':
        if (st.talk && !ms.talked && ms.junk && !ms.junk.dead && !S.p.car && Math.hypot(P.x - ms.junk.x, P.y - ms.junk.y) < 34 && S.state === 'play') {
          ms.talked = true; ms.junk.bark = null; GT.ui.dialog(st.talk, () => { S.state = 'play'; });
        }
        if (S.p.car === ms.car && ms.car) next();
        break;
      case 'collect': if (ms.n >= st.n) next(); break;
      case 'garage': if (ms.garaged) next(); break;   // zet de missie-auto in je garagebox (zie GT.missions.onGarage)
      case 'tow': { const pc = S.p.car; if (ms.tow && pc && pc.tow && pc.tow.car === ms.tow) next(); break; }
      case 'towdrop': {
        const o = poiPos(st.at), t = ms.tow;
        if (!t || t.rm) break;
        if (!t.towBy && Math.hypot(t.x - o.x, t.y - o.y) < (st.r || 60)) next();
        break;
      }
      case 'escape': if (S.wanted === 0 && ms.t > 1) next(); break;
      case 'wait': if (ms.t > (st.secs || 2)) next(); break;
      default: break;
    }
  };

  /* teksten en markers voor HUD en wereld */
  MS.objective = function () {
    const ms = S.mission;
    if (!ms) {
      const m = GT.MISSIONS[S.mIdx];
      if (!m) return '';
      return (m.city === S.city ? 'Volgende missie: ' : 'Volgende missie in ' + GT.CITIES[m.city].name + ': ') + m.title;
    }
    const st = cur(); if (!st) return '';
    if (stepCity(st) !== S.city) return 'Reis naar ' + GT.CITIES[stepCity(st)].name + (st.hint ? ' (' + st.hint + ')' : '');
    let t = st.text || '';
    if (st.t === 'kill') t += ' (' + ms.n + '/' + (st.n + (st.boss ? 1 : 0)) + ')';
    if (st.t === 'ram') t += ' (' + ms.hits + '/' + st.n + ')';
    if (st.t === 'collect') t += ' (' + ms.n + '/' + st.n + ')';
    if (st.t === 'goto' && st.needCar && !(S.p.car && (!ms.car || S.p.car === ms.car))) t = ms.car ? 'Stap terug in de missie-auto' : 'Stap in een auto en ' + t.toLowerCase();
    if (st.t === 'ram' && !S.p.car) t += ' - pak een auto!';
    if (st.t === 'garage' && !(S.p.car && S.p.car === ms.car)) t = 'Stap terug in de gestolen auto en zet hem in je garagebox';
    if (st.t === 'tow' && !(S.p.car && S.p.car.type === 'tractor')) t = 'Stap in de tractor en ' + t.charAt(0).toLowerCase() + t.slice(1);
    if (st.t === 'towdrop') {
      const o = S.M.pois[st.at], t2 = ms.tow;
      if (t2 && t2.towBy && o && Math.hypot(t2.x - o.x, t2.y - o.y) < (st.r || 60)) t = 'Koppel de camper hier los (ACTIE)';
      else if (t2 && !t2.towBy) t = 'Haak de camper weer aan de tractor (achteruit, ACTIE)';
    }
    return t;
  };
  MS.target = function () {
    const ms = S.mission;
    if (!ms) {
      const m = GT.MISSIONS[S.mIdx];
      if (m && m.city === S.city && S.M.pois[m.start]) return { x: S.M.pois[m.start].x, y: S.M.pois[m.start].y, kind: 'start' };
      return null;
    }
    const st = cur(); if (!st || stepCity(st) !== S.city) return null;
    if (st.t === 'goto') { const o = poiPos(st.at); return { x: o.x, y: o.y, kind: 'goto' }; }
    if (st.t === 'garage') { if (ms.car && S.p.car !== ms.car && !ms.car.rm) return { x: ms.car.x, y: ms.car.y, kind: 'car' }; const o = poiPos(st.at); return { x: o.x, y: o.y, kind: 'goto' }; }
    if (st.t === 'tow' && ms.tow) return { x: ms.tow.x, y: ms.tow.y, kind: 'car' };
    if (st.t === 'towdrop') { const t2 = ms.tow, o = poiPos(st.at); if (t2 && !t2.towBy) return { x: t2.x, y: t2.y, kind: 'car' }; return { x: o.x, y: o.y, kind: 'goto' }; }
    if ((st.t === 'ram' || st.t === 'getcar') && ms.car && !(S.p.car === ms.car)) return { x: ms.car.x, y: ms.car.y, kind: 'car' };
    if (st.t === 'kill') { const e = ms.ents.find((q) => !q.dead && !q.rm); if (e) return { x: e.x, y: e.y, kind: 'enemy' }; }
    return null;
  };
  MS.giver = function () {
    if (S.mission || S.state === 'over') return null;
    const m = GT.MISSIONS[S.mIdx];
    if (!m || m.city !== S.city || !S.M.pois[m.start]) return null;
    const o = S.M.pois[m.start];
    return { id: m.giver, x: o.x + (m.start === 'frietkot' ? 22 : 18), y: o.y + 4 };
  };
})();
