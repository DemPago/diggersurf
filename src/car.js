/* DiggerSurf — quadro bonus: demolisci la macchina (come lo stage bonus dei picchiaduro).
   30 secondi per ridurre una decappottabile viola a un rottame con pugni, calci, salti e la mossa speciale. */
(function () {
  'use strict';
  const DS = (window.DS = window.DS || {});
  const A = DS.Audio;
  const OL = '#1c1530', TAU = Math.PI * 2, GROUND = 560;
  const K = 1.3;                                              // scala dello sprite (uguale per tutti i veicoli)
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* un livello per veicolo, in ordine: ognuno si sblocca vincendo il precedente; l'ultimo è la Yaris */
  const L_CAR = ['PARABREZZA!', 'FARI!', 'PARAURTI!', 'COFANO!', 'SPECCHIETTO!', 'RUOTA!'];
  const VEH = {
    purple: { key: 'car', spr: 'car', name: 'PURPLE GT', art: 'a', hp: 320, time: 30, roof: 0.6, labels: L_CAR, col: ['#8a3ad8', '#b878ff', '#4a1f92'] },
    ape: { key: 'veh_ape', spr: 'veh_ape', name: 'APE CAR', art: 'a', hp: 250, time: 30, roof: 0.85, labels: ['PARABREZZA!', 'FARO!', 'PARAURTI!', 'CASSONE!', 'PORTIERA!', 'RUOTA!'], col: ['#4a7a9a', '#8ab4cc', '#2a4a62'] },
    ibiza: { key: 'veh_ibiza', spr: 'veh_ibiza', name: 'IBIZA', art: 'a', hp: 340, time: 30, roof: 0.85, labels: L_CAR, col: ['#d8302a', '#ff7a6a', '#7a1410'] },
    camion: { key: 'veh_camion', spr: 'veh_camion', name: 'CAMION', art: 'o', hp: 440, time: 33, roof: 0.85, labels: ['PARABREZZA!', 'FARI!', 'PARAURTI!', 'TELONE!', 'PORTIERA!', 'RUOTA!'], col: ['#c8362a', '#d8c9a0', '#5a5e66'] },
    elicottero: { key: 'veh_elicottero', spr: 'veh_elicottero', name: 'ELICOTTERO', art: 'o', hp: 400, time: 33, roof: 0.7, labels: ['FINESTRINO!', 'FARO!', 'CODA!', 'ROTORE!', 'PORTA!', 'PATTINO!'], col: ['#5a7a3a', '#8aa860', '#2a3a1a'] },
    carro: { key: 'veh_carro', spr: 'veh_carro', name: 'CARRO ARMATO', art: 'o', hp: 560, time: 38, roof: 0.8, labels: ['ANTENNA!', 'FARO!', 'PARAFANGO!', 'CANNONE!', 'SPORTELLO!', 'CINGOLO!'], col: ['#4a6a3a', '#7a9a5a', '#2a3a22'] },
    pietra: { key: 'veh_pietra', spr: 'veh_pietra', name: 'AUTO DI PIETRA', art: 'a', hp: 210, time: 30, roof: 0.75, labels: ['TENDA!', 'TRONCO!', 'PARAURTI DI PIETRA!', 'SEDILE!', 'TRAVE!', 'RUOTA DI PIETRA!'], col: ['#c8c8c0', '#8a5a2a', '#5a3a1a'] },
    berlina: { key: 'veh_berlina', spr: 'veh_berlina', name: 'BERLINA ROSA', art: 'a', hp: 300, time: 30, roof: 0.85, labels: L_CAR, col: ['#e060a8', '#ff9ad0', '#7a1a54'] },
    supercar: { key: 'veh_supercar', spr: 'veh_supercar', name: 'SUPERCAR', art: 'a', hp: 380, time: 30, roof: 0.85, labels: L_CAR, col: ['#e02a2a', '#ff7a6a', '#6a0a0a'] },
    robot: { key: 'veh_robot', spr: 'veh_robot', name: 'ROBOT D\'ACCIAIO', art: 'o', hp: 620, time: 30, roof: 0.8, labels: ['OCCHIO!', 'CANNONE!', 'ANTENNA!', 'CORAZZA!', 'ALTRO CANNONE!', 'CINGOLO!'], col: ['#aab4c0', '#e8e8f0', '#4a5260'] },
    yaris: { key: 'veh_yaris', spr: 'veh_yaris', name: 'YARIS', art: 'a', hp: 420, time: 32, roof: 0.85, labels: L_CAR, col: ['#9aaabc', '#d0dae6', '#58687a'] },
  };
  // ordine dei quadri: ognuno si sblocca vincendo il precedente; la Yaris è l'ultimo. Gli id restano legati al veicolo (record salvati).
  const ORDER = [['purple', 'car1', 'Rompi la macchina', 'Quadro bonus: demolisci l\'auto viola!'], ['pietra', 'car8', 'Auto di pietra', 'Dalla preistoria: legno, tela e un bel masso.'], ['ape', 'car2', 'Ape Car', 'Piccola ma tosta: demolisci l\'Ape!'],
    ['berlina', 'car9', 'Berlina rosa', 'Una vecchia berlina: più lamiera da piegare.'], ['ibiza', 'car3', 'Ibiza', 'La utilitaria rossa: più danni, più fuoco.'], ['supercar', 'car10', 'Supercar', 'Veloce e costosa: fatela a pezzi.'],
    ['camion', 'car4', 'Camion', 'Un bestione col telone: servono più colpi.'], ['elicottero', 'car5', 'Elicottero', 'Atterrato per sbaglio: abbattilo a pugni!'], ['carro', 'car6', 'Carro armato', 'Corazzato e duro.'],
    ['robot', 'car11', 'Robot d\'acciaio', 'Un occhio, due cannoni e tanta corazza.'], ['yaris', 'car7', 'Yaris (finale)', 'L\'ultima sfida: la Yaris!']];
  ORDER.forEach((o, i) => DS.FOXES.push(Object.assign({ id: o[1], type: 'car', name: o[2], tagline: o[3], veh: o[0] }, i === 0 ? { after: 'vulcano' } : { afterFox: ORDER[i - 1][1] })));

  function init(def, opt) {
    const v = VEH[def.veh || 'purple'], bb = DS.SPR && DS.SPR[v.spr], W = bb ? (bb[0][2] - bb[0][0]) * K * (DS.Assets.get(v.key) ? 1 : 0) || 430 : 430, H = bb ? (bb[0][3] - bb[0][1]) * K : 286;
    return {
      veh: v, half: W / 2, push: W / 2 + 23, reach: W / 2 + 47, H, roofH: v.roof * H,
      en: 100, shoot: 0, orbs: [], cHeld: false,
      def, auto: !!(opt && opt.auto), t: 0, state: 'ready', ready: 1.8, time: (opt && opt.time) || 30, startT: (opt && opt.time) || 30, carry: (opt && opt.carry) || 0, hp: v.hp, max: v.hp, x: 200, y: GROUND, vy: 0, on: true, onCar: false, face: 1, vx: 0,
      atk: 0, atkT: 0, atkType: 0, cool: 0, combo: 0, comboT: 0, best: 0, meter: 0, hits: [], parts: [], texts: [], bursts: [], shake: 0, flash: 0, hitstop: 0, slow: 0,
      rk: 0, rv: 0, bn: 0, lit: 0, spaceHeld: false, xHeld: false, jumpHeld: false, endT: 0, hitsN: 0, koT: 0,
      glassGone: false, lightsGone: false, doorGone: false, hoodGone: false, wheelGone: false, bumperGone: false, botT: 0, botJump: 0, botJumpNow: 0,
    };
  }

  function text(F, x, y, s, col, size) { F.texts.push({ x, y, s, col, size: size || 30, life: 1 }); }
  function carX(VW) { return VW * 0.5; }
  function debris(F, x, y, n, col, big) { for (let i = 0; i < n; i++) F.parts.push({ x, y, vx: rnd(-1, 1) * (big ? 560 : 360), vy: -rnd(140, big ? 700 : 460), life: rnd(0.9, 1.7), r: rnd(3, big ? 15 : 8), col, g: 1500, rot: rnd(0, 6), vr: rnd(-12, 12), sq: Math.random() < 0.65 }); }
  function spark(F, x, y, n) { for (let i = 0; i < n; i++) F.parts.push({ x, y, vx: rnd(-1, 1) * 460, vy: rnd(-1, 0.3) * 460, life: rnd(0.15, 0.42), r: rnd(1.5, 3.6), col: '#ffe38a', g: 600, glow: true }); }
  function smoke(F, x, y, col) { F.parts.push({ x, y, vx: rnd(-25, 25), vy: -rnd(60, 150), life: rnd(0.8, 1.5), r: rnd(9, 22), col, grow: 22 }); }
  const carTop = (F) => GROUND - F.roofH * (F.hoodGone ? 0.87 : 1) * (1 - 0.18 * clamp((1 - F.hp / F.max - 0.5) * 2, 0, 1) - 0.02 * F.bn);

  /* ------------------------------------------------------------ colpi */
  function hit(G, F, api, dmg, kind) {
    const VW = api.VW, cx = carX(VW);
    F.combo++; F.comboT = 0.85; F.best = Math.max(F.best, F.combo); F.hitsN++;
    const d = Math.round(dmg * (1 + Math.min(F.combo, 20) * 0.04) * 10) / 10;
    F.hp = Math.max(0, F.hp - d);
    F.meter = Math.min(100, F.meter + (kind === 'sp' ? 0 : 6.5));
    const big = kind === 'sp' || kind === 'st';
    F.shake = big ? 22 : 8; F.flash = kind === 'sp' ? 0.3 : 0; F.hitstop = big ? 0.12 : 0.04; F.lit = 1; F.bn = 1;
    F.rv += (F.x < cx ? 1 : -1) * (kind === 'sp' ? 420 : big ? 240 : 110);
    const lx = clamp((F.x - cx) / K + rnd(-80, 110), -185, 185), ly = rnd(-165, -45);
    F.hits.push({ x: lx, y: ly, r: rnd(13, 21) + (big ? 14 : 0), a: rnd(0, 6), big });
    if (F.hits.length > 46) F.hits.shift();
    const wx = cx + clamp(F.x - cx + rnd(-100, 140), -F.half * 0.85, F.half * 0.85), wy = GROUND - F.H * rnd(0.2, 0.75);
    F.bursts.push({ x: wx, y: wy, r: big ? 74 : 46, life: 0.26, a: rnd(0, 3), word: big ? (kind === 'sp' ? 'KABOOM' : 'THUD') : ['POW', 'BAM', 'WHAM', 'SMACK', 'CRACK'][(Math.random() * 5) | 0] });
    spark(F, wx, wy, big ? 24 : 10); debris(F, wx, wy, big ? 16 : 4, F.veh.col[(Math.random() * 3) | 0], big);
    text(F, wx + rnd(-30, 30), wy - 78, kind === 'sp' ? 'SMASH!' : kind === 'st' ? 'SCHIACCIATA!' : F.combo >= 5 ? F.combo + ' HIT!' : String(Math.round(d)), kind === 'sp' ? '#ffe38a' : '#fff', kind === 'sp' ? 54 : 28);
    A.sfx(kind === 'sp' ? 'boom' : 'clink');
    const f = 1 - F.hp / F.max;
    const lb = F.veh.labels, hf = F.half * 0.9, Hh = F.H;
    if (!F.glassGone && f > 0.28) { F.glassGone = true; debris(F, cx, GROUND - Hh * 0.7, 22, '#bfe6ff', false); text(F, cx, GROUND - Hh - 20, lb[0], '#ffd34f', 34); A.sfx('splash'); }
    if (!F.lightsGone && f > 0.42) { F.lightsGone = true; spark(F, cx - hf, GROUND - Hh * 0.35, 16); spark(F, cx + hf, GROUND - Hh * 0.35, 16); text(F, cx, GROUND - Hh - 60, lb[1], '#ffd34f', 34); }
    if (!F.bumperGone && f > 0.55) { F.bumperGone = true; debris(F, cx - hf, GROUND - 40, 10, F.veh.col[2], true); text(F, cx - hf, GROUND - Hh * 0.45, lb[2], '#ffd34f', 30); }
    if (!F.hoodGone && f > 0.66) { F.hoodGone = true; debris(F, cx, GROUND - Hh * 0.55, 18, F.veh.col[0], true); text(F, cx, GROUND - Hh - 20, lb[3], '#ffd34f', 34); }
    if (!F.doorGone && f > 0.76) { F.doorGone = true; debris(F, cx - hf, GROUND - Hh * 0.6, 12, F.veh.col[1], true); text(F, cx - hf, GROUND - Hh * 0.8, lb[4], '#ffd34f', 30); }
    if (!F.wheelGone && f > 0.86) { F.wheelGone = true; debris(F, cx - hf, GROUND - 40, 14, '#222', true); text(F, cx - hf, GROUND - Hh * 0.5, lb[5], '#ffd34f', 34); }
  }

  /* ------------------------------------------------------------ aggiornamento */
  function update(G, dt, keys, api) {
    const F = G.fox, VW = api.VW, cx = carX(VW);
    const real = dt;
    if (F.slow > 0) { F.slow -= real; dt *= 0.3; }
    for (const p of F.parts) { p.life -= dt; if (p.g) p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.grow) p.r += p.grow * dt; if (p.y > GROUND + 40 && p.g) { p.y = GROUND + 40; p.vy *= -0.35; p.vx *= 0.7; } if (p.vr) p.rot += p.vr * dt; }
    F.parts = F.parts.filter((p) => p.life > 0);
    for (const t of F.texts) { t.life -= dt * 1.2; t.y -= 50 * dt; }
    F.texts = F.texts.filter((t) => t.life > 0);
    for (const b of F.bursts) b.life -= dt;
    F.bursts = F.bursts.filter((b) => b.life > 0);
    F.shake = Math.max(0, F.shake - dt * 45); F.flash = Math.max(0, F.flash - dt * 1.4); F.lit = Math.max(0, F.lit - dt * 7); F.bn = Math.max(0, F.bn - dt * 6);
    F.rv += (-F.rk * 260 - F.rv * 7) * dt; F.rk += F.rv * dt;
    if (F.hitstop > 0) { F.hitstop -= real; return; }
    F.t += dt; G.t = F.t; DS.Fox.orbTick(F, dt);
    if (F.state === 'ready' && F.carry > 0 && !F.carryShown) { F.carryShown = true; text(F, cx, GROUND - 330, '+' + F.carry + ' s avanzati!', '#9ae8ff', 40); }
    if (F.state === 'ready') { F.ready -= dt; if (F.ready <= 0) { F.state = 'play'; A.sfx('level'); } }
    const f = 1 - F.hp / F.max, top = carTop(F);
    if (f > 0.45 && Math.random() < dt * (8 + f * 28)) smoke(F, cx + rnd(-0.42, 0.42) * F.half, top + 20, f > 0.75 ? 'rgba(30,24,36,0.65)' : 'rgba(170,170,180,0.55)');
    if (f > 0.78 && Math.random() < dt * 40) F.parts.push({ x: cx + rnd(-0.46, 0.46) * F.half, y: top + 26, vx: rnd(-30, 30), vy: -rnd(100, 260), life: rnd(0.3, 0.6), r: rnd(7, 16), col: Math.random() < 0.5 ? 'rgba(255,160,40,0.85)' : 'rgba(255,90,30,0.85)', glow: true });
    // ---- comandi
    let L = keys.ArrowLeft || keys.KeyA, R = keys.ArrowRight || keys.KeyD, J = keys.ArrowUp || keys.KeyW, S = keys.Space, X = keys.KeyX || keys.KeyZ;
    const playing = F.state === 'play';
    if (F.auto && playing) {
      F.botT -= dt; R = F.x < cx - F.push - 20 ? 1 : 0; L = F.x > cx - F.push - 4 ? 1 : 0; S = F.botT < 0.06; if (F.botT < 0) F.botT = 0.13; X = F.meter >= 100;
      F.botJump -= dt; if (F.botJump < 0) { F.botJump = 3.2; F.botJumpNow = 0.12; } if (F.botJumpNow > 0) { F.botJumpNow -= dt; J = 1; R = 1; }
    }
    if (!playing) { L = R = J = S = X = 0; }
    const want = (R ? 1 : 0) - (L ? 1 : 0);
    F.vx += (want * 400 - F.vx) * Math.min(1, dt * 12);
    if (F.on) F.dj = false;
    F.djT = Math.max(0, (F.djT || 0) - dt);
    if (J && !F.jumpHeld && F.on) { F.vy = -940; F.on = false; F.onCar = false; A.sfx('splash'); }
    else if (J && !F.jumpHeld && !F.on && !F.dj) { F.dj = true; F.djT = 0.42; F.vy = -840; A.sfx('splash'); text(F, F.x, F.y - 100, 'DOPPIO SALTO!', '#9ae8ff', 24); F.parts.push({ x: F.x, y: F.y - 8, vx: 0, vy: -250, life: 0.28, r: 46, col: 'rgba(210,240,255,0.4)' }); }
    F.jumpHeld = !!J;
    if (!J && F.vy < -300) F.vy += 2600 * dt;
    const prevY = F.y; F.vy += 2300 * dt; F.x = clamp(F.x + F.vx * dt, 70, VW - 70);
    if (F.onCar && F.on) { F.y = top; F.vy = 0; if (Math.abs(F.x - cx) > F.half) { F.on = false; F.onCar = false; } }
    else {
      F.y += F.vy * dt; F.on = false; F.onCar = false;
      if (F.y >= GROUND) { F.y = GROUND; F.vy = 0; F.on = true; }
      if (F.vy >= 0 && Math.abs(F.x - cx) < F.half && prevY <= top + 2 && F.y >= top) {
        const hard = F.vy > 380; F.y = top; F.vy = 0; F.on = true; F.onCar = true;
        if (hard && playing) hit(G, F, api, 9, 'st');
      }
      if (F.y > top + 6 && Math.abs(F.x - cx) < F.push) F.x = F.x < cx ? cx - F.push : cx + F.push;
    }
    F.face = F.x < cx ? 1 : -1;
    if (F.state === 'won' || F.state === 'lost') { F.endT -= dt; return; }
    if (!playing) return;
    F.time -= dt; F.comboT -= dt; if (F.comboT <= 0) F.combo = 0;
    F.cool -= dt; F.atk = Math.max(0, F.atk - dt);
    const reach = Math.abs(F.x - cx) < F.reach;
    const CK = keys.KeyC || keys.KeyV || (F.auto && F.en >= 34 && !reach);
    if (CK && !F.cHeld) DS.Fox.orbFire(F);
    F.cHeld = !!CK;
    for (const o of F.orbs) if (o.hit <= 0 && Math.abs(o.x - cx) < F.half * 0.85 && o.y > GROUND - F.H * 1.05) { DS.Fox.orbBurst(F, o); hit(G, F, api, 11, 'n'); }
    if (S && !F.spaceHeld && F.cool <= 0) {
      F.spaceHeld = true; F.atkType = 1 - F.atkType; F.atk = 0.2; F.atkT = F.atk; F.cool = 0.12;
      if (reach) hit(G, F, api, F.atkType ? 3.6 : 4.4, 'n'); else { A.sfx('splash'); text(F, F.x + 70 * F.face, F.y - 110, 'troppo lontano!', '#fff', 20); }
    }
    if (!S) F.spaceHeld = false;
    if (X && !F.xHeld && F.meter >= 100 && reach) { F.xHeld = true; F.meter = 0; F.atk = 0.45; F.atkT = F.atk; F.atkType = 2; hit(G, F, api, 24, 'sp'); }
    if (!X) F.xHeld = false;
    if (F.hp <= 0) {
      F.state = 'won'; F.endT = 2.4; F.flash = 0.7; F.shake = 36; F.slow = 0.9; F.koT = 0; A.sfx('boom');
      debris(F, cx, GROUND - F.H * 0.4, 60, F.veh.col[0], true); debris(F, cx, GROUND - F.H * 0.4, 20, '#222', true); spark(F, cx, GROUND - F.H * 0.4, 50);
      F.bursts.push({ x: cx, y: GROUND - F.H * 0.4, r: 190, life: 0.5, a: 0, word: 'K.O.' });
      const bonus = Math.round(F.time * 100) + F.best * 50; G.score += 1000 + bonus; F.summary = F.veh.name.charAt(0) + F.veh.name.slice(1).toLowerCase() + ' distrutt' + F.veh.art + ' con ' + Math.round(F.time) + ' secondi di anticipo · combo massima ' + F.best;
      text(F, cx, GROUND - 330, F.time > 15 ? 'PERFETTO!' : 'DISTRUTT' + F.veh.art.toUpperCase() + '!', '#ffe38a', 64);
      setTimeout(() => api.end(true, F), 2100);
    } else if (F.time <= 0) {
      F.state = 'lost'; F.endT = 1; G.score += Math.round((1 - F.hp / F.max) * 500); F.summary = 'Tempo scaduto: danni al ' + Math.round((1 - F.hp / F.max) * 100) + '%';
      text(F, cx, GROUND - 330, 'TEMPO!', '#ff9a7a', 64);
      setTimeout(() => api.end(false, F), 1200);
    }
  }

  /* ------------------------------------------------------------ disegno */
  function glow(c, x, y, r, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }
  function fsx(c, fill, lw) { c.fillStyle = fill; c.fill(); c.lineWidth = lw || 3; c.strokeStyle = OL; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function lg(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }

  // sfondo dipinto del molo (immagine), con un leggero ondeggiare e qualche gabbiano
  let BGBLUR = null;
  function drawBGImage(c, F, VW, VH) {
    let img = DS.Assets.get('dock');
    if (!img) return false;
    if (!BGBLUR) {                                                       // sfondo leggermente sfocato (profondità di campo): l'auto resta a fuoco
      BGBLUR = img; try { const cv = document.createElement('canvas'); cv.width = 1600; cv.height = Math.round(1600 * img.height / img.width); const x = cv.getContext('2d'); x.filter = 'blur(3px)'; x.drawImage(img, -8, -8, cv.width + 16, cv.height + 16); if (x.filter === 'blur(3px)') BGBLUR = cv; } catch (e) {}
    }
    img = BGBLUR;
    const t = F.t, ih = Math.max(1100, VW * img.height / img.width), iw = ih * img.width / img.height, oy = VH - ih,   /* immagine ancorata in basso: l'auto e la volpe stanno sulle tavole del molo, non sull'acqua */ ox = -(iw - VW) / 2 + Math.sin(t * 0.2) * 10;
    c.drawImage(img, ox, oy, iw, ih);
    if (oy + ih < VH) { c.drawImage(img, 0, img.height - 4, img.width, 4, ox, oy + ih - 1, iw, VH - oy - ih + 2); }
    for (let i = 0; i < 4; i++) {                                         // gabbiani
      const x = ((i * 397 + t * (22 + i * 7)) % (VW + 200)) - 100, y = 70 + i * 38 + Math.sin(t * 1.6 + i * 2) * 10, w = 7 + (i % 2) * 3, fl = Math.sin(t * 7 + i * 1.7) * 5;
      c.strokeStyle = 'rgba(250,250,252,0.92)'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - w * 2, y + fl); c.quadraticCurveTo(x - w, y - w * 0.6, x, y); c.quadraticCurveTo(x + w, y - w * 0.6, x + w * 2, y + fl); c.stroke();
    }
    return true;
  }
  function drawBG(c, F, VW, VH) {
    if (drawBGImage(c, F, VW, VH)) return;
    const HZ = 330, t = F.t;
    let g = c.createLinearGradient(0, 0, 0, HZ); g.addColorStop(0, '#3a86dc'); g.addColorStop(0.7, '#9ccdf6'); g.addColorStop(1, '#e4f3ff'); c.fillStyle = g; c.fillRect(0, 0, VW, HZ);
    glow(c, VW * 0.3, 90, 260, 'rgba(255,255,230,1)', 0.35);
    for (let i = 0; i < 9; i++) {                                       // nuvole
      const x = ((i * 241 + t * (5 + i % 3 * 3)) % (VW + 300)) - 150, y = 46 + (i * 53) % 190, w = 90 + (i * 37) % 80;
      for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(x + (k - 2.5) * w * 0.28, y + (k % 2) * 7, w * 0.32, w * 0.17, 0, 0, TAU); c.fillStyle = k % 2 ? 'rgba(255,255,255,0.9)' : 'rgba(236,246,255,0.9)'; c.fill(); }
      c.fillStyle = 'rgba(150,185,225,0.35)'; c.beginPath(); c.ellipse(x, y + w * 0.14, w * 0.7, w * 0.05, 0, 0, TAU); c.fill();
    }
    for (let i = 0; i < 3; i++) {                                       // gabbiani
      const x = ((i * 410 + t * 60) % (VW + 200)) - 100, y = 120 + i * 46 + Math.sin(t * 2 + i) * 10, w = Math.sin(t * 9 + i * 2) * 6;
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 14, y - w); c.quadraticCurveTo(x - 6, y - 8, x, y); c.quadraticCurveTo(x + 6, y - 8, x + 14, y - w); c.stroke();
    }
    g = c.createLinearGradient(0, HZ, 0, 540); g.addColorStop(0, '#3a7ad0'); g.addColorStop(0.4, '#1f5aae'); g.addColorStop(1, '#0c2a6a'); c.fillStyle = g; c.fillRect(0, HZ, VW, 210);
    glow(c, VW * 0.3, HZ + 30, 300, 'rgba(255,255,255,1)', 0.2);
    c.lineWidth = 2.2;
    for (let r = 0; r < 15; r++) for (let q = 0; q < 17; q++) {
      const y = HZ + 8 + r * 14 + (r * r) * 0.28, x = (q * 120 + r * 47 + t * (8 + r * 1.2)) % (VW + 130) - 60;
      c.strokeStyle = (q + r) % 4 === 0 ? 'rgba(235,248,255,0.4)' : 'rgba(150,200,255,0.25)'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 18 + r, y - 3 - r * 0.25, x + 40 + r * 2, y); c.stroke();
    }
    c.fillStyle = '#1b5c46'; c.beginPath(); c.moveTo(VW * 0.6, HZ); c.quadraticCurveTo(VW * 0.7, HZ - 54, VW * 0.78, HZ - 30); c.quadraticCurveTo(VW * 0.84, HZ - 42, VW * 0.92, HZ); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(0, HZ - 1, VW, 3);
    // yacht sulla destra
    c.beginPath(); c.moveTo(VW - 250, 340); c.lineTo(VW + 10, 250); c.lineTo(VW + 10, 520); c.lineTo(VW - 130, 505); c.closePath(); fsx(c, lg(c, 0, 250, 0, 520, ['#ffffff', '#d8e6f4', '#aac0da']), 3.4);
    c.fillStyle = '#2a5ab8'; c.fillRect(VW - 205, 378, 215, 10); c.fillStyle = '#c8d8ec'; c.fillRect(VW - 230, 345, 240, 5);
    for (let k = 0; k < 4; k++) { rr(c, VW - 160 + k * 38, 410, 24, 22, 8); fsx(c, '#7ab4e8', 2.4); }
    c.strokeStyle = '#d8d8e0'; c.lineWidth = 6; c.beginPath(); c.moveTo(VW - 60, 262); c.lineTo(VW - 60, 120); c.stroke();
    c.beginPath(); c.moveTo(VW - 56, 124); c.quadraticCurveTo(VW - 30, 118 + Math.sin(t * 4) * 4, VW, 130); c.lineTo(VW, 172); c.quadraticCurveTo(VW - 30, 160 + Math.sin(t * 4 + 1) * 4, VW - 56, 168); c.closePath(); fsx(c, '#e8483a', 2.6);
    // molo di legno con assi e prospettiva
    g = c.createLinearGradient(0, 520, 0, VH); g.addColorStop(0, '#e0a468'); g.addColorStop(0.5, '#b87a46'); g.addColorStop(1, '#6a3e22'); c.fillStyle = g; c.fillRect(0, 520, VW, VH - 520);
    c.fillStyle = '#5a3218'; c.fillRect(0, 518, VW, 9); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, 512, VW, 4);
    for (let r = 0; r < 6; r++) {
      const y = 528 + r * 14 + r * r * 5, h = 12 + r * 5;
      c.fillStyle = r % 2 ? 'rgba(255,225,170,0.10)' : 'rgba(60,30,12,0.10)'; c.fillRect(0, y, VW, h);
      c.strokeStyle = 'rgba(60,30,12,0.7)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, y); c.lineTo(VW, y); c.stroke();
      const off = (r * 53) % 130, sp = 130 + r * 18;
      for (let x = -off; x < VW + sp; x += sp) { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6 - r * 3, y + h); c.stroke(); c.fillStyle = 'rgba(40,20,8,0.6)'; c.beginPath(); c.arc(x + 14, y + h * 0.5, 2, 0, TAU); c.fill(); }
    }
    for (const bx of [VW * 0.08, VW * 0.93]) { rr(c, bx - 12, 478, 24, 46, 6); fsx(c, '#3a4258', 3); c.fillStyle = '#ff9a2a'; c.fillRect(bx - 10, 488, 20, 6); }
    c.strokeStyle = '#cdb98a'; c.lineWidth = 6; c.beginPath(); c.moveTo(VW * 0.08, 486); c.quadraticCurveTo(VW * 0.5, 540, VW * 0.93, 486); c.stroke();
  }

  // auto disegnata (foglio 4x3 di 12 stadi di danno, dal nuovo all'accartocciato)
  function drawCarSprite(c, F, cx) {
    const img = DS.Assets.get(F.veh.key), bbs = DS.SPR && DS.SPR[F.veh.spr];
    if (!img || !bbs) return false;
    const d = clamp(1 - F.hp / F.max, 0, 1), fr = Math.min(11, Math.floor(d * 12)), u = img.width / 1600, b = bbs[fr].map((v) => v * u);   // u: il foglio può avere risoluzione maggiore di quella dei dati (1600)
    const cw = img.width / 4, ch = img.height / 3, sq = 1 - 0.025 * F.bn, k = K / u;
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.translate(cx + F.rk + rnd(-1, 1) * F.shake * 0.4, GROUND);
    c.fillStyle = 'rgba(30,20,50,0.4)'; c.beginPath(); c.ellipse(0, 8, F.half * 1.15, 20, 0, 0, TAU); c.fill();
    c.scale(1, sq);
    c.drawImage(img, (fr % 4) * cw, Math.floor(fr / 4) * ch, cw, ch, (-cw / 2 - ((b[0] + b[2]) / 2 - cw / 2)) * k, (-ch / 2 - (b[3] - ch / 2)) * k + 6, cw * k, ch * k);
    c.restore();
    if (d > 0.8) glow(c, cx, GROUND - F.H * 0.45, F.half * 0.9, 'rgba(255,140,40,1)', 0.35 + 0.1 * Math.sin(F.t * 20));
    return true;
  }
  function drawCar(c, F, cx) {
    if (drawCarSprite(c, F, cx)) return;
    const d = 1 - F.hp / F.max, sq = 1 - 0.18 * clamp((d - 0.5) * 2, 0, 1) - 0.025 * F.bn;
    const PUR = ['#d6a2ff', '#8a48e0', '#4a1f92'], DARK = '#2a1260';
    c.save(); c.translate(cx + F.rk + rnd(-1, 1) * F.shake * 0.4, GROUND);
    c.fillStyle = 'rgba(30,20,50,0.4)'; c.beginPath(); c.ellipse(0, 10, 300, 22, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(30,20,50,0.35)'; c.beginPath(); c.ellipse(0, 6, 250, 12, 0, 0, TAU); c.fill();
    c.scale(K, K * sq); if (F.wheelGone) c.rotate(-0.032);
    const wheel = (x, gone) => {
      if (gone) { c.beginPath(); c.rect(x - 9, -26, 18, 26); fsx(c, '#4a4a56', 3); c.strokeStyle = '#8a95a8'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 9, -26); c.lineTo(x - 22, -4); c.stroke(); return; }
      rr(c, x - 24, -72, 48, 72, 13); fsx(c, lg(c, x - 24, 0, x + 24, 0, ['#0a0910', '#3a3646', '#0a0910']), 4);
      c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(x - 16, -62, 5, 52);
      c.save(); c.translate(x, -36); c.beginPath(); c.ellipse(0, 0, 10, 22, 0, 0, TAU); fsx(c, lg(c, -10, -22, 10, 22, ['#f0f4fa', '#8a95a8', '#c8d0de']), 2.4); c.strokeStyle = '#59627a'; c.lineWidth = 2;
      for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(i * 1.256) * 9, -Math.cos(i * 1.256) * 20); c.stroke(); } c.restore();
    };
    wheel(-190, F.wheelGone); wheel(190, false);
    // paraurti (con la punta sinistra che cade quando è rotto)
    c.save(); if (F.bumperGone) { c.translate(-224, -34); c.rotate(0.07); c.translate(224, 34); }
    rr(c, -226, -62, 452, 54, 17); fsx(c, lg(c, 0, -62, 0, -8, [PUR[1], PUR[2], DARK]), 4.4);
    c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(-212, -56, 424, 4);
    rr(c, -124, -26, 248, 9, 4); c.fillStyle = '#14102a'; c.fill();
    rr(c, -40, -50, 80, 27, 4); fsx(c, '#27489c', 2.6); c.fillStyle = '#fff'; c.font = '800 15px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.fillText('DS-27', 0, -30);
    rr(c, -218, -52, 36, 18, 6); fsx(c, '#ff9a2a', 2.4); rr(c, 182, -52, 36, 18, 6); fsx(c, '#ff9a2a', 2.4);
    c.restore();
    // pannello frontale e parafanghi
    rr(c, -218, -98, 436, 50, 15); fsx(c, lg(c, 0, -98, 0, -48, [PUR[0], PUR[1], PUR[2]]), 4.4);
    for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(sx * 150, -48); c.quadraticCurveTo(sx * 196, -50, sx * 214, -88); c.lineTo(sx * 218, -48); c.closePath(); c.fillStyle = 'rgba(30,8,70,0.35)'; c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-205, -92); c.quadraticCurveTo(0, -102, 205, -92); c.stroke();
    // griglia e stemma
    rr(c, -76, -94, 152, 40, 8); fsx(c, '#150f24', 3.4); c.strokeStyle = 'rgba(205,195,235,0.75)'; c.lineWidth = 2;
    for (let i = 1; i < 7; i++) { c.beginPath(); c.moveTo(-72, -94 + i * 5.7); c.lineTo(72, -94 + i * 5.7); c.stroke(); }
    c.beginPath(); c.arc(0, -74, 10, 0, TAU); fsx(c, lg(c, -9, -84, 9, -64, ['#fff', '#8a95a8']), 2.6); c.fillStyle = '#4a1f92'; c.font = '900 11px sans-serif'; c.fillText('D', 0, -70);
    // fari
    for (const sx of [-1, 1]) {
      const x0 = sx < 0 ? -208 : 92; rr(c, x0, -104, 116, 36, 15);
      if (F.lightsGone && (sx < 0 || d > 0.5)) {
        fsx(c, '#1e1630', 3.4); c.strokeStyle = 'rgba(220,235,255,0.9)'; c.lineWidth = 2; c.beginPath();
        for (let k = 0; k < 7; k++) { c.moveTo(x0 + 58, -86); c.lineTo(x0 + 58 + Math.cos(k * 1.0 + sx) * 54, -86 + Math.sin(k * 1.0 + sx) * 16); } c.stroke();
      } else {
        fsx(c, lg(c, 0, -104, 0, -68, ['#ffffff', '#d4e6ff', '#8aa8d8']), 3.4); c.beginPath(); c.ellipse(x0 + 58, -86, 33, 10, 0, 0, TAU); c.fillStyle = 'rgba(255,255,235,0.95)'; c.fill();
        c.beginPath(); c.ellipse(x0 + 58, -86, 33, 10, 0, 0, TAU); c.lineWidth = 2; c.strokeStyle = 'rgba(100,130,190,0.7)'; c.stroke();
        glow(c, x0 + 58, -86, 100, 'rgba(255,250,200,1)', 0.3);
      }
    }
    // cofano: si accartoccia con i danni, poi vola via
    if (!F.hoodGone) {
      const jit = (i) => Math.sin(i * 2.7 + 1.3) * d * 14;
      c.beginPath(); c.moveTo(-214, -100); c.lineTo(214, -100);
      for (let i = 0; i <= 8; i++) { const x = 170 - i * 42.5; c.lineTo(x, -142 + jit(i) + (d > 0.4 ? Math.abs(Math.sin(i * 1.9)) * d * 10 : 0)); }
      c.closePath(); fsx(c, lg(c, 0, -144, 0, -100, ['#ecd2ff', PUR[0], PUR[1]]), 4.4);
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-72, -101); c.lineTo(-50, -140); c.moveTo(72, -101); c.lineTo(50, -140); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.moveTo(-150, -106); c.lineTo(-84, -106); c.lineTo(-62, -138); c.lineTo(-120, -138); c.closePath(); c.fill();
      if (d > 0.35) { c.strokeStyle = 'rgba(30,8,60,0.75)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-130, -104); c.lineTo(-104, -122); c.lineTo(-118, -139); c.moveTo(96, -104); c.lineTo(118, -120); c.lineTo(100, -140); c.moveTo(0, -102); c.lineTo(-12, -120); c.lineTo(8, -138); c.stroke(); }
    } else {
      c.beginPath(); c.moveTo(-214, -100); c.lineTo(214, -100); c.lineTo(170, -142); c.lineTo(-170, -142); c.closePath(); fsx(c, '#150e20', 4);
      c.fillStyle = lg(c, 0, -134, 0, -104, ['#6a6682', '#3a364a']); rr(c, -96, -134, 192, 28, 6); c.fill(); c.lineWidth = 2.4; c.strokeStyle = OL; c.stroke();
      c.fillStyle = '#ff8a2a'; c.fillRect(-62, -128, 124, 7); c.strokeStyle = '#aab4c8'; c.lineWidth = 6; c.beginPath(); c.moveTo(-140, -112); c.lineTo(-104, -138); c.moveTo(140, -112); c.lineTo(104, -138); c.stroke();
    }
    // parabrezza e abitacolo della decappottabile
    c.beginPath(); c.moveTo(-176, -142); c.lineTo(176, -142); c.lineTo(142, -194); c.lineTo(-142, -194); c.closePath(); fsx(c, '#3a1a78', 4.4);
    c.beginPath(); c.moveTo(-160, -146); c.lineTo(160, -146); c.lineTo(130, -188); c.lineTo(-130, -188); c.closePath();
    if (!F.glassGone) {
      fsx(c, lg(c, 0, -188, 0, -146, ['#f0faff', '#86b8e6', '#3a6aa8']), 2.6);
      c.save(); c.clip(); c.fillStyle = 'rgba(255,255,255,0.5)'; for (const o of [-110, -40, 60]) { c.beginPath(); c.moveTo(o, -146); c.lineTo(o + 26, -146); c.lineTo(o + 56, -188); c.lineTo(o + 30, -188); c.closePath(); c.fill(); } c.restore();
      c.strokeStyle = '#1a1430'; c.lineWidth = 3; c.beginPath(); c.moveTo(-60, -146); c.lineTo(20, -176); c.moveTo(70, -146); c.lineTo(110, -176); c.stroke();
      if (d > 0.12) { c.strokeStyle = 'rgba(20,30,60,0.85)'; c.lineWidth = 1.8; c.beginPath(); for (let k = 0; k < 8; k++) { c.moveTo(40, -168); c.lineTo(40 + Math.cos(k * 0.85) * 100, -168 + Math.sin(k * 0.85) * 26); } c.stroke(); }
    } else {
      fsx(c, '#26243a', 2.6);
      rr(c, -98, -186, 60, 42, 12); fsx(c, lg(c, 0, -186, 0, -144, ['#7a3ad0', '#4a1f92']), 2.6); rr(c, 38, -186, 60, 42, 12); fsx(c, lg(c, 0, -186, 0, -144, ['#7a3ad0', '#4a1f92']), 2.6);
      c.beginPath(); c.arc(-20, -158, 15, Math.PI * 1.05, Math.PI * 1.95); c.lineWidth = 5; c.strokeStyle = '#d8dce8'; c.stroke();
      c.fillStyle = 'rgba(195,228,252,0.96)'; c.strokeStyle = OL; c.lineWidth = 2;
      for (let k = 0; k < 17; k++) { const x = -156 + k * 19, h = 13 + (k * 7) % 24; c.beginPath(); c.moveTo(x, -146); c.lineTo(x + 9, -146 - h); c.lineTo(x + 18, -146); c.closePath(); c.fill(); c.stroke(); }
    }
    // specchietti
    rr(c, 174, -160, 32, 17, 6); fsx(c, PUR[1], 2.8); if (!F.doorGone) { rr(c, -206, -160, 32, 17, 6); fsx(c, PUR[1], 2.8); }
    // ammaccature con bordo di luce e scheggiature
    for (const h of F.hits) {
      c.save(); c.translate(h.x, h.y); c.rotate(h.a);
      const rg = c.createRadialGradient(0, 0, 1, 0, 0, h.r * 1.2); rg.addColorStop(0, 'rgba(20,0,40,0.65)'); rg.addColorStop(0.7, 'rgba(40,10,80,0.35)'); rg.addColorStop(1, 'rgba(40,10,80,0)');
      c.fillStyle = rg; c.beginPath(); c.ellipse(0, 0, h.r * 1.2, h.r * 0.85, 0, 0, TAU); c.fill();
      c.lineWidth = 2.2; c.strokeStyle = 'rgba(255,235,255,0.55)'; c.beginPath(); c.arc(0, 0, h.r * 0.85, Math.PI * 1.1, Math.PI * 1.7); c.stroke();
      c.strokeStyle = 'rgba(10,0,24,0.85)'; c.lineWidth = 1.8; c.beginPath(); for (let k = 0; k < (h.big ? 6 : 4); k++) { const a = k * 1.2 + 0.4; c.moveTo(0, 0); c.lineTo(Math.cos(a) * h.r * 1.6, Math.sin(a) * h.r * 1.15); } c.stroke();
      c.fillStyle = 'rgba(210,210,225,0.8)'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(Math.cos(k * 2.3) * h.r * 0.5, Math.sin(k * 2.3) * h.r * 0.4, 1.6, 0, TAU); c.fill(); }
      c.restore();
    }
    c.restore();
    if (d > 0.8) glow(c, cx, GROUND - 130, 190, 'rgba(255,140,40,1)', 0.45 + 0.15 * Math.sin(F.t * 20));
  }

  function star(c, x, y, r, a, col) {
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath();
    for (let i = 0; i < 16; i++) { const rad = i % 2 ? r * 0.52 : r; c.lineTo(Math.cos(i * Math.PI / 8) * rad, Math.sin(i * Math.PI / 8) * rad); }
    c.closePath(); fsx(c, col, 3.4); c.restore();
  }

  function draw(ctx, G, V) {
    const F = G.fox, VW = V.VW, VH = V.VH, cx = carX(VW);
    ctx.save();
    if (F.shake > 0) ctx.translate(rnd(-1, 1) * F.shake * 0.5, rnd(-1, 1) * F.shake * 0.5);
    drawBG(ctx, F, VW, VH);
    drawCar(ctx, F, cx);
    // ---- volpe e mosse
    const fx = { djT: F.djT, shoot: F.shoot, en: F.en, t: F.t, vx: F.vx, vy: F.vy, on: F.on, face: F.face, inv: 0, atk: F.atk > 0, power: F.meter >= 100 ? 1 : 0, y: F.y };
    const lunge = F.atk > 0 ? Math.sin((1 - F.atk / F.atkT) * Math.PI) : 0;
    ctx.save(); ctx.translate(lunge * (F.atkType === 2 ? 70 : 34) * F.face, 0);
    DS.Fox.drawFox(ctx, fx, F.x); DS.Fox.drawOrbs(ctx, F, 0);
    if (F.atk > 0) {
      ctx.save(); ctx.translate(F.x, F.y); ctx.scale(1.3 * F.face, 1.3); ctx.lineCap = 'round';
      const sp = F.atkType === 2;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * lunge) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(26, -26, 40 + lunge * 20, -0.9, 0.5); ctx.stroke();
      if (sp) { ctx.strokeStyle = 'rgba(255,200,80,' + (0.8 * lunge) + ')'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(26, -26, 56 + lunge * 24, -1.1, 0.7); ctx.stroke(); }
      ctx.restore();
      glow(ctx, F.x + F.face * (60 + lunge * 60), F.y - 40, sp ? 140 : 70, sp ? 'rgba(255,200,80,1)' : 'rgba(255,240,170,1)', 0.65 * lunge);
    }
    if (F.meter >= 100) glow(ctx, F.x, F.y - 40, 90 + Math.sin(F.t * 12) * 10, 'rgba(255,210,90,1)', 0.45);
    ctx.restore();
    // ---- particelle, scoppi, testi
    for (const p of F.parts) {
      ctx.globalAlpha = clamp(p.life * 2, 0, 1);
      if (p.glow) glow(ctx, p.x, p.y, p.r * 5, p.col, 0.8);
      else if (p.sq) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.fillStyle = p.col; ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.lineWidth = 2; ctx.strokeStyle = OL; ctx.strokeRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fillStyle = p.col; ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    for (const b of F.bursts) {
      const k = 1 - b.life / (b.word === 'K.O.' ? 0.5 : 0.26), r = b.r * (0.6 + k * 0.7);
      ctx.globalAlpha = clamp(b.life * 5, 0, 1); star(ctx, b.x, b.y, r, b.a + k, k < 0.5 ? '#fff6a0' : '#ff9a2a');
      ctx.font = '900 ' + Math.round(r * 0.46) + 'px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = OL; ctx.strokeText(b.word, b.x, b.y + r * 0.16); ctx.fillStyle = '#e8283a'; ctx.fillText(b.word, b.x, b.y + r * 0.16);
      ctx.globalAlpha = 1;
    }
    for (const t of F.texts) { ctx.globalAlpha = clamp(t.life * 2, 0, 1); ctx.font = '900 ' + t.size + 'px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = OL; ctx.strokeText(t.s, t.x, t.y); ctx.fillStyle = t.col; ctx.fillText(t.s, t.x, t.y); ctx.globalAlpha = 1; }
    // ---- interfaccia da picchiaduro
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    const big = (s, x, y, sz, col, al) => { ctx.textAlign = al || 'center'; ctx.font = '900 ' + sz + 'px "Trebuchet MS",sans-serif'; ctx.lineWidth = sz * 0.17; ctx.strokeStyle = OL; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y); };
    const secs = String(Math.max(0, Math.ceil(F.time)));
    ctx.beginPath(); ctx.arc(VW / 2, 66, 46, 0, TAU); fsx(ctx, lg(ctx, 0, 20, 0, 112, ['#26307a', '#0e1244']), 5);
    ctx.beginPath(); ctx.arc(VW / 2, 66, 38, 0, TAU); ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
    big(secs, VW / 2 + 2, 86, 56, '#1a3a9a'); big(secs, VW / 2, 83, 56, F.time < 8 ? '#ff6a5a' : '#ffb347');
    const bw = Math.min(460, VW * 0.34), bx = VW - bw - 34, by = 34, frac = clamp(F.hp / F.max, 0, 1);
    ctx.save(); ctx.beginPath(); ctx.moveTo(bx - 12, by - 8); ctx.lineTo(bx + bw + 12, by - 8); ctx.lineTo(bx + bw, by + 30); ctx.lineTo(bx, by + 30); ctx.closePath(); fsx(ctx, '#150f30', 4);
    ctx.beginPath(); ctx.moveTo(bx - 2, by); ctx.lineTo(bx + bw + 2, by); ctx.lineTo(bx + bw - 6, by + 22); ctx.lineTo(bx + 6, by + 22); ctx.closePath(); ctx.fillStyle = '#5a1a3a'; ctx.fill(); ctx.clip();
    ctx.fillStyle = lg(ctx, 0, by, 0, by + 22, ['#fff3a0', '#ffb830', '#e8761f']); ctx.fillRect(bx, by, bw * frac, 22); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(bx, by + 2, bw * frac, 5);
    ctx.fillStyle = 'rgba(20,10,40,0.45)'; for (let i = 1; i < 10; i++) ctx.fillRect(bx + bw * i / 10, by, 2, 22); ctx.restore();
    big(F.veh.name, bx + bw, by + 60, 22, '#fff', 'right'); big(Math.round(100 - frac * 100) + '% distrutt' + F.veh.art, bx + bw, by + 84, 16, '#ffd877', 'right');
    const mw = 250; ctx.beginPath(); ctx.moveTo(22, 34); ctx.lineTo(22 + mw + 12, 34); ctx.lineTo(22 + mw, 62); ctx.lineTo(30, 62); ctx.closePath(); fsx(ctx, '#150f30', 4);
    ctx.save(); ctx.beginPath(); ctx.moveTo(30, 40); ctx.lineTo(22 + mw + 4, 40); ctx.lineTo(22 + mw - 4, 56); ctx.lineTo(34, 56); ctx.closePath(); ctx.fillStyle = '#16305a'; ctx.fill(); ctx.clip();
    ctx.fillStyle = F.meter >= 100 ? lg(ctx, 0, 40, 0, 56, ['#fff6b0', '#ffc030']) : lg(ctx, 0, 40, 0, 56, ['#9ae8ff', '#2a8ae0']); ctx.fillRect(26, 40, (mw - 4) * F.meter / 100, 16); ctx.restore();
    big(F.meter >= 100 ? 'X = MOSSA SPECIALE!' : 'ENERGIA', 30, 84, 18, F.meter >= 100 ? '#ffe38a' : '#fff', 'left');
    if (F.combo >= 3) { const k = 1 + Math.min(0.5, F.combo * 0.02) + F.lit * 0.15; ctx.save(); ctx.translate(30, 168); ctx.scale(k, k); big(String(F.combo), 0, 0, 58, '#ffe38a', 'left'); big('HIT COMBO', 4, 30, 24, '#fff', 'left'); ctx.restore(); }
    DS.Fox.drawEnergy(ctx, 30, 104, F.en);
    ctx.textAlign = 'center';
    if (F.state === 'ready') big(F.ready > 0.8 ? 'PRONTI?' : 'VIA!', VW / 2, VH / 2 - 60, F.ready > 0.8 ? 84 : 110, F.ready > 0.8 ? '#fff' : '#ffd34f');
    if (F.state === 'won') { F.koT = Math.min(1, F.koT + 0.016); big('K.O.', VW / 2, VH / 2 - 40, 60 + F.koT * 80, '#ff4a3a'); }
    if (F.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + F.flash * 0.6 + ')'; ctx.fillRect(0, 0, VW, VH); }
    ctx.restore();
  }

  function hud(G, $) {
    const F = G.fox;
    $('hearts').innerHTML = ''; $('score').textContent = ''; $('progress').classList.add('hidden'); $('goalnote').textContent = '';
    $('hint').textContent = F.state === 'play' && F.t < 9 ? 'Frecce: muoviti · SU due volte: doppio salto · SPAZIO: pugni e calci · X: mossa speciale · C: palla di energia' : '';
    $('combo').style.display = 'none'; $('energy').style.display = 'none'; $('xp').style.display = 'none'; $('bossbar').classList.add('hidden');
  }

  DS.Car = { init, update, draw, hud };
})();
