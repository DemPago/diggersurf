/* DiggerSurf — dati dei mondi.
   Tutti i colori sono in formato #rrggbb. Le profondità sono in pixel sotto la superficie (y = 0).
   Sul filo dell'acqua ci sono le BARCHE (i nemici), sott'acqua c'è soprattutto CIBO. */
(function () {
  const DS = (window.DS = window.DS || {});

  DS.FLOOR = 2300; // profondità del fondale

  // Altezza della superficie in un punto: la usano sia la fisica sia il disegno.
  DS.surfY = (x, t) => Math.sin(x * 0.011 + t * 1.6) * 3.5 + Math.sin(x * 0.027 - t * 1.1) * 2;

  // Livelli di Gelo: soglie di esperienza (cibo mangiato)
  DS.LEVELS = [0, 10, 28, 56, 96];

  DS.WORLDS = [
    {
      id: 'abisso', name: 'Abisso', form: 'fish',
      tagline: 'Mangia sott\'acqua, salta fuori e piomba sulle barche.',
      title: 'Capitolo I: Abisso', sub: 'Arcieri sulle barche: frecce! Mangia le palline, cresci e sconfiggi 10 nemici.',
      sky: ['#eaf4fc', '#c6e0f3', '#9ccbe9'], horizon: '#d8e9f5', sun: '#fff7da',
      med: ['#5fabd2', '#4189b6', '#25608e', '#0c3055'], foam: '#ffffff',
      tex: { cells: 24, edge: [235, 248, 255], edgeA: 0.55, cellA: 0.1, cellRGB: [255, 255, 255], size: 400 },
      shaft: 'rgba(220,244,255,0.20)',
      far: { kind: 'iceberg', c1: '#ffffff', c2: '#bcd8ec', n: 7, h: [120, 300], w: [200, 420] },
      mid: { kind: 'iceberg', c1: '#f2f8fd', c2: '#a9c9e1', n: 9, h: [50, 150], w: [140, 300] },
      underFar: { kind: 'rocks', col: '#2e7aa6', n: 8, h: [200, 520], w: [160, 360] },
      underNear: { kind: 'rocks', col: '#08233f', n: 6, h: [90, 260], w: [140, 300] },
      particle: 'bubble', accent: '#ff7a6b', gem: '#4ff0e0',
      phys: { drag: 1.7, maxSpeed: 520, gravity: 1750, boost: 920 },
      weapon: 'arrow',
      boatPal: { hull: '#9a6240', trim: '#f0dcae', accent: '#e8603a', deco: 'none', metal: '#8aa0b4', weapon: 'bow' },
      boats: [
        { kind: 'skiff',  hp: 14, armor: 0,   size: 46, atk: 'shoot', speed: 60, w: 0.42 },
        { kind: 'barge',  hp: 38, armor: 560, size: 58, atk: 'fan',   speed: 40, w: 0.26 },
        { kind: 'raider', hp: 18, armor: 0,   size: 44, atk: 'lunge', speed: 85, w: 0.32 },
      ],
      hazard: { kind: 'urchin', hp: 30, armor: 560, size: 40, depth: [500, 1500] },
      food: { kind: 'fish', cols: ['#ffd25a', '#ff9a5a', '#7be0d0'] },
      goal: 10,
      proj: '#9be7ff',
    },
    {
      id: 'dune', name: 'Dune', form: 'mole',
      tagline: 'Scava nella sabbia, spicca il volo e piomba sulle slitte a vela.',
      title: 'Capitolo II: Dune', sub: 'Fucilieri sulle slitte: colpi veloci! Sconfiggi 12 nemici e prendi la gemma.',
      sky: ['#fde3ae', '#f8c882', '#ec9d63'], horizon: '#f5cf9a', sun: '#fff3c9',
      med: ['#ecbf72', '#d99e55', '#a76a3a', '#4d2c26'], foam: '#fff1cf',
      tex: { cells: 18, edge: [255, 240, 200], edgeA: 0.32, cellA: 0.1, cellRGB: [120, 60, 20], size: 420 },
      shaft: 'rgba(255,236,190,0.07)', grain: true,
      far: { kind: 'dune', c1: '#f3c98f', c2: '#e0a56c', n: 6, h: [80, 190], w: [500, 900] },
      mid: { kind: 'dune', c1: '#e8b377', c2: '#c98650', n: 7, h: [40, 110], w: [380, 720] },
      underFar: { kind: 'mounds', col: '#b27a45', n: 8, h: [180, 420], w: [320, 640] },
      underNear: { kind: 'mounds', col: '#3b201f', n: 6, h: [80, 220], w: [260, 520] },
      particle: 'mote', accent: '#6fd3c0', gem: '#ffd34f',
      phys: { drag: 2.5, maxSpeed: 500, gravity: 1800, boost: 900 },
      weapon: 'bullet',
      boatPal: { hull: '#b8763a', trim: '#f6e2b0', accent: '#4aa3a0', deco: 'sail', metal: '#a58a68', weapon: 'rifle' },
      boats: [
        { kind: 'skiff',  hp: 16, armor: 0,   size: 46, atk: 'shoot', speed: 65, w: 0.42 },
        { kind: 'barge',  hp: 40, armor: 560, size: 58, atk: 'fan',   speed: 40, w: 0.26 },
        { kind: 'raider', hp: 20, armor: 0,   size: 44, atk: 'lunge', speed: 90, w: 0.32 },
      ],
      hazard: { kind: 'scarab', hp: 34, armor: 560, size: 42, depth: [450, 1500] },
      food: { kind: 'grub', cols: ['#f6e8b0', '#efc86e', '#e0975a'] },
      goal: 12,
      proj: '#ffe39a',
    },
    {
      id: 'vulcano', name: 'Vulcano', form: 'dragon',
      tagline: 'Nuota nella lava, brucia l\'aria e piomba sulle zattere.',
      title: 'Capitolo III: Vulcano', sub: 'Ultimo mondo: cannoni! Sconfiggi 8 nemici e affronta la Nave Magmatica.',
      sky: ['#2b1c33', '#6a2c3a', '#d4643b'], horizon: '#ea8a52', sun: '#ffd89a',
      med: ['#ffb040', '#f5651f', '#d23a16', '#7a170a'], foam: '#ffd884', heat: true, darkK: 0.3,
      tex: { cells: 20, edge: [255, 236, 150], edgeA: 0.85, cellA: 0.14, cellRGB: [90, 14, 4], size: 400 },
      shaft: 'rgba(255,190,110,0.10)', grain: true,
      far: { kind: 'volcano', c1: '#40222a', c2: '#1d0f16', n: 5, h: [200, 420], w: [380, 700] },
      mid: { kind: 'volcano', c1: '#2f1a22', c2: '#150a10', n: 7, h: [90, 220], w: [260, 480] },
      underFar: { kind: 'spires', col: '#7a1d10', n: 8, h: [200, 520], w: [140, 300] },
      underNear: { kind: 'spires', col: '#1d0605', n: 6, h: [100, 280], w: [120, 260] },
      particle: 'ember', accent: '#ffcf4a', gem: '#ff6b9a',
      phys: { drag: 2.0, maxSpeed: 520, gravity: 1750, boost: 940 },
      weapon: 'cannon',
      boatPal: { hull: '#3a2c46', trim: '#ff9a3a', accent: '#ff5a2a', deco: 'torch', metal: '#5b4a70', weapon: 'cannon' },
      boats: [
        { kind: 'skiff',  hp: 18, armor: 0,   size: 46, atk: 'shoot', speed: 70, w: 0.42 },
        { kind: 'barge',  hp: 42, armor: 600, size: 58, atk: 'fan',   speed: 40, w: 0.26 },
        { kind: 'raider', hp: 22, armor: 0,   size: 44, atk: 'lunge', speed: 95, w: 0.32 },
      ],
      hazard: { kind: 'golem', hp: 40, armor: 600, size: 46, depth: [450, 1500] },
      food: { kind: 'wisp', cols: ['#ffe27a', '#ffa23a', '#ff6a4a'] },
      goal: 8,
      boss: { kind: 'ship', name: 'NAVE MAGMATICA', hp: 520, armor: 580, size: 130 },
      proj: '#ffb347',
    },
  ];
})();
