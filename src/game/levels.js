// Four handcrafted diorama levels with distinct lighting moods, architecture, calmer tactical pacing,
// expanding populations, guard EXP tiers, and live tactical actions.
// Coordinates are centered at (0, 0) spanning [-width/2..width/2, -depth/2..depth/2].

export const ZOMBIE_TYPES = {
  walker: {
    id: 'walker',
    name: 'Andarilho',
    tag: 'Equilibrado',
    speed: 2.40,
    hp: 4,
    infectRadius: 1.05,
    detectRadius: 4.5,
    color: '#5cff62',
    accent: '#2e6f5e',
  },
  sprinter: {
    id: 'sprinter',
    name: 'Corredor',
    tag: 'Muito Rápido',
    speed: 3.70,
    hp: 3,
    infectRadius: 1.08,
    detectRadius: 5.5,
    color: '#ffe147',
    accent: '#c9384a',
  },
  brute: {
    id: 'brute',
    name: 'Brutamontes',
    tag: 'Área + Tanque',
    speed: 1.92,
    hp: 12,
    infectRadius: 1.95,
    detectRadius: 4.2,
    color: '#46ffb0',
    accent: '#2a4d3c',
  },
  titan: {
    id: 'titan',
    name: 'Titã Boss',
    tag: 'Demolidor',
    speed: 1.18,
    hp: 85,
    infectRadius: 2.95,
    destroyRadius: 4.4,
    detectRadius: 6.2,
    color: '#9cff4a',
    accent: '#2e4a22',
  },
  minion: {
    id: 'minion',
    name: 'Zumbi Fraco',
    tag: 'Cria do Boss',
    speed: 2.25,
    hp: 1.8,
    infectRadius: 0.98,
    detectRadius: 5.0,
    color: '#a8ff6e',
    accent: '#3d5e2a',
    placeable: false,
  },
};

export const PLACEABLE_ZOMBIE_KEYS = ['walker', 'sprinter', 'brute', 'titan'];

export const GUARD_LEVELS = [
  {
    level: 1,
    xp: 0,
    weapon: 'Pistola Tática',
    dmg: 1.4,
    cooldown: 0.92,
    range: 6.6,
    stun: 0.36,
    beamColor: '#ffd466',
    beamRadius: 0.028,
    splash: 0,
  },
  {
    level: 2,
    xp: 15,
    weapon: 'Carabina Tática',
    dmg: 1.9,
    cooldown: 0.72,
    range: 7.4,
    stun: 0.38,
    beamColor: '#ffbe4a',
    beamRadius: 0.036,
    splash: 0,
  },
  {
    level: 3,
    xp: 40,
    weapon: 'Fuzil Pesado',
    dmg: 2.6,
    cooldown: 0.54,
    range: 8.2,
    stun: 0.40,
    beamColor: '#ff9638',
    beamRadius: 0.044,
    splash: 0,
  },
  {
    level: 4,
    xp: 75,
    weapon: 'Canhão de Elite',
    dmg: 3.4,
    cooldown: 0.40,
    range: 9.0,
    stun: 0.44,
    beamColor: '#ff5d42',
    beamRadius: 0.056,
    splash: 1.55,
  },
];

export const TACTICAL_ACTIONS = [
  {
    id: 'lure',
    name: 'Atrair',
    cost: 20,
    cooldown: 6,
    radius: 6.5,
    duration: 6.5,
    color: '#5cff62',
    hint: 'Toque no mapa para atrair zumbis até lá',
  },
  {
    id: 'frenzy',
    name: 'Frenesi',
    cost: 25,
    cooldown: 8,
    radius: 6.8,
    duration: 6.0,
    color: '#ffb845',
    hint: 'Toque perto dos zumbis para acelerá-los (+45%)',
  },
  {
    id: 'emp',
    name: 'Apagão',
    cost: 30,
    cooldown: 10,
    radius: 6.2,
    duration: 5.5,
    color: '#c48aff',
    hint: 'Toque perto de guardas/curandeiros para desativá-los',
  },
  {
    id: 'spawn',
    name: 'Reforço',
    cost: 40,
    cooldown: 12,
    radius: 2.0,
    duration: 0,
    color: '#ffe147',
    hint: 'Toque em rua ou praça livre para invocar um Corredor',
  },
];

function makeBuildingAabbs(buildings) {
  return buildings.map((b) => {
    const rot = Math.abs(Math.sin(b.rotY || 0)) > 0.5;
    const hw = (rot ? b.d : b.w) * 0.5 + 0.25;
    const hd = (rot ? b.w : b.d) * 0.5 + 0.25;
    return { x1: b.x - hw, x2: b.x + hw, z1: b.z - hd, z2: b.z + hd };
  });
}

function finalizeLevel(raw) {
  const obstacles = [...makeBuildingAabbs(raw.buildings || [])];
  if (raw.fountain) {
    obstacles.push({
      x1: raw.fountain.x - 1.9,
      x2: raw.fountain.x + 1.9,
      z1: raw.fountain.z - 1.9,
      z2: raw.fountain.z + 1.9,
    });
  }
  if (raw.clockTower) {
    obstacles.push({
      x1: raw.clockTower.x - 1.95,
      x2: raw.clockTower.x + 1.95,
      z1: raw.clockTower.z - 1.95,
      z2: raw.clockTower.z + 1.95,
    });
  }
  for (const car of raw.cars || []) {
    const rot = Math.abs(Math.sin(car.rotY || 0)) > 0.5;
    const hw = rot ? 1.15 : 0.72;
    const hd = rot ? 0.72 : 1.15;
    obstacles.push({ x1: car.x - hw, x2: car.x + hw, z1: car.z - hd, z2: car.z + hd });
  }
  for (const ms of raw.stalls || []) {
    const rot = Math.abs(Math.sin(ms.rotY || 0)) > 0.5;
    const hw = rot ? 0.6 : 1.1;
    const hd = rot ? 1.1 : 0.6;
    obstacles.push({ x1: ms.x - hw, x2: ms.x + hw, z1: ms.z - hd, z2: ms.z + hd });
  }

  // Water obstacles are carved out wherever a bridge sits!
  const waterZones = (raw.waters || []).map((wt) => ({
    x1: wt.x - wt.w * 0.5,
    x2: wt.x + wt.w * 0.5,
    z1: wt.z - wt.d * 0.5,
    z2: wt.z + wt.d * 0.5,
  }));
  const bridgeZones = (raw.bridges || []).map((br) => ({
    x1: br.x - br.w * 0.5 + 0.1,
    x2: br.x + br.w * 0.5 - 0.1,
    z1: br.z - br.d * 0.5 + 0.1,
    z2: br.z + br.d * 0.5 - 0.1,
  }));

  return { ...raw, obstacles, waterZones, bridgeZones };
}

const RAW_LEVELS = [
  // =========================================================================
  // FASE 1: PRAÇA DO CAMPINHO — Golden Hour / Pôr do Sol Vibrante (26×26)
  // =========================================================================
  {
    id: 0,
    name: 'Praça do Campinho',
    subtitle: 'Pôr do Sol',
    timeLimit: 65,
    barracksIndices: [6],
    width: 26,
    depth: 26,
    wetRoads: false,
    coolCobble: false,
    zombies: { walker: 3, sprinter: 1, brute: 0, titan: 1 },
    mood: {
      isNight: false,
      skyTop: '#235898',
      skyMid: '#e88b55',
      skyBottom: '#ffca7a',
      sunDir: [0.65, 0.50, 0.56],
      sunColor: '#ffdfa0',
      sunIntensity: 2.55,
      sunSize: 0.994,
      starAlpha: 0.0,
      hemiSky: '#a8d6ff',
      hemiGround: '#7d5b3e',
      hemiIntensity: 1.0,
      rimColor: '#90ccff',
      rimIntensity: 0.85,
      fogColor: '#e8b382',
      fogDensity: 0.0075,
      grassTint: '#b9e07e',
      cloudColor: '#fff0d6',
      waterDeep: '#0d6f8a',
      waterShallow: '#38d2de',
      waterFoam: '#e8fbff',
      accentLights: [
        { x: 2.5, y: 2.2, z: 0.5, color: '#ffbe6b', intensity: 10, distance: 12 },
      ],
    },
    roads: [
      { x: 0, z: 5.5, w: 25.4, d: 3.4, dashes: true },
      { x: 8.6, z: -2.0, w: 3.2, d: 18.0, dashes: true },
    ],
    crosswalks: [
      { x: -1.5, z: 5.5, span: 2.8, dir: 'z' },
      { x: 5.4, z: 5.5, span: 2.8, dir: 'z' },
      { x: 8.6, z: 2.2, span: 2.6, dir: 'x' },
    ],
    plazas: [
      { x: 2.4, z: -0.6, w: 8.2, d: 7.4 },
    ],
    soccerPitch: { x: -6.6, z: -1.6, w: 8.4, d: 5.8 },
    fountain: { x: 2.4, z: -0.6 },
    buildings: [
      { x: -7.8, z: -9.2, w: 4.0, d: 3.0, h: 3.2, wallColor: '#f2c89b', roofColor: '#c95638', awningColor: '#d9483b', signLabel: 'PADARIA', shutterColor: '#36686e', hasBalcony: true, hasWaterTank: true, litRatio: 0.85 },
      { x: -2.4, z: -9.4, w: 3.4, d: 2.8, h: 2.5, wallColor: '#f0dfbc', roofColor: '#b94b3a', roofStyle: 'hip', shutterColor: '#487354', litRatio: 0.65 },
      { x: 2.8, z: -9.2, w: 4.0, d: 3.0, h: 3.4, wallColor: '#d9b196', roofColor: '#a64d36', awningColor: '#2c8c7c', signLabel: 'CAFÉ', signBg: '#1c2f2d', shutterColor: '#2e4e6e', hasBalcony: true, litRatio: 0.9 },
      { x: 10.6, z: -9.0, w: 3.4, d: 3.2, h: 2.8, wallColor: '#e6c2a8', roofColor: '#c25e34', shutterColor: '#6b472e', hasWaterTank: true, litRatio: 0.7 },
      { x: -7.4, z: 9.8, w: 3.8, d: 2.9, h: 2.8, wallColor: '#d4e2d4', roofColor: '#c25438', rotY: Math.PI, awningColor: '#e08e26', signLabel: 'BAR DO ZÉ', shutterColor: '#5c4132', litRatio: 0.85 },
      { x: -1.6, z: 9.8, w: 3.4, d: 2.8, h: 2.4, wallColor: '#f5dec2', roofColor: '#b5563c', rotY: Math.PI, roofStyle: 'hip', shutterColor: '#3b667d', litRatio: 0.6 },
      { x: 3.8, z: 9.8, w: 3.6, d: 2.8, h: 3.1, wallColor: '#e8b69e', roofColor: '#9e4633', rotY: Math.PI, hasBalcony: true, shutterColor: '#345e49', litRatio: 0.75 },
      { x: 11.2, z: 9.5, w: 3.0, d: 2.8, h: 2.4, wallColor: '#f2d399', roofColor: '#bd5238', rotY: Math.PI, shutterColor: '#3d5873', litRatio: 0.7 },
    ],
    cars: [
      { x: -8.6, z: 6.1, color: '#e65143', rotY: Math.PI / 2 },
      { x: 1.8, z: 4.9, color: '#3b9ea8', rotY: -Math.PI / 2 },
      { x: 9.2, z: -4.2, color: '#f0b840', rotY: 0 },
    ],
    stalls: [
      { x: 5.4, z: -3.2, color: '#e04f43', rotY: -0.3 },
    ],
    lamps: [
      { x: -1.4, z: 3.6 },
      { x: 6.2, z: 3.6 },
      { x: -1.4, z: -4.1 },
      { x: 6.2, z: -4.1 },
      { x: -10.8, z: 3.5 },
      { x: 6.6, z: 7.4 },
    ],
    trees: [
      { x: -11.4, z: -5.4, style: 'ipePink', scale: 1.15 },
      { x: -11.4, z: 0.8, style: 'emerald', scale: 1.05 },
      { x: -11.2, z: 8.6, style: 'ipeGold', scale: 1.0 },
      { x: -5.0, z: -6.5, style: 'emerald', scale: 0.88 },
      { x: 6.1, z: -6.6, style: 'ipeGold', scale: 1.08 },
      { x: 11.4, z: -2.0, style: 'emerald', scale: 1.08 },
      { x: 11.6, z: 2.8, style: 'ipePink', scale: 0.96 },
      { x: -0.4, z: -6.4, style: 'cypress', scale: 1.05 },
      { x: 1.2, z: 10.6, style: 'cypress', scale: 0.95 },
      { x: -4.7, z: 9.5, style: 'emerald', scale: 0.85 },
    ],
    bushes: [
      { x: -2.0, z: 2.6, scale: 0.9 },
      { x: 6.2, z: 2.6, scale: 0.9 },
      { x: -2.0, z: -3.8, scale: 0.8 },
      { x: 6.8, z: -4.2, scale: 0.85 },
      { x: -10.6, z: -2.4, scale: 0.95 },
      { x: -10.6, z: 2.0, scale: 0.85 },
    ],
    benches: [
      { x: 2.4, z: 2.6, rotY: Math.PI },
      { x: 2.4, z: -3.7, rotY: 0 },
      { x: -1.1, z: -0.6, rotY: Math.PI / 2 },
    ],
    fences: [
      { x: -6.6, z: -4.85, len: 5.0 },
    ],
    civilians: [
      // Campinho soccer players & spectators (6)
      { x: -7.8, z: -2.2, route: [[-7.8, -2.2], [-5.2, -1.2], [-6.8, -0.4]] },
      { x: -5.4, z: -2.4, route: [[-5.4, -2.4], [-7.4, -0.6], [-4.8, -1.4]] },
      { x: -6.6, z: -1.4, route: [[-6.6, -1.4], [-5.8, -2.8], [-8.0, -1.8]] },
      { x: -4.2, z: -0.8, route: [[-4.2, -0.8], [-4.5, 0.8], [-7.0, 0.8]] },
      { x: -8.8, z: -1.0, route: [[-8.8, -1.0], [-8.6, 1.0], [-6.0, 1.0]] },
      { x: -5.8, z: 1.8, route: [[-5.8, 1.8], [-3.2, 2.2], [-8.2, 2.2]] },
      // Central plaza around fountain (6)
      { x: 0.2, z: -2.2, route: [[0.2, -2.2], [4.6, -2.2], [4.6, 1.4], [0.2, 1.4]] },
      { x: 4.5, z: -1.8, route: [[4.5, -1.8], [4.5, 1.8], [0.4, 1.8]] },
      { x: 1.0, z: 1.8, route: [[1.0, 1.8], [3.8, 1.8], [5.2, 0.2]] },
      { x: 4.8, z: 0.8, route: [[4.8, 0.8], [4.8, -2.6], [2.4, -3.2]] },
      { x: 2.2, z: -3.2, route: [[2.2, -3.2], [-0.4, -2.8], [0.0, 0.6]] },
      { x: 3.6, z: 2.2, route: [[3.6, 2.2], [0.8, 2.4], [-1.0, 1.2]] },
      // Streets & storefronts (12)
      { x: -5.5, z: 5.5, route: [[-5.5, 5.5], [0.0, 5.5], [-4.0, 4.4]] },
      { x: -0.5, z: 6.4, route: [[-0.5, 6.4], [5.5, 6.4], [3.8, 4.4]] },
      { x: 4.2, z: 4.6, route: [[4.2, 4.6], [7.8, 4.8], [8.0, 0.2]] },
      { x: 8.6, z: -0.5, route: [[8.6, -0.5], [8.6, 4.2], [6.2, 5.5]] },
      { x: 8.2, z: 7.4, route: [[8.2, 7.4], [3.2, 7.6], [8.6, 4.0]] },
      { x: -4.2, z: 7.6, route: [[-4.2, 7.6], [-8.8, 7.6], [-5.2, 4.4]] },
      { x: -2.4, z: 3.4, route: [[-2.4, 3.4], [4.6, 3.4], [4.6, 1.4]] },
      { x: -7.2, z: -4.0, route: [[-7.2, -4.0], [-4.2, -4.0], [-4.2, 1.8]] },
      { x: 6.4, z: 0.4, route: [[6.4, 0.4], [6.4, -3.8], [4.4, -3.8]] },
      { x: -0.2, z: 4.8, route: [[-0.2, 4.8], [-5.2, 4.8], [-5.2, 6.8]] },
      { x: 2.8, z: 7.6, route: [[2.8, 7.6], [7.8, 7.6], [7.8, 5.2]] },
      { x: 7.8, z: -5.4, route: [[7.8, -5.4], [2.2, -5.4], [2.2, -3.4]] },
    ],
    guards: [
      { x: -0.4, z: 2.4, route: [[-0.4, 2.4], [5.2, 2.4], [5.2, -3.4], [-0.4, -3.4]] },
    ],
    healers: [
      { x: 0.4, z: 2.0, route: [[0.4, 2.0], [4.6, 2.0], [4.8, -2.6], [0.2, -2.6]] },
    ],
    guardPool: [
      { x: -0.4, z: 2.4, route: [[-0.4, 2.4], [5.2, 2.4], [5.2, -3.4], [-0.4, -3.4]] },
      { x: 7.4, z: -2.0, route: [[7.4, -2.0], [7.4, 4.2], [9.4, 4.2], [9.4, -2.0]] },
      { x: -3.2, z: -2.6, route: [[-3.2, -2.6], [-9.2, -2.6], [-9.2, 2.2], [-3.2, 2.2]] },
      { x: -1.6, z: 6.6, route: [[-1.6, 6.6], [5.8, 6.6], [5.8, 4.4], [3.8, 4.4]] },
      { x: -5.4, z: 6.4, route: [[-5.4, 6.4], [-1.0, 6.4], [-1.0, 4.4], [-5.4, 4.4]] },
      { x: 5.2, z: -5.6, route: [[5.2, -5.6], [-1.8, -5.6], [-1.8, -4.0], [5.2, -4.0]] },
      { x: -9.8, z: -4.2, route: [[-9.8, -4.2], [-9.8, 3.6], [-6.8, 3.6]] },
      { x: 8.6, z: 7.6, route: [[8.6, 7.6], [1.8, 7.6], [1.8, 6.6]] },
      { x: -8.8, z: 4.0, route: [[-8.8, 4.0], [-4.2, 4.0], [-4.2, 0.0]] },
      { x: 6.2, z: -0.6, route: [[6.2, -0.6], [6.2, 4.2], [2.4, 4.2]] },
      { x: 9.4, z: -5.4, route: [[9.4, -5.4], [4.0, -5.4], [4.0, -2.2]] },
      { x: -6.4, z: 2.8, route: [[-6.4, 2.8], [-2.2, 2.8], [-2.2, -2.6]] },
    ],
    healerPool: [
      { x: 0.4, z: 2.0, route: [[0.4, 2.0], [4.6, 2.0], [4.8, -2.6], [0.2, -2.6]] },
      { x: -6.2, z: 2.4, route: [[-6.2, 2.4], [-9.0, 0.2], [-6.0, -3.2], [-3.2, 0.2]] },
      { x: 6.2, z: 5.2, route: [[6.2, 5.2], [3.6, 6.6], [6.2, 7.2]] },
      { x: 7.8, z: -3.2, route: [[7.8, -3.2], [4.6, -5.4], [0.6, -5.4], [4.6, -2.6]] },
      { x: -4.8, z: 6.6, route: [[-4.8, 6.6], [-1.2, 4.4], [-7.4, 4.4]] },
      { x: 9.8, z: 2.0, route: [[9.8, 2.0], [9.8, -5.8], [7.8, -5.8], [7.8, 2.0]] },
      { x: -3.2, z: 5.2, route: [[-3.2, 5.2], [-3.2, 7.2], [1.2, 7.2]] },
      { x: 1.8, z: -5.2, route: [[1.8, -5.2], [-2.2, -5.2], [-2.2, -2.0]] },
    ],
    extraCivilianRoutes: [
      { x: -10.2, z: 4.8, route: [[-10.2, 4.8], [-5.2, 4.4], [-9.8, 2.8]] },
      { x: 9.6, z: 4.8, route: [[9.6, 4.8], [6.2, 6.6], [9.6, -1.8]] },
      { x: -3.8, z: -5.4, route: [[-3.8, -5.4], [2.4, -5.4], [0.2, -3.2]] },
      { x: 4.8, z: 7.2, route: [[4.8, 7.2], [-1.8, 7.2], [2.0, 6.4]] },
      { x: -7.8, z: 7.4, route: [[-7.8, 7.4], [-2.8, 7.4], [-4.8, 5.2]] },
      { x: 7.4, z: -2.2, route: [[7.4, -2.2], [10.0, 0.2], [7.4, 2.8]] },
    ],
    recommendedCamera: { target: [0.0, 0, -0.2], distance: 31, angle: 0.56, pitch: 0.82 },
  },

  // =========================================================================
  // FASE 2: BAIRRO DAS LANTERNAS — Crepúsculo Chuvoso (32×32)
  // =========================================================================
  {
    id: 1,
    name: 'Bairro das Lanternas',
    subtitle: 'Crepúsculo Chuvoso',
    timeLimit: 80,
    barracksIndices: [4, 7],
    width: 32,
    depth: 32,
    wetRoads: true,
    coolCobble: true,
    zombies: { walker: 3, sprinter: 2, brute: 1, titan: 1 },
    mood: {
      isNight: true,
      skyTop: '#0b1630',
      skyMid: '#23325b',
      skyBottom: '#6a4668',
      sunDir: [-0.45, 0.52, -0.72],
      sunColor: '#b8d4ff',
      sunIntensity: 1.25,
      sunSize: 0.996,
      starAlpha: 0.72,
      hemiSky: '#6889c7',
      hemiGround: '#322f42',
      hemiIntensity: 1.12,
      rimColor: '#ffaa66',
      rimIntensity: 0.85,
      fogColor: '#212b4f',
      fogDensity: 0.0105,
      grassTint: '#6c9c72',
      waterDeep: '#0a2f4a',
      waterShallow: '#1f7e9c',
      waterFoam: '#b6e6f5',
      accentLights: [
        { x: 0, y: 2.8, z: 0, color: '#ffba66', intensity: 18, distance: 16 },
        { x: -7.5, y: 2.4, z: 3.8, color: '#ffaa55', intensity: 12, distance: 13 },
        { x: 7.5, y: 2.4, z: -3.8, color: '#6fd8ff', intensity: 13, distance: 13 },
      ],
    },
    roads: [
      { x: 0, z: 0, w: 31.2, d: 3.8, dashes: true },
      { x: 0, z: 0, w: 3.8, d: 31.2, dashes: true },
      { x: 0, z: -8.6, w: 28.0, d: 2.6, dashes: false },
      { x: 0, z: 8.6, w: 28.0, d: 2.6, dashes: false },
    ],
    crosswalks: [
      { x: 0, z: -3.0, span: 3.0, dir: 'x' },
      { x: 0, z: 3.0, span: 3.0, dir: 'x' },
      { x: -3.0, z: 0, span: 3.0, dir: 'z' },
      { x: 3.0, z: 0, span: 3.0, dir: 'z' },
    ],
    plazas: [
      { x: 0, z: 0, w: 6.8, d: 6.8 },
    ],
    fountain: { x: 0, z: 0 },
    buildings: [
      { x: -7.2, z: -4.8, w: 3.8, d: 2.8, h: 3.6, wallColor: '#6b82a3', roofColor: '#485970', awningColor: '#e05a47', signLabel: 'PIZZARIA', signBg: '#2e1614', signFg: '#ffd670', litRatio: 0.92 },
      { x: 7.4, z: -4.8, w: 4.0, d: 2.8, h: 3.8, wallColor: '#7a7091', roofColor: '#4e425e', awningColor: '#3498db', signLabel: 'MERCADO', signBg: '#122638', signFg: '#9ef2ff', litRatio: 0.92 },
      { x: -7.2, z: 4.8, w: 3.8, d: 2.8, h: 3.1, wallColor: '#8c7566', roofColor: '#59423c', rotY: Math.PI, awningColor: '#e89d2c', signLabel: 'CAFÉ', signBg: '#2e2012', signFg: '#ffe49e', litRatio: 0.88 },
      { x: 7.4, z: 4.8, w: 4.0, d: 2.8, h: 3.2, wallColor: '#60857e', roofColor: '#3b5754', rotY: Math.PI, awningColor: '#d94862', signLabel: 'PADARIA', signBg: '#2e1622', signFg: '#ffd99e', litRatio: 0.9 },
      { x: -7.6, z: -12.6, w: 3.6, d: 2.6, h: 2.9, wallColor: '#8f7270', roofColor: '#594248', shutterColor: '#2b3e52', litRatio: 0.85 },
      { x: 7.6, z: -12.6, w: 3.6, d: 2.6, h: 3.0, wallColor: '#6e8199', roofColor: '#3f4f63', shutterColor: '#704938', litRatio: 0.82 },
      { x: -7.6, z: 12.6, w: 3.6, d: 2.6, h: 2.8, wallColor: '#807665', roofColor: '#52473d', rotY: Math.PI, litRatio: 0.85 },
      { x: 7.6, z: 12.6, w: 3.6, d: 2.6, h: 2.9, wallColor: '#687d91', roofColor: '#3e4c5c', rotY: Math.PI, litRatio: 0.85 },
      // 4 new outer corner buildings for 32x32 expanded neighborhood
      { x: -12.8, z: -12.8, w: 3.2, d: 2.4, h: 3.2, wallColor: '#6c7994', roofColor: '#384359', litRatio: 0.88 },
      { x: 12.8, z: -12.8, w: 3.2, d: 2.4, h: 3.3, wallColor: '#856c78', roofColor: '#473642', litRatio: 0.86 },
      { x: -12.8, z: 12.8, w: 3.2, d: 2.4, h: 3.0, wallColor: '#68827a', roofColor: '#334742', rotY: Math.PI, litRatio: 0.84 },
      { x: 12.8, z: 12.8, w: 3.2, d: 2.4, h: 3.1, wallColor: '#7d7362', roofColor: '#473f36', rotY: Math.PI, litRatio: 0.88 },
    ],
    cars: [
      { x: -10.8, z: 0.8, color: '#d94545', rotY: Math.PI / 2, lightsOn: true },
      { x: 10.8, z: -0.9, color: '#3988c4', rotY: -Math.PI / 2, lightsOn: true },
      { x: -1.1, z: -11.8, color: '#e6b23e', rotY: 0, lightsOn: true },
      { x: 1.0, z: 11.8, color: '#47b08e', rotY: Math.PI, lightsOn: true },
      { x: -13.6, z: -0.9, color: '#8f62c9', rotY: Math.PI / 2, lightsOn: true },
      { x: 13.6, z: 0.9, color: '#f0863a', rotY: -Math.PI / 2, lightsOn: true },
    ],
    stalls: [
      { x: -4.2, z: -7.6, color: '#e04f43', rotY: Math.PI },
      { x: 4.2, z: 7.6, color: '#2b9c8e', rotY: 0 },
    ],
    lamps: [
      { x: -3.2, z: -3.2, color: '#ffbf69' },
      { x: 3.2, z: -3.2, color: '#7ce2ff' },
      { x: -3.2, z: 3.2, color: '#ffbf69' },
      { x: 3.2, z: 3.2, color: '#ffbf69' },
      { x: -10.2, z: -2.4, color: '#ffbf69' },
      { x: 10.2, z: 2.4, color: '#7ce2ff' },
      { x: -2.4, z: -10.2, color: '#ffbf69' },
      { x: 2.4, z: 10.2, color: '#ffbf69' },
      { x: -13.4, z: -6.4, color: '#7ce2ff' },
      { x: 13.4, z: -6.4, color: '#ffbf69' },
      { x: -13.4, z: 6.4, color: '#ffbf69' },
      { x: 13.4, z: 6.4, color: '#7ce2ff' },
    ],
    trees: [
      { x: -13.8, z: -4.8, style: 'nightPine', scale: 1.1 },
      { x: 13.8, z: -4.8, style: 'ipePink', scale: 1.0 },
      { x: -13.8, z: 4.8, style: 'autumn', scale: 1.0 },
      { x: 13.8, z: 4.8, style: 'nightPine', scale: 1.12 },
      { x: -4.2, z: -12.6, style: 'cypress', scale: 1.1 },
      { x: 4.2, z: -12.6, style: 'cypress', scale: 1.0 },
      { x: -4.2, z: 12.6, style: 'cypress', scale: 1.05 },
      { x: 4.2, z: 12.6, style: 'cypress', scale: 1.1 },
      { x: -10.4, z: -12.8, style: 'emerald', scale: 0.9 },
      { x: 10.4, z: 12.8, style: 'ipeGold', scale: 0.92 },
    ],
    bushes: [
      { x: -10.2, z: -4.8, scale: 0.9, color: '#2b6148' },
      { x: 10.2, z: -4.8, scale: 0.9, color: '#2b6148' },
      { x: -10.2, z: 4.8, scale: 0.9, color: '#2b6148' },
      { x: 10.2, z: 4.8, scale: 0.9, color: '#2b6148' },
    ],
    benches: [
      { x: -2.6, z: 0, rotY: Math.PI / 2 },
      { x: 2.6, z: 0, rotY: -Math.PI / 2 },
    ],
    civilians: [
      // Around center fountain (6)
      { x: -2.5, z: -2.5, route: [[-2.5, -2.5], [2.5, -2.5], [2.5, 2.5]] },
      { x: 2.5, z: -2.5, route: [[2.5, -2.5], [2.5, 2.5], [-2.5, 2.5]] },
      { x: -2.5, z: 2.5, route: [[-2.5, 2.5], [-2.5, -2.5], [2.5, -2.5]] },
      { x: 2.5, z: 2.5, route: [[2.5, 2.5], [-2.5, 2.5], [-2.5, -2.5]] },
      { x: -3.2, z: 0.6, route: [[-3.2, 0.6], [-8.5, 0.6], [-8.5, 7.6]] },
      { x: 3.2, z: -0.6, route: [[3.2, -0.6], [8.5, -0.6], [8.5, -7.6]] },
      // North boulevard (8)
      { x: -12.0, z: -8.6, route: [[-12.0, -8.6], [-4.0, -8.6], [-10.0, -7.8]] },
      { x: -8.5, z: -8.6, route: [[-8.5, -8.6], [-1.0, -8.6], [-6.0, -7.4]] },
      { x: -5.2, z: -8.6, route: [[-5.2, -8.6], [4.5, -8.6], [2.2, -6.8]] },
      { x: -1.8, z: -8.6, route: [[-1.8, -8.6], [5.8, -8.6], [9.2, -8.6]] },
      { x: 2.8, z: -8.6, route: [[2.8, -8.6], [9.4, -8.6], [6.2, -7.6]] },
      { x: 6.4, z: -8.6, route: [[6.4, -8.6], [12.4, -8.6], [10.8, -2.0]] },
      { x: 9.8, z: -8.6, route: [[9.8, -8.6], [4.0, -8.6], [-2.0, -8.6]] },
      { x: 12.6, z: -8.6, route: [[12.6, -8.6], [6.8, -8.6], [12.6, -6.0]] },
      // South boulevard (8)
      { x: -12.2, z: 8.6, route: [[-12.2, 8.6], [-4.5, 8.6], [-11.8, 6.2]] },
      { x: -9.0, z: 8.6, route: [[-9.0, 8.6], [-1.0, 8.6], [-5.2, 7.6]] },
      { x: -5.6, z: 8.6, route: [[-5.6, 8.6], [3.5, 8.6], [-1.5, 6.8]] },
      { x: -1.5, z: 8.6, route: [[-1.5, 8.6], [6.5, 8.6], [2.2, 6.8]] },
      { x: 3.0, z: 8.6, route: [[3.0, 8.6], [9.6, 8.6], [6.6, 7.6]] },
      { x: 6.8, z: 8.6, route: [[6.8, 8.6], [12.4, 8.6], [10.8, 1.8]] },
      { x: 10.6, z: 8.6, route: [[10.6, 8.6], [3.8, 8.6], [8.8, 8.6]] },
      { x: 12.8, z: 8.6, route: [[12.8, 8.6], [7.2, 8.6], [12.8, 5.8]] },
      // Side avenues & cross roads (14)
      { x: -11.6, z: -3.2, route: [[-11.6, -3.2], [-11.6, -8.4], [-6.8, -8.6]] },
      { x: 11.6, z: -3.4, route: [[11.6, -3.4], [11.6, 2.2], [5.4, 0.0]] },
      { x: -11.6, z: 3.2, route: [[-11.6, 3.2], [-5.2, 0.0], [-11.6, 8.4]] },
      { x: 11.6, z: 3.6, route: [[11.6, 3.6], [11.6, 8.4], [5.0, 8.6]] },
      { x: 0.2, z: -5.2, route: [[0.2, -5.2], [0.2, -8.6], [-4.0, -8.6]] },
      { x: -0.2, z: 5.2, route: [[-0.2, 5.2], [-0.2, 8.6], [4.0, 8.6]] },
      { x: -6.8, z: -0.6, route: [[-6.8, -0.6], [-3.4, -0.6], [-3.4, 2.8]] },
      { x: 6.8, z: 0.6, route: [[6.8, 0.6], [3.4, 0.6], [3.4, -2.8]] },
      { x: 0.8, z: -6.8, route: [[0.8, -6.8], [-3.2, -8.6], [3.2, -8.6]] },
      { x: -0.8, z: 6.8, route: [[-0.8, 6.8], [3.2, 8.6], [-3.2, 8.6]] },
      { x: -12.8, z: -2.0, route: [[-12.8, -2.0], [-12.8, -7.8], [-8.4, -8.6]] },
      { x: 12.8, z: 2.0, route: [[12.8, 2.0], [12.8, 7.8], [8.4, 8.6]] },
      { x: 0.0, z: -13.6, route: [[-1.6, -13.6], [1.6, -13.6], [0.0, -9.2]] },
      { x: 0.0, z: 13.6, route: [[1.6, 13.6], [-1.6, 13.6], [0.0, 9.2]] },
    ],
    guards: [
      { x: -4.8, z: -3.2, route: [[-4.8, -3.2], [4.8, -3.2], [4.8, 3.2], [-4.8, 3.2]] },
      { x: 5.4, z: -8.6, route: [[5.4, -8.6], [-5.4, -8.6]] },
      { x: -5.4, z: 8.6, route: [[-5.4, 8.6], [5.4, 8.6]] },
    ],
    healers: [
      { x: 3.4, z: 3.0, route: [[3.4, 3.0], [-3.4, 3.0], [-3.4, -3.0], [3.4, -3.0]] },
      { x: -7.8, z: -8.6, route: [[-7.8, -8.6], [-1.0, -8.6], [-1.0, -5.8]] },
    ],
    guardPool: [
      { x: -4.8, z: -3.2, route: [[-4.8, -3.2], [4.8, -3.2], [4.8, 3.2], [-4.8, 3.2]] },
      { x: 5.4, z: -8.6, route: [[5.4, -8.6], [-5.4, -8.6]] },
      { x: -5.4, z: 8.6, route: [[-5.4, 8.6], [5.4, 8.6]] },
      { x: -12.0, z: -3.4, route: [[-12.0, -3.4], [-12.0, 4.2], [-10.0, 8.6]] },
      { x: 12.0, z: 3.4, route: [[12.0, 3.4], [12.0, -4.2], [10.0, -8.6]] },
      { x: -3.2, z: 0.0, route: [[-3.2, 0.0], [-8.6, 0.0], [-8.6, -2.0]] },
      { x: 3.2, z: 0.0, route: [[3.2, 0.0], [8.6, 0.0], [8.6, 2.0]] },
      { x: 0.0, z: -5.2, route: [[0.0, -5.2], [0.0, -8.6], [-4.0, -8.6]] },
      { x: 0.0, z: 5.2, route: [[0.0, 5.2], [0.0, 8.6], [4.0, 8.6]] },
      { x: -11.6, z: -8.6, route: [[-11.6, -8.6], [-6.2, -8.6]] },
      { x: 11.6, z: 8.6, route: [[11.6, 8.6], [6.2, 8.6]] },
      { x: 0.0, z: -12.8, route: [[0.0, -12.8], [0.0, -9.2]] },
    ],
    healerPool: [
      { x: 3.4, z: 3.0, route: [[3.4, 3.0], [-3.4, 3.0], [-3.4, -3.0], [3.4, -3.0]] },
      { x: -7.8, z: -8.6, route: [[-7.8, -8.6], [-1.0, -8.6], [-1.0, -5.8]] },
      { x: 7.8, z: 8.6, route: [[7.8, 8.6], [1.0, 8.6], [1.0, 5.8]] },
      { x: -11.8, z: 2.2, route: [[-11.8, 2.2], [-11.8, 8.2], [-4.6, 8.6]] },
      { x: 11.8, z: -2.2, route: [[11.8, -2.2], [11.8, -8.2], [4.6, -8.6]] },
      { x: 0.0, z: 5.4, route: [[0.0, 5.4], [-3.8, 8.6], [3.8, 8.6]] },
      { x: 0.0, z: -10.8, route: [[0.0, -10.8], [0.0, -13.4]] },
      { x: 0.0, z: 10.8, route: [[0.0, 10.8], [0.0, 13.4]] },
    ],
    extraCivilianRoutes: [
      { x: -9.8, z: -5.6, route: [[-9.8, -5.6], [-9.8, -8.6], [-5.2, -8.6]] },
      { x: 9.8, z: 5.6, route: [[9.8, 5.6], [9.8, 8.6], [5.2, 8.6]] },
      { x: -14.0, z: 0.0, route: [[-14.0, 0.0], [-8.0, 0.0]] },
      { x: 14.0, z: 0.0, route: [[14.0, 0.0], [8.0, 0.0]] },
      { x: -9.8, z: 6.4, route: [[-9.8, 6.4], [-5.4, 8.6]] },
      { x: 9.8, z: -6.4, route: [[9.8, -6.4], [5.4, -8.6]] },
    ],
    recommendedCamera: { target: [0.0, 0, 0.0], distance: 37, angle: 0.62, pitch: 0.80 },
  },

  // =========================================================================
  // FASE 3: VILA DO FAROL — Porto ao Luar / Canal e Pontes (34×32)
  // =========================================================================
  {
    id: 2,
    name: 'Vila do Farol',
    subtitle: 'Porto ao Luar',
    timeLimit: 95,
    barracksIndices: [2, 5],
    width: 34,
    depth: 32,
    wetRoads: true,
    coolCobble: true,
    zombies: { walker: 3, sprinter: 2, brute: 2, titan: 1 },
    mood: {
      isNight: true,
      skyTop: '#071430',
      skyMid: '#183666',
      skyBottom: '#32638c',
      sunDir: [0.55, 0.68, -0.48],
      sunColor: '#d4ecff',
      sunIntensity: 1.45,
      sunSize: 0.991,
      starAlpha: 0.95,
      hemiSky: '#74a8e0',
      hemiGround: '#24354d',
      hemiIntensity: 1.12,
      rimColor: '#ffd488',
      rimIntensity: 0.92,
      fogColor: '#143050',
      fogDensity: 0.0088,
      grassTint: '#629c7a',
      waterDeep: '#093c61',
      waterShallow: '#21a6c9',
      waterFoam: '#e0fbff',
      waterOpacity: 0.97,
      accentLights: [
        { x: 8.4, y: 5.0, z: -1.5, color: '#ffcc66', intensity: 26, distance: 20 },
        { x: -7.5, y: 2.6, z: 1.5, color: '#ffad54', intensity: 16, distance: 16 },
        { x: 0, y: 2.4, z: 0, color: '#58d9ff', intensity: 16, distance: 16 },
      ],
    },
    waters: [
      { x: 0, z: 0, w: 5.2, d: 31.6 },
    ],
    bridges: [
      { x: 0, z: -3.2, w: 5.8, d: 3.4 },
      { x: 0, z: 5.6, w: 5.8, d: 3.0 },
    ],
    boats: [
      { x: 0.2, z: -8.6, color: '#e65b4c', rotY: 0.15 },
      { x: -0.4, z: 1.2, color: '#f0b840', rotY: -0.1 },
      { x: 0.5, z: 10.6, color: '#42b8a8', rotY: 0.2 },
      { x: -0.3, z: -13.2, color: '#8f65d4', rotY: -0.18 },
    ],
    roads: [
      { x: -9.4, z: -3.2, w: 13.6, d: 3.0, dashes: true },
      { x: -9.4, z: 5.6, w: 13.6, d: 2.8, dashes: true },
      { x: -8.8, z: 1.2, w: 3.0, d: 24.0, dashes: true },
      { x: 9.4, z: -3.2, w: 13.6, d: 3.0, dashes: true },
      { x: 9.4, z: 5.6, w: 13.6, d: 2.8, dashes: true },
    ],
    plazas: [
      { x: -5.6, z: 1.2, w: 5.0, d: 6.2 },
      { x: 8.6, z: -0.2, w: 8.0, d: 10.2 },
    ],
    clockTower: { x: 8.6, z: -1.4 },
    buildings: [
      // West Market Shore
      { x: -12.0, z: -8.4, w: 3.4, d: 2.8, h: 3.1, wallColor: '#586d80', roofColor: '#2d3f52', awningColor: '#e04f43', signLabel: 'MERCADO', litRatio: 0.92 },
      { x: -6.2, z: -9.2, w: 3.6, d: 2.6, h: 2.9, wallColor: '#7a5f54', roofColor: '#422c2a', awningColor: '#f09f2b', signLabel: 'CAFÉ', litRatio: 0.9 },
      { x: -12.0, z: 10.2, w: 3.4, d: 2.6, h: 2.8, wallColor: '#615d73', roofColor: '#353145', rotY: Math.PI, litRatio: 0.88 },
      { x: -6.0, z: 10.2, w: 3.6, d: 2.6, h: 3.0, wallColor: '#54736c', roofColor: '#2b403c', rotY: Math.PI, awningColor: '#3498db', signLabel: 'PADARIA', litRatio: 0.9 },
      // East Lighthouse Hill
      { x: 6.0, z: -9.4, w: 3.4, d: 2.6, h: 3.1, wallColor: '#7d6958', roofColor: '#453226', hasBalcony: true, litRatio: 0.88 },
      { x: 11.4, z: -9.4, w: 3.4, d: 2.6, h: 2.9, wallColor: '#56647a', roofColor: '#2c3647', litRatio: 0.85 },
      { x: 6.2, z: 10.2, w: 3.6, d: 2.6, h: 2.8, wallColor: '#635c73', roofColor: '#352f42', rotY: Math.PI, litRatio: 0.86 },
      { x: 11.6, z: 10.2, w: 3.4, d: 2.6, h: 3.0, wallColor: '#4d6b73', roofColor: '#253940', rotY: Math.PI, hasBalcony: true, litRatio: 0.9 },
      // 4 new outer harbor buildings for 34x32 waterfront
      { x: -6.2, z: -13.6, w: 3.6, d: 2.2, h: 3.3, wallColor: '#4e6378', roofColor: '#253342', litRatio: 0.86 },
      { x: 6.0, z: -13.6, w: 3.6, d: 2.2, h: 3.2, wallColor: '#6b5e73', roofColor: '#382e40', litRatio: 0.84 },
      { x: -13.8, z: 13.6, w: 3.4, d: 2.2, h: 2.9, wallColor: '#5e6b66', roofColor: '#2e3835', rotY: Math.PI, litRatio: 0.82 },
      { x: 14.0, z: 13.6, w: 3.4, d: 2.2, h: 3.0, wallColor: '#756157', roofColor: '#3d302a', rotY: Math.PI, litRatio: 0.86 },
    ],
    stalls: [
      { x: -5.2, z: -0.6, color: '#e04f43', rotY: Math.PI / 2 },
      { x: -5.2, z: 2.4, color: '#2ca394', rotY: Math.PI / 2 },
      { x: 11.6, z: 2.6, color: '#e6a030', rotY: -Math.PI / 2 },
      { x: 14.2, z: -0.8, color: '#cf4e5c', rotY: -Math.PI / 2 },
    ],
    cars: [
      { x: -12.8, z: -3.2, color: '#e05643', rotY: Math.PI / 2, lightsOn: true },
      { x: 13.2, z: 5.6, color: '#3b9ea8', rotY: -Math.PI / 2, lightsOn: true },
    ],
    lamps: [
      { x: -3.3, z: -5.4, color: '#ffbf69' },
      { x: 3.3, z: -5.4, color: '#ffbf69' },
      { x: -3.3, z: 3.4, color: '#7ce2ff' },
      { x: 3.3, z: 3.4, color: '#7ce2ff' },
      { x: -8.6, z: 1.2, color: '#ffbf69' },
      { x: 5.4, z: 1.4, color: '#ffbf69' },
      { x: 11.4, z: -4.8, color: '#ffbf69' },
      { x: -10.8, z: 7.4, color: '#7ce2ff' },
      { x: -13.4, z: -6.0, color: '#7ce2ff' },
      { x: 14.2, z: -5.4, color: '#ffbf69' },
      { x: -4.6, z: 12.2, color: '#ffbf69' },
      { x: 4.8, z: 12.2, color: '#7ce2ff' },
    ],
    trees: [
      { x: -14.6, z: 1.2, style: 'nightPine', scale: 1.1 },
      { x: -14.6, z: -6.2, style: 'ipePink', scale: 0.96 },
      { x: 14.8, z: -6.2, style: 'nightPine', scale: 1.08 },
      { x: 15.0, z: 1.8, style: 'ipeGold', scale: 0.98 },
      { x: 15.0, z: 8.6, style: 'nightPine', scale: 1.05 },
      { x: -14.6, z: 8.6, style: 'cypress', scale: 1.1 },
      { x: 8.6, z: -6.4, style: 'cypress', scale: 1.08 },
      { x: -11.4, z: -13.2, style: 'nightPine', scale: 0.95 },
      { x: 11.4, z: -13.2, style: 'cypress', scale: 0.98 },
    ],
    bushes: [
      { x: 5.2, z: -5.8, scale: 0.9, color: '#265c4b' },
      { x: 11.8, z: -6.6, scale: 0.9, color: '#265c4b' },
      { x: -8.8, z: -6.2, scale: 0.85, color: '#265c4b' },
    ],
    benches: [
      { x: -3.6, z: 0.8, rotY: Math.PI / 2 },
      { x: 8.6, z: 3.4, rotY: Math.PI },
    ],
    civilians: [
      // West Market Side (20)
      { x: -6.4, z: -3.2, route: [[-6.4, -3.2], [-10.0, -3.2], [-8.8, 0.8]] },
      { x: -8.8, z: -3.2, route: [[-8.8, -3.2], [-8.8, 5.6], [-5.2, 5.6]] },
      { x: -7.0, z: 1.0, route: [[-7.0, 1.0], [-7.0, -2.0], [-3.8, -3.2]] },
      { x: -7.0, z: 3.2, route: [[-7.0, 3.2], [-9.2, 3.2], [-9.2, -2.4]] },
      { x: -8.8, z: 6.0, route: [[-8.8, 6.0], [-4.5, 5.6], [-6.8, 2.0]] },
      { x: -10.8, z: 5.6, route: [[-10.8, 5.6], [-6.2, 5.6], [-8.8, 8.2]] },
      { x: -5.2, z: 7.6, route: [[-5.2, 7.6], [-9.6, 7.6], [-9.6, 3.6]] },
      { x: -8.8, z: -6.8, route: [[-8.8, -6.8], [-5.0, -6.2], [-7.6, -3.2]] },
      { x: -4.2, z: -3.2, route: [[-4.2, -3.2], [-8.0, -3.2], [-6.8, 1.6]] },
      { x: -10.4, z: 1.0, route: [[-10.4, 1.0], [-10.4, 4.8], [-6.5, 5.6]] },
      { x: -4.2, z: 5.6, route: [[-4.2, 5.6], [1.0, 5.6], [-3.8, 5.6]] },
      { x: -6.2, z: -5.6, route: [[-6.2, -5.6], [-9.6, -5.6], [-8.8, -2.0]] },
      { x: -8.2, z: 8.2, route: [[-8.2, 8.2], [-4.6, 7.8], [-4.6, 5.6]] },
      { x: -10.2, z: -1.0, route: [[-10.2, -1.0], [-7.2, -0.8], [-7.2, 3.8]] },
      { x: -12.8, z: 2.0, route: [[-12.8, 2.0], [-12.8, 5.6], [-9.8, 5.6]] },
      { x: -13.4, z: -0.6, route: [[-13.4, -0.6], [-10.2, -0.6], [-10.2, 3.6]] },
      { x: -9.0, z: -10.8, route: [[-9.0, -10.8], [-9.0, -6.2], [-5.6, -6.2]] },
      { x: -9.0, z: 11.4, route: [[-9.0, 11.4], [-9.0, 6.2], [-5.2, 6.2]] },
      { x: -14.2, z: 5.6, route: [[-14.2, 5.6], [-9.6, 5.6], [-12.8, 3.0]] },
      { x: -5.2, z: 12.8, route: [[-5.2, 12.8], [-9.4, 12.8], [-8.8, 8.6]] },
      // East Clock Tower Hill (24)
      { x: 5.2, z: -3.2, route: [[5.2, -3.2], [9.8, -3.8], [5.8, -1.0]] },
      { x: 5.2, z: 0.2, route: [[5.2, 0.2], [5.2, 4.2], [8.6, 4.2]] },
      { x: 5.8, z: 3.4, route: [[5.8, 3.4], [10.4, 3.4], [11.2, -0.8]] },
      { x: 8.6, z: 2.2, route: [[8.6, 2.2], [5.4, 2.2], [5.4, -3.2]] },
      { x: 11.4, z: -1.8, route: [[11.4, -1.8], [11.4, -5.0], [7.2, -5.4]] },
      { x: 11.0, z: -4.0, route: [[11.0, -4.0], [5.8, -4.0], [4.2, -3.2]] },
      { x: 6.2, z: -6.4, route: [[6.2, -6.4], [10.8, -6.4], [10.8, -3.2]] },
      { x: 5.0, z: 5.6, route: [[5.0, 5.6], [9.6, 5.6], [10.2, 2.8]] },
      { x: 8.4, z: 5.6, route: [[8.4, 5.6], [4.4, 5.6], [5.6, 2.2]] },
      { x: 8.8, z: 8.0, route: [[8.8, 8.0], [5.2, 7.6], [5.2, 4.8]] },
      { x: 11.4, z: 7.4, route: [[11.4, 7.4], [7.8, 7.4], [8.0, 4.8]] },
      { x: 6.0, z: 1.4, route: [[6.0, 1.4], [6.0, -4.4], [9.6, -4.8]] },
      { x: 10.6, z: 0.6, route: [[10.6, 0.6], [10.6, 4.2], [6.4, 4.6]] },
      { x: 4.8, z: 7.2, route: [[4.8, 7.2], [4.8, 3.0], [7.8, 2.4]] },
      { x: 7.2, z: -5.2, route: [[7.2, -5.2], [11.4, -4.8], [11.4, -1.0]] },
      { x: 9.8, z: 4.4, route: [[9.8, 4.4], [6.0, 4.4], [5.6, 1.0]] },
      { x: 13.4, z: -3.2, route: [[13.4, -3.2], [9.2, -3.2], [12.8, 0.8]] },
      { x: 13.8, z: 2.2, route: [[13.8, 2.2], [10.2, 2.2], [10.2, 5.6]] },
      { x: 8.8, z: -11.4, route: [[8.8, -11.4], [8.8, -6.2], [5.6, -6.2]] },
      { x: 8.8, z: 11.8, route: [[8.8, 11.8], [8.8, 6.2], [5.6, 6.2]] },
      { x: 14.8, z: -3.2, route: [[14.8, -3.2], [10.6, -3.2], [13.0, -1.2]] },
      { x: 4.6, z: 13.0, route: [[4.6, 13.0], [9.2, 13.0], [8.8, 8.6]] },
      { x: 4.6, z: -11.4, route: [[4.6, -11.4], [8.8, -11.4], [8.8, -7.2]] },
      { x: 12.2, z: -6.8, route: [[12.2, -6.8], [8.8, -6.8], [11.2, -3.2]] },
    ],
    guards: [
      { x: 1.8, z: -3.2, route: [[2.6, -3.2], [-2.6, -3.2]] },
      { x: -1.8, z: 5.6, route: [[-2.6, 5.6], [2.6, 5.6]] },
      { x: 5.4, z: 1.2, route: [[5.4, -2.4], [5.4, 4.6]] },
      { x: -8.6, z: -2.0, route: [[-8.6, -2.0], [-8.6, 5.6]] },
    ],
    healers: [
      { x: -7.2, z: 1.2, route: [[-7.2, 1.2], [-7.2, -3.2], [-4.2, -3.2], [-7.2, 5.6]] },
      { x: 8.6, z: 3.4, route: [[8.6, 3.4], [5.6, 3.4], [5.6, -3.2], [11.2, -3.2]] },
    ],
    guardPool: [
      { x: 1.8, z: -3.2, route: [[2.6, -3.2], [-2.6, -3.2]] },
      { x: -1.8, z: 5.6, route: [[-2.6, 5.6], [2.6, 5.6]] },
      { x: 5.4, z: 1.2, route: [[5.4, -2.4], [5.4, 4.6]] },
      { x: -8.6, z: -2.0, route: [[-8.6, -2.0], [-8.6, 5.6]] },
      { x: 9.8, z: 5.6, route: [[9.8, 5.6], [5.2, 5.6], [5.2, 2.2]] },
      { x: -5.4, z: -3.2, route: [[-5.4, -3.2], [-9.8, -3.2]] },
      { x: 11.4, z: -3.2, route: [[11.4, -3.2], [6.4, -4.8], [6.4, -3.2]] },
      { x: -8.8, z: 7.4, route: [[-8.8, 7.4], [-4.6, 7.4], [-4.6, 5.6]] },
      { x: 14.2, z: -3.2, route: [[14.2, -3.2], [9.2, -3.2]] },
      { x: -13.0, z: 5.6, route: [[-13.0, 5.6], [-7.6, 5.6]] },
      { x: -8.8, z: -10.8, route: [[-8.8, -10.8], [-8.8, -5.6]] },
      { x: 8.8, z: 12.2, route: [[8.8, 12.2], [8.8, 6.2]] },
    ],
    healerPool: [
      { x: -7.2, z: 1.2, route: [[-7.2, 1.2], [-7.2, -3.2], [-4.2, -3.2], [-7.2, 5.6]] },
      { x: 8.6, z: 3.4, route: [[8.6, 3.4], [5.6, 3.4], [5.6, -3.2], [11.2, -3.2]] },
      { x: -9.8, z: 5.6, route: [[-9.8, 5.6], [-5.2, 5.6], [-8.8, 1.2]] },
      { x: 11.0, z: -4.8, route: [[11.0, -4.8], [5.6, -4.8], [5.6, -1.6]] },
      { x: -6.4, z: -6.0, route: [[-6.4, -6.0], [-9.2, -6.0], [-8.8, -2.8]] },
      { x: 8.2, z: 7.2, route: [[8.2, 7.2], [11.4, 7.2], [11.4, 4.4]] },
      { x: -13.2, z: 1.2, route: [[-13.2, 1.2], [-10.0, 1.2], [-10.0, 5.6]] },
      { x: 13.6, z: 1.8, route: [[13.6, 1.8], [13.6, -3.2], [10.8, -3.2]] },
    ],
    extraCivilianRoutes: [
      { x: -8.8, z: -0.6, route: [[-8.8, -0.6], [-6.8, -3.2], [-8.8, 3.8]] },
      { x: 5.8, z: -4.6, route: [[5.8, -4.6], [10.8, -4.6], [10.8, -3.2]] },
      { x: 8.6, z: 6.4, route: [[8.6, 6.4], [4.6, 5.6], [8.6, 2.8]] },
      { x: -5.2, z: 6.6, route: [[-5.2, 6.6], [-9.6, 6.6], [-8.8, 3.6]] },
      { x: 11.2, z: 1.4, route: [[11.2, 1.4], [11.2, -3.2], [7.2, 2.8]] },
      { x: -10.8, z: -3.2, route: [[-10.8, -3.2], [-7.2, -3.2], [-9.8, 1.0]] },
    ],
    recommendedCamera: { target: [0.0, 0, 0.0], distance: 39, angle: 0.52, pitch: 0.80 },
  },

  // =========================================================================
  // FASE 4: METRÓPOLE CENTRAL — Grande Cidade (42×38, 64 humanos!)
  // =========================================================================
  {
    id: 3,
    name: 'Metrópole Central',
    subtitle: 'Grande Cidade',
    timeLimit: 120,
    barracksIndices: [2, 8, 12],
    width: 42,
    depth: 38,
    wetRoads: false,
    coolCobble: true,
    zombies: { walker: 4, sprinter: 3, brute: 2, titan: 1 },
    mood: {
      isNight: false,
      skyTop: '#1d447d',
      skyMid: '#d68263',
      skyBottom: '#ffd59c',
      sunDir: [0.58, 0.56, 0.58],
      sunColor: '#ffe7bd',
      sunIntensity: 2.35,
      sunSize: 0.993,
      starAlpha: 0.0,
      hemiSky: '#a4ceff',
      hemiGround: '#6e5c52',
      hemiIntensity: 1.04,
      rimColor: '#90ccff',
      rimIntensity: 0.9,
      fogColor: '#dfb896',
      fogDensity: 0.0058,
      grassTint: '#9ac470',
      cloudColor: '#fff2de',
      waterDeep: '#0d6f8a',
      waterShallow: '#38d2de',
      waterFoam: '#e8fbff',
      accentLights: [
        { x: 0, y: 3.4, z: 0, color: '#ffd080', intensity: 16, distance: 18 },
        { x: -12.5, y: 3.0, z: -11.5, color: '#ffbd75', intensity: 12, distance: 15 },
        { x: 12.5, y: 3.0, z: 11.5, color: '#8ad8ff', intensity: 12, distance: 15 },
      ],
    },
    roads: [
      // 3x3 urban avenue grid
      { x: 0, z: -11.5, w: 41.0, d: 3.4, dashes: true },
      { x: 0, z: 0, w: 41.0, d: 3.4, dashes: true },
      { x: 0, z: 11.5, w: 41.0, d: 3.4, dashes: true },
      { x: -12.5, z: 0, w: 3.4, d: 37.0, dashes: true },
      { x: 0, z: 0, w: 3.4, d: 37.0, dashes: true },
      { x: 12.5, z: 0, w: 3.4, d: 37.0, dashes: true },
    ],
    crosswalks: [
      { x: -12.5, z: -1.8, span: 2.8, dir: 'x' },
      { x: -12.5, z: 1.8, span: 2.8, dir: 'x' },
      { x: 12.5, z: -1.8, span: 2.8, dir: 'x' },
      { x: 12.5, z: 1.8, span: 2.8, dir: 'x' },
      { x: 0, z: -4.4, span: 2.8, dir: 'x' },
      { x: 0, z: 4.4, span: 2.8, dir: 'x' },
      { x: -4.6, z: 0, span: 2.8, dir: 'z' },
      { x: 4.6, z: 0, span: 2.8, dir: 'z' },
    ],
    plazas: [
      { x: 0, z: 0, w: 8.6, d: 8.2 },
      { x: 6.3, z: -5.8, w: 7.2, d: 6.2 },
    ],
    fountain: { x: 0, z: 0 },
    soccerPitch: { x: -6.3, z: -5.8, w: 7.2, d: 4.8 },
    clockTower: { x: 6.3, z: -5.8 },
    buildings: [
      // Inner-south district anchors
      { x: -6.3, z: 6.0, w: 4.6, d: 3.2, h: 4.2, wallColor: '#e8d0ad', roofColor: '#b54f38', awningColor: '#e04f43', signLabel: 'MERCADO', hasBalcony: true, hasWaterTank: true, litRatio: 0.88 },
      { x: 6.3, z: 6.0, w: 4.8, d: 3.2, h: 4.8, wallColor: '#eef4f8', roofColor: '#9e3b3b', awningColor: '#23a89a', signLabel: 'HOSPITAL', signBg: '#123836', signFg: '#c8fff5', hasWaterTank: true, litRatio: 0.92 },
      // North perimeter avenue (z = -16.1)
      { x: -16.8, z: -16.1, w: 3.8, d: 2.8, h: 4.2, wallColor: '#d9b89c', roofColor: '#694e46', litRatio: 0.82 },
      { x: -6.3, z: -16.1, w: 4.4, d: 2.8, h: 4.6, wallColor: '#c9d7e6', roofColor: '#485b73', awningColor: '#3498db', signLabel: 'CAFÉ', litRatio: 0.88 },
      { x: 6.3, z: -16.1, w: 4.4, d: 2.8, h: 5.0, wallColor: '#e6c5a3', roofColor: '#8c4c3a', awningColor: '#e0912b', signLabel: 'PIZZARIA', litRatio: 0.9 },
      { x: 16.8, z: -16.1, w: 3.8, d: 2.8, h: 4.4, wallColor: '#bfd4c8', roofColor: '#3f594c', litRatio: 0.82 },
      // South perimeter avenue (z = 16.1)
      { x: -16.8, z: 16.1, w: 3.8, d: 2.8, h: 3.8, wallColor: '#d6c3b6', roofColor: '#5c463d', rotY: Math.PI, litRatio: 0.82 },
      { x: -6.3, z: 16.1, w: 4.4, d: 2.8, h: 4.4, wallColor: '#e3c79e', roofColor: '#a65038', rotY: Math.PI, awningColor: '#c94158', signLabel: 'PADARIA', litRatio: 0.88 },
      { x: 6.3, z: 16.1, w: 4.4, d: 2.8, h: 4.0, wallColor: '#c6cad9', roofColor: '#454963', rotY: Math.PI, hasBalcony: true, litRatio: 0.85 },
      { x: 16.8, z: 16.1, w: 3.8, d: 2.8, h: 4.6, wallColor: '#d6b4a3', roofColor: '#664038', rotY: Math.PI, litRatio: 0.84 },
      // West perimeter (x = -17.4)
      { x: -17.4, z: -5.8, w: 4.2, d: 2.8, h: 4.4, wallColor: '#e8d7bd', roofColor: '#9c563a', rotY: Math.PI / 2, hasBalcony: true, litRatio: 0.85 },
      { x: -17.4, z: 5.8, w: 4.2, d: 2.8, h: 4.0, wallColor: '#c4d8db', roofColor: '#3f5f66', rotY: Math.PI / 2, litRatio: 0.82 },
      // East perimeter (x = 17.4)
      { x: 17.4, z: -5.8, w: 4.2, d: 2.8, h: 4.6, wallColor: '#d9c0b0', roofColor: '#7a4438', rotY: -Math.PI / 2, hasBalcony: true, litRatio: 0.86 },
      { x: 17.4, z: 5.8, w: 4.2, d: 2.8, h: 4.2, wallColor: '#ccd6bd', roofColor: '#4f5e42', rotY: -Math.PI / 2, litRatio: 0.82 },
    ],
    cars: [
      { x: -7.8, z: -11.5, color: '#e65143', rotY: Math.PI / 2 },
      { x: 7.8, z: -11.5, color: '#3b9ea8', rotY: -Math.PI / 2 },
      { x: -7.8, z: 11.5, color: '#f0b840', rotY: Math.PI / 2 },
      { x: 7.8, z: 11.5, color: '#8f62c9', rotY: -Math.PI / 2 },
      { x: -12.5, z: -5.8, color: '#42b883', rotY: 0 },
      { x: 12.5, z: -5.8, color: '#e07d36', rotY: Math.PI },
      { x: -12.5, z: 5.8, color: '#4a8fe0', rotY: 0 },
      { x: 12.5, z: 5.8, color: '#d94862', rotY: Math.PI },
    ],
    stalls: [
      { x: -3.2, z: -2.8, color: '#e04f43', rotY: 0 },
      { x: 3.2, z: -2.8, color: '#2ca394', rotY: 0 },
      { x: -3.2, z: 2.8, color: '#e6a030', rotY: Math.PI },
      { x: 3.2, z: 2.8, color: '#3b82d6', rotY: Math.PI },
      { x: -15.2, z: -1.8, color: '#d94862', rotY: 0 },
      { x: 15.2, z: 1.8, color: '#2c9c7c', rotY: Math.PI },
    ],
    lamps: [
      { x: -4.2, z: -4.0 }, { x: 4.2, z: -4.0 }, { x: -4.2, z: 4.0 }, { x: 4.2, z: 4.0 },
      { x: -10.5, z: -9.5 }, { x: -14.5, z: -9.5 }, { x: 10.5, z: -9.5 }, { x: 14.5, z: -9.5 },
      { x: -10.5, z: 9.5 }, { x: -14.5, z: 9.5 }, { x: 10.5, z: 9.5 }, { x: 14.5, z: 9.5 },
      { x: -1.9, z: -13.4 }, { x: 1.9, z: -13.4 }, { x: -1.9, z: 13.4 }, { x: 1.9, z: 13.4 },
    ],
    trees: [
      { x: -19.6, z: -16.0, style: 'ipePink', scale: 1.1 }, { x: 19.6, z: -16.0, style: 'ipeGold', scale: 1.1 },
      { x: -19.6, z: 16.0, style: 'emerald', scale: 1.1 }, { x: 19.6, z: 16.0, style: 'ipePink', scale: 1.1 },
      { x: -15.2, z: -11.8, style: 'emerald', scale: 0.9 }, { x: 15.2, z: -11.8, style: 'emerald', scale: 0.9 },
      { x: -15.2, z: 11.8, style: 'ipeGold', scale: 0.9 }, { x: 15.2, z: 11.8, style: 'ipeGold', scale: 0.9 },
      { x: -10.2, z: -16.0, style: 'cypress', scale: 1.1 }, { x: 10.2, z: -16.0, style: 'cypress', scale: 1.1 },
      { x: -10.2, z: 16.0, style: 'cypress', scale: 1.1 }, { x: 10.2, z: 16.0, style: 'cypress', scale: 1.1 },
      { x: -19.6, z: -5.8, style: 'emerald', scale: 1.05 }, { x: 19.6, z: -5.8, style: 'emerald', scale: 1.05 },
      { x: -19.6, z: 5.8, style: 'ipeGold', scale: 1.0 }, { x: 19.6, z: 5.8, style: 'ipePink', scale: 1.0 },
      { x: -10.2, z: 6.0, style: 'emerald', scale: 0.88 }, { x: 10.2, z: 6.0, style: 'emerald', scale: 0.88 },
    ],
    bushes: [
      { x: -2.4, z: 5.8, scale: 0.9 }, { x: 2.4, z: 5.8, scale: 0.9 },
      { x: -2.4, z: -8.8, scale: 0.85 }, { x: 2.4, z: -8.8, scale: 0.85 },
      { x: -15.2, z: -3.2, scale: 0.9 }, { x: 15.2, z: 3.2, scale: 0.9 },
    ],
    benches: [
      { x: 0, z: 3.2, rotY: Math.PI },
      { x: 0, z: -3.2, rotY: 0 },
      { x: 3.2, z: 0, rotY: -Math.PI / 2 },
      { x: -3.2, z: 0, rotY: Math.PI / 2 },
    ],
    civilians: [
      // Central roundabout plaza (8)
      { x: -2.6, z: -2.6, route: [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]] },
      { x: 2.6, z: -2.6, route: [[2.6, -2.6], [2.6, 2.6], [-2.6, 2.6], [-2.6, -2.6]] },
      { x: 2.6, z: 2.6, route: [[2.6, 2.6], [-2.6, 2.6], [-2.6, -2.6], [2.6, -2.6]] },
      { x: -2.6, z: 2.6, route: [[-2.6, 2.6], [-2.6, -2.6], [2.6, -2.6], [2.6, 2.6]] },
      { x: -3.8, z: 0.0, route: [[-3.8, 0.0], [-9.2, 0.0], [-3.8, 0.0]] },
      { x: 3.8, z: 0.0, route: [[3.8, 0.0], [9.2, 0.0], [3.8, 0.0]] },
      { x: 0.0, z: -3.8, route: [[0.0, -3.8], [0.0, -9.2], [0.0, -3.8]] },
      { x: 0.0, z: 3.8, route: [[0.0, 3.8], [0.0, 9.2], [0.0, 3.8]] },
      // NW Urban soccer park (6)
      { x: -7.8, z: -5.8, route: [[-7.8, -5.8], [-4.8, -5.8], [-6.3, -4.4]] },
      { x: -4.8, z: -6.4, route: [[-4.8, -6.4], [-7.4, -4.8], [-5.2, -5.2]] },
      { x: -6.3, z: -5.0, route: [[-6.3, -5.0], [-8.2, -6.6], [-4.4, -6.6]] },
      { x: -9.2, z: -5.8, route: [[-9.2, -5.8], [-9.2, -3.0], [-6.3, -3.0]] },
      { x: -6.3, z: -8.6, route: [[-6.3, -8.6], [-2.4, -8.6], [-2.4, -5.8]] },
      { x: -3.4, z: -3.6, route: [[-3.4, -3.6], [-8.8, -3.6], [-8.8, -8.6]] },
      // NE Clock square (6)
      { x: 4.0, z: -5.8, route: [[4.0, -5.8], [4.0, -8.4], [8.6, -8.4]] },
      { x: 8.6, z: -5.8, route: [[8.6, -5.8], [8.6, -3.2], [4.0, -3.2]] },
      { x: 6.3, z: -3.2, route: [[6.3, -3.2], [9.0, -3.2], [9.0, -8.2]] },
      { x: 6.3, z: -8.4, route: [[6.3, -8.4], [3.6, -8.4], [3.6, -3.4]] },
      { x: 9.6, z: -7.2, route: [[9.6, -7.2], [9.6, -4.2], [5.8, -3.0]] },
      { x: 3.4, z: -7.2, route: [[3.4, -7.2], [6.3, -8.8], [9.4, -7.8]] },
      // North avenue (z = -11.5) (8)
      { x: -16.8, z: -11.5, route: [[-16.8, -11.5], [-10.0, -11.5]] },
      { x: -11.2, z: -11.5, route: [[-11.2, -11.5], [-4.2, -11.5]] },
      { x: -4.2, z: -11.5, route: [[-4.2, -11.5], [2.4, -11.5]] },
      { x: 2.4, z: -11.5, route: [[2.4, -11.5], [9.8, -11.5]] },
      { x: 10.6, z: -11.5, route: [[10.6, -11.5], [16.8, -11.5]] },
      { x: 16.8, z: -12.4, route: [[16.8, -12.4], [11.8, -11.5], [16.8, -10.8]] },
      { x: -14.8, z: -10.6, route: [[-14.8, -10.6], [-8.8, -12.4]] },
      { x: 0.0, z: -12.6, route: [[0.0, -12.6], [-5.2, -11.5], [5.2, -11.5]] },
      // South avenue (z = 11.5) (8)
      { x: -16.8, z: 11.5, route: [[-16.8, 11.5], [-10.0, 11.5]] },
      { x: -11.2, z: 11.5, route: [[-11.2, 11.5], [-4.2, 11.5]] },
      { x: -4.2, z: 11.5, route: [[-4.2, 11.5], [2.4, 11.5]] },
      { x: 2.4, z: 11.5, route: [[2.4, 11.5], [9.8, 11.5]] },
      { x: 10.6, z: 11.5, route: [[10.6, 11.5], [16.8, 11.5]] },
      { x: 16.8, z: 12.4, route: [[16.8, 12.4], [11.8, 11.5], [16.8, 10.8]] },
      { x: -14.8, z: 10.6, route: [[-14.8, 10.6], [-8.8, 12.4]] },
      { x: 0.0, z: 12.6, route: [[0.0, 12.6], [-5.2, 11.5], [5.2, 11.5]] },
      // West & East avenues + side streets (12)
      { x: -12.5, z: -9.0, route: [[-12.5, -9.0], [-12.5, -2.0]] },
      { x: -12.5, z: 2.4, route: [[-12.5, 2.4], [-12.5, 9.2]] },
      { x: -13.6, z: -0.6, route: [[-13.6, -0.6], [-18.4, 0.0]] },
      { x: 12.5, z: -9.0, route: [[12.5, -9.0], [12.5, -2.0]] },
      { x: 12.5, z: 2.4, route: [[12.5, 2.4], [12.5, 9.2]] },
      { x: 13.6, z: 0.6, route: [[13.6, 0.6], [18.4, 0.0]] },
      { x: -15.4, z: -9.2, route: [[-15.4, -9.2], [-15.4, -1.8]] },
      { x: -15.4, z: 9.2, route: [[-15.4, 9.2], [-15.4, 2.2]] },
      { x: 15.4, z: -9.2, route: [[15.4, -9.2], [15.4, -1.8]] },
      { x: 15.4, z: 9.2, route: [[15.4, 9.2], [15.4, 2.2]] },
      { x: 0.0, z: -15.4, route: [[0.0, -15.4], [0.0, -10.8]] },
      { x: 0.0, z: 15.4, route: [[0.0, 15.4], [0.0, 10.8]] },
      // South Mercado & Hospital plazas (8)
      { x: -8.6, z: 3.4, route: [[-8.6, 3.4], [-3.8, 3.4], [-3.8, 8.8], [-8.6, 8.8]] },
      { x: -4.0, z: 8.8, route: [[-4.0, 8.8], [-9.2, 8.8], [-9.2, 3.6]] },
      { x: -6.3, z: 9.0, route: [[-6.3, 9.0], [-2.2, 9.0], [-2.2, 5.8]] },
      { x: -9.6, z: 5.8, route: [[-9.6, 5.8], [-9.6, 1.4], [-5.2, 1.4]] },
      { x: 8.6, z: 3.4, route: [[8.6, 3.4], [3.8, 3.4], [3.8, 8.8], [8.6, 8.8]] },
      { x: 4.0, z: 8.8, route: [[4.0, 8.8], [9.2, 8.8], [9.2, 3.6]] },
      { x: 6.3, z: 9.0, route: [[6.3, 9.0], [2.2, 9.0], [2.2, 5.8]] },
      { x: 9.6, z: 5.8, route: [[9.6, 5.8], [9.6, 1.4], [5.2, 1.4]] },
    ],
    guards: [
      { x: -4.2, z: -3.2, route: [[-4.2, -3.2], [4.2, -3.2], [4.2, 3.2], [-4.2, 3.2]] },
      { x: -12.5, z: -11.5, route: [[-12.5, -11.5], [-4.8, -11.5], [-12.5, -11.5], [-12.5, -3.6]] },
      { x: 12.5, z: -11.5, route: [[12.5, -11.5], [4.8, -11.5], [12.5, -11.5], [12.5, -3.6]] },
      { x: -12.5, z: 11.5, route: [[-12.5, 11.5], [-4.8, 11.5], [-12.5, 11.5], [-12.5, 3.6]] },
      { x: 12.5, z: 11.5, route: [[12.5, 11.5], [4.8, 11.5], [12.5, 11.5], [12.5, 3.6]] },
    ],
    healers: [
      { x: 6.3, z: 9.0, route: [[6.3, 9.0], [9.6, 9.0], [9.6, 3.4], [3.4, 3.4]] },
      { x: -6.3, z: -2.8, route: [[-6.3, -2.8], [-2.8, -2.8], [-2.8, -8.8], [-9.2, -8.8]] },
      { x: 0.0, z: -11.5, route: [[-4.2, -11.5], [4.2, -11.5], [0.0, -7.2]] },
    ],
    guardPool: [
      { x: -4.2, z: -3.2, route: [[-4.2, -3.2], [4.2, -3.2], [4.2, 3.2], [-4.2, 3.2]] },
      { x: -12.5, z: -11.5, route: [[-12.5, -11.5], [-4.8, -11.5], [-12.5, -3.6]] },
      { x: 12.5, z: -11.5, route: [[12.5, -11.5], [4.8, -11.5], [12.5, -3.6]] },
      { x: -12.5, z: 11.5, route: [[-12.5, 11.5], [-4.8, 11.5], [-12.5, 3.6]] },
      { x: 12.5, z: 11.5, route: [[12.5, 11.5], [4.8, 11.5], [12.5, 3.6]] },
      { x: 0.0, z: -11.5, route: [[-3.8, -11.5], [3.8, -11.5]] },
      { x: 0.0, z: 11.5, route: [[3.8, 11.5], [-3.8, 11.5]] },
      { x: -17.4, z: 0.0, route: [[-17.4, 0.0], [-12.5, 0.0]] },
      { x: 17.4, z: 0.0, route: [[17.4, 0.0], [12.5, 0.0]] },
      { x: 0.0, z: -6.2, route: [[0.0, -3.8], [0.0, -10.8]] },
      { x: 0.0, z: 6.2, route: [[0.0, 3.8], [0.0, 10.8]] },
      { x: -6.3, z: 9.2, route: [[-9.8, 9.2], [-2.8, 9.2]] },
    ],
    healerPool: [
      { x: 6.3, z: 9.0, route: [[6.3, 9.0], [9.6, 9.0], [9.6, 3.4], [3.4, 3.4]] },
      { x: -6.3, z: -2.8, route: [[-6.3, -2.8], [-2.8, -2.8], [-2.8, -8.8], [-9.2, -8.8]] },
      { x: 0.0, z: -11.5, route: [[-4.2, -11.5], [4.2, -11.5], [0.0, -7.2]] },
      { x: 0.0, z: 11.5, route: [[4.2, 11.5], [-4.2, 11.5], [0.0, 7.2]] },
      { x: -12.5, z: 0.0, route: [[-12.5, -3.6], [-12.5, 3.6], [-8.8, 0.0]] },
      { x: 12.5, z: 0.0, route: [[12.5, 3.6], [12.5, -3.6], [8.8, 0.0]] },
      { x: 6.3, z: -2.8, route: [[6.3, -2.8], [2.8, -2.8], [9.4, -2.8]] },
      { x: -6.3, z: 2.8, route: [[-6.3, 2.8], [-2.8, 2.8], [-9.4, 2.8]] },
    ],
    extraCivilianRoutes: [
      { x: -17.8, z: -11.5, route: [[-17.8, -11.5], [-12.5, -11.5]] },
      { x: 17.8, z: -11.5, route: [[17.8, -11.5], [12.5, -11.5]] },
      { x: -17.8, z: 11.5, route: [[-17.8, 11.5], [-12.5, 11.5]] },
      { x: 17.8, z: 11.5, route: [[17.8, 11.5], [12.5, 11.5]] },
      { x: -6.3, z: 0.0, route: [[-9.6, 0.0], [-3.2, 0.0]] },
      { x: 6.3, z: 0.0, route: [[9.6, 0.0], [3.2, 0.0]] },
      { x: -12.5, z: -15.4, route: [[-12.5, -15.4], [-12.5, -11.5]] },
      { x: 12.5, z: 15.4, route: [[12.5, 15.4], [12.5, 11.5]] },
    ],
    recommendedCamera: { target: [0.0, 0, 0.0], distance: 44, angle: 0.56, pitch: 0.78 },
  },
];

export const LEVELS = RAW_LEVELS.map(finalizeLevel);

export function getDefaultConfigForLevel(level) {
  return {
    walker: level.zombies.walker || 0,
    sprinter: level.zombies.sprinter || 0,
    brute: level.zombies.brute || 0,
    titan: level.zombies.titan || 0,
    guards: level.guards?.length || 0,
    healers: level.healers?.length || 0,
    civilians: level.civilians?.length || 16,
    barracksInterval: 14,
  };
}

export function buildConfiguredLevel(baseLevel, customConfig = null, gameMode = 'classic') {
  const mode = gameMode === 'barracks' ? 'barracks' : 'classic';
  const def = getDefaultConfigForLevel(baseLevel);
  const cfg = { ...def, ...(customConfig || {}) };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
  const walker = clamp(cfg.walker, 0, 20);
  const sprinter = clamp(cfg.sprinter, 0, 16);
  const brute = clamp(cfg.brute, 0, 12);
  const titan = clamp(cfg.titan, 0, 4);
  const guardCount = clamp(cfg.guards, 0, 12);
  const healerCount = clamp(cfg.healers, 0, 8);
  const civCount = clamp(cfg.civilians, 8, 90);
  const barracksInterval = clamp(cfg.barracksInterval ?? 14, 8, 30);

  const bIdxSet = new Set(mode === 'barracks' ? (baseLevel.barracksIndices || []) : []);
  const buildings = (baseLevel.buildings || []).map((b, idx) => ({
    ...b,
    isBarracks: bIdxSet.has(idx),
  }));

  if (!customConfig) {
    return {
      ...baseLevel,
      buildings,
      gameMode: mode,
      barracksInterval,
    };
  }

  const gPool = baseLevel.guardPool?.length ? baseLevel.guardPool : baseLevel.guards;
  const guards = [];
  for (let i = 0; i < guardCount && gPool.length > 0; i++) {
    const src = gPool[i % gPool.length];
    const jitter = i >= gPool.length ? ((i % 3) - 1) * 0.65 : 0;
    guards.push({ x: src.x + jitter, z: src.z + jitter, route: src.route.map((p) => [p[0], p[1]]) });
  }

  const hPool = baseLevel.healerPool?.length ? baseLevel.healerPool : baseLevel.healers;
  const healers = [];
  for (let i = 0; i < healerCount && hPool.length > 0; i++) {
    const src = hPool[i % hPool.length];
    const jitter = i >= hPool.length ? ((i % 3) - 1) * 0.65 : 0;
    healers.push({ x: src.x + jitter, z: src.z + jitter, route: src.route.map((p) => [p[0], p[1]]) });
  }

  const cPool = [...(baseLevel.civilians || []), ...(baseLevel.extraCivilianRoutes || [])];
  const civilians = [];
  for (let i = 0; i < civCount && cPool.length > 0; i++) {
    const src = cPool[i % cPool.length];
    const off = i >= cPool.length ? ((i % 4) - 1.5) * 0.55 : 0;
    civilians.push({ x: src.x + off, z: src.z - off * 0.7, route: src.route.map((p) => [p[0], p[1]]) });
  }

  return {
    ...baseLevel,
    buildings,
    zombies: { walker, sprinter, brute, titan },
    guards,
    healers,
    civilians,
    gameMode: mode,
    barracksInterval,
  };
}
