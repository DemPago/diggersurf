/* DiggerSurf — quadri speciali: la volpe tra i soldati.
   Corsa laterale: si salta sulla testa dei soldati (pestata), si schivano proiettili e granate,
   si raccolgono palline e cuori e si arriva alla bandiera. Non danno gemme: sono extra. */
(function () {
  'use strict';
  const DS = (window.DS = window.DS || {});
  const A = DS.Audio;
  const OL = '#1c1530', TAU = Math.PI * 2, GROUND = 560, GRAV = 2300;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hash = (i) => Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;
  let seedv = 1;
  const srnd = () => { seedv = (seedv * 16807) % 2147483647; return (seedv - 1) / 2147483646; };

  DS.FOXES = [
    { id: 'fox1', name: 'Avamposto', after: 'dune', len: 5200, diff: 1, sky: ['#2b3a66', '#b86a6a', '#f2b36a'], tagline: 'Quadro speciale: una volpe tra i soldati.' },
    { id: 'fox2', name: 'Base militare', after: 'foresta', len: 6800, diff: 1.4, sky: ['#1e2a4a', '#8a4a6a', '#e08a5a'], tagline: 'Quadro speciale: più soldati, più granate.' },
    { id: 'fox3', name: 'Fortezza', after: 'cielo', len: 8400, diff: 1.8, sky: ['#14183a', '#5a2a5a', '#d05a4a'], tagline: 'Quadro speciale: la fortezza dei soldati.' },
  ];

  /* ------------------------------------------------------------ creazione del livello */
  function mk(type, x) {
    return { type, x, hp: type === 'helm' ? 2 : 1, face: -1, cool: 0.8 + srnd() * 1.4, state: 'idle', t: 0, dead: false, deadT: 0, vx: 0, stun: 0, anim: srnd() * 6, helmOn: true };
  }
  function init(def, opt) {
    opt = opt || {};
    seedv = 7 + def.id.charCodeAt(3) * 131;
    const F = {
      def, god: !!opt.god, auto: !!opt.auto, x: 120, y: GROUND, vx: 0, vy: 0, on: true, face: 1, hp: 5, maxHp: 5, inv: 0, power: 0, combo: 0,
      t: 0, kills: 0, state: 'play', endT: 0, camX: 0, jumpHeld: false, jumpBuf: 0, coyote: 0, finish: def.len,
      soldiers: [], crates: [], bullets: [], nades: [], pellets: [], hearts: [], texts: [], parts: [], shake: 0, flash: 0,
    };
    let x = 760;
    while (x < def.len - 700) {
      const r = srnd();
      if (r < 0.28) { F.crates.push({ x, w: 64, h: srnd() < 0.4 ? 128 : 64 }); x += 150; }
      else if (r < 0.6) { F.soldiers.push(mk('rifle', x)); x += 130; }
      else if (r < 0.8) { F.soldiers.push(mk('nade', x)); x += 150; }
      else { F.soldiers.push(mk('helm', x)); x += 130; }
      x += (230 + srnd() * 260) / def.diff;
    }
    for (let sx = 400; sx < def.len - 500; sx += 560) {                  // file di palline
      const n = 6, base = sx + srnd() * 120;
      for (let i = 0; i < n; i++) F.pellets.push({ x: base + i * 48, y: GROUND - 120 - (i % 2 ? 0 : 0), pow: false, ph: i });
    }
    F.pellets.push({ x: Math.round(def.len * 0.5), y: GROUND - 150, pow: true, ph: 0 });
    F.hearts.push({ x: Math.round(def.len * 0.33), y: GROUND - 185 }, { x: Math.round(def.len * 0.66), y: GROUND - 185 });
    return F;
  }

  /* ------------------------------------------------------------ aggiornamento */
  function text(F, x, y, s, col, size) { F.texts.push({ x, y, s, col, size: size || 28, life: 1 }); }
  function puff(F, x, y, n, col) { for (let i = 0; i < n; i++) F.parts.push({ x, y, vx: rnd(-1, 1) * 220, vy: -rnd(40, 320), life: rnd(0.4, 0.9), r: rnd(4, 12), col }); }
  function hurt(F, api, fromX) {
    if (F.inv > 0 || F.power > 0 || F.state !== 'play') return;
    if (!F.god) F.hp--;
    F.inv = 1.5; F.shake = 14; F.flash = 0.3; F.combo = 0;
    F.vx = (F.x < fromX ? -1 : 1) * 300; F.vy = -430; F.on = false;
    text(F, F.x, F.y - 70, '-1', '#ff6a6a', 34); A.sfx('hurt'); puff(F, F.x, F.y - 20, 8, '#ffb070');
    if (F.hp <= 0) { F.state = 'lost'; F.endT = 1; api.end(false, F); }
  }
  function update(G, dt, keys, api) {
    const F = G.fox, def = F.def, VW = api.VW;
    F.t += dt; G.t = F.t;
    F.shake = Math.max(0, F.shake - dt * 40); F.flash = Math.max(0, F.flash - dt * 1.6);
    for (const t of F.texts) { t.life -= dt * 1.1; t.y -= 40 * dt; }
    F.texts = F.texts.filter((t) => t.life > 0);
    for (const p of F.parts) { p.life -= dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    F.parts = F.parts.filter((p) => p.life > 0);
    if (F.state !== 'play') { F.vx *= 0.95; return; }
    F.inv = Math.max(0, F.inv - dt); F.power = Math.max(0, F.power - dt);

    // ---- comandi
    let L = keys.ArrowLeft || keys.KeyA, R = keys.ArrowRight || keys.KeyD, J = keys.Space || keys.ArrowUp || keys.KeyW;
    if (F.auto) {                                    // pilota automatico per i test
      R = 1; L = 0; J = 0;
      for (const c of F.crates) { const d = c.x - 32 - F.x; if (d > 0 && d < 110) J = 1; }
      for (const s of F.soldiers) { const d = s.x - F.x; if (!s.dead && d > 0 && d < 150 + (s.type === 'helm' ? 40 : 0)) J = 1; }
      for (const b of F.bullets) { const d = b.x - F.x; if (Math.abs(d) < 220 && d * b.vx < 0) J = 1; }
    }
    const want = (R ? 1 : 0) - (L ? 1 : 0);
    F.vx += (want * 340 - F.vx) * Math.min(1, dt * (F.on ? 10 : 5));
    if (want) F.face = want;
    if (J && !F.jumpHeld) F.jumpBuf = 0.12;
    F.jumpHeld = !!J; F.jumpBuf -= dt; F.coyote = F.on ? 0.1 : F.coyote - dt;
    if (F.jumpBuf > 0 && F.coyote > 0) { F.vy = -900; F.on = false; F.coyote = 0; F.jumpBuf = 0; A.sfx('splash'); puff(F, F.x, F.y, 4, '#d8c8a0'); }
    if (!J && F.vy < -300) F.vy += 2600 * dt;     // salto corto se lasci il tasto
    F.vy += GRAV * dt;

    // ---- movimento e collisioni con le casse
    F.x = Math.max(40, F.x + F.vx * dt);
    for (const c of F.crates) {
      const top = GROUND - c.h;
      if (Math.abs(F.x - c.x) < c.w / 2 + 16 && F.y > top + 8) F.x = F.x < c.x ? c.x - c.w / 2 - 16 : c.x + c.w / 2 + 16;
    }
    const prevY = F.y; F.y += F.vy * dt; F.on = false;
    if (F.y >= GROUND) { F.y = GROUND; F.vy = 0; F.on = true; }
    for (const c of F.crates) {
      const top = GROUND - c.h;
      if (F.vy >= 0 && Math.abs(F.x - c.x) < c.w / 2 + 14 && prevY <= top + 2 && F.y >= top) { F.y = top; F.vy = 0; F.on = true; }
    }

    // ---- soldati
    const hurtMe = (fx) => hurt(F, api, fx);
    for (const s of F.soldiers) {
      if (s.dead) { s.deadT += dt; continue; }
      const dx = F.x - s.x; s.anim += dt; s.stun -= dt;
      if (s.stun > 0) continue;
      if (s.state === 'idle' && s.type !== 'helm') s.face = dx > 0 ? 1 : -1;
      if (s.type === 'helm') {
        if (Math.abs(dx) < 720) { s.face = dx > 0 ? 1 : -1; s.vx = s.face * 95 * def.diff; s.x += s.vx * dt; } else s.vx = 0;
      } else if (s.state === 'idle') {
        s.cool -= dt;
        if (s.cool <= 0 && Math.abs(dx) < (s.type === 'rifle' ? 900 : 850) && F.x > F.camX - 20) { s.state = 'aim'; s.t = (s.type === 'rifle' ? 0.55 : 0.8) / Math.sqrt(def.diff); A.sfx('warn'); }
      } else if (s.state === 'aim') {
        s.t -= dt;
        if (s.t <= 0) {
          if (s.type === 'rifle') { F.bullets.push({ x: s.x + s.face * 34, y: GROUND - 46, vx: s.face * (620 + def.diff * 80), life: 3 }); A.sfx('bang'); s.cool = (1.5 + srnd()) / def.diff; }
          else {
            const T = 0.95, tx = F.x + F.vx * 0.45, sy = GROUND - 100;
            F.nades.push({ x: s.x, y: sy, vx: (tx - s.x) / T, vy: (GROUND - 8 - sy - 0.5 * 1400 * T * T) / T, fuse: -1, life: 6 }); A.sfx('shoot'); s.cool = (2 + srnd()) / def.diff;
          }
          s.state = 'idle';
        }
      }
      // contatto o pestata
      if (Math.abs(F.x - s.x) < 34 && F.y > GROUND - 92 && F.y - 40 < GROUND) {
        if (F.vy > 100 && prevY <= GROUND - 66) {
          F.vy = F.jumpHeld ? -900 : -640; F.on = false; F.combo++;
          if (s.type === 'helm' && s.hp > 1 && F.power <= 0) { s.hp = 1; s.helmOn = false; s.stun = 0.7; A.sfx('clink'); text(F, s.x, GROUND - 120, 'CLINK!', '#cfe3ff', 30); puff(F, s.x, GROUND - 90, 8, '#b9c6d8'); }
          else {
            s.dead = true; s.deadT = 0; F.kills++; const pts = 100 * Math.min(F.combo, 5); G.score += pts;
            text(F, s.x, GROUND - 110, 'PESTATA! +' + pts, '#ffe38a', 28); A.sfx('kill'); F.shake = 8; puff(F, s.x, GROUND - 50, 12, '#9aab5a');
          }
        } else hurtMe(s.x);
      }
    }
    if (F.on) F.combo = 0;

    // ---- proiettili e granate
    for (const b of F.bullets) { b.x += b.vx * dt; b.life -= dt; if (Math.abs(b.x - F.x) < 20 && F.y - 40 < b.y + 6 && F.y > b.y - 6) { b.life = 0; hurtMe(b.x - b.vx); } }
    F.bullets = F.bullets.filter((b) => b.life > 0 && Math.abs(b.x - F.x) < 1500);
    for (const n of F.nades) {
      n.life -= dt;
      if (n.fuse < 0) { n.vy += 1400 * dt; n.x += n.vx * dt; n.y += n.vy * dt; if (n.y >= GROUND - 8) { n.y = GROUND - 8; n.fuse = 0.6; n.vx = 0; n.vy = 0; } }
      else {
        n.fuse -= dt;
        if (n.fuse <= 0) {
          n.life = 0; F.shake = 14; A.sfx('boom'); puff(F, n.x, GROUND - 20, 18, '#ffb347');
          F.parts.push({ x: n.x, y: GROUND - 20, vx: 0, vy: 0, life: 0.3, r: 100, col: 'rgba(255,200,100,0.55)' });
          if (Math.abs(F.x - n.x) < 110 && F.y > GROUND - 110) hurtMe(n.x);
        }
      }
    }
    F.nades = F.nades.filter((n) => n.life > 0);

    // ---- palline, cuori
    for (const p of F.pellets) {
      if (!p.got && Math.abs(F.x - p.x) < (p.pow ? 40 : 28) && Math.abs(F.y - 22 - p.y) < (p.pow ? 46 : 34)) {
        p.got = true; G.score += p.pow ? 100 : 10;
        if (p.pow) { F.power = 8; text(F, p.x, p.y - 40, 'SUPER VOLPE!', '#ffe38a', 38); A.sfx('power'); } else A.sfx('pellet');
      }
    }
    F.pellets = F.pellets.filter((p) => !p.got);
    for (const h of F.hearts) {
      if (!h.got && Math.abs(F.x - h.x) < 44 && Math.abs(F.y - 22 - h.y) < 50) {
        h.got = true; if (F.hp < F.maxHp) { F.hp++; text(F, h.x, h.y - 30, '+♥', '#ff8aa0', 40); } else G.score += 50; A.sfx('level');
      }
    }
    F.hearts = F.hearts.filter((h) => !h.got);

    // ---- fine quadro
    if (F.x >= F.finish - 30) {
      F.state = 'won'; F.endT = 1; G.score += 500 + F.kills * 100 + F.hp * 200; A.sfx('gem'); api.end(true, F);
    }
    F.camX += (clamp(F.x - VW * 0.35, 0, F.finish - VW + 300) - F.camX) * Math.min(1, dt * 6);
  }

  /* ------------------------------------------------------------ disegno */
  function fsx(c, fill, lw) { c.fillStyle = fill; c.fill(); c.lineWidth = lw || 3; c.strokeStyle = OL; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  function glow(c, x, y, r, col, a) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function ridge(c, VW, camX, f, base, amp, col, seed) {
    c.beginPath(); c.moveTo(0, GROUND + 4);
    for (let x = -10; x <= VW + 10; x += 16) { const u = (x + camX * f) * 0.004 + seed; c.lineTo(x, base - amp * (Math.sin(u) * 0.6 + Math.sin(u * 2.7 + 1) * 0.4 + 1)); }
    c.lineTo(VW + 10, GROUND + 4); c.closePath(); c.fillStyle = col; c.fill();
  }

  function drawBG(c, F, VW, VH) {
    const def = F.def, cam = F.camX, t = F.t;
    const g = c.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, def.sky[0]); g.addColorStop(0.6, def.sky[1]); g.addColorStop(1, def.sky[2]);
    c.fillStyle = g; c.fillRect(0, 0, VW, VH);
    glow(c, VW * 0.72 - cam * 0.02, 360, 340, 'rgba(255,220,160,0.9)', 0.55);
    // fasci dei riflettori
    for (let i = 0; i < 2; i++) {
      const px = VW * (0.25 + i * 0.5) - cam * 0.1, a = Math.sin(t * 0.6 + i * 2) * 0.45 - 0.1;
      c.save(); c.globalCompositeOperation = 'lighter'; c.translate(px, GROUND - 20); c.rotate(a);
      const lg = c.createLinearGradient(0, 0, 0, -520); lg.addColorStop(0, 'rgba(255,245,200,0.22)'); lg.addColorStop(1, 'rgba(255,245,200,0)');
      c.fillStyle = lg; c.beginPath(); c.moveTo(-10, 0); c.lineTo(-70, -520); c.lineTo(70, -520); c.lineTo(10, 0); c.closePath(); c.fill(); c.restore();
    }
    ridge(c, VW, cam, 0.12, 430, 90, '#3b3556', 1);
    // fabbriche con ciminiere e fumo
    const f = 0.32, i0 = Math.floor((cam * f) / 380) - 1;
    for (let i = i0; i < i0 + VW / 380 + 3; i++) {
      const x = i * 380 - cam * f, h = 80 + hash(i) * 110, w = 130 + hash(i + 9) * 120;
      c.fillStyle = '#2a2542'; c.fillRect(x, GROUND - h, w, h + 6);
      c.fillStyle = '#23203a'; c.fillRect(x + w * 0.65, GROUND - h - 60, 22, 62);
      for (let k = 0; k < 4; k++) { const a = (t * 0.2 + k * 0.25 + hash(i)) % 1; glow(c, x + w * 0.65 + 11 + a * 30, GROUND - h - 60 - a * 140, 26 + a * 30, 'rgba(90,80,110,1)', 0.5 * (1 - a)); }
      c.fillStyle = 'rgba(255,200,120,0.55)'; for (let k = 0; k < 3; k++) c.fillRect(x + 14 + k * 34, GROUND - h + 18, 12, 10);
    }
    ridge(c, VW, cam, 0.5, 520, 40, '#241f3a', 5);
    // terreno
    const gg = c.createLinearGradient(0, GROUND, 0, VH); gg.addColorStop(0, '#5b4a34'); gg.addColorStop(1, '#241a18');
    c.fillStyle = gg; c.fillRect(0, GROUND, VW, VH - GROUND);
    c.fillStyle = '#7a6a40'; c.fillRect(0, GROUND, VW, 8); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, GROUND + 8, VW, 4);
    const k0 = Math.floor(cam / 46);
    for (let k = k0; k < k0 + VW / 46 + 2; k++) {
      const h = hash(k), x = k * 46 - cam + h * 20;
      c.fillStyle = 'rgba(20,12,10,0.35)'; c.beginPath(); c.ellipse(x, GROUND + 26 + hash(k + 3) * 100, 5 + h * 9, 2 + h * 3, 0, 0, TAU); c.fill();
      if (h > 0.7) { c.strokeStyle = '#8a7a4a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, GROUND + 8); c.lineTo(x - 3, GROUND - 4); c.moveTo(x + 4, GROUND + 8); c.lineTo(x + 6, GROUND - 6); c.stroke(); }
    }
    // filo spinato
    const w0 = Math.floor((cam - 200) / 700);
    for (let k = w0; k < w0 + VW / 700 + 2; k++) {
      const x = k * 700 + 330 - cam;
      c.strokeStyle = '#3a2f26'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x, GROUND - 56); c.moveTo(x + 120, GROUND); c.lineTo(x + 120, GROUND - 56); c.stroke();
      c.strokeStyle = '#a8a8b8'; c.lineWidth = 2; c.beginPath();
      for (let j = 0; j <= 12; j++) { const xx = x + j * 10; c.lineTo(xx, GROUND - 44 + (j % 2 ? 8 : -8)); } c.stroke();
    }
  }

  function drawSoldier(c, s, sx, t) {
    c.save(); c.translate(sx, GROUND);
    if (s.dead) { c.globalAlpha = clamp(1 - s.deadT / 1.2, 0, 1); c.translate(0, Math.min(s.deadT * 160, 8)); c.rotate(Math.min(s.deadT * 6, 1.5) * -s.face); if (c.globalAlpha <= 0) { c.restore(); return; } }
    c.scale(s.face, 1);
    const walk = s.type === 'helm' && Math.abs(s.vx) > 1 ? Math.sin(s.anim * 11) * 7 : 0;
    // gambe
    c.lineCap = 'round'; c.strokeStyle = OL; c.lineWidth = 10; c.beginPath(); c.moveTo(-6, -32); c.lineTo(-6 + walk, -2); c.moveTo(7, -32); c.lineTo(7 - walk, -2); c.stroke();
    c.strokeStyle = '#4a5a2a'; c.lineWidth = 5; c.beginPath(); c.moveTo(-6, -32); c.lineTo(-6 + walk, -2); c.moveTo(7, -32); c.lineTo(7 - walk, -2); c.stroke();
    // fucile / granata
    if (s.type === 'rifle') {
      c.beginPath(); c.moveTo(4, -56); c.lineTo(46, -58); c.lineWidth = 8; c.strokeStyle = OL; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#5a3a22'; c.stroke();
      c.beginPath(); c.moveTo(30, -58); c.lineTo(50, -59); c.lineWidth = 4; c.strokeStyle = '#8a95a8'; c.stroke();
    } else if (s.type === 'nade') {
      const up = s.state === 'aim' ? -1 : 0.2; c.beginPath(); c.moveTo(6, -62); c.lineTo(18, -62 + up * 34); c.lineWidth = 9; c.strokeStyle = OL; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#6f8a3c'; c.stroke();
      c.beginPath(); c.arc(20, -66 + up * 34, 7, 0, TAU); fsx(c, '#3a4a2a', 2.6);
    } else { c.beginPath(); c.moveTo(6, -58); c.lineTo(20, -48); c.lineWidth = 9; c.strokeStyle = OL; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#6f8a3c'; c.stroke(); }
    // corpo
    const bg = c.createLinearGradient(0, -72, 0, -30); bg.addColorStop(0, '#8aa14a'); bg.addColorStop(1, '#566a2a'); rr(c, -15, -72, 30, 42, 8); fsx(c, bg, 3);
    c.fillStyle = '#3a2a1a'; c.fillRect(-15, -44, 30, 6);
    // testa ed elmetto
    c.beginPath(); c.arc(0, -86, 13, 0, TAU); fsx(c, '#f0c9a0', 3);
    c.beginPath(); c.arc(5, -86, 1.8, 0, TAU); c.fillStyle = OL; c.fill();
    if (s.helmOn) {
      const steel = s.type === 'helm';
      if (steel) for (let i = 0; i < 3; i++) { const a = Math.PI * (1.2 + i * 0.3); c.beginPath(); c.moveTo(Math.cos(a) * 12, -88 + Math.sin(a) * 12); c.lineTo(Math.cos(a) * 24, -88 + Math.sin(a) * 24); c.lineTo(Math.cos(a + 0.28) * 12, -88 + Math.sin(a + 0.28) * 12); c.closePath(); fsx(c, '#cfd8e6', 2.2); }
      c.beginPath(); c.arc(0, -88, 15, Math.PI, TAU); c.closePath(); fsx(c, steel ? '#9aa6b8' : '#566a2a', 3);
      c.beginPath(); c.moveTo(-17, -88); c.lineTo(18, -88); c.lineWidth = 4; c.strokeStyle = OL; c.stroke();
    }
    if (s.state === 'aim') { c.scale(s.face, 1); c.fillStyle = '#ff5a4a'; c.font = '800 34px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = OL; c.strokeText('!', 0, -112); c.fillText('!', 0, -112); }
    c.restore();
  }

  function drawFox(c, F, sx) {
    const t = F.t, run = Math.abs(F.vx) > 20 && F.on ? Math.sin(t * 18) : 0, air = !F.on;
    c.save(); c.translate(sx, F.y);
    if (F.inv > 0 && Math.floor(F.inv * 14) % 2) c.globalAlpha = 0.45;
    if (F.power > 0) glow(c, 0, -26, 90 + Math.sin(t * 14) * 8, 'rgba(255,210,90,1)', 0.7);
    c.scale(F.face * 1.25, 1.25);
    const lean = air ? clamp(F.vy / 1400, -0.5, 0.6) : run * 0.04; c.rotate(lean);
    // coda
    c.save(); c.translate(-14, -22); c.rotate(-0.5 + Math.sin(t * 6) * 0.12 + (air ? 0.4 : 0));
    c.beginPath(); c.moveTo(0, 4); c.quadraticCurveTo(-30, -6, -42, -30); c.quadraticCurveTo(-18, -22, 6, -8); c.closePath(); fsx(c, '#f08a2a', 3);
    c.beginPath(); c.moveTo(-34, -22); c.quadraticCurveTo(-42, -30, -42, -30); c.quadraticCurveTo(-26, -29, -18, -22); c.quadraticCurveTo(-30, -24, -34, -22); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.restore();
    // zampe
    const leg = (x, ph, col) => { const sw = air ? (x > 0 ? 8 : -8) : run * 9 * ph; c.beginPath(); c.moveTo(x, -14); c.lineTo(x + sw, -1); c.lineWidth = 8; c.strokeStyle = OL; c.stroke(); c.lineWidth = 4; c.strokeStyle = col; c.stroke(); c.beginPath(); c.arc(x + sw, -1, 3.2, 0, TAU); c.fillStyle = '#3a2a2a'; c.fill(); };
    leg(-9, -1, '#d8731f'); leg(11, 1, '#d8731f');
    // corpo
    const bg = c.createLinearGradient(0, -38, 0, -10); bg.addColorStop(0, '#ff9a3a'); bg.addColorStop(1, '#e0701c'); c.beginPath(); c.ellipse(0, -24, 22, 14, 0, 0, TAU); fsx(c, bg, 3);
    c.beginPath(); c.ellipse(4, -18, 15, 7, 0, 0, TAU); c.fillStyle = '#fff3dc'; c.fill();
    // fascia rossa al collo
    c.beginPath(); c.moveTo(10, -36); c.lineTo(20, -30); c.lineTo(14, -20); c.lineTo(6, -28); c.closePath(); fsx(c, '#e03a3a', 2.4);
    c.beginPath(); c.moveTo(8, -33); c.lineTo(-6, -30); c.lineTo(-4, -24); c.closePath(); fsx(c, '#e03a3a', 2);
    // testa
    c.beginPath(); c.moveTo(14, -46); c.lineTo(20, -62); c.lineTo(28, -46); c.closePath(); fsx(c, '#e8761f', 2.6);
    c.beginPath(); c.moveTo(24, -46); c.lineTo(32, -62); c.lineTo(38, -44); c.closePath(); fsx(c, '#e8761f', 2.6);
    c.beginPath(); c.moveTo(18, -48); c.lineTo(21, -56); c.lineTo(24, -48); c.closePath(); c.fillStyle = '#3a2a2a'; c.fill();
    c.beginPath(); c.ellipse(26, -38, 15, 11, 0, 0, TAU); fsx(c, '#ff9a3a', 3);
    c.beginPath(); c.moveTo(30, -34); c.quadraticCurveTo(42, -34, 46, -30); c.quadraticCurveTo(38, -24, 26, -26); c.closePath(); fsx(c, '#fff3dc', 2.6);
    c.beginPath(); c.arc(46, -31, 2.8, 0, TAU); c.fillStyle = OL; c.fill();
    // occhio furbo con sopracciglio alzato
    c.beginPath(); c.ellipse(31, -43, 5.2, 5, 0, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = OL; c.stroke();
    c.beginPath(); c.arc(32.5, -42.5, 2.6, 0, TAU); c.fillStyle = '#2a8a5a'; c.fill(); c.beginPath(); c.arc(33, -42.5, 1.3, 0, TAU); c.fillStyle = OL; c.fill();
    c.beginPath(); c.moveTo(25, -45); c.lineTo(37, -45); c.lineWidth = 2.6; c.strokeStyle = OL; c.stroke();
    c.beginPath(); c.moveTo(24, -52); c.quadraticCurveTo(32, -57, 38, -49); c.lineWidth = 3; c.stroke();
    c.beginPath(); c.moveTo(44, -26); c.quadraticCurveTo(38, -20, 30, -23); c.lineWidth = 2.4; c.stroke();
    c.restore();
  }

  function draw(ctx, G, V) {
    const F = G.fox, VW = V.VW, VH = V.VH, cam = F.camX, t = F.t;
    ctx.save();
    if (F.shake > 0) ctx.translate(rnd(-1, 1) * F.shake * 0.5, rnd(-1, 1) * F.shake * 0.5);
    drawBG(ctx, F, VW, VH);
    // bandiera di arrivo
    const fx = F.finish - cam;
    if (fx > -100 && fx < VW + 100) {
      ctx.strokeStyle = OL; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(fx, GROUND); ctx.lineTo(fx, GROUND - 250); ctx.stroke();
      ctx.strokeStyle = '#d8d8e0'; ctx.lineWidth = 6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx + 3, GROUND - 246); ctx.quadraticCurveTo(fx + 60, GROUND - 230 + Math.sin(t * 5) * 8, fx + 110, GROUND - 214 + Math.sin(t * 5 + 1) * 6); ctx.lineTo(fx + 3, GROUND - 170); ctx.closePath(); fsx(ctx, '#3ad06a', 3);
      glow(ctx, fx, GROUND - 120, 160, 'rgba(120,255,160,1)', 0.35);
    }
    for (const c of F.crates) {
      const sx = c.x - cam; if (sx < -80 || sx > VW + 80) continue;
      for (let k = 0; k < c.h / 64; k++) {
        const y = GROUND - 64 * (k + 1);
        rr(ctx, sx - 32, y, 64, 64, 5); fsx(ctx, '#a8763c', 3.4);
        ctx.strokeStyle = 'rgba(60,34,14,0.7)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx - 28, y + 6); ctx.lineTo(sx + 28, y + 58); ctx.moveTo(sx + 28, y + 6); ctx.lineTo(sx - 28, y + 58); ctx.stroke();
        ctx.fillStyle = 'rgba(255,230,170,0.35)'; ctx.fillRect(sx - 28, y + 4, 56, 4);
      }
    }
    for (const p of F.pellets) {
      const sx = p.x - cam; if (sx < -40 || sx > VW + 40) continue;
      const bob = Math.sin(t * 5 + p.ph) * 4;
      if (p.pow) { const k = 1 + Math.sin(t * 8) * 0.16; glow(ctx, sx, p.y + bob, 60 * k, 'rgba(255,227,138,1)', 0.8); ctx.beginPath(); ctx.arc(sx, p.y + bob, 15 * k, 0, TAU); fsx(ctx, '#ffd34f', 3); }
      else { glow(ctx, sx, p.y + bob, 26, 'rgba(255,227,138,1)', 0.6); ctx.beginPath(); ctx.arc(sx, p.y + bob, 8, 0, TAU); fsx(ctx, '#fff2b8', 2.4); }
    }
    for (const h of F.hearts) {
      const sx = h.x - cam, y = h.y + Math.sin(t * 3) * 8; if (sx < -60 || sx > VW + 60) continue;
      glow(ctx, sx, y, 70, 'rgba(255,93,125,1)', 0.55); ctx.save(); ctx.translate(sx, y); ctx.scale(1.15, 1.15);
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.bezierCurveTo(-30, -4, -16, -28, 0, -12); ctx.bezierCurveTo(16, -28, 30, -4, 0, 14); fsx(ctx, '#ff4d6d', 3.4); ctx.restore();
    }
    for (const s of F.soldiers) { const sx = s.x - cam; if (sx > -90 && sx < VW + 90) drawSoldier(ctx, s, sx, t); }
    for (const b of F.bullets) { const sx = b.x - cam; glow(ctx, sx, b.y, 34, 'rgba(255,211,79,1)', 0.7); ctx.beginPath(); ctx.moveTo(sx - Math.sign(b.vx) * 30, b.y); ctx.lineTo(sx, b.y); ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 4.5; ctx.strokeStyle = '#fff3b0'; ctx.stroke(); }
    for (const n of F.nades) {
      const sx = n.x - cam; ctx.beginPath(); ctx.arc(sx, n.y, 10, 0, TAU); fsx(ctx, '#4a5a2a', 3);
      if (n.fuse >= 0) { const r = 110 * (1 - n.fuse / 0.6); ctx.beginPath(); ctx.arc(sx, GROUND - 4, 110, Math.PI, TAU); ctx.strokeStyle = 'rgba(255,90,70,0.55)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(sx, GROUND - 4, r, Math.PI, TAU); ctx.fillStyle = 'rgba(255,90,70,0.22)'; ctx.fill(); }
    }
    drawFox(ctx, F, F.x - cam);
    for (const p of F.parts) { ctx.globalAlpha = clamp(p.life * 2, 0, 1); ctx.beginPath(); ctx.arc(p.x - cam, p.y, p.r, 0, TAU); ctx.fillStyle = p.col; ctx.fill(); ctx.globalAlpha = 1; }
    for (const tx of F.texts) { ctx.globalAlpha = clamp(tx.life * 2, 0, 1); ctx.font = '800 ' + tx.size + 'px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.strokeStyle = OL; ctx.strokeText(tx.s, tx.x - cam, tx.y); ctx.fillStyle = tx.col; ctx.fillText(tx.s, tx.x - cam, tx.y); ctx.globalAlpha = 1; }
    // bruma in basso e lampo di danno
    const vg = ctx.createLinearGradient(0, VH - 120, 0, VH); vg.addColorStop(0, 'rgba(10,6,20,0)'); vg.addColorStop(1, 'rgba(10,6,20,0.45)'); ctx.fillStyle = vg; ctx.fillRect(0, VH - 120, VW, 120);
    if (F.flash > 0) { ctx.fillStyle = 'rgba(255,60,60,' + F.flash * 0.45 + ')'; ctx.fillRect(0, 0, VW, VH); }
    ctx.restore();
  }

  /* ------------------------------------------------------------ HUD */
  function hud(G, $) {
    const F = G.fox;
    let h = ''; for (let i = 0; i < F.maxHp; i++) h += '<span class="' + (i < F.hp ? 'full' : 'empty') + '">♥</span>';
    h += '<em class="hpn">HP ' + F.hp + '/' + F.maxHp + '</em>';
    $('hearts').innerHTML = h;
    $('score').textContent = G.score;
    $('progress').classList.remove('hidden');
    $('progress').firstElementChild.style.width = Math.min(100, (F.x / F.finish) * 100) + '%';
    $('plabel').textContent = 'Verso la bandiera · soldati pestati ' + F.kills;
    $('goalnote').textContent = F.power > 0 ? 'SUPER VOLPE! ' + Math.ceil(F.power) : '';
    $('hint').textContent = F.t < 9 ? 'Frecce o A/D: corri · SPAZIO o su: salta · salta sulla testa dei soldati!' : F.t < 16 ? 'Salta sopra i proiettili gialli e lontano dalle granate' : '';
    $('combo').style.display = 'none'; $('energy').style.display = 'none'; $('xp').style.display = 'none';
    $('bossbar').classList.add('hidden');
  }

  DS.Fox = { init, update, draw, hud };
})();
