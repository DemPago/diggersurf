/* DiggerSurf — logica di gioco: fisica nel mezzo e in aria, scatto, tuffo DONK!,
   danno/armatura/CLINK!, nemici con attacchi telegrafati, boss a fasi, Gemma Magica, salvataggio. */
(function () {
  'use strict';
  const DS = window.DS, A = DS.Audio;
  const $ = (id) => document.getElementById(id);
  const cv = $('c'), ctx = cv.getContext('2d');
  const VH = 720;
  let VW = 1280, S = 1;
  const Q = new URLSearchParams(location.search);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const BOSS_AT = 10;
  const FLOOR = DS.FLOOR;
  let nextId = 1;

  /* ------------------------------------------------------------ salvataggio */
  const SAVE_KEY = 'diggersurf-v1';
  function loadSave() {
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.best && s.gems) return s; } catch (e) {}
    return { best: {}, gems: [] };
  }
  let save = loadSave();
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

  /* ------------------------------------------------------------ schermo */
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth, H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    S = cv.height / VH; VW = cv.width / S;
  }
  window.addEventListener('resize', resize);
  resize();

  /* ------------------------------------------------------------ input */
  const input = { sx: 0, sy: 0, has: false, act: false };
  const keys = {};
  cv.addEventListener('pointermove', (e) => { input.sx = e.clientX; input.sy = e.clientY; input.has = true; });
  cv.addEventListener('pointerdown', (e) => {
    input.sx = e.clientX; input.sy = e.clientY; input.has = true; input.act = true;
    A.unlock(); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  });
  window.addEventListener('keydown', (e) => {
    keys[e.code] = 1;
    if (e.code === 'Space') { input.act = true; e.preventDefault(); A.unlock(); }
    if (e.code === 'KeyM') toggleMute();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = 0; });
  function toggleMute() { $('mute').classList.toggle('off', A.toggle()); }
  $('mute').addEventListener('click', toggleMute);

  /* ------------------------------------------------------------ stato */
  let G = null;
  const AUTO = Q.get('auto') === '1';
  const GOD = Q.get('god') === '1';

  function newGame(wi, state) {
    const w = DS.WORLDS[wi];
    G = {
      wi, world: w, state, t: 0, score: 0, kills: 0, combo: 0, comboT: 0,
      hitstop: 0, flash: 0, white: 0, shake: 0, enemies: [], projs: [], parts: [], texts: [], items: [],
      spawnT: 0.5, boss: null, bossDone: false, autoT: 0, autoAct: 0, ambT: 0, endT: 0,
      cam: { x: 0, y: -40 },
      P: { x: 0, y: 320, vx: 0, vy: 0, hp: 5, maxHp: 5, en: 100, inv: 0, boostT: 0, dive: false, air: false, airT: 0, face: 1, ang: 0, sq: 0, r: 22, trail: [], trT: 0 },
    };
    if (state !== 'menu') for (let i = 0; i < 4; i++) spawnEnemy(true);
  }

  /* ------------------------------------------------------------ particelle e testi */
  function part(type, x, y, vx, vy, life, size, o) {
    if (G.parts.length > 420) G.parts.shift();
    G.parts.push(Object.assign({ type, x, y, vx, vy, life, max: life, size, grav: 0, drag: 0 }, o || {}));
  }
  function text(x, y, txt, col, size) { G.texts.push({ x, y, txt, col: col || '#fff', size: size || 30, life: 0.9, max: 0.9 }); }
  function splash(x, y, n, power) {
    for (let i = 0; i < n; i++) part('splash', x + rnd(-16, 16), y, rnd(-1, 1) * 160 * power, -rnd(120, 420) * power, rnd(0.5, 0.9), rnd(3, 7), { grav: 1100, col: G.world.foam });
    part('ring', x, y, 0, 0, 0.7, 150 * power, { front: true });
  }
  function debris(x, y, n, col) { for (let i = 0; i < n; i++) part('debris', x, y, rnd(-1, 1) * 380, rnd(-1, 1) * 380, rnd(0.5, 0.9), rnd(5, 11), { grav: 300, col, drag: 2 }); }

  /* ------------------------------------------------------------ nemici */
  function makeEnemy(def, x, y, boss) {
    const hp = def.hp;
    return {
      id: nextId++, def, kind: def.kind, boss: !!boss, x, y, baseY: y, vx: 0, vy: 0, hp, maxHp: hp, lag: hp, lagT: 0,
      armor: def.armor, size: def.size, r: def.size * (boss ? 0.8 : 0.62), atk: boss ? 'boss' : def.atk, speed: def.speed,
      state: 'idle', t: Math.random() * 6, dir: Math.random() < 0.5 ? -1 : 1, face: 1, cool: rnd(0.6, 2), wt: 0, windDur: boss ? 1.1 : 0.8,
      aim: 0, at: 0, rt: 0, hitT: 0, cd: 0, stun: 0, bobA: rnd(8, 20), bobF: rnd(0.8, 1.6), smokeT: 0, next: 0,
    };
  }
  function spawnEnemy(initial) {
    const w = G.world, P = G.P;
    let r = Math.random(), def = w.enemies[0];
    for (const d of w.enemies) { r -= d.w; if (r <= 0) { def = d; break; } }
    const side = Math.random() < 0.5 ? -1 : 1;
    let x = initial ? P.x + rnd(-1200, 1200) : P.x + side * rnd(950, 1500);
    if (Math.abs(x - P.x) < 480) x = P.x + side * 520;
    const y = rnd(def.depth[0], def.depth[1]);
    G.enemies.push(makeEnemy(def, x, y, false));
  }
  function spawnBoss() {
    const b = G.world.boss;
    const def = { kind: b.kind, hp: b.hp, armor: b.armor, size: b.size, atk: 'boss', speed: 110 };
    const side = G.P.face || 1;
    G.boss = makeEnemy(def, G.P.x + side * 900, clamp(G.P.y, 650, 1300), true);
    G.boss.name = b.name;
    G.bossIntro = 2.2;
    A.sfx('bosswarn'); G.shake = 16;
    text(G.P.x, G.P.y - 120, b.name + '!', '#ff7a6b', 52);
    banner('⚠ ' + b.name, 'Servono scatto e tuffo per romperne l\'armatura');
  }
  function phase(e) { const f = e.hp / e.maxHp; return f > 0.66 ? 1 : f > 0.33 ? 2 : 3; }

  function shoot(e, ang, spd, n, spread) {
    for (let i = 0; i < n; i++) {
      const a = n === 1 ? ang : ang - spread / 2 + (spread * i) / (n - 1);
      G.projs.push({ x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: e.boss ? 14 : 11, life: 4, col: G.world.proj });
    }
    A.sfx('shoot');
  }

  function updateEnemy(e, dt) {
    const P = G.P;
    e.t += dt; e.cd -= dt; e.hitT -= dt;
    if (e.lag > e.hp) { e.lagT -= dt; if (e.lagT <= 0) e.lag = Math.max(e.hp, e.lag - e.maxHp * 0.7 * dt); } else e.lag = e.hp;
    if (e.hp / e.maxHp < 0.35) { e.smokeT -= dt; if (e.smokeT <= 0) { e.smokeT = 0.12; part('smoke', e.x + rnd(-e.r, e.r) * 0.6, e.y - e.r * 0.4, rnd(-20, 20), -rnd(40, 90), 0.9, rnd(8, 16)); } }
    const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (e.stun > 0) {
      e.stun -= dt; e.x += e.vx * dt; e.y += e.vy * dt; const f = Math.exp(-4 * dt); e.vx *= f; e.vy *= f; return;
    }
    if (Math.abs(e.vx) > 8) e.face = e.vx > 0 ? 1 : -1; else if (Math.abs(dx) > 30) e.face = dx > 0 ? 1 : -1;
    const sight = e.boss ? 1500 : 760;
    const canAtk = e.atk !== 'none' && (P.y > 20 || e.boss);
    switch (e.state) {
      case 'idle': {
        // si muove su e giù e si avvicina lentamente al giocatore se è lontano
        const far = Math.abs(dx) > 1300;
        const dirx = far ? Math.sign(dx) : e.dir;
        const sp = e.boss ? e.speed + 30 * (phase(e) - 1) : e.speed;
        e.vx = dirx * sp; e.x += e.vx * dt;
        if (e.boss) e.baseY += clamp(P.y - e.baseY, -90, 90) * dt * 0.8;
        e.baseY = clamp(e.baseY, e.def.depth ? e.def.depth[0] - 60 : 500, e.def.depth ? e.def.depth[1] + 60 : 1500);
        const ty = e.baseY + Math.sin(e.t * e.bobF) * e.bobA; e.vy = (ty - e.y) * 2.5; e.y += e.vy * dt;
        if (Math.random() < dt * 0.15) e.dir = -e.dir;
        e.cool -= dt;
        if (canAtk && e.cool <= 0 && d < sight && e.cd <= 0) {
          e.state = 'wind'; e.wt = e.boss ? [1.1, 0.95, 0.8][phase(e) - 1] : e.windDur; e.windDur = e.wt;
          e.aim = Math.atan2(dy, dx); A.sfx(e.boss ? 'bosswarn' : 'warn');
          if (e.boss) { const p = phase(e); e.mode = p === 1 ? 'lunge' : p === 2 ? (e.next++ % 2 ? 'lunge' : 'fan') : ['ring', 'lunge', 'fan'][e.next++ % 3]; }
        }
        break;
      }
      case 'wind': {
        e.wt -= dt; e.vx = e.vy = 0; e.face = dx > 0 ? 1 : -1;
        if (e.wt > e.windDur * 0.35) e.aim = Math.atan2(dy, dx);   // l'ultimo istante è fisso: si può schivare
        if (e.wt <= 0) {
          const mode = e.boss ? e.mode : e.atk;
          if (mode === 'lunge') {
            const sp = e.boss ? 980 + 90 * phase(e) : 760;
            e.vx = Math.cos(e.aim) * sp; e.vy = Math.sin(e.aim) * sp; e.state = 'attack'; e.at = e.boss ? 0.55 : 0.42;
          } else {
            if (mode === 'shoot') shoot(e, e.aim, 360, 1, 0);
            else if (mode === 'fan') shoot(e, e.aim, 420, 5, 0.9);
            else if (mode === 'ring') shoot(e, 0, 330, 12, Math.PI * 2 * 11 / 12);
            e.state = 'recover'; e.rt = e.boss ? 0.7 : 0.8;
          }
        }
        break;
      }
      case 'attack': {
        e.at -= dt; e.x += e.vx * dt; e.y += e.vy * dt;
        part('smoke', e.x, e.y, 0, 0, 0.35, e.r * 0.4);
        if (e.at <= 0) { e.state = 'recover'; e.rt = e.boss ? 0.8 : 0.7; }
        break;
      }
      case 'recover': {
        e.rt -= dt; e.x += e.vx * dt; e.y += e.vy * dt; const f = Math.exp(-5 * dt); e.vx *= f; e.vy *= f;
        if (e.rt <= 0) { e.state = 'idle'; e.cool = e.boss ? [1.6, 1.2, 0.8][phase(e) - 1] : rnd(1.5, 2.8); e.baseY = clamp(e.y, 200, FLOOR - 200); }
        break;
      }
    }
    e.y = clamp(e.y, 120, FLOOR - 60);
    if (e.state !== 'attack' && e.state !== 'wind') e.x += 0;
  }

  /* ------------------------------------------------------------ danno */
  function hurt(n, fx, fy) {
    const P = G.P;
    if (P.inv > 0 || G.state !== 'play') return;
    if (!GOD) P.hp -= n;
    P.inv = 1.4; G.flash = 0.35; G.shake = 16; G.hitstop = 0.07; G.combo = 0; G.comboT = 0;
    const a = Math.atan2(P.y - fy, P.x - fx); P.vx += Math.cos(a) * 420; P.vy += Math.sin(a) * 420;
    A.sfx('hurt'); text(P.x, P.y - 50, '-' + n, '#ff6a6a', 34);
    debris(P.x, P.y, 8, G.world.accent);
    if (P.hp <= 0) gameOver();
  }

  function ram(e, speed) {
    const P = G.P;
    if (e.armor > 0 && speed < e.armor) {
      // CLINK! troppo piano: rimbalzo
      const a = Math.atan2(P.y - e.y, P.x - e.x), sp = Math.max(260, speed * 0.55);
      P.vx = Math.cos(a) * sp; P.vy = Math.sin(a) * sp; P.dive = false; e.cd = 0.35;
      for (let i = 0; i < 9; i++) part('spark', (P.x + e.x) / 2, (P.y + e.y) / 2, rnd(-1, 1) * 420, rnd(-1, 1) * 420, 0.35, 2.4);
      text((P.x + e.x) / 2, (P.y + e.y) / 2 - 30, 'CLINK!', '#cfe3ff', 34);
      A.sfx('clink'); G.shake = Math.max(G.shake, 7); G.hitstop = 0.035;
      return;
    }
    const mult = 1 + Math.min(G.combo, 10) * 0.08;
    const dmg = Math.max(1, Math.round((speed / 100) * mult));
    e.hp -= dmg; e.hitT = 0.16; e.cd = 0.28; e.lagT = 0.35;
    G.combo++; G.comboT = 3;
    const a = Math.atan2(e.y - P.y, e.x - P.x);
    e.vx = Math.cos(a) * 420; e.vy = Math.sin(a) * 420; e.stun = Math.max(e.stun, 0.18);
    if (e.state === 'wind') e.state = 'idle';
    P.vx *= 0.5; P.vy *= 0.5; P.sq = 0.16;
    G.hitstop = e.hp <= 0 ? 0.11 : 0.055; G.shake = Math.max(G.shake, e.hp <= 0 ? 16 : 9);
    text(e.x, e.y - e.r - 14, String(dmg), speed > 900 ? '#ffe38a' : '#ffffff', speed > 900 ? 44 : 34);
    debris(e.x, e.y, 6, G.world.accent);
    A.sfx('hit');
    if (e.hp <= 0) kill(e);
  }

  function kill(e) {
    const gain = Math.round((e.boss ? 2000 : 100) * (1 + Math.min(G.combo, 10) * 0.1));
    G.score += gain;
    text(e.x, e.y - e.r, '+' + gain, '#ffe38a', e.boss ? 46 : 30);
    debris(e.x, e.y, e.boss ? 40 : 14, G.world.accent);
    for (let i = 0; i < (e.boss ? 24 : 8); i++) part('smoke', e.x + rnd(-e.r, e.r), e.y + rnd(-e.r, e.r), rnd(-60, 60), -rnd(30, 120), 1.1, rnd(14, 30));
    part('ring', e.x, e.y, 0, 0, 0.6, e.r * 3, { front: true });
    A.sfx('kill'); G.P.en = Math.min(100, G.P.en + 25);
    if (e.boss) {
      G.boss = null; G.bossDone = true; G.shake = 26; G.white = 0.5; G.projs.length = 0;
      G.items.push({ x: e.x, y: e.y, kind: 'gem' });
      banner('Gemma Magica!', 'Raccoglila per completare il mondo');
    } else {
      G.kills++;
      if (G.kills % 5 === 0 && G.P.hp < G.P.maxHp) { G.P.hp++; text(G.P.x, G.P.y - 60, '+♥', '#ff8aa0', 36); }
    }
  }

  /* ------------------------------------------------------------ fine partita */
  function gameOver() {
    G.state = 'over'; G.endT = 0.9;
    A.sfx('over'); A.stopDrone();
    const k = G.world.id;
    const newBest = G.score > (save.best[k] || 0);
    if (newBest) { save.best[k] = G.score; persist(); }
    setTimeout(() => {
      $('endtitle').textContent = 'Ko!';
      $('endtext').innerHTML = 'Punteggio <b>' + G.score + '</b>' + (newBest ? ' · <b>nuovo record!</b>' : ' · record ' + (save.best[k] || 0)) + '<br>Nemici sconfitti: ' + G.kills;
      endAction = () => startGame(G.wi);
      $('again').textContent = 'Riprova';
      $('end').classList.remove('hidden'); $('hud').classList.add('hidden');
    }, 900);
  }
  let endAction = null;
  function win() {
    if (G.state !== 'play') return;
    G.state = 'won'; A.sfx('gem'); A.stopDrone();
    const id = G.world.id;
    if (!save.gems.includes(id)) save.gems.push(id);
    G.score += 1000;
    if (G.score > (save.best[id] || 0)) save.best[id] = G.score;
    persist();
    const next = DS.WORLDS[G.wi + 1];
    setTimeout(() => {
      $('endtitle').textContent = 'Mondo completato!';
      $('endtext').innerHTML = 'Gemma Magica conquistata · punteggio <b>' + G.score + '</b>' + (next ? '<br>Si apre il mondo: <b>' + next.name + '</b>' : '<br>Hai finito tutti i mondi disponibili. Altri quattro arriveranno!');
      const wi = G.wi;
      endAction = () => startGame(next ? wi + 1 : wi);
      $('again').textContent = next ? 'Prossimo mondo' : 'Rigioca';
      $('end').classList.remove('hidden'); $('hud').classList.add('hidden');
    }, 1600);
  }

  /* ------------------------------------------------------------ azione del giocatore */
  function target() {
    const P = G.P;
    if (G.state === 'menu' || AUTO) return autopilot();
    if (keys.KeyW || keys.ArrowUp || keys.KeyS || keys.ArrowDown || keys.KeyA || keys.ArrowLeft || keys.KeyD || keys.ArrowRight) {
      const dx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      const dy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
      return { x: P.x + dx * 300, y: P.y + dy * 300 };
    }
    if (!input.has) return { x: P.x + P.face * 200, y: P.y };
    return { x: G.cam.x + (input.sx / window.innerWidth) * VW - VW / 2, y: G.cam.y + (input.sy / window.innerHeight) * VH - VH / 2 };
  }

  function autopilot() {
    const P = G.P;
    if (G.state === 'menu') {
      const a = G.t * 0.5;
      return { x: P.x + Math.cos(a) * 500, y: 280 + Math.sin(a * 1.3) * 200 };
    }
    G.autoT += 1 / 60;
    let tg = null, bd = 1e9;
    const list = G.boss ? [G.boss] : G.enemies;
    for (const e of list) { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < bd) { bd = d; tg = e; } }
    if (G.items[0]) tg = G.items[0], bd = 0;
    const cyc = G.autoT % 11;
    if (cyc < 2.6 && !G.boss) return { x: P.x + 180 * P.face, y: -420 };       // ogni tanto salta fuori
    G.autoAct -= 1 / 60;
    if (P.air && P.vy > 150 && !P.dive) { input.act = true; }
    else if (tg && bd < 460 && P.en >= 34 && G.autoAct <= 0 && !P.air) { input.act = true; G.autoAct = 0.7; }
    if (!tg) return { x: P.x + 200, y: 500 };
    return { x: tg.x + (tg.state === 'wind' ? Math.cos(tg.aim + 1.6) * 260 : 0), y: tg.y };
  }

  function doAct(tg) {
    const P = G.P, ph = G.world.phys;
    if (P.air) {
      if (!P.dive && P.vy > -260) {
        P.dive = true; P.vy = 1500; P.vx *= 0.25; P.sq = 0.1; A.sfx('boost');
        for (let i = 0; i < 6; i++) part('spark', P.x + rnd(-20, 20), P.y - 20, 0, -900, 0.25, 3);
      }
    } else if (P.en >= 34) {
      P.en -= 34;
      let dx = tg.x - P.x, dy = tg.y - P.y; const d = Math.hypot(dx, dy) || 1;
      if (d < 20) { dx = P.face; dy = 0; } else { dx /= d; dy /= d; }
      P.vx = dx * ph.boost; P.vy = dy * ph.boost; P.boostT = 0.45; P.sq = 0.14; G.shake = Math.max(G.shake, 3);
      A.sfx('boost');
      for (let i = 0; i < 10; i++) part('bubble', P.x + rnd(-14, 14), P.y + rnd(-14, 14), -dx * rnd(60, 220), -dy * rnd(60, 220), 0.9, rnd(2, 6));
    }
  }

  /* ------------------------------------------------------------ aggiornamento */
  function update(dt) {
    if (G.hitstop > 0) { G.hitstop -= dt; return; }
    const P = G.P, w = G.world, ph = w.phys, cam = G.cam;
    G.t += dt;
    G.shake = Math.max(0, G.shake - dt * 50); G.flash = Math.max(0, G.flash - dt * 1.6); G.white = Math.max(0, G.white - dt * 1.2);
    P.inv = Math.max(0, P.inv - dt); P.boostT = Math.max(0, P.boostT - dt); P.sq *= Math.exp(-dt * 9);
    if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }

    const tg = target();
    if (G.state === 'over') { P.vx *= 0.97; P.vy += 300 * dt; P.x += P.vx * dt; P.y += P.vy * dt; tickWorld(dt); return; }
    if (G.state === 'won') tickWorld(dt);

    const surf = DS.surfY(P.x, G.t);
    const inMed = P.y > surf;
    if (G.state === 'play' || G.state === 'menu') {
      if (input.act) { input.act = false; if (G.state === 'play') doAct(tg); }
      if (inMed) {
        if (P.air) {
          P.air = false;
          const sp = Math.abs(P.vy);
          if (P.dive) donk();
          else if (sp > 300) { splash(P.x, surf, 10, Math.min(1.3, sp / 800)); A.sfx('splash'); }
          if (P.airT > 0.9 && G.state === 'play') { const b = Math.round(P.airT * 120); G.score += b; text(P.x, surf - 60, 'Salto! +' + b, '#ffffff', 28); }
        }
        const dx = tg.x - P.x, dy = tg.y - P.y, d = Math.hypot(dx, dy);
        if (d > 6) { const k = Math.min(1, d / 140), a = ph.drag * ph.maxSpeed * k; P.vx += (dx / d) * a * dt; P.vy += (dy / d) * a * dt; }
        const f = Math.exp(-ph.drag * dt * (P.dive ? 0.5 : 1)); P.vx *= f; P.vy *= f;
        if (P.dive && Math.hypot(P.vx, P.vy) < 560) P.dive = false;
        P.en = Math.min(100, P.en + 22 * dt);
        if (Math.random() < dt * 14) part('bubble', P.x + rnd(-10, 10), P.y + rnd(-10, 10), rnd(-10, 10), -rnd(20, 60), 1.2, rnd(2, 5));
      } else {
        if (!P.air) {
          P.air = true; P.airT = 0;
          const sp = Math.abs(P.vy);
          if (sp > 250) { splash(P.x, surf, 12, Math.min(1.4, sp / 700)); A.sfx('splash'); }
        }
        P.airT += dt; P.vy += ph.gravity * dt;
        P.vx += clamp(tg.x - P.x, -300, 300) * 1.3 * dt; P.vx *= Math.exp(-0.35 * dt);
      }
      P.x += P.vx * dt; P.y += P.vy * dt;
      if (P.y > FLOOR - 28) { P.y = FLOOR - 28; P.vy = -Math.abs(P.vy) * 0.3; }
      if (Math.abs(P.vx) > 30) P.face = P.vx > 0 ? 1 : -1;
      const want = clamp(Math.atan2(P.vy * P.face, Math.max(40, Math.abs(P.vx))), -1.3, 1.5);
      P.ang += (want - P.ang) * Math.min(1, dt * 12);
      P.trT -= dt;
      if (P.trT <= 0) { P.trT = 0.016; P.trail.push({ x: P.x, y: P.y }); if (P.trail.length > 16) P.trail.shift(); }
      if (Math.hypot(P.vx, P.vy) < 420 && !P.dive && P.boostT <= 0 && P.trail.length) P.trail.shift();
    }

    if (G.state === 'play') {
      // spawn
      G.spawnT -= dt;
      if (G.spawnT <= 0) { G.spawnT = 1.5; if (G.enemies.length < 9) spawnEnemy(false); }
      if (G.kills >= BOSS_AT && !G.boss && !G.bossDone) spawnBoss();
      // collisioni
      const list = G.boss ? G.enemies.concat([G.boss]) : G.enemies;
      const speed = Math.hypot(P.vx, P.vy);
      for (const e of list) {
        const d = Math.hypot(P.x - e.x, P.y - e.y);
        if (d < P.r + e.r) {
          if (speed > 230 && e.cd <= 0 && e.hp > 0) ram(e, speed);
          else if (e.state === 'attack' || (e.boss && e.state === 'attack')) hurt(1, e.x, e.y);
          else if (e.cd <= 0 && speed <= 230) { const a = Math.atan2(P.y - e.y, P.x - e.x); P.vx += Math.cos(a) * 160 * dt * 30; P.vy += Math.sin(a) * 160 * dt * 30; }
        }
      }
      for (const p of G.projs) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (Math.hypot(P.x - p.x, P.y - p.y) < P.r + p.r) { p.life = 0; hurt(1, p.x - p.vx, p.y - p.vy); }
      }
      G.projs = G.projs.filter((p) => p.life > 0 && p.y > -300);
      G.enemies = G.enemies.filter((e) => e.hp > 0 && Math.abs(e.x - P.x) < 2800);
      for (const it of G.items) if (Math.hypot(P.x - it.x, P.y - it.y) < 70) { G.items = []; win(); break; }
    }
    if (G.state !== 'menu') {
      for (const e of G.enemies) updateEnemy(e, dt);
      if (G.boss) updateEnemy(G.boss, dt);
      if (G.boss && G.bossIntro > 0) G.bossIntro -= dt;
    }
    tickWorld(dt);

    // telecamera
    cam.x += (P.x + P.vx * 0.22 - cam.x) * Math.min(1, dt * 5);
    cam.y += (clamp(P.y * 0.82 - 40, -330, FLOOR - 380) - cam.y) * Math.min(1, dt * 4);
  }

  function donk() {
    const P = G.P;
    const x = P.x, y = DS.surfY(P.x, G.t);
    splash(x, y, 26, 1.6);
    part('ring', x, y, 0, 0, 0.9, 340, { front: true });
    G.shake = 24; G.hitstop = 0.07; G.white = 0.25; A.sfx('donk');
    text(x, y - 80, 'DONK!', '#ffe38a', 64);
    for (const e of G.enemies.concat(G.boss ? [G.boss] : [])) {
      if (Math.hypot(e.x - x, e.y - y) < 560 && !(e.armor > 0 && e.armor > 450 && e.boss)) {
        e.stun = 1.0; if (e.state === 'wind') e.state = 'idle';
        const d = e.armor > 0 ? 0 : 4; if (d) { e.hp -= d; e.hitT = 0.15; e.lagT = 0.3; text(e.x, e.y - e.r, String(d), '#fff', 28); if (e.hp <= 0) kill(e); }
      }
    }
  }

  function tickWorld(dt) {
    const P = G.P, w = G.world, cam = G.cam;
    for (const p of G.parts) {
      p.life -= dt; p.vy += p.grav * dt;
      if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    G.parts = G.parts.filter((p) => p.life > 0);
    for (const t of G.texts) { t.life -= dt; t.y -= 44 * dt; }
    G.texts = G.texts.filter((t) => t.life > 0);
    // particelle d'ambiente (bolle, polvere, braci)
    G.ambT -= dt;
    if (G.ambT <= 0) {
      G.ambT = 0.07;
      const x = cam.x + rnd(-VW / 2 - 60, VW / 2 + 60), y = rnd(Math.max(40, cam.y - VH / 2), cam.y + VH / 2 + 80);
      if (y > 30) {
        if (w.particle === 'bubble') part('bubble', x, y, rnd(-6, 6), -rnd(18, 50), rnd(4, 8), rnd(1.5, 5));
        else if (w.particle === 'mote') part('mote', x, y, rnd(-10, 10), rnd(-14, 6), rnd(4, 8), rnd(1.2, 2.8));
        else part('ember', x, y, rnd(-10, 10), -rnd(30, 80), rnd(3, 6), rnd(1.5, 3.6));
      }
    }
    // schiuma sulla superficie quando il giocatore la attraversa
    if (G.state === 'play' && Math.abs(P.y) < 40 && Math.hypot(P.vx, P.vy) > 300 && Math.random() < dt * 30) part('splash', P.x, DS.surfY(P.x, G.t), rnd(-80, 80), -rnd(40, 160), 0.5, rnd(2, 5), { grav: 900, col: w.foam });
  }

  /* ------------------------------------------------------------ HUD, menu, avvio */
  function banner(a, b) {
    const el = $('banner'); el.innerHTML = '<b>' + a + '</b><small>' + b + '</small>';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  let hudKey = '';
  function hud() {
    if (G.state === 'menu') return;
    const P = G.P;
    const key = [P.hp, G.score, Math.round(P.en), G.combo, G.kills, G.boss ? Math.round(G.boss.hp) : -1].join('|');
    if (key === hudKey) return; hudKey = key;
    let h = ''; for (let i = 0; i < P.maxHp; i++) h += '<span class="' + (i < P.hp ? 'full' : 'empty') + '">♥</span>';
    $('hearts').innerHTML = h;
    $('score').textContent = G.score;
    $('energy').firstElementChild.style.width = P.en + '%';
    $('energy').classList.toggle('low', P.en < 34);
    $('combo').textContent = G.combo >= 2 ? 'Combo x' + G.combo : '';
    $('progress').firstElementChild.style.width = Math.min(100, (G.kills / BOSS_AT) * 100) + '%';
    $('progress').classList.toggle('hidden', !!G.boss || G.bossDone);
    const bb = $('bossbar');
    if (G.boss) { bb.classList.remove('hidden'); $('bossname').textContent = G.boss.name; bb.querySelector('i').style.width = Math.max(0, (G.boss.hp / G.boss.maxHp) * 100) + '%'; }
    else bb.classList.add('hidden');
  }

  function buildMenu() {
    const box = $('worlds'); box.innerHTML = '';
    DS.WORLDS.forEach((w, i) => {
      const unlocked = Q.get('unlock') === '1' || i === 0 || save.gems.includes(DS.WORLDS[i - 1].id);
      const b = document.createElement('button');
      b.className = 'w'; b.disabled = !unlocked;
      b.style.background = 'linear-gradient(160deg,' + w.sky[1] + ' -20%,' + w.med[1] + ' 70%,' + w.med[3] + ')';
      b.innerHTML = '<b>' + w.name + '</b><small>' + (unlocked ? w.tagline : 'Sconfiggi il boss del mondo precedente per sbloccarlo.') + '</small>' +
        '<em>' + (save.gems.includes(w.id) ? '◆ Gemma · ' : '') + (save.best[w.id] ? 'Record ' + save.best[w.id] : unlocked ? 'Gioca' : 'Bloccato') + '</em>';
      b.addEventListener('click', () => { A.unlock(); startGame(i); });
      box.appendChild(b);
    });
  }
  function showMenu() {
    newGame(Number(Q.get('menuworld')) || 0, 'menu');
    A.stopDrone(); buildMenu();
    $('menu').classList.remove('hidden'); $('end').classList.add('hidden'); $('hud').classList.add('hidden');
  }
  const DRONE = [[55, 0], [65, 0.5], [49, 1]];
  function startGame(wi) {
    newGame(wi, 'play'); hudKey = '';
    $('menu').classList.add('hidden'); $('end').classList.add('hidden'); $('hud').classList.remove('hidden');
    const w = G.world; A.drone(DRONE[wi][0], DRONE[wi][1]);
    banner(w.title, w.sub);
    if (Q.get('boss') === '1') G.kills = BOSS_AT;
  }
  $('again').addEventListener('click', () => endAction && endAction());
  $('tomenu').addEventListener('click', showMenu);

  /* ------------------------------------------------------------ ciclo */
  let last = 0;
  function frame(ts) {
    const dt = Math.min(0.033, (ts - last) / 1000 || 0.016); last = ts;
    update(dt);
    ctx.setTransform(S, 0, 0, S, 0, 0);
    DS.Render.draw(ctx, G, { VW, VH });
    hud();
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------ avvio */
  DS.Assets.ready.then(() => {
    showMenu();
    const qw = Q.get('world');
    if (qw !== null) {
      startGame(Number(qw));
      const sim = Number(Q.get('sim')) || 0;      // per i test: simula N secondi prima del primo frame
      for (let i = 0; i < sim * 60 && G.state === 'play'; i++) update(1 / 60);
      const dbg = document.createElement('pre'); dbg.id = 'dbg'; dbg.hidden = true; document.body.appendChild(dbg);
      window.__dbg = () => { dbg.textContent = JSON.stringify({ state: G.state, t: +G.t.toFixed(1), hp: G.P.hp, kills: G.kills, score: G.score, boss: G.boss ? Math.round(G.boss.hp) : null, enemies: G.enemies.length, parts: G.parts.length, y: Math.round(G.P.y) }); };
      window.__dbg();
    }
    requestAnimationFrame(frame);
  });
})();
