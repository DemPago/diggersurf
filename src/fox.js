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
    { id: 'fox1', name: 'Avamposto', after: 'dune', len: 5200, diff: 1, sky: ['#2b3a66', '#b86a6a', '#f2b36a'], tagline: 'Missione furtiva: scivola tra i soldati senza farti vedere.' },
    { id: 'fox2', name: 'Base militare', after: 'foresta', len: 6800, diff: 1.4, sky: ['#1e2a4a', '#8a4a6a', '#e08a5a'], tagline: 'Furtività: più soldati, granate, torrette e piattaforme volanti.' },
    { id: 'fox3', name: 'Fortezza', after: 'cielo', len: 8400, diff: 1.8, sky: ['#14183a', '#5a2a5a', '#d05a4a'], tagline: 'Furtività: la fortezza, piena di torrette.' },
  ];

  /* ------------------------------------------------------------ creazione del livello */
  function mk(type, x) {
    return { gy: GROUND, type, x, hp: type === 'helm' ? 2 : 1, face: srnd() < 0.5 ? -1 : 1, alert: false, det: 0, turn: 1.5 + srnd() * 3, cool: 0.8 + srnd() * 1.4, state: 'idle', t: 0, dead: false, deadT: 0, vx: 0, stun: 0, anim: srnd() * 6, helmOn: true };
  }
  // tipi di soldato: bazookisti e cecchini compaiono dopo i primi 1500 px
  const MIX = ['rifle', 'rifle', 'nade', 'nade', 'helm', 'helm', 'gunner', 'gunner', 'gunner', 'bazooka', 'sniper', 'sniper'];
  const FORCE = new URLSearchParams(location.search).get('sol');           // prova: ?sol=bazooka
  const pickType = (x) => { if (FORCE) return FORCE; const t = MIX[Math.floor(srnd() * MIX.length)]; return x < 1500 && (t === 'bazooka' || t === 'sniper') ? 'gunner' : t; };
  const TY = { rifle: { r: 900, a: 0.55 }, nade: { r: 850, a: 0.8 }, helm: { r: 850, a: 0.8 }, gunner: { r: 900, a: 0.45 }, bazooka: { r: 800, a: 1.0 }, sniper: { r: 1150, a: 1.15 } };
  function init(def, opt) {
    opt = opt || {};
    seedv = 7 + def.id.charCodeAt(3) * 131;
    const F = {
      def, god: !!opt.god, auto: !!opt.auto, x: 120, y: GROUND, vx: 0, vy: 0, on: true, face: 1, hp: 5, maxHp: 5, inv: 0, power: 0, combo: 0,
      t: 0, kills: 0, state: 'play', endT: 0, camX: 0, jumpHeld: false, jumpBuf: 0, coyote: 0, finish: def.len,
      spotted: 0, crouch: false, en: 100, shoot: 0, orbs: [], cHeld: false, plats: [], turrets: [], soldiers: [], crates: [], bullets: [], nades: [], pellets: [], hearts: [], texts: [], parts: [], shake: 0, flash: 0,
    };
    let x = 760;
    while (x < def.len - 700) {
      const r = srnd();
      if (r < 0.22) { F.crates.push({ x, w: 64, h: srnd() < 0.4 ? 128 : 64 }); x += 150; }
      else { F.soldiers.push(mk(pickType(x), x)); x += 130; }
      x += (170 + srnd() * 220) / def.diff;
    }
    for (let sx = 400; sx < def.len - 500; sx += 560) {                  // file di palline
      const n = 6, base = sx + srnd() * 120;
      for (let i = 0; i < n; i++) F.pellets.push({ x: base + i * 48, y: GROUND - 120 - (i % 2 ? 0 : 0), pow: false, ph: i });
    }
    // torrette con faro: piazzate a intervalli, si prendono a pestate dall'alto
    for (let tx = 1300 / Math.sqrt(def.diff); tx < def.len - 900; tx += (1500 + srnd() * 500) / Math.sqrt(def.diff)) {
      F.crates = F.crates.filter((c) => Math.abs(c.x - tx) > 110); F.soldiers = F.soldiers.filter((q) => Math.abs(q.x - tx) > 110);
      const T = { x: Math.round(tx), dead: false, ph: srnd() * 6, lock: 0, cool: 0, burst: 0, bt: 0, gx: tx, lit: false };
      F.turrets.push(T); F.crates.push({ x: T.x, w: 60, h: 64, turret: T });
    }
    // piattaforme volanti piene di soldati (e di palline): si sale con i salti
    for (let px = 1500 / Math.sqrt(def.diff); px < def.len - 1000; px += (1900 + srnd() * 600) / Math.sqrt(def.diff)) {
      const two = srnd() < 0.55, tiers = [{ x: Math.round(px), w: 380 + Math.round(srnd() * 100), y: GROUND - 140 }];
      if (two) tiers.push({ x: Math.round(px + 230), w: 320, y: GROUND - 270 });
      for (const pl of tiers) {
        F.crates = F.crates.filter((c) => c.turret || Math.abs(c.x - pl.x) > pl.w / 2 + 40);
        F.soldiers = F.soldiers.filter((q) => Math.abs(q.x - pl.x) > pl.w / 2 + 30);
        F.plats.push(pl);
        const n = pl.w > 340 ? 4 : 3;
        for (let i = 0; i < n; i++) { const q = mk(['rifle', 'nade', 'gunner', 'gunner', 'sniper'][Math.floor(srnd() * 5)], pl.x - pl.w / 2 + 50 + i * ((pl.w - 100) / (n - 1))); q.gy = pl.y; q.onPlat = true; F.soldiers.push(q); }
        for (let i = 0; i < 5; i++) F.pellets.push({ x: pl.x - 100 + i * 50, y: pl.y - 150, pow: false, ph: i });
      }
    }
    // percorso alto: una catena di piattaforme (senza soldati) per scavalcare i nemici a terra e raggiungere le piattaforme dei soldati
    let hi = 0;
    for (let px = 640; px < def.len - 650; px += 250 + Math.round(srnd() * 60)) {
      const pl = { x: px, w: 200, y: GROUND - (hi++ % 2 ? 250 : 150) };
      if (F.plats.some((q) => Math.abs(q.x - pl.x) < (q.w + pl.w) / 2 + 30 && Math.abs(q.y - pl.y) < 130)) continue;
      F.plats.push(pl);
      for (let i = 0; i < 3; i++) F.pellets.push({ x: pl.x - 50 + i * 50, y: pl.y - 90, pow: false, ph: i });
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
  /* ------------------------------------------------------------ palla di energia (condivisa con lo stage veicoli) */
  const ORB_COST = 34, SHOOT_T = 0.5;
  function orbFire(F) {
    if (F.en < ORB_COST || F.shoot > 0.25) return false;
    F.en -= ORB_COST; F.shoot = SHOOT_T; A.sfx('shoot');
    F.orbs.push({ x: F.x + F.face * 62, y: F.y - 46, vx: F.face * 760, t: 0, hit: 0, life: 1.5 });
    return true;
  }
  function orbTick(F, dt) {
    F.en = Math.min(100, F.en + dt * 13); F.shoot = Math.max(0, F.shoot - dt);
    for (const o of F.orbs) { o.t += dt; if (o.hit > 0) { o.hit -= dt; continue; } o.x += o.vx * dt; o.life -= dt; if (o.life <= 0) o.hit = -1; }
    F.orbs = F.orbs.filter((o) => o.hit >= 0 && o.life > -1);
  }
  function orbBurst(F, o) { o.hit = 0.28; o.vx = 0; F.parts.push({ x: o.x, y: o.y, vx: 0, vy: 0, life: 0.2, r: 60, col: 'rgba(150,225,255,0.4)' }); }
  const shootPose = (F) => { if (!(F.shoot > 0)) return -1; const e = SHOOT_T - F.shoot; return e < 0.12 ? 1 : e < 0.34 ? 2 : F.en < ORB_COST ? 3 : -1; };
  function drawOrbs(c, F, cam) {
    const im = DS.Assets.get('orb'); if (!im) return;
    for (const o of F.orbs) {
      const sx = o.x - cam, hit = o.hit > 0, fr = hit ? 3 : o.t < 0.07 ? 0 : 1 + (Math.floor(o.t / 0.06) % 2), grow = hit ? 1 + (0.28 - o.hit) * 3.4 : 1, a = hit ? Math.min(1, o.hit * 5) : 1;
      const cw = im.width / 4, k = 0.3 * grow * (fr === 0 ? 0.8 : 1);
      c.save(); c.translate(sx, o.y); if (o.vx < 0) c.scale(-1, 1); c.globalAlpha = a;
      glow(c, 0, 0, 62 * grow, 'rgba(120,215,255,1)', 0.55);
      c.drawImage(im, fr * cw, 0, cw, im.height, -cw * k / 2, -im.height * k / 2, cw * k, im.height * k);
      c.restore();
    }
  }
  function drawEnergy(c, x, y, en) {
    c.save(); c.font = '900 13px "Trebuchet MS",sans-serif'; c.textAlign = 'left'; c.lineWidth = 4; c.strokeStyle = OL; c.strokeText('C', x, y + 5); c.fillStyle = '#fff'; c.fillText('C', x, y + 5);
    for (let i = 0; i < 3; i++) {
      const f = clamp((en - i * ORB_COST) / ORB_COST, 0, 1), cx = x + 30 + i * 28;
      c.beginPath(); c.arc(cx, y, 11, 0, TAU); c.fillStyle = 'rgba(10,20,50,0.7)'; c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
      if (f > 0) { c.beginPath(); c.arc(cx, y, 8.5 * Math.sqrt(f), 0, TAU); c.fillStyle = f >= 1 ? '#9ae8ff' : '#3a8ad0'; c.fill(); if (f >= 1) glow(c, cx, y, 20, 'rgba(120,215,255,1)', 0.5); }
    }
    c.restore();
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
    F.inv = Math.max(0, F.inv - dt); F.power = Math.max(0, F.power - dt); orbTick(F, dt);

    // ---- comandi
    let L = keys.ArrowLeft || keys.KeyA, R = keys.ArrowRight || keys.KeyD, J = keys.Space || keys.ArrowUp || keys.KeyW;
    if (F.auto) {                                    // pilota automatico per i test
      R = 1; L = 0; J = 0;
      for (const c of F.crates) { const d = c.x - 32 - F.x; if (d > 0 && d < 110) J = 1; }
      for (const s of F.soldiers) { const d = s.x - F.x; if (!s.dead && d > 0 && d < 150 + (s.type === 'helm' ? 40 : 0)) J = 1; }
      for (const b of F.bullets) { const d = b.x - F.x; if (Math.abs(d) < 220 && d * b.vx < 0) J = 1; }
      for (const s of F.soldiers) { const d = s.x - F.x; if (!s.dead && d > 200 && d < 520 && s.gy >= GROUND && F.en >= ORB_COST) keys = Object.assign({}, keys, { KeyC: 1 }); }
    }
    const D = keys.ArrowDown || keys.KeyS;
    F.crouch = !!(D && F.on && !J && !F.auto);
    const want = (R ? 1 : 0) - (L ? 1 : 0);
    F.vx += (want * 340 * (F.crouch ? 0.42 : 1) - F.vx) * Math.min(1, dt * (F.on ? 10 : 5));
    if (want) F.face = want;
    const jp = J && !F.jumpHeld;
    if (jp) F.jumpBuf = 0.12;
    if (F.on) F.dj = false;
    F.djT = Math.max(0, (F.djT || 0) - dt);
    F.jumpHeld = !!J; F.jumpBuf -= dt; F.coyote = F.on ? 0.1 : F.coyote - dt;
    if (F.jumpBuf > 0 && F.coyote > 0) { F.vy = -900; F.on = false; F.coyote = 0; F.jumpBuf = 0; A.sfx('splash'); puff(F, F.x, F.y, 4, '#d8c8a0'); }
    else if (jp && !F.on && F.coyote <= 0 && !F.dj) {                          // doppio salto: una volta sola in aria
      F.dj = true; F.djT = 0.42; F.vy = -820; F.jumpBuf = 0; A.sfx('splash'); puff(F, F.x, F.y - 10, 6, '#e8f4ff'); if ((F.djN = (F.djN || 0) + 1) <= 4) text(F, F.x, F.y - 100, 'DOPPIO SALTO!', '#9ae8ff', 24);
      F.parts.push({ x: F.x, y: F.y - 8, vx: 0, vy: -250, life: 0.28, r: 46, col: 'rgba(210,240,255,0.4)' });
    }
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
      if (F.vy >= 0 && Math.abs(F.x - c.x) < c.w / 2 + 14 && prevY <= top + 2 && F.y >= top) {
        F.y = top; F.vy = 0; F.on = true;
        if (c.turret && !c.turret.dead) { c.turret.dead = true; c.dead = true; F.kills++; G.score += 200; F.vy = -700; F.on = false; F.shake = 10; A.sfx('kill'); text(F, c.x, top - 60, 'TORRETTA! +200', '#ffe38a', 30); puff(F, c.x, top, 14, '#aab4c6'); }
      }
    }

    F.crates = F.crates.filter((c) => !c.dead);
    for (const pl of F.plats) if (F.vy >= 0 && Math.abs(F.x - pl.x) < pl.w / 2 + 6 && prevY <= pl.y + 2 && F.y >= pl.y) { F.y = pl.y; F.vy = 0; F.on = true; }
    // ---- furtività: linea di vista, nascondigli, allarme
    const hiddenFrom = (ax) => {
      if (F.y < GROUND - 4) return false;
      for (const c of F.crates) { if (c.turret) continue; if (c.x > Math.min(ax, F.x) + 10 && c.x < Math.max(ax, F.x) - 10 && (c.h >= 128 || F.crouch)) return true; }
      return false;
    };
    const raise = (s, why) => {
      if (s.alert) return; s.alert = true; s.state = 'idle'; s.cool = 0.5; if (!F.spotted) text(F, s.x, s.gy - 130, why || 'SCOPERTO!', '#ff6a5a', 34); F.spotted++; A.sfx('warn');
    };
    const alarm = (x, r) => { for (const q of F.soldiers) if (!q.dead && !q.alert && Math.abs(q.x - x) < r) raise(q, 'ALLARME!'); };
    // ---- palla di energia: C (o V). Fa rumore: i soldati vicini si accorgono di te
    const CK = keys.KeyC || keys.KeyV;
    if (CK && !F.cHeld && orbFire(F)) alarm(F.x, 300);
    F.cHeld = !!CK;
    for (const o of F.orbs) {
      if (o.hit > 0) continue;
      let used = false;
      for (const s of F.soldiers) {
        if (s.dead || Math.abs(o.x - s.x) > 42 || o.y < s.gy - 120 || o.y > s.gy) continue;
        used = true;
        if (s.type === 'helm' && s.hp > 1) { s.hp = 1; s.helmOn = false; s.stun = 0.9; A.sfx('clink'); text(F, s.x, s.gy - 120, 'CLINK!', '#cfe3ff', 30); }
        else { s.dead = true; s.deadT = 0; F.kills++; G.score += 150; alarm(s.x, 280); text(F, s.x, s.gy - 110, 'ENERGIA! +150', '#9ae8ff', 28); A.sfx('kill'); F.shake = 8; puff(F, s.x, s.gy - 50, 12, '#7ad0ff'); }
        break;
      }
      if (!used) for (const b of F.bullets) if (b.rocket && b.life > 0 && Math.abs(o.x - b.x) < 44 && Math.abs(o.y - b.y) < 44) { b.life = 0; used = true; G.score += 50; text(F, b.x, b.y - 40, 'RAZZO FERMATO! +50', '#9ae8ff', 24); }
      if (!used) for (const T of F.turrets) if (!T.dead && Math.abs(o.x - T.x) < 46 && o.y > GROUND - 150 && o.y < GROUND - 20) { T.dead = true; used = true; F.kills++; G.score += 200; A.sfx('kill'); text(F, T.x, GROUND - 150, 'TORRETTA! +200', '#9ae8ff', 30); puff(F, T.x, GROUND - 90, 14, '#aab4c6'); }
      if (!used) for (const c of F.crates) if (!c.dead && Math.abs(o.x - c.x) < c.w / 2 + 6 && o.y > GROUND - c.h) {
        used = true; if (c.turret && !c.turret.dead) { c.turret.dead = true; c.dead = true; F.kills++; G.score += 200; A.sfx('kill'); text(F, c.x, GROUND - c.h - 60, 'TORRETTA! +200', '#9ae8ff', 30); puff(F, c.x, GROUND - c.h, 14, '#aab4c6'); }
      }
      if (used) orbBurst(F, o);
    }
    // ---- soldati
    const hurtMe = (fx) => hurt(F, api, fx);
    for (const s of F.soldiers) {
      if (s.dead) { s.deadT += dt; continue; }
      const dx = F.x - s.x; s.anim += dt; s.stun -= dt; s.fireT = Math.max(0, (s.fireT || 0) - dt);
      if (s.burst > 0 && s.stun <= 0) {                // raffica del mitragliere
        s.bt -= dt;
        if (s.bt <= 0) {
          s.bt = 0.11; s.burst--; s.fireT = 0.14; A.sfx('bang');
          if (s.gy < GROUND) { const ax = F.x - s.x, ay = F.y - 22 - (s.gy - 56), ad = Math.hypot(ax, ay) || 1; F.bullets.push({ x: s.x + s.face * 36, y: s.gy - 56, vx: ax / ad * 580, vy: ay / ad * 580, life: 3, blk: true }); }
          else F.bullets.push({ x: s.x + s.face * 40, y: GROUND - 46, vx: s.face * (600 + def.diff * 70), life: 3, blk: true });
        }
      }
      if (s.stun > 0) continue;
      if (!s.alert) {                                // di ronda: guarda in una direzione, ogni tanto si gira
        s.turn -= dt; if (s.turn <= 0) { s.face = -s.face; s.turn = 2.2 + srnd() * 3; }
        if (s.type === 'helm') { s.vx = s.face * 38; s.x += s.vx * dt; } else s.vx = 0;
        const range = F.crouch ? 230 : 430, front = dx * s.face > 0, near = Math.abs(dx) < (F.crouch ? 42 : 95);
        const seen = Math.abs(dx) < range && Math.abs(F.y - s.gy) < 330 && (front || near) && !hiddenFrom(s.x);
        if (seen) { s.det += dt * (Math.abs(dx) < 170 ? 2.4 : 1.3); if (s.det >= 0.75) { raise(s); alarm(s.x, 260); } } else s.det = Math.max(0, s.det - dt * 0.7);
      } else if (s.state === 'idle' && s.type !== 'helm') s.face = dx > 0 ? 1 : -1;
      if (!s.alert) { /* nessuna azione */ }
      else if (s.type === 'helm') {
        if (Math.abs(dx) < 720) { s.face = dx > 0 ? 1 : -1; s.vx = s.face * 95 * def.diff; s.x += s.vx * dt; } else s.vx = 0;
      } else if (s.state === 'idle') {
        s.cool -= dt;
        if (s.cool <= 0 && Math.abs(dx) < TY[s.type].r && F.x > F.camX - 20) { s.state = 'aim'; s.t = TY[s.type].a / Math.sqrt(def.diff); A.sfx('warn'); }
      } else if (s.state === 'aim') {
        s.t -= dt;
        if (s.t <= 0) {
          if (s.type === 'gunner') { s.burst = 3; s.bt = 0; s.cool = (1.8 + srnd()) / def.diff; }
          else if (s.type === 'bazooka') {
            F.bullets.push({ x: s.x + s.face * 46, y: s.gy - 62, vx: s.face * (400 + 60 * def.diff), vy: 0, life: 4, rocket: true, blk: true }); A.sfx('boom'); s.fireT = 0.4; s.cool = (3 + srnd()) / def.diff; puff(F, s.x - s.face * 30, s.gy - 60, 8, '#d8d0c0');
          } else if (s.type === 'sniper') {
            const gx = s.x + s.face * 52, gyy = s.gy - 50, ax = F.x - gx, ay = F.y - 24 - gyy, ad = Math.hypot(ax, ay) || 1;
            F.bullets.push({ x: gx, y: gyy, vx: ax / ad * 1250, vy: ay / ad * 1250, life: 2.2, fast: true, blk: true }); A.sfx('bang'); s.fireT = 0.3; s.cool = (2.4 + srnd()) / def.diff;
          }
          else if (s.type === 'rifle') { if (s.gy < GROUND) { const ax = F.x - s.x, ay = F.y - 22 - (s.gy - 60), ad = Math.hypot(ax, ay) || 1; F.bullets.push({ x: s.x + s.face * 30, y: s.gy - 60, vx: ax / ad * 560, vy: ay / ad * 560, life: 3 }); } else F.bullets.push({ x: s.x + s.face * 34, y: GROUND - 46, vx: s.face * (620 + def.diff * 80), life: 3 }); A.sfx('bang'); s.cool = (1.5 + srnd()) / def.diff; }
          else {
            const T = 0.95, tx = F.x + F.vx * 0.45, sy = s.gy - 100;
            F.nades.push({ x: s.x, y: sy, vx: (tx - s.x) / T, vy: (F.y - 8 - sy - 0.5 * 1400 * T * T) / T, fuse: -1, life: 6, gy: GROUND }); A.sfx('shoot'); s.cool = (2 + srnd()) / def.diff;
          }
          s.state = 'idle';
        }
      }
      // contatto o pestata
      if (Math.abs(F.x - s.x) < 34 && F.y > s.gy - 92 && F.y - 40 < s.gy) {
        if (F.vy > 100 && prevY <= s.gy - 66) {
          F.vy = F.jumpHeld ? -900 : -640; F.on = false; F.combo++;
          if (s.type === 'helm' && s.hp > 1 && F.power <= 0) { s.hp = 1; s.helmOn = false; s.stun = 0.7; A.sfx('clink'); text(F, s.x, s.gy - 120, 'CLINK!', '#cfe3ff', 30); puff(F, s.x, s.gy - 90, 8, '#b9c6d8'); }
          else {
            const quiet = !s.alert; s.dead = true; s.deadT = 0; F.kills++; const pts = (quiet ? 200 : 100) * Math.min(F.combo, 5); G.score += pts;
            if (!quiet) alarm(s.x, 280);
            text(F, s.x, s.gy - 110, (quiet ? 'SILENZIOSA! +' : 'PESTATA! +') + pts, quiet ? '#9ae8ff' : '#ffe38a', 28); A.sfx('kill'); F.shake = 8; puff(F, s.x, s.gy - 50, 12, '#9aab5a');
          }
        } else { raise(s); hurtMe(s.x); }
      }
    }
    if (F.on) F.combo = 0;

    // ---- torrette: il faro cerca la volpe, se la inquadra a lungo apre il fuoco
    for (const T of F.turrets) {
      if (T.dead) continue;
      T.gx = T.x + Math.sin(F.t * 0.8 + T.ph) * 330 - 60; T.cool -= dt;
      T.lit = Math.abs(F.x - T.gx) < 70 && F.y > GROUND - 70 && !hiddenFrom(T.x) && Math.abs(F.x - T.x) < 900;
      T.lock = T.lit ? T.lock + dt : Math.max(0, T.lock - dt * 1.3);
      if (T.lock >= 0.5 && T.burst <= 0 && T.cool <= 0) { T.burst = 3; T.bt = 0; T.cool = 2.2 / Math.sqrt(def.diff); if (!F.spotted) text(F, T.x, GROUND - 130, 'INQUADRATO!', '#ff6a5a', 32); F.spotted++; alarm(T.x, 600); }
      if (T.burst > 0) { T.bt -= dt; if (T.bt <= 0) { T.bt = 0.16; T.burst--; const dx2 = F.x - T.x, dy2 = F.y - 22 - (GROUND - 92), d2 = Math.hypot(dx2, dy2) || 1; F.bullets.push({ x: T.x, y: GROUND - 92, vx: dx2 / d2 * 600, vy: dy2 / d2 * 600, life: 2.5 }); A.sfx('bang'); } }
    }

    // ---- proiettili e granate
    for (const b of F.bullets) { b.x += b.vx * dt; if (b.vy) b.y += b.vy * dt; b.life -= dt; if (b.y > GROUND) b.life = 0; if (Math.abs(b.x - F.x) < 20 && F.y - (F.crouch ? 26 : 40) < b.y + 6 && F.y > b.y - 6) { b.life = 0; hurtMe(b.x - b.vx); } }
    for (const b of F.bullets) if (b.blk && b.life > 0) for (const c of F.crates) if (!c.dead && Math.abs(b.x - c.x) < c.w / 2 + 4 && b.y > GROUND - c.h) { b.life = 0; if (b.rocket) b.boomed = false; }
    for (const b of F.bullets) if (b.rocket && b.life <= 0) {                   // il razzo esplode ovunque finisca
      F.shake = 14; A.sfx('boom'); puff(F, b.x, b.y, 16, '#ffb347'); F.parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, life: 0.3, r: 95, col: 'rgba(255,190,90,0.6)' });
      if (Math.abs(F.x - b.x) < 100 && F.y > b.y - 90 && F.y < b.y + 80) hurtMe(b.x);
    }
    F.bullets = F.bullets.filter((b) => b.life > 0 && Math.abs(b.x - F.x) < 1500);
    for (const n of F.nades) {
      n.life -= dt;
      if (n.fuse < 0) { const py0 = n.y; n.vy += 1400 * dt; n.x += n.vx * dt; n.y += n.vy * dt; let land = GROUND; if (n.vy > 0) for (const pl of F.plats) if (Math.abs(n.x - pl.x) < pl.w / 2 && py0 <= pl.y - 8 && n.y >= pl.y - 8) land = Math.min(land, pl.y); if (n.y >= land - 8) { n.y = land - 8; n.gy = land; n.fuse = 0.6; n.vx = 0; n.vy = 0; } }
      else {
        n.fuse -= dt;
        if (n.fuse <= 0) {
          n.life = 0; F.shake = 14; A.sfx('boom'); puff(F, n.x, n.gy - 20, 18, '#ffb347');
          F.parts.push({ x: n.x, y: n.gy - 20, vx: 0, vy: 0, life: 0.3, r: 100, col: 'rgba(255,200,100,0.55)' });
          if (Math.abs(F.x - n.x) < 110 && F.y > n.gy - 110 && F.y < n.gy + 30) hurtMe(n.x);
        }
      }
    }
    F.nades = F.nades.filter((n) => n.life > 0);

    // ---- palline, cuori
    for (const p of F.pellets) {
      if (!p.got && Math.abs(F.x - p.x) < (p.pow ? 40 : 28) && Math.abs(F.y - 22 - p.y) < (p.pow ? 46 : 34)) {
        p.got = true; G.score += p.pow ? 100 : 10; F.en = Math.min(100, F.en + (p.pow ? 50 : 6));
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
      F.state = 'won'; F.endT = 1; if (!F.spotted) { G.score += 400; F.ghost = true; } G.score += 500 + F.kills * 100 + F.hp * 200; A.sfx('gem'); api.end(true, F);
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

  function wire(c, VW, cam) {
    // filo spinato
    const w0 = Math.floor((cam - 200) / 700);
    for (let k = w0; k < w0 + VW / 700 + 2; k++) {
      const x = k * 700 + 330 - cam;
      c.strokeStyle = '#3a2f26'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, GROUND); c.lineTo(x, GROUND - 56); c.moveTo(x + 120, GROUND); c.lineTo(x + 120, GROUND - 56); c.stroke();
      c.strokeStyle = '#a8a8b8'; c.lineWidth = 2; c.beginPath();
      for (let j = 0; j <= 12; j++) { const xx = x + j * 10; c.lineTo(xx, GROUND - 44 + (j % 2 ? 8 : -8)); } c.stroke();
    }
  }
  // sfondo dipinto (fabbrica al tramonto): ripetuto a specchio, scorre piano, leggermente sfocato per tenere a fuoco chi gioca
  let BGF = null;
  function drawBGImage(c, F, VW, VH) {
    let img = DS.Assets.get('factory');
    if (!img) return false;
    if (!BGF) {
      BGF = img; try { const cv = document.createElement('canvas'); cv.width = 1600; cv.height = Math.round(1600 * img.height / img.width); const x = cv.getContext('2d'); x.filter = 'blur(2px)'; x.drawImage(img, -6, -6, cv.width + 12, cv.height + 12); if (x.filter === 'blur(2px)') BGF = cv; } catch (e) {}
    }
    img = BGF;
    const ih = 800, iw = ih * img.width / img.height, oy = GROUND - 0.9 * ih, off = F.camX * 0.3;
    const i0 = Math.floor(off / iw);
    for (let i = i0; i <= i0 + Math.ceil(VW / iw) + 1; i++) {
      const x = i * iw - off;
      c.save(); if (i % 2) { c.translate(x + iw, 0); c.scale(-1, 1); c.drawImage(img, 0, oy, iw, ih); } else c.drawImage(img, x, oy, iw, ih); c.restore();
    }
    if (oy + ih < VH) { c.fillStyle = '#16141c'; c.fillRect(0, oy + ih - 1, VW, VH - oy - ih + 2); }
    c.fillStyle = 'rgba(10,8,20,0.18)'; c.fillRect(0, 0, VW, VH);
    return true;
  }
  function drawBG(c, F, VW, VH) {
    const def = F.def, cam = F.camX, t = F.t;
    if (drawBGImage(c, F, VW, VH)) { wire(c, VW, cam); return; }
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
    wire(c, VW, cam);
  }

  // sprite dei soldati: 0 base, 1 pattuglia, 2 mira, 3 sparo, 4 corsa, 5 in ginocchio, 6 granata, 7 spaventato, 8 colpito, 9 stordito, 10 ko, 11 saluto
  function sheetDraw(c, img, bbs, fr, K, bob) {
    const cw = img.width / 4, ch = img.height / 3, b = bbs[fr], cx = (b[0] + b[2]) / 2 - cw / 2, fy = b[3] - ch / 2;
    c.drawImage(img, (fr % 4) * cw, Math.floor(fr / 4) * ch, cw, ch, (-cw / 2 - cx) * K, (-ch / 2 - fy) * K - (bob || 0), cw * K, ch * K);
  }
  function drawNewSoldier(c, s, sx) {
    const im = DS.Assets.get('sol_' + s.type); if (!im) return false;
    const w = im.width / 4, k = 0.205, fr = s.dead ? 3 : s.fireT > 0 ? 2 : s.state === 'aim' && s.alert ? 1 : 0;
    c.save(); c.translate(sx, s.gy);
    if (s.dead) { c.globalAlpha = clamp(1 - s.deadT / 1.2, 0, 1); if (c.globalAlpha <= 0) { c.restore(); return true; } }
    else { c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(0, 1, 26, 4.5, 0, 0, TAU); c.fill(); }
    c.scale(s.face, 1); c.drawImage(im, fr * w, 0, w, im.height, -w * k / 2, -568 * k, w * k, im.height * k);
    if (s.state === 'aim' && s.alert && !s.dead) { c.scale(s.face, 1); c.fillStyle = '#ff5a4a'; c.font = '800 34px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = OL; c.strokeText('!', 0, -122); c.fillText('!', 0, -122); }
    c.restore(); return true;
  }
  function drawSoldierSprite(c, s, sx, t) {
    if ((s.type === 'gunner' || s.type === 'bazooka' || s.type === 'sniper') && drawNewSoldier(c, s, sx)) return true;
    let img = DS.Assets.get('soldier'), bbs = DS.SPR && DS.SPR.soldier;
    if (!img || !bbs) return false;
    let fr, bob = 0, run = false;
    if (s.dead) fr = 10;
    else if (s.type === 'nade') fr = s.state === 'aim' ? 6 : !s.alert && s.det > 0.45 ? 7 : 0;
    else if (s.state === 'aim') fr = s.onPlat ? 5 : 2;
    else if (s.alert) fr = 0;
    else if (s.det > 0.45) fr = 7;
    else if (Math.abs(s.vx) > 1) { const ri = DS.Assets.get('gelo_soldier_run'); if (ri && DS.SPR.soldier_run) { img = ri; bbs = DS.SPR.soldier_run; fr = Math.floor(s.anim * 11 / 1.2) % 6; run = true; } else { fr = 1; bob = Math.abs(Math.sin(s.anim * 11)) * 2.5; } }
    else fr = 0;
    c.save(); c.translate(sx, s.gy);
    if (s.dead) { c.globalAlpha = clamp(1 - s.deadT / 1.2, 0, 1); if (c.globalAlpha <= 0) { c.restore(); return true; } }
    else { c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(0, 1, 26, 4.5, 0, 0, TAU); c.fill(); }
    const pb = run ? { a: fr, b: fr, m: 1 } : DS.poseBlend(s, 's', fr, t, 0.1);
    c.scale(s.face, 1); if (bob) c.rotate(Math.sin(s.anim * 11) * 0.03);
    sheetDraw(c, img, bbs, pb.a, s.type === 'helm' ? 0.43 : 0.41, bob);
    if (pb.a !== pb.b) { c.globalAlpha *= pb.m; sheetDraw(c, img, bbs, pb.b, s.type === 'helm' ? 0.43 : 0.41, bob); }
    if (s.type === 'helm' && !s.dead) { c.fillStyle = 'rgba(160,175,200,0.9)'; }
    if (s.state === 'aim' && s.alert && !s.dead) { c.scale(s.face, 1); c.fillStyle = '#ff5a4a'; c.font = '800 34px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = OL; c.strokeText('!', 0, -122); c.fillText('!', 0, -122); }
    c.restore();
    return true;
  }
  function drawSoldier(c, s, sx, t) {
    if (drawSoldierSprite(c, s, sx, t)) return;
    c.save(); c.translate(sx, s.gy);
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
    if (s.state === 'aim' && s.alert) { c.scale(s.face, 1); c.fillStyle = '#ff5a4a'; c.font = '800 34px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = OL; c.strokeText('!', 0, -112); c.fillText('!', 0, -112); }
    c.restore();
  }

  function foxHead(c, t, tilt, flat) {
    const lg = (x0, y0, x1, y1, st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach((q, i) => g.addColorStop(i / (st.length - 1), q)); return g; };
    c.rotate(tilt);
    c.save(); if (flat) { c.translate(2, -4); c.rotate(-1.05); c.translate(-2, 4); }
    c.beginPath(); c.moveTo(-8, -6); c.lineTo(-5, -28); c.lineTo(7, -9); c.closePath(); fsx(c, '#c9651a', 2.8);
    c.beginPath(); c.moveTo(1, -8); c.lineTo(10, -31); c.lineTo(16, -7); c.closePath(); fsx(c, lg(0, -31, 0, -7, ['#d8641a', '#f48a24']), 3);
    c.beginPath(); c.moveTo(6, -10); c.lineTo(11, -23); c.lineTo(13, -9); c.closePath(); c.fillStyle = '#4a2434'; c.fill();
    c.beginPath(); c.moveTo(9, -29); c.lineTo(10, -31); c.lineTo(12, -27); c.closePath(); c.fillStyle = '#2a1c26'; c.fill();
    c.restore();
    c.beginPath(); c.moveTo(-14, 4); c.quadraticCurveTo(-16, -9, -2, -13); c.bezierCurveTo(10, -16, 22, -10, 24, 0); c.bezierCurveTo(22, 11, 6, 15, -5, 12); c.bezierCurveTo(-10, 10, -13, 8, -14, 4); c.closePath(); fsx(c, lg(0, -15, 0, 14, ['#ffb44e', '#f58a22', '#e07420']), 3.2);
    c.beginPath(); c.moveTo(-13, 3); c.lineTo(-20, 9); c.lineTo(-11, 9); c.lineTo(-13, 15); c.lineTo(-3, 12); c.closePath(); fsx(c, '#fff6e6', 2.4);
    c.beginPath(); c.moveTo(8, 1); c.bezierCurveTo(14, -4, 24, -2, 33, 4); c.bezierCurveTo(30, 12, 18, 14, 4, 12); c.closePath(); fsx(c, '#fff6e6', 2.8);
    c.beginPath(); c.moveTo(9, -4); c.quadraticCurveTo(20, -8, 30, 0); c.lineWidth = 2; c.strokeStyle = 'rgba(255,235,180,0.8)'; c.stroke();
    c.beginPath(); c.ellipse(33.4, 3.4, 4.2, 3.1, 0.15, 0, TAU); fsx(c, '#2a1c26', 2.2); c.beginPath(); c.ellipse(32.4, 2.4, 1.4, 0.9, 0, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.8)'; c.fill();
    c.beginPath(); c.moveTo(30, 8); c.quadraticCurveTo(22, 14, 12, 10); c.lineWidth = 2.4; c.strokeStyle = OL; c.stroke();
    c.beginPath(); c.moveTo(19, 11.5); c.lineTo(20.6, 15.4); c.lineTo(22.6, 11.2); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.2; c.stroke();
    // occhio furbo: palpebra pesante e sopracciglio inarcato
    c.beginPath(); c.ellipse(11, -3.5, 6, 5.6, -0.1, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = OL; c.stroke();
    c.beginPath(); c.arc(13, -3, 3.4, 0, TAU); c.fillStyle = lg(0, -6, 0, 0, ['#1f6a3a', '#3ad08a']); c.fill(); c.beginPath(); c.arc(13.6, -3, 1.7, 0, TAU); c.fillStyle = OL; c.fill(); c.beginPath(); c.arc(12.2, -4.4, 1, 0, TAU); c.fillStyle = '#fff'; c.fill();
    c.beginPath(); c.moveTo(4.6, -4.6); c.quadraticCurveTo(11, -11.5, 17.6, -4.2); c.lineTo(17.6, -6.5); c.quadraticCurveTo(11, -13, 4.6, -7); c.closePath(); c.fillStyle = '#e07420'; c.fill();
    c.beginPath(); c.moveTo(4.2, -4.4); c.quadraticCurveTo(11, -8, 18, -3.6); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
    if (flat) { c.beginPath(); c.moveTo(4.2, -1.6); c.quadraticCurveTo(11, -5.4, 18, -1.6); c.lineTo(18, 5); c.lineTo(4.2, 5); c.closePath(); c.fillStyle = '#f58a22'; c.fill(); c.beginPath(); c.moveTo(4.2, -1.6); c.quadraticCurveTo(11, -5.4, 18, -1.6); c.lineWidth = 2.4; c.strokeStyle = OL; c.stroke(); }
    c.beginPath(); c.moveTo(2, -13); c.quadraticCurveTo(11, -20, 20, -11); c.lineWidth = 3.4; c.strokeStyle = OL; c.stroke();
    c.beginPath(); c.moveTo(22, 4); c.lineTo(36, 0); c.moveTo(22, 6.5); c.lineTo(35, 7.5); c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,0.75)'; c.stroke();

  }

  function drawCrawl(c, F, sx) {
    const t = F.t, moving = Math.abs(F.vx) > 6, ph = t * 9, und = moving ? Math.sin(ph) * 1.4 : Math.sin(t * 2.4) * 0.5;
    const lg = (x0, y0, x1, y1, st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach((q, i) => g.addColorStop(i / (st.length - 1), q)); return g; };
    c.save(); c.translate(sx, F.y);
    if (F.inv > 0 && Math.floor(F.inv * 14) % 2) c.globalAlpha = 0.45;
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(0, 1, 46, 4.5, 0, 0, TAU); c.fill();
    c.scale(F.face * 1.3, 1.3); c.lineJoin = 'round'; c.lineCap = 'round';
    // coda distesa a pelo di terra
    c.save(); c.translate(-24, -13 + und);
    const tail = () => { c.beginPath(); c.moveTo(2, 4); c.bezierCurveTo(-18, 9, -50, 6, -72, -6); c.bezierCurveTo(-66, -20, -40, -20, -20, -14); c.bezierCurveTo(-10, -11, -2, -6, 2, -4); c.closePath(); };
    c.translate(0, 0); c.rotate(Math.sin(t * 3) * 0.03);
    tail(); c.fillStyle = lg(0, 6, -70, -10, ['#d8641a', '#f48a24', '#ffb04a']); c.fill();
    c.save(); tail(); c.clip(); c.fillStyle = '#fff6e6'; c.beginPath(); c.moveTo(-50, -26); c.quadraticCurveTo(-52, -2, -84, 4); c.lineTo(-84, -26); c.closePath(); c.fill(); c.restore();
    tail(); c.lineWidth = 3.4; c.strokeStyle = OL; c.stroke(); c.restore();
    // zampe lontane, piegate e aperte
    const leg = (x, s0, col) => {
      const sw = moving ? Math.sin(ph + s0) * 8 : 0, hx = x, hy = -11 + und, fx = x + (x > 0 ? 12 : -12) + sw, fy = -2;
      c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo(hx + (x > 0 ? 8 : -8), -2, fx, fy); c.lineWidth = 10.5; c.strokeStyle = OL; c.stroke(); c.lineWidth = 5.6; c.strokeStyle = col; c.stroke();
      c.beginPath(); c.ellipse(fx + 2, fy, 5.2, 3, 0, 0, TAU); fsx(c, '#2a1c26', 2.2);
    };
    leg(-14, Math.PI, '#b85a18'); leg(16, 0, '#b85a18');
    // corpo basso e lungo
    c.beginPath(); c.moveTo(-28, -14 + und); c.bezierCurveTo(-30, -27 + und, -8, -29 + und, 14, -26 + und); c.bezierCurveTo(30, -24, 34, -14, 26, -7 + und); c.bezierCurveTo(10, -2, -20, -2, -28, -14 + und); c.closePath();
    fsx(c, lg(0, -29, 0, -2, ['#ffb44e', '#f58a22', '#d8641a']), 3.4);
    c.save(); c.clip(); c.beginPath(); c.ellipse(6, -3, 30, 7, 0, 0, TAU); c.fillStyle = '#fff1d6'; c.fill(); c.restore();
    c.beginPath(); c.moveTo(-18, -26 + und); c.quadraticCurveTo(2, -30 + und, 20, -25 + und); c.lineWidth = 2.2; c.strokeStyle = 'rgba(255,235,180,0.8)'; c.stroke();
    leg(-4, 0, '#e07420'); leg(26, Math.PI, '#e07420');
    // sciarpa che striscia dietro
    const fl = Math.sin(t * 7) * 2.5;
    c.beginPath(); c.moveTo(20, -26 + und); c.bezierCurveTo(6, -29 + fl, -8, -24 + fl, -22, -26 + fl * 1.4); c.lineTo(-20, -17 + fl); c.bezierCurveTo(-6, -17, 8, -17, 22, -16 + und); c.closePath(); fsx(c, lg(0, -30, 0, -16, ['#ff6a5a', '#d82a3a', '#9a1626']), 2.6);
    c.beginPath(); c.moveTo(20, -27 + und); c.quadraticCurveTo(31, -24 + und, 30, -14 + und); c.lineTo(20, -14 + und); c.closePath(); fsx(c, '#e03242', 2.6);
    // testa bassa in avanti, orecchie schiacciate, occhi stretti
    c.save(); c.translate(40, -17 + und * 0.6); c.scale(0.92, 0.92); foxHead(c, t, 0.32, true); c.restore();
    c.restore();
  }

  // volpe con gli sprite disegnati (foglio 4x3): 0 base, 1 corsa, 2 strisciare, 3 stordita, 4 salto/scatto, 5 attacco, 6 colpita, 7 ko, 8 energia, 9 furiosa
  const FOXRUN = [4, 1, 4, 0];
  function drawFoxSprite(c, F, sx) {
    let img = DS.Assets.get('gelo_fox'), bbs = DS.SPR && DS.SPR.fox;
    if (!img || !bbs) return false;
    const rimg = DS.Assets.get('gelo_fox_run'), rbbs = DS.SPR && DS.SPR.fox_run;
    const cw = img.width / 4, ch = img.height / 3, t = F.t, spd = Math.abs(F.vx), air = F.on === false;
    let fa, fb = null, mix = 0, run = false;
    const sp = F.state !== 'lost' && F.state !== 'won' && !F.crouch && !(F.inv > 1.2) ? shootPose(F) : -1, sim = DS.Assets.get('fox_shoot');
    if (sp >= 0 && sim) {
      const w = sim.width / 4;
      c.save(); c.translate(sx, F.y); if (F.inv > 0 && Math.floor(F.inv * 14) % 2) c.globalAlpha = 0.45;
      c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(0, 1, 34, 5, 0, 0, TAU); c.fill();
      c.scale(F.face, 1); const dw = w * 0.25, dh = sim.height * 0.25;
      c.drawImage(sim, sp * w, 0, w, sim.height, -dw / 2, -142, dw, dh);
      c.restore(); return true;
    }
    if (F.crouch) { const ci = DS.Assets.get('gelo_fox_crawl'); if (ci && DS.SPR.fox_crawl) { img = ci; bbs = DS.SPR.fox_crawl; run = true; fa = Math.abs(F.vx) > 15 ? Math.floor(t * (6 + Math.abs(F.vx) / 25)) % 12 : 0; } else fa = 2; }
    else if (F.state === 'lost') fa = 7;
    else if (F.state === 'won') { const si = DS.Assets.get('gelo_fox_super'); if (si && DS.SPR.fox_super) { img = si; bbs = DS.SPR.fox_super; run = true; fa = 4; } else fa = 8; }
    else if (F.inv > 1.2) fa = 6;
    else if (F.atk) fa = 5;
    else if (F.power > 0 && DS.Assets.get('gelo_fox_super') && DS.SPR.fox_super) {
      img = DS.Assets.get('gelo_fox_super'); bbs = DS.SPR.fox_super; run = true;
      fa = F.atk ? (F.atkType === 2 ? 11 : 7) : air ? (F.vy < 0 ? 6 : 5) : spd > 260 ? 3 : spd > 20 ? 1 + Math.floor(t * 10) % 2 : 0;
    }
    else if (F.power > 0) fa = 8;
    else if (air) fa = 4;
    else if (spd > 20 && rimg && rbbs) { img = rimg; bbs = rbbs; fa = Math.floor(t * (9 + spd / 40)) % 6; run = true; }
    else if (spd > 20) fa = 4;
    else fa = 0;
    const K = 0.5, ph = t * (9 + spd / 45), bob = run ? 0 : Math.sin(t * 3) * 0.8;
    if (!run) { const pb = DS.poseBlend(F, 'f', fa, t, 0.09); fa = pb.a; }
    c.save(); c.translate(sx, F.y);
    if (F.inv > 0 && Math.floor(F.inv * 14) % 2) c.globalAlpha = 0.45;
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(0, 1, 34, 5, 0, 0, TAU); c.fill();
    c.scale(F.face, 1); c.rotate((air ? clamp(F.vy / 2200, -0.3, 0.35) : run ? -0.02 : 0) - (F.djT > 0 ? (1 - F.djT / 0.42) * TAU : 0));
    const put = (fr, al) => {
      const b = bbs[fr], cx = (b[0] + b[2]) / 2 - cw / 2, fy = b[3] - ch / 2;
      c.globalAlpha *= al; c.drawImage(img, (fr % 4) * cw, Math.floor(fr / 4) * ch, cw, ch, (-cw / 2 - cx) * K, (-ch / 2 - fy) * K - bob, cw * K, ch * K); c.globalAlpha /= al;
    };
    put(fa, 1); if (fb != null && mix > 0) put(fb, mix);
    c.restore();
    return true;
  }
  function drawFox(c, F, sx) {
    if (drawFoxSprite(c, F, sx)) return;
    if (F.crouch) return drawCrawl(c, F, sx);
    const t = F.t, running = Math.abs(F.vx) > 20 && F.on, air = !F.on, ph = t * 17, bob = running ? Math.abs(Math.sin(ph)) * 2.6 : Math.sin(t * 3) * 0.6;
    const lg = (x0, y0, x1, y1, st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach((q, i) => g.addColorStop(i / (st.length - 1), q)); return g; };
    c.save(); c.translate(sx, F.y);
    if (F.inv > 0 && Math.floor(F.inv * 14) % 2) c.globalAlpha = 0.45;
    if (F.power > 0) glow(c, 0, -30, 100 + Math.sin(t * 14) * 8, 'rgba(255,210,90,1)', 0.7);
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(0, 1, 30, 5, 0, 0, TAU); c.fill();
    c.scale(F.face * 1.3, 1.3);
    c.rotate(air ? clamp(F.vy / 1500, -0.4, 0.5) : running ? 0.05 : 0);
    c.lineJoin = 'round'; c.lineCap = 'round';
    // ---- coda: grande piuma a sfumatura con la punta bianca
    c.save(); c.translate(-17, -24 - bob); c.rotate(-0.6 + Math.sin(t * 5) * 0.13 + (running ? Math.sin(ph) * 0.1 : 0) + (air ? 0.4 : 0));
    const tail = () => { c.beginPath(); c.moveTo(2, 7); c.bezierCurveTo(-18, 14, -50, 6, -66, -22); c.bezierCurveTo(-56, -42, -30, -40, -14, -26); c.bezierCurveTo(-8, -20, -2, -10, 2, -4); c.closePath(); };
    tail(); c.fillStyle = lg(0, 8, -62, -30, ['#d8641a', '#f48a24', '#ffb04a']); c.fill();
    c.save(); tail(); c.clip(); c.beginPath(); c.moveTo(-44, -44); c.quadraticCurveTo(-48, -14, -80, -8); c.lineTo(-80, -50); c.closePath(); c.fillStyle = '#fff6e6'; c.fill();
    c.strokeStyle = 'rgba(160,70,10,0.5)'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-6 - i * 8, 2 - i * 3); c.quadraticCurveTo(-24 - i * 8, -6 - i * 5, -38 - i * 6, -20 - i * 4); c.stroke(); }
    c.restore(); tail(); c.lineWidth = 3.4; c.strokeStyle = OL; c.stroke();
    c.beginPath(); c.moveTo(-6, -8); c.bezierCurveTo(-24, -2, -44, -8, -56, -26); c.lineWidth = 2.6; c.strokeStyle = 'rgba(255,225,160,0.7)'; c.stroke();
    c.restore();
    // ---- zampe lontane
    const leg = (x, s0, col, sock) => {
      const sw = air ? (x > 0 ? 9 : -10) : running ? Math.sin(ph + s0) * 11 : 0, lift = air ? 6 : running ? Math.max(0, Math.cos(ph + s0)) * 6 : 0;
      const hx = x, hy = -17 - bob, fx = x + sw, fy = -2 - lift, kx = (hx + fx) / 2 + 3, ky = (hy + fy) / 2 - 1;
      c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo(kx, ky, fx, fy); c.lineWidth = 11; c.strokeStyle = OL; c.stroke(); c.lineWidth = 6; c.strokeStyle = col; c.stroke();
      c.beginPath(); c.moveTo((kx + fx) / 2, (ky + fy) / 2); c.lineTo(fx, fy); c.lineWidth = 6; c.strokeStyle = sock; c.stroke();
      c.beginPath(); c.ellipse(fx + 2, fy + 0.6, 5, 3.2, 0, 0, TAU); fsx(c, sock, 2.2);
    };
    leg(-10, Math.PI, '#b85a18', '#2a1c26'); leg(14, 0, '#b85a18', '#2a1c26');
    // ---- corpo
    c.beginPath(); c.moveTo(-22, -26 - bob); c.bezierCurveTo(-24, -40 - bob, -4, -42 - bob, 12, -39 - bob); c.bezierCurveTo(24, -37 - bob, 28, -26 - bob, 22, -17 - bob); c.bezierCurveTo(10, -8 - bob, -14, -9 - bob, -22, -26 - bob); c.closePath();
    fsx(c, lg(0, -42, 0, -9, ['#ffb44e', '#f58a22', '#d8641a']), 3.4);
    c.save(); c.clip(); c.beginPath(); c.ellipse(8, -14 - bob, 24, 10, 0.1, 0, TAU); c.fillStyle = '#fff1d6'; c.fill(); c.restore();
    c.beginPath(); c.moveTo(-14, -38 - bob); c.quadraticCurveTo(2, -43 - bob, 16, -38 - bob); c.lineWidth = 2.4; c.strokeStyle = 'rgba(255,235,180,0.8)'; c.stroke();
    c.beginPath(); c.moveTo(20, -24 - bob); c.lineTo(27, -19 - bob); c.lineTo(20, -17 - bob); c.closePath(); fsx(c, '#fff1d6', 2);
    // ---- zampe vicine
    leg(-4, 0, '#e07420', '#2a1c26'); leg(20, Math.PI, '#e07420', '#2a1c26');
    // ---- sciarpa al vento
    const fl = Math.sin(t * 9) * 4, fl2 = Math.sin(t * 9 + 1.2) * 6;
    c.beginPath(); c.moveTo(8, -38 - bob); c.bezierCurveTo(-8, -42 - bob + fl, -22, -38 - bob + fl2, -36, -42 - bob + fl2 * 1.3); c.lineTo(-34, -30 - bob + fl2); c.bezierCurveTo(-20, -30 - bob + fl, -6, -30 - bob, 10, -30 - bob); c.closePath(); fsx(c, lg(0, -44, 0, -28, ['#ff6a5a', '#d82a3a', '#9a1626']), 2.8);
    c.beginPath(); c.moveTo(8, -38 - bob); c.quadraticCurveTo(21, -35 - bob, 21, -26 - bob); c.lineTo(9, -26 - bob); c.closePath(); fsx(c, '#e03242', 2.6);
    c.save(); c.translate(27, -44 - bob); foxHead(c, t, air ? -0.08 : 0, false); c.restore();
    c.restore();
    c.restore();
  }

  function draw(ctx, G, V) {
    const F = G.fox, VW = V.VW, VH = V.VH, cam = F.camX, t = F.t;
    ctx.save();
    if (F.shake > 0) ctx.translate(rnd(-1, 1) * F.shake * 0.5, rnd(-1, 1) * F.shake * 0.5);
    drawBG(ctx, F, VW, VH);
    ctx.fillStyle = 'rgba(10,8,40,0.3)'; ctx.fillRect(0, 0, VW, VH);        // luce da notte: la furtività
    // bandiera di arrivo
    const fx = F.finish - cam;
    if (fx > -100 && fx < VW + 100) {
      ctx.strokeStyle = OL; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(fx, GROUND); ctx.lineTo(fx, GROUND - 250); ctx.stroke();
      ctx.strokeStyle = '#d8d8e0'; ctx.lineWidth = 6; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx + 3, GROUND - 246); ctx.quadraticCurveTo(fx + 60, GROUND - 230 + Math.sin(t * 5) * 8, fx + 110, GROUND - 214 + Math.sin(t * 5 + 1) * 6); ctx.lineTo(fx + 3, GROUND - 170); ctx.closePath(); fsx(ctx, '#3ad06a', 3);
      glow(ctx, fx, GROUND - 120, 160, 'rgba(120,255,160,1)', 0.35);
    }
    for (const c of F.crates) {
      const sx = c.x - cam; if (c.turret || sx < -80 || sx > VW + 80) continue;
      for (let k = 0; k < c.h / 64; k++) {
        const y = GROUND - 64 * (k + 1);
        rr(ctx, sx - 32, y, 64, 64, 5); fsx(ctx, '#a8763c', 3.4);
        ctx.strokeStyle = 'rgba(60,34,14,0.7)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(sx - 28, y + 6); ctx.lineTo(sx + 28, y + 58); ctx.moveTo(sx + 28, y + 6); ctx.lineTo(sx - 28, y + 58); ctx.stroke();
        ctx.fillStyle = 'rgba(255,230,170,0.35)'; ctx.fillRect(sx - 28, y + 4, 56, 4);
      }
    }
    for (const pl of F.plats) {
      const sx = pl.x - cam; if (sx < -300 || sx > VW + 300) continue;
      const l = sx - pl.w / 2, y = pl.y, k = 0.6 + 0.4 * Math.sin(t * 6 + pl.x);
      glow(ctx, sx, y + 40, pl.w * 0.5, 'rgba(120,220,255,1)', 0.22 + 0.1 * k);
      for (const fx2 of [0.2, 0.8]) { ctx.beginPath(); ctx.moveTo(l + pl.w * fx2 - 22, y + 24); ctx.lineTo(l + pl.w * fx2 + 22, y + 24); ctx.lineTo(l + pl.w * fx2 + 10, y + 52 + 12 * k); ctx.lineTo(l + pl.w * fx2 - 10, y + 52 + 12 * k); ctx.closePath(); ctx.fillStyle = 'rgba(140,235,255,' + (0.5 + 0.3 * k) + ')'; ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(l + pl.w, y); ctx.lineTo(l + pl.w - 26, y + 28); ctx.lineTo(l + 26, y + 28); ctx.closePath();
      const pg = ctx.createLinearGradient(0, y, 0, y + 28); pg.addColorStop(0, '#9aa8c0'); pg.addColorStop(0.35, '#5a6a88'); pg.addColorStop(1, '#2e3a56'); fsx(ctx, pg, 3.6);
      ctx.fillStyle = '#c8d4e8'; ctx.fillRect(l + 4, y + 2, pl.w - 8, 4);
      ctx.fillStyle = '#ffd34f'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(l + 40 + i * (pl.w - 80) / 6, y + 15, 3.4, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = OL; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(l + 10, y); ctx.lineTo(l + 10, y - 26); ctx.moveTo(l + pl.w - 10, y); ctx.lineTo(l + pl.w - 10, y - 26); ctx.stroke();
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
    for (const T of F.turrets) {
      const sx = T.x - cam; if (T.dead || sx < -400 || sx > VW + 400) continue;
      const gx = T.gx - cam, hot = T.lock > 0.25, col = hot ? '255,70,60' : '255,240,160';
      const bg2 = ctx.createLinearGradient(0, GROUND - 92, 0, GROUND); bg2.addColorStop(0, 'rgba(' + col + ',0.5)'); bg2.addColorStop(1, 'rgba(' + col + ',0.16)');
      ctx.beginPath(); ctx.moveTo(sx, GROUND - 92); ctx.lineTo(gx - 70, GROUND); ctx.lineTo(gx + 70, GROUND); ctx.closePath(); ctx.fillStyle = bg2; ctx.fill();
      ctx.beginPath(); ctx.ellipse(gx, GROUND - 2, 70, 9, 0, 0, TAU); ctx.fillStyle = 'rgba(' + col + ',0.45)'; ctx.fill();
      const timg = DS.Assets.get('turret'), tb = DS.SPR && DS.SPR.turret;
      if (timg && tb) {
        const fr = T.burst > 0 ? (Math.floor(t * 20) % 2 ? 4 : 5) : hot ? 9 : T.lit ? 3 : Math.floor(t * 0.5 + T.x) % 2 ? 1 : 0;
        ctx.save(); ctx.translate(sx, GROUND); ctx.scale(gx >= sx ? 1 : -1, 1); sheetDraw(ctx, timg, tb, fr, 0.46, 0); ctx.restore();
        glow(ctx, sx, GROUND - 82, 40, 'rgba(' + col + ',1)', 0.5);
        continue;
      }
      rr(ctx, sx - 30, GROUND - 64, 60, 64, 6); fsx(ctx, '#56657c', 3.4);
      ctx.fillStyle = '#7a8aa4'; ctx.fillRect(sx - 26, GROUND - 60, 52, 6); ctx.fillStyle = '#ffd34f'; for (let k = 0; k < 3; k++) ctx.fillRect(sx - 22 + k * 16, GROUND - 14, 10, 6);
      const ang = Math.atan2(GROUND - (GROUND - 92), gx - sx);
      ctx.save(); ctx.translate(sx, GROUND - 82); ctx.rotate(ang);
      ctx.beginPath(); ctx.rect(0, -6, 46, 12); fsx(ctx, '#3a4558', 3); ctx.restore();
      ctx.beginPath(); ctx.arc(sx, GROUND - 82, 17, Math.PI, TAU); ctx.closePath(); fsx(ctx, '#8a95a8', 3.4);
      ctx.beginPath(); ctx.arc(sx, GROUND - 82, 6, 0, TAU); ctx.fillStyle = hot ? '#ff3a30' : '#ffe38a'; ctx.fill(); glow(ctx, sx, GROUND - 82, 40, 'rgba(' + col + ',1)', 0.6);
    }
    for (const s of F.soldiers) {
      const sx = s.x - cam; if (sx < -90 || sx > VW + 90) continue;
      if (!s.dead && !s.alert) {                           // cono di vista
        const r = 430 * s.face, g3 = ctx.createLinearGradient(sx, 0, sx + r, 0); g3.addColorStop(0, 'rgba(255,240,150,' + (0.22 + s.det * 0.3) + ')'); g3.addColorStop(1, 'rgba(255,240,150,0)');
        ctx.beginPath(); ctx.moveTo(sx + s.face * 10, s.gy - 86); ctx.lineTo(sx + r, GROUND - 6); ctx.lineTo(sx + r, GROUND + 6); ctx.lineTo(sx + s.face * 10, s.gy - 80); ctx.closePath(); ctx.fillStyle = g3; ctx.fill();
        if (s.det > 0.05) { ctx.font = '900 30px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = OL; ctx.strokeText('?', sx, s.gy - 118); ctx.fillStyle = s.det > 0.45 ? '#ffb347' : '#fff3a8'; ctx.fillText('?', sx, s.gy - 118); }
      }
      if (s.type === 'sniper' && s.alert && s.state === 'aim' && !s.dead) {                // mirino laser
        const a = 0.25 + 0.6 * (1 - clamp(s.t / (TY.sniper.a / Math.sqrt(F.def.diff)), 0, 1)), mx = sx + s.face * 52, my = s.gy - 50;
        ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = '#ff3a30'; ctx.lineWidth = 2; ctx.shadowColor = '#ff3a30'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(F.x - cam, F.y - 24); ctx.stroke(); ctx.restore();
      }
      drawSoldier(ctx, s, sx, t);
    }
    for (const b of F.bullets) { const sx = b.x - cam;
      if (b.rocket) { ctx.save(); ctx.translate(sx, b.y); ctx.scale(Math.sign(b.vx), 1); glow(ctx, -26, 0, 46 + Math.sin(F.t * 40) * 6, 'rgba(255,150,40,1)', 0.8); ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-52 - Math.random() * 14, -5); ctx.lineTo(-52 - Math.random() * 14, 5); ctx.closePath(); ctx.fillStyle = '#ffd06a'; ctx.fill(); rr(ctx, -30, -6, 44, 12, 4); fsx(ctx, '#8a95a8', 3); ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(28, 0); ctx.lineTo(14, 6); ctx.closePath(); fsx(ctx, '#e8483a', 3); ctx.restore(); continue; }
      if (b.fast) { glow(ctx, sx, b.y, 30, 'rgba(120,235,255,1)', 0.8); ctx.beginPath(); ctx.moveTo(sx - b.vx * 0.07, b.y - (b.vy || 0) * 0.07); ctx.lineTo(sx, b.y); ctx.lineCap = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(180,245,255,0.9)'; ctx.stroke(); continue; } glow(ctx, sx, b.y, 34, 'rgba(255,211,79,1)', 0.7); ctx.beginPath(); ctx.moveTo(sx - Math.sign(b.vx) * 30, b.y); ctx.lineTo(sx, b.y); ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 4.5; ctx.strokeStyle = '#fff3b0'; ctx.stroke(); }
    for (const n of F.nades) {
      const sx = n.x - cam; ctx.beginPath(); ctx.arc(sx, n.y, 10, 0, TAU); fsx(ctx, '#4a5a2a', 3);
      if (n.fuse >= 0) { const r = 110 * (1 - n.fuse / 0.6); ctx.beginPath(); ctx.arc(sx, n.gy - 4, 110, Math.PI, TAU); ctx.strokeStyle = 'rgba(255,90,70,0.55)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(sx, n.gy - 4, r, Math.PI, TAU); ctx.fillStyle = 'rgba(255,90,70,0.22)'; ctx.fill(); }
    }
    drawFox(ctx, F, F.x - cam);
    drawOrbs(ctx, F, cam);
    for (const p of F.parts) { ctx.globalAlpha = clamp(p.life * 2, 0, 1); ctx.beginPath(); ctx.arc(p.x - cam, p.y, p.r, 0, TAU); ctx.fillStyle = p.col; ctx.fill(); ctx.globalAlpha = 1; }
    for (const tx of F.texts) { ctx.globalAlpha = clamp(tx.life * 2, 0, 1); ctx.font = '800 ' + tx.size + 'px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.strokeStyle = OL; ctx.strokeText(tx.s, tx.x - cam, tx.y); ctx.fillStyle = tx.col; ctx.fillText(tx.s, tx.x - cam, tx.y); ctx.globalAlpha = 1; }
    // bruma in basso e lampo di danno
    const vg = ctx.createLinearGradient(0, VH - 120, 0, VH); vg.addColorStop(0, 'rgba(10,6,20,0)'); vg.addColorStop(1, 'rgba(10,6,20,0.45)'); ctx.fillStyle = vg; ctx.fillRect(0, VH - 120, VW, 120);
    if (F.flash > 0) { ctx.fillStyle = 'rgba(255,60,60,' + F.flash * 0.45 + ')'; ctx.fillRect(0, 0, VW, VH); }
    drawEnergy(ctx, 26, VH - 36, F.en);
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
    $('plabel').textContent = 'Verso la bandiera · ' + (F.spotted ? 'scoperto ' + F.spotted + ' volte' : 'mai scoperto: bonus FANTASMA');
    $('goalnote').textContent = F.power > 0 ? 'SUPER VOLPE! ' + Math.ceil(F.power) : F.crouch ? 'FURTIVO' : '';
    $('hint').textContent = F.t < 10 ? 'Frecce: muoviti · ↓ (S): striscia e resta nell\'ombra · SU o SPAZIO: salta · premilo di nuovo in aria: DOPPIO SALTO · pesta i soldati alle spalle · C: palla di energia' : F.t < 20 ? 'Evita i coni di vista e il faro delle torrette · nasconditi dietro le casse · strisciando passi sotto i colpi' : '';
    $('combo').style.display = 'none'; $('energy').style.display = 'none'; $('xp').style.display = 'none';
    $('bossbar').classList.add('hidden');
  }

  DS.Fox = { init, update, draw, hud, drawFox, orbFire, orbTick, orbBurst, drawOrbs, drawEnergy, shootPose };
})();
