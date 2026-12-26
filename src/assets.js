/* DiggerSurf — caricatore degli sprite e texture procedurali.
   Se un file in assets/ manca, il gioco disegna la versione procedurale su Canvas. */
(function () {
  const DS = (window.DS = window.DS || {});

  const FILES = [
    'player/gelo_fox', 'player/gelo_bird_f_run', 'player/gelo_bird_m_run', 'player/gelo_fish_m_run', 'player/gelo_dragon_m_run', 'player/gelo_dragon_f_run', 'player/gelo_mole_m_run', 'player/gelo_fox_run', 'player/gelo_fox_super', 'player/gelo_fox_crawl', 'player/gelo_fish_f_run', 'player/gelo_mole_f_run', 'player/gelo_soldier_run', 'player/gelo_bird_f', 'player/gelo_bird_m', 'player/gelo_fish_f', 'player/gelo_fish_m', 'player/gelo_mole_f', 'player/gelo_mole_m', 'player/gelo_dragon_f', 'player/gelo_dragon_m',  'player/gelo_abisso', 'player/gelo_dune', 'player/gelo_vulcano',
    'enemies/s_barge', 'enemies/s_icebreaker', 'enemies/s_galleon', 'enemies/s_logger', 'enemies/s_driller', 'enemies/s_airship', 'enemies/s_mothership', 'enemies/s_sandskiff', 'enemies/e_skiff', 'enemies/e_barge', 'enemies/e_raider', 'enemies/e_urchin', 'enemies/e_scarab', 'enemies/e_golem', 'enemies/e_icebreaker', 'enemies/e_sandskiff', 'enemies/e_galleon', 'enemies/e_logger', 'enemies/e_driller', 'enemies/e_airship', 'enemies/e_mothership', 'enemies/e_shark', 'enemies/e_mole', 'enemies/e_missile', 'enemies/e_saw',
    'gear/car', 'fx/torp.webp', 'enemies/w_abisso_deep.webp', 'enemies/w_dune_deep.webp', 'enemies/w_vulcano_deep.webp', 'enemies/w_foresta_deep.webp', 'enemies/w_cristalli_deep.webp', 'enemies/w_cielo_deep.webp', 'enemies/w_nucleo_deep.webp', 'enemies/sol_gunner.webp', 'enemies/sol_bazooka.webp', 'enemies/sol_sniper.webp', 'fx/orb.webp', 'fx/fox_shoot.webp', 'gear/veh_ape.webp', 'gear/veh_pietra.webp', 'gear/veh_berlina.webp', 'gear/veh_robot.webp', 'gear/veh_supercar.webp', 'gear/veh_ibiza.webp', 'gear/veh_camion.webp', 'gear/veh_elicottero.webp', 'gear/veh_carro.webp', 'gear/veh_yaris.webp', 'enemies/w_abisso_skiff', 'enemies/w_abisso_barge', 'enemies/w_abisso_raider', 'enemies/w_abisso_hazard', 'enemies/w_abisso_minion', 'enemies/w_abisso_proj', 'enemies/w_dune_skiff', 'enemies/w_dune_barge', 'enemies/w_dune_raider', 'enemies/w_dune_hazard', 'enemies/w_dune_minion', 'enemies/w_dune_proj', 'enemies/w_vulcano_skiff', 'enemies/w_vulcano_barge', 'enemies/w_vulcano_raider', 'enemies/w_vulcano_hazard', 'enemies/w_vulcano_minion', 'enemies/w_vulcano_proj', 'enemies/w_foresta_skiff', 'enemies/w_foresta_barge', 'enemies/w_foresta_raider', 'enemies/w_foresta_hazard', 'enemies/w_foresta_minion', 'enemies/w_foresta_proj', 'enemies/w_cristalli_skiff', 'enemies/w_cristalli_barge', 'enemies/w_cristalli_raider', 'enemies/w_cristalli_hazard', 'enemies/w_cristalli_minion', 'enemies/w_cristalli_proj', 'enemies/w_cielo_skiff', 'enemies/w_cielo_barge', 'enemies/w_cielo_raider', 'enemies/w_cielo_hazard', 'enemies/w_cielo_minion', 'enemies/w_cielo_proj', 'enemies/w_nucleo_skiff', 'enemies/w_nucleo_barge', 'enemies/w_nucleo_raider', 'enemies/w_nucleo_hazard', 'enemies/w_nucleo_minion', 'enemies/w_nucleo_proj', 'player/gelo_fish_m_super', 'player/gelo_fish_f_super', 'player/gelo_mole_m_super', 'player/gelo_mole_f_super', 'player/gelo_bird_m_super', 'player/gelo_bird_f_super', 'player/gelo_dragon_m_super', 'player/gelo_dragon_f_super', 'bg/dock.jpg', 'bg/factory.jpg', 'gear/helmet', 'gear/armor', 'gear/soldier', 'gear/turret', 'enemies/s_skiff', 'enemies/s_raider',
    'items/gemma',
  ];

  const images = {};

  function loadOne(name) {
    return new Promise((res) => {
      const img = new Image();
      const done = () => res();
      img.onload = () => { images[name.split('/').pop().replace(/\.\w+$/, '')] = img; done(); };
      img.onerror = done; // manca: va bene, si usa il disegno procedurale
      img.src = 'assets/' + name + (/\.\w+$/.test(name) ? '' : '.png');
    });
  }

  // Poche millisecondi: non blocca l'avvio se la cartella è vuota o si apre da file://
  DS.Assets = {
    ready: Promise.race([
      Promise.all(FILES.map(loadOne)),
      new Promise((r) => setTimeout(r, 1500)),
    ]),
    get: (n) => images[n] || null,
  };

  /* Piccolo generatore pseudo-casuale con seme (per forme ripetibili). */
  DS.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* Texture "a facce" (cellule di Voronoi che si ripetono senza giunture):
     serve per le crepe del ghiaccio, la sabbia increspata e le fessure di lava. */
  DS.makeFacets = function (o, seed) {
    const S = o.size;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d');
    const img = x.createImageData(S, S);
    const r = DS.rng(seed);
    const pts = [], tone = [];
    for (let i = 0; i < o.cells; i++) { pts.push([r() * S, r() * S]); tone.push(r()); }
    const edgeW = S * 0.016;
    const half = S / 2;
    for (let py = 0; py < S; py++) {
      for (let px = 0; px < S; px++) {
        let d1 = 1e9, d2 = 1e9, k = 0;
        for (let i = 0; i < pts.length; i++) {
          let dx = Math.abs(px - pts[i][0]); if (dx > half) dx = S - dx;
          let dy = Math.abs(py - pts[i][1]); if (dy > half) dy = S - dy;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < d1) { d2 = d1; d1 = d; k = i; } else if (d < d2) d2 = d;
        }
        const e = Math.max(0, 1 - (d2 - d1) / edgeW);
        const ea = e * e * o.edgeA;
        const ca = tone[k] * o.cellA * (1 - e);
        const a = ea + ca * (1 - ea);
        const col = ea > ca ? o.edge : o.cellRGB;
        const i4 = (py * S + px) * 4;
        img.data[i4] = col[0]; img.data[i4 + 1] = col[1]; img.data[i4 + 2] = col[2];
        img.data[i4 + 3] = Math.min(255, a * 255);
      }
    }
    x.putImageData(img, 0, 0);
    return c;
  };
})();
