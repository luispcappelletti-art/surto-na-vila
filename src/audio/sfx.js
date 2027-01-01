// Synthesized Web Audio API sound effects (100% offline, zero external files)
// Multi-layered video-game firearm acoustics: muzzle crack + barrel punch + bolt click + echo tail

export function createSFX() {
  let ctx = null;
  let comp = null;
  let noiseBuffer = null;
  let clipCurve = null;
  let muted = false;

  function makeSoftClipCurve(amount = 2.2) {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * amount);
    }
    return curve;
  }

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 14;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;
      comp.connect(ctx.destination);

      const len = ctx.sampleRate; // 1.0s reusable mono white noise buffer
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      clipCurve = makeSoftClipCurve(2.2);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, dur, type = 'sine', gain = 0.14, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(comp || c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function firearmShot({
    crackFreq = 2400,
    crackEndFreq = 780,
    crackQ = 1.15,
    crackDur = 0.08,
    crackGain = 0.24,
    punchFreq = 200,
    punchEndFreq = 52,
    punchDur = 0.06,
    punchGain = 0.22,
    clickFreq = 4200,
    clickGain = 0.08,
    tailFreq = 850,
    tailDur = 0.14,
    tailGain = 0.09,
    delay = 0,
  }) {
    const c = ensureCtx();
    if (!c || !noiseBuffer) return;
    const dest = comp || c.destination;
    const t = c.currentTime + delay;
    const jit = 1 + (Math.random() - 0.5) * 0.14; // +-7% organic burst variation
    const nOff = Math.random() * 0.45;

    // 1. Supersonic muzzle crack (bandpass noise -> soft clipper)
    const nSrc = c.createBufferSource();
    nSrc.buffer = noiseBuffer;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = crackQ;
    bp.frequency.setValueAtTime(crackFreq * jit, t);
    bp.frequency.exponentialRampToValueAtTime(Math.max(120, crackEndFreq * jit), t + crackDur);
    const ws = c.createWaveShaper();
    ws.curve = clipCurve;
    const cg = c.createGain();
    cg.gain.setValueAtTime(0.001, t);
    cg.gain.linearRampToValueAtTime(crackGain, t + 0.0015);
    cg.gain.exponentialRampToValueAtTime(0.001, t + crackDur);
    nSrc.connect(bp);
    bp.connect(ws);
    ws.connect(cg);
    cg.connect(dest);
    nSrc.start(t, nOff, crackDur + 0.03);

    // 2. Chamber / barrel low-end punch
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(punchFreq * jit, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, punchEndFreq), t + punchDur);
    const pg = c.createGain();
    pg.gain.setValueAtTime(0.001, t);
    pg.gain.linearRampToValueAtTime(punchGain, t + 0.002);
    pg.gain.exponentialRampToValueAtTime(0.001, t + punchDur);
    osc.connect(pg);
    pg.connect(dest);
    osc.start(t);
    osc.stop(t + punchDur + 0.02);

    // 3. Mechanical bolt / casing snap (12ms)
    const clk = c.createOscillator();
    clk.type = 'square';
    clk.frequency.setValueAtTime(clickFreq * jit, t + 0.004);
    clk.frequency.exponentialRampToValueAtTime(clickFreq * 0.45, t + 0.016);
    const kg = c.createGain();
    kg.gain.setValueAtTime(0.001, t + 0.004);
    kg.gain.linearRampToValueAtTime(clickGain, t + 0.0055);
    kg.gain.exponentialRampToValueAtTime(0.001, t + 0.016);
    clk.connect(kg);
    kg.connect(dest);
    clk.start(t + 0.004);
    clk.stop(t + 0.022);

    // 4. Short outdoor echo tail
    const tSrc = c.createBufferSource();
    tSrc.buffer = noiseBuffer;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(tailFreq * jit, t);
    lp.frequency.exponentialRampToValueAtTime(180, t + tailDur);
    const tg = c.createGain();
    tg.gain.setValueAtTime(0.001, t + 0.008);
    tg.gain.linearRampToValueAtTime(tailGain, t + 0.02);
    tg.gain.exponentialRampToValueAtTime(0.001, t + tailDur);
    tSrc.connect(lp);
    lp.connect(tg);
    tg.connect(dest);
    tSrc.start(t, (nOff + 0.27) % 0.5, tailDur + 0.04);
  }

  return {
    unlock: () => ensureCtx(),
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      if (!muted) ensureCtx();
      return muted;
    },
    playClick() {
      tone(520, 680, 0.06, 'triangle', 0.09);
    },
    playPlace() {
      tone(190, 390, 0.11, 'sine', 0.15);
      tone(320, 520, 0.08, 'triangle', 0.09, 0.03);
    },
    playRemove() {
      tone(340, 150, 0.09, 'sine', 0.11);
    },
    playError() {
      tone(170, 125, 0.13, 'sawtooth', 0.08);
    },
    playOutbreakStart() {
      tone(98, 62, 0.48, 'sawtooth', 0.14);
      tone(196, 130, 0.42, 'triangle', 0.11, 0.06);
      tone(294, 440, 0.35, 'sine', 0.08, 0.14);
    },
    playInfect(combo = 1, isGuard = false) {
      const pitchBoost = Math.min(12, combo) * 28;
      tone(260 + pitchBoost, 520 + pitchBoost * 1.4, 0.16, 'triangle', 0.13);
      if (isGuard) {
        tone(420, 880, 0.24, 'sine', 0.14, 0.05);
      }
    },
    playGuardShot(level = 1) {
      if (level <= 1) {
        // Pistola Tática (9mm crisp snap)
        firearmShot({
          crackFreq: 2600,
          crackEndFreq: 850,
          crackDur: 0.075,
          crackGain: 0.24,
          punchFreq: 220,
          punchEndFreq: 58,
          punchDur: 0.055,
          punchGain: 0.22,
          clickFreq: 4600,
          clickGain: 0.085,
          tailFreq: 900,
          tailDur: 0.13,
          tailGain: 0.08,
        });
      } else if (level === 2) {
        // Carabina Tática (punchy assault rifle)
        firearmShot({
          crackFreq: 2050,
          crackEndFreq: 640,
          crackDur: 0.105,
          crackGain: 0.28,
          punchFreq: 190,
          punchEndFreq: 46,
          punchDur: 0.072,
          punchGain: 0.27,
          clickFreq: 3900,
          clickGain: 0.095,
          tailFreq: 760,
          tailDur: 0.18,
          tailGain: 0.11,
        });
      } else if (level === 3) {
        // Fuzil Pesado (heavy marksman rifle boom)
        firearmShot({
          crackFreq: 1550,
          crackEndFreq: 460,
          crackQ: 0.95,
          crackDur: 0.145,
          crackGain: 0.34,
          punchFreq: 155,
          punchEndFreq: 36,
          punchDur: 0.1,
          punchGain: 0.32,
          clickFreq: 3200,
          clickGain: 0.1,
          tailFreq: 620,
          tailDur: 0.24,
          tailGain: 0.14,
        });
      } else {
        // Canhão de Elite (thunderous anti-materiel cannon)
        firearmShot({
          crackFreq: 1200,
          crackEndFreq: 300,
          crackQ: 0.85,
          crackDur: 0.19,
          crackGain: 0.4,
          punchFreq: 130,
          punchEndFreq: 28,
          punchDur: 0.135,
          punchGain: 0.38,
          clickFreq: 2600,
          clickGain: 0.11,
          tailFreq: 520,
          tailDur: 0.31,
          tailGain: 0.17,
        });
      }
    },
    playMinigunShot() {
      // Ferocious rotary LMG / minigun burst (balanced for ~8-10 shots/sec)
      firearmShot({
        crackFreq: 2250,
        crackEndFreq: 720,
        crackQ: 1.25,
        crackDur: 0.062,
        crackGain: 0.19,
        punchFreq: 180,
        punchEndFreq: 52,
        punchDur: 0.048,
        punchGain: 0.18,
        clickFreq: 4900,
        clickGain: 0.075,
        tailFreq: 820,
        tailDur: 0.1,
        tailGain: 0.065,
      });
    },
    playLastStandActivate() {
      // Dramatic metallic bolt-rack + rotary barrel spin-up + crimson power chord
      tone(2200, 920, 0.055, 'square', 0.09, 0);
      tone(1600, 2900, 0.065, 'square', 0.09, 0.055);
      tone(95, 420, 0.44, 'sawtooth', 0.11, 0.08);
      tone(110, 108, 0.52, 'sawtooth', 0.13, 0.14);
      tone(165, 162, 0.50, 'triangle', 0.11, 0.14);
      tone(220, 218, 0.48, 'sawtooth', 0.08, 0.16);
    },
    playGuardLevelUp(level = 2) {
      const base = level >= 4 ? 587 : level === 3 ? 523 : 440;
      const mults = [1, 1.26, 1.5];
      mults.forEach((m, i) => tone(base * m, base * m * 1.03, 0.18, 'triangle', 0.11, i * 0.065));
      tone(base * 2, base * 2.02, 0.24, 'sine', 0.08, 0.19);
    },
    playActionLure() {
      tone(290, 620, 0.22, 'sine', 0.11);
      tone(580, 880, 0.24, 'triangle', 0.08, 0.06);
    },
    playActionFrenzy() {
      tone(150, 390, 0.26, 'sawtooth', 0.11);
      tone(220, 520, 0.22, 'triangle', 0.09, 0.05);
    },
    playActionEmp() {
      tone(880, 110, 0.34, 'sawtooth', 0.11);
      tone(1760, 280, 0.24, 'square', 0.06, 0.02);
      tone(95, 48, 0.28, 'sine', 0.14, 0.06);
    },
    playActionSpawn() {
      tone(180, 72, 0.24, 'sawtooth', 0.12);
      tone(340, 680, 0.18, 'triangle', 0.1, 0.08);
    },
    playHealBeam() {
      tone(620, 980, 0.14, 'sine', 0.09);
      tone(930, 1240, 0.12, 'triangle', 0.05, 0.03);
    },
    playCure() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, i) => tone(n, n * 1.02, 0.2, 'sine', 0.09, i * 0.055));
    },
    playBruteSlam() {
      tone(110, 42, 0.28, 'sine', 0.22);
      tone(180, 65, 0.18, 'sawtooth', 0.08);
    },
    playTitanWindup() {
      // Deep guttural zombie monster groan + low whoosh as the giant hammer rises overhead
      tone(92, 52, 0.56, 'sawtooth', 0.16);
      tone(138, 74, 0.48, 'triangle', 0.14, 0.04);
      const c = ensureCtx();
      if (c && noiseBuffer) {
        const dest = comp || c.destination;
        const t = c.currentTime + 0.08;
        const src = c.createBufferSource();
        src.buffer = noiseBuffer;
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 1.1;
        lp.frequency.setValueAtTime(160, t);
        lp.frequency.exponentialRampToValueAtTime(480, t + 0.36);
        const g = c.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.22);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
        src.connect(lp);
        lp.connect(g);
        g.connect(dest);
        src.start(t, Math.random() * 0.25, 0.5);
      }
    },
    playTitanSmash(buildingDestroyed = false) {
      // Heavy sub-bass hammer slam + metallic iron clang
      tone(68, 20, 0.52, 'sine', 0.40);
      tone(112, 30, 0.38, 'triangle', 0.26, 0.01);
      tone(220, 58, 0.24, 'square', 0.10);
      tone(92, 26, 0.32, 'sawtooth', 0.13);

      const c = ensureCtx();
      if (c && noiseBuffer) {
        const dest = comp || c.destination;
        const t0 = c.currentTime;

        // Crisp concrete impact crunch transient
        const crunch = c.createBufferSource();
        crunch.buffer = noiseBuffer;
        const cBp = c.createBiquadFilter();
        cBp.type = 'bandpass';
        cBp.Q.value = 0.9;
        cBp.frequency.setValueAtTime(1100, t0);
        cBp.frequency.exponentialRampToValueAtTime(240, t0 + 0.18);
        const cG = c.createGain();
        cG.gain.setValueAtTime(0.001, t0);
        cG.gain.linearRampToValueAtTime(0.24, t0 + 0.01);
        cG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
        crunch.connect(cBp);
        cBp.connect(cG);
        cG.connect(dest);
        crunch.start(t0, Math.random() * 0.3, 0.24);

        if (buildingDestroyed) {
          const t = t0 + 0.03;
          // Cracking masonry/timber collapse
          const n1 = c.createBufferSource();
          n1.buffer = noiseBuffer;
          const bp = c.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 0.72;
          bp.frequency.setValueAtTime(1400, t);
          bp.frequency.exponentialRampToValueAtTime(260, t + 0.56);
          const g1 = c.createGain();
          g1.gain.setValueAtTime(0.001, t);
          g1.gain.linearRampToValueAtTime(0.32, t + 0.025);
          g1.gain.exponentialRampToValueAtTime(0.001, t + 0.56);
          n1.connect(bp);
          bp.connect(g1);
          g1.connect(dest);
          n1.start(t, Math.random() * 0.3, 0.6);

          // Deep stone rumble
          const n2 = c.createBufferSource();
          n2.buffer = noiseBuffer;
          const lp = c.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(460, t);
          lp.frequency.exponentialRampToValueAtTime(75, t + 0.62);
          const g2 = c.createGain();
          g2.gain.setValueAtTime(0.001, t);
          g2.gain.linearRampToValueAtTime(0.34, t + 0.03);
          g2.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
          n2.connect(lp);
          lp.connect(g2);
          g2.connect(dest);
          n2.start(t, Math.random() * 0.3, 0.66);

          // 2 delayed falling-brick clatter bursts (+0.16s, +0.30s)
          for (const [delay, freq, gain] of [[0.16, 1250, 0.14], [0.30, 880, 0.11]]) {
            const tb = t0 + delay;
            const nb = c.createBufferSource();
            nb.buffer = noiseBuffer;
            const bpb = c.createBiquadFilter();
            bpb.type = 'bandpass';
            bpb.Q.value = 1.6;
            bpb.frequency.setValueAtTime(freq, tb);
            bpb.frequency.exponentialRampToValueAtTime(freq * 0.35, tb + 0.14);
            const gb = c.createGain();
            gb.gain.setValueAtTime(0.001, tb);
            gb.gain.linearRampToValueAtTime(gain, tb + 0.015);
            gb.gain.exponentialRampToValueAtTime(0.001, tb + 0.16);
            nb.connect(bpb);
            bpb.connect(gb);
            gb.connect(dest);
            nb.start(tb, Math.random() * 0.3, 0.19);
          }
        }
      }
    },
    playTitanKill() {
      const c = ensureCtx();
      if (!c) return;
      const t0 = c.currentTime;
      const dest = comp || c.destination;
      // Visceral low thud + wet bone crunch when Titan crushes a human
      tone(98, 28, 0.24, 'triangle', 0.28, 0);
      tone(64, 22, 0.26, 'sine', 0.26, 0.02);
      if (noiseBuffer) {
        const nb = c.createBufferSource();
        nb.buffer = noiseBuffer;
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.4;
        bp.frequency.setValueAtTime(620, t0);
        bp.frequency.exponentialRampToValueAtTime(140, t0 + 0.16);
        const gn = c.createGain();
        gn.gain.setValueAtTime(0.001, t0);
        gn.gain.linearRampToValueAtTime(0.24, t0 + 0.01);
        gn.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
        nb.connect(bp);
        bp.connect(gn);
        gn.connect(dest);
        nb.start(t0, Math.random() * 0.3, 0.22);
      }
    },
    playMinionEmerge() {
      const c = ensureCtx();
      if (!c) return;
      const t0 = c.currentTime;
      const dest = comp || c.destination;
      // Eerie bubbling organic groan as weak zombie pushes out of Boss belly
      tone(78, 128, 0.42, 'sawtooth', 0.09, 0);
      tone(112, 86, 0.36, 'triangle', 0.08, 0.12);
      if (noiseBuffer) {
        const nb = c.createBufferSource();
        nb.buffer = noiseBuffer;
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.4;
        bp.frequency.setValueAtTime(280, t0);
        bp.frequency.exponentialRampToValueAtTime(680, t0 + 0.32);
        bp.frequency.exponentialRampToValueAtTime(220, t0 + 0.55);
        const gn = c.createGain();
        gn.gain.setValueAtTime(0.001, t0);
        gn.gain.linearRampToValueAtTime(0.11, t0 + 0.09);
        gn.gain.exponentialRampToValueAtTime(0.001, t0 + 0.58);
        nb.connect(bp);
        bp.connect(gn);
        gn.connect(dest);
        nb.start(t0, Math.random() * 0.3, 0.62);
      }
    },
    playMinionBirth() {
      const c = ensureCtx();
      if (!c) return;
      const t0 = c.currentTime;
      const dest = comp || c.destination;
      // Wet squelchy pop + raspy miniature screech
      tone(160, 480, 0.12, 'sine', 0.16, 0);
      tone(520, 290, 0.22, 'sawtooth', 0.10, 0.07);
      if (noiseBuffer) {
        const nb = c.createBufferSource();
        nb.buffer = noiseBuffer;
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 2.2;
        bp.frequency.setValueAtTime(980, t0);
        bp.frequency.exponentialRampToValueAtTime(320, t0 + 0.14);
        const gn = c.createGain();
        gn.gain.setValueAtTime(0.001, t0);
        gn.gain.linearRampToValueAtTime(0.15, t0 + 0.015);
        gn.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
        nb.connect(bp);
        bp.connect(gn);
        gn.connect(dest);
        nb.start(t0, Math.random() * 0.3, 0.19);
      }
    },
    playBarracksSpawn() {
      // Crisp two-tone police/garrison dispatch chirp
      tone(620, 620, 0.09, 'triangle', 0.11, 0);
      tone(880, 920, 0.14, 'triangle', 0.12, 0.095);
      tone(440, 440, 0.12, 'sine', 0.07, 0.11);
    },
    playBarracksDestroyed() {
      const c = ensureCtx();
      if (!c) return;
      const t0 = c.currentTime;
      const dest = comp || c.destination;
      // Booming collapse + metallic siren power-down whine
      tone(74, 22, 0.56, 'sine', 0.34, 0);
      tone(190, 52, 0.42, 'sawtooth', 0.18, 0.02);
      tone(740, 175, 0.62, 'triangle', 0.13, 0.08);
      if (noiseBuffer) {
        const nb = c.createBufferSource();
        nb.buffer = noiseBuffer;
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1150, t0);
        lp.frequency.exponentialRampToValueAtTime(110, t0 + 0.72);
        const gn = c.createGain();
        gn.gain.setValueAtTime(0.001, t0);
        gn.gain.linearRampToValueAtTime(0.32, t0 + 0.025);
        gn.gain.exponentialRampToValueAtTime(0.001, t0 + 0.74);
        nb.connect(lp);
        lp.connect(gn);
        gn.connect(dest);
        nb.start(t0, Math.random() * 0.3, 0.78);
      }
    },
    playWin() {
      const notes = [392, 494, 587, 784];
      notes.forEach((n, i) => tone(n, n, 0.28, 'triangle', 0.12, i * 0.11));
    },
    playLose() {
      tone(310, 220, 0.26, 'triangle', 0.12);
      tone(240, 145, 0.38, 'sawtooth', 0.09, 0.18);
    },
  };
}
