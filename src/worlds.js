/* DiggerSurf — dati dei mondi.
   Tutti i colori sono in formato #rrggbb. Le profondità sono in pixel sotto la superficie (y = 0). */
(function () {
  const DS = (window.DS = window.DS || {});

  DS.FLOOR = 2300; // profondità del fondale

  // Altezza della superficie in un punto: la usano sia la fisica sia il disegno.
  DS.surfY = (x, t) => Math.sin(x * 0.011 + t * 1.6) * 3.5 + Math.sin(x * 0.027 - t * 1.1) * 2;

  DS.WORLDS = [
    {
      id: 'abisso', name: 'Abisso', form: 'fish',
      tagline: 'Acque gelide. Nuota, scatta e impara a saltare fuori.',
      title: 'Capitolo I: Abisso', sub: 'Gelo diventa pesce. Scatta, tuffati e rompi il corallo.',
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
      enemies: [
        { kind: 'jelly',  hp: 12, armor: 0,   size: 46, depth: [220, 900],   atk: 'lunge', speed: 70, w: 0.4 },
        { kind: 'urchin', hp: 34, armor: 560, size: 44, depth: [500, 1500],  atk: 'none',  speed: 45, w: 0.3 },
        { kind: 'puffer', hp: 20, armor: 0,   size: 50, depth: [300, 1300],  atk: 'shoot', speed: 65, w: 0.3 },
      ],
      boss: { kind: 'coral', name: 'RE CORALLO', hp: 360, armor: 540, size: 150 },
      proj: '#9be7ff',
    },
    {
      id: 'dune', name: 'Dune', form: 'mole',
      tagline: 'Sabbia profonda. Scava a velocità folle e vola dalle dune.',
      title: 'Capitolo II: Dune', sub: 'Gelo diventa talpa. La sabbia nasconde qualcosa di enorme.',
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
      enemies: [
        { kind: 'scorpion', hp: 16, armor: 0,   size: 48, depth: [200, 900],  atk: 'lunge', speed: 75, w: 0.4 },
        { kind: 'scarab',   hp: 36, armor: 560, size: 46, depth: [450, 1500], atk: 'none',  speed: 55, w: 0.3 },
        { kind: 'cactus',   hp: 22, armor: 0,   size: 50, depth: [300, 1300], atk: 'shoot', speed: 40, w: 0.3 },
      ],
      boss: { kind: 'colossus', name: 'COLOSSO DI SABBIA', hp: 420, armor: 560, size: 160 },
      proj: '#ffe39a',
    },
    {
      id: 'vulcano', name: 'Vulcano', form: 'bird',
      tagline: 'Lava e cenere. Brucia l\'aria, poi cadi come un meteorite.',
      title: 'Capitolo III: Vulcano', sub: 'Gelo diventa uccello di brace. Il Wyrm dorme sotto la lava.',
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
      enemies: [
        { kind: 'salamander', hp: 18, armor: 0,   size: 48, depth: [200, 900],  atk: 'lunge', speed: 80, w: 0.4 },
        { kind: 'golem',      hp: 40, armor: 600, size: 50, depth: [450, 1500], atk: 'none',  speed: 40, w: 0.3 },
        { kind: 'bat',        hp: 14, armor: 0,   size: 44, depth: [250, 1100], atk: 'shoot', speed: 90, w: 0.3 },
      ],
      boss: { kind: 'wyrm', name: 'WYRM DI MAGMA', hp: 480, armor: 580, size: 150 },
      proj: '#ffb347',
    },
  ];
})();
