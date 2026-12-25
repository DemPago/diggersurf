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
  function spires(ctx, sx, fy, s, col, t) {
    const w = s.w, h = s.h;
    ctx.beginPath(); ctx.moveTo(sx - w / 2, fy + 60); ctx.lineTo(sx - w * 0.42, fy);
    ctx.lineTo(sx - w * 0.14, fy - h * 0.7); ctx.lineTo(sx + (s.v - 0.5) * w * 0.1, fy - h);
    ctx.lineTo(sx + w * 0.18, fy - h * 0.55); ctx.lineTo(sx + w * 0.42, fy); ctx.lineTo(sx + w / 2, fy + 60); ctx.closePath();
    ctx.fillStyle = gradV(ctx, fy - h, fy, shade(col, 0.1), col); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,120,40,' + (0.25 + 0.15 * Math.sin(t * 2 + s.v * 9)) + ')'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx - w * 0.05, fy - h * 0.1); ctx.lineTo(sx + w * 0.02, fy - h * 0.45); ctx.lineTo(sx - w * 0.04, fy - h * 0.8); ctx.stroke();
    ctx.restore();
  }

  function layerAbove(ctx, list, o, f, by, cam, VW, t) {
    const k0 = Math.floor((cam.x * f - VW / 2 - 700) / PERIOD), k1 = Math.floor((cam.x * f + VW / 2 + 700) / PERIOD);
    for (let k = k0; k <= k1; k++) for (const s of list) {
      const sx = k * PERIOD + s.x - cam.x * f + VW / 2;
      if (sx + s.w < -60 || sx - s.w > VW + 60) continue;
      if (o.kind === 'iceberg') iceberg(ctx, sx, by, s, o);
      else if (o.kind === 'dune') dune(ctx, sx, by, s, o);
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
      else spires(ctx, sx, fy, s, o.col, t);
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

  /* --- Gelo (3 forme) --- */
  const FORMS = {
    fish(c, P, t) {
      const sp = clamp(Math.hypot(P.vx, P.vy) / 700, 0, 1);
      const wag = Math.sin(t * (8 + sp * 10)) * (5 + sp * 6);
      c.beginPath(); c.moveTo(-20, 0);
      c.quadraticCurveTo(-34, -4 + wag * 0.3, -48, -19 + wag);
      c.quadraticCurveTo(-41, wag * 0.5, -48, 19 + wag);
      c.quadraticCurveTo(-34, 4 + wag * 0.3, -20, 0); fs(c, '#ff7a45', 3);
      c.beginPath(); c.moveTo(-8, -17); c.quadraticCurveTo(2, -37, 18, -17); c.closePath(); fs(c, '#ff6a3a', 3);
      c.beginPath(); ell(c, 0, 0, 32, 22); fs(c, lg(c, 0, -22, 0, 22, ['#ffc08a', '#ff9460', '#ea693a']), 3.4);
      c.save(); c.beginPath(); ell(c, 0, 0, 31, 21); c.clip();
      c.beginPath(); ell(c, 4, 18, 32, 12); c.fillStyle = '#ffe7c4'; c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-10, -14); c.quadraticCurveTo(-4, -2, -10, 12); c.stroke();
      c.beginPath(); c.moveTo(-1, -17); c.quadraticCurveTo(5, -3, -1, 14); c.stroke();
      c.restore();
      c.save(); c.translate(-2, 7); c.rotate(Math.sin(t * 9) * 0.35);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-12, 8, -18, 16); c.quadraticCurveTo(-2, 14, 4, 3); c.closePath(); fs(c, '#ff6a3a', 2.6); c.restore();
      eye(c, 17, -6, 6.4);
      c.beginPath(); c.moveTo(27, 5); c.quadraticCurveTo(31, 6, 31, 2); c.lineWidth = 2.4; c.strokeStyle = OL; c.stroke();
      c.beginPath(); c.ellipse(0, 0, 28.5, 19, 0, Math.PI * 1.08, Math.PI * 1.55);
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2.4; c.stroke();
    },
    mole(c, P, t) {
      c.beginPath(); c.moveTo(-24, 4); c.quadraticCurveTo(-42, 4, -44, -12); c.lineWidth = 6; c.strokeStyle = OL; c.stroke();
      c.lineWidth = 3; c.strokeStyle = '#d99061'; c.stroke();
      c.beginPath(); ell(c, 0, 0, 32, 24); fs(c, lg(c, 0, -24, 0, 24, ['#e8a070', '#c97b4a', '#9c5632']), 3.4);
      c.save(); c.beginPath(); ell(c, 0, 0, 31, 23); c.clip();
      c.beginPath(); ell(c, 3, 19, 30, 12); c.fillStyle = '#ffe7c4'; c.fill(); c.restore();
      c.beginPath(); ell(c, -8, -22, 7, 9, -0.3); fs(c, '#c97b4a', 2.8);
      c.beginPath(); ell(c, -8, -22, 3.4, 5, -0.3); c.fillStyle = '#f2a99a'; c.fill();
      c.beginPath(); c.moveTo(24, -4); c.lineTo(44, 3); c.lineTo(24, 12); c.closePath(); fs(c, '#e8a070', 3);
      c.beginPath(); ell(c, 44, 3, 5.4, 4.6); fs(c, '#f26d84', 2.6);
      eye(c, 13, -6, 5.4);
      c.beginPath(); c.arc(14, -13, 11, Math.PI * 1.05, Math.PI * 1.95); c.lineWidth = 4.5; c.strokeStyle = OL; c.stroke();
      c.lineWidth = 2; c.strokeStyle = '#7de3ff'; c.stroke();
      for (let i = 0; i < 2; i++) {
        c.save(); c.translate(16, 14 + i * 3); c.rotate(Math.sin(t * 17 + i * 1.6) * 0.55 + 0.5);
        c.beginPath(); ell(c, 8, 0, 11, 6); fs(c, '#d99061', 2.8);
        for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(16, -4 + k * 4); c.lineTo(25, -5 + k * 5); c.lineWidth = 3.4; c.strokeStyle = OL; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = '#ffe7c4'; c.stroke(); }
        c.restore();
      }
      c.beginPath(); c.ellipse(0, 0, 28.5, 20.5, 0, Math.PI * 1.08, Math.PI * 1.55);
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2.4; c.stroke();
    },
    bird(c, P, t) {
      glow(c, 0, 0, 60, '#ffb347', 0.45);
      const f = Math.sin(t * 14);
      for (let i = -1; i <= 1; i++) {
        c.beginPath(); c.moveTo(-18, i * 6);
        c.quadraticCurveTo(-34, i * 10 + f * 3, -52 + Math.abs(i) * 6, i * 14 + Math.sin(t * 9 + i) * 6);
        c.quadraticCurveTo(-34, i * 4 + 5, -18, i * 6 + 4); fs(c, i === 0 ? '#ff5a2a' : '#ff8a30', 2.8);
      }
      c.beginPath(); ell(c, 0, 0, 26, 22); fs(c, lg(c, 0, -22, 0, 22, ['#ffe27a', '#ffb03a', '#f07a22']), 3.4);
      c.save(); c.beginPath(); ell(c, 0, 0, 25, 21); c.clip();
      c.beginPath(); ell(c, 4, 15, 26, 11); c.fillStyle = '#fff0b8'; c.fill(); c.restore();
      c.beginPath(); c.moveTo(6, -20); c.quadraticCurveTo(10, -38, 20, -34); c.quadraticCurveTo(15, -28, 18, -18); c.closePath(); fs(c, '#ff5a2a', 2.8);
      c.beginPath(); c.moveTo(22, -2); c.lineTo(40, 4); c.lineTo(22, 10); c.closePath(); fs(c, '#ffd95a', 3);
      eye(c, 12, -5, 5.6);
      c.save(); c.translate(-6, -2); c.rotate(-0.5 + f * 0.8);
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-14, -34, -4, -54); c.quadraticCurveTo(12, -34, 14, -6); c.closePath(); fs(c, lg(c, 0, 0, 0, -54, ['#ff7a30', '#ff4a24', '#ffb03a']), 3);
      c.restore();
      c.beginPath(); c.ellipse(0, 0, 22.5, 19, 0, Math.PI * 1.1, Math.PI * 1.55); c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2.2; c.stroke();
    },
  };

  /* --- nemici e boss (faccia a destra, coordinate locali) --- */
  const CREATURES = {
    jelly(c, e, t) {
      const s = e.size, pulse = 1 + Math.sin(t * 4 + e.t) * 0.07;
      for (let i = 0; i < 5; i++) {
        const x0 = (-0.7 + i * 0.35) * s;
        c.beginPath(); c.moveTo(x0, s * 0.2);
        for (let j = 1; j <= 6; j++) c.lineTo(x0 + Math.sin(t * 3 + i + j * 0.7) * s * 0.14 * (j / 6), s * 0.2 + j * s * 0.2);
        c.lineWidth = 7; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#f0a5ff'; c.stroke();
      }
      c.save(); c.scale(1, pulse);
      c.beginPath(); c.moveTo(-s, s * 0.28); c.bezierCurveTo(-s * 1.08, -s * 1.2, s * 1.08, -s * 1.2, s, s * 0.28);
      c.quadraticCurveTo(s * 0.75, s * 0.55, s * 0.5, s * 0.28); c.quadraticCurveTo(s * 0.25, s * 0.55, 0, s * 0.28);
      c.quadraticCurveTo(-s * 0.25, s * 0.55, -s * 0.5, s * 0.28); c.quadraticCurveTo(-s * 0.75, s * 0.55, -s, s * 0.28); c.closePath();
      fs(c, lg(c, 0, -s, 0, s * 0.5, ['#ffd6f0', '#e59bff', '#b56cf0']), 3.6);
      c.beginPath(); ell(c, -s * 0.35, -s * 0.55, s * 0.28, s * 0.12, -0.5); c.fillStyle = 'rgba(255,255,255,0.65)'; c.fill();
      c.restore();
      eye(c, -s * 0.28, -s * 0.12, s * 0.15, true); eye(c, s * 0.28, -s * 0.12, s * 0.15, true);
      glow(c, 0, -s * 0.2, s * 1.3, '#e59bff', 0.3);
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
    puffer(c, e, t) {
      const s = e.size * (1 + (e.state === 'wind' ? (1 - e.wt / e.windDur) * 0.35 : 0));
      const wag = Math.sin(t * 7) * 5;
      c.beginPath(); c.moveTo(-s * 0.7, 0); c.lineTo(-s * 1.2, -s * 0.38 + wag); c.lineTo(-s * 1.1, wag * 0.3); c.lineTo(-s * 1.2, s * 0.38 + wag); c.closePath(); fs(c, '#a9c93a', 3);
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.8 + (i / 8) * Math.PI * 1.4;
        c.beginPath(); c.moveTo(Math.cos(a - 0.1) * s * 0.78, Math.sin(a - 0.1) * s * 0.62);
        c.lineTo(Math.cos(a) * s * 1.0, Math.sin(a) * s * 0.82); c.lineTo(Math.cos(a + 0.1) * s * 0.78, Math.sin(a + 0.1) * s * 0.62);
        c.closePath(); fs(c, '#7d9a22', 2.4);
      }
      c.beginPath(); ell(c, 0, 0, s * 0.85, s * 0.7); fs(c, lg(c, 0, -s * 0.7, 0, s * 0.7, ['#f6ec6a', '#cfd94a', '#8fb534']), 3.6);
      c.save(); c.beginPath(); ell(c, 0, 0, s * 0.84, s * 0.69); c.clip(); c.beginPath(); ell(c, 0, s * 0.62, s * 0.9, s * 0.3); c.fillStyle = '#fff6c9'; c.fill(); c.restore();
      c.save(); c.translate(-s * 0.05, s * 0.15); c.rotate(Math.sin(t * 8) * 0.4);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(-s * 0.35, s * 0.25); c.lineTo(0, s * 0.3); c.closePath(); fs(c, '#a9c93a', 2.4); c.restore();
      eye(c, s * 0.38, -s * 0.2, s * 0.17, true);
      c.beginPath(); ell(c, s * 0.78, s * 0.1, s * 0.09, s * 0.12); fs(c, '#7a2a2a', 2.4);
    },
    scorpion(c, e, t) {
      const s = e.size;
      for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) {
        const x0 = -s * 0.5 + i * s * 0.3, w = Math.sin(t * 9 + i * 1.3) * 5;
        c.beginPath(); c.moveTo(x0, sd * s * 0.25); c.lineTo(x0 + 4 + w, sd * s * 0.62); c.lineTo(x0 - 3 + w, sd * s * 0.8); c.lineWidth = 6; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#c4772e'; c.stroke();
      }
      c.beginPath(); c.moveTo(-s * 0.6, 0); c.bezierCurveTo(-s * 1.2, -s * 0.2, -s * 1.3, -s * 1.1, -s * 0.5, -s * 1.15);
      c.bezierCurveTo(-s * 0.2, -s * 1.15, -s * 0.05, -s * 0.9, -s * 0.15, -s * 0.8);
      c.lineWidth = 12; c.strokeStyle = OL; c.stroke(); c.lineWidth = 6.5; c.strokeStyle = '#e8963d'; c.stroke();
      c.beginPath(); c.moveTo(-s * 0.15, -s * 0.8); c.lineTo(-s * 0.02, -s * 0.62); c.lineTo(-s * 0.26, -s * 0.66); c.closePath(); fs(c, '#ff5a3c', 2.6);
      for (let i = 0; i < 3; i++) { c.beginPath(); ell(c, -s * 0.5 + i * s * 0.42, 0, s * 0.34, s * 0.34); fs(c, lg(c, 0, -s * 0.3, 0, s * 0.3, ['#ffc169', '#e8963d', '#b86a28']), 3.2); }
      for (const sd of [-1, 1]) {
        c.beginPath(); c.moveTo(s * 0.75, sd * s * 0.15); c.lineTo(s * 1.1, sd * s * 0.5); c.lineWidth = 7; c.strokeStyle = OL; c.stroke(); c.lineWidth = 3.4; c.strokeStyle = '#e8963d'; c.stroke();
        c.beginPath(); c.moveTo(s * 1.1, sd * s * 0.5); c.quadraticCurveTo(s * 1.55, sd * s * 0.15, s * 1.35, sd * s * 0.7); c.quadraticCurveTo(s * 1.15, sd * s * 0.85, s * 1.1, sd * s * 0.5); fs(c, '#d9822f', 3);
      }
      eye(c, s * 0.68, -s * 0.12, s * 0.12, true); eye(c, s * 0.68, s * 0.12, s * 0.12, true);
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
    cactus(c, e, t) {
      const s = e.size, sw = Math.sin(t * 2 + e.t) * 0.05;
      c.save(); c.rotate(sw);
      for (const sd of [-1, 1]) {
        c.beginPath(); c.moveTo(sd * s * 0.4, s * 0.1); c.lineTo(sd * s * 0.85, s * 0.1); c.lineTo(sd * s * 0.85, -s * 0.5);
        c.lineWidth = s * 0.46; c.strokeStyle = OL; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); c.lineWidth = s * 0.3; c.strokeStyle = '#62c35c'; c.stroke();
      }
      c.beginPath(); c.moveTo(-s * 0.55, s * 0.9); c.lineTo(-s * 0.55, -s * 0.5); c.quadraticCurveTo(-s * 0.55, -s * 1.1, 0, -s * 1.1);
      c.quadraticCurveTo(s * 0.55, -s * 1.1, s * 0.55, -s * 0.5); c.lineTo(s * 0.55, s * 0.9); c.quadraticCurveTo(0, s * 1.05, -s * 0.55, s * 0.9);
      fs(c, lg(c, -s * 0.55, 0, s * 0.55, 0, ['#8be07a', '#5fbf5a', '#3f9a48']), 3.6);
      c.strokeStyle = 'rgba(30,90,50,0.55)'; c.lineWidth = 2.4;
      for (const x of [-0.25, 0.25]) { c.beginPath(); c.moveTo(s * x, -s * 1.0); c.lineTo(s * x, s * 0.9); c.stroke(); }
      c.fillStyle = '#fff6d0'; c.strokeStyle = OL; c.lineWidth = 1.4;
      for (let i = 0; i < 8; i++) { const x = ((i * 53) % 100) / 100 - 0.5, y = ((i * 37) % 100) / 100 - 0.6; c.beginPath(); c.moveTo(s * x * 0.9, s * y * 1.3); c.lineTo(s * x * 0.9 + 7, s * y * 1.3 - 5); c.stroke(); }
      c.beginPath(); c.arc(0, -s * 1.12, s * 0.16, 0, TAU); fs(c, '#ff7aa8', 2.6);
      eye(c, -s * 0.2, -s * 0.2, s * 0.14, true); eye(c, s * 0.2, -s * 0.2, s * 0.14, true);
      c.restore();
    },
    salamander(c, e, t) {
      const s = e.size;
      for (let i = 0; i < 6; i++) {
        const x = -s * 0.2 - i * s * 0.34, y = Math.sin(t * 6 - i * 0.8) * s * 0.16, r = s * (0.46 - i * 0.05);
        c.beginPath(); ell(c, x, y, r, r * 0.9); fs(c, lg(c, 0, y - r, 0, y + r, ['#ff9a4a', '#f0622a', '#c23c1a']), 3);
        if (i % 2 === 0) { c.beginPath(); c.arc(x, y - r * 0.2, r * 0.18, 0, TAU); c.fillStyle = '#ffd35a'; c.fill(); }
      }
      c.beginPath(); ell(c, s * 0.35, 0, s * 0.62, s * 0.46); fs(c, lg(c, 0, -s * 0.46, 0, s * 0.46, ['#ffb060', '#f0622a', '#c23c1a']), 3.6);
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-s * 0.1 + i * s * 0.2, -s * 0.44); c.lineTo(s * 0.0 + i * s * 0.2, -s * 0.7 - Math.sin(t * 9 + i) * 5); c.lineTo(s * 0.1 + i * s * 0.2, -s * 0.44); c.closePath(); fs(c, '#ffd35a', 2.4); }
      eye(c, s * 0.52, -s * 0.12, s * 0.15, true);
      c.beginPath(); c.moveTo(s * 0.75, s * 0.12); c.lineTo(s * 0.95, s * 0.08); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
      glow(c, 0, 0, s * 1.4, '#ff6a2a', 0.3);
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
    bat(c, e, t) {
      const s = e.size, f = Math.sin(t * 13 + e.t);
      for (const sd of [-1, 1]) {
        c.save(); c.scale(1, sd); c.rotate(-0.2 + f * 0.5);
        c.beginPath(); c.moveTo(0, -s * 0.1);
        c.quadraticCurveTo(-s * 0.5, -s * 1.5, -s * 1.4, -s * 1.2);
        c.quadraticCurveTo(-s * 1.0, -s * 0.95, -s * 1.15, -s * 0.55);
        c.quadraticCurveTo(-s * 0.75, -s * 0.7, -s * 0.7, -s * 0.28);
        c.quadraticCurveTo(-s * 0.35, -s * 0.5, 0, -s * 0.1); c.closePath(); fs(c, lg(c, 0, 0, -s * 1.3, -s, ['#6a5a6e', '#3f3346']), 3.2);
        c.restore();
      }
      c.beginPath(); ell(c, 0, 0, s * 0.55, s * 0.5); fs(c, lg(c, 0, -s * 0.5, 0, s * 0.5, ['#8a7a90', '#554a5c']), 3.4);
      for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.15, sd * s * 0.4); c.lineTo(s * 0.35, sd * s * 0.85); c.lineTo(s * 0.45, sd * s * 0.4); c.closePath(); fs(c, '#6a5a6e', 2.6); }
      eye(c, s * 0.3, -s * 0.1, s * 0.13, true); eye(c, s * 0.3, s * 0.15, s * 0.1, true);
      c.beginPath(); c.moveTo(s * 0.4, s * 0.2); c.lineTo(s * 0.46, s * 0.34); c.lineTo(s * 0.52, s * 0.2); c.fillStyle = '#fff'; c.fill();
    },
    coral(c, e, t) {
      const s = e.size;
      const branch = (x, y, a, len, d) => {
        if (d === 0) return;
        const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.lineWidth = 4 + d * 3.2; c.strokeStyle = OL; c.lineCap = 'round'; c.stroke();
        c.lineWidth = 1.6 + d * 2.4; c.strokeStyle = d > 1 ? '#ff7a6b' : '#ffb0a0'; c.stroke();
        branch(x2, y2, a - 0.45 + Math.sin(t * 2 + d) * 0.05, len * 0.7, d - 1); branch(x2, y2, a + 0.45 + Math.sin(t * 2.2 + d) * 0.05, len * 0.7, d - 1);
      };
      for (let i = 0; i < 4; i++) branch(-s * 0.5 + i * s * 0.34, -s * 0.55, -Math.PI / 2 + (i - 1.5) * 0.32, s * 0.55, 3);
      for (let i = 0; i < 7; i++) {
        const x0 = -s * 0.8 + i * s * 0.27;
        c.beginPath(); c.moveTo(x0, s * 0.5);
        for (let j = 1; j <= 5; j++) c.lineTo(x0 + Math.sin(t * 3 + i + j) * s * 0.1 * (j / 5), s * 0.5 + j * s * 0.2);
        c.lineWidth = 9; c.strokeStyle = OL; c.stroke(); c.lineWidth = 5; c.strokeStyle = '#ff9a8c'; c.stroke();
      }
      c.beginPath(); ell(c, 0, 0, s * 1.05, s * 0.85); fs(c, lg(c, 0, -s * 0.85, 0, s * 0.85, ['#ffa08f', '#ff6a5b', '#c8403c']), 5);
      for (let i = 0; i < 12; i++) { const a = i * 2.4, r = (0.35 + (i % 4) * 0.14) * s; c.beginPath(); c.arc(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.7, 5 + (i % 3) * 2, 0, TAU); c.fillStyle = 'rgba(255,225,200,0.55)'; c.fill(); }
      c.beginPath(); ell(c, -s * 0.4, -s * 0.5, s * 0.4, s * 0.13, -0.5); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fill();
      eye(c, s * 0.25, -s * 0.2, s * 0.2, true); eye(c, s * 0.65, -s * 0.15, s * 0.16, true);
      c.beginPath(); c.moveTo(s * 0.1, s * 0.3);
      for (let i = 0; i < 6; i++) c.lineTo(s * (0.1 + i * 0.12), s * (0.3 + (i % 2 ? 0.14 : 0)));
      c.lineWidth = 4; c.strokeStyle = OL; c.stroke();
      glow(c, 0, 0, s * 1.6, '#ff6a5b', 0.18);
    },
    colossus(c, e, t) {
      const s = e.size, fl = Math.sin(t * 2) * 8;
      for (const sd of [-1, 1]) {
        c.save(); c.translate(s * 0.25, sd * s * 1.08 + fl * sd * 0.4);
        c.beginPath(); c.moveTo(-s * 0.35, -s * 0.3); c.lineTo(s * 0.4, -s * 0.34); c.lineTo(s * 0.5, s * 0.2); c.lineTo(-s * 0.2, s * 0.34); c.closePath(); fs(c, lg(c, 0, -s * 0.3, 0, s * 0.3, ['#f1cf92', '#d9a864', '#a9743e']), 4.6);
        for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(s * 0.4, -s * 0.26 + k * s * 0.16); c.lineTo(s * 0.62, -s * 0.2 + k * s * 0.16); c.lineWidth = 6; c.strokeStyle = OL; c.stroke(); }
        c.restore();
      }
      c.beginPath(); c.moveTo(-s * 0.9, -s * 0.5); c.lineTo(-s * 0.3, -s * 1.0); c.lineTo(s * 0.55, -s * 0.9); c.lineTo(s * 0.95, -s * 0.2);
      c.lineTo(s * 0.85, s * 0.6); c.lineTo(s * 0.2, s * 1.0); c.lineTo(-s * 0.6, s * 0.9); c.lineTo(-s * 1.0, s * 0.2); c.closePath();
      fs(c, lg(c, -s, -s, s, s, ['#f6dba4', '#dcae6c', '#a8743e']), 5.4);
      c.strokeStyle = 'rgba(120,70,30,0.55)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-s * 0.6, -s * 0.2); c.lineTo(-s * 0.1, -s * 0.05); c.lineTo(-s * 0.3, s * 0.5); c.moveTo(s * 0.2, -s * 0.8); c.lineTo(s * 0.35, -s * 0.3); c.stroke();
      c.save(); c.globalCompositeOperation = 'lighter';
      for (const [x, y, h] of [[-0.5, -0.9, 0.6], [0.1, -1.1, 0.8], [0.6, -0.8, 0.5]]) {
        c.beginPath(); c.moveTo(s * (x - 0.1), s * y + 14); c.lineTo(s * x, s * y - s * h * 0.5); c.lineTo(s * (x + 0.1), s * y + 14); c.closePath();
        c.fillStyle = 'rgba(120,255,235,0.8)'; c.fill();
      }
      c.restore();
      c.beginPath(); c.moveTo(s * 0.15, -s * 0.28); c.lineTo(s * 0.78, -s * 0.1); c.lineTo(s * 0.15, -s * 0.05); c.closePath(); fs(c, '#2c1a14', 3);
      c.save(); c.globalCompositeOperation = 'lighter'; c.beginPath(); c.moveTo(s * 0.28, -s * 0.2); c.lineTo(s * 0.66, -s * 0.1); c.lineTo(s * 0.28, -s * 0.1); c.closePath(); c.fillStyle = '#ffcb4a'; c.fill(); c.restore();
      glow(c, s * 0.5, -s * 0.15, s * 0.7, '#ffcb4a', 0.28);
    },
    wyrm(c, e, t) {
      const s = e.size, N = 9;
      for (let i = N; i >= 1; i--) {
        const x = -i * s * 0.42, y = Math.sin(t * 3 - i * 0.7) * s * 0.28, r = s * (0.62 - i * 0.045);
        for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(x - r * 0.3, y + sg * r * 0.8); c.lineTo(x, y + sg * r * 1.35); c.lineTo(x + r * 0.3, y + sg * r * 0.8); c.closePath(); fs(c, '#4a1a14', 2.6); }
        c.beginPath(); c.arc(x, y, r, 0, TAU); fs(c, lg(c, 0, y - r, 0, y + r, ['#e8603a', '#b8321a', '#6a160d']), 4);
        c.beginPath(); c.arc(x, y + r * 0.35, r * 0.6, 0, Math.PI); c.fillStyle = 'rgba(255,200,90,0.7)'; c.fill();
      }
      for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.05, sd * s * 0.4); c.quadraticCurveTo(-s * 0.3, sd * s * 0.95, -s * 0.8, sd * s * 0.85); c.lineWidth = 12; c.strokeStyle = OL; c.stroke(); c.lineWidth = 6; c.strokeStyle = '#e8d3a0'; c.stroke(); }
      c.beginPath(); c.moveTo(-s * 0.45, -s * 0.55); c.quadraticCurveTo(-s * 0.2, -s * 1.1, s * 0.5, -s * 0.5);
      c.lineTo(s * 1.2, -s * 0.16); c.lineTo(s * 1.25, s * 0.12); c.lineTo(s * 0.5, s * 0.55); c.quadraticCurveTo(-s * 0.2, s * 0.7, -s * 0.45, s * 0.55); c.closePath();
      fs(c, lg(c, 0, -s * 0.8, 0, s * 0.7, ['#ff8a4a', '#d6431f', '#8a1f12']), 5.4);
      c.beginPath(); c.moveTo(-s * 0.2, -s * 0.75); c.lineTo(-s * 0.5, -s * 1.35); c.lineTo(s * 0.1, -s * 0.72); c.closePath(); fs(c, '#e8d3a0', 3.4);
      c.beginPath(); c.moveTo(s * 0.35, -s * 0.52); c.lineTo(s * 0.2, -s * 1.1); c.lineTo(s * 0.62, -s * 0.46); c.closePath(); fs(c, '#e8d3a0', 3.4);
      c.beginPath(); c.moveTo(s * 0.55, s * 0.05); c.lineTo(s * 1.2, s * 0.02); c.lineTo(s * 0.55, s * 0.4); c.closePath(); fs(c, '#2a0e0a', 3);
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(s * (0.62 + i * 0.14), s * 0.05); c.lineTo(s * (0.68 + i * 0.14), s * 0.2); c.lineTo(s * (0.74 + i * 0.14), s * 0.05); c.fillStyle = '#fff'; c.fill(); }
      eye(c, s * 0.45, -s * 0.24, s * 0.14, true);
      glow(c, s * 0.9, s * 0.12, s * 0.7, '#ffb347', 0.5); glow(c, 0, 0, s * 1.8, '#ff5a2a', 0.15);
    },
  };

  const SPRITE = { jelly: 'abisso_medusa', urchin: 'abisso_ricci', puffer: 'abisso_cannone', scorpion: 'dune_scorpione', scarab: 'dune_scarabeo', cactus: 'dune_cactus', salamander: 'vulcano_salamandra', golem: 'vulcano_golem', bat: 'vulcano_pipistrello', coral: 'boss_abisso', colossus: 'boss_dune', wyrm: 'boss_vulcano' };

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
    const img = DS.Assets.get(SPRITE[e.kind]);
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
    for (const e of G.enemies) if (!e.boss) drawEnemy(ctx, e, G, V);
    if (G.boss) drawEnemy(ctx, G.boss, G, V);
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
      if (e.atk === 'lunge' || e.boss) {
        ctx.setLineDash([14, 10]); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(e.aim) * 520, sy + Math.sin(e.aim) * 520); ctx.stroke();
      }
      ctx.restore();
      ctx.font = '900 ' + (e.boss ? 54 : 34) + 'px "Trebuchet MS",sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 7; ctx.strokeStyle = OL; ctx.strokeText('!', sx, sy - e.r * 1.9 - 6);
      ctx.fillStyle = '#ff5a4a'; ctx.fillText('!', sx, sy - e.r * 1.9 - 6);
    }
    enemySprite(e, t);
    ctx.save(); ctx.translate(sx, sy);
    const sh = e.state === 'wind' ? Math.sin(t * 50) * 2.2 : 0;
    ctx.translate(sh, 0);
    ctx.scale(e.face, 1); ctx.rotate(clamp(e.vy * 0.0006, -0.35, 0.35) * 1);
    if (e.state === 'attack') ctx.scale(1.12, 0.9);
    ctx.drawImage(SC, -SC.width / 2, -SC.height / 2);
    ctx.restore();
    // barra vita con scia bianca del danno recente
    const bw = Math.max(52, e.size * (e.boss ? 1.4 : 1.6)), bh = e.boss ? 0 : 7, by = sy - e.r - 26;
    if (!e.boss && e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(20,12,40,0.8)'; roundRect(ctx, sx - bw / 2 - 2, by - 2, bw + 4, bh + 4, 5); ctx.fill();
      ctx.fillStyle = '#ffffff'; roundRect(ctx, sx - bw / 2, by, bw * clamp(e.lag / e.maxHp, 0, 1), bh, 3); ctx.fill();
      const f = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = f > 0.5 ? '#6be06b' : f > 0.25 ? '#ffc24a' : '#ff5a4a'; roundRect(ctx, sx - bw / 2, by, bw * f, bh, 3); ctx.fill();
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
        ctx.lineWidth = (hot ? 24 : 12) * k;
        ctx.beginPath(); ctx.moveTo(a.x - G.cam.x + V.VW / 2, a.y - G.cam.y + V.VH / 2); ctx.lineTo(b.x - G.cam.x + V.VW / 2, b.y - G.cam.y + V.VH / 2); ctx.stroke();
      }
      ctx.restore();
    }
    if (P.inv > 0 && Math.floor(P.inv * 16) % 2 === 0) ctx.globalAlpha = 0.4;
    if (w.heat) glow(ctx, sx, sy, 70, '#fff2c0', 0.28);
    ctx.save(); ctx.translate(sx, sy);
    ctx.rotate(P.ang);
    ctx.scale(P.face, 1);
    const sq = clamp(Math.hypot(P.vx, P.vy) / 1600, 0, 0.22);
    ctx.scale(1 + sq + P.sq, 1 - sq * 0.6 - P.sq * 0.7);
    const img = DS.Assets.get('gelo_' + w.id);
    if (img) { const k = 90 / Math.max(img.width, img.height) * 1.6; ctx.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); }
    else FORMS[w.form](ctx, P, t);
    ctx.restore(); ctx.globalAlpha = 1;
    if (P.dive) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = -3; i <= 3; i++) { const x = sx + i * 14, l = 60 + ((i * 37) & 31); ctx.beginPath(); ctx.moveTo(x, sy - 30 - l); ctx.lineTo(x, sy - 30); ctx.stroke(); }
      ctx.restore();
    }
  }

  function drawItems(ctx, G, V) {
    for (const it of G.items) {
      const [sx, sy] = sxy(G, V, it.x, it.y + Math.sin(G.t * 3) * 6);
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

  function drawProjs(ctx, G, V) {
    for (const p of G.projs) {
      const [sx, sy] = sxy(G, V, p.x, p.y);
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

  DS.Render = { draw, shade };
})();
