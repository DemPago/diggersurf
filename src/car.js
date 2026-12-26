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
      def, auto: !!(opt && opt.auto), t: 0, state: 'ready', ready: 1.6, time: 30, hp: 320, max: 320, x: 220, face: 1, vx: 0,
      atk: 0, atkT: 0, atkType: 0, cool: 0, combo: 0, comboT: 0, best: 0, meter: 0, hits: [], parts: [], texts: [], shake: 0, flash: 0, hitstop: 0,
      spaceHeld: false, xHeld: false, endT: 0, hitsN: 0, doorGone: false, hoodGone: false, wheelGone: false, botT: 0,
    };
  }

  function text(F, x, y, s, col, size) { F.texts.push({ x, y, s, col, size: size || 30, life: 1 }); }
  function carX(VW) { return VW * 0.66; }
  function debris(F, x, y, n, col, big) { for (let i = 0; i < n; i++) F.parts.push({ x, y, vx: rnd(-1, 1) * (big ? 520 : 340), vy: -rnd(120, big ? 640 : 420), life: rnd(0.8, 1.6), r: rnd(3, big ? 14 : 8), col, g: 1500, rot: rnd(0, 6), vr: rnd(-12, 12), sq: Math.random() < 0.6 }); }
  function spark(F, x, y, n) { for (let i = 0; i < n; i++) F.parts.push({ x, y, vx: rnd(-1, 1) * 420, vy: rnd(-1, 0.3) * 420, life: rnd(0.15, 0.4), r: rnd(1.5, 3.5), col: '#ffe38a', g: 600, glow: true }); }

  function hit(G, F, api, dmg, kind) {
    const VW = api.VW, cx = carX(VW);
    F.combo++; F.comboT = 0.8; F.best = Math.max(F.best, F.combo); F.hitsN++;
    const mult = 1 + Math.min(F.combo, 20) * 0.04;
    const d = Math.round(dmg * mult * 10) / 10;
    F.hp = Math.max(0, F.hp - d);
    F.meter = Math.min(100, F.meter + (kind === 'sp' ? 0 : 7));
    F.shake = kind === 'sp' ? 22 : 9; F.flash = kind === 'sp' ? 0.25 : 0; F.hitstop = kind === 'sp' ? 0.12 : 0.045;
    const lx = rnd(-120, 150), ly = rnd(-100, -38);
    F.hits.push({ x: lx, y: ly, r: rnd(12, 20) + (kind === 'sp' ? 14 : 0), a: rnd(0, 6) });
    if (F.hits.length > 40) F.hits.shift();
    const wx = cx - lx, wy = GROUND + ly;            // l'auto è specchiata: la parte anteriore guarda la volpe
    spark(F, wx, wy, kind === 'sp' ? 22 : 9); debris(F, wx, wy, kind === 'sp' ? 14 : 4, '#d8283a', kind === 'sp');
    text(F, wx + rnd(-20, 20), wy - 60, kind === 'sp' ? 'SMASH!' : F.combo >= 5 ? F.combo + ' HIT!' : String(Math.round(d)), kind === 'sp' ? '#ffe38a' : '#fff', kind === 'sp' ? 54 : 28);
    A.sfx(kind === 'sp' ? 'boom' : 'clink');
    const f = 1 - F.hp / F.max;
    if (!F.hoodGone && f > 0.45) { F.hoodGone = true; debris(F, cx - 150, GROUND - 90, 12, '#b81f2e', true); text(F, cx - 150, GROUND - 150, 'COFANO!', '#ffd34f', 34); }
    if (!F.doorGone && f > 0.62) { F.doorGone = true; debris(F, cx + 20, GROUND - 60, 14, '#c0202e', true); text(F, cx, GROUND - 160, 'PORTIERA!', '#ffd34f', 34); }
    if (!F.wheelGone && f > 0.8) { F.wheelGone = true; debris(F, cx - 100, GROUND - 30, 12, '#222', true); text(F, cx - 100, GROUND - 120, 'RUOTA!', '#ffd34f', 34); }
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
    // fumo e fuoco dal motore man mano che l'auto si rovina
    const f = 1 - F.hp / F.max;
    if (f > 0.5 && Math.random() < dt * (10 + f * 30)) F.parts.push({ x: cx - 140 + rnd(-10, 10), y: GROUND - 100, vx: rnd(-20, 20), vy: -rnd(60, 150), life: rnd(0.7, 1.3), r: rnd(8, 20), col: f > 0.75 ? 'rgba(40,30,30,0.7)' : 'rgba(120,120,130,0.6)' });
    if (f > 0.8 && Math.random() < dt * 40) F.parts.push({ x: cx - 140 + rnd(-24, 24), y: GROUND - 90, vx: rnd(-30, 30), vy: -rnd(100, 240), life: rnd(0.3, 0.6), r: rnd(6, 14), col: Math.random() < 0.5 ? 'rgba(255,160,40,0.85)' : 'rgba(255,90,30,0.85)', glow: true });
    if (F.state === 'won' || F.state === 'lost') { F.endT -= dt; return; }
    if (F.state !== 'play') return;
    F.time -= dt; F.comboT -= dt; if (F.comboT <= 0) F.combo = 0;
    F.cool -= dt; F.atk = Math.max(0, F.atk - dt);
    // comandi
    let L = keys.ArrowLeft || keys.KeyA, R = keys.ArrowRight || keys.KeyD, S = keys.Space, X = keys.KeyX || keys.KeyZ;
    if (F.auto) { F.botT -= dt; R = F.x < cx - 215 ? 1 : 0; L = F.x > cx - 185 ? 1 : 0; S = F.botT < 0.06; if (F.botT < 0) F.botT = 0.13; X = F.meter >= 100; }
    const want = (R ? 1 : 0) - (L ? 1 : 0);
    F.vx += (want * 360 - F.vx) * Math.min(1, dt * 12); F.x = clamp(F.x + F.vx * dt, 80, cx - 150);
    const reach = cx - F.x < 235;
    if (S && !F.spaceHeld && F.cool <= 0) {
      F.spaceHeld = true; F.atkType = 1 - F.atkType; F.atk = 0.2; F.atkT = F.atk; F.cool = 0.12;
      if (reach) hit(G, F, api, F.atkType ? 3.4 : 4.2, 'n'); else { A.sfx('splash'); text(F, F.x + 70, GROUND - 100, 'troppo lontano!', '#fff', 20); }
    }
    if (!S) F.spaceHeld = false;
    if (X && !F.xHeld && F.meter >= 100 && reach) { F.xHeld = true; F.meter = 0; F.atk = 0.4; F.atkT = F.atk; F.atkType = 2; hit(G, F, api, 24, 'sp'); }
    if (!X) F.xHeld = false;
    if (F.hp <= 0) {
      F.state = 'won'; F.endT = 2.2; F.flash = 0.5; F.shake = 30; debris(F, cx, GROUND - 60, 40, '#d8283a', true); spark(F, cx, GROUND - 60, 40); A.sfx('boom');
      const bonus = Math.round(F.time * 100) + F.best * 50; G.score += 1000 + bonus; F.summary = 'Auto distrutta con ' + Math.round(F.time) + ' secondi di anticipo · combo massima ' + F.best;
      text(F, cx, GROUND - 200, F.time > 15 ? 'PERFETTO!' : 'DISTRUTTA!', '#ffe38a', 64);
      setTimeout(() => api.end(true, F), 1900);
    } else if (F.time <= 0) {
      F.state = 'lost'; F.endT = 1; G.score += Math.round((1 - F.hp / F.max) * 500); F.summary = 'Tempo scaduto: danni al ' + Math.round((1 - F.hp / F.max) * 100) + '%';
      text(F, cx, GROUND - 200, 'TEMPO!', '#ff9a7a', 64);
      setTimeout(() => api.end(false, F), 1200);
    }
  }

  /* ------------------------------------------------------------ disegno */
  function glow(c, x, y, r, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }
  function fsx(c, fill, lw) { c.fillStyle = fill; c.fill(); c.lineWidth = lw || 3; c.strokeStyle = OL; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }

  function drawBG(c, F, VW, VH) {
    const g = c.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, '#1a1448'); g.addColorStop(0.55, '#7a2a6a'); g.addColorStop(1, '#f08a5a'); c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    glow(c, VW * 0.5, 420, 420, 'rgba(255,170,120,1)', 0.45);
    // grattacieli con finestre
    for (let k = 0; k < 14; k++) {
      const x = k * (VW / 12) - 40, h = 160 + ((k * 73) % 150), w = VW / 12 - 6;
      c.fillStyle = '#1b1238'; c.fillRect(x, GROUND - h, w, h + 4);
      for (let r = 0; r < h / 26; r++) for (let q = 0; q < w / 22; q++) if (((k * 7 + r * 3 + q * 5) % 5) < 2) { c.fillStyle = 'rgba(255,214,120,0.6)'; c.fillRect(x + 8 + q * 22, GROUND - h + 12 + r * 26, 10, 12); }
    }
    // folla che fa il tifo
    for (let i = 0; i < 40; i++) {
      const x = i * (VW / 38) + 10, bob = Math.sin(F.t * (4 + (i % 5)) + i) * (F.hitsN > 0 ? 7 : 3), y = GROUND - 8 + bob;
      c.fillStyle = ['#241a40', '#2e1c3c', '#1c1c48'][i % 3]; c.beginPath(); c.arc(x, y - 28, 11, 0, TAU); c.fill(); c.fillRect(x - 11, y - 20, 22, 30);
      if (i % 4 === 0) { c.strokeStyle = '#241a40'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 8, y - 14); c.lineTo(x + 18, y - 34 - bob * 2); c.stroke(); }
    }
    // asfalto
    const gg = c.createLinearGradient(0, GROUND, 0, VH); gg.addColorStop(0, '#4a4458'); gg.addColorStop(1, '#1c1828'); c.fillStyle = gg; c.fillRect(0, GROUND, VW, VH - GROUND);
    c.fillStyle = 'rgba(255,255,255,0.5)'; for (let x = 0; x < VW; x += 160) c.fillRect(x, GROUND + 70, 90, 8);
    c.fillStyle = '#6a6478'; c.fillRect(0, GROUND, VW, 6);
  }

  function drawCar(c, F, cx) {
    const d = 1 - F.hp / F.max, sq = 1 - 0.2 * clamp((d - 0.5) * 2, 0, 1);
    c.save(); c.translate(cx + rnd(-1, 1) * F.shake * 0.4, GROUND);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(0, 2, 230, 14, 0, 0, TAU); c.fill();
    c.scale(-1, sq);                                               // la parte anteriore guarda la volpe
    if (F.wheelGone) c.rotate(-0.045);
    const wheel = (x) => { c.beginPath(); c.arc(x, -32, 32, 0, TAU); fsx(c, '#1a1a22', 4); c.beginPath(); c.arc(x, -32, 17, 0, TAU); fsx(c, lg(c, x - 14, -46, x + 14, -18, ['#e8eef6', '#8a95a8']), 2.6); c.fillStyle = '#4a5468'; c.beginPath(); c.arc(x, -32, 5, 0, TAU); c.fill(); };
    wheel(-110); if (!F.wheelGone) wheel(112);
    const body = lg(c, 0, -130, 0, -28, ['#ff6a78', '#d8283a', '#8a1220']);
    // corpo basso
    c.beginPath(); c.moveTo(-196, -28); c.lineTo(-196, -66); c.quadraticCurveTo(-192, -78, -176, -80); c.lineTo(80, -82); c.quadraticCurveTo(150, -82, 180, -68); c.quadraticCurveTo(204, -60, 204, -42); c.lineTo(204, -28); c.closePath(); fsx(c, body, 4.4);
    // abitacolo
    c.beginPath(); c.moveTo(-104, -82); c.lineTo(-72, -124); c.quadraticCurveTo(-66, -132, -52, -132); c.lineTo(30, -132); c.quadraticCurveTo(48, -132, 60, -120); c.lineTo(104, -84); c.closePath(); fsx(c, body, 4.4);
    // finestrini
    const glass = lg(c, 0, -130, 0, -86, ['#bfe6ff', '#4a7aa8']);
    c.beginPath(); c.moveTo(-94, -86); c.lineTo(-68, -122); c.lineTo(-20, -122); c.lineTo(-20, -86); c.closePath(); fsx(c, d > 0.55 ? '#1a1220' : glass, 3);
    c.beginPath(); c.moveTo(0, -86); c.lineTo(0, -122); c.lineTo(36, -122); c.lineTo(88, -86); c.closePath(); fsx(c, d > 0.3 ? (d > 0.7 ? '#1a1220' : lg(c, 0, -130, 0, -86, ['#dff2ff', '#6a90b8'])) : glass, 3);
    if (d > 0.3 && d <= 0.7) { c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(40, -104); c.lineTo(8, -122); c.moveTo(40, -104); c.lineTo(70, -92); c.moveTo(40, -104); c.lineTo(20, -88); c.moveTo(40, -104); c.lineTo(36, -122); c.moveTo(40, -104); c.lineTo(58, -118); c.stroke(); }
    // portiera
    if (!F.doorGone) { c.strokeStyle = 'rgba(80,10,20,0.7)'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-20, -82); c.lineTo(-20, -32); c.moveTo(-100, -82); c.lineTo(-100, -32); c.stroke(); c.fillStyle = '#e8eef6'; c.fillRect(-34, -66, 18, 5); }
    else { c.fillStyle = '#241a24'; c.fillRect(-98, -80, 76, 46); c.strokeStyle = '#8a1220'; c.lineWidth = 3; c.beginPath(); c.moveTo(-98, -80); c.lineTo(-90, -60); c.lineTo(-98, -40); c.stroke(); }
    // striscia bianca e gloss
    c.beginPath(); c.moveTo(-190, -52); c.lineTo(198, -52); c.lineWidth = 7; c.strokeStyle = 'rgba(255,255,255,0.8)'; c.stroke();
    c.beginPath(); c.moveTo(-170, -78); c.lineTo(70, -80); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.stroke();
    // cofano
    if (F.hoodGone) { c.beginPath(); c.moveTo(96, -82); c.lineTo(190, -66); c.lineTo(150, -48); c.lineTo(100, -56); c.closePath(); fsx(c, '#241a24', 3); c.strokeStyle = '#ff8a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(110, -60); c.lineTo(150, -58); c.stroke(); }
    // fari
    c.beginPath(); c.ellipse(196, -52, 8, 12, 0, 0, TAU); fsx(c, d > 0.4 ? '#3a3040' : '#fff2a8', 2.6); if (d <= 0.4) glow(c, 214, -52, 60, 'rgba(255,240,160,1)', 0.45);
    c.beginPath(); c.rect(-200, -60, 8, 14); fsx(c, '#ff2a3a', 2.4);
    c.beginPath(); c.rect(190, -34, 18, 12); fsx(c, '#aeb6c8', 2.6);
    c.beginPath(); c.rect(-204, -34, 14, 12); fsx(c, '#aeb6c8', 2.6);
    // ammaccature e graffi
    for (const h of F.hits) {
      c.save(); c.translate(h.x, h.y); c.rotate(h.a);
      c.beginPath(); c.ellipse(0, 0, h.r, h.r * 0.7, 0, 0, TAU); c.fillStyle = 'rgba(60,8,16,0.5)'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,200,200,0.5)'; c.beginPath(); c.arc(0, 0, h.r * 0.8, Math.PI * 1.1, Math.PI * 1.7); c.stroke();
      c.strokeStyle = 'rgba(20,0,6,0.85)'; c.lineWidth = 2; c.beginPath(); for (let k = 0; k < 4; k++) { const a = k * 1.6 + 0.4; c.moveTo(0, 0); c.lineTo(Math.cos(a) * h.r * 1.5, Math.sin(a) * h.r * 1.1); } c.stroke(); c.restore();
    }
    c.restore();
    if (d > 0.8) glow(c, cx - 140, GROUND - 90, 130, 'rgba(255,140,40,1)', 0.45 + 0.15 * Math.sin(F.t * 20));
  }

  function lg(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }

  function draw(ctx, G, V) {
    const F = G.fox, VW = V.VW, VH = V.VH, cx = carX(VW);
    ctx.save();
    if (F.shake > 0) ctx.translate(rnd(-1, 1) * F.shake * 0.5, rnd(-1, 1) * F.shake * 0.5);
    drawBG(ctx, F, VW, VH);
    drawCar(ctx, F, cx);
    // volpe lottatrice
    const fx = { t: F.t, vx: F.vx, vy: 0, on: true, face: 1, inv: 0, power: F.meter >= 100 ? 1 : 0, y: GROUND };
    const lunge = F.atk > 0 ? Math.sin((1 - F.atk / F.atkT) * Math.PI) : 0;
    ctx.save(); ctx.translate(lunge * (F.atkType === 2 ? 60 : 26), 0);
    DS.Fox.drawFox(ctx, fx, F.x);
    if (F.atk > 0) {                                              // pugno o calcio in avanti
      ctx.save(); ctx.translate(F.x, GROUND); ctx.scale(1.25, 1.25); ctx.lineCap = 'round';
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
    big('BONUS STAGE', VW / 2, 40, 26, '#ffd34f');
    big(String(Math.max(0, Math.ceil(F.time))), VW / 2, 108, 68, F.time < 8 ? '#ff6a5a' : '#fff');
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
    $('hint').textContent = F.state === 'play' && F.t < 9 ? 'Frecce: avvicinati · SPAZIO: pugni e calci a raffica · X: mossa speciale quando la barra è piena' : '';
    $('combo').style.display = 'none'; $('energy').style.display = 'none'; $('xp').style.display = 'none'; $('bossbar').classList.add('hidden');
  }

  DS.Car = { init, update, draw, hud };
})();
