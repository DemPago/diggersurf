/* DiggerSurf — quadro bonus: demolisci la macchina (come lo stage bonus dei picchiaduro).
   30 secondi per ridurre un'auto a un rottame con pugni, calci e la mossa speciale. */
(function () {
  'use strict';
  const DS = (window.DS = window.DS || {});
  const A = DS.Audio;
  const OL = '#1c1530', TAU = Math.PI * 2, GROUND = 560;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  DS.FOXES.push({ id: 'car1', type: 'car', name: 'Rompi la macchina', after: 'vulcano', tagline: 'Quadro bonus: demolisci l\'auto in 30 secondi!' });

  function init(def, opt) {
    return {
      def, auto: !!(opt && opt.auto), t: 0, state: 'ready', ready: 1.6, time: 30, hp: 320, max: 320, x: 220, y: GROUND, vy: 0, on: true, onCar: false, face: 1, vx: 0,
      atk: 0, atkT: 0, atkType: 0, cool: 0, combo: 0, comboT: 0, best: 0, meter: 0, hits: [], parts: [], texts: [], shake: 0, flash: 0, hitstop: 0,
      spaceHeld: false, xHeld: false, jumpHeld: false, endT: 0, hitsN: 0, glassGone: false, lightsGone: false, doorGone: false, hoodGone: false, wheelGone: false, botT: 0,
    };
  }

  function text(F, x, y, s, col, size) { F.texts.push({ x, y, s, col, size: size || 30, life: 1 }); }
  function carX(VW) { return VW * 0.66; }
  function debris(F, x, y, n, col, big) { for (let i = 0; i < n; i++) F.parts.push({ x, y, vx: rnd(-1, 1) * (big ? 520 : 340), vy: -rnd(120, big ? 640 : 420), life: rnd(0.8, 1.6), r: rnd(3, big ? 14 : 8), col, g: 1500, rot: rnd(0, 6), vr: rnd(-12, 12), sq: Math.random() < 0.6 }); }
  function spark(F, x, y, n) { for (let i = 0; i < n; i++) F.parts.push({ x, y, vx: rnd(-1, 1) * 420, vy: rnd(-1, 0.3) * 420, life: rnd(0.15, 0.4), r: rnd(1.5, 3.5), col: '#ffe38a', g: 600, glow: true }); }

  const carTop = (F) => GROUND - (F.hoodGone ? 108 : 132) * (1 - 0.2 * clamp((1 - F.hp / F.max - 0.5) * 2, 0, 1));
  function hit(G, F, api, dmg, kind) {
    const VW = api.VW, cx = carX(VW);
    F.combo++; F.comboT = 0.8; F.best = Math.max(F.best, F.combo); F.hitsN++;
    const mult = 1 + Math.min(F.combo, 20) * 0.04;
    const d = Math.round(dmg * mult * 10) / 10;
    F.hp = Math.max(0, F.hp - d);
    F.meter = Math.min(100, F.meter + (kind === 'sp' ? 0 : 7));
    F.shake = kind === 'sp' ? 22 : 9; F.flash = kind === 'sp' ? 0.25 : 0; F.hitstop = kind === 'sp' ? 0.12 : 0.045;
    const lx = clamp(F.x - cx + rnd(-90, 110), -185, 185), ly = rnd(-165, -50);
    F.hits.push({ x: lx, y: ly, r: rnd(12, 20) + (kind === 'sp' ? 14 : 0), a: rnd(0, 6) });
    if (F.hits.length > 40) F.hits.shift();
    const wx = cx + lx, wy = GROUND + ly;
    spark(F, wx, wy, kind === 'sp' ? 22 : 9); debris(F, wx, wy, kind === 'sp' ? 14 : 4, '#8a3ad8', kind === 'sp');
    text(F, wx + rnd(-20, 20), wy - 60, kind === 'sp' ? 'SMASH!' : kind === 'st' ? 'SCHIACCIATA!' : F.combo >= 5 ? F.combo + ' HIT!' : String(Math.round(d)), kind === 'sp' ? '#ffe38a' : '#fff', kind === 'sp' ? 54 : 28);
    A.sfx(kind === 'sp' ? 'boom' : 'clink');
    const f = 1 - F.hp / F.max;
    if (!F.glassGone && f > 0.3) { F.glassGone = true; debris(F, cx, GROUND - 160, 18, '#bfe6ff', false); text(F, cx, GROUND - 210, 'PARABREZZA!', '#ffd34f', 34); }
    if (!F.lightsGone && f > 0.45) { F.lightsGone = true; spark(F, cx - 140, GROUND - 80, 14); spark(F, cx + 140, GROUND - 80, 14); text(F, cx, GROUND - 250, 'FARI!', '#ffd34f', 34); }
    if (!F.hoodGone && f > 0.6) { F.hoodGone = true; debris(F, cx, GROUND - 120, 16, '#7a3ad0', true); text(F, cx, GROUND - 210, 'COFANO!', '#ffd34f', 34); }
    if (!F.doorGone && f > 0.72) { F.doorGone = true; debris(F, cx - 176, GROUND - 140, 12, '#6a2ec0', true); text(F, cx - 176, GROUND - 190, 'SPECCHIETTO!', '#ffd34f', 30); }
    if (!F.wheelGone && f > 0.85) { F.wheelGone = true; debris(F, cx - 186, GROUND - 30, 12, '#222', true); text(F, cx - 186, GROUND - 120, 'RUOTA!', '#ffd34f', 34); }
  }

  function update(G, dt, keys, api) {
    const F = G.fox, VW = api.VW, cx = carX(VW);
    for (const p of F.parts) { p.life -= dt; if (p.g) p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > GROUND - 2 && p.g) { p.y = GROUND - 2; p.vy *= -0.35; p.vx *= 0.7; } if (p.vr) p.rot += p.vr * dt; }
    F.parts = F.parts.filter((p) => p.life > 0);
    for (const t of F.texts) { t.life -= dt * 1.2; t.y -= 50 * dt; }
    F.texts = F.texts.filter((t) => t.life > 0);
    F.shake = Math.max(0, F.shake - dt * 45); F.flash = Math.max(0, F.flash - dt * 1.4);
    if (F.hitstop > 0) { F.hitstop -= dt; return; }
    F.t += dt; G.t = F.t;
    if (F.state === 'ready') { F.ready -= dt; if (F.ready <= 0) F.state = 'play'; }
    const f = 1 - F.hp / F.max;
    if (f > 0.5 && Math.random() < dt * (10 + f * 30)) F.parts.push({ x: cx + rnd(-60, 60), y: carTop(F) + 10, vx: rnd(-20, 20), vy: -rnd(60, 150), life: rnd(0.7, 1.3), r: rnd(8, 20), col: f > 0.75 ? 'rgba(40,30,40,0.7)' : 'rgba(150,150,160,0.6)' });
    if (f > 0.8 && Math.random() < dt * 40) F.parts.push({ x: cx + rnd(-70, 70), y: carTop(F) + 14, vx: rnd(-30, 30), vy: -rnd(100, 240), life: rnd(0.3, 0.6), r: rnd(6, 14), col: Math.random() < 0.5 ? 'rgba(255,160,40,0.85)' : 'rgba(255,90,30,0.85)', glow: true });
    let L = keys.ArrowLeft || keys.KeyA, R = keys.ArrowRight || keys.KeyD, J = keys.ArrowUp || keys.KeyW, S = keys.Space, X = keys.KeyX || keys.KeyZ;
    const playing = F.state === 'play';
    if (F.auto && playing) { F.botT -= dt; R = F.x < cx - 235 ? 1 : 0; L = F.x > cx - 215 ? 1 : 0; S = F.botT < 0.06; if (F.botT < 0) F.botT = 0.13; X = F.meter >= 100; }
    if (!playing) { L = R = J = S = X = 0; }
    const want = (R ? 1 : 0) - (L ? 1 : 0), top = carTop(F);
    F.vx += (want * 380 - F.vx) * Math.min(1, dt * 12);
    if (J && !F.jumpHeld && F.on) { F.vy = -900; F.on = false; F.onCar = false; A.sfx('splash'); }
    F.jumpHeld = !!J;
    if (!J && F.vy < -300) F.vy += 2600 * dt;
    const prevY = F.y; F.vy += 2300 * dt; F.x = clamp(F.x + F.vx * dt, 70, VW - 70);
    if (F.onCar && F.on) { F.y = top; F.vy = 0; if (Math.abs(F.x - cx) > 205) { F.on = false; F.onCar = false; } }
    else {
      F.y += F.vy * dt; F.on = false; F.onCar = false;
      if (F.y >= GROUND) { F.y = GROUND; F.vy = 0; F.on = true; }
      if (F.vy >= 0 && Math.abs(F.x - cx) < 205 && prevY <= top + 2 && F.y >= top) {
        const hard = F.vy > 380; F.y = top; F.vy = 0; F.on = true; F.onCar = true;
        if (hard && playing) hit(G, F, api, 9, 'st');
      }
      if (F.y > top + 6 && Math.abs(F.x - cx) < 222) F.x = F.x < cx ? cx - 222 : cx + 222;
    }
    F.face = F.x < cx ? 1 : -1;
    if (F.state === 'won' || F.state === 'lost') { F.endT -= dt; return; }
    if (!playing) return;
    F.time -= dt; F.comboT -= dt; if (F.comboT <= 0) F.combo = 0;
    F.cool -= dt; F.atk = Math.max(0, F.atk - dt);
    const reach = Math.abs(F.x - cx) < 245;
    if (S && !F.spaceHeld && F.cool <= 0) {
      F.spaceHeld = true; F.atkType = 1 - F.atkType; F.atk = 0.2; F.atkT = F.atk; F.cool = 0.12;
      if (reach) hit(G, F, api, F.atkType ? 3.4 : 4.2, 'n'); else { A.sfx('splash'); text(F, F.x + 70 * F.face, F.y - 100, 'troppo lontano!', '#fff', 20); }
    }
    if (!S) F.spaceHeld = false;
    if (X && !F.xHeld && F.meter >= 100 && reach) { F.xHeld = true; F.meter = 0; F.atk = 0.4; F.atkT = F.atk; F.atkType = 2; hit(G, F, api, 24, 'sp'); }
    if (!X) F.xHeld = false;
    if (F.hp <= 0) {
      F.state = 'won'; F.endT = 2.2; F.flash = 0.5; F.shake = 30; debris(F, cx, GROUND - 90, 40, '#8a3ad8', true); spark(F, cx, GROUND - 90, 40); A.sfx('boom');
      const bonus = Math.round(F.time * 100) + F.best * 50; G.score += 1000 + bonus; F.summary = 'Auto distrutta con ' + Math.round(F.time) + ' secondi di anticipo · combo massima ' + F.best;
      text(F, cx, GROUND - 250, F.time > 15 ? 'PERFETTO!' : 'DISTRUTTA!', '#ffe38a', 64);
      setTimeout(() => api.end(true, F), 1900);
    } else if (F.time <= 0) {
      F.state = 'lost'; F.endT = 1; G.score += Math.round((1 - F.hp / F.max) * 500); F.summary = 'Tempo scaduto: danni al ' + Math.round((1 - F.hp / F.max) * 100) + '%';
      text(F, cx, GROUND - 250, 'TEMPO!', '#ff9a7a', 64);
      setTimeout(() => api.end(false, F), 1200);
    }
  }

  /* ------------------------------------------------------------ disegno */
  function glow(c, x, y, r, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }
  function fsx(c, fill, lw) { c.fillStyle = fill; c.fill(); c.lineWidth = lw || 3; c.strokeStyle = OL; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }

  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawBG(c, F, VW, VH) {
    const HZ = 330;
    let g = c.createLinearGradient(0, 0, 0, HZ); g.addColorStop(0, '#3f8fe0'); g.addColorStop(1, '#c4e6ff'); c.fillStyle = g; c.fillRect(0, 0, VW, HZ);
    for (let i = 0; i < 9; i++) {                                       // nuvole
      const x = ((i * 241 + F.t * (6 + i % 3 * 3)) % (VW + 300)) - 150, y = 50 + (i * 53) % 190, w = 90 + (i * 37) % 80;
      c.fillStyle = 'rgba(255,255,255,0.8)'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + (k - 2) * w * 0.3, y + (k % 2) * 8, w * 0.32, w * 0.16, 0, 0, TAU); c.fill(); }
    }
    g = c.createLinearGradient(0, HZ, 0, 540); g.addColorStop(0, '#2e6cc0'); g.addColorStop(1, '#0f2f78'); c.fillStyle = g; c.fillRect(0, HZ, VW, 210);
    c.strokeStyle = 'rgba(190,225,255,0.28)'; c.lineWidth = 2;
    for (let r = 0; r < 14; r++) for (let q = 0; q < 16; q++) { const y = HZ + 8 + r * 15 + (r * r) * 0.25, x = (q * 130 + r * 47 + F.t * (10 + r)) % (VW + 130) - 60; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 18, y - 3 - r * 0.2, x + 36 + r, y); c.stroke(); }
    c.fillStyle = '#1f6a4a'; c.beginPath(); c.moveTo(VW * 0.62, HZ); c.quadraticCurveTo(VW * 0.74, HZ - 46, VW * 0.9, HZ); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(0, HZ - 1, VW, 3);
    // yacht sulla destra
    c.beginPath(); c.moveTo(VW - 230, 330); c.lineTo(VW + 10, 250); c.lineTo(VW + 10, 520); c.lineTo(VW - 120, 500); c.closePath(); fsx(c, lg(c, 0, 250, 0, 520, ['#ffffff', '#c8d8ea']), 3.4);
    c.fillStyle = '#3a6ac0'; c.fillRect(VW - 190, 372, 190, 10); rr(c, VW - 92, 390, 40, 26, 6); fsx(c, '#7ab4e8', 2.6);
    c.strokeStyle = '#d8d8e0'; c.lineWidth = 6; c.beginPath(); c.moveTo(VW - 60, 250); c.lineTo(VW - 60, 120); c.stroke();
    c.beginPath(); c.moveTo(VW - 56, 124); c.quadraticCurveTo(VW - 30, 118 + Math.sin(F.t * 4) * 4, VW, 130); c.lineTo(VW, 172); c.quadraticCurveTo(VW - 30, 160, VW - 56, 168); c.closePath(); fsx(c, '#e8483a', 2.6);
    // molo di legno
    g = c.createLinearGradient(0, 520, 0, VH); g.addColorStop(0, '#d89a60'); g.addColorStop(1, '#7a4a2a'); c.fillStyle = g; c.fillRect(0, 520, VW, VH - 520);
    c.fillStyle = '#6a3e22'; c.fillRect(0, 520, VW, 8);
    c.strokeStyle = 'rgba(70,36,16,0.6)'; c.lineWidth = 2.4;
    for (let r = 0; r < 5; r++) { const y = 528 + r * r * 5 + r * 30; c.beginPath(); c.moveTo(0, y); c.lineTo(VW, y); c.stroke(); const off = (r % 2) * 70; for (let x = -off; x < VW + 140; x += 140 + r * 14) { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 12 - r * 4, y + 30 + r * 10); c.stroke(); } }
    c.fillStyle = 'rgba(255,230,180,0.12)'; c.fillRect(0, 528, VW, 14);
  }

  function drawCar(c, F, cx) {
    const d = 1 - F.hp / F.max, sq = 1 - 0.2 * clamp((d - 0.5) * 2, 0, 1);
    const PUR = ['#d6a2ff', '#8a48e0', '#4a1f92'], DARK = '#2a1260';
    c.save(); c.translate(cx + rnd(-1, 1) * F.shake * 0.4, GROUND);
    c.fillStyle = 'rgba(30,20,50,0.38)'; c.beginPath(); c.ellipse(0, 8, 262, 20, 0, 0, TAU); c.fill();
    c.scale(1, sq); if (F.wheelGone) c.rotate(-0.03);
    const wheel = (x, gone) => {
      if (gone) { c.beginPath(); c.rect(x - 8, -24, 16, 24); fsx(c, '#555', 3); return; }
      rr(c, x - 23, -70, 46, 70, 12); fsx(c, lg(c, x - 23, 0, x + 23, 0, ['#0e0c14', '#3a3646', '#0e0c14']), 4);
      c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x - 15, -60, 5, 50); c.beginPath(); c.ellipse(x, -36, 9, 20, 0, 0, TAU); fsx(c, '#aeb6c8', 2.4);
    };
    wheel(-188, F.wheelGone); wheel(188, false);
    // paraurti e pannello frontale
    rr(c, -224, -60, 448, 52, 16); fsx(c, lg(c, 0, -60, 0, -8, [PUR[1], PUR[2], DARK]), 4.4);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-210, -54, 420, 4);
    rr(c, -120, -24, 240, 9, 4); c.fillStyle = '#16102a'; c.fill();
    rr(c, -38, -48, 76, 26, 4); fsx(c, '#27489c', 2.6); c.fillStyle = '#fff'; c.font = '800 15px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.fillText('DS-27', 0, -29);
    rr(c, -216, -50, 34, 17, 6); fsx(c, '#ff9a2a', 2.4); rr(c, 182, -50, 34, 17, 6); fsx(c, '#ff9a2a', 2.4);
    rr(c, -216, -96, 432, 48, 14); fsx(c, lg(c, 0, -96, 0, -48, [PUR[0], PUR[1], PUR[2]]), 4.4);
    // griglia
    rr(c, -74, -92, 148, 38, 7); fsx(c, '#171126', 3.4); c.strokeStyle = 'rgba(200,190,230,0.7)'; c.lineWidth = 2;
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(-70, -92 + i * 6.3); c.lineTo(70, -92 + i * 6.3); c.stroke(); }
    c.beginPath(); c.arc(0, -73, 9, 0, TAU); fsx(c, lg(c, -8, -82, 8, -64, ['#fff', '#8a95a8']), 2.6);
    // fari
    for (const sx of [-1, 1]) {
      const x0 = sx < 0 ? -204 : 94; rr(c, x0, -100, 110, 34, 14);
      if (F.lightsGone) {
        fsx(c, '#241a34', 3.4); c.strokeStyle = 'rgba(220,235,255,0.9)'; c.lineWidth = 2; c.beginPath();
        for (let k = 0; k < 6; k++) { c.moveTo(x0 + 55, -83); c.lineTo(x0 + 55 + Math.cos(k * 1.1 + sx) * 52, -83 + Math.sin(k * 1.1 + sx) * 15); } c.stroke();
      } else {
        fsx(c, lg(c, 0, -100, 0, -66, ['#ffffff', '#cfe4ff', '#8aa8d8']), 3.4); c.beginPath(); c.ellipse(x0 + 55, -83, 30, 9, 0, 0, TAU); c.fillStyle = 'rgba(255,255,230,0.9)'; c.fill();
        glow(c, x0 + 55, -83, 90, 'rgba(255,250,200,1)', 0.28);
      }
    }
    // cofano
    const hood = () => { c.beginPath(); c.moveTo(-210, -98); c.lineTo(210, -98); c.lineTo(166, -140); c.lineTo(-166, -140); c.closePath(); };
    if (!F.hoodGone) {
      hood(); fsx(c, lg(c, 0, -140, 0, -98, ['#e8c8ff', PUR[0], PUR[1]]), 4.4);
      c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-70, -99); c.lineTo(-48, -138); c.moveTo(70, -99); c.lineTo(48, -138); c.stroke();
      if (d > 0.4) { c.strokeStyle = 'rgba(30,8,60,0.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-120, -102); c.lineTo(-96, -120); c.lineTo(-110, -136); c.moveTo(90, -102); c.lineTo(110, -118); c.lineTo(96, -138); c.stroke(); }
    } else {
      hood(); fsx(c, '#1a1224', 4); c.fillStyle = '#4a4660'; c.fillRect(-90, -128, 180, 22); c.fillStyle = '#ff8a2a'; c.fillRect(-60, -124, 120, 6);
      c.strokeStyle = '#9aa4b8'; c.lineWidth = 6; c.beginPath(); c.moveTo(-130, -112); c.lineTo(-100, -134); c.moveTo(130, -112); c.lineTo(100, -134); c.stroke();
    }
    // parabrezza e abitacolo (decappottabile)
    c.beginPath(); c.moveTo(-170, -140); c.lineTo(170, -140); c.lineTo(138, -190); c.lineTo(-138, -190); c.closePath(); fsx(c, '#3a1a78', 4.4);
    c.beginPath(); c.moveTo(-156, -144); c.lineTo(156, -144); c.lineTo(128, -184); c.lineTo(-128, -184); c.closePath();
    if (!F.glassGone) {
      fsx(c, lg(c, 0, -184, 0, -144, ['#e8f6ff', '#7ab0e0', '#3a6aa8']), 2.6); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 6; c.beginPath(); c.moveTo(-90, -146); c.lineTo(-50, -182); c.moveTo(-30, -146); c.lineTo(10, -182); c.stroke();
      if (d > 0.15) { c.strokeStyle = 'rgba(20,30,60,0.85)'; c.lineWidth = 1.8; c.beginPath(); for (let k = 0; k < 7; k++) { c.moveTo(40, -166); c.lineTo(40 + Math.cos(k * 0.95) * 90, -166 + Math.sin(k * 0.95) * 24); } c.stroke(); }
    } else {
      fsx(c, '#2a2a3c', 2.6); rr(c, -92, -182, 56, 36, 10); fsx(c, '#5a2aa8', 2.6); rr(c, 34, -182, 56, 36, 10); fsx(c, '#5a2aa8', 2.6);
      c.fillStyle = 'rgba(190,225,250,0.95)'; c.strokeStyle = OL; c.lineWidth = 2;
      for (let k = 0; k < 16; k++) { const x = -150 + k * 19, h = 12 + (k * 7) % 22; c.beginPath(); c.moveTo(x, -144); c.lineTo(x + 9, -144 - h); c.lineTo(x + 18, -144); c.closePath(); c.fill(); c.stroke(); }
    }
    // specchietti
    rr(c, 172, -156, 30, 16, 6); fsx(c, PUR[1], 2.8); if (!F.doorGone) { rr(c, -202, -156, 30, 16, 6); fsx(c, PUR[1], 2.8); }
    // ammaccature
    for (const h of F.hits) {
      c.save(); c.translate(h.x, h.y); c.rotate(h.a);
      c.beginPath(); c.ellipse(0, 0, h.r, h.r * 0.7, 0, 0, TAU); c.fillStyle = 'rgba(30,6,60,0.5)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,230,255,0.5)'; c.beginPath(); c.arc(0, 0, h.r * 0.8, Math.PI * 1.1, Math.PI * 1.7); c.stroke();
      c.strokeStyle = 'rgba(15,0,30,0.85)'; c.lineWidth = 2; c.beginPath(); for (let k = 0; k < 4; k++) { const a = k * 1.6 + 0.4; c.moveTo(0, 0); c.lineTo(Math.cos(a) * h.r * 1.5, Math.sin(a) * h.r * 1.1); } c.stroke(); c.restore();
    }
    c.restore();
    if (d > 0.8) glow(c, cx, GROUND - 110, 150, 'rgba(255,140,40,1)', 0.45 + 0.15 * Math.sin(F.t * 20));
  }

  function lg(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }

  function draw(ctx, G, V) {
    const F = G.fox, VW = V.VW, VH = V.VH, cx = carX(VW);
    ctx.save();
    if (F.shake > 0) ctx.translate(rnd(-1, 1) * F.shake * 0.5, rnd(-1, 1) * F.shake * 0.5);
    drawBG(ctx, F, VW, VH);
    drawCar(ctx, F, cx);
    // volpe lottatrice
    const fx = { t: F.t, vx: F.vx, vy: F.vy, on: F.on, face: F.face, inv: 0, power: F.meter >= 100 ? 1 : 0, y: F.y };
    const lunge = F.atk > 0 ? Math.sin((1 - F.atk / F.atkT) * Math.PI) : 0;
    ctx.save(); ctx.translate(lunge * (F.atkType === 2 ? 60 : 26) * F.face, 0);
    DS.Fox.drawFox(ctx, fx, F.x);
    if (F.atk > 0) {                                              // pugno o calcio in avanti
      ctx.save(); ctx.translate(F.x, F.y); ctx.scale(1.25 * F.face, 1.25); ctx.lineCap = 'round';
      if (F.atkType === 1) { ctx.beginPath(); ctx.moveTo(8, -26); ctx.lineTo(8 + lunge * 46, -36); ctx.lineWidth = 11; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 6.4; ctx.strokeStyle = '#e8761f'; ctx.stroke(); ctx.beginPath(); ctx.arc(10 + lunge * 46, -36, 8, 0, TAU); fsx(ctx, '#fff3dc', 3); }
      else { ctx.beginPath(); ctx.moveTo(2, -14); ctx.lineTo(2 + lunge * 56, -26); ctx.lineWidth = 12; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 7; ctx.strokeStyle = '#d8731f'; ctx.stroke(); ctx.beginPath(); ctx.ellipse(6 + lunge * 56, -26, 9, 6, 0, 0, TAU); fsx(ctx, '#3a2a2a', 2.6); }
      glow(ctx, 40 + lunge * 50, -30, 50, 'rgba(255,240,170,1)', 0.7 * lunge); ctx.restore();
    }
    ctx.restore();
    for (const p of F.parts) {
      ctx.globalAlpha = clamp(p.life * 2, 0, 1);
      if (p.glow) glow(ctx, p.x, p.y, p.r * 5, p.col, 0.8);
      if (p.sq) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0); ctx.fillStyle = p.col; ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.lineWidth = 2; ctx.strokeStyle = OL; ctx.strokeRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fillStyle = p.col; ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    for (const t of F.texts) { ctx.globalAlpha = clamp(t.life * 2, 0, 1); ctx.font = '900 ' + t.size + 'px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = OL; ctx.strokeText(t.s, t.x, t.y); ctx.fillStyle = t.col; ctx.fillText(t.s, t.x, t.y); ctx.globalAlpha = 1; }
    // interfaccia da picchiaduro
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    const big = (s, x, y, sz, col) => { ctx.font = '900 ' + sz + 'px "Trebuchet MS",sans-serif'; ctx.lineWidth = sz * 0.16; ctx.strokeStyle = OL; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y); };
    big(String(Math.max(0, Math.ceil(F.time))), VW / 2 + 4, 132, 68, '#1a3a9a'); big(String(Math.max(0, Math.ceil(F.time))), VW / 2, 128, 68, F.time < 8 ? '#ff6a5a' : '#ffb347');
    const bw = Math.min(420, VW * 0.32), bx = VW - bw - 24, by = 26, frac = clamp(F.hp / F.max, 0, 1);
    ctx.fillStyle = OL; ctx.fillRect(bx - 4, by - 4, bw + 8, 30); ctx.fillStyle = '#5a1a2a'; ctx.fillRect(bx, by, bw, 22);
    const bg = ctx.createLinearGradient(0, by, 0, by + 22); bg.addColorStop(0, '#ffe38a'); bg.addColorStop(1, '#e8761f'); ctx.fillStyle = bg; ctx.fillRect(bx, by, bw * frac, 22);
    ctx.textAlign = 'right'; big('AUTO ' + Math.round(100 - frac * 100) + '% DISTRUTTA', bx + bw, by + 58, 18, '#fff'); ctx.textAlign = 'center';
    const mw = 220; ctx.fillStyle = OL; ctx.fillRect(24 - 4, 26 - 4, mw + 8, 22); ctx.fillStyle = '#1a3a5a'; ctx.fillRect(24, 26, mw, 14); ctx.fillStyle = F.meter >= 100 ? '#ffe38a' : '#4ac8ff'; ctx.fillRect(24, 26, mw * F.meter / 100, 14);
    ctx.textAlign = 'left'; big(F.meter >= 100 ? 'X = MOSSA SPECIALE!' : 'Energia speciale', 24, 66, 16, '#fff'); ctx.textAlign = 'center';
    if (F.combo >= 3) big(F.combo + ' HIT COMBO', VW * 0.2, 150, 30, '#ffe38a');
    if (F.state === 'ready') big(F.ready > 0.7 ? 'PRONTI?' : 'ROMPI LA MACCHINA!', VW / 2, VH / 2 - 40, F.ready > 0.7 ? 80 : 64, '#fff');
    if (F.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + F.flash * 0.6 + ')'; ctx.fillRect(0, 0, VW, VH); }
    ctx.restore();
  }

  function hud(G, $) {
    const F = G.fox;
    $('hearts').innerHTML = ''; $('score').textContent = G.score; $('progress').classList.add('hidden'); $('goalnote').textContent = '';
    $('hint').textContent = F.state === 'play' && F.t < 9 ? 'Frecce: muoviti · SU: salta (anche sul cofano!) · SPAZIO: pugni e calci · X: mossa speciale a barra piena' : '';
    $('combo').style.display = 'none'; $('energy').style.display = 'none'; $('xp').style.display = 'none'; $('bossbar').classList.add('hidden');
  }

  DS.Car = { init, update, draw, hud };
})();
