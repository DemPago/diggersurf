/* DiggerSurf — logica di gioco.
   Sott'acqua (o nella sabbia, o nella lava) c'è il CIBO: mangiare fa crescere Gelo di livello.
   Sul filo dell'acqua ci sono le BARCHE nemiche: si colpiscono saltando fuori e piombando con il DONK!
   o spingendosi da sotto con lo scatto. Danno/armatura/CLINK!, boss a fasi, Gemma Magica, salvataggio. */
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
  const FLOOR = DS.FLOOR;
  const GRAV_ARC = 900;        // gravità degli arpioni
  let nextId = 1;

  /* ------------------------------------------------------------ salvataggio */
  const SAVE_KEY = 'diggersurf-v1';
  function loadSave() {
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.best && s.gems) return s; } catch (e) {}
    return { best: {}, gems: [], look: null, run: null };
  }
  let save = loadSave();
  DS.Render.setLook(save.look);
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

  /* ------------------------------------------------------------ input (solo tastiera) */
  const input = { act: false };
  const keys = {};
  window.addEventListener('keydown', (e) => {
    keys[e.code] = 1;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.code === 'Space' && !e.repeat) { input.act = true; }
    if (e.code === 'KeyM') toggleMute();
    A.unlock();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = 0; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  function toggleMute() { $('mute').classList.toggle('off', A.toggle()); }
  $('mute').addEventListener('click', toggleMute);

  /* ------------------------------------------------------------ stato */
  let G = null;
  const AUTO = Q.get('auto') === '1';
  const GOD = Q.get('god') === '1';

  function newGame(wi, state) {
    const w = DS.WORLDS[wi];
    G = {
      wi, world: w, state, hearts: [], heartT: 8, mines: [], mineT: 0, minions: [], pellets: [], pelT: 0, pelInit: false, t: 0, score: 0, sunk: 0, eaten: 0, xp: 0, lvl: 1, combo: 0, comboT: 0,
      hitstop: 0, flash: 0, white: 0, shake: 0, enemies: [], food: [], projs: [], parts: [], texts: [], items: [],
      spawnT: 0.5, hazT: 3, deepT: 14, boss: null, bossDone: false, autoT: 0, autoAct: 0, ambT: 0, endT: 0,
      cam: { x: 0, y: -40 },
      P: { x: 0, y: 320, vx: 0, vy: 0, hp: 5, maxHp: 5, lvl: 1, shield: 0, power: 0, en: 100, inv: 0, boostT: 0, dive: false, air: false, airT: 0, face: 1, ang: 0, sq: 0, r: 22, scale: 1, trail: [], trT: 0 },
    };
    if (state !== 'menu') {
      G.xp = (save.hero && save.hero.xp) || 0; applyStats(true);
      for (let i = 0; i < 34; i++) spawnFood(true);
      spawnBoat(true); spawnBoat(true);
    }
  }
  const TAU = Math.PI * 2;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const dmgMult = () => (1 + 0.15 * (G.lvl - 1)) * (G.P.power > 0 ? 2 : 1);
  // difficoltà: cresce con i mondi e con i nemici già sconfitti
  const diff = () => 1 + 0.15 * G.wi + 0.55 * Math.min(1, G.sunk / G.world.goal);

  /* ------------------------------------------------------------ palline (stile Pac-Man) */
  function spawnPellets() {
    const P = G.P, dir = Math.random() < 0.7 ? (P.face || 1) : -(P.face || 1);
    const x0 = P.x + dir * rnd(450, 1000), y0 = clamp(P.y + rnd(-320, 380), 220, 1850);
    const kind = pick(['line', 'wave', 'column', 'jump', 'ring']);
    const pts = [];
    if (kind === 'line') for (let i = 0; i < 9; i++) pts.push([x0 + dir * i * 58, y0]);
    else if (kind === 'wave') for (let i = 0; i < 12; i++) pts.push([x0 + dir * i * 52, y0 + Math.sin(i * 0.65) * 120]);
    else if (kind === 'column') for (let i = 0; i < 9; i++) pts.push([x0, clamp(y0 - 240, 150, 1700) + i * 58]);
    else if (kind === 'ring') for (let i = 0; i < 12; i++) pts.push([x0 + Math.cos(i / 12 * TAU) * 130, y0 + Math.sin(i / 12 * TAU) * 130]);
    else for (let i = 0; i < 13; i++) { const t = i / 12; pts.push([x0 + dir * t * 700, 170 - 470 * Math.sin(Math.PI * t)]); }   // arco che esce dall'acqua
    const pat = { left: pts.length, n: pts.length };
    const hasPow = G.pellets.some((q) => q.pow);
    const powI = !hasPow && Math.random() < 0.3 && kind !== 'jump' ? Math.floor(pts.length / 2) : -1;
    pts.forEach((q, i) => G.pellets.push({ x: q[0], y: q[1], pow: i === powI, pat, ph: Math.random() * 6 }));
  }
  function updatePellets(dt) {
    const P = G.P;
    if (!G.pelInit) { G.pelInit = true; for (let i = 0; i < 4; i++) spawnPellets(); }
    G.pelT -= dt;
    if (G.pelT <= 0) { G.pelT = 1.4; if (G.pellets.length < 48) spawnPellets(); }
    for (const q of G.pellets) {
      if (Math.hypot(P.x - q.x, P.y - q.y) < P.r + (q.pow ? 30 : 16)) {
        q.dead = true; G.score += q.pow ? 50 : 10; P.en = Math.min(100, P.en + 3);
        part('spark', q.x, q.y, rnd(-1, 1) * 160, rnd(-1, 1) * 160, 0.3, 2.2);
        if (q.pow) { P.power = 8; text(q.x, q.y - 40, 'SUPER GELO!', '#ffe38a', 44); part('ring', q.x, q.y, 0, 0, 0.7, 200, { front: true }); A.sfx('power'); gainXp(3); }
        else { A.sfx('pellet'); gainXp(0.34); }
        if (--q.pat.left === 0) { const b = q.pat.n * 12; G.score += b; text(q.x, q.y - 30, 'FILA! +' + b, '#9bffb0', 30); gainXp(2); A.sfx('eat'); }
      }
    }
    G.pellets = G.pellets.filter((q) => !q.dead && Math.abs(q.x - P.x) < 2600);
    if (P.power > 0) P.power -= dt;
  }

  /* ------------------------------------------------------------ suggerimenti iniziali */
  function hintText() {
    const t = G.t;
    if (t < 7) return G.wi === 0 ? 'Frecce o WASD: nuota · mangia le palline gialle e i pesci' : 'Mangia le palline: la palla grande ti rende il SUPER GELO!';
    if (t < 14) return 'SPAZIO = scatto: spingiti da sotto contro le barche';
    if (t < 22) return 'Esci dall\'acqua con lo scatto, poi SPAZIO mentre scendi = DONK!';
    return '';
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

  /* ------------------------------------------------------------ cibo */
  /* cuori e armatura crescono coi livelli e restano da un mondo all'altro (save.hero) */
  const hpFor = (lv) => Math.min(10, 4 + lv), shieldFor = (lv) => (lv >= 9 ? 5 : lv >= 6 ? 4 : lv >= 3 ? 3 : 0);
  function applyStats(full) {
    const P = G.P; let lv = 1; DS.LEVELS.forEach((th, i) => { if (G.xp >= th) lv = i + 1; });
    G.lvl = lv; P.lvl = lv; P.maxHp = hpFor(lv); P.hp = full ? P.maxHp : Math.min(P.hp, P.maxHp);
    P.shieldMax = shieldFor(lv); P.shield = P.shieldMax;
    P.scale = 1 + 1.5 * (1 - Math.exp(-G.xp / 45)); P.r = 22 * P.scale;
  }
  // nemici del sottosuolo: un mezzo per mondo (sottomarini in acqua, mezzi cingolati sul fondale)
  const DEEP = {
    abisso: { hp: 46, speed: 55, shot: 'torp', tf: 0, sp: 430 }, cristalli: { hp: 56, speed: 60, shot: 'twin', tf: 1, sp: 440 }, nucleo: { hp: 64, speed: 80, shot: 'burst', tf: 3 }, cielo: { hp: 52, speed: 65, shot: 'home', tf: 0, sp: 380 },
    dune: { hp: 60, speed: 48, ground: true, shot: 'shell', tf: 1 }, vulcano: { hp: 70, speed: 44, ground: true, shot: 'shell', tf: 2 }, foresta: { hp: 64, speed: 50, ground: true, shot: 'saw', tf: 0 },
  };
  const FOOD_SIZE = [15, 23, 35], FOOD_XP = [1, 2, 4];
  function spawnFood(initial, nearX, nearY) {
    const P = G.P, w = G.world;
    const r = Math.random(), tier = r < 0.55 ? 0 : r < 0.88 ? 1 : 2;
    const x = nearX !== undefined ? nearX : P.x + rnd(-1500, 1500);
    const y = nearY !== undefined ? nearY : (Math.random() < 0.6 ? clamp(P.y + rnd(-420, 520), 120, 1900) : rnd(110, 1900));
    if (!initial && nearX === undefined && Math.abs(x - P.x) < 700) return;
    const n = tier === 0 && nearX === undefined ? 3 + ((Math.random() * 3) | 0) : 1;   // i piccoli stanno in branco
    for (let i = 0; i < n; i++) {
      G.food.push({
        id: nextId++, tier, size: FOOD_SIZE[tier], xp: FOOD_XP[tier], kind: w.food.kind, col: w.food.cols[tier],
        x: x + rnd(-50, 50), y: clamp(y + rnd(-40, 40), 90, FLOOR - 70), vx: 0, vy: 0, t: Math.random() * 6, dir: Math.random() < 0.5 ? -1 : 1, face: 1,
      });
    }
  }
  function updateFood(dt) {
    const P = G.P, list = G.food;
    for (const f of list) {
      f.t += dt;
      const dx = f.x - P.x, dy = f.y - P.y, d = Math.hypot(dx, dy) || 1;
      const sp = 38 + f.tier * 12;
      let tvx = f.dir * sp, tvy = Math.sin(f.t * 1.4) * 22;
      if (d < 280) { const k = 1 - d / 280; tvx += (dx / d) * (150 + f.tier * 20) * k * 1.6; tvy += (dy / d) * (150 + f.tier * 20) * k * 1.6; }
      f.vx += (tvx - f.vx) * Math.min(1, dt * 3); f.vy += (tvy - f.vy) * Math.min(1, dt * 3);
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.y < 70) f.vy = Math.abs(f.vy) + 30; if (f.y > FLOOR - 60) f.vy = -Math.abs(f.vy);
      if (Math.abs(f.vx) > 6) f.face = f.vx > 0 ? 1 : -1;
      if (Math.random() < dt * 0.1) f.dir = -f.dir;
      // mangiare
      if (d < P.r + f.size * 0.8) { f.dead = true; eat(f); }
    }
    G.food = list.filter((f) => !f.dead && Math.abs(f.x - P.x) < 2600);
    if (G.food.length < 34 && Math.random() < dt * 8) spawnFood(false);
  }
  function eat(f) {
    const P = G.P;
    G.eaten++; G.score += 10 * (f.tier + 1);
    P.en = Math.min(100, P.en + 5 + f.tier * 4); P.sq = 0.1;
    for (let i = 0; i < 6; i++) part('bubble', f.x, f.y, rnd(-1, 1) * 90, -rnd(20, 110), 0.7, rnd(2, 5));
    part('ring', f.x, f.y, 0, 0, 0.4, 40 + f.tier * 14, { front: true });
    text(f.x, f.y - 14, '+' + f.xp, '#9bffb0', 22 + f.tier * 4);
    A.sfx('eat');
    gainXp(f.xp);
  }
  // Esperienza: la danno il cibo e, di più, i nemici sconfitti.
  function gainXp(n) {
    G.xp += n;
    let lv = 1; DS.LEVELS.forEach((th, i) => { if (G.xp >= th) lv = i + 1; });
    if (lv > G.lvl) levelUp(lv);
  }
  const GEAR_MSG = { 2: 'ELMO CON SPUNTONI! +1 cuore', 3: 'ARMATURA! (para 3 colpi)', 4: 'SPUNTONI GRANDI! Armatura riparata', 5: 'CORONA D\'ORO! Armatura riparata', 6: 'ARMATURA +1 SCUDO! Cuori al massimo', 7: 'Sempre piu forte!', 8: 'Quasi leggenda!', 9: 'ARMATURA MASSIMA: 5 scudi!', 10: 'GELO LEGGENDARIO!' };
  function levelUp(lv) {
    const P = G.P;
    G.lvl = lv; P.lvl = lv; P.maxHp = hpFor(lv); P.shieldMax = shieldFor(lv);
    if (lv >= 3) P.shield = P.shieldMax;                 // ogni livello ripara l'armatura
    P.hp = Math.min(P.maxHp, P.hp + 2); P.en = 100;
    text(P.x, P.y - 80 * P.scale, 'LIVELLO ' + lv + '!', '#ffe38a', 46);
    text(P.x, P.y - 40 * P.scale, GEAR_MSG[lv] || '', '#cfe8ff', 26);
    part('ring', P.x, P.y, 0, 0, 0.8, 240, { front: true });
    if (lv === 5) text(P.x, P.y - 5, 'Attento: ora hanno le bombe!', '#d9a6ff', 26);
    G.white = 0.14; A.sfx('level');
  }

  /* ------------------------------------------------------------ nemici: barche e pericoli */
  function makeEnemy(def, x, y, o) {
    o = o || {};
    const k = o.k || 1, boss = !!o.boss, hp = Math.round(def.hp * (1 + (k - 1) * 0.7) * (1 + (boss ? 0.1 : 0.06) * (G.lvl - 1))), size = def.size * k;
    return {
      id: nextId++, def, kind: def.kind, boss, surface: !!o.surface, hazard: !!o.hazard, x, y, vx: 0, vy: 0, hop: 0,
      hp, maxHp: hp, lag: hp, lagT: 0, armor: def.armor, size,
      r: size * (boss ? 0.85 : o.surface ? 0.72 : 0.6), atk: def.atk || 'none', speed: def.speed,
      state: 'idle', t: Math.random() * 6, dir: Math.random() < 0.5 ? -1 : 1, face: 1, cool: rnd(0.8, 2), wt: 0, windDur: boss ? 1.1 : 0.85,
      aim: 0, tx: 0, ty: 0, at: 0, rt: 0, hitT: 0, cd: 0, stun: 0, smokeT: 0, next: 0, mode: 'shoot', baseY: y,
    };
  }
  // Più Gelo cresce, più i nemici diventano grandi (e un po' più duri), così non sembrano mai minuscoli.
  const kScale = () => Math.min(1.9, 1 + (G.P.scale - 1) * 0.6);
  function spawnBoat(initial) {
    const w = G.world, P = G.P;
    let r = Math.random(), def = w.boats[0];
    for (const d of w.boats) { r -= d.w; if (r <= 0) { def = d; break; } }
    const side = Math.random() < 0.5 ? -1 : 1;
    let x = initial ? P.x + side * rnd(500, 1100) : P.x + side * rnd(1000, 1500);
    const e = makeEnemy(def, x, 0, { surface: true, k: kScale() });
    e.pal = w.boatPal; G.enemies.push(e);
  }
  function spawnHazard() {
    const h = G.world.hazard, P = G.P;
    const side = Math.random() < 0.5 ? -1 : 1;
    const e = makeEnemy(h, P.x + side * rnd(800, 1400), rnd(h.depth[0], h.depth[1]), { hazard: true, k: kScale() });
    e.baseY = e.y; G.enemies.push(e);
  }
  function spawnDeep() {
    const dd = DEEP[G.world.id], P = G.P, side = Math.random() < 0.5 ? -1 : 1;
    const e = makeEnemy({ kind: 'deep', hp: dd.hp, armor: 0, size: 58, atk: 'deep', speed: dd.speed }, P.x + side * (Q.get('deep') === 'near' ? 480 : rnd(900, 1300)), 0, { hazard: true, k: kScale() });
    e.deep = true; e.dd = dd; e.r = e.size * 0.95; e.topArmor = 2600; e.dir = -side; e.face = -side; e.cool = rnd(1.2, 2.2);
    e.y = dd.ground ? FLOOR - e.size * 0.72 : clamp(P.y + rnd(-250, 250), 520, FLOOR - 260); e.baseY = e.y;
    G.enemies.push(e); text(e.x, e.y - e.r - 30, dd.ground ? 'MEZZO CORAZZATO!' : 'SOTTOMARINO!', '#ffb08a', 26);
  }
  function fireDeep(e) {
    const dd = e.dd, face = e.face;
    if (dd.ground) {                                   // i mezzi sul fondale tirano in parabola
      const T = clamp(Math.abs(e.tx - e.x) / 420, 0.8, 1.6), g = 420;
      G.projs.push({ x: e.x + face * e.r * 0.6, y: e.y - e.r * 0.2, vx: (e.tx - e.x) / T, vy: (e.ty - e.y - 0.5 * g * T * T) / T, r: 15, life: 5, g, kind: 'torp', tf: dd.tf, spin: dd.shot === 'saw', deep: true, col: '#fff' });
    } else {
      const n = dd.shot === 'twin' ? 2 : dd.shot === 'burst' ? 3 : 1, sp = dd.shot === 'burst' ? 600 : dd.sp, base = Math.atan2(e.ty - e.y, e.tx - e.x);
      for (let i = 0; i < n; i++) { const a = base + (n > 1 ? (i - (n - 1) / 2) * 0.17 : 0); G.projs.push({ x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r * 0.6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 14, life: 4.5, g: 0, kind: 'torp', tf: dd.tf, deep: true, home: dd.shot === 'home', col: '#fff' }); }
    }
    A.sfx(dd.shot === 'burst' ? 'bang' : 'boom'); G.shake = Math.max(G.shake, 4);
  }
  function updateDeep(e, dt) {
    const P = G.P, dd = e.dd, dx = P.x - e.x;
    if (e.stun > 0) { e.stun -= dt; e.x += e.vx * dt; if (!dd.ground) e.y += e.vy * dt; const f = Math.exp(-4 * dt); e.vx *= f; e.vy *= f; return; }
    if (e.state === 'idle') {
      const dirx = Math.abs(dx) > 1300 ? Math.sign(dx) : e.dir;
      e.vx = dirx * e.speed; e.x += e.vx * dt; e.face = dirx;
      if (!dd.ground) e.y += clamp(clamp(P.y, 520, FLOOR - 260) - e.y, -1, 1) * 42 * dt;
      if (Math.random() < dt * 0.12) e.dir = -e.dir;
      e.cool -= dt;
      if (e.cool <= 0 && Math.abs(dx) < 950 && P.y > DS.surfY(P.x, G.t) + 120 && G.state === 'play') { e.state = 'wind'; e.wt = e.windDur = 0.8 / Math.sqrt(diff()); e.mode = 'deep'; A.sfx('warn'); }
    } else if (e.state === 'wind') {
      e.wt -= dt; e.vx = 0; e.face = dx > 0 ? 1 : -1;
      if (e.wt > e.windDur * 0.3) { e.tx = P.x + P.vx * 0.35; e.ty = P.y + P.vy * 0.3; }
      if (e.wt <= 0) { fireDeep(e); e.state = 'recover'; e.rt = 0.9; }
    } else if (e.state === 'recover') {
      e.rt -= dt; e.vx = 0;
      if (e.rt <= 0) { e.state = 'idle'; e.cool = rnd(2.4, 3.8) / diff(); }
    } else e.state = 'idle';
  }
  function spawnBoss() {
    const b = G.world.boss, P = G.P;
    const def = { kind: b.kind, hp: b.hp, armor: b.armor, size: b.size, atk: 'boss', speed: 90 };
    const e = makeEnemy(def, P.x + (P.face || 1) * 900, 0, { surface: true, boss: true, k: Math.min(1.6, kScale()) });
    e.pal = G.world.boatPal; e.name = b.name; e.minion = b.minion; G.boss = e;
    G.enemies = []; G.projs = []; G.minions = [];                 // via tutti gli altri: resta solo il boss
    A.sfx('bosswarn'); G.shake = 16;
    text(P.x, P.y - 120, b.name + '!', '#ff7a6b', 52);
    banner('⚠ ' + b.name, 'Gli altri nemici sono spariti: resta solo il boss · poi la Gemma');
  }
  function dropGem() {
    const P = G.P;
    G.bossDone = true; G.shake = 10; G.white = 0.25;
    G.items.push({ x: P.x + (P.face || 1) * 420, y: 240, kind: 'gem' });
    banner('Gemma Magica!', 'Raccoglila per completare il mondo');
    A.sfx('level');
  }
  // Ogni boss ha il suo repertorio, diverso per fase (1: >66% vita, 2: >33%, 3: sotto).
  // Mosse comuni: shoot, fan, rain, summon, lunge. Mosse proprie: shards (ghiaccio), wall (muro di sabbia), broadside (bordata),
  // dlunge (doppia carica), geyser (getti dal fondo), carpet (bombardamento), laser (raffica rosa).
  const BOSS_MOVES = {
    icebreaker: [['shoot', 'summon', 'lunge', 'shoot'], ['shards', 'summon', 'lunge', 'shards'], ['shards', 'lunge', 'summon', 'rain', 'shards']],
    sandskiff: [['wall', 'shoot', 'summon'], ['wall', 'lunge', 'summon', 'wall'], ['wall', 'summon', 'wall', 'lunge', 'rain']],
    galleon: [['broadside', 'summon', 'shoot'], ['broadside', 'rain', 'summon'], ['broadside', 'rain', 'summon', 'broadside', 'lunge']],
    logger: [['lunge', 'summon', 'shoot'], ['dlunge', 'summon', 'lunge'], ['dlunge', 'summon', 'dlunge', 'rain']],
    driller: [['geyser', 'summon', 'shoot'], ['geyser', 'lunge', 'summon'], ['geyser', 'geyser', 'summon', 'lunge']],
    airship: [['carpet', 'shoot', 'summon'], ['carpet', 'fan', 'summon'], ['carpet', 'summon', 'carpet', 'rain']],
    mothership: [['laser', 'summon', 'shoot'], ['laser', 'summon', 'fan'], ['laser', 'summon', 'laser', 'rain', 'lunge']],
  };
  const MOVE_TXT = { shards: 'SCHEGGE DI GHIACCIO!', wall: 'MURO DI SABBIA!', broadside: 'BORDATA!', dlunge: 'DOPPIA CARICA!', geyser: 'GETTI DAL FONDO!', carpet: 'BOMBARDAMENTO!', laser: 'RAGGI LASER!', rain: 'PIOGGIA!', lunge: 'CARICA!' };
  const phase = (e) => { const f = e.hp / e.maxHp; return f > 0.66 ? 1 : f > 0.33 ? 2 : 3; };

  function arc(e, tx, ty, T, col, r, kind, g) {
    g = g || GRAV_ARC;
    const vx = (tx - e.x) / T, vy = (ty - e.y - 0.5 * g * T * T) / T;
    G.projs.push({ x: e.x, y: e.y - e.size * 0.3, vx, vy, r: r || 11, life: 5, col: col || G.world.proj, g, kind: kind || 'arrow' });
  }
  function bullet(e) {
    const a = Math.atan2(e.ty - e.y, e.tx - e.x) + rnd(-0.05, 0.05), sp = 980;
    G.projs.push({ x: e.x + Math.cos(a) * e.r * 0.6, y: e.y - e.size * 0.3 + Math.sin(a) * e.r * 0.6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 8, life: 2, col: e.bcol || '#ffd34f', core: e.bcore, g: 0, kind: 'bullet' });
    A.sfx('bang');
  }
  function fireAt(e, mode) {
    const P = G.P, d = Math.hypot(e.tx - e.x, e.ty - e.y), wp = e.boss || e.kind === 'barge' ? 'cannon' : G.world.weapon;   // la barca col cannone spara sempre palle di cannone
    if (e.boss && MOVE_TXT[mode]) text(e.x, e.y - e.size * 2.2, MOVE_TXT[mode], '#ffb08a', 30);
    if (mode === 'wall') {                                  // muro di proiettili orizzontale con un varco: passa nel buco
      const gap = (Math.random() * 6) | 0, dir = P.x > e.x ? 1 : -1;
      for (let i = 0; i < 6; i++) { if (i === gap) continue; G.projs.push({ x: e.x + dir * 60, y: clamp(P.y + (i - 2.5) * 130, 140, FLOOR - 70), vx: dir * 470, vy: 0, r: 22, life: 4.5, col: G.world.proj, g: 0, kind: 'ball' }); }
      A.sfx('boom'); G.shake = Math.max(G.shake, 6); return;
    }
    if (mode === 'broadside') {                              // bordata: sei palle che arrivano una dopo l'altra
      for (let i = 0; i < 6; i++) arc(e, P.x + (i - 2.5) * 170, P.y, 0.9 + i * 0.13, '#2b2438', 19, 'ball');
      A.sfx('boom'); G.shake = Math.max(G.shake, 8); return;
    }
    if (mode === 'shards') {                                 // ventaglio largo di schegge di ghiaccio
      for (let i = 0; i < 7; i++) arc(e, P.x + (i - 3) * 120, P.y, clamp(d / 950, 0.45, 0.8), '#bfe8ff', 11, 'arrow', 520);
      A.sfx('shoot'); return;
    }
    if (mode === 'geyser') {                                 // getti che salgono dal fondo sotto di te
      for (let i = 0; i < 5; i++) G.projs.push({ x: P.x + (i - 2) * 150 + rnd(-30, 30), y: FLOOR - 30, vx: 0, vy: -1150 - rnd(0, 250), r: 22, life: 4, col: G.world.proj, g: 1400, kind: 'ball' });
      A.sfx('boom'); G.shake = Math.max(G.shake, 8); return;
    }
    if (mode === 'carpet') {                                 // bombardamento a tappeto da sinistra a destra
      const dir = Math.random() < 0.5 ? 1 : -1;
      for (let i = 0; i < 11; i++) G.projs.push({ x: P.x + dir * (i - 5) * 115, y: -620 - i * 95, vx: 0, vy: 280, r: 18, life: 7, col: G.world.proj, g: GRAV_ARC, kind: 'ball' });
      A.sfx('boom'); return;
    }
    if (mode === 'laser') { e.burst = 10; e.burstT = 0; e.bcol = '#ff5ad8'; e.bcore = '#ffe0f8'; return; }
    if (mode === 'rain') { for (let i = 0; i < 8; i++) G.projs.push({ x: P.x + (i - 3.5) * 120 + rnd(-30, 30), y: -620 - rnd(0, 160), vx: 0, vy: 260, r: 17, life: 6, col: G.world.proj, g: GRAV_ARC, kind: 'ball' }); A.sfx('boom'); return; }
    if (!e.boss && G.lvl >= 5 && Math.random() < 0.4) {       // livello 5: tirano fuori le bombe
      arc(e, e.tx, e.ty, clamp(d / 520, 0.9, 1.4), '#b05cff', 16, 'bomb'); A.sfx('warn'); return;
    }
    const fan = mode === 'fan';
    if (wp === 'arrow') {                                   // frecce: veloci e tese
      const T = clamp(d / 950, 0.4, 0.85), n = fan ? 3 : 1;
      for (let i = 0; i < n; i++) arc(e, e.tx + (i - (n - 1) / 2) * 130, e.ty, T, '#e8d3a0', 10, 'arrow', 520);
      A.sfx('shoot');
    } else if (wp === 'rifle') {                            // fucile: raffica
      e.burst = fan ? 6 : 3; e.burstT = 0;
    } else {                                                // cannone: palla lenta che esplode
      const T = clamp(d / 520, 0.9, 1.5), n = e.boss ? (fan ? 5 : 1) : (fan ? 2 : 1);
      for (let i = 0; i < n; i++) arc(e, e.tx + (i - (n - 1) / 2) * (e.boss ? 150 : 200), e.ty, T + Math.abs(i - (n - 1) / 2) * 0.05, '#2b2438', e.boss ? 20 : 17, 'ball');
      A.sfx('boom'); G.shake = Math.max(G.shake, 4);
    }
  }
  // la bomba viola ti fa tornare indietro di un livello: perdi equipaggiamento e dimensioni
  function devolve(fx, fy) {
    const P = G.P;
    if (P.inv > 0 || G.state !== 'play' || P.power > 0) return;
    if (G.lvl <= 1) return hurt(1, fx, fy);
    G.lvl--; P.lvl = G.lvl; G.xp = DS.LEVELS[G.lvl - 1]; P.maxHp = hpFor(G.lvl); P.hp = Math.min(P.hp, P.maxHp); P.shieldMax = shieldFor(G.lvl); P.shield = Math.min(P.shield, P.shieldMax);
    P.inv = 1.6; G.flash = 0.4; G.shake = 18; G.hitstop = 0.08; G.combo = 0;
    text(P.x, P.y - 90 * P.scale, 'DEVOLUZIONE!', '#d9a6ff', 52); text(P.x, P.y - 50 * P.scale, 'Livello ' + G.lvl, '#fff', 28);
    part('ring', P.x, P.y, 0, 0, 0.8, 260, { front: true });
    for (let i = 0; i < 16; i++) part('spark', P.x, P.y, rnd(-1, 1) * 500, rnd(-1, 1) * 500, 0.5, 3);
    A.sfx('hurt');
  }
  /* ------------------------------------------------------------ i servitori del boss */
  function summon(e) {
    const P = G.P, kind = e.minion === 'mix' ? pick(['shark', 'mole', 'missile', 'saw']) : e.minion, ph = phase(e);
    const n = (kind === 'saw' ? 2 : kind === 'shark' ? 2 : 3) + (ph >= 3 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const m = { kind, life: 7, vx: 0, vy: 0, r: 28, t: 0, ang: 0, ph: 0 };
      if (kind === 'shark') { m.x = e.x + (i - 0.5) * 90; m.y = DS.surfY(m.x, G.t) + 10; m.vy = 380; m.r = 34; m.life = 8; m.ph = 0.55 + i * 0.25; }
      else if (kind === 'mole') { const sd = i % 2 ? 1 : -1; m.x = P.x + sd * (380 + i * 140); m.y = FLOOR - 90; m.r = 26; m.life = 9; m.vy = -160; }
      else if (kind === 'missile') { m.x = e.x + (i - 1) * 60; m.y = e.y - e.size * 0.6; m.ang = -Math.PI / 2 + (i - 1) * 0.5; m.r = 16; m.life = 5; m.wait = i * 0.25; }
      else { m.x = e.x; m.y = clamp(P.y + (i ? 120 : -120), 120, 1500); m.dir = P.x > e.x ? 1 : -1; m.y0 = m.y; m.r = 34; m.life = 5; }
      G.minions.push(m);
    }
    A.sfx(kind === 'missile' ? 'boom' : 'warn'); G.shake = Math.max(G.shake, 6);
    text(e.x, e.y - e.size * 2, kind === 'shark' ? 'SQUALI!' : kind === 'mole' ? 'TALPE ROBOT!' : kind === 'missile' ? 'MISSILI!' : 'SEGHE!', '#ff9a7a', 34);
  }
  function updateMinions(dt) {
    const P = G.P, speed = Math.hypot(P.vx, P.vy);
    for (const m of G.minions) {
      m.t += dt; m.life -= dt;
      const sf = DS.surfY(m.x, G.t);
      if (m.kind === 'shark' || m.kind === 'mole') {
        if (m.kind === 'shark' && m.ph > 0) { m.ph -= dt; m.y += 0; m.vy *= Math.exp(-3 * dt); m.y += m.vy * dt; continue; }
        const sp = m.kind === 'shark' ? 380 : 270, dx = P.x - m.x, dy = P.y - m.y, d = Math.hypot(dx, dy) || 1;
        m.vx += (dx / d * sp - m.vx) * Math.min(1, dt * 1.8); m.vy += (dy / d * sp - m.vy) * Math.min(1, dt * 1.8);
        m.x += m.vx * dt; m.y += m.vy * dt; m.y = clamp(m.y, sf + 24, FLOOR - 30);
      } else if (m.kind === 'missile') {
        if (m.wait > 0) { m.wait -= dt; m.y -= 60 * dt; continue; }
        const want = Math.atan2(P.y - m.y, P.x - m.x); let da = want - m.ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        m.ang += clamp(da, -1.9 * dt, 1.9 * dt); m.x += Math.cos(m.ang) * 430 * dt; m.y += Math.sin(m.ang) * 430 * dt; m.vx = Math.cos(m.ang) * 430; m.vy = Math.sin(m.ang) * 430;
        if (Math.random() < dt * 40) part('smoke', m.x, m.y, rnd(-20, 20), rnd(-20, 20), 0.5, rnd(5, 9));
        if (m.y > sf) { m.life = 0; boom(m.x, sf, false); continue; }
      } else {                                                  // sega: vola dritta, ondeggiando
        m.vx = m.dir * 520; m.x += m.vx * dt; m.y = m.y0 + Math.sin(m.t * 5) * 90; m.ang += dt * 18;
      }
      if (Math.hypot(P.x - m.x, P.y - m.y) < P.r + m.r) {
        if (m.kind === 'missile') { m.life = 0; boom(m.x, m.y, false); }
        else if ((m.kind === 'shark' || m.kind === 'mole') && (speed > 380 || P.power > 0)) {       // lo speronamento li distrugge
          m.life = 0; G.score += 60; text(m.x, m.y - 30, m.kind === 'shark' ? 'SQUALO KO! +60' : 'ROBOT KO! +60', '#9bffb0', 26); gainXp(3);
          for (let i = 0; i < 14; i++) part('spark', m.x, m.y, rnd(-1, 1) * 480, rnd(-1, 1) * 480, 0.45, 3); debris(m.x, m.y, 8, '#9aa8c0'); A.sfx('kill'); G.hitstop = 0.04;
        } else if (!m.hit || G.t - m.hit > 0.9) { m.hit = G.t; hurt(1, m.x, m.y); }
      }
    }
    G.minions = G.minions.filter((m) => m.life > 0 && Math.abs(m.x - P.x) < 3200);
  }
  function boom(x, y, bomb) {
    const P = G.P;
    splash(x, DS.surfY(x, G.t), 14, 1.1);
    part('ring', x, y, 0, 0, 0.5, 180, { front: true });
    for (let i = 0; i < 14; i++) part('spark', x, y, rnd(-1, 1) * 520, rnd(-1, 1) * 520, 0.45, 3);
    for (let i = 0; i < 6; i++) part('smoke', x, y, rnd(-1, 1) * 120, -rnd(30, 120), 0.9, rnd(12, 22));
    G.shake = Math.max(G.shake, 10); A.sfx('boom');
    if (Math.hypot(P.x - x, P.y - y) < (bomb ? 160 : 130) + P.r) { if (bomb) devolve(x, y); else hurt(1, x, y); }
  }

  function updateEnemy(e, dt) {
    const P = G.P;
    e.t += dt; e.cd -= dt; e.hitT -= dt;
    if (e.lag > e.hp) { e.lagT -= dt; if (e.lagT <= 0) e.lag = Math.max(e.hp, e.lag - e.maxHp * 0.7 * dt); } else e.lag = e.hp;
    if (e.hp / e.maxHp < 0.35) { e.smokeT -= dt; if (e.smokeT <= 0) { e.smokeT = 0.14; part('smoke', e.x + rnd(-e.r, e.r) * 0.6, e.y - e.r * 0.6, rnd(-20, 20), -rnd(40, 90), 0.9, rnd(8, 16)); } }
    if (e.deep) return updateDeep(e, dt);
    if (e.hazard) return updateHazard(e, dt);
    const dx = P.x - e.x, d = Math.hypot(dx, P.y - e.y) || 1;
    e.hop *= Math.exp(-6 * dt);
    const place = () => { e.y = DS.surfY(e.x, G.t) - e.size * 0.2 + e.hop + Math.sin(e.t * 2.2) * 2; };
    if (e.stun > 0) { e.stun -= dt; e.burst = 0; e.x += e.vx * dt; e.vx *= Math.exp(-4 * dt); place(); return; }
    if (e.burst > 0) { e.burstT -= dt; if (e.burstT <= 0) { e.burstT = 0.12; e.burst--; e.tx += P.vx * 0.04; e.ty += P.vy * 0.04; bullet(e); } }
    if (Math.abs(e.vx) > 8) e.face = e.vx > 0 ? 1 : -1; else if (Math.abs(dx) > 30) e.face = dx > 0 ? 1 : -1;
    const sight = e.boss ? 1700 : 1000;
    switch (e.state) {
      case 'idle': {
        const far = Math.abs(dx) > (e.boss ? 700 : 1250), near = e.boss && Math.abs(dx) < 380;
        const dirx = far ? Math.sign(dx) : near ? -Math.sign(dx) : e.dir;
        const sp = e.boss ? e.speed + 30 * (phase(e) - 1) : e.speed;
        e.vx = dirx * sp; e.x += e.vx * dt;
        if (Math.random() < dt * 0.16) e.dir = -e.dir;
        e.cool -= dt;
        if (e.cool <= 0 && Math.abs(dx) < sight && e.cd <= 0 && P.y < 1100) {
          e.state = 'wind'; e.windBase = e.windBase || e.windDur; e.wt = e.boss ? [1.1, 0.95, 0.8][phase(e) - 1] : e.windBase / Math.sqrt(diff()); e.windDur = e.wt;
          A.sfx(e.boss ? 'bosswarn' : 'warn');
          if (e.boss) { const p = phase(e), seq = (BOSS_MOVES[e.kind] || [['shoot', 'summon', 'lunge', 'summon'], ['fan', 'summon', 'lunge', 'rain'], ['summon', 'rain', 'summon', 'fan', 'lunge']])[p - 1]; e.mode = seq[e.next++ % seq.length]; e.dl = 0; }
          else e.mode = e.atk;
        }
        break;
      }
      case 'wind': {
        e.wt -= dt; e.vx = 0; e.face = dx > 0 ? 1 : -1;
        if (e.wt > e.windDur * 0.35) { e.tx = P.x + P.vx * 0.5; e.ty = P.y + P.vy * 0.4; e.aim = Math.atan2(e.ty - e.y, e.tx - e.x); }
        if (e.wt <= 0) {
          if (e.mode === 'lunge' || e.mode === 'dlunge') { if (MOVE_TXT[e.mode]) text(e.x, e.y - e.size * 2.2, MOVE_TXT[e.mode], '#ffb08a', 30); e.vx = (dx > 0 ? 1 : -1) * (e.boss ? 780 + 80 * phase(e) : 700); e.state = 'attack'; e.at = e.boss ? 0.75 : 0.6; }
          else if (e.mode === 'summon') { summon(e); e.state = 'recover'; e.rt = 0.9; }
          else { fireAt(e, e.mode); e.state = 'recover'; e.rt = e.boss ? 0.7 : 0.9; }
        }
        break;
      }
      case 'attack': {
        e.at -= dt; e.x += e.vx * dt; part('splash', e.x - Math.sign(e.vx) * e.r, DS.surfY(e.x, G.t), rnd(-30, 30), -rnd(40, 120), 0.4, rnd(2, 4), { grav: 700, col: G.world.foam });
        if (e.at <= 0) { if (e.mode === 'dlunge' && !e.dl) { e.dl = 1; e.vx = (P.x > e.x ? 1 : -1) * (780 + 80 * phase(e)); e.at = 0.6; A.sfx('bosswarn'); } else { e.state = 'recover'; e.rt = 0.8; } }
        break;
      }
      case 'recover': {
        e.rt -= dt; e.x += e.vx * dt; e.vx *= Math.exp(-5 * dt);
        if (e.rt <= 0) { e.state = 'idle'; e.cool = e.boss ? [1.6, 1.2, 0.8][phase(e) - 1] : rnd(1.3, 2.6) / diff(); }
        break;
      }
    }
    place();
  }
  function updateHazard(e, dt) {
    if (e.stun > 0) { e.stun -= dt; e.x += e.vx * dt; e.y += e.vy * dt; const f = Math.exp(-4 * dt); e.vx *= f; e.vy *= f; return; }
    e.x += e.dir * e.speed * dt * 0.6; e.y = e.baseY + Math.sin(e.t * 0.9) * 22;
    if (Math.random() < dt * 0.1) e.dir = -e.dir;
    e.face = e.dir;
  }

  /* ------------------------------------------------------------ danno */
  function hurt(n, fx, fy) {
    const P = G.P;
    if (P.inv > 0 || G.state !== 'play' || P.power > 0) return;
    if (P.shield > 0) {                       // l'armatura assorbe il colpo, ma si rovina
      P.shield--; P.inv = 1.0; G.shake = 8; G.hitstop = 0.05; G.combo = 0;
      const broke = P.shield === 0;
      for (let i = 0; i < (broke ? 26 : 8); i++) part('spark', P.x, P.y, rnd(-1, 1) * (broke ? 620 : 420), rnd(-1, 1) * (broke ? 620 : 420), broke ? 0.6 : 0.35, broke ? 3.6 : 2.4);
      if (broke) { debris(P.x, P.y, 12, '#b9c6d8'); G.shake = 16; G.hitstop = 0.09; part('ring', P.x, P.y, 0, 0, 0.6, 200, { front: true }); }
      text(P.x, P.y - 50 * P.scale, broke ? 'ARMATURA ROTTA!' : P.shield === 1 ? 'Parato! (incrinata)' : 'Parato! (graffiata)', broke ? '#ff9a7a' : '#9fd2ff', broke ? 40 : 30); A.sfx(broke ? 'hurt' : 'clink');
      return;
    }
    if (!GOD) P.hp -= n;
    P.inv = 1.4; G.flash = 0.35; G.shake = 16; G.hitstop = 0.07; G.combo = 0; G.comboT = 0;
    const a = Math.atan2(P.y - fy, P.x - fx); P.vx += Math.cos(a) * 420; P.vy += Math.sin(a) * 420;
    A.sfx('hurt'); text(P.x, P.y - 50, '-' + n, '#ff6a6a', 34);
    debris(P.x, P.y, 8, G.world.accent);
    if (P.hp <= 0) gameOver();
  }

  function ram(e, speedRaw) {
    const P = G.P;
    const speed = speedRaw * (1 + 0.1 * (G.lvl - 1)) * (G.P.power > 0 ? 1.6 : 1);       // l'elmo con spuntoni rende più forti gli urti
    const armor = e.topArmor && P.y < e.y - e.r * 0.3 ? e.topArmor : e.armor;      // i mezzi del sottosuolo sono corazzati sopra: colpiscili di lato o da sotto
    if (armor > 0 && speed < armor) {
      // CLINK! troppo piano: rimbalzo
      const a = Math.atan2(P.y - e.y, P.x - e.x), sp = Math.max(260, speed * 0.55);
      P.vx = Math.cos(a) * sp; P.vy = Math.sin(a) * sp; P.dive = false; e.cd = 0.35;
      for (let i = 0; i < 9; i++) part('spark', (P.x + e.x) / 2, (P.y + e.y) / 2, rnd(-1, 1) * 420, rnd(-1, 1) * 420, 0.35, 2.4);
      text((P.x + e.x) / 2, (P.y + e.y) / 2 - 30, 'CLINK!', '#cfe3ff', 34);
      A.sfx('clink'); G.shake = Math.max(G.shake, 7); G.hitstop = 0.035;
      if (e.hazard && !e.deep) hurt(1, e.x, e.y);
      return;
    }
    const mult = (1 + Math.min(G.combo, 10) * 0.08) * dmgMult();
    const dmg = Math.max(1, Math.round((speed / 100) * mult));
    e.hp -= dmg; e.hitT = 0.16; e.cd = 0.28; e.lagT = 0.35;
    G.combo++; G.comboT = 3;
    const a = Math.atan2(e.y - P.y, e.x - P.x);
    if (e.surface) { e.vx = Math.cos(a) * 380; e.hop = -26; e.stun = Math.max(e.stun, 0.2); }
    else { e.vx = Math.cos(a) * 420; e.vy = Math.sin(a) * 420; e.stun = Math.max(e.stun, 0.18); }
    if (e.state === 'wind') e.state = 'idle';
    P.vx *= 0.5; P.vy *= 0.5; P.sq = 0.16; P.dive = false;
    G.hitstop = e.hp <= 0 ? 0.11 : 0.055; G.shake = Math.max(G.shake, e.hp <= 0 ? 16 : 9);
    text(e.x, e.y - e.r - 14, String(dmg), speed > 900 ? '#ffe38a' : '#ffffff', speed > 900 ? 44 : 34);
    debris(e.x, e.y, 6, G.world.boatPal.hull);
    A.sfx('hit');
    if (e.hp <= 0) kill(e);
  }

  function kill(e) {
    const gain = Math.round((e.boss ? 2000 : e.deep ? 220 : e.hazard ? 60 : 120) * (1 + Math.min(G.combo, 10) * 0.1));
    G.score += gain;
    text(e.x, e.y - e.r, '+' + gain, '#ffe38a', e.boss ? 46 : 30);
    debris(e.x, e.y, e.boss ? 44 : 16, e.surface ? G.world.boatPal.hull : G.world.accent);
    for (let i = 0; i < (e.boss ? 24 : 8); i++) part('smoke', e.x + rnd(-e.r, e.r), e.y + rnd(-e.r, e.r) * 0.5, rnd(-60, 60), -rnd(30, 120), 1.1, rnd(14, 30));
    if (e.surface) splash(e.x, DS.surfY(e.x, G.t), e.boss ? 40 : 18, e.boss ? 2 : 1.2);
    part('ring', e.x, e.y, 0, 0, 0.6, e.r * 3, { front: true });
    A.sfx('kill'); G.P.en = Math.min(100, G.P.en + 25);
    if (!e.boss) { const xp = e.deep ? 18 : e.hazard ? 6 : e.armor > 0 ? 14 : 9; text(e.x, e.y - e.r - 34, '+' + xp + ' EXP', '#9bffb0', 22); gainXp(xp); }
    if (e.deep && G.P.hp < G.P.maxHp) { G.P.hp++; text(G.P.x, G.P.y - 60, '+♥', '#ff8aa0', 36); }
    if (e.surface) {                                // lo scafo affondando lascia cibo
      const n = e.boss ? 12 : 3;
      for (let i = 0; i < n; i++) { spawnFood(true, e.x + rnd(-60, 60), 40 + rnd(0, 120)); const f = G.food[G.food.length - 1]; f.tier = 1; f.size = FOOD_SIZE[1]; f.xp = FOOD_XP[1]; f.col = G.world.food.cols[1]; f.vy = 160; }
    }
    if (e.boss) {
      G.boss = null; G.bossDone = true; G.shake = 26; G.white = 0.5; G.projs.length = 0;
      G.items.push({ x: e.x, y: Math.max(e.y + 120, 140), kind: 'gem' });
      banner('Gemma Magica!', 'Raccoglila per completare il mondo');
    } else if (e.surface) G.sunk++;
    if (!e.boss && e.surface && G.sunk % 4 === 0 && G.P.hp < G.P.maxHp) { G.P.hp++; text(G.P.x, G.P.y - 60, '+♥', '#ff8aa0', 36); }
  }

  /* ------------------------------------------------------------ fine partita */
  let endAction = null;
  function gameOver() {
    G.state = 'over'; G.endT = 0.9;
    A.sfx('over'); A.stopDrone();
    const k = G.world.id;
    const newBest = G.score > (save.best[k] || 0);
    if (newBest) save.best[k] = G.score;
    save.run = null; persist();
    setTimeout(() => {
      $('endtitle').textContent = 'Ko!';
      $('endtext').innerHTML = 'Punteggio <b>' + G.score + '</b>' + (newBest ? ' · <b>nuovo record!</b>' : ' · record ' + (save.best[k] || 0)) + '<br>Nemici sconfitti: ' + G.sunk + ' · Cibo mangiato: ' + G.eaten + ' · Livello ' + G.lvl;
      endAction = () => startGame(G.wi);
      $('again').textContent = 'Riprova';
      $('end').classList.remove('hidden'); $('hud').classList.add('hidden');
    }, 900);
  }
  function win() {
    if (G.state !== 'play') return;
    G.state = 'won'; A.sfx('gem'); A.stopDrone();
    const id = G.world.id;
    if (!save.gems.includes(id)) save.gems.push(id);
    G.score += 1000; save.hero = { xp: G.xp };
    if (G.score > (save.best[id] || 0)) save.best[id] = G.score;
    save.run = null; persist();
    const next = DS.WORLDS[G.wi + 1];
    setTimeout(() => {
      $('endtitle').textContent = next ? 'Mondo completato!' : 'Il mondo rinasce!';
      $('endtext').innerHTML = (next ? 'Gemma Magica conquistata' : 'Hai riunito le 7 Gemme Magiche: Gelo ha ripristinato il suo mondo e la sua gente') + ' · punteggio <b>' + G.score + '</b>' + (next ? '<br>Si apre il mondo: <b>' + next.name + '</b>' : '');
      const wi = G.wi;
      endAction = () => startGame(next ? wi + 1 : wi);
      $('again').textContent = next ? 'Prossimo mondo' : 'Rigioca';
      $('end').classList.remove('hidden'); $('hud').classList.add('hidden');
    }, 1600);
  }

  /* ------------------------------------------------------------ azione del giocatore */
  // Tastiera: restituisce un punto nella direzione premuta, oppure null se non si preme nulla.
  function target() {
    const P = G.P;
    if (G.state === 'menu' || AUTO) return autopilot();
    const dx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const dy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    if (!dx && !dy) return null;
    const n = Math.hypot(dx, dy);
    return { x: P.x + (dx / n) * 300, y: P.y + (dy / n) * 300 };
  }

  /* Il pilota automatico serve per il menu e per i test: mangia, poi sale a colpire le barche. */
  function autopilot() {
    const P = G.P;
    if (G.state === 'menu') { const a = G.t * 0.5; return { x: P.x + Math.cos(a) * 500, y: 260 + Math.sin(a * 1.3) * 190 }; }
    G.autoAct -= 1 / 60;
    const boats = G.enemies.filter((e) => e.surface).concat(G.boss ? [G.boss] : []);
    let b = null, bd = 1e9;
    for (const e of boats) { const d = Math.abs(e.x - P.x); if (d < bd) { bd = d; b = e; } }
    if (G.items[0]) return { x: G.items[0].x, y: G.items[0].y };
    // tuffo se siamo in aria e c'è una barca sotto
    if (P.air && P.vy > 100 && !P.dive && b && Math.abs(b.x - P.x) < 320) input.act = true;
    let fd = null, fdd = 1e9;
    for (const f of G.food) { const d = Math.hypot(f.x - P.x, f.y - P.y); if (d < fdd) { fdd = d; fd = f; } }
    const hungry = P.en < 34 || G.lvl < 2 && G.eaten < 6;
    if (b && !hungry) {
      if (!P.air && P.en >= 34 && G.autoAct <= 0 && Math.abs(b.x - P.x) < 260 && P.y > 30 && P.y < 700) { input.act = true; G.autoAct = 0.9; }
      return { x: b.x, y: P.y > 500 ? 120 : b.y };
    }
    if (fd) return { x: fd.x, y: fd.y };
    return { x: P.x + 200, y: 500 };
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
      let dx = tg ? tg.x - P.x : P.face, dy = tg ? tg.y - P.y : 0; const d = Math.hypot(dx, dy) || 1;
      if (d < 20) { dx = P.face; dy = 0; } else { dx /= d; dy /= d; }
      P.vx = dx * ph.boost; P.vy = dy * ph.boost; P.boostT = 0.45; P.sq = 0.14; G.shake = Math.max(G.shake, 3);
      A.sfx('boost');
      for (let i = 0; i < 10; i++) part('bubble', P.x + rnd(-14, 14), P.y + rnd(-14, 14), -dx * rnd(60, 220), -dy * rnd(60, 220), 0.9, rnd(2, 6));
    }
  }

  /* ------------------------------------------------------------ aggiornamento */
  function update(dt) {
    if (G.mode === 'fox') { foxMod().update(G, dt, keys, foxApi); return; }
    if (G.hitstop > 0) { G.hitstop -= dt; return; }
    const P = G.P, w = G.world, ph = w.phys, cam = G.cam;
    G.t += dt;
    G.shake = Math.max(0, G.shake - dt * 50); G.flash = Math.max(0, G.flash - dt * 1.6); G.white = Math.max(0, G.white - dt * 1.2);
    P.inv = Math.max(0, P.inv - dt); P.boostT = Math.max(0, P.boostT - dt); P.sq *= Math.exp(-dt * 9);
    // Gelo cresce in continuo con il cibo mangiato
    const ts = 1 + 1.5 * (1 - Math.exp(-G.xp / 45));
    P.scale += (ts - P.scale) * Math.min(1, dt * 5); P.r = 22 * P.scale;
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
        const dx = tg ? tg.x - P.x : 0, dy = tg ? tg.y - P.y : 0, d = Math.hypot(dx, dy);
        if (tg && d > 6) { const k = Math.min(1, d / 140), a = ph.drag * ph.maxSpeed * k; P.vx += (dx / d) * a * dt; P.vy += (dy / d) * a * dt; }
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
        if (tg) P.vx += clamp(tg.x - P.x, -300, 300) * 1.3 * dt;
        P.vx *= Math.exp(-0.35 * dt);
      }
      if (w.wind) P.vx += DS.windAt(w, G.t) * dt * (P.air ? 0.5 : 0.3);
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
      // nuove barche e pericoli
      G.spawnT -= dt;
      const boats = G.enemies.filter((e) => e.surface).length;
      if (G.spawnT <= 0) { G.spawnT = 2.2 / diff(); if (!G.boss && !G.bossDone && boats < (diff() > 1.35 ? 4 : 3)) spawnBoat(false); }
      G.hazT -= dt;
      if (G.hazT <= 0) { G.hazT = 5 / diff(); if (!G.boss && !G.bossDone && G.enemies.filter((e) => e.hazard && !e.deep).length < 2) spawnHazard(); }
      G.deepT -= dt;
      if (G.deepT <= 0) { G.deepT = 8 / diff(); if (!G.boss && !G.bossDone && G.sunk >= 2 && DEEP[w.id] && G.enemies.filter((e) => e.deep).length < (G.lvl >= 5 ? 2 : 1)) spawnDeep(); }
      if (G.sunk >= w.goal && !G.boss && !G.bossDone) { if (w.boss) spawnBoss(); else dropGem(); }
      updateFood(dt);
      updatePellets(dt);
      // livello 5: mine in profondità, ognuna toglie 1 HP
      if (G.lvl >= 5) {
        G.mineT -= dt;
        if (G.mineT <= 0) { G.mineT = 2.2; if (G.mines.length < 12) { const side = Math.random() < 0.5 ? -1 : 1; G.mines.push({ x: P.x + side * rnd(500, 1500), y: rnd(380, 1900), ph: Math.random() * 6 }); } }
        for (const m of G.mines) {
          if (Math.hypot(P.x - m.x, P.y - m.y) < P.r + 26) {
            m.dead = true; part('ring', m.x, m.y, 0, 0, 0.5, 190, { front: true }); for (let i = 0; i < 16; i++) part('spark', m.x, m.y, rnd(-1, 1) * 520, rnd(-1, 1) * 520, 0.45, 3); for (let i = 0; i < 8; i++) part('bubble', m.x, m.y, rnd(-1, 1) * 160, rnd(-1, 1) * 160, 0.9, rnd(3, 8)); G.shake = Math.max(G.shake, 10); A.sfx('boom'); hurt(1, m.x, m.y); text(m.x, m.y - 40, 'MINA!', '#d9a6ff', 30);
          }
        }
        G.mines = G.mines.filter((m) => !m.dead && Math.abs(m.x - P.x) < 2600);
      } else G.mines.length = 0;
      // cuori sospesi sopra l'acqua: si prendono saltando fuori
      G.heartT -= dt;
      if (G.heartT <= 0) { G.heartT = rnd(11, 17); if (G.hearts.length < 2) G.hearts.push({ x: P.x + rnd(-800, 800), y: -rnd(140, 280), life: 24 }); }
      for (const h of G.hearts) {
        h.life -= dt;
        if (Math.hypot(P.x - h.x, P.y - h.y) < P.r + 34) {
          h.life = 0;
          if (P.hp < P.maxHp) { P.hp++; text(h.x, h.y - 30, '+♥', '#ff8aa0', 44); } else { G.score += 50; text(h.x, h.y - 30, '+50', '#ffe38a', 30); }
          part('ring', h.x, h.y, 0, 0, 0.5, 90, { front: true }); for (let i = 0; i < 10; i++) part('spark', h.x, h.y, rnd(-1, 1) * 300, rnd(-1, 1) * 300, 0.4, 2.6);
          A.sfx('level');
        }
      }
      G.hearts = G.hearts.filter((h) => h.life > 0);
      // collisioni
      const list = G.boss ? G.enemies.concat([G.boss]) : G.enemies;
      const speed = Math.hypot(P.vx, P.vy);
      for (const e of list) {
        const d = Math.hypot(P.x - e.x, P.y - (e.y + (e.surface ? e.size * 0.1 : 0)));
        if (d < P.r + e.r && e.hp > 0) {
          if (speed > 230 && e.cd <= 0) ram(e, speed);
          else if (e.state === 'attack') hurt(1, e.x, e.y);
          else if (e.hazard && e.cd <= 0) { hurt(1, e.x, e.y); e.cd = 0.8; }
        }
      }
      for (const p of G.projs) {
        if (w.wind && p.kind !== 'bullet') p.vx += DS.windAt(w, G.t) * 0.4 * dt;
        if (p.home && p.life > 2.6) { const want = Math.atan2(P.y - p.y, P.x - p.x), cur = Math.atan2(p.vy, p.vx); let da = want - cur; da = Math.atan2(Math.sin(da), Math.cos(da)); const na = cur + clamp(da, -1.5 * dt, 1.5 * dt), sp = Math.hypot(p.vx, p.vy); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp; }
        p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.deep && (p.y > FLOOR - 30 || p.y < DS.surfY(p.x, G.t) - 20)) p.life = 0;
        const sf = DS.surfY(p.x, G.t), hit = Math.hypot(P.x - p.x, P.y - p.y) < P.r + p.r;
        if (p.kind === 'ball' || p.kind === 'bomb') { if (hit || (p.vy > 0 && p.y > sf)) { p.life = 0; boom(p.x, Math.min(p.y, sf + 20), p.kind === 'bomb'); } }
        else if (hit) { p.life = 0; hurt(1, p.x - p.vx, p.y - p.vy); }
        else if (p.kind === 'bullet') { if (p.y > sf + 300) p.life = 0; }
        else if (p.g && !p.deep && p.y > sf + 70) { p.life = 0; splash(p.x, sf, 4, 0.5); }
      }
      G.projs = G.projs.filter((p) => p.life > 0);
      updateMinions(dt);
      G.enemies = G.enemies.filter((e) => e.hp > 0 && Math.abs(e.x - P.x) < 2900);
      for (const it of G.items) if (Math.hypot(P.x - it.x, P.y - it.y) < 80) { G.items = []; win(); break; }
    }
    if (G.state === 'menu') {
      // nel menu: solo un po' di vita attorno
      if (G.food.length < 12) for (let i = 0; i < 12; i++) spawnFood(true);
      updateFoodMenu(dt);
    } else {
      for (const e of G.enemies) updateEnemy(e, dt);
      if (G.boss) updateEnemy(G.boss, dt);
    }
    tickWorld(dt);

    // telecamera
    cam.x += (P.x + P.vx * 0.22 - cam.x) * Math.min(1, dt * 5);
    cam.y += (clamp(P.y * 0.82 - 40, -330, FLOOR - 380) - cam.y) * Math.min(1, dt * 4);
  }
  function updateFoodMenu(dt) {
    for (const f of G.food) { f.t += dt; f.x += f.dir * 40 * dt; f.y += Math.sin(f.t) * 14 * dt; f.vx = f.dir * 40; if (Math.random() < dt * 0.1) f.dir = -f.dir; f.face = f.dir; }
  }

  function donk() {
    const P = G.P;
    const x = P.x, y = DS.surfY(P.x, G.t);
    splash(x, y, 26, 1.6);
    part('ring', x, y, 0, 0, 0.9, 340, { front: true });
    G.shake = 24; G.hitstop = 0.07; G.white = 0.25; A.sfx('donk');
    text(x, y - 80, 'DONK!', '#ffe38a', 64);
    // l'onda scuote tutte le barche vicine: stordite, e danno se non sono corazzate
    for (const e of G.enemies.concat(G.boss ? [G.boss] : [])) {
      if (!e.surface || Math.abs(e.x - x) > 460) continue;
      e.stun = 1.0; e.hop = -34; if (e.state === 'wind') e.state = 'idle';
      if (e.armor === 0) { const d = Math.round(3 * dmgMult()); e.hp -= d; e.hitT = 0.15; e.lagT = 0.3; text(e.x, e.y - e.r, String(d), '#fff', 28); if (e.hp <= 0) kill(e); }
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
    if (G.state === 'play' && Math.abs(P.y) < 40 && Math.hypot(P.vx, P.vy) > 300 && Math.random() < dt * 30) part('splash', P.x, DS.surfY(P.x, G.t), rnd(-80, 80), -rnd(40, 160), 0.5, rnd(2, 5), { grav: 900, col: w.foam });
  }

  /* ------------------------------------------------------------ HUD, menu, avvio */
  function banner(a, b) {
    const el = $('banner'); el.innerHTML = '<b>' + a + '</b><small>' + b + '</small>';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }
  let hudKey = '', windTxt = '';
  function hud() {
    if (G.state === 'menu') return;
    if (G.mode === 'fox') { foxMod().hud(G, $); return; }
    ['energy', 'xp', 'combo'].forEach((id) => { $(id).style.display = ''; });
    const wt = G.world.wind ? (() => { const v = DS.windAt(G.world, G.t), n = Math.min(4, Math.round(Math.abs(v) / 90)); return n ? 'VENTO ' + (v > 0 ? '→'.repeat(n) : '←'.repeat(n)) : 'VENTO calmo'; })() : '';
    if (wt !== windTxt) { windTxt = wt; $('wind').textContent = wt; }
    const P = G.P;
    const key = [P.hp, P.maxHp, P.shield, P.shieldMax, G.score, Math.round(P.en), G.combo, G.sunk, G.xp, G.items.length, Math.ceil(P.power), Math.floor(G.t < 22 ? G.t : 99), G.boss ? Math.round(G.boss.hp) : -1].join('|');
    if (key === hudKey) return; hudKey = key;
    let h = ''; for (let i = 0; i < P.maxHp; i++) h += '<span class="' + (i < P.hp ? 'full' : 'empty') + '">♥</span>';
    for (let i = 0; i < (P.shieldMax || 0); i++) h += '<span class="sh ' + (i < P.shield ? 'on' : 'off') + '">⬢</span>';
    h += '<em class="hpn">HP ' + P.hp + '/' + P.maxHp + '</em>';
    $('hearts').innerHTML = h;
    $('score').textContent = G.score;
    $('energy').firstElementChild.style.width = P.en + '%';
    $('energy').classList.toggle('low', P.en < 34);
    $('combo').textContent = G.combo >= 2 ? 'Combo x' + G.combo : '';
    // esperienza verso il livello successivo
    const lo = DS.LEVELS[G.lvl - 1], hi = DS.LEVELS[G.lvl];
    $('lv').textContent = 'Lv ' + G.lvl + (hi === undefined ? ' MAX' : '');
    $('xp').firstElementChild.style.width = (hi === undefined ? 100 : ((G.xp - lo) / (hi - lo)) * 100) + '%';
    $('progress').firstElementChild.style.width = Math.min(100, (G.sunk / G.world.goal) * 100) + '%';
    $('plabel').textContent = 'Nemici ' + Math.min(G.sunk, G.world.goal) + '/' + G.world.goal + (G.world.boss ? ' · poi il Boss' : ' · poi la Gemma');
    $('progress').classList.toggle('hidden', G.state === 'menu' || !!G.boss || G.bossDone);
    $('goalnote').textContent = P.power > 0 ? 'SUPER GELO! ' + Math.ceil(P.power) : G.items.length ? 'Prendi la Gemma Magica!' : G.boss ? 'Sconfiggi: ' + G.boss.name + '!' : '';
    $('hint').textContent = G.state === 'play' && !G.boss ? hintText() : '';
    const bb = $('bossbar');
    if (G.boss) { bb.classList.remove('hidden'); $('bossname').textContent = G.boss.name; bb.querySelector('i').style.width = Math.max(0, (G.boss.hp / G.boss.maxHp) * 100) + '%'; }
    else bb.classList.add('hidden');
  }

  let menuTab = Q.get('tab') === '1' ? 1 : 0;                                        // 0 = Il viaggio di Gelo, 1 = Bonus track
  $('tab0').addEventListener('click', () => { menuTab = 0; buildMenu(); });
  $('tab1').addEventListener('click', () => { menuTab = 1; buildMenu(); });
  function buildMenu() {
    const box = $('worlds'); box.innerHTML = '';
    $('tab0').classList.toggle('on', menuTab === 0); $('tab1').classList.toggle('on', menuTab === 1);
    $('tabh').textContent = menuTab === 0 ? 'La storia principale: i 7 mondi e le 7 Gemme' : 'Bonus track: Gelo si diverte con le auto e i soldati';
    if (menuTab === 0 && save.run && DS.WORLDS[save.run.wi]) {
      const r = save.run, w = DS.WORLDS[r.wi], b = document.createElement('button');
      let lv = 1; DS.LEVELS.forEach((th, i) => { if (r.xp >= th) lv = i + 1; });
      b.className = 'w'; b.style.background = 'linear-gradient(160deg,#ffd34f -20%,#e8761f 100%)';
      b.innerHTML = '<b>▶ Continua</b><small>' + w.name + ' · livello ' + lv + ' · nemici ' + r.sunk + '/' + w.goal + '</small><em>Punteggio ' + r.score + '</em>';
      b.addEventListener('click', () => { A.unlock(); menuTab = 0; startGame(r.wi, r); });
      box.appendChild(b);
    }
    if (menuTab === 0) DS.WORLDS.forEach((w, i) => {
      const unlocked = Q.get('unlock') === '1' || i === 0 || save.gems.includes(DS.WORLDS[i - 1].id);
      const b = document.createElement('button');
      b.className = 'w'; b.disabled = !unlocked;
      b.style.background = 'linear-gradient(160deg,' + w.sky[1] + ' -20%,' + w.med[1] + ' 70%,' + w.med[3] + ')';
      b.innerHTML = '<b>' + w.name + '</b><small>' + (unlocked ? w.tagline : 'Prendi la gemma del mondo precedente per sbloccarlo.') + '</small>' +
        '<em>' + (save.gems.includes(w.id) ? '◆ Gemma · ' : '') + (save.best[w.id] ? 'Record ' + save.best[w.id] : unlocked ? 'Gioca' : 'Bloccato') + '</em>';
      b.addEventListener('click', () => { A.unlock(); menuTab = 0; startGame(i); });
      box.appendChild(b);
    });
    if (menuTab === 1) DS.FOXES.forEach((f, i) => {
      if (i === 0 || (f.type === 'car') !== (DS.FOXES[i - 1].type === 'car')) { const h = document.createElement('div'); h.className = 'sub'; h.textContent = f.type === 'car' ? 'Demolizione di veicoli' : 'Gelo furtivo: infiltrati tra i soldati'; box.appendChild(h); }
      const unlocked = Q.get('unlock') === '1' || (f.after ? save.gems.includes(f.after) : !!(save.foxWon && save.foxWon[f.afterFox]));
      const b = document.createElement('button');
      b.className = 'w fox'; b.disabled = !unlocked;
      b.innerHTML = '<b>' + (f.type === 'car' ? '🚗 ' : '🦊 ') + f.name + '</b><small>' + (unlocked ? f.tagline : (f.after ? 'Si sblocca con la gemma del mondo ' + DS.WORLDS.find((w) => w.id === f.after).name + '.' : 'Si sblocca demolendo il veicolo precedente.')) + '</small><em>' + (save.fox && save.fox[f.id] ? 'Record ' + save.fox[f.id] : unlocked ? 'Gioca' : 'Bloccato') + '</em>';
      b.addEventListener('click', () => { A.unlock(); menuTab = 1; startFox(i); });
      box.appendChild(b);
    });
  }
  function showMenu() {
    newGame(Number(Q.get('menuworld')) || 0, 'menu');
    A.stopDrone(); buildMenu();
    $('menu').classList.remove('hidden'); $('end').classList.add('hidden'); $('hud').classList.add('hidden');
  }
  const DRONE = [[55, 0], [65, 0.5], [49, 1], [58, 0.3], [62, 0.8], [70, 0.2], [46, 1]];
  /* ------------------------------------------------------------ personalizza Gelo */
  let customOpen = false, look = Object.assign({ body: 0, acc: 0, eye: 0, gender: 'x' }, save.look), prevForm = 'fish', prevLvl = 1;
  const LK = DS.Render.looks;
  function swatches(id, list, key, colIdx) {
    const box = $(id); box.innerHTML = '';
    list.forEach((it, i) => {
      const b = document.createElement('button'); b.className = 'sw' + (look[key] === i ? ' on' : ''); b.title = it[0]; b.style.background = it[colIdx];
      b.addEventListener('click', () => { look[key] = i; DS.Render.setLook(look); buildCustom(); });
      box.appendChild(b);
    });
  }
  function buildCustom() {
    swatches('swb', LK.bodies, 'body', 2); swatches('swa', LK.accents, 'acc', 2); swatches('swe', LK.eyes, 'eye', 2);
    const mk = (id, items, get, set) => { const box = $(id); box.innerHTML = ''; items.forEach(([v, label]) => { const b = document.createElement('button'); b.className = 'opt' + (get() === v ? ' on' : ''); b.textContent = label; b.addEventListener('click', () => { set(v); buildCustom(); }); box.appendChild(b); }); };
    mk('gend', [['m', 'Lui'], ['f', 'Lei'], ['x', 'Neutro']], () => look.gender, (v) => { look.gender = v; DS.Render.setLook(look); });
    mk('pform', [['fish', 'Pesce'], ['mole', 'Talpa'], ['bird', 'Uccello'], ['dragon', 'Drago']], () => prevForm, (v) => { prevForm = v; });
    mk('plvl', [[1, 'Livello 1'], [3, 'Livello 3'], [5, 'Livello 5']], () => prevLvl, (v) => { prevLvl = v; });
  }
  function openCustom() { customOpen = true; DS.Render.setLook(look); buildCustom(); $('custom').classList.remove('hidden'); $('menu').classList.add('hidden'); }
  function closeCustom() { customOpen = false; save.look = Object.assign({}, look); persist(); $('custom').classList.add('hidden'); $('menu').classList.remove('hidden'); }
  function drawPreview(ts) {
    const cv2 = $('prev'), c2 = cv2.getContext('2d'), W = cv2.width, H = cv2.height;
    const g = c2.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6fb8dc'); g.addColorStop(1, '#25608e'); c2.fillStyle = g; c2.fillRect(0, 0, W, H);
    c2.save(); c2.translate(W / 2 + 6, H / 2 + 6 + Math.sin(ts / 650) * 3); c2.scale(2.9, 2.9);        // posa ferma con un lieve galleggiamento: niente cicli veloci nell'anteprima
    DS.Render.forms[prevForm](c2, { vx: 0, vy: 0, lvl: prevLvl, shield: prevLvl >= 3 ? 3 : 0, boostT: 0, dive: false, scale: 1, face: 1, frame: 0 }, ts / 1000);
    c2.restore();
  }
  $('cdone').addEventListener('click', closeCustom);
  $('custbtn').addEventListener('click', openCustom);

  /* ------------------------------------------------------------ storia */
  const STORY = [
    ['Gelo', 'Gelo è l\'ultimo della sua razza aliena. Il suo mondo si è spezzato in sette frammenti, e nessuno è rimasto a ricostruirlo.'],
    ['Le sette Gemme Magiche', 'Ogni mondo custodisce una Gemma Magica. Con tutte e sette, Gelo potrà ripristinare il suo pianeta e la sua gente.'],
    ['Cambia forma', 'Per sopravvivere Gelo cambia forma in ogni mondo: pesce, talpa, drago, uccello… Mangia, cresci, indossa elmo e armatura.'],
    ['Quadri speciali', 'Per entrare nelle basi dei soldati Gelo si traveste da volpe e si muove di nascosto: ombre, torrette e coni di vista. In più c\'è una palestra dove demolire un\'auto a pugni. Sono extra: niente gemme.'],
    ['Attento agli uomini', 'Cacciatori e soldati hanno fiutato le gemme. Più sei forte, più cercheranno di farti tornare indietro.']];
  let storyI = 0, storyOpen = false;
  function showStory(i) {
    storyOpen = true; storyI = i; const el = $('intro'); el.classList.remove('hidden');
    $('introh').textContent = STORY[i][0]; $('introp').textContent = STORY[i][1];
    $('intron').textContent = (i + 1) + ' / ' + STORY.length + ' · Spazio o clic per continuare · Esc per saltare';
  }
  function storyNext() {
    if (!storyOpen) return;
    if (storyI + 1 < STORY.length) return showStory(storyI + 1);
    storyOpen = false; $('intro').classList.add('hidden'); save.intro = true; persist();
    if (!save.look) openCustom();
  }
  $('intro').addEventListener('click', storyNext);
  $('story').addEventListener('click', () => showStory(0));
  window.addEventListener('keydown', (e) => {
    if (!storyOpen) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.code === 'Escape') { storyI = STORY.length; storyNext(); } else if (e.code === 'Space' || e.code === 'Enter') storyNext();
  }, true);

  /* ------------------------------------------------------------ quadri speciali: la volpe */
  const foxMod = () => (G.fox.def.type === 'car' ? DS.Car : DS.Fox);
  // quadri dei veicoli in fila: il tempo avanzato passa al quadro dopo, ma il bonus di base cala (30 il primo)
  const CAR_BASE = [30, 10, 9, 8, 7, 6, 6, 5, 5, 4, 4], carIdx = (n) => n - DS.FOXES.findIndex((f) => f.type === 'car');
  function startFox(i, opt) {
    const def = DS.FOXES[i];
    G = { mode: 'fox', state: 'play', world: def, fi: i, t: 0, score: 0, fox: (def.type === 'car' ? DS.Car : DS.Fox).init(def, Object.assign({ god: GOD, auto: AUTO }, opt)) };
    hudKey = '';
    $('menu').classList.add('hidden'); $('end').classList.add('hidden'); $('hud').classList.remove('hidden');
    A.drone(52, 0.6); if (def.type !== 'car') banner(def.name, 'Resta nell\'ombra, evita torrette e coni di vista: arriva alla bandiera!');
    const sim = Number(Q.get('sim')) || 0; for (let k = 0; k < sim * 60 && (G.fox.state === 'play' || G.fox.state === 'ready'); k++) foxMod().update(G, 1 / 60, keys, foxApi);
  }
  const foxApi = { get VW() { return VW; }, end(won, F) {
    A.stopDrone(); const def = G.world, k = def.id;
    const best = G.score > ((save.fox && save.fox[k]) || 0);
    if (best) { save.fox = save.fox || {}; save.fox[k] = G.score; }
    if (won) { save.foxWon = save.foxWon || {}; save.foxWon[k] = 1; }
    if (best || won) persist();
    setTimeout(() => {
      const car = def.type === 'car';
      $('endtitle').textContent = car ? (won ? F.veh.name.charAt(0) + F.veh.name.slice(1).toLowerCase() + ' demolit' + F.veh.art + '!' : 'Tempo scaduto!') : won ? (F.ghost ? 'Fantasma! Mai scoperto' : 'Bandiera raggiunta!') : 'Preso dai soldati!';
      $('endtext').innerHTML = 'Punteggio <b>' + G.score + '</b>' + (best ? ' · <b>nuovo record!</b>' : '') + '<br>' + (car ? F.summary : 'Soldati pestati: ' + F.kills + ' · HP rimasti: ' + Math.max(0, F.hp) + (F.ghost ? ' · bonus fantasma +400' : ''));
      const i = G.fi, nx = car && won && DS.FOXES[i + 1] && DS.FOXES[i + 1].type === 'car' ? i + 1 : i; const left = Math.ceil(Math.max(0, F.time)); endAction = () => startFox(nx, !car ? undefined : nx !== i ? { time: CAR_BASE[Math.min(carIdx(nx), CAR_BASE.length - 1)] + left, carry: left } : { time: F.startT }); if (car && nx !== i) { const b = CAR_BASE[Math.min(carIdx(nx), CAR_BASE.length - 1)]; $('endtext').innerHTML += '<br>Prossimo quadro: <b>' + (b + left) + ' secondi</b> (' + b + ' + ' + left + ' avanzati)'; }
      $('again').textContent = nx !== i ? 'Prossimo veicolo' : won ? 'Rigioca' : 'Riprova';
      $('end').classList.remove('hidden'); $('hud').classList.add('hidden');
    }, won ? 1400 : 900);
  } };

  function saveRun() {
    if (!G || G.mode === 'fox' || G.state !== 'play') return;
    save.run = { wi: G.wi, xp: Math.round(G.xp * 10) / 10, score: G.score, sunk: G.sunk, eaten: G.eaten, hp: G.P.hp };
    persist();
  }
  window.addEventListener('beforeunload', saveRun);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveRun(); });
  let lastSave = 0;

  function startGame(wi, run) {
    newGame(wi, 'play'); hudKey = '';
    if (run) {
      G.xp = run.xp; G.score = run.score; G.sunk = run.sunk; G.eaten = run.eaten;
      applyStats(true); G.P.hp = clamp(run.hp, 1, G.P.maxHp);
      for (const e of G.enemies) { const k = kScale(); e.size *= k; e.r *= k; }
    } else { save.run = null; persist(); }
    $('menu').classList.add('hidden'); $('end').classList.add('hidden'); $('hud').classList.remove('hidden');
    const w = G.world; A.drone(DRONE[wi][0], DRONE[wi][1]);
    banner(w.title, w.sub);
    if (Q.get('boss') === '1') G.sunk = G.world.goal;
    if (Q.get('lvl') !== null) { G.xp = DS.LEVELS[Number(Q.get('lvl')) - 1]; applyStats(true); }
    if (Q.get('deep') !== null) { G.sunk = 2; G.deepT = 0.3; }
    if (Q.get('sh') !== null) G.P.shield = Number(Q.get('sh'));
    if (Q.get('pw') !== null) G.P.power = 999;      // prova: Gelo super
    if (Q.get('py') !== null) { G.P.y = Number(Q.get('py')); G.cam.y = G.P.y * 0.82 - 40; }
  }
  $('again').addEventListener('click', () => endAction && endAction());
  $('tomenu').addEventListener('click', showMenu);

  /* ------------------------------------------------------------ ciclo */
  let last = 0;
  function frame(ts) {
    const dt = Math.min(0.033, (ts - last) / 1000 || 0.016); last = ts;
    update(dt);
    ctx.setTransform(S, 0, 0, S, 0, 0);
    if (G.mode === 'fox') foxMod().draw(ctx, G, { VW, VH }); else DS.Render.draw(ctx, G, { VW, VH });
    hud();
    if (customOpen) drawPreview(ts);
    if (ts - lastSave > 4000) { lastSave = ts; saveRun(); }
    requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------ avvio */
  DS.Assets.ready.then(() => {
    showMenu();
    if (Q.get('world') === null && Q.get('fox') === null && Q.get('custom') === null && Q.get('tab') === null) { if (!save.intro) showStory(0); else if (!save.look) openCustom(); }
    if (Q.get('fox') !== null) startFox(Number(Q.get('fox')));
    if (Q.get('custom') === '1') { const lk = (Q.get('lk') || '').split(','); if (lk.length === 4) { look = { body: +lk[0], acc: +lk[1], eye: +lk[2], gender: lk[3] }; } if (Q.get('pf')) prevForm = Q.get('pf'); if (Q.get('pl')) prevLvl = +Q.get('pl'); openCustom(); }
    const qw = Q.get('world');
    if (qw !== null) {
      startGame(Number(qw));
      const sim = Number(Q.get('sim')) || 0;      // per i test: simula N secondi prima del primo frame
      for (let i = 0; i < sim * 60 && G.state === 'play'; i++) update(1 / 60);
      const dbg = document.createElement('pre'); dbg.id = 'dbg'; dbg.hidden = true; document.body.appendChild(dbg);
      window.__dbg = () => { dbg.textContent = JSON.stringify({ state: G.state, t: +G.t.toFixed(1), hp: G.P.hp, lvl: G.lvl, eaten: G.eaten, sunk: G.sunk, score: G.score, boss: G.boss ? Math.round(G.boss.hp) : null, boats: G.enemies.filter((e) => e.surface).length, food: G.food.length, y: Math.round(G.P.y) }); };
      window.__dbg();
    }
    requestAnimationFrame(frame);
  });
})();
