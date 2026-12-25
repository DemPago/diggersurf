/* DiggerSurf — audio con Web Audio API: un drone ambientale per mondo e gli effetti. */
(function () {
  const DS = (window.DS = window.DS || {});
  let ac = null, master = null, noiseBuf = null, drone = null, muted = false;

  function ctx() {
    if (!ac) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ac = new C();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.55;
      master.connect(ac.destination);
      const n = ac.sampleRate * 2;
      noiseBuf = ac.createBuffer(1, n, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function env(g, t, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  function tone(type, f0, f1, dur, peak, delay) {
    const a = ctx(); if (!a) return;
    const t = a.currentTime + (delay || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    env(g, t, 0.005, dur, peak);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noise(dur, peak, f0, f1, delay) {
    const a = ctx(); if (!a) return;
    const t = a.currentTime + (delay || 0);
    const s = a.createBufferSource(); s.buffer = noiseBuf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = a.createGain();
    env(g, t, 0.01, dur, peak);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  DS.Audio = {
    unlock() { ctx(); },
    toggle() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    sfx(n) {
      if (!ctx()) return;
      switch (n) {
        case 'donk':   tone('sine', 190, 38, 0.38, 0.95); noise(0.3, 0.55, 1000, 110); tone('triangle', 90, 40, 0.5, 0.5, 0.02); break;
        case 'clink':  tone('square', 1900, 1500, 0.12, 0.2); tone('triangle', 2800, 2300, 0.16, 0.22); break;
        case 'hit':    tone('sawtooth', 240, 70, 0.17, 0.35); noise(0.12, 0.35, 1800, 300); break;
        case 'boost':  noise(0.35, 0.32, 300, 2600); tone('sine', 220, 520, 0.2, 0.15); break;
        case 'splash': noise(0.45, 0.3, 2600, 260); break;
        case 'hurt':   tone('sawtooth', 320, 80, 0.32, 0.5); noise(0.2, 0.3, 900, 150); break;
        case 'warn':   tone('square', 520, 540, 0.09, 0.09); break;
        case 'bosswarn': tone('sawtooth', 110, 55, 0.9, 0.5); noise(0.8, 0.25, 200, 80); break;
        case 'shoot':  tone('triangle', 700, 260, 0.14, 0.2); break;
        case 'kill':   tone('triangle', 420, 880, 0.14, 0.25); tone('sine', 880, 1320, 0.16, 0.2, 0.07); break;
        case 'gem':    [660, 880, 1100, 1320, 1760].forEach((f, i) => tone('sine', f, f * 1.01, 0.5, 0.28, i * 0.1)); break;
        case 'eat':    tone('sine', 480, 900, 0.09, 0.22); break;
        case 'pellet': tone('triangle', 700, 980, 0.05, 0.14); break;
        case 'level':  [520, 660, 880].forEach((f, i) => tone('triangle', f, f * 1.02, 0.18, 0.25, i * 0.07)); break;
        case 'power':  [330, 440, 660, 990].forEach((f, i) => tone('square', f, f * 1.03, 0.16, 0.16, i * 0.06)); break;
        case 'boom':   tone('sine', 150, 30, 0.45, 0.8); noise(0.4, 0.5, 1400, 80); break;
        case 'bang':   noise(0.12, 0.5, 3200, 400); tone('square', 260, 90, 0.1, 0.15); break;
        case 'over':   tone('sawtooth', 260, 50, 1.0, 0.45); break;
      }
    },
    /* Drone ambientale: due oscillatori leggermente scordati + rumore filtrato. */
    drone(freq, bright) {
      const a = ctx(); if (!a) return;
      this.stopDrone();
      const g = a.createGain(); g.gain.value = 0;
      const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260 + bright * 300;
      const lfo = a.createOscillator(), lg = a.createGain();
      lfo.frequency.value = 0.07; lg.gain.value = 120 + bright * 120;
      lfo.connect(lg); lg.connect(lp.frequency);
      const o1 = a.createOscillator(), o2 = a.createOscillator();
      o1.type = 'sawtooth'; o2.type = 'sawtooth';
      o1.frequency.value = freq; o2.frequency.value = freq * 1.007;
      const n = a.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
      const nf = a.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 500 + bright * 700;
      const ng = a.createGain(); ng.gain.value = 0.22;
      o1.connect(lp); o2.connect(lp); lp.connect(g);
      n.connect(nf); nf.connect(ng); ng.connect(g);
      g.connect(master);
      g.gain.linearRampToValueAtTime(0.085, a.currentTime + 2.5);
      [o1, o2, lfo, n].forEach((x) => x.start());
      drone = { g, nodes: [o1, o2, lfo, n] };
    },
    stopDrone() {
      if (!drone || !ac) return;
      const d = drone; drone = null;
      d.g.gain.cancelScheduledValues(ac.currentTime);
      d.g.gain.linearRampToValueAtTime(0, ac.currentTime + 0.6);
      setTimeout(() => d.nodes.forEach((x) => { try { x.stop(); } catch (e) {} }), 700);
    },
  };
})();
