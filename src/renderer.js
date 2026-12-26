/* DiggerSurf — rendering: cielo, parallasse a 3 livelli, mezzo (acqua/sabbia/lava) con
   superficie ondulata, caustiche a facce, raggi di luce, creature con contorno cel-shading,
   luci di bordo, scie, particelle, vignetta. Se in assets/ c'è uno sprite viene usato quello. */
(function () {
  const DS = (window.DS = window.DS || {});
  const TAU = Math.PI * 2;
  const OL = '#1c1530';
  const PERIOD = 3600;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  function shade(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (a >= 0) { r += (255 - r) * a; g += (255 - g) * a; b += (255 - b) * a; }
    else { r *= 1 + a; g *= 1 + a; b *= 1 + a; }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }
  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ---------------------------------------------------------------- cache per mondo */
  const cache = {};
  function shapes(seed, o) {
    const r = DS.rng(seed), a = [];
    for (let i = 0; i < o.n; i++) a.push({ x: (i + r() * 0.7) * PERIOD / o.n, h: lerp(o.h[0], o.h[1], r()), w: lerp(o.w[0], o.w[1], r()), v: r(), v2: r() });
    return a;
  }
  function makeGrain(w, seed) {
    if (!w.grain) return null;
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'), r = DS.rng(seed + 9);
    for (let i = 0; i < 2600; i++) {
      const light = r() < 0.5;
      x.fillStyle = light ? 'rgba(255,244,214,' + (0.1 + r() * 0.22) + ')' : 'rgba(90,40,10,' + (0.08 + r() * 0.2) + ')';
      const sz = 1 + (r() * 2.2 | 0);
      x.fillRect((r() * 256) | 0, (r() * 256) | 0, sz, sz);
    }
    // onde di sabbia: sottili linee curve
    x.strokeStyle = 'rgba(255,240,200,0.16)'; x.lineWidth = 1.4;
    for (let k = 0; k < 7; k++) { x.beginPath(); const y0 = k * 38 + 10; x.moveTo(0, y0); for (let px = 0; px <= 256; px += 16) x.lineTo(px, y0 + Math.sin(px / 256 * Math.PI * 2 + k) * 5); x.stroke(); }
    return c;
  }
  function worldCache(w, ctx) {
    let c = cache[w.id];
    if (c) return c;
    const seed = w.id.charCodeAt(0) * 977 + w.id.length * 31;
    const t1 = DS.makeFacets(w.tex, seed);
    const t2 = DS.makeFacets(Object.assign({}, w.tex, { cells: Math.round(w.tex.cells * 1.7), size: w.tex.size + 56, edgeA: w.tex.edgeA * 0.7 }), seed + 5);
    c = cache[w.id] = {
      t1, t2, p1: ctx.createPattern(t1, 'repeat'), p2: ctx.createPattern(t2, 'repeat'),
      grain: makeGrain(w, seed), 
      far: shapes(seed + 1, w.far), mid: shapes(seed + 2, w.mid),
      uf: shapes(seed + 3, w.underFar), un: shapes(seed + 4, w.underNear),
    };
    return c;
  }

  /* ---------------------------------------------------------------- forme del paesaggio */
  function gradV(ctx, y0, y1, c0, c1) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    return g;
  }

  function iceberg(ctx, sx, by, s, o) {
    const w = s.w, h = s.h, px = lerp(-0.12, 0.16, s.v);
    const pts = [[-0.5, 0], [-0.34, -0.42], [-0.2, -0.5], [px - 0.05, -0.86], [px, -1], [px + 0.07, -0.72], [px + 0.2, -0.8], [0.32, -0.46], [0.5, 0]];
    ctx.beginPath();
    ctx.moveTo(sx + pts[0][0] * w, by + 50);
    pts.forEach((p) => ctx.lineTo(sx + p[0] * w, by + p[1] * h));
    ctx.lineTo(sx + 0.5 * w, by + 50);
    ctx.closePath();
    ctx.fillStyle = gradV(ctx, by - h, by, o.c1, o.c2);
    ctx.fill();
    // faccia in luce (sinistra) e in ombra (destra)
    ctx.save(); ctx.clip();
    ctx.beginPath();
    ctx.moveTo(sx - w, by + 60); ctx.lineTo(sx - w, by - h);
    ctx.lineTo(sx + px * w, by - h); ctx.lineTo(sx + px * w + w * 0.06, by + 60);
    ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx + px * w + w * 0.06, by + 60); ctx.lineTo(sx + px * w, by - h);
    ctx.lineTo(sx + w, by - h); ctx.lineTo(sx + w, by + 60);
    ctx.closePath(); ctx.fillStyle = 'rgba(70,120,170,0.16)'; ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(sx + pts[0][0] * w, by);
    for (let i = 1; i < 5; i++) ctx.lineTo(sx + pts[i][0] * w, by + pts[i][1] * h);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
  }

  function dune(ctx, sx, by, s, o) {
    const w = s.w, h = s.h, pk = (s.v - 0.5) * 0.25 * w;
    ctx.beginPath();
    ctx.moveTo(sx - w / 2, by + 70); ctx.lineTo(sx - w / 2, by);
    ctx.bezierCurveTo(sx - w * 0.25, by - h * 0.12, sx - w * 0.12 + pk, by - h, sx + pk, by - h);
    ctx.bezierCurveTo(sx + w * 0.16 + pk, by - h * 0.96, sx + w * 0.3, by - h * 0.12, sx + w / 2, by);
    ctx.lineTo(sx + w / 2, by + 70); ctx.closePath();
    ctx.fillStyle = gradV(ctx, by - h, by + 20, o.c1, o.c2); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.beginPath(); ctx.moveTo(sx + pk, by - h); ctx.lineTo(sx + w, by - h * 0.2); ctx.lineTo(sx + w, by + 80); ctx.lineTo(sx + pk - w * 0.04, by + 80);
    ctx.closePath(); ctx.fillStyle = 'rgba(130,60,30,0.2)'; ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(sx - w / 2, by);
    ctx.bezierCurveTo(sx - w * 0.25, by - h * 0.12, sx - w * 0.12 + pk, by - h, sx + pk, by - h);
    ctx.strokeStyle = 'rgba(255,245,215,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  }

  function volcano(ctx, sx, by, s, o, t) {
    const w = s.w, h = s.h, tw = w * 0.13;
    ctx.beginPath();
    ctx.moveTo(sx - w / 2, by + 60);
    ctx.lineTo(sx - w / 2, by);
    ctx.quadraticCurveTo(sx - w * 0.2, by - h * 0.35, sx - tw, by - h);
    ctx.lineTo(sx + tw, by - h);
    ctx.quadraticCurveTo(sx + w * 0.2, by - h * 0.35, sx + w / 2, by);
    ctx.lineTo(sx + w / 2, by + 60); ctx.closePath();
    ctx.fillStyle = gradV(ctx, by - h, by, o.c1, o.c2); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(255,150,80,0.12)';
    ctx.beginPath(); ctx.moveTo(sx - w / 2, by); ctx.lineTo(sx - tw, by - h); ctx.lineTo(sx - tw * 0.2, by - h); ctx.lineTo(sx - w * 0.2, by); ctx.fill();
    ctx.restore();
    // colate di lava e bagliore del cratere
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,120,40,0.55)'; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(sx + i * tw * 0.8, by - h + 6);
      ctx.quadraticCurveTo(sx + i * tw * 2.2 + Math.sin(s.v * 9 + i) * 14, by - h * 0.6, sx + i * tw * 3.6, by - h * 0.28); ctx.stroke();
    }
    const g = ctx.createRadialGradient(sx, by - h, 2, sx, by - h, w * 0.45);
    g.addColorStop(0, 'rgba(255,170,70,0.85)'); g.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - w * 0.5, by - h - w * 0.45, w, w * 0.9);
    ctx.restore();
    // fumo
    for (let i = 0; i < 4; i++) {
      const k = ((t * 0.12 + i * 0.25 + s.v) % 1);
      ctx.fillStyle = 'rgba(70,40,50,' + (0.4 * (1 - k)) + ')';
      ctx.beginPath(); ctx.ellipse(sx + Math.sin(k * 5 + i) * 24 + k * 40, by - h - k * 170, 26 + k * 56, 18 + k * 34, 0, 0, TAU); ctx.fill();
    }
  }

  function rocks(ctx, sx, fy, s, col) {
    const w = s.w, h = s.h, px = lerp(-0.1, 0.12, s.v);
    const pts = [[-0.5, 0], [-0.3, -0.5], [-0.14, -0.62], [px - 0.04, -0.9], [px, -1], [px + 0.07, -0.66], [px + 0.2, -0.78], [0.34, -0.38], [0.5, 0]];
    ctx.beginPath(); ctx.moveTo(sx + pts[0][0] * w, fy + 60);
    pts.forEach((p) => ctx.lineTo(sx + p[0] * w, fy + p[1] * h));
    ctx.lineTo(sx + 0.5 * w, fy + 60); ctx.closePath();
    ctx.fillStyle = gradV(ctx, fy - h, fy, shade(col, 0.12), col); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.beginPath(); ctx.moveTo(sx + px * w + w * 0.03, fy + 60); ctx.lineTo(sx + px * w, fy - h); ctx.lineTo(sx + w, fy - h); ctx.lineTo(sx + w, fy + 60);
    ctx.closePath(); ctx.fillStyle = 'rgba(0,10,30,0.28)'; ctx.fill();
    ctx.restore();
  }
  function mounds(ctx, sx, fy, s, col) {
    const w = s.w, h = s.h;
    ctx.beginPath(); ctx.moveTo(sx - w / 2, fy + 60); ctx.lineTo(sx - w / 2, fy);
    ctx.bezierCurveTo(sx - w * 0.2, fy - h * 0.2, sx - w * 0.15, fy - h, sx, fy - h);
    ctx.bezierCurveTo(sx + w * 0.18, fy - h * 0.98, sx + w * 0.25, fy - h * 0.15, sx + w / 2, fy);
    ctx.lineTo(sx + w / 2, fy + 60); ctx.closePath();
    ctx.fillStyle = gradV(ctx, fy - h, fy, shade(col, 0.12), col); ctx.fill();
  }
  function spires(ctx, sx, fy, s, col, t, glowRGB) {
    const w = s.w, h = s.h;
    ctx.beginPath(); ctx.moveTo(sx - w / 2, fy + 60); ctx.lineTo(sx - w * 0.42, fy);
    ctx.lineTo(sx - w * 0.14, fy - h * 0.7); ctx.lineTo(sx + (s.v - 0.5) * w * 0.1, fy - h);
    ctx.lineTo(sx + w * 0.18, fy - h * 0.55); ctx.lineTo(sx + w * 0.42, fy); ctx.lineTo(sx + w / 2, fy + 60); ctx.closePath();
    ctx.fillStyle = gradV(ctx, fy - h, fy, shade(col, 0.1), col); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(' + (glowRGB || '255,120,40') + ',' + (0.25 + 0.15 * Math.sin(t * 2 + s.v * 9)) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx - w * 0.05, fy - h * 0.1); ctx.lineTo(sx + w * 0.02, fy - h * 0.45); ctx.lineTo(sx - w * 0.04, fy - h * 0.8); ctx.stroke();
    ctx.restore();
  }

  function trees(ctx, sx, by, s, o) {            // chiome di alberi (pini) in fila
    const w = s.w, h = s.h, n = 3 + Math.floor(s.v * 3);
    for (let i = 0; i < n; i++) {
      const x = sx + (i - (n - 1) / 2) * w * 0.34, hh = h * (0.65 + 0.35 * ((s.v * 7 + i * 0.37) % 1)), ww = w * 0.36;
      ctx.beginPath(); ctx.moveTo(x - ww / 2, by + 40);
      for (let k = 0; k < 4; k++) { const y0 = by - hh * (k / 4), y1 = by - hh * ((k + 1) / 4), half = ww * 0.5 * (1 - k * 0.2); ctx.lineTo(x - half, y0); ctx.lineTo(x - half * 0.55, y0); ctx.lineTo(x, y1 - hh * 0.04); ctx.lineTo(x + half * 0.55, y0); ctx.lineTo(x + half, y0); }
      ctx.lineTo(x + ww / 2, by + 40); ctx.closePath();
      ctx.fillStyle = gradV(ctx, by - hh, by, o.c1, o.c2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  function clouds(ctx, sx, by, s, o) {            // banchi di nuvole morbide
    const w = s.w, h = s.h;
    ctx.fillStyle = gradV(ctx, by - h, by + 10, o.c1, o.c2);
    ctx.beginPath(); ctx.moveTo(sx - w / 2, by + 30);
    ctx.bezierCurveTo(sx - w * 0.55, by - h * 0.3, sx - w * 0.3, by - h * 0.55, sx - w * 0.2, by - h * 0.4);
    ctx.bezierCurveTo(sx - w * 0.15, by - h * 1.1, sx + w * 0.15, by - h * 1.05, sx + w * 0.2, by - h * 0.5);
    ctx.bezierCurveTo(sx + w * 0.38, by - h * 0.7, sx + w * 0.58, by - h * 0.2, sx + w / 2, by + 30);
    ctx.closePath(); ctx.fill();
  }
  function layerAbove(ctx, list, o, f, by, cam, VW, t) {
    const k0 = Math.floor((cam.x * f - VW / 2 - 700) / PERIOD), k1 = Math.floor((cam.x * f + VW / 2 + 700) / PERIOD);
    for (let k = k0; k <= k1; k++) for (const s of list) {
      const sx = k * PERIOD + s.x - cam.x * f + VW / 2;
      if (sx + s.w < -60 || sx - s.w > VW + 60) continue;
      if (o.kind === 'iceberg') iceberg(ctx, sx, by, s, o);
      else if (o.kind === 'dune') dune(ctx, sx, by, s, o);
      else if (o.kind === 'trees') trees(ctx, sx, by, s, o);
      else if (o.kind === 'clouds') clouds(ctx, sx, by, s, o);
      else volcano(ctx, sx, by, s, o, t);
    }
  }
  function layerUnder(ctx, list, o, f, fy, cam, VW, t, alpha) {
    const k0 = Math.floor((cam.x * f - VW / 2 - 700) / PERIOD), k1 = Math.floor((cam.x * f + VW / 2 + 700) / PERIOD);
    ctx.globalAlpha = alpha;
    for (let k = k0; k <= k1; k++) for (const s of list) {
      const sx = k * PERIOD + s.x - cam.x * f + VW / 2;
      if (sx + s.w < -60 || sx - s.w > VW + 60) continue;
      if (o.kind === 'rocks') rocks(ctx, sx, fy, s, o.col);
      else if (o.kind === 'mounds') mounds(ctx, sx, fy, s, o.col);
      else spires(ctx, sx, fy, s, o.col, t, o.glow);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------------------------------------------------------------- creature */
  function fs(c, fill, lw) {
    c.fillStyle = fill; c.fill();
    c.lineWidth = lw || 3; c.strokeStyle = OL; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
  }
  function ell(c, x, y, rx, ry, rot) { c.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot || 0, 0, TAU); }
  function lg(c, x0, y0, x1, y1, stops) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  }
  function eye(c, x, y, r, angry) {
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#fff'; c.fill();
    c.lineWidth = 2.2; c.strokeStyle = OL; c.stroke();
    c.beginPath(); c.arc(x + r * 0.28, y + r * 0.1, r * 0.55, 0, TAU); c.fillStyle = OL; c.fill();
    c.beginPath(); c.arc(x + r * 0.42, y - r * 0.18, r * 0.2, 0, TAU); c.fillStyle = '#fff'; c.fill();
    if (angry) {
      c.beginPath(); c.moveTo(x - r * 1.1, y - r * 1.5); c.lineTo(x + r * 1.1, y - r * 0.6);
      c.lineWidth = 3.2; c.strokeStyle = OL; c.stroke();
    }
  }
  function glow(c, x, y, r, col, a) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
  }

  /* --- Gelo: velocista blu con aculei all'indietro, pinne turbo e sguardo spavaldo (personaggio originale) --- */
  const BLUE = ['#9bc9ff', '#3a86ff', '#1f4fc8'], QUILL = '#1d48b8', TURBO = '#ff8f3a', CREAM = '#ffe7c4';
  function quills(c, list) {
    for (const q of list) {
      c.beginPath(); c.moveTo(q[0] - q[4], q[1]);
      c.quadraticCurveTo(q[0] - 2, q[1] - 6, q[2], q[3]);
      c.quadraticCurveTo(q[0] + q[4] * 0.3, q[1] - 2, q[0] + q[4], q[1] + 2); c.closePath(); fs(c, QUILL, 2.8);
    }
  }
  function smugEye(c, x, y, r, lidCol) {
    c.beginPath(); c.ellipse(x, y, r * 0.95, r * 1.2, 0, 0, TAU); c.fillStyle = '#fff'; c.fill();
    c.save(); c.beginPath(); c.ellipse(x, y, r * 0.95, r * 1.2, 0, 0, TAU); c.clip();
    c.beginPath(); c.arc(x + r * 0.3, y + r * 0.2, r * 0.62, 0, TAU); c.fillStyle = '#1fb36a'; c.fill();
    c.beginPath(); c.arc(x + r * 0.38, y + r * 0.22, r * 0.32, 0, TAU); c.fillStyle = OL; c.fill();
    c.beginPath(); c.arc(x + r * 0.52, y - r * 0.05, r * 0.16, 0, TAU); c.fillStyle = '#fff'; c.fill();
    c.beginPath(); c.moveTo(x - r * 1.2, y - r * 0.05); c.lineTo(x + r * 1.2, y - r * 0.6); c.lineTo(x + r * 1.2, y - r * 1.6); c.lineTo(x - r * 1.2, y - r * 1.6); c.closePath();
    c.fillStyle = lidCol; c.fill(); c.restore();
    c.beginPath(); c.moveTo(x - r * 1.0, y - r * 0.05); c.lineTo(x + r * 1.0, y - r * 0.6); c.lineWidth = 2.6; c.strokeStyle = OL; c.stroke();
    c.beginPath(); c.ellipse(x, y, r * 0.95, r * 1.2, 0, 0, TAU); c.lineWidth = 2.2; c.strokeStyle = OL; c.stroke();
    // sopracciglio alzato: faccia da furbetto
    c.beginPath(); c.moveTo(x - r * 1.0, y - r * 1.7); c.quadraticCurveTo(x + r * 0.1, y - r * 2.45, x + r * 1.3, y - r * 1.5);
    c.lineWidth = 3.6; c.lineCap = 'round'; c.strokeStyle = OL; c.stroke();
  }

  /* --- equipaggiamento: più nemici sconfiggi, più Gelo si corazza --- */
  const GEAR = {
    fish: { hx: 12, hy: -12, hr: 11, rx: 34, ry: 19, bw: 20, by: 4 },
    mole: { hx: 13, hy: -13, hr: 11, rx: 32, ry: 23, bw: 22, by: 6 },
    bird: { hx: 10, hy: -11, hr: 10, rx: 26, ry: 21, bw: 17, by: 5 },
    dragon: { hx: 26, hy: -8, hr: 8, rx: 32, ry: 11, bw: 13, by: -3 },
  };
  function gear(c, lvl, form, sh) {
    if (!lvl || lvl < 2) return;
    const g = GEAR[form], gold = lvl >= 5;
    const st = gold ? ['#fff1a8', '#ffd34f', '#c8901a'] : ['#eef3fa', '#b9c6d8', '#7f8fa6'];
    const dmg = clamp(3 - (sh || 0), 0, 3);            // 0 integra, 1 graffiata, 2 incrinata
    if (lvl >= 3 && sh > 0) {                          // armatura sul petto: si rovina a ogni parata
      c.save(); c.beginPath(); ell(c, 0, 0, g.rx - 1, g.ry - 1); c.clip();
      c.beginPath(); c.moveTo(-g.bw, -1); c.quadraticCurveTo(0, -7, g.bw, -1); c.lineTo(g.bw * 0.85, g.by + 15); c.quadraticCurveTo(0, g.by + 22, -g.bw * 0.85, g.by + 15); c.closePath();
      fs(c, lg(c, 0, -4, 0, g.by + 18, st), 2.8);
      c.strokeStyle = 'rgba(40,50,70,0.55)'; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(-g.bw * 0.7, 6); c.quadraticCurveTo(0, 2, g.bw * 0.7, 6); c.moveTo(-g.bw * 0.6, 12); c.quadraticCurveTo(0, 8, g.bw * 0.6, 12); c.stroke();
      c.fillStyle = shade(st[1], 0.5);
      for (const x of [-g.bw * 0.6, 0, g.bw * 0.6]) { c.beginPath(); c.arc(x, 1, 1.9, 0, TAU); c.fill(); }
      if (dmg >= 1) {                                  // graffi e ammaccatura
        c.fillStyle = 'rgba(70,50,40,0.28)'; c.beginPath(); c.arc(-g.bw * 0.3, g.by + 6, 6, 0, TAU); c.fill();
        c.strokeStyle = OL; c.lineWidth = 1.8; c.beginPath(); c.moveTo(-g.bw * 0.1, 0); c.lineTo(g.bw * 0.1, 7); c.lineTo(-g.bw * 0.05, 11);
        c.moveTo(g.bw * 0.45, 3); c.lineTo(g.bw * 0.3, 9); c.stroke();
      }
      if (dmg >= 2) {                                  // incrinata e con un pezzo mancante
        c.strokeStyle = OL; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-g.bw * 0.7, 2); c.lineTo(-g.bw * 0.3, 8); c.lineTo(-g.bw * 0.5, 14); c.moveTo(g.bw * 0.2, 12); c.lineTo(g.bw * 0.5, 7); c.lineTo(g.bw * 0.7, 14); c.stroke();
        c.fillStyle = 'rgba(40,20,20,0.75)'; c.beginPath(); c.moveTo(g.bw * 0.45, g.by + 8); c.lineTo(g.bw * 0.85, g.by + 12); c.lineTo(g.bw * 0.6, g.by + 18); c.closePath(); c.fill();
      }
      c.restore();
      if (lvl >= 4 && dmg < 2) for (const sd of [-1, 1]) {        // spallacci con spuntoni (saltano via quando l'armatura è incrinata)
        c.beginPath(); c.moveTo(sd * g.bw * 0.75, -3); c.lineTo(sd * g.bw * 1.0 + sd * 3, -13); c.lineTo(sd * g.bw * 0.45, -6); c.closePath(); fs(c, st[1], 2.4);
      }
    }
    const n = lvl >= 4 ? 5 : 3, sl = lvl >= 4 ? 14 : 9;     // elmo con spuntoni
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1.14 + (0.72 * i) / (n - 1)), ca = Math.cos(a), sa = Math.sin(a);
      const bx = g.hx + ca * g.hr, by = g.hy + sa * g.hr, tx = g.hx + ca * (g.hr + sl), ty = g.hy + sa * (g.hr + sl);
      c.beginPath(); c.moveTo(bx - sa * 3.4, by + ca * 3.4); c.lineTo(tx, ty); c.lineTo(bx + sa * 3.4, by - ca * 3.4); c.closePath(); fs(c, st[1], 2.4);
    }
    c.beginPath(); c.arc(g.hx, g.hy, g.hr, Math.PI * 0.98, TAU * 1.0 + 0.02); c.closePath();
    fs(c, lg(c, g.hx, g.hy - g.hr, g.hx, g.hy, st), 3);
    c.beginPath(); c.arc(g.hx, g.hy, g.hr - 3.4, Math.PI * 1.2, Math.PI * 1.55); c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; c.stroke();
    if (gold) for (const sd of [-1, 1]) {              // corna d'oro
      c.beginPath(); c.moveTo(g.hx + sd * (g.hr - 1), g.hy - 3); c.quadraticCurveTo(g.hx + sd * (g.hr + 10), g.hy - 12, g.hx + sd * (g.hr + 4), g.hy - 26);
      c.quadraticCurveTo(g.hx + sd * (g.hr + 2), g.hy - 14, g.hx + sd * (g.hr - 6), g.hy - 6); c.closePath(); fs(c, '#ffd34f', 2.6);
    }
  }
  /* --- equipaggiamento condiviso da tutte le forme di Gelo --- */
  function gearPal(lvl) { return lvl >= 5 ? ['#fff1a8', '#e8b83a', '#8a5e12'] : ['#f2f6fc', '#a9b8cc', '#56657c']; }
  function armorSet(c, body, lvl, sh, A) {                  // lamelle sovrapposte: si graffiano, si incrinano, saltano
    if (lvl < 3 || !(sh > 0)) return;
    const dmg = clamp(3 - sh, 0, 3), st = gearPal(lvl);
    c.save(); body(); c.clip();
    for (let i = 0; i < 3; i++) {
      if (dmg >= 2 && i === 1) continue;
      const x = A.x + i * 8;
      c.beginPath(); c.moveTo(x, -26); c.quadraticCurveTo(x - 5, 0, x, 26); c.lineTo(x + 14, 26); c.quadraticCurveTo(x + 9, 0, x + 14, -26); c.closePath();
      fs(c, lg(c, x, 0, x + 14, 0, [st[2], st[1], st[0], st[1]]), 2.6);
      c.beginPath(); c.moveTo(x + 2, -20); c.quadraticCurveTo(x - 2, 0, x + 2, 20); c.lineWidth = 1.4; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.stroke();
      c.beginPath(); c.arc(x + 9, -10, 1.5, 0, TAU); c.arc(x + 9, 10, 1.5, 0, TAU); c.fillStyle = st[2]; c.fill();
    }
    if (dmg >= 1) { c.strokeStyle = OL; c.lineWidth = 1.8; c.beginPath(); c.moveTo(A.x + 10, -12); c.lineTo(A.x + 14, -4); c.lineTo(A.x + 11, 2); c.moveTo(A.x + 28, 6); c.lineTo(A.x + 24, 12); c.stroke(); }
    if (dmg >= 2) { c.strokeStyle = OL; c.lineWidth = 2.2; c.beginPath(); c.moveTo(A.x + 4, -14); c.lineTo(A.x + 8, 0); c.lineTo(A.x + 3, 12); c.stroke(); }
    c.restore();
    if (lvl >= 4 && dmg < 2) { c.beginPath(); c.moveTo(A.sx, A.sy); c.lineTo(A.sx - 10, A.sy - 19); c.lineTo(A.sx + 8, A.sy - 4); c.closePath(); fs(c, st[1], 2.4); }
  }
  function helmetSet(c, lvl, H) {                           // elmo con spuntoni (e corna d'oro al livello 5)
    if (lvl < 2) return;
    const st = gearPal(lvl), big = lvl >= 4, gold = lvl >= 5, sl = big ? 15 : 9;
    H.sp.forEach((s, i) => {
      if (!big && i % 2) return;
      const L = Math.hypot(s[2], s[3]), dx = s[2] / L, dy = s[3] / L;
      c.beginPath(); c.moveTo(s[0] - dy * 3.4, s[1] + dx * 3.4 + 1); c.lineTo(s[0] + dx * sl, s[1] + dy * sl); c.lineTo(s[0] + dy * 3.4, s[1] - dx * 3.4 + 1); c.closePath(); fs(c, st[1], 2.2);
    });
    if (gold) for (const h of H.horns) { c.beginPath(); c.moveTo(h[0], h[1]); c.quadraticCurveTo(h[2], h[3], h[4], h[5]); c.quadraticCurveTo(h[2] + 8, h[3] + 4, h[0] + 7, h[1] + 1); c.closePath(); fs(c, '#ffd34f', 2.4); }
    c.beginPath(); H.dome(); c.closePath(); fs(c, lg(c, 0, H.sp[2][1] - 4, 0, H.sp[2][1] + 14, st), 3);
    c.beginPath(); c.moveTo(H.hl[0], H.hl[1]); c.quadraticCurveTo(H.hl[2], H.hl[3], H.hl[4], H.hl[5]); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.stroke();
    c.beginPath(); c.moveTo(H.nose[0], H.nose[1]); c.lineTo(H.nose[2], H.nose[3]); c.lineTo(H.nose[4], H.nose[5]); c.closePath(); fs(c, st[1], 2);
  }


  /* --- aspetto personalizzabile di Gelo: colori e genere --- */
  const LOOKS = {
    bodies: [['Blu', '#143a9e', '#2a6ae0', '#5aaaff', '#cfe6ff'], ['Rosso', '#8a1a2a', '#d8384a', '#ff7a88', '#ffd6da'], ['Verde', '#0e6a3a', '#27ad5e', '#6be29a', '#d2ffe4'], ['Viola', '#4a1a8a', '#8a48e0', '#b88aff', '#ecdcff'],
      ['Oro', '#8a5a0a', '#d89a1a', '#ffd04a', '#fff0b8'], ['Rosa', '#a01a6a', '#e0449a', '#ff8ac8', '#ffdcee'], ['Ciano', '#0a5a7a', '#1a9ac8', '#5ad8f0', '#d2f6ff'], ['Grafite', '#12141c', '#2e3446', '#5a647c', '#c8d0e0']],
    accents: [['Arancio', '#e8761f', '#ff9a2a', '#ffd877', '255,150,40'], ['Ciano', '#0a9ab0', '#2ad8f0', '#b8f6ff', '40,216,240'], ['Giallo', '#d8a010', '#ffd23a', '#fff0a0', '255,210,58'], ['Rosa', '#c8287a', '#ff5aa8', '#ffc0e0', '255,90,168'],
      ['Bianco', '#9aa4b8', '#e8eef6', '#ffffff', '232,238,246'], ['Rosso', '#b81a1a', '#ff4a3a', '#ffb0a0', '255,74,58']],
    eyes: [['Verde', '#0d8a4a', '#39e08a', '#c8ffa8'], ['Ambra', '#8a4a0a', '#e89a2a', '#ffe0a0'], ['Azzurro', '#0a4a9a', '#3a9aff', '#c0e4ff'], ['Viola', '#4a1a8a', '#a05aff', '#e4c8ff']],
  };
  const L = { b0: '', b1: '', b2: '', b3: '', a0: '', a1: '', a2: '', stripe: '', e0: '', e1: '', e2: '', gender: 'x' };
  function setLook(k) {
    k = k || {};
    const b = LOOKS.bodies[k.body] || LOOKS.bodies[0], a = LOOKS.accents[k.acc] || LOOKS.accents[0], e = LOOKS.eyes[k.eye] || LOOKS.eyes[0];
    L.b0 = b[1]; L.b1 = b[2]; L.b2 = b[3]; L.b3 = b[4]; L.a0 = a[1]; L.a1 = a[2]; L.a2 = a[3]; L.stripe = 'rgba(' + a[4] + ',0.9)';
    L.e0 = e[1]; L.e1 = e[2]; L.e2 = e[3]; L.gender = k.gender || 'x';
    L.bi = LOOKS.bodies[k.body] ? k.body : 0; L.ai = LOOKS.accents[k.acc] ? k.acc : 0; L.ei = LOOKS.eyes[k.eye] ? k.eye : 0;
  }
  setLook({});
  function lashes(c, x, y, r) {                      // ciglia lunghe (Lei)
    if (L.gender !== 'f') return;
    c.lineWidth = 2.2; c.lineCap = 'round'; c.strokeStyle = OL;
    for (const a of [-1.15, -0.8, -0.45]) { c.beginPath(); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6) - 1); c.stroke(); }
  }
  function genderBody(c, bx, by, px, py) {           // fiocco (Lei) o pittura di guerra (Lui)
    if (L.gender === 'f') {
      c.save(); c.translate(bx, by);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-10, -9, -13, 0); c.quadraticCurveTo(-10, 9, 0, 0); fs(c, L.a1, 2.2);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(10, -9, 13, 0); c.quadraticCurveTo(10, 9, 0, 0); fs(c, L.a1, 2.2);
      c.beginPath(); c.arc(0, 0, 3.2, 0, TAU); fs(c, L.a2, 1.8); c.restore();
      c.beginPath(); c.ellipse(px, py + 2, 4.4, 2.6, 0, 0, TAU); c.fillStyle = 'rgba(255,110,150,0.45)'; c.fill();
    } else if (L.gender === 'm') {
      c.lineCap = 'round'; c.lineWidth = 2.6; c.strokeStyle = L.a1; c.beginPath(); c.moveTo(px, py - 3); c.lineTo(px - 5, py + 4); c.moveTo(px + 5, py - 3); c.lineTo(px, py + 4); c.stroke();
    }
  }


  /* --- sprite professionali (fogli 4x3 generati a parte): se ci sono, sostituiscono il disegno procedurale --- */
  // fogli: assets/player/gelo_<forma>_<f|m>.png · pose: 0 planata, 1 ala su, 2 ala giù, 3 crociera, 4 scatto, 5 scatto+grido,
  //        6 colpito, 7 ko, 8 energia, 9 furioso, 10 canta, 11 tuffo
  // pose per forma: cicli di nuoto/volo/scavo, scatto, attacco, tuffo
  const POSES = {
    fish:   { move: [0, 2], idle: [0], boost: [4, 5], dive: [5], hy: 0.44, hr: 0.16 },
    mole:   { move: [2, 1], idle: [0], boost: [4, 5], dive: [5], hy: 0.36, hr: 0.17 },
    bird:   { move: [1, 0, 2, 0], idle: [1, 0, 2, 0], boost: [4, 5], dive: [11], hy: 0.30, hr: 0.16 },
    dragon: { move: [0, 1, 2, 1], idle: [0, 1], boost: [4, 5], dive: [2], hy: 0.28, hr: 0.14 },
  };
  const UPRIGHT = { 6: 1, 8: 1, 9: 1, 10: 1 };
  // Animazione fluida: i frame non scattano ma si fondono l'uno nell'altro; ogni posa è centrata sul proprio ingombro
  // (così il corpo non "salta" tra un disegno e l'altro) e sopra c'è un'ondulazione continua del corpo.
  function anchors(key, fr, cw, ch, u, po) {
    const bb = DS.SPR && DS.SPR[key] && DS.SPR[key][fr];
    if (!bb) return null;
    const kk = cw / 400, l = bb[0] * kk, tp = bb[1] * kk, r = bb[2] * kk, bt = bb[3] * kk, w = r - l, h = bt - tp, up = UPRIGHT[fr];
    const ox = (cw / 2 - (l + r) / 2) * u * 0.85, oy = (ch / 2 - (tp + bt) / 2) * u * 0.6;
    return {
      ox, oy,
      hx: ((up ? l + w * 0.58 : bb[4] * kk) - cw / 2) * u + ox, hy: ((up ? tp + h * 0.27 : bb[5] * kk) - ch / 2) * u + oy, hs: Math.max(w, h) * po.hr * u / 13,
      bx: ((l + w * 0.48) - cw / 2) * u + ox, by: ((tp + h * 0.56) - ch / 2) * u + oy,
    };
  }
  const sm = (x) => x * x * (3 - 2 * x);
  const WLEFT = { abisso_barge: 1, dune_skiff: 1, dune_raider: 1 };       // sprite per mondo che guardano a sinistra (gli altri guardano a destra)
  const PROJ = { abisso: { arrow: 0, bullet: 0, ball: 2 }, dune: { arrow: 0, bullet: 0, ball: 1 }, vulcano: { arrow: 0, bullet: 0, ball: 1 }, foresta: { arrow: 0, bullet: 0, ball: 2 }, cristalli: { arrow: 0, bullet: 2, ball: 0 }, cielo: { arrow: 1, bullet: 1, ball: 0 }, nucleo: { arrow: 0, bullet: 0, ball: 1 } };
  const SUPSEQ = { fish: [2, 5, 6, 5], mole: [1, 2, 3, 4, 5, 6], bird: [1, 2, 3, 5, 6, 2], dragon: [1, 2, 3, 5, 6, 2] };   // pose "pulite" dei fogli super (le pose 1,3,7,9 hanno parti scure)
  // Colori scelti in "Personalizza" applicati agli sprite: il corpo, gli accenti (arancio) e gli occhi (verde) vengono ruotati di tinta
  const BODYHUE = { fish_m: 215, fish_f: 215, mole_m: 215, mole_f: 215, bird_m: 215, bird_f: 335, dragon_m: 215, dragon_f: 215 };
  const hexHSL = (hx) => { const r = parseInt(hx.slice(1, 3), 16) / 255, g = parseInt(hx.slice(3, 5), 16) / 255, b = parseInt(hx.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, sa = 0; if (d) { sa = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, sa, l]; };
  function hslRGB(h, sa, l) { const c = (1 - Math.abs(2 * l - 1)) * sa, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2; let r = 0, g = 0, b = 0; if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; } return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; }
  const TINTS = {};
  function tinted(name, img) {
    const base = name.replace(/^gelo_/, '').replace(/_(run|super)$/, '');
    if (!(base in BODYHUE) || (!L.bi && !L.ai && !L.ei)) return img;
    const key = name + '|' + L.bi + L.ai + L.ei; if (TINTS[key]) return TINTS[key];
    let cv, x, id;
    try {                                                                    // aprendo il file da disco (file://) il browser blocca la lettura dei pixel: in quel caso resta lo sprite originale
      cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; x = cv.getContext('2d'); x.drawImage(img, 0, 0);
      id = x.getImageData(0, 0, cv.width, cv.height);
    } catch (err) { return (TINTS[key] = img); }
    const d = id.data;
    const bt = hexHSL(LOOKS.bodies[L.bi][2]), at = hexHSL(LOOKS.accents[L.ai][2]), et = hexHSL(LOOKS.eyes[L.ei][2]), bh = BODYHUE[base];
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 8) continue;
      const [h, sa, l] = hexRGBtoHSL(d[i], d[i + 1], d[i + 2]);
      if (sa < 0.18 || l > 0.93 || l < 0.08) continue;
      // rotazione di tinta morbida (peso continuo): niente macchie ai bordi tra zone ricolorate e non
      const dh = (x, y) => Math.abs(((x - y + 540) % 360) - 180);
      let nh = h, ns = sa, nl = l, hit = false;
      if (L.bi) {
        const w = clamp(1 - (dh(h, bh) - 22) / 40, 0, 1);
        if (w > 0) { hit = true; nh = (h + (bt[0] - bh) * w + 720) % 360; if (bt[1] < 0.3) { ns = sa * (1 - w * 0.88); nl = l * (1 - w * 0.45); } else ns = clamp(sa * (1 + (bt[1] / 0.55 - 1) * w), 0, 1); }
      }
      if (!hit && L.ai && base !== 'bird_f' && sa > 0.45) {
        const w = clamp(1 - (dh(h, 32) - 14) / 16, 0, 1);
        if (w > 0) { hit = true; nh = (h + (at[0] - 32) * w + 720) % 360; if (at[1] < 0.3) { ns = sa * (1 - w * 0.9); nl = Math.min(0.95, l + 0.25 * w); } }
      }
      if (!hit && L.ei && h > 85 && h < 165 && sa > 0.4) { nh = et[0]; hit = true; }
      if (!hit) continue;
      const t = [nh, ns, nl];
      const [r, g, b] = hslRGB(t[0], Math.min(1, t[1]), t[2]); d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
    x.putImageData(id, 0, 0); return (TINTS[key] = cv);
  }
  function hexRGBtoHSL(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, sa = 0; if (d) { sa = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, sa, l]; }
  // Cambio di posa: taglio netto (mai due pose sovrapposte, che fanno l'effetto "due volpi") con un'attesa minima per non sfarfallare.
  DS.poseBlend = function (o, k, fr, t, dur) {
    const key = '_pb' + k, st = o[key] || (o[key] = { cur: fr, at: -9 });
    if (t < st.at) st.at = -9;
    if (st.cur !== fr && t - st.at >= 0.08) { st.cur = fr; st.at = t; }
    return { a: st.cur, b: st.cur, m: 1 };
  };
  function gearCell(c, img, fr, cx, cy, w, rot) {
    const cw = img.width / 4, chh = img.height / 3, h = w * chh / cw;
    c.save(); c.translate(cx, cy); c.rotate(rot || 0);
    c.drawImage(img, (fr % 4) * cw, Math.floor(fr / 4) * chh, cw, chh, -w / 2, -h / 2, w, h); c.restore();
  }
  function drawSprite(form, c, P, t) {
    let key = form + '_' + (L.gender === 'f' ? 'f' : 'm'), img = DS.Assets.get('gelo_' + key); const po = POSES[form];
    if (!img || !po) return false;
    img = tinted('gelo_' + key, img);
    let runImg = DS.Assets.get('gelo_' + key + '_run'); if (runImg) runImg = tinted('gelo_' + key + '_run', runImg);
    const spN = clamp(Math.hypot(P.vx, P.vy) / 700, 0, 1);
    const supImg0 = (P.power > 0 && P.frame == null && !(P.inv > 1.2)) ? DS.Assets.get('gelo_' + key + '_super') : null;   // fogli "super" dedicati
    const superMode = !!supImg0;
    const runMode = superMode || (!!runImg && P.frame == null && !(P.inv > 1.2));
    P._rm = runMode;
    let supK = 1;
    if (superMode) {
      const nb = DS.SPR[key] && DS.SPR[key][0], sb = DS.SPR[key + '_super'] && DS.SPR[key + '_super'][5];
      if (nb && sb) supK = clamp((nb[2] - nb[0]) / (sb[2] - sb[0]), 0.75, 1.3) * 1.04;        // stessa taglia del Gelo normale (l'alone non conta)
      key += '_super'; img = tinted('gelo_' + key, supImg0);
    } else if (runMode) { key += '_run'; img = runImg; }
    const cw = img.width / 4, ch = img.height / 3, lvl = P.lvl || 1;
    const spNow = clamp(Math.hypot(P.vx, P.vy) / 700, 0, 1);
    P._sp = (P._sp == null ? spNow : P._sp + (spNow - P._sp) * 0.12);        // velocità "morbida": niente cambi bruschi idle/nuoto
    const sp = P._sp;
    let ft, still = false;
    if (superMode) {
      const seq = SUPSEQ[form];
      ft = (P.dive || P.boostT > 0) ? 5 : spN > 0.1 ? seq[Math.floor(t * (9 + spN * 8)) % seq.length] : 0;
    }
    else if (runMode) {
      const seq = key === 'mole_f_run' ? [2, 3, 4, 5] : [0, 1, 2, 3, 4, 5];       // talpa Lei: i primi due frame sono senza fiocco
      ft = seq[Math.floor(t * (P.dive || P.boostT > 0 ? 16 : spN > 0.1 ? 9 + spN * 8 : (form === 'bird' || form === 'dragon') ? 7 : 5)) % seq.length];
    }
    else if (P.frame != null) { ft = P.frame; still = true; }
    else if (P.inv > 1.2) { ft = 6; still = true; }
    else if (P.power > 0) { ft = 9; still = true; }
    else if (P.dive) { ft = po.dive[0]; still = true; }
    else if (P.boostT > 0) ft = po.boost[0];
    else if (form === 'bird' || form === 'dragon') { const cyc = sp < 0.1 ? po.idle : po.move; ft = cyc[Math.floor(t * (sp < 0.1 ? 3 : 6 + sp * 4)) % cyc.length]; }
    else { P._mv = sp > (P._mv ? 0.2 : 0.35); ft = P._mv ? po.move[1] : po.idle[0]; }
    const pb = (still && P.frame != null) || runMode ? { a: ft, b: ft, m: 1 } : DS.poseBlend(P, 'g', ft, t, 0.11);
    let fa = pb.a, fb = pb.b === pb.a ? null : pb.b, mix = pb.m;
    const dw = 150 * supK, u = dw / cw, dh = ch * u;
    const A = anchors(key, fa, cw, ch, u, po), B = fb != null ? anchors(key, fb, cw, ch, u, po) : null;
    const ox = (A ? A.ox : 0) * (1 - mix) + (B ? B.ox : 0) * mix, oy = (A ? A.oy : 0) * (1 - mix) + (B ? B.oy : 0) * mix;
    const wv = still ? 0 : runMode ? Math.sin(t * 9) * 0.015 : Math.sin(t * (5 + sp * 6)) * (0.02 + 0.075 * sp), bob = still ? 0 : Math.sin(t * 2.2) * 2.2 * (1 - sp * 0.6);
    c.save(); c.translate(ox, oy + bob); c.rotate(wv); c.scale(1 + Math.sin(t * (5 + sp * 6) + 1.5) * 0.03 * sp, 1 - Math.sin(t * (5 + sp * 6) + 1.5) * 0.03 * sp);
    c.drawImage(img, (fa % 4) * cw, Math.floor(fa / 4) * ch, cw, ch, -dw / 2, -dh / 2, dw, dh);
    if (fb != null && mix > 0) { c.globalAlpha = mix; c.drawImage(img, (fb % 4) * cw, Math.floor(fb / 4) * ch, cw, ch, -dw / 2, -dh / 2, dw, dh); c.globalAlpha = 1; }
    c.restore();
    if (!A) return true;
    if (!DS.GEAR_SPRITES) {                              // elmo e armatura disegnati sopra lo sprite: disattivati (non stavano bene con tutte le pose). L'armatura attiva si vede come alone azzurro.
      if (lvl >= 3 && (P.shield || 0) > 0) {
        const bxx = A.bx * (1 - mix) + (B ? B.bx : A.bx) * mix, byy = A.by * (1 - mix) + (B ? B.by : A.by) * mix, pulse = 0.5 + 0.5 * Math.sin(t * 4), sh = P.shield;
        c.save(); c.globalCompositeOperation = 'lighter';
        const r = 62 + sh * 3, g = c.createRadialGradient(bxx, byy, r * 0.35, bxx, byy, r);
        g.addColorStop(0, 'rgba(120,200,255,0)'); g.addColorStop(0.8, 'rgba(120,200,255,' + (0.1 + 0.05 * sh + 0.05 * pulse) + ')'); g.addColorStop(1, 'rgba(160,225,255,0)');
        c.fillStyle = g; c.beginPath(); c.arc(bxx, byy, r, 0, TAU); c.fill();
        c.lineWidth = 2.5; c.strokeStyle = 'rgba(190,235,255,' + (0.2 + 0.1 * sh + 0.1 * pulse) + ')'; c.setLineDash(sh >= 3 ? [] : sh === 2 ? [18, 6] : [8, 10]); c.beginPath(); c.arc(bxx, byy, r * 0.92, 0, TAU); c.stroke();
        c.restore();
      }
      return true;
    }
    if (lvl < 2) return true;
    const a2 = (k) => A[k] * (1 - mix) + (B ? B[k] : A[k]) * mix;
    const hx = a2('hx'), hy = a2('hy') + bob, hs = a2('hs'), bx = a2('bx'), by = a2('by') + bob;
    const hImg = DS.Assets.get('helmet'), aImg = DS.Assets.get('armor');
    c.save(); c.translate(0, 0); c.rotate(wv);
    if (lvl >= 3 && (P.shield || 0) > 0) {
      const sh = P.shield || 0;
      if (aImg) gearCell(c, aImg, P.inv > 1.2 ? 8 : sh >= 3 ? 6 : sh === 2 ? 6 : 7, bx + hs * 0.5, by + hs * 0.2, hs * 42, -0.06);
      else {
        c.save(); c.translate(bx, by); c.scale(hs * 0.7, hs * 0.7);
        armorSet(c, () => { c.beginPath(); c.ellipse(0, 0, 26, 17, 0, 0, TAU); }, lvl, sh, { x: -14, sx: 12, sy: -14 });
        c.restore();
      }
    }
    if (hImg) {
      const hf = P.inv > 1.2 ? 8 : P.power > 0 ? 9 : lvl >= 5 ? 5 : lvl === 4 ? 4 : P.boostT > 0 ? 3 : P.dive ? 1 : 0;
      gearCell(c, hImg, hf, hx - hs * (runMode ? 3 : 4.5), hy - hs * (runMode ? 4.5 : 12), hs * 34, -0.15);
    } else {
      c.save(); c.translate(hx, hy); c.scale(hs * 0.8, hs * 0.8);
      helmetSet(c, lvl, {
        dome: () => { c.moveTo(13, -2); c.bezierCurveTo(13, -14, 4, -18, -4, -17); c.bezierCurveTo(-11, -16, -14, -9, -13, -2); c.lineTo(2, -5); c.lineTo(13, -2); },
        sp: [[-9, -14, -0.6, -1], [-3, -17, -0.2, -1], [3, -18, 0.2, -1], [9, -14, 0.7, -1]],
        horns: [[-5, -16, -10, -24, -15, -25], [6, -17, 11, -24, 16, -21]],
        hl: [-8, -13, -1, -17, 6, -15], nose: [12, -3, 15, 3, 11, 3],
      });
      c.restore();
    }
    c.restore();
    return true;
  }

  const FORMS = {
    fish(c, P, t) {
      const sp = clamp(Math.hypot(P.vx, P.vy) / 700, 0, 1), f = Math.sin(t * (8 + sp * 12)), wag = f * (4 + sp * 8);
      const lvl = P.lvl || 1, sh = P.shield || 0, gold = lvl >= 5;
      const OLc = OL;
      // ---- pinna caudale: a forchetta, trasparente, con raggi
      c.save(); c.translate(-40, 0); c.rotate(f * 0.12);
      c.beginPath(); c.moveTo(0, -3); c.bezierCurveTo(-10, -6, -22, -22 + wag * 0.4, -40, -33 + wag); c.bezierCurveTo(-33, -17, -30, -7, -27, 0);
      c.bezierCurveTo(-30, 7, -33, 17, -40, 33 + wag); c.bezierCurveTo(-22, 22 + wag * 0.4, -10, 6, 0, 3); c.closePath();
      fs(c, lg(c, 0, 0, -40, 0, [L.a0, L.a1, L.a2]), 2.8);
      c.save(); c.clip(); c.strokeStyle = 'rgba(150,50,0,0.35)'; c.lineWidth = 1.2;
      for (let i = -5; i <= 5; i++) { c.beginPath(); c.moveTo(-2, i * 0.8); c.lineTo(-40, i * 6.2 + wag * (i > 0 ? 1 : -1) * 0.5); c.stroke(); }
      c.restore(); c.restore();
      // ---- pinna dorsale: cresta di raggi spinosi con membrana
      c.beginPath(); c.moveTo(24, -19); c.lineTo(15, -47); c.quadraticCurveTo(12, -33, 8, -29); c.lineTo(-1, -50); c.quadraticCurveTo(-4, -34, -9, -27); c.lineTo(-19, -43);
      c.quadraticCurveTo(-20, -30, -25, -21); c.quadraticCurveTo(0, -27, 24, -19); c.closePath();
      fs(c, lg(c, 0, -50, 0, -20, [L.a1, L.b0, L.b0]), 2.6);
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.2; for (const [x, y] of [[15, -47], [-1, -50], [-19, -43]]) { c.beginPath(); c.moveTo(x, y + 2); c.lineTo(x * 0.5 + 4, -21); c.stroke(); }
      // ---- pinna anale e ventrale
      c.beginPath(); c.moveTo(-14, 14); c.quadraticCurveTo(-20, 22, -32, 26); c.quadraticCurveTo(-26, 16, -24, 9); c.closePath(); fs(c, L.a1, 2.4);
      // ---- corpo: sagoma affusolata da pesce veloce
      const body = () => {
        c.beginPath(); c.moveTo(47, 3);
        c.bezierCurveTo(46, -6, 38, -14, 26, -18); c.bezierCurveTo(14, -24, -6, -24, -20, -15); c.bezierCurveTo(-30, -10, -36, -6, -43, -3);
        c.lineTo(-43, 4); c.bezierCurveTo(-36, 7, -28, 11, -18, 15); c.bezierCurveTo(-4, 22, 20, 21, 32, 14); c.bezierCurveTo(40, 10, 46, 7, 47, 3); c.closePath();
      };
      body(); fs(c, lg(c, 0, -24, 0, 21, [L.b0, L.b1, L.b2, L.b3, '#ffe8c8', '#fff4e0']), 3.4);
      c.save(); body(); c.clip();
      // scaglie
      c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 1.2;
      for (let r = 0; r < 6; r++) for (let q = 0; q < 12; q++) { const x = -34 + q * 7.2 + (r % 2) * 3.6, y = -16 + r * 6.2; c.beginPath(); c.arc(x, y, 4.4, 0.15, Math.PI - 0.15); c.stroke(); }
      // ombra sul ventre e luce di taglio sulla schiena
      const sg = c.createLinearGradient(0, -2, 0, 22); sg.addColorStop(0, 'rgba(20,40,110,0)'); sg.addColorStop(1, 'rgba(20,40,110,0.28)'); c.fillStyle = sg; c.fillRect(-50, -2, 100, 30);
      c.beginPath(); c.moveTo(-30, -2); c.bezierCurveTo(-8, -9, 18, -10, 40, -2); c.lineWidth = 3.2; c.strokeStyle = L.stripe; c.stroke();   // striscia arancio da velocista
      c.beginPath(); c.moveTo(-26, -5); c.bezierCurveTo(-8, -12, 14, -13, 34, -7); c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.stroke();
      c.restore();
      body(); c.lineWidth = 3.4; c.strokeStyle = OLc; c.stroke();
      c.beginPath(); c.moveTo(-18, -17); c.bezierCurveTo(-4, -26, 12, -26, 26, -19.5); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.stroke();
      // ---- opercolo (guancia)
      c.beginPath(); c.moveTo(22, -14); c.bezierCurveTo(14, -8, 13, 4, 20, 13); c.lineWidth = 2.4; c.strokeStyle = 'rgba(15,30,90,0.75)'; c.stroke();
      c.beginPath(); c.moveTo(25, -12); c.bezierCurveTo(19, -6, 18, 3, 23, 10); c.lineWidth = 1.4; c.strokeStyle = 'rgba(255,255,255,0.4)'; c.stroke();
      genderBody(c, 6, -21, 24, 3);
      // ---- armatura (livello 3+): placche segmentate che seguono il corpo
      if (lvl >= 3 && sh > 0) {
        const dmg = clamp(3 - sh, 0, 3), st = gold ? ['#fff1a8', '#e8b83a', '#8a5e12'] : ['#f2f6fc', '#a9b8cc', '#56657c'];
        c.save(); body(); c.clip();
        for (let i = 0; i < 3; i++) {
          if (dmg >= 2 && i === 1) continue;                       // pezzo saltato via
          const x = -10 + i * 8;                                       // lamelle sovrapposte, come un'armatura vera
          c.beginPath(); c.moveTo(x, -22); c.quadraticCurveTo(x - 5, 0, x, 22); c.lineTo(x + 14, 22); c.quadraticCurveTo(x + 9, 0, x + 14, -22); c.closePath();
          fs(c, lg(c, x, 0, x + 14, 0, [st[2], st[1], st[0], st[1]]), 2.6);
          c.beginPath(); c.moveTo(x + 2, -18); c.quadraticCurveTo(x - 2, 0, x + 2, 18); c.lineWidth = 1.4; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.stroke();
          c.beginPath(); c.arc(x + 9, -10, 1.5, 0, TAU); c.arc(x + 9, 10, 1.5, 0, TAU); c.fillStyle = st[2]; c.fill();
        }
        if (dmg >= 1) { c.strokeStyle = OLc; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, -12); c.lineTo(4, -4); c.lineTo(1, 2); c.moveTo(18, 6); c.lineTo(14, 12); c.stroke(); c.fillStyle = 'rgba(60,40,30,0.25)'; c.beginPath(); c.arc(6, 8, 5, 0, TAU); c.fill(); }
        if (dmg >= 2) { c.strokeStyle = OLc; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-6, -14); c.lineTo(-2, 0); c.lineTo(-7, 12); c.stroke(); }
        c.restore();
        if (lvl >= 4 && dmg < 2) { c.beginPath(); c.moveTo(12, -17); c.lineTo(2, -35); c.lineTo(20, -21); c.closePath(); fs(c, st[1], 2.4); }   // spallaccio a spuntone
      }
      // ---- pinna pettorale
      c.save(); c.translate(10, 7); c.rotate(0.15 + Math.sin(t * 7) * 0.12);
      c.beginPath(); c.moveTo(2, -2); c.bezierCurveTo(-8, 0, -22, 8, -31, 21); c.bezierCurveTo(-16, 19, -4, 15, 6, 8); c.closePath(); fs(c, lg(c, 0, 0, -31, 21, [L.a1, L.a2, '#ffffff']), 2.6);
      c.strokeStyle = 'rgba(150,50,0,0.35)'; c.lineWidth = 1; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0, 2); c.lineTo(-26 + i * 3, 17 + i * 1.2); c.stroke(); } c.restore();
      // ---- occhio grande e furbo
      c.beginPath(); c.ellipse(31, -6, 8.6, 8.2, 0, 0, TAU); fs(c, '#fff', 2.6);
      c.beginPath(); c.arc(33, -5.6, 5.4, 0, TAU); fs(c, lg(c, 33, -11, 33, 0, [L.e0, L.e1, L.e2]), 1.6);
      c.beginPath(); c.arc(34.2, -5.4, 2.7, 0, TAU); c.fillStyle = '#0a0a1c'; c.fill();
      c.beginPath(); c.arc(32, -8, 1.9, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.arc(35.4, -3, 0.9, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(21.5, -9); c.quadraticCurveTo(31, -17.5, 40.5, -8.5); c.lineTo(40.5, -5.5); c.quadraticCurveTo(31, -9.6, 21.5, -5.5); c.closePath(); fs(c, L.b1, 2.4);   // palpebra pesante = sguardo furbo
      c.beginPath(); c.moveTo(21, -17); c.quadraticCurveTo(31, -25, 42, -14); c.lineWidth = 3.6; c.lineCap = 'round'; c.strokeStyle = OLc; c.stroke();                                  // sopracciglio inarcato
      lashes(c, 31, -6, 8.6);
      // ---- bocca: ghigno storto con zanna
      c.beginPath(); c.moveTo(47, 4); c.bezierCurveTo(43, 10, 36, 11, 31, 8); c.lineWidth = 2.8; c.strokeStyle = OLc; c.stroke();
      c.beginPath(); c.moveTo(39.5, 9.6); c.lineTo(38.4, 14.2); c.lineTo(35.2, 9.4); c.closePath(); fs(c, '#fff', 1.6);
      c.beginPath(); c.arc(45.5, -0.5, 1.4, 0, TAU); c.fillStyle = OLc; c.fill();
      // ---- elmo (livello 2+)
      if (lvl >= 2) {
        const st = gold ? ['#fff1a8', '#e8b83a', '#8a5e12'] : ['#f2f6fc', '#a9b8cc', '#56657c'], big = lvl >= 4;
        const n = big ? 5 : 3, sl = big ? 15 : 9;
        for (let i = 0; i < n; i++) { const x = 8 + i * (22 / (n - 1)), y = -20.5 + Math.abs(i - (n - 1) / 2) * 0.9; c.beginPath(); c.moveTo(x - 3.4, y + 1); c.lineTo(x - 1 - i * 0.8 + 2, y - sl); c.lineTo(x + 3.4, y + 1); c.closePath(); fs(c, st[1], 2.2); }
        c.beginPath(); c.moveTo(43, -8); c.bezierCurveTo(42, -17, 33, -23, 21, -22.5); c.bezierCurveTo(12, -22, 7, -17, 9, -9); c.lineTo(17, -10.5); c.lineTo(30, -12); c.lineTo(43, -8); c.closePath();
        fs(c, lg(c, 0, -24, 0, -8, st), 3);
        c.beginPath(); c.moveTo(30, -21); c.quadraticCurveTo(36, -17, 41, -10); c.lineWidth = 3.2; c.strokeStyle = 'rgba(255,255,255,0.7)'; c.stroke();
        c.beginPath(); c.moveTo(43, -8); c.lineTo(46, -1); c.lineTo(41, -5); c.closePath(); fs(c, st[1], 2);     // protezione del naso
        if (gold) for (const sd of [0, 1]) { c.beginPath(); c.moveTo(14 + sd * 5, -21); c.quadraticCurveTo(2 + sd * 6, -32, 6 + sd * 6, -46); c.quadraticCurveTo(14 + sd * 6, -33, 20 + sd * 5, -21); c.closePath(); fs(c, '#ffd34f', 2.4); }
      }
    },
    mole(c, P, t) {
      const lvl = P.lvl || 1, sp = clamp(Math.hypot(P.vx, P.vy) / 700, 0, 1), f = Math.sin(t * (9 + sp * 10));
      const body = () => { c.beginPath(); c.moveTo(40, 4); c.bezierCurveTo(38, -10, 24, -20, 6, -22); c.bezierCurveTo(-12, -24, -30, -16, -38, -4); c.bezierCurveTo(-44, 4, -38, 14, -26, 18); c.bezierCurveTo(-8, 22, 18, 20, 32, 14); c.bezierCurveTo(38, 11, 41, 8, 40, 4); c.closePath(); };
      // cresta dorsale di aculei
      for (let i = 0; i < 6; i++) { const x = 22 - i * 11, h = 20 + (i % 2) * 7; c.beginPath(); c.moveTo(x + 6, -19 + i * 0.7); c.lineTo(x - 7, -21 - h); c.lineTo(x - 6, -17 + i * 0.7); c.closePath(); fs(c, lg(c, 0, -21 - h, 0, -17, [L.a1, L.b0]), 2.4); }
      // coda a ciuffo
      c.beginPath(); c.moveTo(-36, 0); c.quadraticCurveTo(-52, -4 + f * 3, -62, -18 + f * 4); c.quadraticCurveTo(-50, 0, -36, 8); c.closePath(); fs(c, L.a1, 2.6);
      // zampa posteriore con artigli
      c.save(); c.translate(-14, 18); c.rotate(f * 0.25); c.beginPath(); c.ellipse(0, 3, 11, 7, 0.1, 0, TAU); fs(c, L.b1, 2.6);
      for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(8, 3 + k * 3.4); c.quadraticCurveTo(15, 3 + k * 4.4, 17, 6 + k * 4.4); c.lineTo(10, 5 + k * 3.4); c.closePath(); fs(c, '#fff4e0', 1.8); } c.restore();
      body(); fs(c, lg(c, 0, -24, 0, 22, [L.b0, L.b1, L.b2, L.b3, '#ffe8c8']), 3.4);
      c.save(); body(); c.clip(); c.strokeStyle = 'rgba(255,255,255,0.2)'; c.lineWidth = 1.3;     // pelo
      for (let i = 0; i < 46; i++) { const x = -38 + ((i * 37) % 76), y = -20 + ((i * 53) % 38); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5, y + 3); c.stroke(); }
      const sg = c.createLinearGradient(0, 0, 0, 22); sg.addColorStop(0, 'rgba(20,40,110,0)'); sg.addColorStop(1, 'rgba(20,40,110,0.25)'); c.fillStyle = sg; c.fillRect(-50, 0, 100, 30);
      c.beginPath(); c.moveTo(-30, -3); c.bezierCurveTo(-8, -10, 14, -10, 34, -2); c.lineWidth = 3; c.strokeStyle = L.stripe; c.stroke(); c.restore();
      body(); c.lineWidth = 3.4; c.strokeStyle = OL; c.stroke();
      c.beginPath(); c.moveTo(-26, -18); c.bezierCurveTo(-8, -26, 12, -25, 26, -19); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.65)'; c.stroke();
      // orecchio
      c.beginPath(); c.ellipse(10, -20, 5.5, 6.5, 0.2, 0, TAU); fs(c, L.b1, 2.2); c.beginPath(); c.ellipse(10, -20, 2.8, 3.6, 0.2, 0, TAU); c.fillStyle = '#ffb0c0'; c.fill();
      genderBody(c, 4, -22, 36, 5);
      // armatura
      armorSet(c, body, lvl, P.shield || 0, { x: -10, sx: 16, sy: -16 });
      // muso lungo con naso rosa
      c.beginPath(); c.moveTo(26, -12); c.bezierCurveTo(40, -14, 53, -8, 59, 2); c.bezierCurveTo(54, 10, 40, 13, 26, 13); c.closePath(); fs(c, lg(c, 0, -14, 0, 13, [L.b1, L.b2, '#ffe8c8']), 3);
      c.beginPath(); c.ellipse(58, 2, 5.4, 4.4, 0.2, 0, TAU); fs(c, '#ff7a9a', 2.4); c.beginPath(); c.arc(56.5, 0.5, 1.4, 0, TAU); c.fillStyle = '#fff'; c.fill();
      c.beginPath(); c.moveTo(52, 8); c.quadraticCurveTo(44, 12, 35, 9); c.lineWidth = 2.6; c.lineCap = 'round'; c.strokeStyle = OL; c.stroke();
      c.beginPath(); c.moveTo(44.4, 10.6); c.lineTo(43.4, 14.6); c.lineTo(40.6, 10.2); c.closePath(); fs(c, '#fff', 1.5);
      // occhio furbo
      c.beginPath(); c.ellipse(33, -6, 7, 6.6, 0, 0, TAU); fs(c, '#fff', 2.4); c.beginPath(); c.arc(34.6, -5.6, 4.4, 0, TAU); fs(c, lg(c, 0, -11, 0, -1, [L.e0, L.e1, L.e2]), 1.4);
      c.beginPath(); c.arc(35.6, -5.4, 2.2, 0, TAU); c.fillStyle = '#0a0a1c'; c.fill(); c.beginPath(); c.arc(33.4, -7.6, 1.5, 0, TAU); c.fillStyle = '#fff'; c.fill();
      c.beginPath(); c.moveTo(25.5, -8.5); c.quadraticCurveTo(33, -15.5, 40.5, -8); c.lineTo(40.5, -5.6); c.quadraticCurveTo(33, -8.6, 25.5, -5.6); c.closePath(); fs(c, L.b1, 2);
      c.beginPath(); c.moveTo(25, -15.5); c.quadraticCurveTo(33, -22.5, 42, -13); c.lineWidth = 3.4; c.strokeStyle = OL; c.stroke();
      lashes(c, 33, -6, 7);
      // braccio scavatore con artigli grandi
      c.save(); c.translate(14, 10); c.rotate(0.45 + f * 0.22);
      c.beginPath(); c.ellipse(11, 0, 15, 7.4, 0, 0, TAU); fs(c, lg(c, 0, -7, 0, 7, [L.b2, L.b1]), 2.8);
      c.translate(24, 0); c.rotate(f * 0.18); c.beginPath(); c.ellipse(4, 0, 9, 9, 0, 0, TAU); fs(c, '#ffe8c8', 2.6);
      for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(8, k * 5); c.quadraticCurveTo(20, k * 7 - 1, 25, k * 9 + 3); c.quadraticCurveTo(18, k * 4 + 3, 8, k * 5 + 3); c.closePath(); fs(c, '#fffdf4', 2); }
      c.restore();
      helmetSet(c, lvl, { dome: () => { c.moveTo(45, -9); c.bezierCurveTo(44, -19, 33, -25, 22, -22); c.bezierCurveTo(13, -20, 9, -13, 11, -6); c.lineTo(24, -9); c.lineTo(45, -9); }, sp: [[13, -18, -0.5, -1], [19, -22, -0.2, -1], [26, -24, 0, -1], [33, -23, 0.25, -1], [40, -19, 0.6, -1]], nose: [45, -9, 49, -2, 43, -6], hl: [24, -22, 36, -20, 43, -12], horns: [[16, -20, 4, -30, 7, -46], [22, -22, 14, -34, 20, -48]] });
    },
    bird(c, P, t) {
      const lvl = P.lvl || 1, sp = clamp(Math.hypot(P.vx, P.vy) / 700, 0, 1), f = Math.sin(t * (13 + sp * 8));
      const body = () => { c.beginPath(); c.moveTo(38, 0); c.bezierCurveTo(36, -12, 20, -20, 0, -19); c.bezierCurveTo(-20, -18, -36, -10, -46, -2); c.lineTo(-46, 3); c.bezierCurveTo(-36, 10, -20, 17, -2, 18); c.bezierCurveTo(18, 19, 33, 12, 38, 0); c.closePath(); };
      const feather = (L, w, col) => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.5, -w, L, 0); c.quadraticCurveTo(L * 0.5, w * 0.5, 0, 0); c.closePath(); fs(c, col, 2.2); };
      // ala dietro
      c.save(); c.translate(0, -8); c.rotate(-1.2 - f * 0.5);
      for (let i = 0; i < 6; i++) { c.save(); c.rotate(-i * 0.17); feather(46 - i * 3.5, 8, i % 2 ? L.b0 : L.b1); c.restore(); } c.restore();
      // coda a ventaglio
      c.save(); c.translate(-42, 0); for (let i = -2; i <= 2; i++) { c.save(); c.rotate(Math.PI + i * 0.2 + f * 0.04); feather(36 - Math.abs(i) * 3, 7, lg(c, 0, 0, 36, 0, [L.b1, L.a1])); c.restore(); } c.restore();
      // corpo
      body(); fs(c, lg(c, 0, -21, 0, 19, [L.b0, L.b1, L.b2, L.b3, '#ffe8c8']), 3.4);
      c.save(); body(); c.clip(); c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 1.2;     // piume del petto
      for (let r = 0; r < 5; r++) for (let q = 0; q < 10; q++) { const x = -38 + q * 8 + (r % 2) * 4, y = -12 + r * 6.4; c.beginPath(); c.arc(x, y, 4.4, 0.2, Math.PI - 0.2); c.stroke(); }
      c.beginPath(); c.moveTo(-32, -4); c.bezierCurveTo(-8, -11, 16, -11, 34, -3); c.lineWidth = 3; c.strokeStyle = L.stripe; c.stroke(); c.restore();
      body(); c.lineWidth = 3.4; c.strokeStyle = OL; c.stroke();
      c.beginPath(); c.moveTo(-34, -11); c.bezierCurveTo(-12, -22, 12, -23, 26, -16); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,0.65)'; c.stroke();
      // zampe raccolte
      for (const x of [-3, 8]) { c.beginPath(); c.moveTo(x, 16); c.lineTo(x + 5, 23); c.lineWidth = 5; c.strokeStyle = OL; c.stroke(); c.lineWidth = 2.4; c.strokeStyle = L.a1; c.stroke(); for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x + 5, 23); c.lineTo(x + 11, 22 + k * 2.4); c.lineWidth = 2.2; c.strokeStyle = OL; c.stroke(); } }
      // testa
      c.beginPath(); c.ellipse(28, -8, 14, 12.5, 0, 0, TAU); fs(c, lg(c, 0, -20, 0, 5, [L.b0, L.b2, L.b3]), 3);
      // becco adunco
      c.beginPath(); c.moveTo(38, -12); c.bezierCurveTo(50, -13, 58, -8, 59, 1); c.bezierCurveTo(54, -3, 46, -3, 38, -3); c.closePath(); fs(c, lg(c, 0, -13, 0, -2, [L.a2, L.a1]), 2.6);
      c.beginPath(); c.moveTo(38, -3); c.bezierCurveTo(46, -2, 52, 2, 53, 6); c.bezierCurveTo(47, 5, 41, 4, 38, 3); c.closePath(); fs(c, L.a0, 2.2);
      c.beginPath(); c.arc(44, -9, 1.2, 0, TAU); c.fillStyle = OL; c.fill();
      // cresta di piume
      for (let i = 0; i < 3; i++) { c.save(); c.translate(20 - i * 3, -18 + i * 0.8); c.rotate(-Math.PI + 0.45 + i * 0.28 + f * 0.04); feather(24 - i * 3, 5, lg(c, 0, 0, 24, 0, [L.b1, L.a1])); c.restore(); }
      genderBody(c, 14, -18, 26, 0);
      armorSet(c, body, lvl, P.shield || 0, { x: -8, sx: 14, sy: -14 });
      // occhio
      c.beginPath(); c.ellipse(32, -10, 6.6, 6.4, 0, 0, TAU); fs(c, '#fff', 2.4); c.beginPath(); c.arc(33.6, -9.6, 4.2, 0, TAU); fs(c, lg(c, 0, -14, 0, -5, [L.e0, L.e1, L.e2]), 1.4);
      c.beginPath(); c.arc(34.6, -9.4, 2.1, 0, TAU); c.fillStyle = '#0a0a1c'; c.fill(); c.beginPath(); c.arc(32.4, -11.6, 1.4, 0, TAU); c.fillStyle = '#fff'; c.fill();
      c.beginPath(); c.moveTo(25.5, -12.5); c.quadraticCurveTo(32, -19, 39, -12); c.lineTo(39, -9.8); c.quadraticCurveTo(32, -12.6, 25.5, -9.8); c.closePath(); fs(c, L.b1, 2);
      c.beginPath(); c.moveTo(25, -19); c.quadraticCurveTo(32, -26, 41, -17); c.lineWidth = 3.4; c.strokeStyle = OL; c.stroke();
      lashes(c, 32, -10, 6.6);
      // ala davanti, che batte
      c.save(); c.translate(6, -6); c.rotate(-0.7 + f * 0.75);
      for (let i = 0; i < 7; i++) { c.save(); c.rotate(Math.PI + 0.5 - i * 0.17); feather(54 - i * 4.5, 9.5, lg(c, 0, 0, 52, 0, [L.b1, i % 2 ? L.b2 : L.b0, L.a1])); c.restore(); }
      c.beginPath(); c.ellipse(-8, -2, 15, 8, Math.PI + 0.3, 0, TAU); fs(c, L.b1, 2.6); c.restore();
      helmetSet(c, lvl, { dome: () => { c.moveTo(41, -12); c.bezierCurveTo(40, -21, 32, -25, 24, -23); c.bezierCurveTo(16, -21, 13, -14, 15, -8); c.lineTo(26, -12); c.lineTo(41, -12); }, sp: [[17, -18, -0.5, -1], [22, -22, -0.2, -1], [28, -24, 0, -1], [34, -22, 0.3, -1], [39, -18, 0.6, -1]], nose: [41, -12, 44, -6, 39, -9], hl: [26, -23, 35, -21, 40, -14], horns: [[19, -20, 8, -30, 10, -46], [25, -23, 17, -35, 22, -48]] });
    },
    dragon(c, P, t) {
      const lvl = P.lvl || 1, sp = clamp(Math.hypot(P.vx, P.vy) / 700, 0, 1), f = Math.sin(t * (7 + sp * 5)), boost = P.boostT > 0 || P.dive;
      const col = [L.b0, L.b1, L.b2];
      const wing = (rot, sc, a) => {
        c.save(); c.translate(6, -10); c.rotate(rot); c.scale(sc, sc);
        const W = [-16, -38], T = [[-4, -66], [-36, -58], [-58, -34]], B = [-34, -2];
        c.beginPath(); c.moveTo(0, 0); c.lineTo(W[0], W[1]);
        T.forEach((p, i) => { const pr = i ? T[i - 1] : W; c.quadraticCurveTo((pr[0] + p[0]) / 2 + 4, (pr[1] + p[1]) / 2 + 12, p[0], p[1]); });
        c.quadraticCurveTo(-52, -14, B[0], B[1]); c.closePath();
        fs(c, lg(c, 0, 0, -50, -60, ['rgba(255,170,60,' + a + ')', 'rgba(230,70,30,' + a + ')', 'rgba(150,30,40,' + a + ')']), 3);
        c.strokeStyle = '#7a2230'; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(W[0], W[1]); T.forEach((p) => { c.moveTo(W[0], W[1]); c.lineTo(p[0], p[1]); }); c.stroke();
        c.restore();
      };
      wing(-0.2 - f * 0.4, 0.58, 0.8);
      // coda lunga con punta a freccia
      c.save(); c.translate(-22, 0); c.scale(0.7, 0.8); c.translate(22, 0);
      c.beginPath(); c.moveTo(-22, -5); c.bezierCurveTo(-44, -2 + f * 3, -62, 8 + f * 6, -80, -4 + f * 9); c.lineTo(-92, -16 + f * 9); c.lineTo(-88, 2 + f * 9); c.lineTo(-100, 4 + f * 9); c.bezierCurveTo(-84, 14 + f * 6, -60, 16 + f * 4, -42, 9); c.bezierCurveTo(-34, 7, -26, 6, -22, 5); c.closePath();
      fs(c, lg(c, 0, -8, 0, 14, col), 3); c.restore();
      // collo che sale e testa
      const neck = () => { c.beginPath(); c.moveTo(14, -10); c.bezierCurveTo(30, -12, 34, -24, 42, -30); c.lineTo(56, -26); c.bezierCurveTo(48, -16, 44, -2, 28, 6); c.lineTo(14, 8); c.closePath(); };
      neck(); fs(c, lg(c, 0, -30, 0, 8, [L.b1, L.b2, L.b3]), 3.2);
      c.save(); neck(); c.clip(); c.strokeStyle = 'rgba(255,230,190,0.75)'; c.lineWidth = 3; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(24 + i * 6, -6 - i * 4); c.lineTo(34 + i * 5, 4 - i * 4); c.stroke(); } c.restore();
      // corpo
      const body = () => { c.beginPath(); c.moveTo(24, 0); c.bezierCurveTo(22, -12, 8, -17, -8, -15); c.bezierCurveTo(-20, -14, -28, -8, -30, 0); c.bezierCurveTo(-28, 9, -16, 14, -2, 14); c.bezierCurveTo(12, 14, 22, 10, 24, 0); c.closePath(); };
      body(); fs(c, lg(c, 0, -17, 0, 14, [L.b0, L.b1, L.b2, '#ffe8c8']), 3.4);
      c.save(); body(); c.clip(); c.strokeStyle = 'rgba(160,110,60,0.45)'; c.lineWidth = 1.6; for (let i = -4; i <= 3; i++) { c.beginPath(); c.moveTo(i * 7 + 2, 4); c.quadraticCurveTo(i * 7 + 4, 9, i * 7 + 2, 14); c.stroke(); }
      c.beginPath(); c.moveTo(-26, -4); c.bezierCurveTo(-6, -11, 14, -11, 26, -4); c.lineWidth = 2.6; c.strokeStyle = L.stripe; c.stroke(); c.restore();
      body(); c.lineWidth = 3.4; c.strokeStyle = OL; c.stroke();
      // cresta di spine lungo schiena e collo
      for (let i = 0; i < 7; i++) { const x = 20 - i * 7.5, y = i < 2 ? -16 - (1 - i) * 3 : -15 + (i > 3 ? i * 0.4 : 0); c.beginPath(); c.moveTo(x + 3.5, y); c.lineTo(x - 1, y - 11 - (i % 2) * 3); c.lineTo(x - 4, y + 1); c.closePath(); fs(c, L.a1, 2); }
      genderBody(c, 32, -22, 46, -22);
      armorSet(c, body, lvl, P.shield || 0, { x: -12, sx: 8, sy: -13 });
      // zampe
      for (const [x, y, r] of [[12, 11, 0.3], [-14, 11, -0.2]]) { c.save(); c.translate(x, y); c.rotate(r + f * 0.1); c.beginPath(); c.moveTo(-3, -2); c.quadraticCurveTo(5, 6, 9, 10); c.lineWidth = 8; c.strokeStyle = OL; c.stroke(); c.lineWidth = 4.6; c.strokeStyle = L.b1; c.stroke(); for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(9, 10); c.lineTo(16, 12 + k * 3.4); c.lineWidth = 2.6; c.strokeStyle = OL; c.stroke(); } c.restore(); }
      // testa: muso, mascella, corna
      c.beginPath(); c.moveTo(40, -33); c.bezierCurveTo(50, -37, 62, -30, 69, -22); c.bezierCurveTo(63, -18, 56, -17, 47, -17); c.lineTo(41, -20); c.closePath(); fs(c, lg(c, 0, -37, 0, -16, [L.b1, L.b2]), 3);
      c.beginPath(); c.moveTo(47, -17); c.bezierCurveTo(56, -16, 64, -17, 68, -21); c.bezierCurveTo(62, -12, 52, -11, 44, -13); c.closePath(); fs(c, L.b3, 2.4);
      c.beginPath(); c.arc(64, -25, 1.5, 0, TAU); c.fillStyle = OL; c.fill();
      c.beginPath(); c.moveTo(66, -21); c.quadraticCurveTo(58, -16, 49, -19); c.lineWidth = 2.4; c.strokeStyle = OL; c.stroke();
      c.beginPath(); c.moveTo(58, -18); c.lineTo(56.6, -13.4); c.lineTo(54, -18.2); c.closePath(); fs(c, '#fff', 1.4);
      for (const [dx, dy] of [[0, 0], [8, 3]]) { c.beginPath(); c.moveTo(42 + dx, -31 + dy); c.quadraticCurveTo(30 + dx, -42 + dy, 18 + dx, -42 + dy); c.quadraticCurveTo(30 + dx, -36 + dy, 36 + dx, -26 + dy); c.closePath(); fs(c, '#f3e3b0', 2.4); }
      // occhio furbo
      c.beginPath(); c.ellipse(50, -27, 5.6, 5.2, 0, 0, TAU); fs(c, '#fff', 2.2); c.beginPath(); c.arc(51.4, -26.6, 3.5, 0, TAU); fs(c, lg(c, 0, -30, 0, -23, [L.e0, L.e1, L.e2]), 1.2);
      c.beginPath(); c.arc(52.2, -26.4, 1.8, 0, TAU); c.fillStyle = '#0a0a1c'; c.fill(); c.beginPath(); c.arc(50.2, -28.2, 1.2, 0, TAU); c.fillStyle = '#fff'; c.fill();
      c.beginPath(); c.moveTo(44.4, -29.6); c.quadraticCurveTo(50, -35, 56, -29.4); c.lineTo(56, -27.6); c.quadraticCurveTo(50, -30.2, 44.4, -27.6); c.closePath(); fs(c, L.b1, 1.8);
      c.beginPath(); c.moveTo(44, -34.6); c.quadraticCurveTo(50, -40, 58, -32.6); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
      lashes(c, 50, -27, 5.6);
      helmetSet(c, lvl, { dome: () => { c.moveTo(58, -31); c.bezierCurveTo(57, -40, 49, -43, 42, -41); c.bezierCurveTo(35, -39, 33, -33, 36, -27); c.lineTo(46, -30); c.lineTo(58, -31); }, sp: [[37, -35, -0.5, -1], [41, -40, -0.2, -1], [47, -42.5, 0, -1], [53, -41, 0.3, -1], [57, -37, 0.6, -1]], nose: [58, -31, 61, -25, 56, -28], hl: [44, -41, 52, -40, 57, -33], horns: [] });
      wing(0.05 + f * 0.45, 0.72, 0.95);
      if (boost) { const l = 34 + Math.sin(t * 40) * 9; glow(c, 80, -22, 50, '#ffb347', 0.85); c.beginPath(); c.moveTo(68, -22); c.quadraticCurveTo(68 + l * 0.6, -36, 68 + l, -22); c.quadraticCurveTo(68 + l * 0.6, -10, 68, -20); c.closePath(); fs(c, lg(c, 68, 0, 68 + l, 0, ['#ffe38a', L.a1, '#ff4a24']), 2.4); }
    },
  };


  /* --- pilota dei boss: uomo o donna, con abiti e copricapo diversi --- */
  function person(c, x, y, r, o) {
    c.save(); c.translate(x, y);
    if (o.cape) { c.beginPath(); c.moveTo(-r * 1.3, -r * 0.2); c.lineTo(-r * 1.9, r * 2.2); c.lineTo(r * 1.9, r * 2.2); c.lineTo(r * 1.3, -r * 0.2); c.closePath(); fs(c, o.cape, 3); }
    if (o.hairLong) { c.beginPath(); c.moveTo(-r * 1.05, -r * 0.4); c.quadraticCurveTo(-r * 1.5, r * 1.4, -r * 0.7, r * 1.9); c.lineTo(r * 0.7, r * 1.9); c.quadraticCurveTo(r * 1.5, r * 1.4, r * 1.05, -r * 0.4); c.closePath(); fs(c, o.hair, 3); }
    if (o.ponytail) { c.beginPath(); c.moveTo(-r * 0.8, -r * 0.2); c.quadraticCurveTo(-r * 2.2, -r * 0.4, -r * 1.7, r * 1.2); c.quadraticCurveTo(-r * 1.2, r * 0.4, -r * 0.7, r * 0.3); c.closePath(); fs(c, o.hair, 3); }
    c.beginPath(); c.moveTo(-r * 1.15, r * 2.3); c.quadraticCurveTo(-r * 1.2, r * 0.7, 0, r * 0.7); c.quadraticCurveTo(r * 1.2, r * 0.7, r * 1.15, r * 2.3); c.closePath(); fs(c, o.outfit, 3.2);
    if (o.plaid) { c.save(); c.clip(); c.strokeStyle = 'rgba(20,10,20,0.6)'; c.lineWidth = 3; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * r * 0.4, r * 0.6); c.lineTo(i * r * 0.4, r * 2.4); c.moveTo(-r * 1.3, r * (0.9 + (i + 3) * 0.25)); c.lineTo(r * 1.3, r * (0.9 + (i + 3) * 0.25)); c.stroke(); } c.restore(); }
    if (o.fur) { c.beginPath(); c.ellipse(0, r * 0.8, r * 1.2, r * 0.45, 0, 0, TAU); fs(c, '#fff', 3); }
    if (o.scarf) { c.beginPath(); c.ellipse(0, r * 0.75, r * 1.0, r * 0.3, 0, 0, TAU); fs(c, o.scarf, 2.6); }
    if (o.medals) for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-r * 0.6 + i * r * 0.35, r * 1.4, r * 0.14, 0, TAU); fs(c, '#ffd34f', 1.8); }
    if (o.scimitar) { c.beginPath(); c.moveTo(r * 1.1, r * 1.2); c.quadraticCurveTo(r * 2.3, r * 0.2, r * 1.6, -r * 1.0); c.lineWidth = 6; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#e8eef6'; c.stroke(); }
    if (o.sword) { c.beginPath(); c.moveTo(r * 1.0, r * 1.4); c.lineTo(r * 2.2, -r * 0.8); c.lineWidth = 6; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#e8eef6'; c.stroke(); }
    c.beginPath(); c.arc(0, 0, r, 0, TAU); fs(c, o.skin, 3);
    if (o.beard) { c.beginPath(); c.moveTo(-r * 0.95, r * 0.1); c.quadraticCurveTo(0, r * 2.0, r * 0.95, r * 0.1); c.quadraticCurveTo(0, r * 0.6, -r * 0.95, r * 0.1); c.closePath(); fs(c, o.beard, 2.6); }
    // occhi
    for (const sd of [-1, 1]) {
      const ex = sd * r * 0.36, ey = -r * 0.08;
      if (o.eyepatch && sd === -1) { c.beginPath(); c.arc(ex, ey, r * 0.24, 0, TAU); c.fillStyle = OL; c.fill(); c.beginPath(); c.moveTo(-r * 1.0, -r * 0.5); c.lineTo(r * 0.9, -r * 0.5 + r * 0.18); c.lineWidth = 2.4; c.strokeStyle = OL; c.stroke(); continue; }
      c.beginPath(); c.arc(ex, ey, r * 0.2, 0, TAU); c.fillStyle = o.eyesGlow ? '#ff7ae0' : '#fff'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = OL; c.stroke();
      c.beginPath(); c.arc(ex + r * 0.05, ey, r * 0.09, 0, TAU); c.fillStyle = OL; c.fill();
      if (o.woman) { c.beginPath(); c.moveTo(ex - r * 0.22, ey - r * 0.12); c.lineTo(ex - r * 0.34, ey - r * 0.26); c.moveTo(ex + r * 0.22, ey - r * 0.12); c.lineTo(ex + r * 0.34, ey - r * 0.26); c.lineWidth = 1.8; c.stroke(); }
      c.beginPath(); c.moveTo(ex - r * 0.26, ey - r * 0.32); c.lineTo(ex + r * 0.26, ey - r * 0.4 + sd * r * 0.08); c.lineWidth = 2.4; c.strokeStyle = OL; c.stroke();   // sopracciglio cattivo
    }
    if (o.monocle) { c.beginPath(); c.arc(r * 0.36, -r * 0.08, r * 0.3, 0, TAU); c.lineWidth = 2; c.strokeStyle = '#ffd34f'; c.stroke(); }
    if (o.goggles) { c.beginPath(); c.rect(-r * 0.8, -r * 0.35, r * 1.6, r * 0.5); c.fillStyle = 'rgba(120,230,255,0.55)'; c.fill(); c.lineWidth = 2.6; c.strokeStyle = OL; c.stroke(); }
    if (o.mustache) { c.beginPath(); c.moveTo(0, r * 0.3); c.quadraticCurveTo(-r * 0.6, r * 0.2, -r * 0.8, r * 0.55); c.quadraticCurveTo(-r * 0.4, r * 0.45, 0, r * 0.4); c.quadraticCurveTo(r * 0.4, r * 0.45, r * 0.8, r * 0.55); c.quadraticCurveTo(r * 0.6, r * 0.2, 0, r * 0.3); c.closePath(); fs(c, o.mustache, 2); }
    c.beginPath(); c.moveTo(-r * 0.25, r * 0.5); c.quadraticCurveTo(0, r * (o.woman ? 0.72 : 0.6), r * 0.3, r * 0.45); c.lineWidth = 2.4; c.strokeStyle = o.woman ? '#c8284a' : OL; c.stroke();
    // copricapo
    if (o.hood) { c.beginPath(); c.arc(0, -r * 0.1, r * 1.22, Math.PI * 0.85, Math.PI * 2.15); c.lineTo(r * 0.9, r * 0.2); c.lineTo(-r * 0.9, r * 0.2); c.closePath(); c.globalCompositeOperation = 'destination-over'; fs(c, o.hood, 3); c.globalCompositeOperation = 'source-over'; c.beginPath(); c.arc(0, -r * 0.9, r * 0.9, Math.PI * 1.1, Math.PI * 1.9); c.lineWidth = 8; c.strokeStyle = '#fff'; c.stroke(); }
    if (o.turban) { c.beginPath(); c.ellipse(0, -r * 0.75, r * 1.1, r * 0.7, 0, Math.PI, TAU); c.lineTo(r * 1.1, -r * 0.5); c.lineTo(-r * 1.1, -r * 0.5); c.closePath(); fs(c, o.turban, 3); c.beginPath(); c.arc(0, -r * 0.95, r * 0.18, 0, TAU); fs(c, o.gem, 2); }
    if (o.tricorn) { c.beginPath(); c.moveTo(-r * 1.6, -r * 0.45); c.lineTo(0, -r * 1.7); c.lineTo(r * 1.6, -r * 0.45); c.quadraticCurveTo(0, -r * 0.8, -r * 1.6, -r * 0.45); c.closePath(); fs(c, o.tricorn, 3); c.beginPath(); c.moveTo(r * 0.5, -r * 1.2); c.quadraticCurveTo(r * 1.5, -r * 2.2, r * 1.9, -r * 1.2); c.lineWidth = 4; c.strokeStyle = o.feather; c.stroke(); }
    if (o.hardhat) { c.beginPath(); c.arc(0, -r * 0.35, r * 1.05, Math.PI, TAU); c.closePath(); fs(c, o.hardhat, 3); c.beginPath(); c.rect(-r * 1.25, -r * 0.4, r * 2.5, r * 0.16); fs(c, shade(o.hardhat, -0.15), 2.4); }
    if (o.cap) { c.beginPath(); c.arc(0, -r * 0.4, r * 1.0, Math.PI, TAU); c.closePath(); fs(c, o.cap, 3); c.beginPath(); c.rect(-r * 1.1, -r * 0.5, r * 2.2, r * 0.2); fs(c, '#141a2e', 2.4); c.beginPath(); c.arc(0, -r * 0.85, r * 0.14, 0, TAU); fs(c, '#ffd34f', 1.8); }
    if (o.crown) { c.beginPath(); c.moveTo(-r * 0.9, -r * 0.6); c.lineTo(-r * 1.0, -r * 1.7); c.lineTo(-r * 0.45, -r * 1.1); c.lineTo(0, -r * 2.0); c.lineTo(r * 0.45, -r * 1.1); c.lineTo(r * 1.0, -r * 1.7); c.lineTo(r * 0.9, -r * 0.6); c.closePath(); fs(c, '#ffd34f', 3); c.beginPath(); c.arc(0, -r * 1.3, r * 0.13, 0, TAU); fs(c, '#ff4a8a', 1.8); }
    if (!o.hood && !o.turban && !o.tricorn && !o.hardhat && !o.cap && !o.crown && o.hair) { c.beginPath(); c.arc(0, -r * 0.2, r * 1.04, Math.PI * 1.02, Math.PI * 1.98); c.closePath(); fs(c, o.hair, 3); }
    c.restore();
  }

  /* --- nemici e boss (faccia a destra, coordinate locali) --- */
  const CREATURES = {
    skiff(c, e, t) {
      const s = e.size, P = e.pal, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0, rec = e.state === 'recover' ? 1 : 0;
      if (P.deco === 'sail') {
        c.beginPath(); c.moveTo(-s * 0.1, -s * 0.1); c.lineTo(-s * 0.1, -s * 1.5); c.lineWidth = 6; c.strokeStyle = OL; c.stroke();
        c.beginPath(); c.moveTo(-s * 0.04, -s * 1.45); c.quadraticCurveTo(s * 0.75, -s * 1.0 + Math.sin(t * 3) * 5, s * 0.6, -s * 0.2); c.lineTo(-s * 0.04, -s * 0.2); c.closePath(); fs(c, P.trim, 3.2);
      }
      if (P.deco === 'torch') {
        c.beginPath(); c.moveTo(s * 1.05, -s * 0.2); c.lineTo(s * 1.05, -s * 0.78); c.lineWidth = 6; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#8a5a3c'; c.stroke();
        glow(c, s * 1.05, -s * 0.92, s * 0.7, '#ff9a3a', 0.7);
        c.beginPath(); c.moveTo(s * 0.95, -s * 0.8); c.quadraticCurveTo(s * 1.05 + Math.sin(t * 9) * 4, -s * 1.5, s * 1.15, -s * 0.8); c.closePath(); fs(c, '#ffb03a', 2.4);
      }
      // marinaio / cacciatore
      c.beginPath(); ell(c, -s * 0.05, -s * 0.32, s * 0.24, s * 0.32); fs(c, P.accent, 3);
      c.beginPath(); c.arc(-s * 0.05, -s * 0.75, s * 0.19, 0, TAU); fs(c, '#ffd2a8', 3);
      c.beginPath(); c.moveTo(-s * 0.27, -s * 0.8); c.lineTo(-s * 0.05, -s * 1.12); c.lineTo(s * 0.18, -s * 0.8); c.closePath(); fs(c, P.hull, 2.8);
      c.beginPath(); c.arc(s * 0.06, -s * 0.76, s * 0.035, 0, TAU); c.fillStyle = OL; c.fill();
      c.beginPath(); c.moveTo(-s * 0.04, -s * 0.84); c.lineTo(s * 0.14, -s * 0.78); c.lineWidth = 2.6; c.strokeStyle = OL; c.stroke();
      c.save(); c.translate(s * 0.08, -s * 0.5); c.rotate(-0.35 - wind * 1.5 + rec * 0.7);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(s * 0.42, 0); c.lineWidth = 7; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3.6; c.strokeStyle = '#ffd2a8'; c.stroke();
      c.beginPath(); c.moveTo(s * 0.18, 0); c.lineTo(s * 1.15, 0); c.lineWidth = 5; c.strokeStyle = OL; c.stroke(); c.lineWidth = 2.4; c.strokeStyle = '#e8d3a0'; c.stroke();
      c.beginPath(); c.moveTo(s * 1.1, -s * 0.1); c.lineTo(s * 1.35, 0); c.lineTo(s * 1.1, s * 0.1); c.closePath(); fs(c, '#cfd8e6', 2.6);
      c.restore();
      // scafo
      c.beginPath(); c.moveTo(-s * 1.05, -s * 0.12); c.quadraticCurveTo(-s * 0.95, s * 0.45, -s * 0.3, s * 0.55); c.lineTo(s * 0.55, s * 0.55);
      c.quadraticCurveTo(s * 1.05, s * 0.4, s * 1.25, -s * 0.3); c.lineTo(s * 1.0, -s * 0.12); c.closePath();
      fs(c, lg(c, 0, -s * 0.15, 0, s * 0.55, [shade(P.hull, 0.2), P.hull, shade(P.hull, -0.35)]), 3.8);
      c.beginPath(); c.moveTo(-s * 1.03, -s * 0.06); c.lineTo(s * 1.1, -s * 0.1); c.lineWidth = 4; c.strokeStyle = P.trim; c.stroke();
      c.beginPath(); c.moveTo(-s * 0.85, s * 0.18); c.quadraticCurveTo(0, s * 0.3, s * 0.9, s * 0.1); c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,0.25)'; c.stroke();
    },
    barge(c, e, t) {
      const s = e.size, P = e.pal, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0, rec = e.state === 'recover' ? 1 : 0;
      c.save(); c.translate(s * 0.55, -s * 0.5); c.rotate(-0.5 - wind * 0.15);
      c.beginPath(); c.rect(-s * rec * 0.12, -s * 0.13, s * 0.95, s * 0.26); fs(c, lg(c, 0, -s * 0.13, 0, s * 0.13, [shade(P.metal, 0.3), P.metal, shade(P.metal, -0.4)]), 3.4);
      c.beginPath(); c.rect(s * 0.9 - s * rec * 0.12, -s * 0.17, s * 0.1, s * 0.34); fs(c, shade(P.metal, -0.3), 3);
      if (wind > 0.4) glow(c, s * 1.05, 0, s * 0.5, '#ff7a3a', wind);
      c.restore();
      c.beginPath(); c.rect(-s * 0.55, -s * 0.8, s * 0.9, s * 0.7); fs(c, lg(c, 0, -s * 0.8, 0, -s * 0.1, [shade(P.metal, 0.25), P.metal, shade(P.metal, -0.3)]), 3.8);
      c.beginPath(); c.rect(-s * 0.4, -s * 0.66, s * 0.3, s * 0.24); fs(c, '#243247', 3); c.beginPath(); c.rect(-s * 0.36, -s * 0.62, s * 0.1, s * 0.07); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fill();
      c.beginPath(); c.arc(s * 0.12, -s * 0.52, s * 0.15, 0, TAU); fs(c, '#ffd2a8', 3); c.beginPath(); c.moveTo(s * 0.0, -s * 0.6); c.lineTo(s * 0.28, -s * 0.52); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
      c.beginPath(); c.rect(-s * 0.75, -s * 1.25, s * 0.16, s * 0.5); fs(c, shade(P.metal, -0.4), 3);
      for (let i = 0; i < 3; i++) { const k = ((t * 0.7 + i / 3) % 1); c.beginPath(); c.arc(-s * 0.67 + k * s * 0.3, -s * 1.3 - k * s * 0.9, s * (0.12 + k * 0.2), 0, TAU); c.fillStyle = 'rgba(70,60,80,' + 0.5 * (1 - k) + ')'; c.fill(); }
      c.beginPath(); c.moveTo(-s * 1.15, -s * 0.15); c.lineTo(-s * 1.0, s * 0.55); c.lineTo(s * 1.0, s * 0.55); c.lineTo(s * 1.3, -s * 0.15); c.closePath();
      fs(c, lg(c, 0, -s * 0.15, 0, s * 0.55, [shade(P.hull, 0.1), P.hull, shade(P.hull, -0.4)]), 4);
      for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-s * 0.9 + i * s * 0.38, -s * 0.02, 3.2, 0, TAU); c.fillStyle = shade(P.metal, 0.3); c.fill(); c.lineWidth = 1.4; c.strokeStyle = OL; c.stroke(); }
      c.beginPath(); c.moveTo(-s * 1.12, s * 0.12); c.lineTo(s * 1.25, s * 0.12); c.lineWidth = 3; c.strokeStyle = P.trim; c.stroke();
      c.beginPath(); c.moveTo(-s * 0.9, -s * 0.15); c.lineTo(s * 1.15, -s * 0.15); c.lineWidth = 3.4; c.strokeStyle = shade(P.metal, 0.2); c.stroke();
    },
    raider(c, e, t) {
      const s = e.size, P = e.pal, atk = e.state === 'attack' ? 1 : 0, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0;
      if (atk) { c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 4; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-s * 1.2 - i * 30, -s * 0.25 + i * 12); c.lineTo(-s * 2.2 - i * 40, -s * 0.25 + i * 12); c.stroke(); } }
      c.beginPath(); c.moveTo(-s * 0.9, -s * 0.2); c.lineTo(-s * 0.9, -s * 0.9); c.lineTo(-s * 0.55, -s * 0.4); c.closePath(); fs(c, P.accent, 3.2);
      c.save(); c.translate(s * 0.05, -s * 0.32); c.rotate(0.35 + wind * 0.25);
      c.beginPath(); ell(c, 0, -s * 0.02, s * 0.22, s * 0.34); fs(c, P.accent, 3);
      c.beginPath(); c.arc(s * 0.1, -s * 0.46, s * 0.18, 0, TAU); fs(c, '#ffd2a8', 3);
      c.beginPath(); c.rect(s * 0.0, -s * 0.54, s * 0.3, s * 0.12); fs(c, '#1c1530', 2); c.beginPath(); c.rect(s * 0.06, -s * 0.52, s * 0.1, s * 0.05); c.fillStyle = '#7de3ff'; c.fill();
      c.restore();
      c.beginPath(); c.moveTo(-s * 1.15, -s * 0.18); c.lineTo(s * 0.8, -s * 0.18); c.quadraticCurveTo(s * 1.45, -s * 0.08, s * 1.7, -s * 0.2);
      c.quadraticCurveTo(s * 1.1, s * 0.42, s * 0.3, s * 0.5); c.lineTo(-s * 0.9, s * 0.5); c.quadraticCurveTo(-s * 1.2, s * 0.3, -s * 1.15, -s * 0.18); c.closePath();
      fs(c, lg(c, 0, -s * 0.2, 0, s * 0.5, [shade(P.hull, 0.25), P.hull, shade(P.hull, -0.4)]), 3.8);
      c.beginPath(); c.moveTo(-s * 1.0, -s * 0.05); c.lineTo(s * 1.5, -s * 0.12); c.lineWidth = 4.4; c.strokeStyle = P.trim; c.stroke();
      c.beginPath(); c.moveTo(-s * 0.6, s * 0.2); c.lineTo(s * 0.6, s * 0.14); c.lineWidth = 3; c.strokeStyle = P.accent; c.stroke();
      glow(c, -s * 1.2, -s * 0.02, s * 0.6, '#9be7ff', 0.4 + atk * 0.4);
    },
    /* ---- sette boss: ognuno con il suo mezzo e il suo pilota ---- */
    icebreaker(c, e, t) {
      const s = e.size, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0;
      // fumaiolo e fumo
      c.beginPath(); c.rect(-s * 0.7, -s * 1.55, s * 0.28, s * 0.8); fs(c, '#d8483a', 3.4);
      c.beginPath(); c.rect(-s * 0.7, -s * 1.55, s * 0.28, s * 0.14); fs(c, '#2a3550', 3);
      // scafo rompighiaccio con prua aguzza
      c.beginPath(); c.moveTo(-s * 1.7, -s * 0.3); c.lineTo(-s * 1.5, s * 0.75); c.lineTo(s * 1.2, s * 0.8); c.lineTo(s * 2.3, -s * 0.15); c.lineTo(s * 1.5, -s * 0.3); c.closePath();
      fs(c, lg(c, 0, -s * 0.3, 0, s * 0.8, ['#7aa3c4', '#4a6f94', '#243a5a']), 5);
      c.beginPath(); c.moveTo(-s * 1.6, -s * 0.05); c.lineTo(s * 2.1, -s * 0.02); c.lineWidth = 7; c.strokeStyle = '#e8483a'; c.stroke();
      // cabina bianca con oblò
      c.beginPath(); c.moveTo(-s * 1.0, -s * 0.3); c.lineTo(-s * 0.9, -s * 1.0); c.lineTo(s * 0.55, -s * 1.0); c.lineTo(s * 0.7, -s * 0.3); c.closePath(); fs(c, '#f2f7fb', 3.4);
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-s * 0.55 + i * s * 0.4, -s * 0.62, s * 0.1, 0, TAU); fs(c, '#243a5a', 2.6); }
      person(c, s * 0.45, -s * 1.15, s * 0.22, { woman: 1, skin: '#f6d2b4', hair: '#c9622a', hairLong: 1, outfit: '#f4f4f4', hood: '#fafafa', fur: 1, scarf: '#e8483a' });
      // cannone-arpioni a prua
      c.save(); c.translate(s * 1.15, -s * 0.38); c.rotate(-0.4 - wind * 0.25); c.beginPath(); c.rect(0, -s * 0.08, s * 0.8 - (e.state === 'recover' ? 8 : 0), s * 0.16); fs(c, '#6c7a8e', 3); c.restore();
      c.beginPath(); c.arc(s * 1.1, -s * 0.34, s * 0.16, 0, TAU); fs(c, '#4a5568', 3);
      glow(c, s * 2.1, -s * 0.1, s * 0.5, '#bfe6ff', 0.25);
    },
    sandskiff(c, e, t) {
      const s = e.size, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0;
      // due vele a triangolo (latine) a strisce
      for (const [x, h, col] of [[-0.5, 2.3, '#f2d9a0'], [0.55, 1.8, '#e0a050']]) {
        c.beginPath(); c.moveTo(s * x, -s * 0.2); c.lineTo(s * x, -s * h); c.lineWidth = 8; c.strokeStyle = OL; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#6a3f22'; c.stroke();
        c.beginPath(); c.moveTo(s * x + 4, -s * h); c.quadraticCurveTo(s * (x + 1.2), -s * (h * 0.55) + Math.sin(t * 2.4 + x) * 6, s * (x + 1.0), -s * 0.35); c.lineTo(s * x + 4, -s * 0.35); c.closePath(); fs(c, col, 3.6);
        c.save(); c.clip(); c.strokeStyle = 'rgba(160,60,40,0.55)'; c.lineWidth = 7; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(s * x, -s * (0.5 + i * 0.4)); c.lineTo(s * (x + 1.3), -s * (0.1 + i * 0.35)); c.stroke(); } c.restore();
      }
      // scafo basso e largo con punta ariete
      c.beginPath(); c.moveTo(-s * 1.8, -s * 0.35); c.quadraticCurveTo(-s * 1.6, s * 0.6, -s * 0.6, s * 0.7); c.lineTo(s * 1.0, s * 0.7); c.lineTo(s * 2.5, -s * 0.2); c.lineTo(s * 1.4, -s * 0.3); c.closePath();
      fs(c, lg(c, 0, -s * 0.3, 0, s * 0.7, ['#d8a860', '#a8703a', '#5a3a22']), 5);
      c.beginPath(); c.moveTo(-s * 1.7, -s * 0.1); c.lineTo(s * 2.2, -s * 0.12); c.lineWidth = 6; c.strokeStyle = '#e8c04a'; c.stroke();
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-s * 1.1 + i * s * 0.6, s * 0.22, s * 0.07, 0, TAU); fs(c, '#e8c04a', 2.4); }
      // cannoni di ottone
      for (let i = 0; i < 2; i++) { c.save(); c.translate(s * 0.1 + i * s * 0.9, -s * 0.18); c.rotate(-0.4 - wind * 0.2); c.beginPath(); c.rect(0, -s * 0.07, s * 0.6 - (e.state === 'recover' ? 8 : 0), s * 0.14); fs(c, '#d8a43a', 3); c.restore(); }
      person(c, s * 1.15, -s * 0.8, s * 0.24, { skin: '#c88a5a', outfit: '#7a2a8a', turban: '#e8e0d0', gem: '#ff4a6a', mustache: '#1c1530', scimitar: 1 });
    },
    galleon(c, e, t) {
      const s = e.size, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0;
      for (const [x, h] of [[-0.9, 2.3], [0.1, 2.5], [1.0, 2.0]]) {       // tre alberi con vele nere e fiamma
        c.beginPath(); c.moveTo(s * x, -s * 0.2); c.lineTo(s * x, -s * h); c.lineWidth = 8; c.strokeStyle = OL; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#3a2a2a'; c.stroke();
        c.beginPath(); c.moveTo(s * (x - 0.42), -s * (h - 0.2)); c.quadraticCurveTo(s * x, -s * (h - 0.5) + Math.sin(t * 2.2 + x) * 6, s * (x + 0.42), -s * (h - 0.2)); c.lineTo(s * (x + 0.4), -s * 0.9); c.quadraticCurveTo(s * x, -s * 0.75, s * (x - 0.4), -s * 0.9); c.closePath(); fs(c, '#2a2438', 3.4);
        glow(c, s * x, -s * (h * 0.55), s * 0.26, '#ff7a2a', 0.5); c.beginPath(); c.moveTo(s * x, -s * (h * 0.55) + 14); c.quadraticCurveTo(s * x - 12, -s * (h * 0.55), s * x, -s * (h * 0.55) - 18); c.quadraticCurveTo(s * x + 12, -s * (h * 0.55), s * x, -s * (h * 0.55) + 14); c.fillStyle = '#ff9a3a'; c.fill();
      }
      // scafo scuro con cannoniere rosse e polena a drago
      c.beginPath(); c.moveTo(-s * 1.8, -s * 0.5); c.quadraticCurveTo(-s * 1.7, s * 0.7, -s * 0.5, s * 0.8); c.lineTo(s * 1.0, s * 0.8); c.quadraticCurveTo(s * 1.9, s * 0.6, s * 2.2, -s * 0.3); c.lineTo(s * 1.5, -s * 0.28); c.closePath();
      fs(c, lg(c, 0, -s * 0.4, 0, s * 0.8, ['#5a3a46', '#3a2638', '#1a1020']), 5);
      for (let i = 0; i < 6; i++) { c.beginPath(); c.rect(-s * 1.3 + i * s * 0.52, s * 0.05, s * 0.2, s * 0.2); fs(c, '#ff5a2a', 2.4); glow(c, -s * 1.2 + i * s * 0.52, s * 0.15, s * 0.22, '#ff7a3a', 0.45); }
      c.beginPath(); c.moveTo(s * 2.05, -s * 0.3); c.quadraticCurveTo(s * 2.5, -s * 0.8, s * 2.35, -s * 1.1); c.lineTo(s * 2.15, -s * 0.8); c.lineTo(s * 1.95, -s * 0.28); c.closePath(); fs(c, '#6a2a3a', 3.2);
      c.beginPath(); c.arc(s * 2.3, -s * 0.95, 4, 0, TAU); c.fillStyle = '#ffd34f'; c.fill();
      for (let i = 0; i < 3; i++) { c.save(); c.translate(-s * 0.4 + i * s * 0.6, -s * 0.15); c.rotate(-0.45 - wind * 0.2); c.beginPath(); c.rect(0, -s * 0.07, s * 0.5 - (e.state === 'recover' ? 8 : 0), s * 0.14); fs(c, '#4a4458', 3); c.restore(); }
      person(c, s * 1.45, -s * 0.78, s * 0.23, { woman: 1, skin: '#f0c9a4', hair: '#d8381a', hairLong: 1, outfit: '#b8283a', tricorn: '#2a1c30', feather: '#ffd34f', eyepatch: 1, sword: 1 });
    },
    logger(c, e, t) {
      const s = e.size, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0;
      // tronchi sul retro
      for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(-s * 1.55 + i * s * 0.02, -s * 0.5 - i * s * 0.22, s * 0.12, s * 0.2, 0, 0, TAU); fs(c, '#c8985a', 2.8); c.beginPath(); c.rect(-s * 1.55, -s * 0.7 - i * s * 0.22, s * 0.9, s * 0.4); }
      c.beginPath(); c.rect(-s * 1.6, -s * 1.0, s * 0.95, s * 0.7); fs(c, '#9a6a3a', 3.2);
      // cingoli
      c.beginPath(); c.rect(-s * 1.5, s * 0.1, s * 3.0, s * 0.7); fs(c, '#2a2a34', 4); c.save(); c.clip(); c.strokeStyle = '#555568'; c.lineWidth = 3; for (let i = 0; i < 16; i++) { const x = -s * 1.5 + ((i * s * 0.2 + t * 30) % (s * 3.0)); c.beginPath(); c.moveTo(x, s * 0.1); c.lineTo(x, s * 0.8); c.stroke(); } c.restore();
      for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-s * 1.2 + i * s * 0.6, s * 0.45, s * 0.2, 0, TAU); fs(c, '#6a6a7a', 3); }
      // carrozzeria gialla
      c.beginPath(); c.moveTo(-s * 0.7, s * 0.1); c.lineTo(-s * 0.7, -s * 0.5); c.lineTo(s * 0.3, -s * 0.5); c.lineTo(s * 0.5, -s * 1.2); c.lineTo(s * 1.1, -s * 1.2); c.lineTo(s * 1.4, -s * 0.2); c.lineTo(s * 1.4, s * 0.1); c.closePath(); fs(c, lg(c, 0, -s * 1.2, 0, s * 0.1, ['#ffd34f', '#e8a42a', '#a8661a']), 4.4);
      c.beginPath(); c.moveTo(s * 0.62, -s * 1.1); c.lineTo(s * 1.0, -s * 1.1); c.lineTo(s * 1.15, -s * 0.5); c.lineTo(s * 0.5, -s * 0.5); c.closePath(); fs(c, '#cfeaff', 2.8);
      person(c, s * 0.78, -s * 0.78, s * 0.2, { skin: '#e8b48a', outfit: '#c0302a', plaid: 1, hardhat: '#ffd34f', beard: '#7a4a22' });
      c.beginPath(); c.rect(-s * 0.35, -s * 1.5, s * 0.16, s * 1.0); fs(c, '#4a4a5a', 3);
      // sega circolare in testa
      c.save(); c.translate(s * 1.85, -s * 0.32); c.rotate(t * 16 * (1 + wind));
      c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; c.lineTo(Math.cos(a) * s * 0.78, Math.sin(a) * s * 0.78); c.lineTo(Math.cos(a + 0.2) * s * 0.58, Math.sin(a + 0.2) * s * 0.58); } c.closePath(); fs(c, '#c8d0dc', 3.6);
      c.beginPath(); c.arc(0, 0, s * 0.14, 0, TAU); fs(c, '#7a8294', 3); c.restore();
      c.beginPath(); c.moveTo(s * 1.4, -s * 0.3); c.lineTo(s * 1.85, -s * 0.32); c.lineWidth = 12; c.strokeStyle = OL; c.stroke(); c.lineWidth = 6; c.strokeStyle = '#7a8294'; c.stroke();
    },
    driller(c, e, t) {
      const s = e.size, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0;
      // cristalli luminosi sul dorso
      for (const [x, h, w] of [[-1.2, 1.1, 0.2], [-0.8, 1.6, 0.26], [-0.4, 1.0, 0.18]]) { c.beginPath(); c.moveTo(s * (x - w), -s * 0.3); c.lineTo(s * x, -s * h); c.lineTo(s * (x + w), -s * 0.3); c.closePath(); fs(c, '#7cf0ff', 3); glow(c, s * x, -s * h * 0.6, s * 0.5, '#7cf0ff', 0.35); }
      // scafo largo da miniera
      c.beginPath(); c.moveTo(-s * 1.7, -s * 0.3); c.lineTo(-s * 1.6, s * 0.75); c.lineTo(s * 1.2, s * 0.8); c.lineTo(s * 1.5, -s * 0.3); c.closePath();
      fs(c, lg(c, 0, -s * 0.3, 0, s * 0.8, ['#c87a3a', '#8a4a22', '#3a2010']), 5);
      c.beginPath(); c.moveTo(-s * 1.6, -s * 0.02); c.lineTo(s * 1.4, -s * 0.02); c.lineWidth = 8; c.strokeStyle = '#ffd34f'; c.stroke();
      for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-s * 1.3 + i * s * 0.5, s * 0.4, s * 0.12, 0, TAU); fs(c, '#4a3a4a', 2.6); }
      // cupola di vetro con la pilota
      c.beginPath(); c.arc(s * 0.4, -s * 0.3, s * 0.6, Math.PI, TAU); c.closePath(); fs(c, 'rgba(180,230,255,0.55)', 3.6);
      person(c, s * 0.4, -s * 0.5, s * 0.22, { woman: 1, skin: '#e8b48a', hair: '#2a2a50', ponytail: 1, outfit: '#ff9a3a', goggles: 1, hardhat: '#ffe14a' });
      // grande trivella a cono con spirali
      c.save(); c.translate(s * 1.5, -s * 0.05);
      c.beginPath(); c.moveTo(0, -s * 0.5); c.lineTo(s * 1.25, 0); c.lineTo(0, s * 0.5); c.closePath(); fs(c, lg(c, 0, 0, s * 1.2, 0, ['#9aa4b8', '#d8e0ee']), 3.6);
      c.save(); c.clip(); c.strokeStyle = 'rgba(40,40,70,0.65)'; c.lineWidth = 5; const off = (t * 70 * (1 + wind)) % 36; for (let i = -2; i < 8; i++) { const x = i * 36 + off; c.beginPath(); c.moveTo(x, -s * 0.55); c.lineTo(x + 26, s * 0.55); c.stroke(); } c.restore(); c.restore();
      glow(c, s * 2.6, -s * 0.05, s * 0.5, '#7cf0ff', 0.3);
    },
    airship(c, e, t) {
      const s = e.size, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0;
      // pallone del dirigibile
      c.beginPath(); c.ellipse(s * 0.1, -s * 1.35, s * 2.0, s * 0.8, 0, 0, TAU); fs(c, lg(c, 0, -s * 2.2, 0, -s * 0.5, ['#9fb0c8', '#6a7a98', '#3a4660']), 5);
      c.save(); c.beginPath(); c.ellipse(s * 0.1, -s * 1.35, s * 2.0, s * 0.8, 0, 0, TAU); c.clip(); c.strokeStyle = 'rgba(20,28,50,0.55)'; c.lineWidth = 3; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(s * (0.1 + i * 0.4), -s * 2.3); c.quadraticCurveTo(s * (0.1 + i * 0.5), -s * 1.35, s * (0.1 + i * 0.4), -s * 0.4); c.stroke(); } c.restore();
      c.beginPath(); c.arc(s * 1.1, -s * 1.5, s * 0.22, 0, TAU); fs(c, '#d8483a', 3); c.beginPath(); c.moveTo(s * 1.1, -s * 1.5); c.lineTo(s * 1.3, -s * 1.5); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke();
      // pinne di coda
      c.beginPath(); c.moveTo(-s * 1.8, -s * 1.35); c.lineTo(-s * 2.5, -s * 2.0); c.lineTo(-s * 2.2, -s * 1.3); c.lineTo(-s * 2.5, -s * 0.7); c.closePath(); fs(c, '#5a6a88', 3.4);
      // elica
      c.save(); c.translate(-s * 2.2, -s * 0.55); const k = Math.sin(t * 40); c.beginPath(); c.ellipse(0, 0, 5, s * 0.4 * Math.abs(k) + 3, 0, 0, TAU); fs(c, '#d8e0ee', 2.6); c.restore();
      // cavi e gondola
      c.strokeStyle = OL; c.lineWidth = 4; for (const x of [-0.6, 0.6]) { c.beginPath(); c.moveTo(s * x, -s * 0.6); c.lineTo(s * x, -s * 0.32); c.stroke(); }
      c.beginPath(); c.moveTo(-s * 1.2, -s * 0.3); c.quadraticCurveTo(-s * 1.1, s * 0.7, -s * 0.3, s * 0.75); c.lineTo(s * 0.9, s * 0.75); c.quadraticCurveTo(s * 1.6, s * 0.6, s * 1.7, -s * 0.3); c.closePath(); fs(c, lg(c, 0, -s * 0.3, 0, s * 0.8, ['#a8573a', '#7a3a26', '#3a1c14']), 5);
      c.beginPath(); c.rect(-s * 0.5, -s * 0.28, s * 1.4, s * 0.22); fs(c, '#cfeaff', 2.8);
      for (let i = 0; i < 2; i++) { c.save(); c.translate(-s * 0.3 + i * s * 0.9, s * 0.05); c.rotate(-0.4 - wind * 0.2); c.beginPath(); c.rect(0, -s * 0.07, s * 0.55 - (e.state === 'recover' ? 8 : 0), s * 0.14); fs(c, '#6a7488', 3); c.restore(); }
      person(c, s * 0.2, -s * 0.5, s * 0.21, { skin: '#f0c9a4', outfit: '#3a4a70', cap: '#2a3450', monocle: 1, mustache: '#bdbdc8', medals: 1 });
    },
    mothership(c, e, t) {
      const s = e.size, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0, pulse = 0.5 + 0.5 * Math.sin(t * 4);
      glow(c, 0, s * 0.2, s * 2.4, '#ff7ac8', 0.2 + wind * 0.2 + pulse * 0.08);
      // cupola con l'imperatrice
      c.beginPath(); c.arc(s * 0.1, -s * 0.2, s * 0.95, Math.PI, TAU); c.closePath(); fs(c, 'rgba(200,170,255,0.5)', 3.8);
      glow(c, s * 0.1, -s * 0.6, s * 0.9, '#c060ff', 0.25);
      person(c, s * 0.1, -s * 0.72, s * 0.26, { woman: 1, skin: '#e8d4f0', hair: '#ff3aa8', hairLong: 1, outfit: '#5a1a8a', crown: 1, cape: '#2a0a4a', eyesGlow: 1 });
      // disco con luci
      c.beginPath(); c.ellipse(0, s * 0.1, s * 2.4, s * 0.55, 0, 0, TAU); fs(c, lg(c, 0, -s * 0.4, 0, s * 0.7, ['#6a4a98', '#3a2468', '#1a0c38']), 5.4);
      c.beginPath(); c.ellipse(0, s * 0.08, s * 2.4, s * 0.55, 0, Math.PI * 1.05, Math.PI * 1.95); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.6)'; c.stroke();
      for (let i = 0; i < 9; i++) { const a = Math.PI * (0.08 + i * 0.105); const x = Math.cos(a + Math.PI) * s * 2.0, y = s * 0.12 + Math.sin(a) * s * 0.3; const on = (i + Math.floor(t * 4)) % 2; c.beginPath(); c.arc(x, y, s * 0.07, 0, TAU); fs(c, on ? '#ffd34f' : '#ff7ac8', 2.2); }
      // cannoni al plasma sul bordo
      for (const x of [-1.5, 0.9]) { c.save(); c.translate(s * x, -s * 0.05); c.rotate(-0.5 - wind * 0.2); c.beginPath(); c.rect(0, -s * 0.08, s * 0.7 - (e.state === 'recover' ? 8 : 0), s * 0.16); fs(c, '#8a60c8', 3); c.restore(); }
      c.beginPath(); c.ellipse(0, s * 0.62, s * 0.8, s * 0.18, 0, 0, TAU); fs(c, '#ff7ac8', 2.6);
    },
    ship(c, e, t) {
      const s = e.size, P = e.pal, wind = e.state === 'wind' ? 1 - e.wt / e.windDur : 0;
      for (const x of [-0.55, 0.5]) {
        c.beginPath(); c.moveTo(s * x, -s * 0.2); c.lineTo(s * x, -s * 2.2); c.lineWidth = 8; c.strokeStyle = OL; c.stroke(); c.lineWidth = 4; c.strokeStyle = '#8a5a3c'; c.stroke();
        c.beginPath(); c.moveTo(s * x + 3, -s * 2.15); c.quadraticCurveTo(s * (x + 0.95), -s * 1.6 + Math.sin(t * 2.4 + x) * 8, s * (x + 0.8), -s * 0.7); c.lineTo(s * x + 3, -s * 0.7); c.closePath();
        fs(c, x < 0 ? P.trim : shade(P.trim, -0.12), 3.6);
      }
      c.beginPath(); c.moveTo(-s * 0.55, -s * 2.2); c.lineTo(-s * 0.55 - s * 0.7 + Math.sin(t * 5) * 6, -s * 2.05); c.lineTo(-s * 0.55, -s * 1.85); c.closePath(); fs(c, P.accent, 3);
      // cannoni
      for (let i = 0; i < 3; i++) { c.save(); c.translate(-s * 0.2 + i * s * 0.55, -s * 0.12); c.rotate(-0.45 - wind * 0.2); c.beginPath(); c.rect(0, -s * 0.07, s * 0.55 - (e.state === 'recover' ? 8 : 0), s * 0.14); fs(c, P.metal, 3); c.restore(); }
      // capitano
      c.beginPath(); ell(c, s * 1.05, -s * 0.5, s * 0.22, s * 0.32); fs(c, P.accent, 3.2);
      c.beginPath(); c.arc(s * 1.05, -s * 0.98, s * 0.2, 0, TAU); fs(c, '#ffd2a8', 3.2);
      c.beginPath(); c.moveTo(s * 0.78, -s * 1.05); c.lineTo(s * 1.05, -s * 1.5); c.lineTo(s * 1.32, -s * 1.05); c.closePath(); fs(c, shade(P.hull, -0.2), 3);
      c.beginPath(); c.moveTo(s * 0.92, -s * 1.0); c.lineTo(s * 1.15, -s * 0.94); c.lineWidth = 3.6; c.strokeStyle = OL; c.stroke();
      c.beginPath(); c.arc(s * 1.14, -s * 0.97, 3.4, 0, TAU); c.fillStyle = '#fff'; c.fill();
      // scafo
      c.beginPath(); c.moveTo(-s * 1.7, -s * 0.3); c.quadraticCurveTo(-s * 1.55, s * 0.7, -s * 0.5, s * 0.8); c.lineTo(s * 0.9, s * 0.8);
      c.quadraticCurveTo(s * 1.75, s * 0.6, s * 2.0, -s * 0.5); c.lineTo(s * 1.55, -s * 0.28); c.lineTo(s * 1.3, -s * 0.25); c.lineTo(-s * 1.4, -s * 0.22); c.closePath();
      fs(c, lg(c, 0, -s * 0.3, 0, s * 0.8, [shade(P.hull, 0.2), P.hull, shade(P.hull, -0.45)]), 5);
      c.beginPath(); c.moveTo(-s * 1.55, -s * 0.12); c.lineTo(s * 1.9, -s * 0.3); c.lineWidth = 6; c.strokeStyle = P.trim; c.stroke();
      for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(-s * 1.2 + i * s * 0.45, s * 0.18, s * 0.07, 0, TAU); c.fillStyle = '#243247'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = OL; c.stroke(); }
      glow(c, s * 0.1, -s * 0.1, s * 1.5, P.accent, 0.12 + wind * 0.2);
    },
    urchin(c, e, t) {
      const s = e.size, n = 16;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + t * 0.25;
        c.beginPath(); c.moveTo(Math.cos(a - 0.13) * s * 0.8, Math.sin(a - 0.13) * s * 0.8);
        c.lineTo(Math.cos(a) * s * 1.5, Math.sin(a) * s * 1.5); c.lineTo(Math.cos(a + 0.13) * s * 0.8, Math.sin(a + 0.13) * s * 0.8);
        c.closePath(); fs(c, '#2f1c58', 2.8);
      }
      c.beginPath(); c.arc(0, 0, s * 0.85, 0, TAU); fs(c, lg(c, 0, -s, 0, s, ['#8a62d6', '#5b3a8c', '#3a2368']), 3.6);
      c.beginPath(); ell(c, -s * 0.3, -s * 0.4, s * 0.3, s * 0.12, -0.6); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fill();
      eye(c, -s * 0.28, -s * 0.05, s * 0.2, true); eye(c, s * 0.3, -s * 0.05, s * 0.2, true);
      c.beginPath(); c.moveTo(-s * 0.3, s * 0.38); c.lineTo(-s * 0.1, s * 0.3); c.lineTo(s * 0.1, s * 0.4); c.lineTo(s * 0.3, s * 0.3); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
    },
    scarab(c, e, t) {
      const s = e.size;
      for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) {
        const x0 = -s * 0.5 + i * s * 0.45, w = Math.sin(t * 7 + i) * 4;
        c.beginPath(); c.moveTo(x0, sd * s * 0.5); c.lineTo(x0 + w, sd * s * 0.95); c.lineWidth = 7; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#1b6b6a'; c.stroke();
      }
      c.beginPath(); c.arc(s * 0.85, 0, s * 0.34, 0, TAU); fs(c, '#2a2f3a', 3);
      c.beginPath(); c.moveTo(s * 1.1, -s * 0.18); c.lineTo(s * 1.5, -s * 0.38); c.moveTo(s * 1.1, s * 0.18); c.lineTo(s * 1.5, s * 0.38); c.lineWidth = 5; c.strokeStyle = OL; c.stroke();
      c.beginPath(); ell(c, 0, 0, s * 1.0, s * 0.78); fs(c, lg(c, 0, -s * 0.8, 0, s * 0.8, ['#58d6c8', '#1f9a96', '#146a72']), 3.8);
      c.beginPath(); c.moveTo(-s * 0.95, 0); c.lineTo(s * 0.95, 0); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
      c.beginPath(); ell(c, -s * 0.3, -s * 0.46, s * 0.4, s * 0.12, -0.2); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fill();
      c.beginPath(); ell(c, -s * 0.3, s * 0.4, s * 0.3, s * 0.1, 0.2); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fill();
      eye(c, s * 0.9, -s * 0.1, s * 0.12, true);
    },
    golem(c, e, t) {
      const s = e.size;
      for (const sd of [-1, 1]) { c.beginPath(); ell(c, s * 0.55, sd * s * 0.95, s * 0.4, s * 0.34); fs(c, '#3a2c46', 3.4); }
      c.beginPath(); c.moveTo(-s * 0.9, -s * 0.2); c.lineTo(-s * 0.6, -s * 0.9); c.lineTo(s * 0.2, -s * 1.0); c.lineTo(s * 0.9, -s * 0.55);
      c.lineTo(s * 1.0, s * 0.3); c.lineTo(s * 0.5, s * 0.95); c.lineTo(-s * 0.4, s * 1.0); c.lineTo(-s * 0.95, s * 0.5); c.closePath();
      fs(c, lg(c, -s, -s, s, s, ['#5b4a70', '#352a42', '#1d1526']), 4);
      c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,130,40,' + (0.7 + 0.25 * Math.sin(t * 5 + e.t)) + ')'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-s * 0.5, -s * 0.7); c.lineTo(-s * 0.2, -s * 0.2); c.lineTo(-s * 0.5, s * 0.2); c.lineTo(-s * 0.3, s * 0.7);
      c.moveTo(s * 0.1, -s * 0.8); c.lineTo(s * 0.35, -s * 0.3); c.lineTo(s * 0.1, s * 0.4); c.stroke(); c.restore();
      c.beginPath(); c.moveTo(-s * 0.9, -s * 0.2); c.lineTo(-s * 0.6, -s * 0.9); c.lineTo(s * 0.2, -s * 1.0); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2.5; c.stroke();
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const x of [0.15, 0.58]) { c.beginPath(); c.moveTo(s * x, -s * 0.1); c.lineTo(s * (x + 0.22), -s * 0.2); c.lineTo(s * (x + 0.2), 0); c.closePath(); c.fillStyle = '#ffae3a'; c.fill(); }
      c.restore();
      glow(c, s * 0.4, -s * 0.1, s * 0.7, '#ff8a2a', 0.3);
    },
  };

  // sprite dei nemici: assets/enemies/e_<tipo>.png (una posa, rivolto a destra, sfondo trasparente); se manca si usa il disegno procedurale

  /* sprite temporaneo: serve per i lampi bianchi del colpo e per le crepe, che restano dentro il corpo */
  const SC = document.createElement('canvas'); SC.width = SC.height = 760;
  const SX = SC.getContext('2d');

  function cracksFor(e) {
    if (e.ck) return e.ck;
    const r = DS.rng(e.id * 7919 + 13), out = [];
    for (let i = 0; i < 5; i++) {
      let x = (r() - 0.5) * e.size * 1.2, y = (r() - 0.5) * e.size * 1.0;
      const pts = [[x, y]];
      for (let j = 0; j < 4; j++) { x += (r() - 0.5) * e.size * 0.6; y += (r() - 0.3) * e.size * 0.5; pts.push([x, y]); }
      out.push(pts);
    }
    return (e.ck = out);
  }

  function enemySprite(e, t) {
    const c = SX, cs = SC.width;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cs, cs);
    c.translate(cs / 2, cs / 2);
    const wsp = !e.boss && DS.worldId ? DS.Assets.get('w_' + DS.worldId + '_' + (e.deep ? 'deep' : e.hazard ? 'hazard' : e.kind)) : null;
    if (wsp) {                                      // sprite per mondo: striscia di 4 pose (0 base, 1 movimento, 2 attacco, 3 stordito)
      const cw = wsp.width / 4, ch = wsp.height;
      const fr = e.stun > 0 ? 3 : e.deep ? (e.state === 'recover' && e.rt > 0.5 ? 2 : e.hitT > 0 ? 0 : Math.abs(e.vx) > 8 ? Math.floor(t * 5 + e.id) % 2 : 0) : e.state === 'wind' || e.state === 'attack' ? 2 : e.hitT > 0 ? 0 : Math.floor(t * (e.hazard ? 2 : 3.4) + e.id) % 2;
      const k = (e.size * (e.deep ? 3.6 : e.hazard ? 2.3 : 3.4)) / cw;
      c.save(); if (WLEFT[DS.worldId + '_' + e.kind]) c.scale(-1, 1);
      const dy = e.hazard ? -ch * k / 2 : e.size * 0.35 - ch * k + 14 * k;
      c.drawImage(wsp, fr * cw, 0, cw, ch, -cw * k / 2, dy, cw * k, ch * k);
      if (e.hitT > 0) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,255,255,' + Math.min(0.85, e.hitT * 7) + ')'; c.fillRect(-cs / 2, -cs / 2, cs, cs); c.globalCompositeOperation = 'source-over'; }
      c.restore();
      return;
    }
    const sheet = DS.Assets.get('s_' + e.kind);
    if (sheet) {                                    // foglio 4x3 di stati: 0-1 base, 2 mira, 3 sparo, 4 scatto, 5 scudo, 6-7 danneggiata, 8 colpo, 9 cannone rovente
      const cw = sheet.width / 4, ch = sheet.height / 3, hpf = e.hp / e.maxHp, gun = e.kind === 'barge';
      let fr;
      if (e.hitT > 0) fr = e.armor > 0 ? 5 : 8;
      else if (e.state === 'wind') fr = gun ? 9 : 2;
      else if (e.state === 'recover') fr = e.mode === 'summon' && e.boss ? 9 : 3;
      else if (e.state === 'attack') fr = 4;
      else fr = hpf < 0.25 ? 7 : hpf < 0.5 ? 6 : Math.floor(t * 1.6 + e.id) % 2;
      const bb = (DS.SPR && DS.SPR['e_' + e.kind] && DS.SPR['e_' + e.kind][0]) || [0, 0, 400, 300, 0, 0], k = (e.size * (e.boss ? 3.3 : 3.4) * (e.kind === 'logger' ? 0.74 : e.kind === 'driller' ? 0.8 : e.kind === 'airship' ? 0.85 : 1)) / cw;
      c.save(); if (e.kind !== 'driller' && e.kind !== 'airship' && e.kind !== 'mothership') c.scale(-1, 1);   // i fogli guardano a sinistra (tranne la trivella, che guarda a destra)
      c.drawImage(sheet, (fr % 4) * cw, Math.floor(fr / 4) * ch, cw, ch, -cw * k / 2, -(bb[3] * ch / 300) * k + e.size * 0.35, cw * k, ch * k);
      c.restore();
      return;
    }
    const img = DS.Assets.get('e_' + e.kind);
    if (img) { const k = (e.size * (e.boss ? 3.2 : 2.8)) / Math.max(img.width, img.height); c.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); }
    else CREATURES[e.kind](c, e, t);
    c.globalCompositeOperation = 'source-atop';
    const fr = e.hp / e.maxHp;
    const nc = fr < 0.35 ? 5 : fr < 0.6 ? 3 : fr < 0.85 ? 1 : 0;
    if (nc) {
      const ck = cracksFor(e);
      for (let i = 0; i < nc; i++) {
        c.beginPath(); ck[i].forEach((p, j) => (j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
        c.strokeStyle = 'rgba(20,10,30,0.85)'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1; c.stroke();
      }
    }
    if (e.hitT > 0) { c.fillStyle = 'rgba(255,255,255,' + Math.min(0.9, e.hitT * 7) + ')'; c.fillRect(-cs / 2, -cs / 2, cs, cs); }
    if (e.state === 'wind') { c.fillStyle = 'rgba(255,50,50,' + (0.14 + 0.16 * Math.sin(t * 28)) + ')'; c.fillRect(-cs / 2, -cs / 2, cs, cs); }
    c.globalCompositeOperation = 'source-over';
  }

  /* ---------------------------------------------------------------- disegno principale */
  let vigCache = null, vigKey = '';

  function draw(ctx, G, V) {
    DS.worldId = G.world.id; DS.worldMinion = G.world.boss && (G.world.boss.minion === 'mix' ? 'shark' : G.world.boss.minion);
    const w = G.world, wc = worldCache(w, ctx), cam = G.cam, VW = V.VW, VH = V.VH, t = G.t;
    const sy0 = VH / 2 - cam.y;                  // y della superficie sullo schermo
    const fy = sy0 + DS.FLOOR;                    // y del fondale
    const ox = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0, oy = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
    ctx.save(); ctx.translate(ox, oy);

    /* cielo */
    const sg = ctx.createLinearGradient(0, Math.min(sy0 - 520, 0), 0, Math.max(sy0, 60));
    sg.addColorStop(0, w.sky[0]); sg.addColorStop(0.55, w.sky[1]); sg.addColorStop(1, w.sky[2]);
    ctx.fillStyle = sg; ctx.fillRect(-20, -20, VW + 40, VH + 40);
    // sole + alone
    const sunX = VW * 0.72 - cam.x * 0.03, sunY = sy0 - 300 - cam.y * 0.02;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const sgr = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 360);
    sgr.addColorStop(0, rgba(w.sun, 0.8)); sgr.addColorStop(0.08, rgba(w.sun, 0.4)); sgr.addColorStop(1, rgba(w.sun, 0));
    ctx.fillStyle = sgr; ctx.fillRect(sunX - 430, sunY - 430, 860, 860);
    ctx.restore();
    // nuvole morbide lontane
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 611 - cam.x * 0.06 + t * (4 + i)) % (VW + 600) + VW + 600) % (VW + 600) - 300;
      const cyy = sy0 - 150 - (i % 3) * 70 - cam.y * 0.03;
      const cg = ctx.createRadialGradient(cx, cyy, 4, cx, cyy, 150);
      cg.addColorStop(0, rgba(w.horizon, 0.55)); cg.addColorStop(1, rgba(w.horizon, 0));
      ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(cx, cyy, 190, 52, 0, 0, TAU); ctx.fill();
    }
    // foschia all'orizzonte
    const hz = ctx.createLinearGradient(0, sy0 - 220, 0, sy0 + 10);
    hz.addColorStop(0, rgba(w.horizon, 0)); hz.addColorStop(1, rgba(w.horizon, 0.85));
    ctx.fillStyle = hz; ctx.fillRect(-20, sy0 - 230, VW + 40, 250);

    /* parallasse sopra la superficie: 2 livelli (il 3° è sott'acqua e in primo piano) */
    layerAbove(ctx, wc.far, w.far, 0.12, sy0 + 6, cam, VW, t);
    const hz2 = ctx.createLinearGradient(0, sy0 - 260, 0, sy0 + 4);
    hz2.addColorStop(0, rgba(w.horizon, 0)); hz2.addColorStop(1, rgba(w.horizon, 0.55));
    ctx.fillStyle = hz2; ctx.fillRect(-20, sy0 - 262, VW + 40, 270);
    layerAbove(ctx, wc.mid, w.mid, 0.3, sy0 + 4, cam, VW, t);

    /* il mezzo: acqua / sabbia / lava */
    const wpath = () => {
      ctx.beginPath(); ctx.moveTo(-20, sy0 + DS.surfY(cam.x - VW / 2 - 20, t));
      for (let x = -20; x <= VW + 20; x += 10) ctx.lineTo(x, sy0 + DS.surfY(cam.x + x - VW / 2, t));
      ctx.lineTo(VW + 20, VH + 40); ctx.lineTo(-20, VH + 40); ctx.closePath();
    };
    ctx.save(); wpath(); ctx.clip();
    const mg = ctx.createLinearGradient(0, sy0, 0, sy0 + DS.FLOOR);
    mg.addColorStop(0, w.med[0]); mg.addColorStop(0.1, w.med[1]); mg.addColorStop(0.4, w.med[2]); mg.addColorStop(1, w.med[3]);
    ctx.fillStyle = mg; ctx.fillRect(-20, sy0 - 20, VW + 40, DS.FLOOR + VH);
    // strato sottile più chiaro vicino alla superficie
    const topg = ctx.createLinearGradient(0, sy0, 0, sy0 + 220);
    topg.addColorStop(0, rgba(w.foam, 0.28)); topg.addColorStop(1, rgba(w.foam, 0));
    ctx.fillStyle = topg; ctx.fillRect(-20, sy0, VW + 40, 230);
    // facce / caustiche, due livelli con parallasse diversa
    const drawPat = (pat, size, f, drift, alpha) => {
      const px = -(((cam.x * f + drift) % size) + size) % size, py = -(((cam.y * f * 0.8 + drift * 0.3) % size) + size) % size;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(px, py); ctx.fillStyle = pat;
      ctx.fillRect(-4, -4, VW + size + 8, VH + size + 8); ctx.restore();
    };
    drawPat(wc.p1, wc.t1.width, 0.55, t * 6, 0.9);
    drawPat(wc.p2, wc.t2.width, 0.8, -t * 9, 0.55);
    if (wc.grain) {
      if (!wc.pg) wc.pg = ctx.createPattern(wc.grain, 'repeat');
      drawPat(wc.pg, 256, 1.0, 0, 1);
    }
    // raggi di luce
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const x = ((i * 463 + t * 11 - cam.x * 0.25) % (VW + 500) + VW + 500) % (VW + 500) - 250;
      const wd = 36 + (i % 3) * 22, len = 1100;
      const g = ctx.createLinearGradient(0, sy0, 0, sy0 + len);
      g.addColorStop(0, w.shaft); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(x, sy0); ctx.lineTo(x + wd, sy0); ctx.lineTo(x + wd + 240, sy0 + len); ctx.lineTo(x + 90, sy0 + len); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (w.heat) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) {
        const bx = ((i * 397 - cam.x * 0.45 + Math.sin(t * 0.4 + i) * 60) % (VW + 500) + VW + 500) % (VW + 500) - 250;
        const by2 = sy0 + 160 + ((i * 331 + 97) % 1900) - cam.y * 0.45 * 0;
        const sy2 = by2 - (cam.y - 0) * 0.0 ;
        const r = 170 + (i % 3) * 60, a = 0.16 + 0.1 * Math.sin(t * 1.3 + i * 2);
        const gy = sy0 + ((i * 331 + 97) % 1900) ;
        const g = ctx.createRadialGradient(bx, gy, 4, bx, gy, r);
        g.addColorStop(0, 'rgba(255,170,60,' + a + ')'); g.addColorStop(1, 'rgba(255,90,20,0)');
        ctx.fillStyle = g; ctx.fillRect(bx - r, gy - r, r * 2, r * 2);
      }
      ctx.restore();
    }
    // fondale lontano (nebbia)
    layerUnder(ctx, wc.uf, w.underFar, 0.4, fy, cam, VW, t, 0.75);
    // particelle dietro
    drawParticles(ctx, G, V, false);
    ctx.restore(); // fine clip

    /* entità */
    drawItems(ctx, G, V);
    drawFood(ctx, G, V);
    drawHearts(ctx, G, V);
    drawPellets(ctx, G, V);
    drawMines(ctx, G, V);
    drawWind(ctx, G, V);
    for (const e of G.enemies) if (!e.boss) drawEnemy(ctx, e, G, V);
    if (G.boss) drawEnemy(ctx, G.boss, G, V);
    drawMinions(ctx, G, V);
    drawProjs(ctx, G, V);
    drawPlayer(ctx, G, V);

    /* velo del mezzo sopra le entità sommerse + profondità */
    ctx.save(); wpath(); ctx.clip();
    const top = Math.max(sy0, -20);
    ctx.fillStyle = rgba(w.med[1], 0.1); ctx.fillRect(-20, top, VW + 40, VH + 60 - top);
    const dk = clamp(cam.y / 2000, 0, 0.5) * (w.darkK === undefined ? 1 : w.darkK);
    ctx.fillStyle = 'rgba(4,10,30,' + dk + ')'; ctx.fillRect(-20, top, VW + 40, VH + 60 - top);
    layerUnder(ctx, wc.un, w.underNear, 1.25, fy + 40, cam, VW, t, 1);
    // suolo del fondale
    if (fy < VH + 20) {
      ctx.fillStyle = gradV(ctx, fy - 10, fy + 120, shade(w.med[3], -0.1), shade(w.med[3], -0.6));
      ctx.fillRect(-20, fy, VW + 40, VH);
    }
    drawParticles(ctx, G, V, true);
    ctx.restore();

    /* linea di schiuma sulla superficie */
    ctx.beginPath();
    for (let x = -20; x <= VW + 20; x += 8) {
      const y = sy0 + DS.surfY(cam.x + x - VW / 2, t);
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(w.foam, 0.95); ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = rgba(w.foam, 0.28); ctx.lineWidth = 11; ctx.stroke();

    drawTexts(ctx, G, V);
    ctx.restore();

    /* vignetta e lampo di danno */
    const key = VW + 'x' + VH;
    if (vigKey !== key) {
      vigKey = key;
      vigCache = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.45, VW / 2, VH / 2, Math.max(VW, VH) * 0.75);
      vigCache.addColorStop(0, 'rgba(8,10,30,0)'); vigCache.addColorStop(1, 'rgba(8,10,30,0.5)');
    }
    ctx.fillStyle = vigCache; ctx.fillRect(0, 0, VW, VH);
    if (G.flash > 0) { ctx.fillStyle = 'rgba(255,60,60,' + Math.min(0.4, G.flash) + ')'; ctx.fillRect(0, 0, VW, VH); }
    if (G.white > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.6, G.white) + ')'; ctx.fillRect(0, 0, VW, VH); }
  }

  /* ---------------------------------------------------------------- entità */
  function sxy(G, V, x, y) { return [x - G.cam.x + V.VW / 2, y - G.cam.y + V.VH / 2]; }

  function drawEnemy(ctx, e, G, V) {
    const [sx, sy] = sxy(G, V, e.x, e.y);
    const m = e.size * 3.2;
    if (sx < -m || sx > V.VW + m || sy < -m || sy > V.VH + m) return;
    const t = G.t;
    // telegrafo dell'attacco
    if (e.state === 'wind') {
      const k = 1 - e.wt / e.windDur;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,70,60,' + (0.45 + 0.4 * Math.sin(t * 30)) + ')'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sx, sy, e.r * (2.4 - k * 0.9), 0, TAU); ctx.stroke();
      ctx.setLineDash([14, 10]); ctx.lineWidth = 3;
      if (e.mode === 'lunge') {
        const dir = G.P.x > e.x ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dir * 620, sy); ctx.stroke();
      } else if (e.mode !== 'rain' && e.mode !== 'summon') {
        const [tx, ty] = sxy(G, V, e.tx, e.ty);                 // dove cadrà l'arpione
        ctx.setLineDash([]); ctx.beginPath(); ctx.arc(tx, ty, 26, 0, TAU); ctx.moveTo(tx - 36, ty); ctx.lineTo(tx + 36, ty); ctx.moveTo(tx, ty - 36); ctx.lineTo(tx, ty + 36); ctx.stroke();
      }
      ctx.restore();
      ctx.font = '900 ' + (e.boss ? 54 : 34) + 'px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 7; ctx.strokeStyle = OL; ctx.strokeText('!', sx, sy - e.r * 1.9 - 6);
      ctx.fillStyle = '#ff5a4a'; ctx.fillText('!', sx, sy - e.r * 1.9 - 6);
    }
    enemySprite(e, t);
    const sh = e.state === 'wind' ? Math.sin(t * 50) * 2.2 : 0;
    const paint = (alpha) => {
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(sx + sh, sy);
      if (e.surface) ctx.rotate(clamp((DS.surfY(e.x + 34, t) - DS.surfY(e.x - 34, t)) / 68 * 5, -0.3, 0.3) + Math.sin(t * 1.7 + e.id) * 0.03);
      else ctx.rotate(clamp(e.vy * 0.0006, -0.35, 0.35) * e.face);
      ctx.scale(e.face, 1);
      if (e.state === 'attack' && !e.surface) ctx.scale(1.12, 0.9);
      ctx.drawImage(SC, -SC.width / 2, -SC.height / 2); ctx.restore();
    };
    if (e.surface) {
      // la barca sta sul filo dell'acqua: sopra è piena, sotto la linea si vede appena (sommersa)
      const wl = DS.surfY(e.x, t) - G.cam.y + V.VH / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(-80, -80, V.VW + 160, wl + 80); ctx.clip(); paint(1); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(-80, wl, V.VW + 160, V.VH + 200); ctx.clip(); paint(0.32); ctx.restore();
    } else paint(1);
    // barra vita con scia bianca del danno recente
    const bw = Math.max(52, e.size * (e.boss ? 1.4 : 1.6)), bh = e.boss ? 0 : 7, by = sy - e.r - (e.surface ? 44 : 26);
    if (!e.boss) {
      ctx.fillStyle = 'rgba(20,12,40,0.8)'; roundRect(ctx, sx - bw / 2 - 2, by - 2, bw + 4, bh + 4, 5); ctx.fill();
      ctx.fillStyle = '#ffffff'; roundRect(ctx, sx - bw / 2, by, bw * clamp(e.lag / e.maxHp, 0, 1), bh, 3); ctx.fill();
      const f = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = f > 0.5 ? '#6be06b' : f > 0.25 ? '#ffc24a' : '#ff5a4a'; roundRect(ctx, sx - bw / 2, by, bw * f, bh, 3); ctx.fill();
      ctx.font = '800 13px "Trebuchet MS",sans-serif'; ctx.textAlign = 'left'; ctx.lineWidth = 4; ctx.strokeStyle = OL;
      const hpt = 'HP ' + Math.ceil(e.hp); ctx.strokeText(hpt, sx + bw / 2 + 6, by + 8); ctx.fillStyle = '#fff'; ctx.fillText(hpt, sx + bw / 2 + 6, by + 8);
    }
    if (e.armor > 0 && !e.boss) {
      ctx.font = '800 12px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = OL;
      ctx.strokeText('ARMATURA', sx, by - 8); ctx.fillStyle = '#cfe3ff'; ctx.fillText('ARMATURA', sx, by - 8);
    }
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); if (w <= 0 || h <= 0) { ctx.beginPath(); return; }
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawPlayer(ctx, G, V) {
    const P = G.P, w = G.world, t = G.t;
    const [sx, sy] = sxy(G, V, P.x, P.y);
    // scia
    if (P.trail.length > 2) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      const hot = P.dive || P.boostT > 0;
      for (let i = 1; i < P.trail.length; i++) {
        const a = P.trail[i - 1], b = P.trail[i], k = i / P.trail.length;
        ctx.strokeStyle = rgba(hot ? '#ffe9a0' : w.accent, k * (hot ? 0.55 : 0.25));
        ctx.lineWidth = (hot ? 24 : 12) * k * P.scale;
        ctx.beginPath(); ctx.moveTo(a.x - G.cam.x + V.VW / 2, a.y - G.cam.y + V.VH / 2); ctx.lineTo(b.x - G.cam.x + V.VW / 2, b.y - G.cam.y + V.VH / 2); ctx.stroke();
      }
      ctx.restore();
    }
    if (P.inv > 0 && Math.floor(P.inv * 16) % 2 === 0) ctx.globalAlpha = 0.4;
    if (w.heat) glow(ctx, sx, sy, 70 * P.scale, '#fff2c0', 0.28);
    ctx.save(); ctx.translate(sx, sy);
    ctx.rotate(P.ang);
    ctx.scale(P.face, 1);
    const sq = clamp(Math.hypot(P.vx, P.vy) / 1600, 0, 0.22);
    ctx.scale((1 + sq + P.sq) * P.scale, (1 - sq * 0.6 - P.sq * 0.7) * P.scale);
    const img = DS.Assets.get('gelo_' + w.id);
    if (img) { const k = 90 / Math.max(img.width, img.height) * 1.6; ctx.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); }
    else FORMS[w.form](ctx, P, t);
    ctx.restore(); ctx.globalAlpha = 1;
    if (P.dive) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) { const x = sx + i * 14 * P.scale, l = 60 + ((i * 37) & 31); ctx.beginPath(); ctx.moveTo(x, sy - 30 * P.scale - l); ctx.lineTo(x, sy - 30 * P.scale); ctx.stroke(); }
      ctx.restore();
    }
  }

  function drawItems(ctx, G, V) {
    for (const it of G.items) {
      const [sx, sy] = sxy(G, V, it.x, it.y + Math.sin(G.t * 3) * 6);
      if (sx < 40 || sx > V.VW - 40 || sy < 40 || sy > V.VH - 40) {       // fuori schermo: freccia sul bordo
        const ax = clamp(sx, 50, V.VW - 50), ay = clamp(sy, 60, V.VH - 50), ang = Math.atan2(sy - ay, sx - ax);
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -20); ctx.lineTo(-6, 0); ctx.lineTo(-14, 20); ctx.closePath();
        fs(ctx, G.world.gem, 3.4); ctx.restore();
      }
      const img = DS.Assets.get('gemma');
      glow(ctx, sx, sy, 90, G.world.gem, 0.7);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.sin(G.t * 2) * 0.12);
      if (img) ctx.drawImage(img, -36, -36, 72, 72);
      else {
        ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(24, -10); ctx.lineTo(16, 26); ctx.lineTo(-16, 26); ctx.lineTo(-24, -10); ctx.closePath();
        fs(ctx, lg(ctx, -24, -32, 24, 26, [shade(G.world.gem, 0.6), G.world.gem, shade(G.world.gem, -0.35)]), 3.6);
        ctx.beginPath(); ctx.moveTo(-24, -10); ctx.lineTo(24, -10); ctx.moveTo(0, -32); ctx.lineTo(-7, -10); ctx.lineTo(-16, 26); ctx.moveTo(0, -32); ctx.lineTo(7, -10); ctx.lineTo(16, 26);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.8; ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const a = G.t * 2 + i * 1.57, x = sx + Math.cos(a) * 44, y = sy + Math.sin(a * 1.3) * 30;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
  }


  function drawHearts(ctx, G, V) {
    for (const h of G.hearts) {
      const [sx, sy0] = sxy(G, V, h.x, h.y), sy = sy0 + Math.sin(G.t * 3 + h.x) * 8;
      if (sx < -60 || sx > V.VW + 60 || sy < -60 || sy > V.VH + 60) continue;
      if (h.life < 5 && Math.floor(h.life * 6) % 2) continue;
      glow(ctx, sx, sy, 70, '#ff5d7d', 0.55);
      ctx.save(); ctx.translate(sx, sy); const k = 1 + Math.sin(G.t * 6) * 0.07; ctx.scale(k * 1.15, k * 1.15);
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.bezierCurveTo(-30, -4, -16, -28, 0, -12); ctx.bezierCurveTo(16, -28, 30, -4, 0, 14);
      fs(ctx, lg(ctx, 0, -22, 0, 14, ['#ffb0c2', '#ff4d6d', '#c9184a']), 3.6);
      ctx.beginPath(); ctx.ellipse(-9, -10, 5, 3, -0.6, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); ctx.restore();
    }
  }

  function drawWind(ctx, G, V) {
    const wv = DS.windAt(G.world, G.t);
    if (!G.world.wind || G.state === 'menu') return;
    const a = Math.min(1, Math.abs(wv) / 200);
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,' + (0.18 + 0.25 * a) + ')'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 16; i++) {
      const sp = 260 + (i % 5) * 70, len = 30 + Math.abs(wv) * 0.22 + (i % 3) * 14;
      const x = (((i * 211 + G.t * wv * 1.6 * (1 + (i % 4) * 0.2)) % (V.VW + 300)) + V.VW + 300) % (V.VW + 300) - 150, y = 60 + ((i * 97) % 520);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.sign(wv) * len, y + Math.sin(G.t + i) * 3); ctx.stroke();
    }
    ctx.restore();
  }
  function drawMinions(ctx, G, V) {
    for (const m of G.minions) {
      const [sx, sy] = sxy(G, V, m.x, m.y);
      if (sx < -80 || sx > V.VW + 80 || sy < -80 || sy > V.VH + 80) continue;
      ctx.save(); ctx.translate(sx, sy);
      const wmi = m.kind === DS.worldMinion ? DS.Assets.get('w_' + DS.worldId + '_minion') : null;
      if (wmi) {
        const cw = wmi.width / 4, ch = wmi.height, fr = m.kind === 'missile' ? 0 : Math.floor(m.t * 6) % 2, W = m.kind === 'missile' ? 150 : m.kind === 'saw' ? 120 : 190, k = W / cw;
        if (m.kind !== 'saw') { ctx.scale(m.vx >= 0 ? 1 : -1, 1); ctx.rotate(clamp(Math.atan2(m.vy, Math.abs(m.vx) + 60) * 0.7, -0.9, 0.9)); } else ctx.rotate(Math.sin(m.t * 20) * 0.12);
        ctx.drawImage(wmi, fr * cw, 0, cw, ch, -cw * k / 2, -ch * k / 2, cw * k, ch * k); ctx.restore(); continue;
      }
      const mim = DS.Assets.get('e_' + m.kind);
      if (mim) { const f = m.vx >= 0 ? 1 : -1; ctx.scale(f, 1); ctx.rotate(clamp(Math.atan2(m.vy, Math.abs(m.vx) + 60) * 0.7, -0.9, 0.9)); const k = (m.kind === 'missile' ? 110 : 130) / Math.max(mim.width, mim.height); ctx.drawImage(mim, -mim.width * k / 2, -mim.height * k / 2, mim.width * k, mim.height * k); ctx.restore(); continue; }
      if (m.kind === 'shark') {
        const f = m.vx >= 0 ? 1 : -1; ctx.scale(f, 1); ctx.rotate(clamp(Math.atan2(m.vy, Math.abs(m.vx) + 60) * 0.7, -0.8, 0.8));
        const w = Math.sin(m.t * 12) * 6;
        ctx.beginPath(); ctx.moveTo(-46, 0); ctx.lineTo(-64, -22 + w); ctx.lineTo(-58, 0); ctx.lineTo(-64, 22 + w); ctx.closePath(); fs(ctx, '#6a7a94', 3);
        ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(8, -44); ctx.lineTo(18, -16); ctx.closePath(); fs(ctx, '#6a7a94', 3);
        ctx.beginPath(); ctx.moveTo(-48, 2); ctx.quadraticCurveTo(-6, -26, 44, -4); ctx.quadraticCurveTo(50, 4, 42, 10); ctx.quadraticCurveTo(0, 26, -48, 2); ctx.closePath(); fs(ctx, lg(ctx, 0, -24, 0, 24, ['#8da0bc', '#5a6a88', '#3a4660']), 3.4);
        ctx.beginPath(); ctx.moveTo(-30, 8); ctx.quadraticCurveTo(0, 24, 40, 8); ctx.quadraticCurveTo(0, 16, -30, 8); ctx.fillStyle = '#e8eef6'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(24, 8); for (let i = 0; i < 4; i++) { ctx.lineTo(28 + i * 4, 14); ctx.lineTo(30 + i * 4, 8); } ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = OL; ctx.stroke();
        ctx.beginPath(); ctx.arc(26, -4, 4.4, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.beginPath(); ctx.arc(27, -4, 2, 0, TAU); ctx.fillStyle = OL; ctx.fill();
        ctx.beginPath(); ctx.moveTo(19, -11); ctx.lineTo(32, -7); ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
      } else if (m.kind === 'mole') {
        const f = m.vx >= 0 ? 1 : -1; ctx.scale(f, 1); ctx.rotate(clamp(Math.atan2(m.vy, Math.abs(m.vx) + 60) * 0.8, -1.2, 1.2));
        glow(ctx, 0, 0, 60, '#ff7a3a', 0.25);
        ctx.beginPath(); ell(ctx, 0, 0, 30, 22); fs(ctx, lg(ctx, 0, -22, 0, 22, ['#b8c0cc', '#7a8496', '#444c5e']), 3.4);
        ctx.beginPath(); ctx.rect(-14, -8, 18, 10); fs(ctx, '#ff9a3a', 2.4);
        ctx.save(); ctx.translate(30, 0); ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(26, 0); ctx.lineTo(0, 12); ctx.closePath(); fs(ctx, '#d8dee8', 3);
        ctx.clip(); ctx.strokeStyle = 'rgba(40,40,70,0.7)'; ctx.lineWidth = 3; const o = (m.t * 90) % 12; for (let i = -2; i < 4; i++) { ctx.beginPath(); ctx.moveTo(i * 12 + o, -14); ctx.lineTo(i * 12 + o + 8, 14); ctx.stroke(); } ctx.restore();
        ctx.beginPath(); ctx.arc(14, -8, 4.6, 0, TAU); ctx.fillStyle = '#ff3a3a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = OL; ctx.stroke();
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-8 + i * 10, 18); ctx.lineTo(-12 + i * 10, 28 + Math.sin(m.t * 14 + i) * 3); ctx.lineWidth = 4; ctx.strokeStyle = OL; ctx.stroke(); }
      } else if (m.kind === 'missile') {
        ctx.rotate(m.ang); glow(ctx, -26, 0, 34, '#ffb347', 0.8);
        ctx.beginPath(); ctx.moveTo(-34, 0); ctx.quadraticCurveTo(-50 - Math.random() * 10, 0, -62 - Math.random() * 14, 0); ctx.lineWidth = 9; ctx.strokeStyle = '#ffb347'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-26, -8); ctx.lineTo(-38, -20); ctx.lineTo(-18, -8); ctx.closePath(); fs(ctx, '#d8483a', 2.4); ctx.beginPath(); ctx.moveTo(-26, 8); ctx.lineTo(-38, 20); ctx.lineTo(-18, 8); ctx.closePath(); fs(ctx, '#d8483a', 2.4);
        ctx.beginPath(); ctx.moveTo(-30, -8); ctx.lineTo(14, -8); ctx.quadraticCurveTo(34, 0, 14, 8); ctx.lineTo(-30, 8); ctx.closePath(); fs(ctx, '#f2f2f6', 3); ctx.beginPath(); ctx.rect(-6, -8, 8, 16); ctx.fillStyle = '#d8483a'; ctx.fill();
      } else {
        ctx.rotate(m.ang); glow(ctx, 0, 0, 56, '#cfe0ff', 0.25);
        ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); ctx.lineTo(Math.cos(a + 0.22) * 24, Math.sin(a + 0.22) * 24); } ctx.closePath(); fs(ctx, '#c8d0dc', 3.4);
        ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); fs(ctx, '#7a8294', 2.6);
      }
      ctx.restore();
    }
  }

  function drawPellets(ctx, G, V) {
    const P = G.P;
    for (const q of G.pellets) {
      const [sx, sy] = sxy(G, V, q.x, q.y);
      if (sx < -40 || sx > V.VW + 40 || sy < -40 || sy > V.VH + 40) continue;
      if (q.pow) {
        const k = 1 + Math.sin(G.t * 8 + q.ph) * 0.18;
        glow(ctx, sx, sy, 62 * k, '#ffe38a', 0.75);
        ctx.beginPath(); ctx.arc(sx, sy, 15 * k, 0, TAU); fs(ctx, lg(ctx, sx, sy - 15, sx, sy + 15, ['#fffbe0', '#ffd34f', '#e0901a']), 3);
        ctx.beginPath(); ctx.arc(sx - 5, sy - 5, 4, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
      } else {
        glow(ctx, sx, sy, 28, '#ffe38a', 0.6);
        ctx.beginPath(); ctx.arc(sx, sy, 9, 0, TAU); ctx.fillStyle = '#fff2b8'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = OL; ctx.stroke();
      }
    }
    if (P.power > 0) { const [px, py] = sxy(G, V, P.x, P.y); glow(ctx, px, py, 120 * P.scale + Math.sin(G.t * 14) * 10, '#ffd34f', 0.55); }
  }

  function drawMines(ctx, G, V) {
    for (const m of G.mines) {
      const [sx, sy] = sxy(G, V, m.x, m.y + Math.sin(G.t * 1.6 + m.ph) * 8);
      if (sx < -60 || sx > V.VW + 60 || sy < -60 || sy > V.VH + 60) continue;
      const blink = Math.sin(G.t * 7 + m.ph) > 0.3;
      glow(ctx, sx, sy, 60, '#b05cff', 0.4);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(G.t * 0.4 + m.ph);
      for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-6, -20); ctx.lineTo(0, -34); ctx.lineTo(6, -20); ctx.closePath(); fs(ctx, '#7a5aa8', 2.4); }
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); fs(ctx, lg(ctx, -22, -22, 22, 22, ['#8a6cc0', '#3b1d6a', '#1e0d3a']), 3.4);
      ctx.restore();
      glow(ctx, sx, sy, blink ? 26 : 10, '#ff5a6a', blink ? 0.95 : 0.4);
      ctx.beginPath(); ctx.arc(sx, sy, 5, 0, TAU); ctx.fillStyle = blink ? '#ff8a96' : '#7a2a3a'; ctx.fill();
    }
  }
  function drawFood(ctx, G, V) {
    const t = G.t;
    for (const f of G.food) {
      const [sx, sy] = sxy(G, V, f.x, f.y), s = f.size;
      if (sx < -s * 3 || sx > V.VW + s * 3 || sy < -s * 3 || sy > V.VH + s * 3) continue;
      if (f.tier === 2) glow(ctx, sx, sy, s * 2.6, f.col, 0.35);
      ctx.save(); ctx.translate(sx, sy); ctx.scale(f.face, 1);
      const lw = Math.max(1.6, s * 0.12), dark = shade(f.col, -0.38), lite = shade(f.col, 0.5);
      if (f.kind === 'fish') {
        const wag = Math.sin(t * 9 + f.id) * s * 0.28;
        ctx.beginPath(); ctx.moveTo(-s * 0.7, 0); ctx.lineTo(-s * 1.4, -s * 0.55 + wag); ctx.lineTo(-s * 1.2, wag * 0.3); ctx.lineTo(-s * 1.4, s * 0.55 + wag); ctx.closePath(); fs(ctx, dark, lw);
        ctx.beginPath(); ell(ctx, 0, 0, s, s * 0.62); fs(ctx, lg(ctx, 0, -s * 0.62, 0, s * 0.62, [lite, f.col, dark]), lw);
        ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.55); ctx.lineTo(-s * 0.4, -s * 0.95); ctx.lineTo(s * 0.3, -s * 0.5); ctx.closePath(); fs(ctx, dark, lw * 0.8);
      } else if (f.kind === 'grub') {
        for (let i = 3; i >= 0; i--) { const x = -i * s * 0.62, y = Math.sin(t * 6 - i * 0.9 + f.id) * s * 0.2, r = s * (0.62 - i * 0.05); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); fs(ctx, lg(ctx, 0, y - r, 0, y + r, [lite, f.col, dark]), lw); }
        ctx.beginPath(); ctx.moveTo(s * 0.5, -s * 0.5); ctx.lineTo(s * 0.8, -s * 0.9); ctx.moveTo(s * 0.3, -s * 0.6); ctx.lineTo(s * 0.4, -s * 1.0); ctx.lineWidth = lw * 0.8; ctx.strokeStyle = OL; ctx.stroke();
      } else {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.8); g.addColorStop(0, rgba(f.col, 0.55)); g.addColorStop(1, rgba(f.col, 0)); ctx.fillStyle = g; ctx.fillRect(-s * 2, -s * 2, s * 4, s * 4); ctx.restore();
        ctx.beginPath(); ctx.moveTo(-s * 0.6, 0); ctx.quadraticCurveTo(-s * 1.2, -s * 0.5 + Math.sin(t * 8 + f.id) * s * 0.3, -s * 1.8, Math.sin(t * 7 + f.id) * s * 0.4); ctx.quadraticCurveTo(-s * 1.2, s * 0.5, -s * 0.6, s * 0.2); ctx.closePath(); fs(ctx, f.col, lw * 0.8);
        ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, TAU); fs(ctx, lg(ctx, 0, -s, 0, s, [lite, f.col, dark]), lw);
      }
      const ex = f.kind === 'grub' ? s * 0.3 : s * 0.42, ey = f.kind === 'grub' ? -s * 0.12 : -s * 0.14, er = Math.max(1.8, s * 0.2);
      ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.beginPath(); ctx.arc(ex + er * 0.3, ey, er * 0.55, 0, TAU); ctx.fillStyle = OL; ctx.fill();
      ctx.restore();
    }
  }

  function drawProjs(ctx, G, V) {
    const wpj = DS.Assets.get('w_' + G.world.id + '_proj'), pmap = PROJ[G.world.id];
    const tim = DS.Assets.get('torp');
    for (const p of G.projs) {
      const [sx, sy] = sxy(G, V, p.x, p.y);
      if (p.kind === 'torp' && tim) {                // siluri e proiettili dei mezzi del sottosuolo
        glow(ctx, sx, sy, 44, p.tf === 2 ? 'rgba(255,150,60,1)' : p.tf === 3 ? 'rgba(255,90,220,1)' : 'rgba(120,215,255,1)', 0.45);
        ctx.save(); ctx.translate(sx, sy);
        if (p.spin) { ctx.rotate(G.t * 14); ctx.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 17 : 26, a = i * Math.PI / 8; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); fs(ctx, '#aab4c6', 3); ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fillStyle = '#4a5468'; ctx.fill(); }
        else { const cw = tim.width / 4, k = 190 / cw; ctx.rotate(Math.atan2(p.vy, p.vx)); ctx.drawImage(tim, p.tf * cw, 0, cw, tim.height, -cw * k / 2, -tim.height * k / 2, cw * k, tim.height * k); }
        ctx.restore(); continue;
      }
      if (wpj && pmap && (p.kind === 'bullet' || p.kind === 'ball' || p.g && p.kind !== 'bomb')) {      // proiettili del mondo (frecce, colpi, palle di cannone)
        const fi = p.kind === 'bullet' ? pmap.bullet : p.kind === 'ball' ? pmap.ball : pmap.arrow, cw = wpj.width / 4, ch = wpj.height, W = p.kind === 'ball' ? p.r * 6.2 : p.kind === 'bullet' ? 120 : 150, k = W / cw;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.atan2(p.vy, p.vx)); ctx.drawImage(wpj, fi * cw, 0, cw, ch, -cw * k / 2, -ch * k / 2, cw * k, ch * k); ctx.restore(); continue;
      }
      if (p.kind === 'bullet') {                    // colpo di fucile: traccia luminosa
        const a = Math.atan2(p.vy, p.vx); glow(ctx, sx, sy, 36, p.col || '#ffd34f', 0.7);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(a); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(6, 0); ctx.lineWidth = 9; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 4.5; ctx.strokeStyle = p.core || '#fff3b0'; ctx.stroke(); ctx.restore(); continue;
      }
      if (p.kind === 'bomb') {                      // bomba viola: fa devolvere
        const k = 1 + Math.sin(G.t * 16) * 0.12;
        glow(ctx, sx, sy, p.r * 4.2 * k, '#b05cff', 0.8);
        ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, TAU); fs(ctx, lg(ctx, sx - p.r, sy - p.r, sx + p.r, sy + p.r, ['#a57cd8', '#5b2a9a', '#2a1050']), 3);
        ctx.lineWidth = 3.2; ctx.strokeStyle = '#ffe9ff'; ctx.lineCap = 'round';
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx + sd * 3, sy - 6); ctx.lineTo(sx + sd * 8, sy - 1); ctx.moveTo(sx + sd * 8, sy - 6); ctx.lineTo(sx + sd * 3, sy - 1); ctx.lineWidth = 2; ctx.stroke(); }
        glow(ctx, sx + p.r * 0.6, sy - p.r * 1.1, 18, '#ffe38a', 0.95); continue;
      }
      if (p.kind === 'ball') {                      // palla di cannone con miccia
        ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, TAU); fs(ctx, lg(ctx, sx - p.r, sy - p.r, sx + p.r, sy + p.r, ['#6b6280', '#2b2438', '#14101e']), 3);
        ctx.beginPath(); ctx.arc(sx - p.r * 0.35, sy - p.r * 0.35, p.r * 0.25, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
        glow(ctx, sx + p.r * 0.7, sy - p.r * 0.9, 20, '#ff9a3a', 0.9);
        continue;
      }
      if (p.g) {                                   // freccia in volo
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.atan2(p.vy, p.vx)); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(10, 0); ctx.lineWidth = 7; ctx.strokeStyle = OL; ctx.stroke(); ctx.lineWidth = 3.2; ctx.strokeStyle = '#e8d3a0'; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-38, -7); ctx.moveTo(-30, 0); ctx.lineTo(-38, 7); ctx.lineWidth = 3; ctx.strokeStyle = G.world.boatPal.accent; ctx.stroke();
        ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(28, 0); ctx.lineTo(8, 8); ctx.closePath(); fs(ctx, '#d8e2f0', 2.6);
        ctx.restore(); continue;
      }
      glow(ctx, sx, sy, p.r * 3.4, p.col, 0.65);
      ctx.beginPath(); ctx.arc(sx, sy, p.r, 0, TAU); ctx.fillStyle = shade(p.col, 0.45); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = OL; ctx.stroke();
      ctx.beginPath(); ctx.arc(sx - p.r * 0.3, sy - p.r * 0.3, p.r * 0.3, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
    }
  }

  function drawParticles(ctx, G, V, front) {
    for (const p of G.parts) {
      if (!!p.front !== front) continue;
      const [sx, sy] = sxy(G, V, p.x, p.y);
      if (sx < -80 || sx > V.VW + 80 || sy < -80 || sy > V.VH + 80) continue;
      const k = p.life / p.max;
      switch (p.type) {
        case 'bubble':
          ctx.beginPath(); ctx.arc(sx, sy, p.size, 0, TAU); ctx.strokeStyle = 'rgba(255,255,255,' + 0.5 * Math.min(1, k * 3) + ')'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,' + 0.12 * Math.min(1, k * 3) + ')'; ctx.fill();
          ctx.beginPath(); ctx.arc(sx - p.size * 0.35, sy - p.size * 0.35, p.size * 0.22, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,' + 0.7 * Math.min(1, k * 3) + ')'; ctx.fill();
          break;
        case 'mote':
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,230,170,' + 0.5 * Math.min(1, k * 3) + ')';
          ctx.beginPath(); ctx.arc(sx, sy, p.size, 0, TAU); ctx.fill(); ctx.restore(); break;
        case 'ember':
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,' + (140 + (p.size * 20 | 0)) + ',50,' + 0.8 * k + ')';
          ctx.beginPath(); ctx.arc(sx, sy, p.size * (0.5 + k * 0.5), 0, TAU); ctx.fill(); ctx.restore(); break;
        case 'splash':
          ctx.beginPath(); ctx.arc(sx, sy, p.size * (0.4 + k * 0.6), 0, TAU); ctx.fillStyle = rgba(p.col || '#ffffff', 0.9 * k); ctx.fill(); break;
        case 'spark':
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(255,240,170,' + k + ')'; ctx.lineWidth = p.size; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - p.vx * 0.04, sy - p.vy * 0.04); ctx.stroke(); ctx.restore(); break;
        case 'ring':
          ctx.beginPath(); ctx.ellipse(sx, sy, p.size * (1 - k) + 6, (p.size * (1 - k) + 6) * 0.45, 0, 0, TAU);
          ctx.strokeStyle = 'rgba(255,255,255,' + 0.8 * k + ')'; ctx.lineWidth = 6 * k + 1; ctx.stroke(); break;
        case 'smoke':
          ctx.beginPath(); ctx.arc(sx, sy, p.size * (1.6 - k * 0.6), 0, TAU); ctx.fillStyle = 'rgba(60,50,70,' + 0.35 * k + ')'; ctx.fill(); break;
        case 'debris':
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(p.life * 7); ctx.fillStyle = rgba(p.col || '#ffffff', k); ctx.strokeStyle = 'rgba(28,21,48,' + k + ')'; ctx.lineWidth = 1.6;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size); ctx.restore(); break;
      }
    }
  }

  function drawTexts(ctx, G, V) {
    for (const tx of G.texts) {
      const [sx, sy] = sxy(G, V, tx.x, tx.y);
      const k = tx.life / tx.max, pop = k > 0.85 ? 1 + (k - 0.85) * 4 : 1;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(pop, pop); ctx.globalAlpha = Math.min(1, k * 3);
      ctx.font = '900 ' + tx.size + 'px "Trebuchet MS","Arial Rounded MT Bold",sans-serif'; ctx.textAlign = 'center';
      ctx.lineJoin = 'round'; ctx.lineWidth = tx.size * 0.22; ctx.strokeStyle = OL; ctx.strokeText(tx.txt, 0, 0);
      ctx.fillStyle = tx.col; ctx.fillText(tx.txt, 0, 0); ctx.restore();
    }
  }

  for (const k of Object.keys(FORMS)) { const proc = FORMS[k]; FORMS[k] = function (c, P, t) { if (!drawSprite(k, c, P, t)) proc(c, P, t); }; }
  DS.Render = { draw, shade, forms: FORMS, creatures: CREATURES, drawMinions, drawEnemy, looks: LOOKS, setLook };
})();
