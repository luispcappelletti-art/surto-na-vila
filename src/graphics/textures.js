import * as THREE from 'three';

function createCanvas(w = 512, h = 512) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTex(canvas, { repeatX = 1, repeatY = 1, srgb = true, wrap = true, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = anisotropy;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Fast Sobel 3x3 tangent-space normal map converter from grayscale height canvas
export function heightToNormalTexture(heightCanvas, strength = 2.4, opts = {}) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hctx = heightCanvas.getContext('2d', { willReadFrequently: true });
  const src = hctx.getImageData(0, 0, w, h).data;

  const outCanvas = createCanvas(w, h);
  const octx = outCanvas.getContext('2d');
  const dstImg = octx.createImageData(w, h);
  const dst = dstImg.data;

  const wrap = opts.wrap !== false;
  const sample = (x, y) => {
    let sx = x;
    let sy = y;
    if (wrap) {
      sx = (sx + w) % w;
      sy = (sy + h) % h;
    } else {
      sx = sx < 0 ? 0 : sx >= w ? w - 1 : sx;
      sy = sy < 0 ? 0 : sy >= h ? h - 1 : sy;
    }
    return src[(sy * w + sx) * 4] * 0.003921568627; // / 255
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t  = sample(x,     y - 1);
      const tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y);
      const r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b  = sample(x,     y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + 1.0);

      const idx = (y * w + x) * 4;
      dst[idx]     = Math.max(0, Math.min(255, ((-dx * invLen) * 0.5 + 0.5) * 255));
      dst[idx + 1] = Math.max(0, Math.min(255, ((-dy * invLen) * 0.5 + 0.5) * 255));
      dst[idx + 2] = Math.max(0, Math.min(255, (invLen * 0.5 + 0.5) * 255));
      dst[idx + 3] = 255;
    }
  }

  octx.putImageData(dstImg, 0, 0);
  return configureTex(outCanvas, { ...opts, srgb: false });
}

function createLushGrassPBR() {
  const S = 512;
  const c = createCanvas(S, S);
  const h = createCanvas(S, S);
  const ctx = c.getContext('2d');
  const hctx = h.getContext('2d');
  const rng = mulberry32(101);

  ctx.fillStyle = '#4a8536';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Soil / moss variation patches
  for (let i = 0; i < 480; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = 10 + rng() * 44;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const bright = rng() > 0.44;
    const earth = rng() > 0.9;
    g.addColorStop(
      0,
      earth
        ? 'rgba(110, 86, 52, 0.22)'
        : bright
          ? 'rgba(122, 186, 72, 0.24)'
          : 'rgba(38, 86, 30, 0.26)'
    );
    g.addColorStop(1, 'rgba(74,133,54,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const hg = hctx.createRadialGradient(x, y, 0, x, y, r * 0.7);
    hg.addColorStop(0, bright ? 'rgba(200,200,200,0.22)' : 'rgba(60,60,60,0.22)');
    hg.addColorStop(1, 'rgba(128,128,128,0)');
    hctx.fillStyle = hg;
    hctx.beginPath();
    hctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    hctx.fill();
  }

  // Dense individual grass blades
  for (let i = 0; i < 5200; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const len = 3 + rng() * 7;
    const lean = (rng() - 0.5) * 4;
    ctx.strokeStyle =
      rng() > 0.65
        ? 'rgba(156, 214, 92, 0.42)'
        : rng() > 0.3
          ? 'rgba(68, 130, 44, 0.38)'
          : 'rgba(30, 68, 22, 0.42)';
    ctx.lineWidth = 1.0 + rng() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean, y - len);
    ctx.stroke();

    hctx.strokeStyle = rng() > 0.45 ? 'rgba(235,235,235,0.45)' : 'rgba(40,40,40,0.4)';
    hctx.lineWidth = 1.2;
    hctx.beginPath();
    hctx.moveTo(x, y);
    hctx.lineTo(x + lean, y - len);
    hctx.stroke();
  }

  // Tiny wild clovers & daisies
  for (let i = 0; i < 85; i++) {
    const x = rng() * S;
    const y = rng() * S;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(255, 250, 215, 0.85)' : 'rgba(255, 206, 102, 0.78)';
    ctx.beginPath();
    ctx.arc(x, y, 1.3 + rng() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: configureTex(c, { repeatX: 6, repeatY: 6, srgb: true }),
    normalMap: heightToNormalTexture(h, 2.2, { repeatX: 6, repeatY: 6 }),
  };
}

function createSoccerGrassPBR() {
  const S = 1024;
  const c = createCanvas(S, S);
  const h = createCanvas(S, S);
  const r = createCanvas(S, S);
  const ctx = c.getContext('2d');
  const hctx = h.getContext('2d');
  const rctx = r.getContext('2d');
  const rng = mulberry32(202);

  const stripes = 12;
  const sw = S / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#4d9c37' : '#3d842d';
    ctx.fillRect(i * sw, 0, sw + 1, S);

    // Subtle directional sheen difference between mowed grass stripes
    rctx.fillStyle = i % 2 === 0 ? '#c8c8c8' : '#e0e0e0';
    rctx.fillRect(i * sw, 0, sw + 1, S);
  }
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Subtle organic moisture mottling
  for (let i = 0; i < 650; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const rad = 12 + rng() * 44;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rng() > 0.5 ? 'rgba(138,210,82,0.12)' : 'rgba(22,60,18,0.13)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dense mowed turf grain (albedo + height)
  for (let i = 0; i < 16000; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const bright = rng() > 0.48;
    ctx.fillStyle = bright ? 'rgba(148,224,96,0.18)' : 'rgba(24,68,18,0.20)';
    ctx.fillRect(x, y, 2, 4);
    hctx.fillStyle = bright ? 'rgba(220,220,220,0.34)' : 'rgba(55,55,55,0.32)';
    hctx.fillRect(x, y, 2, 4);
  }

  // Realistic worn earth inside goal mouths and center spot
  const wearSpots = [
    [S * 0.5, S * 0.5, 92, 0.24],
    [94, S * 0.5, 118, 0.48],
    [S - 94, S * 0.5, 118, 0.48],
    [164, S * 0.5, 62, 0.18],
    [S - 164, S * 0.5, 62, 0.18],
  ];
  for (const [cx, cy, rad, a] of wearSpots) {
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, rad);
    grad.addColorStop(0, `rgba(156, 122, 76, ${a})`);
    grad.addColorStop(0.6, `rgba(130, 108, 66, ${a * 0.48})`);
    grad.addColorStop(1, 'rgba(130, 108, 66, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();

    // Worn soil rougher than turf
    const rg = rctx.createRadialGradient(cx, cy, 8, cx, cy, rad);
    rg.addColorStop(0, `rgba(245,245,245,${a})`);
    rg.addColorStop(1, 'rgba(220,220,220,0)');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.arc(cx, cy, rad, 0, Math.PI * 2);
    rctx.fill();
  }

  // Crisp lime-chalk painted soccer pitch markings with subtle wear speckles
  const chalk = createCanvas(S, S);
  const cctx = chalk.getContext('2d');
  cctx.strokeStyle = 'rgba(248, 251, 242, 0.94)';
  cctx.lineWidth = 11;
  cctx.lineJoin = 'round';
  cctx.lineCap = 'round';

  const pad = 52;
  cctx.strokeRect(pad, pad, S - pad * 2, S - pad * 2);
  cctx.beginPath();
  cctx.moveTo(S * 0.5, pad);
  cctx.lineTo(S * 0.5, S - pad);
  cctx.stroke();

  cctx.beginPath();
  cctx.arc(S * 0.5, S * 0.5, 116, 0, Math.PI * 2);
  cctx.stroke();
  cctx.fillStyle = 'rgba(250, 252, 245, 0.96)';
  cctx.beginPath();
  cctx.arc(S * 0.5, S * 0.5, 12, 0, Math.PI * 2);
  cctx.fill();

  cctx.strokeRect(pad, 276, 172, 472);
  cctx.strokeRect(S - pad - 172, 276, 172, 472);
  cctx.strokeRect(pad, 380, 68, 264);
  cctx.strokeRect(S - pad - 68, 380, 68, 264);

  cctx.beginPath();
  cctx.arc(pad + 128, S * 0.5, 88, -0.78, 0.78);
  cctx.stroke();
  cctx.beginPath();
  cctx.arc(S - pad - 128, S * 0.5, 88, Math.PI - 0.78, Math.PI + 0.78);
  cctx.stroke();
  cctx.beginPath();
  cctx.arc(pad + 128, S * 0.5, 9, 0, Math.PI * 2);
  cctx.arc(S - pad - 128, S * 0.5, 9, 0, Math.PI * 2);
  cctx.fill();

  const corners = [
    [pad, pad, 0, Math.PI / 2],
    [S - pad, pad, Math.PI / 2, Math.PI],
    [S - pad, S - pad, Math.PI, Math.PI * 1.5],
    [pad, S - pad, Math.PI * 1.5, Math.PI * 2],
  ];
  for (const [x, y, s, e] of corners) {
    cctx.beginPath();
    cctx.arc(x, y, 32, s, e);
    cctx.stroke();
  }

  // Subtle grass poking through chalk edges
  cctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 4500; i++) {
    cctx.fillStyle = `rgba(0,0,0,${0.18 + rng() * 0.35})`;
    cctx.fillRect(rng() * S, rng() * S, 2, 3);
  }
  ctx.drawImage(chalk, 0, 0);

  return {
    map: configureTex(c, { repeatX: 1, repeatY: 1, srgb: true, wrap: false }),
    normalMap: heightToNormalTexture(h, 1.8, { repeatX: 1, repeatY: 1, wrap: false }),
    roughnessMap: configureTex(r, { repeatX: 1, repeatY: 1, srgb: false, wrap: false }),
  };
}

function createCobblePBR(warm = true) {
  const S = 1024;
  const c = createCanvas(S, S);
  const h = createCanvas(S, S);
  const r = createCanvas(S, S);
  const ctx = c.getContext('2d');
  const hctx = h.getContext('2d');
  const rctx = r.getContext('2d');
  const rng = mulberry32(warm ? 303 : 309);

  // Recessed dark sandy mortar
  ctx.fillStyle = warm ? '#6b5e50' : '#3d4552';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#1a1a1a';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#f2f2f2';
  rctx.fillRect(0, 0, S, S);

  const rows = 14;
  const cols = 10;
  const rh = S / rows;
  const cw = S / cols;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : cw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const jx = (rng() - 0.5) * 4;
      const jy = (rng() - 0.5) * 4;
      const x = col * cw + offset + 5 + jx;
      const y = row * rh + 5 + jy;
      const w = cw - 10;
      const hh = rh - 10;
      const tone = (rng() - 0.5) * 28;
      const isAccentStone = !warm && rng() > 0.86;

      if (warm) {
        const cr = Math.min(255, Math.max(0, 212 + tone));
        const cg = Math.min(255, Math.max(0, 194 + tone * 0.92));
        const cb = Math.min(255, Math.max(0, 166 + tone * 0.8));
        ctx.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`;
      } else if (isAccentStone) {
        ctx.fillStyle = `rgb(${(92 + tone) | 0},${(100 + tone) | 0},${(114 + tone) | 0})`;
      } else {
        const cr = Math.min(255, Math.max(0, 146 + tone));
        const cg = Math.min(255, Math.max(0, 155 + tone));
        const cb = Math.min(255, Math.max(0, 170 + tone));
        ctx.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`;
      }

      const rad = 14;
      ctx.beginPath();
      ctx.roundRect(x, y, w, hh, rad);
      ctx.fill();

      // Top rounded highlight + bottom bevel shadow
      const grad = ctx.createLinearGradient(x, y, x, y + hh);
      grad.addColorStop(0, 'rgba(255,255,255,0.24)');
      grad.addColorStop(0.45, 'rgba(255,255,255,0.03)');
      grad.addColorStop(1, 'rgba(18,14,10,0.28)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, w, hh, rad);
      ctx.fill();

      // Height pillow for Sobel normal map
      const hv = (182 + (rng() - 0.5) * 44) | 0;
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.beginPath();
      hctx.roundRect(x, y, w, hh, rad);
      hctx.fill();
      hctx.fillStyle = `rgba(255,255,255,0.45)`;
      hctx.beginPath();
      hctx.roundRect(x + 7, y + 7, w - 14, hh - 14, rad * 0.65);
      hctx.fill();

      // Slightly worn smooth top roughness so cobblestones gleam under lamps!
      const rv = warm ? (145 + rng() * 50) | 0 : (100 + rng() * 55) | 0;
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.beginPath();
      rctx.roundRect(x + 3, y + 3, w - 6, hh - 6, rad * 0.8);
      rctx.fill();
    }
  }

  // Fine mineral grain & subtle dust/moss in joints
  for (let i = 0; i < 6000; i++) {
    const px = rng() * S;
    const py = rng() * S;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,240,0.09)' : 'rgba(20,16,12,0.11)';
    ctx.fillRect(px, py, 2, 2);
    hctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    hctx.fillRect(px, py, 2, 2);
  }

  return {
    map: configureTex(c, { repeatX: 3, repeatY: 3, srgb: true }),
    normalMap: heightToNormalTexture(h, 3.8, { repeatX: 3, repeatY: 3 }),
    roughnessMap: configureTex(r, { repeatX: 3, repeatY: 3, srgb: false }),
  };
}

function createAsphaltPBR(wet = false) {
  const S = 1024;
  const c = createCanvas(S, S);
  const h = createCanvas(S, S);
  const r = createCanvas(S, S);
  const ctx = c.getContext('2d');
  const hctx = h.getContext('2d');
  const rctx = r.getContext('2d');
  const rng = mulberry32(wet ? 405 : 401);

  ctx.fillStyle = wet ? '#242934' : '#393f4b';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = wet ? '#b2b2b2' : '#e0e0e0';
  rctx.fillRect(0, 0, S, S);

  // Fine stone aggregate grain
  for (let i = 0; i < 24000; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const bright = rng() > 0.48;
    const v = bright ? 240 : 12;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.04 + rng() * 0.06})`;
    ctx.fillRect(x, y, 2, 2);
    hctx.fillStyle = bright ? 'rgba(205,205,205,0.28)' : 'rgba(52,52,52,0.28)';
    hctx.fillRect(x, y, 2, 2);
  }

  // Subtle sealed asphalt cracks
  ctx.strokeStyle = wet ? 'rgba(8,10,16,0.55)' : 'rgba(22,26,32,0.45)';
  hctx.strokeStyle = 'rgba(25,25,25,0.65)';
  for (let i = 0; i < 8; i++) {
    let cx = rng() * S;
    let cy = rng() * S;
    ctx.lineWidth = 1.6;
    hctx.lineWidth = 2.0;
    ctx.beginPath();
    hctx.beginPath();
    ctx.moveTo(cx, cy);
    hctx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (rng() - 0.5) * 44;
      cy += (rng() - 0.5) * 44;
      ctx.lineTo(cx, cy);
      hctx.lineTo(cx, cy);
    }
    ctx.stroke();
    hctx.stroke();
  }

  // Tire wear lanes
  ctx.fillStyle = 'rgba(12, 16, 22, 0.2)';
  ctx.fillRect(190, 0, 120, S);
  ctx.fillRect(714, 0, 120, S);
  rctx.fillStyle = 'rgba(140,140,140,0.35)';
  rctx.fillRect(190, 0, 120, S);
  rctx.fillRect(714, 0, 120, S);

  // Mirror-smooth rain puddles on twilight/night asphalt!
  if (wet) {
    for (let i = 0; i < 24; i++) {
      const px = rng() * S;
      const py = rng() * S;
      const rx = 56 + rng() * 120;
      const ry = 42 + rng() * 96;
      const rot = rng() * Math.PI;

      const ag = ctx.createRadialGradient(px, py, 12, px, py, Math.max(rx, ry));
      ag.addColorStop(0, 'rgba(10, 14, 24, 0.62)');
      ag.addColorStop(0.68, 'rgba(16, 22, 34, 0.34)');
      ag.addColorStop(1, 'rgba(16, 22, 34, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();

      // Ultra-glossy puddle roughness (~0.04)
      const rg = rctx.createRadialGradient(px, py, 8, px, py, Math.max(rx, ry));
      rg.addColorStop(0, 'rgba(8, 8, 8, 0.98)');
      rg.addColorStop(0.68, 'rgba(20, 20, 20, 0.9)');
      rg.addColorStop(1, 'rgba(178, 178, 178, 0)');
      rctx.fillStyle = rg;
      rctx.beginPath();
      rctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
      rctx.fill();

      // Flatten micro-bump inside puddles for mirror reflection!
      const hg = hctx.createRadialGradient(px, py, 10, px, py, Math.max(rx, ry));
      hg.addColorStop(0, 'rgba(128,128,128,0.96)');
      hg.addColorStop(0.75, 'rgba(128,128,128,0.75)');
      hg.addColorStop(1, 'rgba(128,128,128,0)');
      hctx.fillStyle = hg;
      hctx.beginPath();
      hctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  return {
    map: configureTex(c, { repeatX: 2, repeatY: 2, srgb: true }),
    normalMap: heightToNormalTexture(h, wet ? 1.8 : 2.3, { repeatX: 2, repeatY: 2 }),
    roughnessMap: configureTex(r, { repeatX: 2, repeatY: 2, srgb: false }),
  };
}

function createStuccoPBR(baseHex, trimHex = '#ebe1cf') {
  const S = 512;
  const c = createCanvas(S, S);
  const h = createCanvas(S, S);
  const ctx = c.getContext('2d');
  const hctx = h.getContext('2d');
  const rng = mulberry32(baseHex.split('').reduce((a, ch) => a + ch.charCodeAt(0) * 37, 13));

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);

  // Subtle trowel plaster clouds
  for (let i = 0; i < 360; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const rad = 16 + rng() * 58;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const hi = rng() > 0.5;
    g.addColorStop(0, hi ? 'rgba(255,255,255,0.065)' : 'rgba(28,20,14,0.075)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    const hg = hctx.createRadialGradient(x, y, 0, x, y, rad);
    hg.addColorStop(0, hi ? 'rgba(185,185,185,0.22)' : 'rgba(72,72,72,0.22)');
    hg.addColorStop(1, 'rgba(128,128,128,0)');
    hctx.fillStyle = hg;
    hctx.beginPath();
    hctx.arc(x, y, rad, 0, Math.PI * 2);
    hctx.fill();
  }

  // Fine sand grain
  for (let i = 0; i < 3800; i++) {
    const x = rng() * S;
    const y = rng() * S;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(x, y, 2, 2);
    hctx.fillStyle = rng() > 0.5 ? 'rgba(215,215,215,0.2)' : 'rgba(42,42,42,0.2)';
    hctx.fillRect(x, y, 2, 2);
  }

  // Subtle exposed weathered brick patch near lower corner for lived-in charm
  if (rng() > 0.3) {
    const bx = 54 + rng() * 240;
    const by = S - 120;
    ctx.save();
    ctx.globalAlpha = 0.24;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        ctx.fillStyle = row % 2 === 0 ? '#8c4430' : '#733827';
        ctx.fillRect(bx + col * 24 + (row % 2) * 10, by + row * 12, 20, 9);
      }
    }
    ctx.restore();
  }

  // Rain streaks gently under top cornice
  for (let i = 0; i < 24; i++) {
    const sx = rng() * S;
    const len = 45 + rng() * 140;
    const sg = ctx.createLinearGradient(sx, 24, sx, 24 + len);
    sg.addColorStop(0, 'rgba(24, 18, 12, 0.16)');
    sg.addColorStop(1, 'rgba(24, 18, 12, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sx, 24, 4 + rng() * 8, len);
  }

  // Strong grounded ambient occlusion at base & crisp cornice
  const aoBot = ctx.createLinearGradient(0, S - 135, 0, S);
  aoBot.addColorStop(0, 'rgba(24, 16, 12, 0)');
  aoBot.addColorStop(1, 'rgba(20, 14, 10, 0.40)');
  ctx.fillStyle = aoBot;
  ctx.fillRect(0, S - 135, S, 135);

  ctx.fillStyle = trimHex;
  ctx.globalAlpha = 0.8;
  ctx.fillRect(0, 0, S, 20);
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 20, S, 8);
  ctx.globalAlpha = 1;

  return {
    map: configureTex(c, { repeatX: 1, repeatY: 1, srgb: true, wrap: false }),
    normalMap: heightToNormalTexture(h, 2.5, { repeatX: 1, repeatY: 1, wrap: false }),
  };
}

function createRoofPBR(baseHex) {
  const S = 512;
  const c = createCanvas(S, S);
  const h = createCanvas(S, S);
  const ctx = c.getContext('2d');
  const hctx = h.getContext('2d');
  const baseColor = new THREE.Color(baseHex);
  const rng = mulberry32(Math.floor(baseColor.r * 999 + baseColor.g * 333 + baseColor.b * 77));

  ctx.fillStyle = '#24140e';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#121212';
  hctx.fillRect(0, 0, S, S);

  const rows = 12;
  const cols = 12;
  const rh = S / rows;
  const cw = S / cols;

  for (let row = 0; row < rows; row++) {
    const off = (row % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const colCopy = baseColor.clone();
      const shift = (rng() - 0.5) * 0.2;
      colCopy.offsetHSL(shift * 0.08, shift * 0.18, shift);

      const x = col * cw + off;
      const y = row * rh;

      ctx.fillStyle = `#${colCopy.getHexString()}`;
      ctx.beginPath();
      ctx.roundRect(x + 1, y, cw - 2, rh + 5, [0, 0, 14, 14]);
      ctx.fill();

      // Cylindrical barrel-tile shading
      const tg = ctx.createLinearGradient(x, y, x + cw, y);
      tg.addColorStop(0, 'rgba(0,0,0,0.32)');
      tg.addColorStop(0.45, 'rgba(255,255,255,0.22)');
      tg.addColorStop(1, 'rgba(0,0,0,0.34)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.roundRect(x + 1, y, cw - 2, rh + 5, [0, 0, 14, 14]);
      ctx.fill();

      // Lip shadow & occasional moss speck in joints
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x + 1, y + rh - 3, cw - 2, 6);
      if (rng() > 0.78) {
        ctx.fillStyle = 'rgba(66, 98, 42, 0.42)';
        ctx.beginPath();
        ctx.ellipse(x + cw * 0.5, y + rh - 2, cw * 0.28, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Curved barrel height profile
      const hg = hctx.createLinearGradient(x, y, x + cw, y);
      hg.addColorStop(0, '#363636');
      hg.addColorStop(0.5, '#f8f8f8');
      hg.addColorStop(1, '#363636');
      hctx.fillStyle = hg;
      hctx.beginPath();
      hctx.roundRect(x + 1, y + 1, cw - 2, rh, [0, 0, 12, 12]);
      hctx.fill();
    }
  }

  return {
    map: configureTex(c, { repeatX: 2, repeatY: 2, srgb: true }),
    normalMap: heightToNormalTexture(h, 4.2, { repeatX: 2, repeatY: 2 }),
  };
}

function createWindowTexture(lit = true, warmHex = '#ffcb6b') {
  const S = 256;
  const c = createCanvas(S, S);
  const ctx = c.getContext('2d');

  if (lit) {
    // Rich warm interior room depth gradient
    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#fff7dc');
    g.addColorStop(0.42, warmHex);
    g.addColorStop(1, '#cf6f25');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // Subtle interior bookshelf / lampshade silhouette for photoreal depth
    ctx.fillStyle = 'rgba(92, 42, 16, 0.34)';
    ctx.fillRect(28, 148, 66, 108);
    ctx.fillStyle = 'rgba(130, 58, 22, 0.26)';
    ctx.fillRect(156, 164, 72, 92);

    // Glowing pendant shade silhouette near top-center
    const orb = ctx.createRadialGradient(128, 76, 8, 128, 76, 76);
    orb.addColorStop(0, 'rgba(255,255,248,0.96)');
    orb.addColorStop(0.55, 'rgba(255,222,135,0.45)');
    orb.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(84, 44, 18, 0.55)';
    ctx.fillRect(126, 0, 4, 44);
    ctx.beginPath();
    ctx.moveTo(106, 62);
    ctx.lineTo(150, 62);
    ctx.lineTo(140, 42);
    ctx.lineTo(116, 42);
    ctx.closePath();
    ctx.fill();

    // Draped curtains on sides
    ctx.fillStyle = 'rgba(110, 52, 22, 0.32)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(68, 0);
    ctx.quadraticCurveTo(36, 128, 56, S);
    ctx.lineTo(0, S);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(S, 0);
    ctx.lineTo(S - 68, 0);
    ctx.quadraticCurveTo(S - 36, 128, S - 56, S);
    ctx.lineTo(S, S);
    ctx.closePath();
    ctx.fill();
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#4f7494');
    g.addColorStop(0.55, '#25394f');
    g.addColorStop(1, '#121d2b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }

  // Diagonal glass reflection glint
  ctx.fillStyle = lit ? 'rgba(255,255,255,0.16)' : 'rgba(210, 232, 255, 0.24)';
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(92, 0);
  ctx.lineTo(34, S);
  ctx.lineTo(0, S);
  ctx.closePath();
  ctx.fill();

  return configureTex(c, { repeatX: 1, repeatY: 1, srgb: true, wrap: false });
}

function createAwningTexture(stripeHex) {
  const S = 256;
  const c = createCanvas(S, 128);
  const ctx = c.getContext('2d');
  const stripes = 8;
  const sw = S / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeHex : '#fbf3e4';
    ctx.fillRect(i * sw, 0, sw + 1, 128);
  }
  // Subtle fabric weave
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, S, 1);

  const shade = ctx.createLinearGradient(0, 0, 0, 128);
  shade.addColorStop(0, 'rgba(0,0,0,0.22)');
  shade.addColorStop(0.75, 'rgba(255,255,255,0.08)');
  shade.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, S, 128);
  return configureTex(c, { repeatX: 1, repeatY: 1, srgb: true, wrap: false });
}

function createSignTexture(label, bgHex = '#2c1e16', fgHex = '#ffdfa0') {
  const c = createCanvas(512, 160);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, bgHex);
  g.addColorStop(1, '#140f0c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = fgHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 136);
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.55;
  ctx.strokeRect(24, 24, 464, 112);
  ctx.globalAlpha = 1;

  ctx.fillStyle = fgHex;
  ctx.font = 'bold 66px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 84, 420);

  return configureTex(c, { repeatX: 1, repeatY: 1, srgb: true, wrap: false });
}

function createSoilCliffPBR() {
  const c = createCanvas(512, 256);
  const h = createCanvas(512, 256);
  const ctx = c.getContext('2d');
  const hctx = h.getContext('2d');
  const rng = mulberry32(707);

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#6e4f32');
  g.addColorStop(0.28, '#5a3e29');
  g.addColorStop(0.58, '#4a3b31');
  g.addColorStop(1, '#2b2528');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  hctx.fillStyle = '#7c7c7c';
  hctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 62; i++) {
    const y = 26 + rng() * 218;
    const bright = rng() > 0.5;
    const hh = 4 + rng() * 14;
    ctx.fillStyle = bright ? 'rgba(136, 102, 74, 0.28)' : 'rgba(18, 12, 10, 0.28)';
    ctx.fillRect(0, y, 512, hh);
    hctx.fillStyle = bright ? 'rgba(195,195,195,0.35)' : 'rgba(52,52,52,0.35)';
    hctx.fillRect(0, y, 512, hh);
  }

  for (let i = 0; i < 160; i++) {
    const x = rng() * 512;
    const y = 28 + rng() * 216;
    const rx = 5 + rng() * 18;
    const ry = 3 + rng() * 9;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(122, 102, 84, 0.55)' : 'rgba(38, 28, 24, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();

    hctx.fillStyle = 'rgba(235,235,235,0.65)';
    hctx.beginPath();
    hctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    hctx.fill();
  }

  // Thick overhanging mossy turf lip
  ctx.fillStyle = '#488836';
  ctx.fillRect(0, 0, 512, 22);
  for (let x = 0; x < 512; x += 12) {
    const hh = 16 + rng() * 20;
    ctx.fillStyle = rng() > 0.5 ? '#58a340' : '#3a752b';
    ctx.beginPath();
    ctx.ellipse(x + 6, 17, 10, hh * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    hctx.fillStyle = '#e8e8e8';
    hctx.beginPath();
    hctx.ellipse(x + 6, 17, 10, hh * 0.56, 0, 0, Math.PI * 2);
    hctx.fill();
  }

  return {
    map: configureTex(c, { repeatX: 4, repeatY: 1, srgb: true }),
    normalMap: heightToNormalTexture(h, 3.0, { repeatX: 4, repeatY: 1 }),
  };
}

function createWoodPlankPBR() {
  const S = 512;
  const c = createCanvas(S, S);
  const h = createCanvas(S, S);
  const ctx = c.getContext('2d');
  const hctx = h.getContext('2d');
  const rng = mulberry32(818);

  ctx.fillStyle = '#7e5534';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, S, S);

  const planks = 8;
  const pw = S / planks;
  for (let i = 0; i < planks; i++) {
    const shift = (rng() - 0.5) * 30;
    ctx.fillStyle = `rgb(${(138 + shift) | 0}, ${(92 + shift * 0.72) | 0}, ${(56 + shift * 0.52) | 0})`;
    ctx.fillRect(i * pw + 2, 0, pw - 4, S);
    hctx.fillStyle = `rgb(${(180 + shift * 0.5) | 0},${(180 + shift * 0.5) | 0},${(180 + shift * 0.5) | 0})`;
    hctx.fillRect(i * pw + 2, 0, pw - 4, S);

    ctx.fillStyle = 'rgba(24, 14, 6, 0.58)';
    ctx.fillRect(i * pw, 0, 4, S);
    hctx.fillStyle = '#181818';
    hctx.fillRect(i * pw, 0, 4, S);

    // Fine wood grain fibers
    for (let j = 0; j < 44; j++) {
      const gx = i * pw + 6 + rng() * (pw - 12);
      ctx.strokeStyle = rng() > 0.45 ? 'rgba(54, 30, 14, 0.24)' : 'rgba(186, 134, 84, 0.16)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx + (rng() - 0.5) * 6, S);
      ctx.stroke();

      hctx.strokeStyle = 'rgba(80,80,80,0.22)';
      hctx.beginPath();
      hctx.moveTo(gx, 0);
      hctx.lineTo(gx + (rng() - 0.5) * 6, S);
      hctx.stroke();
    }

    // Iron nails at plank ends
    for (const ny of [26, S - 26, S * 0.5]) {
      for (const nx of [i * pw + 12, (i + 1) * pw - 12]) {
        ctx.fillStyle = '#2d2926';
        ctx.beginPath();
        ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return {
    map: configureTex(c, { repeatX: 2, repeatY: 1, srgb: true }),
    normalMap: heightToNormalTexture(h, 3.2, { repeatX: 2, repeatY: 1 }),
  };
}

function createBarkPBR() {
  const S = 256;
  const c = createCanvas(S, S);
  const h = createCanvas(S, S);
  const ctx = c.getContext('2d');
  const hctx = h.getContext('2d');
  const rng = mulberry32(911);

  ctx.fillStyle = '#5c3f2b';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#707070';
  hctx.fillRect(0, 0, S, S);

  for (let i = 0; i < 160; i++) {
    const x = rng() * S;
    const w = 3 + rng() * 10;
    const hi = rng() > 0.45;
    ctx.fillStyle = hi ? 'rgba(116, 84, 58, 0.36)' : 'rgba(32, 20, 14, 0.48)';
    ctx.fillRect(x, 0, w, S);
    hctx.fillStyle = hi ? 'rgba(215,215,215,0.45)' : 'rgba(30,30,30,0.45)';
    hctx.fillRect(x, 0, w, S);
  }

  return {
    map: configureTex(c, { repeatX: 2, repeatY: 2, srgb: true }),
    normalMap: heightToNormalTexture(h, 3.8, { repeatX: 2, repeatY: 2 }),
  };
}

// Organic foliage cluster texture for lush realistic tree canopies
function createLeafClusterTexture() {
  const S = 256;
  const c = createCanvas(S, S);
  const ctx = c.getContext('2d');
  const rng = mulberry32(555);

  ctx.clearRect(0, 0, S, S);
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const rad = Math.pow(rng(), 0.65) * 86;
    const lx = S * 0.5 + Math.cos(a) * rad;
    const ly = S * 0.5 + Math.sin(a) * rad;
    const shade = 195 + Math.floor(rng() * 60);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a + (rng() - 0.5) * 1.2);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 + rng() * 14, 15 + rng() * 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Leaf midrib highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.stroke();
    ctx.restore();
  }
  return configureTex(c, { repeatX: 1, repeatY: 1, srgb: true, wrap: false });
}

// Woven transparent soccer goal net & chain-link fence texture
function createNetMeshTexture() {
  const S = 128;
  const c = createCanvas(S, S);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.strokeStyle = 'rgba(244, 248, 252, 0.85)';
  ctx.lineWidth = 3;
  const step = 16;
  for (let i = -S; i < S * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + S, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + S, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
  }
  return configureTex(c, { repeatX: 3, repeatY: 2, srgb: true });
}

// Organic mottled zombie skin texture so close-ups look detailed and tactile
function createZombieSkinTexture() {
  const S = 256;
  const c = createCanvas(S, S);
  const ctx = c.getContext('2d');
  const rng = mulberry32(666);

  ctx.fillStyle = '#e0e5d8';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 180; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const rad = 8 + rng() * 26;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rng() > 0.35 ? 'rgba(92,118,86,0.22)' : 'rgba(72,56,74,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTex(c, { repeatX: 1, repeatY: 1, srgb: true });
}

function createClockFaceTexture() {
  const c = createCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  ctx.fillStyle = '#c8953a';
  ctx.beginPath();
  ctx.arc(256, 256, 244, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(256, 256, 24, 256, 256, 214);
  g.addColorStop(0, '#fffbef');
  g.addColorStop(0.75, '#f2d99a');
  g.addColorStop(1, '#c8984c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(256, 256, 214, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#382518';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 256, 178, 0, Math.PI * 2);
  ctx.stroke();

  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#2d1c12';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(numerals[i], 256 + Math.cos(a) * 144, 256 + Math.sin(a) * 144);
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate((i / 12) * Math.PI * 2);
    ctx.fillRect(i % 3 === 0 ? -7 : -4, -206, i % 3 === 0 ? 14 : 8, i % 3 === 0 ? 24 : 16);
    ctx.restore();
  }
  return configureTex(c, { repeatX: 1, repeatY: 1, srgb: true, wrap: false });
}

function createShadowBlobTexture() {
  const c = createCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(6, 10, 16, 0.62)');
  g.addColorStop(0.55, 'rgba(6, 10, 16, 0.28)');
  g.addColorStop(1, 'rgba(6, 10, 16, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return configureTex(c, { repeatX: 1, repeatY: 1, srgb: true, wrap: false });
}

function createContactAORectTexture() {
  const c = createCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 64);
  g.addColorStop(0, 'rgba(6, 10, 14, 0.56)');
  g.addColorStop(0.68, 'rgba(6, 10, 14, 0.34)');
  g.addColorStop(1, 'rgba(6, 10, 14, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(4, 4, 120, 120, 26);
  ctx.fill();
  return configureTex(c, { repeatX: 1, repeatY: 1, srgb: true, wrap: false });
}

function createSoftGlowDiscTexture(hexColor = '#ffd580') {
  const c = createCanvas(128, 128);
  const ctx = c.getContext('2d');
  const col = new THREE.Color(hexColor);
  const r = (col.r * 255) | 0;
  const g = (col.g * 255) | 0;
  const b = (col.b * 255) | 0;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.72)`);
  grad.addColorStop(0.45, `rgba(${r},${g},${b},0.25)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return configureTex(c, { repeatX: 1, repeatY: 1, srgb: true, wrap: false });
}

function createSoccerBallTexture() {
  const c = createCanvas(256, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(0, 0, 256, 128);

  // Subtle seam grid lines & classic black pentagons
  ctx.strokeStyle = 'rgba(130, 140, 150, 0.35)';
  ctx.lineWidth = 2;
  const centers = [
    [32, 32], [96, 32], [160, 32], [224, 32],
    [64, 64], [128, 64], [192, 64], [0, 64], [256, 64],
    [32, 96], [96, 96], [160, 96], [224, 96],
  ];
  for (let i = 0; i < centers.length; i++) {
    const [cx, cy] = centers[i];
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(a) * 14;
      const py = cy + Math.sin(a) * 13;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#181c24' : '#f4f6f8';
    ctx.fill();
    ctx.stroke();
  }
  return configureTex(c, { repeatX: 1, repeatY: 1, srgb: true });
}

export function createTextureLibrary() {
  const stuccoCache = new Map();
  const roofCache = new Map();
  const awningCache = new Map();
  const signCache = new Map();

  const grassPBR = createLushGrassPBR();
  const soccerPBR = createSoccerGrassPBR();
  const cobbleWarmPBR = createCobblePBR(true);
  const cobbleCoolPBR = createCobblePBR(false);
  const asphaltDryPBR = createAsphaltPBR(false);
  const asphaltWetPBR = createAsphaltPBR(true);
  const soilCliffPBR = createSoilCliffPBR();
  const woodPlankPBR = createWoodPlankPBR();
  const barkPBR = createBarkPBR();

  return {
    grass: grassPBR.map,
    grassNormal: grassPBR.normalMap,
    soccerGrass: soccerPBR.map,
    soccerNormal: soccerPBR.normalMap,
    soccerRoughness: soccerPBR.roughnessMap,
    soccerBall: createSoccerBallTexture(),
    cobbleWarm: cobbleWarmPBR,
    cobbleCool: cobbleCoolPBR,
    asphaltDry: asphaltDryPBR,
    asphaltWet: asphaltWetPBR,
    soilCliff: soilCliffPBR.map,
    soilCliffNormal: soilCliffPBR.normalMap,
    woodPlank: woodPlankPBR.map,
    woodPlankNormal: woodPlankPBR.normalMap,
    bark: barkPBR.map,
    barkNormal: barkPBR.normalMap,
    leafCluster: createLeafClusterTexture(),
    netMesh: createNetMeshTexture(),
    zombieSkin: createZombieSkinTexture(),
    windowLitWarm: createWindowTexture(true, '#ffcb6b'),
    windowLitCool: createWindowTexture(true, '#ffe3a8'),
    windowDark: createWindowTexture(false),
    clockFace: createClockFaceTexture(),
    shadowBlob: createShadowBlobTexture(),
    aoRect: createContactAORectTexture(),
    glowDiscWarm: createSoftGlowDiscTexture('#ffbe66'),
    glowDiscCyan: createSoftGlowDiscTexture('#7de3ff'),
    glowDiscLime: createSoftGlowDiscTexture('#62ff66'),
    particleOrb: createSoftGlowDiscTexture('#ffffff'),
    getStuccoPBR(hex, trim = '#efe5d3') {
      const k = `${hex}_${trim}`;
      if (!stuccoCache.has(k)) stuccoCache.set(k, createStuccoPBR(hex, trim));
      return stuccoCache.get(k);
    },
    getRoofPBR(hex) {
      if (!roofCache.has(hex)) roofCache.set(hex, createRoofPBR(hex));
      return roofCache.get(hex);
    },
    getAwning(hex) {
      if (!awningCache.has(hex)) awningCache.set(hex, createAwningTexture(hex));
      return awningCache.get(hex);
    },
    getSign(label, bg = '#2c1e16', fg = '#ffdfa0') {
      const k = `${label}_${bg}_${fg}`;
      if (!signCache.has(k)) signCache.set(k, createSignTexture(label, bg, fg));
      return signCache.get(k);
    },
  };
}
