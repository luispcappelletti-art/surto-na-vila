import * as THREE from 'three';
import { createLightConeMaterial } from './shaders.js';

// All characters are sculpted at full hero scale (~1.80 units tall inside modelPivot)
// for maximum anatomical detail, joint articulation and natural biomechanics,
// then uniformly reduced to miniature diorama scale (same gameplay footprint, razor-sharp detail).
const MINI_SCALE = 0.64;

let _geo = null;

function getSharedGeos() {
  if (_geo) return _geo;

  const upperArm = new THREE.CapsuleGeometry(0.068, 0.24, 6, 10);
  upperArm.translate(0, -0.14, 0);
  const forearm = new THREE.CapsuleGeometry(0.056, 0.23, 6, 10);
  forearm.translate(0, -0.135, 0);
  const hand = new THREE.BoxGeometry(0.095, 0.11, 0.055);
  hand.translate(0, -0.05, 0.01);
  const thumb = new THREE.CapsuleGeometry(0.022, 0.045, 4, 6);

  const thigh = new THREE.CapsuleGeometry(0.092, 0.30, 6, 12);
  thigh.translate(0, -0.18, 0);
  const calf = new THREE.CapsuleGeometry(0.072, 0.30, 6, 12);
  calf.translate(0, -0.18, 0);

  _geo = {
    pelvis: new THREE.CylinderGeometry(0.185, 0.195, 0.19, 14),
    belt: new THREE.CylinderGeometry(0.196, 0.196, 0.062, 16),
    buckle: new THREE.BoxGeometry(0.085, 0.072, 0.03),
    waist: new THREE.CylinderGeometry(0.195, 0.175, 0.19, 14),
    chest: new THREE.CapsuleGeometry(0.205, 0.20, 8, 16),
    shoulderPad: new THREE.SphereGeometry(0.105, 12, 10),
    neck: new THREE.CylinderGeometry(0.065, 0.078, 0.14, 12),
    collar: new THREE.TorusGeometry(0.098, 0.028, 8, 16),
    skull: new THREE.SphereGeometry(0.165, 20, 16),
    jaw: new THREE.SphereGeometry(0.112, 14, 10),
    nose: new THREE.ConeGeometry(0.026, 0.062, 8),
    ear: new THREE.SphereGeometry(0.038, 8, 8),
    brow: new THREE.BoxGeometry(0.22, 0.034, 0.055),
    eyeSocket: new THREE.SphereGeometry(0.046, 10, 8),
    sclera: new THREE.SphereGeometry(0.036, 12, 10),
    iris: new THREE.SphereGeometry(0.022, 10, 8),
    mouth: new THREE.BoxGeometry(0.10, 0.034, 0.035),
    teeth: new THREE.BoxGeometry(0.082, 0.015, 0.02),
    upperArm,
    forearm,
    hand,
    thumb,
    thigh,
    calf,
    shoeUpper: new THREE.BoxGeometry(0.135, 0.09, 0.25),
    shoeToe: new THREE.SphereGeometry(0.068, 10, 8),
    shoeSole: new THREE.BoxGeometry(0.142, 0.036, 0.262),
    hairCrown: new THREE.SphereGeometry(0.172, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairPonytail: new THREE.CapsuleGeometry(0.048, 0.16, 6, 10),
    capCrown: new THREE.SphereGeometry(0.172, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    capBrim: new THREE.CylinderGeometry(0.14, 0.16, 0.022, 14, 1, false, -Math.PI * 0.5, Math.PI),
    policeCapTop: new THREE.CylinderGeometry(0.185, 0.162, 0.09, 16),
    badge: new THREE.OctahedronGeometry(0.035, 0),
    vest: new THREE.BoxGeometry(0.39, 0.34, 0.26),
    backpack: new THREE.BoxGeometry(0.28, 0.34, 0.15),
    backpackPocket: new THREE.BoxGeometry(0.22, 0.14, 0.05),
    radio: new THREE.BoxGeometry(0.055, 0.11, 0.042),
    radioAnt: new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6),
    fissure: new THREE.CapsuleGeometry(0.024, 0.14, 4, 8),
    shadow: new THREE.PlaneGeometry(1.15, 1.15),
    alertShaft: new THREE.CapsuleGeometry(0.046, 0.20, 5, 8),
    alertDot: new THREE.SphereGeometry(0.05, 8, 8),
    flashBody: new THREE.CylinderGeometry(0.036, 0.028, 0.26, 10),
    flashHead: new THREE.CylinderGeometry(0.052, 0.038, 0.075, 10),
    flashLens: new THREE.CircleGeometry(0.046, 10),
    drawstring: new THREE.CylinderGeometry(0.01, 0.01, 0.18, 6),
    zipper: new THREE.BoxGeometry(0.024, 0.36, 0.02),
  };
  return _geo;
}

const ZOMBIE_PALETTES = {
  walker: {
    skin: '#7fa866',
    shirt: '#2e575e',
    undershirt: '#788078',
    pants: '#28303b',
    shoe: '#1d1f24',
    eye: '#68ff45',
    hair: '#323f2f',
    scale: 1.0,
    ring: '#5cff62',
    bulkX: 1.0,
  },
  sprinter: {
    skin: '#95bd68',
    shirt: '#c43144',
    undershirt: '#262930',
    pants: '#1d222b',
    shoe: '#e04f4f',
    eye: '#ecff3b',
    hair: '#2b241d',
    scale: 0.96,
    ring: '#ffdf42',
    bulkX: 0.94,
  },
  brute: {
    skin: '#6ba85a',
    shirt: '#394657',
    undershirt: '#232a33',
    pants: '#1f2630',
    shoe: '#14181f',
    eye: '#4eff78',
    hair: '#2c3d28',
    scale: 1.38,
    ring: '#3dff8c',
    bulkX: 1.24,
  },
  minion: {
    skin: '#9ab86c',
    shirt: '#2d3329',
    undershirt: '#454f3c',
    pants: '#232822',
    shoe: '#1b1d19',
    eye: '#b8ff42',
    hair: '#272b22',
    scale: 0.78,
    ring: '#a8ff6e',
    bulkX: 0.84,
  },
  titan: {
    skin: '#728758',
    shirt: '#728758',
    undershirt: '#5c6e46',
    pants: '#3a322a',
    shoe: '#26221e',
    eye: '#e85a4f',
    hair: '#1e1d1a',
    scale: 2.65,
    ring: '#8cff4a',
    bulkX: 1.68,
  },
};

const CIVILIAN_OUTFITS = [
  { shirt: '#d9534f', inner: '#f4efe6', pants: '#2a3d56', shoe: '#e8e8e8', hair: '#382214', skin: '#efc098', hat: 'none', pack: true, hairStyle: 'parted' },
  { shirt: '#e6a832', inner: '#28313b', pants: '#36465c', shoe: '#3b2b20', hair: '#1d1613', skin: '#c48a5f', hat: 'cap', pack: false, hairStyle: 'short' },
  { shirt: '#3ea38a', inner: '#faf6ee', pants: '#312e40', shoe: '#f2f2f2', hair: '#5e341c', skin: '#e6b086', hat: 'none', pack: false, hairStyle: 'ponytail' },
  { shirt: '#7663c9', inner: '#f0ecf7', pants: '#253040', shoe: '#2c3036', hair: '#1e1612', skin: '#8a563a', hat: 'none', pack: true, hairStyle: 'afro' },
  { shirt: '#ede9df', inner: '#335c85', pants: '#3f6a96', shoe: '#cf483e', hair: '#8f5528', skin: '#f2c8a2', hat: 'cap', pack: false, hairStyle: 'short' },
  { shirt: '#e6783c', inner: '#2d2926', pants: '#2a333d', shoe: '#ece8df', hair: '#191513', skin: '#d1986e', hat: 'beanie', pack: false, hairStyle: 'short' },
  { shirt: '#3c6e91', inner: '#f0ece1', pants: '#3b3733', shoe: '#473020', hair: '#523a24', skin: '#dfb08a', hat: 'none', pack: true, hairStyle: 'parted' },
  { shirt: '#b84c78', inner: '#f5eef2', pants: '#26303d', shoe: '#f2f0ec', hair: '#211816', skin: '#a8704c', hat: 'none', pack: false, hairStyle: 'ponytail' },
];

export function createCharacterRig(role, options = {}, textures) {
  const g = getSharedGeos();
  const root = new THREE.Group();

  const isZombie = role === 'zombie';
  const zType = options.zombieType || 'walker';
  const isBrute = isZombie && zType === 'brute';
  const isTitan = isZombie && zType === 'titan';
  const zPal = isZombie ? (ZOMBIE_PALETTES[zType] || ZOMBIE_PALETTES.walker) : null;
  const civ = CIVILIAN_OUTFITS[(options.variant || 0) % CIVILIAN_OUTFITS.length];

  // Ground contact shadow stays in world-miniature space
  const shadow = new THREE.Mesh(
    g.shadow,
    new THREE.MeshBasicMaterial({
      map: textures.shadowBlob,
      transparent: true,
      depthWrite: false,
      opacity: isTitan ? 0.90 : 0.78,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  if (isTitan) shadow.scale.setScalar(2.9);
  root.add(shadow);

  const isHealer = role === 'healer';

  // Subtle green zombie foot aura ring OR toxic green Titan aura OR cyan healer ground halo
  let auraDisc = null;
  let healHalo = null;
  if (isZombie) {
    const auraSize = isTitan ? 3.6 : isBrute ? 1.95 : 1.42;
    auraDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(auraSize, auraSize),
      new THREE.MeshBasicMaterial({
        map: textures.glowDiscLime,
        color: isTitan ? '#7bff42' : '#ffffff',
        transparent: true,
        opacity: isTitan ? 0.62 : 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    auraDisc.rotation.x = -Math.PI / 2;
    auraDisc.position.y = 0.04;
    root.add(auraDisc);
  } else if (isHealer) {
    healHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      new THREE.MeshBasicMaterial({
        map: textures.glowDiscCyan,
        color: '#5cffd6',
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    healHalo.rotation.x = -Math.PI / 2;
    healHalo.position.y = 0.042;
    root.add(healHalo);
  }

  // Hero-scale articulated model pivot scaled down cleanly to miniature!
  const modelPivot = new THREE.Group();
  const targetScale = MINI_SCALE * (isZombie ? zPal.scale : 1.0);
  modelPivot.scale.setScalar(targetScale);
  root.add(modelPivot);

  const origLook = {
    skin: isZombie ? zPal.skin : role === 'guard' ? '#e8b892' : isHealer ? '#ecc09c' : civ.skin,
    shirt: isZombie ? zPal.shirt : role === 'guard' ? '#1c3257' : isHealer ? '#f2f7fb' : civ.shirt,
    inner: isZombie ? zPal.undershirt : role === 'guard' ? '#0e1726' : isHealer ? '#1ca39e' : civ.inner,
    pants: isZombie ? zPal.pants : role === 'guard' ? '#142033' : isHealer ? '#1d3548' : civ.pants,
    shoe: isZombie ? zPal.shoe : role === 'guard' ? '#12151a' : isHealer ? '#f4f7fa' : civ.shoe,
    hair: isZombie ? zPal.hair : role === 'guard' ? '#1c2b48' : isHealer ? '#3f281b' : civ.hair,
  };

  // PBR Materials (unique per character so infection/cure transformation works cleanly)
  const skinMat = new THREE.MeshStandardMaterial({
    color: origLook.skin,
    map: isZombie ? textures.zombieSkin : null,
    roughness: isTitan ? 0.94 : isZombie ? 0.80 : 0.62,
    metalness: isTitan ? 0.0 : 0.02,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 0,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: origLook.shirt,
    roughness: isHealer ? 0.68 : 0.86,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: origLook.inner,
    roughness: 0.88,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: origLook.pants,
    roughness: 0.9,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: origLook.shoe,
    roughness: 0.55,
  });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#dcd9d0', roughness: 0.78 });
  const beltMat = new THREE.MeshStandardMaterial({ color: '#261d17', roughness: 0.45 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#e6be58', metalness: 0.85, roughness: 0.24 });
  const socketMat = new THREE.MeshStandardMaterial({ color: '#241c18', roughness: 0.9 });
  const scleraMat = new THREE.MeshStandardMaterial({
    color: isTitan ? '#f2dcd6' : isZombie ? '#ecffd9' : '#f7f7f5',
    emissive: new THREE.Color(isZombie ? zPal.eye : '#000000'),
    emissiveIntensity: isTitan ? 0.35 : isZombie ? 1.1 : 0,
    roughness: 0.25,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: isTitan ? '#ffcbc4' : isZombie ? '#f8fff0' : '#2b1e16',
    emissive: new THREE.Color(isZombie ? zPal.eye : '#000000'),
    emissiveIntensity: isTitan ? 1.35 : isZombie ? 3.2 : 0,
    roughness: 0.18,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: origLook.hair,
    roughness: 0.85,
  });

  // --- PELVIS (root of skeletal motion) ---
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.88;
  modelPivot.add(pelvis);

  const pelvisMesh = new THREE.Mesh(g.pelvis, pantsMat);
  if (isTitan) pelvisMesh.scale.set(1.52, 1.05, 1.38);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  pelvis.add(pelvisMesh);

  // Leather belt & brass buckle
  const belt = new THREE.Mesh(g.belt, beltMat);
  belt.position.y = 0.08;
  if (isTitan) belt.scale.set(1.56, 1.15, 1.44);
  const buckle = new THREE.Mesh(g.buckle, metalMat);
  buckle.position.set(0, 0.08, isTitan ? 0.27 : 0.19);
  pelvis.add(belt, buckle);

  // --- TORSO GROUP ---
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.11;
  pelvis.add(torsoGroup);

  const bulkX = isZombie ? zPal.bulkX : role === 'guard' ? 1.06 : 1.0;

  const waist = new THREE.Mesh(g.waist, isTitan ? skinMat : shirtMat);
  waist.position.y = 0.09;
  waist.scale.set(isTitan ? 1.70 : bulkX, isTitan ? 1.15 : 1, isTitan ? 1.38 : 0.82);
  waist.castShadow = true;
  waist.receiveShadow = true;
  torsoGroup.add(waist);

  const chest = new THREE.Mesh(g.chest, isTitan ? skinMat : shirtMat);
  chest.position.y = 0.30;
  chest.scale.set(isTitan ? 1.66 : bulkX, isTitan ? 1.10 : 1.05, isTitan ? 1.25 : 0.72);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torsoGroup.add(chest);

  // Jacket zipper / inner shirt V-panel + collar for crisp realism
  const zipper = new THREE.Mesh(g.zipper, innerMat);
  zipper.position.set(0, 0.27, 0.155);
  if (isTitan) zipper.visible = false;
  torsoGroup.add(zipper);

  const collar = new THREE.Mesh(g.collar, innerMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.52, 0.01);
  if (isTitan) collar.visible = false;
  torsoGroup.add(collar);

  // Hoodie strings on casual civilians & walkers
  if (role === 'civilian' || (isZombie && !isBrute && !isTitan)) {
    for (const sx of [-0.045, 0.045]) {
      const ds = new THREE.Mesh(g.drawstring, soleMat);
      ds.position.set(sx, 0.41, 0.15);
      ds.rotation.z = sx * -0.8;
      torsoGroup.add(ds);
    }
  }

  // Guard tactical vest, gold badge, radio antenna & shoulder epaulets
  if (role === 'guard') {
    const vest = new THREE.Mesh(g.vest, innerMat);
    vest.position.set(0, 0.28, 0.01);
    vest.castShadow = true;
    torsoGroup.add(vest);

    const badge = new THREE.Mesh(g.badge, metalMat);
    badge.position.set(-0.095, 0.35, 0.155);
    badge.scale.set(1, 1.1, 0.45);
    torsoGroup.add(badge);

    const radio = new THREE.Mesh(g.radio, beltMat);
    radio.position.set(0.16, 0.44, 0.10);
    const ant = new THREE.Mesh(g.radioAnt, beltMat);
    ant.position.set(0.01, 0.11, 0);
    radio.add(ant);
    torsoGroup.add(radio);
  }

  // Civilian backpack with front pocket
  if (role === 'civilian' && civ.pack) {
    const packMat = new THREE.MeshStandardMaterial({ color: '#b56e36', roughness: 0.85 });
    const pack = new THREE.Mesh(g.backpack, packMat);
    pack.position.set(0, 0.28, -0.185);
    pack.castShadow = true;
    const pocket = new THREE.Mesh(g.backpackPocket, new THREE.MeshStandardMaterial({ color: '#8f5226', roughness: 0.88 }));
    pocket.position.set(0, -0.06, -0.08);
    pack.add(pocket);
    torsoGroup.add(pack);
  }

  // Brute glowing sickly-lime fissures
  const veinMat = isBrute
    ? new THREE.MeshStandardMaterial({
        color: '#aaff75',
        emissive: new THREE.Color('#3dff6e'),
        emissiveIntensity: 2.8,
        roughness: 0.25,
      })
    : null;

  if (isBrute) {
    for (const [fx, fy, fz, rz] of [
      [-0.12, 0.36, 0.16, 0.38],
      [0.14, 0.32, 0.15, -0.45],
      [0.0, 0.24, 0.17, 0.12],
    ]) {
      const fis = new THREE.Mesh(g.fissure, veinMat);
      fis.position.set(fx, fy, fz);
      fis.rotation.z = rz;
      torsoGroup.add(fis);
    }
  }

  // Concept-art Titã Boss anatomy: shirtless bloated belly, X leather harness, iron ring, organic warts & scars!
  const titanArmorMat = isTitan
    ? new THREE.MeshStandardMaterial({ color: '#56634b', metalness: 0.46, roughness: 0.58 })
    : null;
  const titanRivetMat = isTitan
    ? new THREE.MeshStandardMaterial({ color: '#2b2f2c', metalness: 0.78, roughness: 0.34 })
    : null;
  const harnessMat = isTitan
    ? new THREE.MeshStandardMaterial({ color: '#452b1f', roughness: 0.72, metalness: 0.08 })
    : null;

  if (isTitan) {
    // Massive sagging bare green pot-belly
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 14), skinMat);
    belly.position.set(0, 0.12, 0.15);
    belly.scale.set(1.22, 0.96, 1.15);
    belly.castShadow = true;
    belly.receiveShadow = true;
    torsoGroup.add(belly);

    // Heavy drooping pectoral bulges
    for (const sx of [-1, 1]) {
      const pec = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skinMat);
      pec.position.set(sx * 0.16, 0.34, 0.16);
      pec.scale.set(1.1, 0.82, 0.9);
      pec.castShadow = true;
      torsoGroup.add(pec);
    }

    // Dark weathered leather X-harness wrapping snugly outside chest & sagging belly
    const bCenter = new THREE.Vector3(0, 0.12, 0.15);
    const addHarnessStrap = (ax, ay, az, bx, by, bz, width = 0.068, thick = 0.036) => {
      const va = new THREE.Vector3(ax, ay, az);
      const vb = new THREE.Vector3(bx, by, bz);
      const mid = va.clone().add(vb).multiplyScalar(0.5);
      const dir = vb.clone().sub(va);
      const len = dir.length();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, len, thick), harnessMat);
      mesh.position.copy(mid);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      torsoGroup.add(mesh);
    };

    for (const sx of [-1, 1]) {
      // Upper diagonal leather straps from shoulders to front iron chest ring
      addHarnessStrap(sx * 0.30, 0.50, 0.16, sx * 0.03, 0.36, 0.50, 0.072, 0.038);
      // Lower diagonal leather straps hugging outside the upper belly down toward flanks
      addHarnessStrap(sx * 0.03, 0.35, 0.51, sx * 0.36, 0.14, 0.42, 0.068, 0.036);
      // Back X-harness straps
      addHarnessStrap(sx * 0.28, 0.49, -0.18, sx * -0.24, 0.12, -0.32, 0.068, 0.034);
    }

    // Curved horizontal leather chest band resting proudly on upper belly
    const chestBand = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.034, 8, 22, Math.PI * 1.1), harnessMat);
    chestBand.position.set(0, 0.32, 0.09);
    chestBand.rotation.x = Math.PI / 2;
    chestBand.rotation.z = -Math.PI * 0.05;
    torsoGroup.add(chestBand);

    // Iron center ring + brass buckle clearly in front of the chest/belly
    const ironRing = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.022, 8, 16), titanRivetMat);
    ironRing.position.set(0, 0.36, 0.525);
    torsoGroup.add(ironRing);

    const chestBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.088, 0.034), metalMat);
    chestBuckle.position.set(0.14, 0.31, 0.525);
    torsoGroup.add(chestBuckle);

    // Massive hunched upper back / trapezius hump
    const hunch = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skinMat);
    hunch.position.set(0, 0.44, -0.08);
    hunch.scale.set(1.36, 0.94, 0.98);
    hunch.castShadow = true;
    torsoGroup.add(hunch);

    // Organic matte warts/boils clustered naturally on exterior lower-right surface of belly
    const wartMat = new THREE.MeshStandardMaterial({
      color: '#5a6e40',
      roughness: 0.92,
      metalness: 0.0,
    });
    const wartSpecs = [
      [-0.17, 0.08, 0.040],
      [-0.25, 0.03, 0.032],
      [-0.10, -0.02, 0.028],
      [-0.26, 0.14, 0.034],
      [-0.18, 0.17, 0.029],
      [-0.08, 0.10, 0.032],
    ];
    for (const [wx, wy, wr] of wartSpecs) {
      const dx = (wx - bCenter.x) / (0.38 * 1.22);
      const dy = (wy - bCenter.y) / (0.38 * 0.96);
      const rem = Math.max(0.05, 1 - dx * dx - dy * dy);
      const wz = bCenter.z + Math.sqrt(rem) * (0.38 * 1.15);
      const wart = new THREE.Mesh(new THREE.SphereGeometry(wr, 8, 6), wartMat);
      wart.position.set(wx, wy, wz);
      wart.scale.set(1.1, 0.9, 0.65);
      torsoGroup.add(wart);
    }

    // Thin dark-crimson flesh scars mapped cleanly onto the exterior belly surface
    const scarMat = new THREE.MeshStandardMaterial({ color: '#5c1f22', roughness: 0.78 });
    for (const [sx, sy, rz, len] of [
      [0.16, 0.28, -0.58, 0.17],
      [-0.04, 0.22, 0.42, 0.19],
      [0.20, 0.12, -0.35, 0.16],
      [0.09, 0.01, 0.85, 0.15],
    ]) {
      const dx = (sx - bCenter.x) / (0.38 * 1.22);
      const dy = (sy - bCenter.y) / (0.38 * 0.96);
      const rem = Math.max(0.08, 1 - dx * dx - dy * dy);
      const sz = bCenter.z + Math.sqrt(rem) * (0.38 * 1.15) + 0.006;
      const sLine = new THREE.Mesh(new THREE.BoxGeometry(len, 0.018, 0.014), scarMat);
      sLine.position.set(sx, sy, sz);
      sLine.rotation.z = rz;
      torsoGroup.add(sLine);
    }
  }

  // --- NECK & SCULPTED HEAD ---
  const neck = new THREE.Mesh(g.neck, skinMat);
  neck.position.set(0, 0.57, 0.01);
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, isTitan ? 0.67 : 0.72, isTitan ? 0.11 : 0.025);
  torsoGroup.add(headGroup);

  const skull = new THREE.Mesh(g.skull, skinMat);
  skull.scale.set(isTitan ? 1.16 : 0.95, isTitan ? 1.08 : 1.04, isTitan ? 1.14 : 1.0);
  skull.castShadow = true;
  headGroup.add(skull);

  const jaw = new THREE.Mesh(g.jaw, skinMat);
  jaw.position.set(0, -0.095, 0.045);
  jaw.scale.set(isTitan ? 1.24 : 1.0, isTitan ? 0.95 : 0.85, isTitan ? 1.08 : 0.92);
  headGroup.add(jaw);

  // Nose bridge & ears
  const nose = new THREE.Mesh(g.nose, skinMat);
  nose.rotation.x = Math.PI * 0.42;
  nose.position.set(0, -0.015, isTitan ? 0.188 : 0.168);
  headGroup.add(nose);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(g.ear, skinMat);
    ear.scale.set(0.55, 1.05, 0.85);
    ear.position.set(sx * (isTitan ? 0.185 : 0.155), -0.01, -0.01);
    headGroup.add(ear);
  }

  // Brow ridge & recessed expressive eyes (sclera + glowing iris)
  const brow = new THREE.Mesh(g.brow, isZombie ? skinMat : hairMat);
  brow.position.set(0, isTitan ? 0.068 : 0.055, isTitan ? 0.145 : 0.135);
  if (isTitan) brow.scale.set(1.12, 0.85, 0.72);
  headGroup.add(brow);

  for (const sx of [-0.062, 0.062]) {
    if (isZombie) {
      const sock = new THREE.Mesh(g.eyeSocket, socketMat);
      sock.position.set(sx * (isTitan ? 1.18 : 1), isTitan ? 0.022 : 0.016, isTitan ? 0.148 : 0.128);
      headGroup.add(sock);
    }

    const sc = new THREE.Mesh(g.sclera, scleraMat);
    sc.position.set(sx * (isTitan ? 1.18 : 1), isTitan ? 0.022 : 0.016, isTitan ? 0.168 : 0.146);
    headGroup.add(sc);

    const ir = new THREE.Mesh(g.iris, irisMat);
    ir.position.set(sx * (isTitan ? 1.18 : 1), isTitan ? 0.022 : 0.016, isTitan ? 0.19 : 0.168);
    headGroup.add(ir);
  }

  // Mouth + zombie teeth row
  const mouth = new THREE.Mesh(g.mouth, socketMat);
  mouth.position.set(0, isTitan ? -0.084 : -0.078, isTitan ? 0.168 : 0.138);
  if (isTitan) mouth.scale.set(1.55, 2.05, 1.25);
  headGroup.add(mouth);

  const teeth = new THREE.Mesh(g.teeth, soleMat);
  teeth.position.set(0, isTitan ? -0.056 : -0.069, isTitan ? 0.180 : 0.149);
  if (isTitan) teeth.scale.set(1.48, 1.25, 1.15);
  teeth.visible = isZombie;
  headGroup.add(teeth);

  // Grotesque fat zombie monster facial details (bloated jowls, fangs, tongue, scraggly tufts & scar)
  if (isTitan) {
    const jowl = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinMat);
    jowl.position.set(0, -0.118, 0.012);
    jowl.scale.set(1.30, 0.76, 0.88);
    headGroup.add(jowl);

    // Dark bloody open mouth cavity inside roaring maw
    const tongue = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#3d1216', roughness: 0.42 })
    );
    tongue.position.set(0.01, -0.102, 0.172);
    tongue.scale.set(0.88, 0.48, 0.75);
    headGroup.add(tongue);

    // 2 protruding pale lower fangs
    const fangMat = new THREE.MeshStandardMaterial({ color: '#e5dec6', roughness: 0.45 });
    const fangGeo = new THREE.ConeGeometry(0.018, 0.065, 5);
    for (const sx of [-0.048, 0.048]) {
      const fg = new THREE.Mesh(fangGeo, fangMat);
      fg.position.set(sx, -0.098, 0.182);
      fg.rotation.x = 0.18;
      headGroup.add(fg);
    }

    // Subtle dark scars across brow & cheek
    const faceScarMat = new THREE.MeshStandardMaterial({ color: '#4f1e20', roughness: 0.72 });
    const browScar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.14), faceScarMat);
    browScar.position.set(-0.075, 0.14, 0.07);
    browScar.rotation.set(0.32, 0.35, 0.4);
    headGroup.add(browScar);
    const cheekScar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.014), faceScarMat);
    cheekScar.position.set(0.09, -0.045, 0.165);
    cheekScar.rotation.z = -0.35;
    headGroup.add(cheekScar);

    // Sparse short messy dark hair tufts on top/back of skull
    for (const [hx, hy, hz, hs] of [
      [-0.08, 0.14, -0.05, 0.06],
      [0.07, 0.145, -0.06, 0.058],
      [0.0, 0.155, -0.09, 0.066],
      [-0.11, 0.10, -0.09, 0.054],
      [0.10, 0.10, -0.09, 0.052],
    ]) {
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(hs, 0), hairMat);
      tuft.position.set(hx, hy, hz);
      tuft.scale.set(1.2, 0.65, 1.0);
      headGroup.add(tuft);
    }
  }

  // Healer white medical cap with 3D red cross
  const crossMat = isHealer ? new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.45 }) : null;
  if (isHealer) {
    // 3D red crosses on chest and back of medical lab coat
    for (const cz of [0.168, -0.165]) {
      const cV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.175, 0.024), crossMat);
      cV.position.set(0, 0.30, cz);
      const cH = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.055, 0.024), crossMat);
      cH.position.set(0, 0.30, cz);
      torsoGroup.add(cV, cH);
    }
  }

  // Sculpted Hair & Headgear
  if (role === 'guard') {
    const capTop = new THREE.Mesh(g.policeCapTop, new THREE.MeshStandardMaterial({ color: '#182b4d', roughness: 0.65 }));
    capTop.position.set(0, 0.14, 0);
    const visor = new THREE.Mesh(g.capBrim, new THREE.MeshStandardMaterial({ color: '#0d1118', roughness: 0.22, metalness: 0.35 }));
    visor.position.set(0, 0.10, 0.08);
    const badge = new THREE.Mesh(g.badge, metalMat);
    badge.position.set(0, 0.145, 0.175);
    badge.scale.set(0.85, 0.95, 0.4);
    headGroup.add(capTop, visor, badge);
  } else if (isHealer) {
    const capMat = new THREE.MeshStandardMaterial({ color: '#f4f8fb', roughness: 0.68 });
    const cc = new THREE.Mesh(g.capCrown, capMat);
    cc.position.set(0, 0.048, 0);
    cc.scale.set(1.04, 1.05, 1.04);
    const cb = new THREE.Mesh(g.capBrim, capMat);
    cb.position.set(0, 0.06, 0.08);
    const hatCrossV = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.085, 0.02), crossMat);
    hatCrossV.position.set(0, 0.135, 0.155);
    const hatCrossH = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.028, 0.02), crossMat);
    hatCrossH.position.set(0, 0.135, 0.155);
    headGroup.add(cc, cb, hatCrossV, hatCrossH);
  } else if (role === 'civilian' && civ.hat === 'cap') {
    const capMat = new THREE.MeshStandardMaterial({ color: civ.shirt, roughness: 0.78 });
    const cc = new THREE.Mesh(g.capCrown, capMat);
    cc.position.set(0, 0.045, 0);
    const cb = new THREE.Mesh(g.capBrim, capMat);
    cb.position.set(0, 0.06, 0.08);
    headGroup.add(cc, cb);
  } else if (role === 'civilian' && civ.hat === 'beanie') {
    const beanMat = new THREE.MeshStandardMaterial({ color: '#8c3b34', roughness: 0.94 });
    const bc = new THREE.Mesh(g.capCrown, beanMat);
    bc.position.set(0, 0.05, 0);
    bc.scale.set(1.06, 1.15, 1.06);
    headGroup.add(bc);
  } else if (!isTitan) {
    const crown = new THREE.Mesh(g.hairCrown, hairMat);
    crown.position.set(0, 0.032, -0.01);
    if (civ.hairStyle === 'afro' && !isZombie) {
      crown.scale.set(1.16, 1.25, 1.16);
    }
    headGroup.add(crown);
    if (civ.hairStyle === 'ponytail' && !isZombie) {
      const pt = new THREE.Mesh(g.hairPonytail, hairMat);
      pt.position.set(0, -0.02, -0.175);
      pt.rotation.x = 0.45;
      headGroup.add(pt);
    }
  }

  // --- 2-SEGMENT ARMS (Shoulder -> Upper -> Elbow -> Forearm -> Hand) ---
  function createArm(side) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * (isTitan ? 0.44 : 0.265 * bulkX), 0.45, 0);

    if (isTitan) {
      // Riveted weathered olive-steel domed shoulder pauldron
      const pauldron = new THREE.Mesh(
        new THREE.SphereGeometry(0.21, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        titanArmorMat
      );
      pauldron.position.set(side * 0.06, 0.06, 0);
      pauldron.rotation.z = -side * 0.55;
      pauldron.castShadow = true;
      shoulderPivot.add(pauldron);

      const pRim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.022, 6, 14), titanRivetMat);
      pRim.rotation.x = Math.PI / 2;
      pRim.position.set(0, -0.02, 0);
      pauldron.add(pRim);

      for (const ang of [0.3, 1.35, 2.7, 4.1]) {
        const riv = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), titanRivetMat);
        riv.position.set(Math.cos(ang) * 0.17, 0.04, Math.sin(ang) * 0.17);
        pauldron.add(riv);
      }
    } else {
      const pad = new THREE.Mesh(g.shoulderPad, shirtMat);
      pad.castShadow = false;
      shoulderPivot.add(pad);
    }

    const upper = new THREE.Mesh(g.upperArm, isTitan ? skinMat : shirtMat);
    if (isTitan) upper.scale.set(1.48, 1.05, 1.48);
    upper.castShadow = true;
    shoulderPivot.add(upper);

    if (isBrute) {
      const sv = new THREE.Mesh(g.fissure, veinMat);
      sv.position.set(side * 0.055, -0.02, 0.06);
      sv.scale.setScalar(0.8);
      shoulderPivot.add(sv);
    }

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.29, 0);
    shoulderPivot.add(elbowPivot);

    const fore = new THREE.Mesh(g.forearm, isZombie ? skinMat : shirtMat);
    if (isTitan) fore.scale.set(1.55, 1.08, 1.55);
    fore.castShadow = false;
    elbowPivot.add(fore);

    if (isTitan) {
      // Riveted olive-steel forearm vambrace + 2 dark leather bracer straps
      const vambrace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.114, 0.098, 0.20, 10),
        titanArmorMat
      );
      vambrace.position.set(0, -0.15, 0);
      vambrace.castShadow = true;
      elbowPivot.add(vambrace);
      for (const sy of [-0.09, -0.21]) {
        const bStrap = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.016, 6, 12), harnessMat);
        bStrap.rotation.x = Math.PI / 2;
        bStrap.position.set(0, sy, 0);
        elbowPivot.add(bStrap);
      }
      for (const ang of [0.2, 2.9]) {
        const vr = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), titanRivetMat);
        vr.position.set(Math.cos(ang) * 0.112, -0.15, Math.sin(ang) * 0.112);
        elbowPivot.add(vr);
      }
    }

    const hand = new THREE.Mesh(g.hand, skinMat);
    hand.position.set(0, -0.275, 0);
    if (isTitan) {
      hand.scale.set(1.65, 1.55, 1.65);
    }
    const thumb = new THREE.Mesh(g.thumb, skinMat);
    thumb.position.set(-side * 0.045, -0.03, 0.025);
    thumb.rotation.z = side * 0.55;
    hand.add(thumb);
    elbowPivot.add(hand);

    torsoGroup.add(shoulderPivot);
    return { shoulderPivot, elbowPivot, hand };
  }

  const leftArm = createArm(-1);
  const rightArm = createArm(1);

  // Massive cracked grey-stone & bolted-iron war hammer (dark wood shaft + recessed X gouge)
  if (isTitan) {
    const titanHammer = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: '#4a3222', roughness: 0.84, metalness: 0.05 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#272b30', metalness: 0.82, roughness: 0.36 });
    const crackMat = new THREE.MeshStandardMaterial({ color: '#333638', roughness: 0.96, metalness: 0.04 });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#767a7e',
      map: textures.cobbleCool?.map || null,
      normalMap: textures.cobbleCool?.normalMap || null,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughness: 0.92,
      metalness: 0.06,
    });

    // Sturdy dark-wood shaft (spans z = -0.28..+0.96)
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 1.24, 8), woodMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.34);
    shaft.castShadow = true;
    titanHammer.add(shaft);

    // Leather grip wrap near hand + iron pommel & collar bands
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.060, 0.30, 8), harnessMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0, 0, 0.04);
    titanHammer.add(grip);
    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.08, 8), ironMat);
    pommel.rotation.x = Math.PI / 2;
    pommel.position.set(0, 0, -0.28);
    titanHammer.add(pommel);
    for (const bz of [0.22, 0.68]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.058, 8), ironMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0, bz);
      titanHammer.add(band);
    }

    // Massive rough grey stone block head at z = +0.90 (unscaled by hand!)
    const headBlock = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.58, 0.38), stoneMat);
    headBlock.position.set(0, 0, 0.90);
    headBlock.castShadow = true;
    headBlock.receiveShadow = true;
    titanHammer.add(headBlock);

    // Heavy bolted dark-iron perimeter bands/frames around top & bottom striking faces
    for (const sy of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.068, 0.42), ironMat);
      plate.position.set(0, sy * 0.295, 0.90);
      plate.castShadow = true;
      titanHammer.add(plate);
      // Steel rivets along front/back edges
      for (const rx of [-0.15, 0.0, 0.15]) {
        for (const rz of [0.695, 1.105]) {
          const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), titanRivetMat);
          bolt.position.set(rx, sy * 0.295, rz);
          titanHammer.add(bolt);
        }
      }
    }

    // Vertical dark-iron reinforcing corner straps + side steel bolts
    for (const sx of [-0.202, 0.202]) {
      for (const sz of [0.73, 1.07]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.62, 0.065), ironMat);
        strap.position.set(sx, 0, sz);
        titanHammer.add(strap);
      }
      const midBand = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.60, 0.09), ironMat);
      midBand.position.set(sx, 0, 0.90);
      titanHammer.add(midBand);
    }

    // Carved dark recessed X crack gouges flush on stone front & side faces
    for (const rotZ of [0.68, -0.68]) {
      const xf = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.26, 0.012), crackMat);
      xf.position.set(0, 0, 1.092);
      xf.rotation.z = rotZ;
      titanHammer.add(xf);
    }
    for (const sx of [-0.202, 0.202]) {
      for (const rotX of [0.66, -0.66]) {
        const xs = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.24, 0.022), crackMat);
        xs.position.set(sx, 0, 0.90);
        xs.rotation.x = rotX;
        titanHammer.add(xs);
      }
    }

    titanHammer.position.set(0, -0.35, 0.03);
    titanHammer.rotation.x = 0.48;
    rightArm.elbowPivot.add(titanHammer);
  }

  // Guard tactical weapon tiers (Lv.1 Taser -> Lv.2 Carabina -> Lv.3 Plasma -> Lv.4 Railgun) + rank badge & halo
  let flashlightCone = null;
  let guardWeapons = null;
  let wMinigun = null;
  let minigunBarrelPivot = null;
  let muzzleFlashMesh = null;
  let weaponFlashMeshes = [];
  let rankGroup = null;
  let rankStars = [];
  let rankCrown = null;
  let rankDisc = null;
  let guardLevel = 1;
  let isLastStand = false;
  let muzzleFlashTimer = 0;
  let recoilTimer = 0;
  let slamTimer = 0;
  let hammerSwingTimer = 0;
  let hammerSwingDur = 1.35;
  let isJammed = false;
  let isFrenzied = false;
  let currentZombieEyeColor = new THREE.Color(ZOMBIE_PALETTES[zType]?.eye || '#68ff45');

  if (role === 'guard') {
    const flMetal = new THREE.MeshStandardMaterial({ color: '#1b2029', metalness: 0.78, roughness: 0.3 });
    const gunDark = new THREE.MeshStandardMaterial({ color: '#222833', metalness: 0.82, roughness: 0.25 });
    const gunTrim = new THREE.MeshStandardMaterial({ color: '#455164', metalness: 0.7, roughness: 0.32 });

    function makeFlashStar(color, zPos, scaleBase = 1.0) {
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14 * scaleBase, 0),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      m.position.set(0, 0.01, zPos);
      m.scale.set(1.0, 1.0, 1.65);
      m.visible = false;
      return m;
    }

    // Lv.1 Pistola Tática (classic flashlight emitter oriented horizontally forward)
    const w1 = new THREE.Group();
    const fBody = new THREE.Mesh(g.flashBody, flMetal);
    fBody.rotation.x = Math.PI / 2;
    const fHead = new THREE.Mesh(g.flashHead, flMetal);
    fHead.rotation.x = Math.PI / 2;
    fHead.position.z = 0.14;
    const lens = new THREE.Mesh(
      g.flashLens,
      new THREE.MeshStandardMaterial({
        color: '#fffef2',
        emissive: new THREE.Color('#b6f4ff'),
        emissiveIntensity: 3.0,
      })
    );
    lens.position.z = 0.18;
    const w1Flash = makeFlashStar('#fff2a0', 0.30, 0.72);
    w1.add(fBody, fHead, lens, w1Flash);
    w1.rotation.x = Math.PI / 2;
    w1.position.set(0, -0.10, 0.04);
    rightArm.hand.add(w1);

    // Lv.2 Carabina de Pulso (elongated barrel + glowing cyan side rail)
    const w2 = new THREE.Group();
    const w2Rec = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.40), gunDark);
    const w2Barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.36, 8), gunTrim);
    w2Barrel.rotation.x = Math.PI / 2;
    w2Barrel.position.set(0, 0.02, 0.30);
    const w2Grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.13, 0.06), gunDark);
    w2Grip.position.set(0, -0.09, 0.20);
    const w2CyanMat = new THREE.MeshStandardMaterial({ color: '#e6fdff', emissive: new THREE.Color('#4df2ff'), emissiveIntensity: 2.8 });
    const w2RailL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.34), w2CyanMat);
    w2RailL.position.set(-0.06, 0.02, 0.16);
    const w2RailR = w2RailL.clone();
    w2RailR.position.x = 0.06;
    const w2Muz = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), w2CyanMat);
    w2Muz.position.set(0, 0.02, 0.49);
    const w2Flash = makeFlashStar('#ffe480', 0.59, 0.88);
    w2.add(w2Rec, w2Barrel, w2Grip, w2RailL, w2RailR, w2Muz, w2Flash);
    w2.rotation.x = Math.PI / 2;
    w2.position.set(0, -0.10, 0.04);
    w2.visible = false;
    rightArm.hand.add(w2);

    // Lv.3 Rifle de Plasma (twin barrels + golden cooling coils + reflex sight)
    const w3 = new THREE.Group();
    const w3Body = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.16, 0.46), gunDark);
    const w3BarL = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.42, 8), gunTrim);
    w3BarL.rotation.x = Math.PI / 2;
    w3BarL.position.set(-0.036, 0.01, 0.34);
    const w3BarR = w3BarL.clone();
    w3BarR.position.x = 0.036;
    const w3GoldMat = new THREE.MeshStandardMaterial({ color: '#fff8d4', emissive: new THREE.Color('#ffd44d'), emissiveIntensity: 3.0 });
    for (let c = 0; c < 3; c++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 6, 12), w3GoldMat);
      coil.position.set(0, 0.015, 0.18 + c * 0.11);
      w3.add(coil);
    }
    const w3Sight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.065, 0.14), gunTrim);
    w3Sight.position.set(0, 0.11, 0.06);
    const w3Core = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), w3GoldMat);
    w3Core.position.set(0, 0.01, 0.56);
    const w3Flash = makeFlashStar('#ffb845', 0.68, 1.05);
    w3.add(w3Body, w3BarL, w3BarR, w3Sight, w3Core, w3Flash);
    w3.rotation.x = Math.PI / 2;
    w3.position.set(0, -0.10, 0.04);
    w3.visible = false;
    rightArm.hand.add(w3);

    // Lv.4 Railgun de Elite (dual heavy magnetic rails + magenta-gold plasma core + muzzle ring)
    const w4 = new THREE.Group();
    const w4Chassis = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.19, 0.48), gunDark);
    const w4RailTop = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.048, 0.62), gunTrim);
    w4RailTop.position.set(0, 0.068, 0.38);
    const w4RailBot = w4RailTop.clone();
    w4RailBot.position.y = -0.048;
    const w4MagMat = new THREE.MeshStandardMaterial({ color: '#ffe8ff', emissive: new THREE.Color('#ff78ff'), emissiveIntensity: 3.4 });
    const w4Core = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.56), w4MagMat);
    w4Core.position.set(0, 0.01, 0.36);
    const w4MuzRing = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.018, 8, 16), w4MagMat);
    w4MuzRing.position.set(0, 0.01, 0.69);
    const w4Cell = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 10), w4MagMat);
    w4Cell.rotation.x = Math.PI / 2;
    w4Cell.position.set(0, 0.02, -0.22);
    const w4Flash = makeFlashStar('#ff7d52', 0.82, 1.25);
    w4.add(w4Chassis, w4RailTop, w4RailBot, w4Core, w4MuzRing, w4Cell, w4Flash);
    w4.rotation.x = Math.PI / 2;
    w4.position.set(0, -0.10, 0.04);
    w4.visible = false;
    rightArm.hand.add(w4);

    guardWeapons = [w1, w2, w3, w4];
    weaponFlashMeshes = [w1Flash, w2Flash, w3Flash, w4Flash];

    // Last Stand 6-barrel rotary minigun (rotated +PI/2 on X so barrel points horizontally forward!)
    wMinigun = new THREE.Group();
    const mgBodyMat = new THREE.MeshStandardMaterial({ color: '#1b1f27', metalness: 0.85, roughness: 0.26 });
    const mgBarrelMat = new THREE.MeshStandardMaterial({ color: '#5c6675', metalness: 0.88, roughness: 0.22 });
    const mgBrassMat = new THREE.MeshStandardMaterial({ color: '#d4a843', metalness: 0.78, roughness: 0.32 });
    const mgHotMat = new THREE.MeshStandardMaterial({
      color: '#ff9050',
      emissive: new THREE.Color('#ff5a24'),
      emissiveIntensity: 3.4,
      roughness: 0.2,
    });

    const mgHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.44), mgBodyMat);
    const mgHandle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.28), gunTrim);
    mgHandle.position.set(0, 0.16, 0.02);
    const mgDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 12), mgBodyMat);
    mgDrum.rotation.z = Math.PI / 2;
    mgDrum.position.set(0, -0.18, -0.02);
    const mgBelt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.12), mgBrassMat);
    mgBelt.position.set(-0.11, -0.08, 0.02);
    wMinigun.add(mgHousing, mgHandle, mgDrum, mgBelt);

    // 6 rotating steel barrels arranged around r = 0.056
    minigunBarrelPivot = new THREE.Group();
    minigunBarrelPivot.position.set(0, 0.01, 0.22);
    const singleBarrelGeo = new THREE.CylinderGeometry(0.020, 0.022, 0.78, 8);
    singleBarrelGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(singleBarrelGeo, mgBarrelMat);
      b.position.set(Math.cos(a) * 0.056, Math.sin(a) * 0.056, 0.39);
      minigunBarrelPivot.add(b);
    }
    const clampGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.045, 14);
    clampGeo.rotateX(Math.PI / 2);
    const clamp1 = new THREE.Mesh(clampGeo, mgBodyMat);
    clamp1.position.z = 0.26;
    const clamp2 = new THREE.Mesh(clampGeo, mgBodyMat);
    clamp2.position.z = 0.62;
    const hotRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.018, 8, 16), mgHotMat);
    hotRing.position.z = 0.77;
    minigunBarrelPivot.add(clamp1, clamp2, hotRing);
    wMinigun.add(minigunBarrelPivot);

    // Dynamic fiery muzzle flash star toggled on each shot
    muzzleFlashMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshBasicMaterial({
        color: '#fff2a0',
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    muzzleFlashMesh.position.set(0, 0.01, 1.08);
    muzzleFlashMesh.scale.set(1.15, 1.15, 1.75);
    muzzleFlashMesh.visible = false;
    wMinigun.add(muzzleFlashMesh);

    wMinigun.rotation.x = Math.PI / 2;
    wMinigun.position.set(0, -0.14, 0.04);
    wMinigun.visible = false;
    rightArm.hand.add(wMinigun);

    // Floating 3D rank stars & elite crown above guard's head
    rankGroup = new THREE.Group();
    rankGroup.position.set(0, 1.68, 0);
    const starMat = new THREE.MeshStandardMaterial({
      color: '#fff2a0',
      emissive: new THREE.Color('#ffaa00'),
      emissiveIntensity: 2.6,
      roughness: 0.2,
    });
    const starGeo = new THREE.OctahedronGeometry(0.095, 0);
    rankStars = [];
    for (let i = 0; i < 3; i++) {
      const sMesh = new THREE.Mesh(starGeo, starMat);
      const xOff = (i - 1) * 0.23;
      sMesh.position.set(xOff, i === 1 ? 0.06 : 0, 0);
      sMesh.visible = false;
      rankGroup.add(sMesh);
      rankStars.push(sMesh);
    }
    rankCrown = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.024, 6, 18),
      new THREE.MeshStandardMaterial({
        color: '#ffe88a',
        emissive: new THREE.Color('#ff78ff'),
        emissiveIntensity: 2.2,
      })
    );
    rankCrown.rotation.x = Math.PI / 2;
    rankCrown.position.y = -0.10;
    rankCrown.visible = false;
    rankGroup.add(rankCrown);
    rankGroup.visible = false;
    root.add(rankGroup);

    // Subtle ground veteran rank halo
    rankDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5),
      new THREE.MeshBasicMaterial({
        map: textures.glowDiscCyan,
        color: '#4df2ff',
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    rankDisc.rotation.x = -Math.PI / 2;
    rankDisc.position.y = 0.045;
    rankDisc.visible = false;
    root.add(rankDisc);

    // Volumetric cone in root miniature space so detection distance matches gameplay identically
    const coneMat = createLightConeMaterial('#88e8ff', options.isNight ? 0.32 : 0.20);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.15, 5.5, 20, 1, true), coneMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(0, 0.56, 2.8);
    cone.scale.set(1, 1, 0.26);
    root.add(cone);

    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 5.0),
      new THREE.MeshBasicMaterial({
        map: textures.glowDiscCyan,
        transparent: true,
        opacity: options.isNight ? 0.36 : 0.20,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(0, 0.055, 2.9);
    root.add(disc);
    flashlightCone = { cone, disc };
  }

  // Healer field medkit (left hand) & glowing antidote emitter wand (right hand)
  let healerKit = null;
  if (isHealer) {
    healerKit = new THREE.Group();
    const kitMat = new THREE.MeshStandardMaterial({ color: '#f4f8fc', roughness: 0.42 });
    const kit = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.30), kitMat);
    kit.castShadow = true;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.14), beltMat);
    handle.position.set(0, 0.14, 0);
    const kCV = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.042), crossMat);
    kCV.position.set(-0.056, 0, 0);
    const kCH = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.042, 0.12), crossMat);
    kCH.position.set(-0.056, 0, 0);
    healerKit.add(kit, handle, kCV, kCH);
    healerKit.position.set(-0.05, -0.18, 0.02);
    leftArm.hand.add(healerKit);

    const wand = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.032, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: '#d8e4ec', metalness: 0.65, roughness: 0.28 })
    );
    shaft.rotation.x = Math.PI / 2;
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 12, 10),
      new THREE.MeshStandardMaterial({
        color: '#e8fffb',
        emissive: new THREE.Color('#66ffe0'),
        emissiveIntensity: 3.0,
        roughness: 0.18,
      })
    );
    tip.position.z = 0.20;
    wand.add(shaft, tip);
    wand.rotation.x = Math.PI / 2;
    wand.position.set(0, -0.12, 0.02);
    rightArm.hand.add(wand);
  }

  // --- 2-SEGMENT LEGS (Hip -> Thigh -> Knee -> Calf -> Detailed Shoe) ---
  function createLeg(side) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * (isTitan ? 0.17 : 0.105), -0.05, 0);

    const thigh = new THREE.Mesh(g.thigh, pantsMat);
    if (isTitan) thigh.scale.set(1.48, 0.95, 1.45);
    thigh.castShadow = true;
    hipPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.365, 0);
    hipPivot.add(kneePivot);

    const calf = new THREE.Mesh(g.calf, pantsMat);
    if (isTitan) calf.scale.set(1.42, 0.95, 1.42);
    calf.castShadow = false;
    kneePivot.add(calf);

    if (isTitan) {
      // Tattered trouser cuff & exposed torn green knee on left leg (matches concept art!)
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.022, 6, 12), beltMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.29, 0);
      kneePivot.add(cuff);
      if (side === -1) {
        const kneePatch = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skinMat);
        kneePatch.position.set(0, -0.01, 0.04);
        kneePatch.scale.set(1.02, 0.85, 0.85);
        kneePivot.add(kneePatch);
      }
    }

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.37, 0.045);
    if (isTitan) shoeGroup.scale.set(1.45, 1.24, 1.40);
    const upper = new THREE.Mesh(g.shoeUpper, isTitan ? beltMat : shoeMat);
    upper.castShadow = false;
    const toe = new THREE.Mesh(g.shoeToe, isTitan ? beltMat : shoeMat);
    toe.position.set(0, -0.008, 0.11);
    toe.scale.set(0.95, 0.65, 0.9);
    const sole = new THREE.Mesh(g.shoeSole, isTitan ? socketMat : soleMat);
    sole.position.set(0, -0.05, 0.005);
    shoeGroup.add(upper, toe, sole);
    kneePivot.add(shoeGroup);

    pelvis.add(hipPivot);
    return { hipPivot, kneePivot };
  }

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);

  // Floating panic exclamation mark (!)
  const alertGroup = new THREE.Group();
  const alertMat = new THREE.MeshStandardMaterial({
    color: '#ffe047',
    emissive: new THREE.Color('#ffaa00'),
    emissiveIntensity: 2.0,
    roughness: 0.25,
  });
  const aTop = new THREE.Mesh(g.alertShaft, alertMat);
  aTop.position.y = 0.18;
  const aDot = new THREE.Mesh(g.alertDot, alertMat);
  aDot.position.y = -0.02;
  alertGroup.add(aTop, aDot);
  alertGroup.position.set(0, 1.56, 0);
  alertGroup.visible = false;
  root.add(alertGroup);

  // 3D World-Space Floating Boss HP Bar (visible over Titã Boss head, even when combat HUD is minimized!)
  let bossHpSprite = null;
  let bossHpCanvas = null;
  let bossHpCtx = null;
  let bossHpTex = null;
  let lastHpKey = '';
  if (isTitan) {
    bossHpCanvas = document.createElement('canvas');
    bossHpCanvas.width = 192;
    bossHpCanvas.height = 40;
    bossHpCtx = bossHpCanvas.getContext('2d');
    bossHpTex = new THREE.CanvasTexture(bossHpCanvas);
    bossHpTex.colorSpace = THREE.SRGBColorSpace;
    bossHpSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: bossHpTex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })
    );
    bossHpSprite.position.set(0, 3.42, 0);
    bossHpSprite.scale.set(2.28, 0.48, 1);
    bossHpSprite.renderOrder = 10;
    bossHpSprite.visible = false;
    root.add(bossHpSprite);
  }

  function paintBossHp(hp, maxHp) {
    if (!bossHpCtx || !bossHpTex) return;
    const safeMax = Math.max(1, Math.ceil(maxHp));
    const safeHp = Math.max(0, Math.ceil(hp));
    const key = `${safeHp}/${safeMax}`;
    if (key === lastHpKey) return;
    lastHpKey = key;
    const ctx = bossHpCtx;
    const W = 192;
    const H = 40;
    ctx.clearRect(0, 0, W, H);

    // Dark rounded glass card
    const r = 10;
    ctx.fillStyle = 'rgba(10, 16, 28, 0.88)';
    ctx.beginPath();
    ctx.moveTo(r, 2);
    ctx.lineTo(W - r, 2);
    ctx.quadraticCurveTo(W - 2, 2, W - 2, r);
    ctx.lineTo(W - 2, H - r);
    ctx.quadraticCurveTo(W - 2, H - 2, W - r, H - 2);
    ctx.lineTo(r, H - 2);
    ctx.quadraticCurveTo(2, H - 2, 2, H - r);
    ctx.lineTo(2, r);
    ctx.quadraticCurveTo(2, 2, r, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Label + HP readout
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#e8f0e4';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('TITÃ BOSS', 10, 13);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd978';
    ctx.fillText(`${safeHp}/${safeMax}`, W - 10, 13);

    // Progress bar (muted colors to stay below bloom blowout)
    const bx = 10;
    const by = 23;
    const bw = W - 20;
    const bh = 10;
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = ratio > 0.55 ? '#3ee86c' : ratio > 0.25 ? '#f2be35' : '#f0483e';
    ctx.fillRect(bx, by, bw * ratio, bh);

    bossHpTex.needsUpdate = true;
  }

  // Initial iconic pose
  if (isZombie) {
    if (isTitan) {
      torsoGroup.rotation.x = 0.22;
      headGroup.rotation.x = -0.10;
      leftArm.shoulderPivot.rotation.x = -0.88;
      leftArm.elbowPivot.rotation.x = -0.45;
      rightArm.shoulderPivot.rotation.x = -0.65;
      rightArm.elbowPivot.rotation.x = -0.35;
    } else {
      leftArm.shoulderPivot.rotation.x = -1.22;
      rightArm.shoulderPivot.rotation.x = -1.18;
      leftArm.elbowPivot.rotation.x = -0.45;
      rightArm.elbowPivot.rotation.x = -0.52;
      torsoGroup.rotation.x = zType === 'sprinter' ? 0.34 : 0.20;
      headGroup.rotation.x = zType === 'sprinter' ? -0.25 : 0.12;
    }
  } else if (role === 'guard') {
    rightArm.shoulderPivot.rotation.x = -1.36;
    rightArm.elbowPivot.rotation.x = -0.16;
  } else if (role === 'healer') {
    rightArm.shoulderPivot.rotation.x = -1.05;
    rightArm.elbowPivot.rotation.x = -0.35;
  }

  return {
    root,
    modelPivot,
    pelvis,
    torsoGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    skinMat,
    shirtMat,
    pantsMat,
    scleraMat,
    irisMat,
    auraDisc,
    healHalo,
    alertGroup,
    flashlightCone,
    transformTimer: 0,
    flashColor: '#62ff66',
    phase: Math.random() * Math.PI * 2,
    setBossHp(hp, maxHp, show = true) {
      if (!bossHpSprite) return;
      bossHpSprite.visible = !!show && maxHp > 0;
      if (bossHpSprite.visible) paintBossHp(hp, maxHp);
    },
    dispose() {
      if (bossHpTex) {
        bossHpTex.dispose();
        bossHpTex = null;
      }
      if (bossHpSprite?.material) {
        bossHpSprite.material.dispose();
      }
    },
    setGuardLevel(lvl, silent = false) {
      if (role !== 'guard' || !guardWeapons) return;
      guardLevel = Math.max(1, Math.min(4, lvl));
      if (isLastStand) {
        guardWeapons.forEach((w) => {
          w.visible = false;
        });
        if (wMinigun) wMinigun.visible = true;
        if (rankGroup) {
          rankGroup.visible = true;
          rankStars.forEach((s, idx) => {
            s.visible = idx < Math.max(0, guardLevel - 1);
          });
          if (rankCrown) rankCrown.visible = true;
        }
        if (!silent && guardLevel > 1) {
          this.flashColor = '#ff5a24';
          this.transformTimer = 0.56;
        }
        return;
      }
      guardWeapons.forEach((w, idx) => {
        w.visible = idx === guardLevel - 1;
      });
      if (wMinigun) wMinigun.visible = false;
      if (rankGroup) {
        rankGroup.visible = guardLevel > 1;
        rankStars.forEach((s, idx) => {
          s.visible = idx < guardLevel - 1;
        });
        if (rankCrown) rankCrown.visible = guardLevel >= 4;
      }
      if (rankDisc) {
        rankDisc.visible = guardLevel > 1;
        const rCol = guardLevel >= 4 ? '#ff78ff' : guardLevel === 3 ? '#ffd44d' : '#4df2ff';
        rankDisc.material.color.set(rCol);
        rankDisc.scale.setScalar(1 + (guardLevel - 2) * 0.14);
      }
      if (flashlightCone) {
        flashlightCone.cone.scale.y = 1 + (guardLevel - 1) * 0.12;
        const cCol = guardLevel >= 4 ? '#ff99ff' : guardLevel === 3 ? '#ffe078' : guardLevel === 2 ? '#5cf2ff' : '#88e8ff';
        if (flashlightCone.cone.material.uniforms?.uColor) {
          flashlightCone.cone.material.uniforms.uColor.value.set(cCol);
        }
        flashlightCone.disc.material.color.set(cCol);
      }
      if (!silent && guardLevel > 1) {
        this.flashColor = '#ffd84d';
        this.transformTimer = 0.56;
      }
    },
    setLastStand(active, silent = false) {
      if (role !== 'guard' || !guardWeapons) return;
      isLastStand = !!active;
      if (isLastStand) {
        guardWeapons.forEach((w) => {
          w.visible = false;
        });
        if (wMinigun) wMinigun.visible = true;
        if (rankDisc) {
          rankDisc.visible = true;
          rankDisc.material.color.set('#ff3b2f');
          rankDisc.scale.setScalar(1.55);
        }
        if (rankGroup) {
          rankGroup.visible = true;
          if (rankCrown) {
            rankCrown.visible = true;
            rankCrown.material.color.set('#ff8844');
            rankCrown.material.emissive.set('#ff4422');
          }
        }
        if (flashlightCone) {
          flashlightCone.cone.scale.y = 1.45;
          if (flashlightCone.cone.material.uniforms?.uColor) {
            flashlightCone.cone.material.uniforms.uColor.value.set('#ff5a36');
          }
          flashlightCone.disc.material.color.set('#ff5a36');
        }
        if (!silent) {
          this.flashColor = '#ff4422';
          this.transformTimer = 0.65;
        }
      } else {
        if (wMinigun) wMinigun.visible = false;
        if (muzzleFlashMesh) muzzleFlashMesh.visible = false;
        weaponFlashMeshes.forEach((m) => { m.visible = false; });
        muzzleFlashTimer = 0;
        if (rankCrown) {
          rankCrown.material.color.set('#ffe88a');
          rankCrown.material.emissive.set('#ff78ff');
        }
        this.setGuardLevel(guardLevel, true);
      }
    },
    triggerMuzzleFlash() {
      muzzleFlashTimer = 0.068;
      if (isLastStand && muzzleFlashMesh) {
        weaponFlashMeshes.forEach((m) => { m.visible = false; });
        muzzleFlashMesh.visible = true;
        muzzleFlashMesh.rotation.z = Math.random() * Math.PI;
      } else if (weaponFlashMeshes.length > 0) {
        if (muzzleFlashMesh) muzzleFlashMesh.visible = false;
        const idx = Math.max(0, Math.min(weaponFlashMeshes.length - 1, guardLevel - 1));
        weaponFlashMeshes.forEach((m, i) => {
          m.visible = i === idx;
          if (i === idx) m.rotation.z = Math.random() * Math.PI;
        });
      }
    },
    triggerRecoil() {
      recoilTimer = 0.14;
    },
    triggerSlam() {
      if (isTitan) {
        this.triggerHammerSwing(1.35);
      } else {
        slamTimer = 0.52;
      }
    },
    triggerHammerSwing(dur = 1.35) {
      hammerSwingDur = Math.max(0.4, dur);
      hammerSwingTimer = hammerSwingDur;
    },
    setFrenzy(active) {
      if (isFrenzied === active) return;
      isFrenzied = active;
      if (auraDisc) {
        auraDisc.material.color.set(active ? '#ffe84a' : isTitan ? '#7bff42' : '#ffffff');
        auraDisc.scale.setScalar(active ? 1.35 : 1.0);
      }
      if (active) {
        irisMat.emissive.set('#ffaa22');
        irisMat.emissiveIntensity = 4.2;
      } else {
        irisMat.emissive.copy(currentZombieEyeColor);
        irisMat.emissiveIntensity = isTitan ? 1.35 : 3.2;
      }
    },
    setJammed(active) {
      if (isJammed === active) return;
      isJammed = active;
      if (flashlightCone) {
        flashlightCone.cone.visible = !active;
        flashlightCone.disc.visible = !active;
      }
      if (healHalo) {
        healHalo.visible = !active;
      }
    },
    applyZombieLook(zombieType = 'walker') {
      const p = ZOMBIE_PALETTES[zombieType] || ZOMBIE_PALETTES.walker;
      currentZombieEyeColor.set(p.eye);
      skinMat.color.set(p.skin);
      skinMat.map = textures.zombieSkin;
      skinMat.needsUpdate = true;
      shirtMat.color.set(p.shirt);
      pantsMat.color.set(p.pants);
      scleraMat.color.set('#ecffd9');
      scleraMat.emissive.set(p.eye);
      scleraMat.emissiveIntensity = 1.1;
      irisMat.color.set('#f8fff0');
      irisMat.emissive.set(p.eye);
      irisMat.emissiveIntensity = 3.2;
      teeth.visible = true;
      alertGroup.visible = false;
      isJammed = false;
      isFrenzied = false;
      isLastStand = false;
      muzzleFlashTimer = 0;
      recoilTimer = 0;
      if (wMinigun) wMinigun.visible = false;
      if (muzzleFlashMesh) muzzleFlashMesh.visible = false;
      weaponFlashMeshes.forEach((m) => { m.visible = false; });
      if (flashlightCone) {
        flashlightCone.cone.visible = false;
        flashlightCone.disc.visible = false;
      }
      if (healHalo) healHalo.visible = false;
      if (rankGroup) rankGroup.visible = false;
      if (rankDisc) rankDisc.visible = false;
      if (!auraDisc) {
        auraDisc = new THREE.Mesh(
          new THREE.PlaneGeometry(1.42, 1.42),
          new THREE.MeshBasicMaterial({
            map: textures.glowDiscLime,
            transparent: true,
            opacity: 0.65,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        auraDisc.rotation.x = -Math.PI / 2;
        auraDisc.position.y = 0.04;
        root.add(auraDisc);
      } else {
        auraDisc.visible = true;
        auraDisc.material.color.set('#ffffff');
        auraDisc.scale.setScalar(1.0);
      }
      this.flashColor = '#62ff66';
      this.transformTimer = 0.52;
    },
    applyHumanLook(savedLevel = 1, savedLastStand = false) {
      skinMat.color.set(origLook.skin);
      skinMat.map = null;
      skinMat.needsUpdate = true;
      shirtMat.color.set(origLook.shirt);
      pantsMat.color.set(origLook.pants);
      scleraMat.color.set('#f7f7f5');
      scleraMat.emissive.set('#000000');
      scleraMat.emissiveIntensity = 0;
      irisMat.color.set('#2b1e16');
      irisMat.emissive.set('#000000');
      irisMat.emissiveIntensity = 0;
      teeth.visible = false;
      isFrenzied = false;
      if (auraDisc) auraDisc.visible = false;
      this.setJammed(false);
      if (flashlightCone) {
        flashlightCone.cone.visible = true;
        flashlightCone.disc.visible = true;
        rightArm.shoulderPivot.rotation.x = -1.36;
        rightArm.elbowPivot.rotation.x = -0.16;
      }
      if (role === 'guard') {
        if (savedLastStand) {
          this.setGuardLevel(savedLevel, true);
          this.setLastStand(true, true);
        } else {
          this.setLastStand(false, true);
          this.setGuardLevel(savedLevel, true);
        }
      }
      if (healHalo) healHalo.visible = true;
      this.flashColor = '#66ffe0';
      this.transformTimer = 0.56;
    },
    updateAnim(dt, state, speedRatio = 1, zombieType = zType) {
      const rate =
        state === 'run'
          ? 10.4
          : state === 'shamble'
            ? zombieType === 'sprinter'
              ? 11.2
              : zombieType === 'titan'
                ? 3.2
                : 6.0
            : state === 'aim_walk'
              ? 6.4
              : state === 'walk'
                ? 5.6
                : state === 'aim'
                  ? 2.2
                  : 2.0;
      this.phase += dt * rate;
      const p = this.phase;

      if (recoilTimer > 0) recoilTimer = Math.max(0, recoilTimer - dt);
      if (slamTimer > 0) slamTimer = Math.max(0, slamTimer - dt);
      if (hammerSwingTimer > 0) hammerSwingTimer = Math.max(0, hammerSwingTimer - dt);
      const recoilKick = recoilTimer > 0 ? Math.sin((recoilTimer / 0.14) * Math.PI) * 0.22 : 0;

      if (this.transformTimer > 0) {
        this.transformTimer = Math.max(0, this.transformTimer - dt);
        const flash = this.transformTimer / 0.52;
        skinMat.emissive.set(this.flashColor || '#62ff66');
        skinMat.emissiveIntensity = flash * 3.0;
        const pop = 1 + Math.sin(Math.min(1, flash) * Math.PI) * 0.22;
        modelPivot.scale.setScalar(targetScale * pop);
      } else {
        skinMat.emissiveIntensity *= 0.85;
        modelPivot.scale.setScalar(targetScale);
      }

      leftArm.shoulderPivot.rotation.z = 0;
      rightArm.shoulderPivot.rotation.y = 0;

      if (state === 'aim') {
        const breathe = Math.sin(p) * 0.012;
        pelvis.position.y = 0.85 + breathe;
        pelvis.rotation.set(0, 0.08, 0);
        torsoGroup.rotation.set(0.06, -0.16, 0);
        headGroup.rotation.set(-0.04, 0.16, 0);
        leftLeg.hipPivot.rotation.x = -0.18;
        leftLeg.kneePivot.rotation.x = 0.22;
        rightLeg.hipPivot.rotation.x = 0.16;
        rightLeg.kneePivot.rotation.x = 0.18;
        if (role === 'healer') {
          leftArm.shoulderPivot.rotation.x = -0.28;
          leftArm.elbowPivot.rotation.x = -0.55;
          rightArm.shoulderPivot.rotation.x = -1.48;
          rightArm.shoulderPivot.rotation.y = 0.16;
          rightArm.elbowPivot.rotation.x = -0.06;
        } else {
          leftArm.shoulderPivot.rotation.x = -1.16 + recoilKick * 0.45;
          leftArm.shoulderPivot.rotation.z = 0.22;
          leftArm.elbowPivot.rotation.x = -0.62;
          rightArm.shoulderPivot.rotation.x = -1.48 + recoilKick;
          rightArm.shoulderPivot.rotation.y = 0.16;
          rightArm.elbowPivot.rotation.x = -0.06;
        }
      } else if (state === 'aim_walk') {
        const s = Math.sin(p);
        const c = Math.cos(p);
        const amp = Math.max(0.55, speedRatio);
        pelvis.position.y = 0.85 + Math.abs(c) * 0.04;
        pelvis.rotation.set(0, s * 0.10, 0);
        torsoGroup.rotation.set(0.06, -0.16, 0);
        headGroup.rotation.set(-0.04, 0.16, 0);
        leftLeg.hipPivot.rotation.x = s * 0.48 * amp;
        rightLeg.hipPivot.rotation.x = -s * 0.48 * amp;
        leftLeg.kneePivot.rotation.x = Math.max(0.08, -s * 0.56 * amp + 0.15);
        rightLeg.kneePivot.rotation.x = Math.max(0.08, s * 0.56 * amp + 0.15);
        if (role === 'healer') {
          leftArm.shoulderPivot.rotation.x = -0.28 + s * 0.08;
          leftArm.elbowPivot.rotation.x = -0.55;
          rightArm.shoulderPivot.rotation.x = -1.48;
          rightArm.shoulderPivot.rotation.y = 0.16;
          rightArm.elbowPivot.rotation.x = -0.06;
        } else {
          leftArm.shoulderPivot.rotation.x = -1.16 + recoilKick * 0.45;
          leftArm.shoulderPivot.rotation.z = 0.22;
          leftArm.elbowPivot.rotation.x = -0.62;
          rightArm.shoulderPivot.rotation.x = -1.48 + recoilKick;
          rightArm.shoulderPivot.rotation.y = 0.16;
          rightArm.elbowPivot.rotation.x = -0.06;
        }
      } else if (state === 'idle') {
        const b = Math.sin(p) * 0.015;
        pelvis.position.y = 0.88 + b;
        pelvis.rotation.set(0, 0, 0);
        torsoGroup.rotation.set(0.02, 0, Math.sin(p * 0.5) * 0.015);
        headGroup.rotation.set(Math.sin(p * 0.7) * 0.04, Math.sin(p * 0.4) * 0.16, 0);
        leftLeg.hipPivot.rotation.x = 0;
        rightLeg.hipPivot.rotation.x = 0;
        leftLeg.kneePivot.rotation.x = 0.04;
        rightLeg.kneePivot.rotation.x = 0.04;
        leftArm.shoulderPivot.rotation.x = Math.sin(p * 0.6) * 0.06;
        leftArm.elbowPivot.rotation.x = -0.18;
        if (role === 'healer') {
          rightArm.shoulderPivot.rotation.x = -1.05 + Math.sin(p * 0.6) * 0.05;
          rightArm.elbowPivot.rotation.x = -0.35;
        } else if (role === 'guard') {
          rightArm.shoulderPivot.rotation.x = -1.36 + recoilKick;
          rightArm.elbowPivot.rotation.x = -0.16;
        } else {
          rightArm.shoulderPivot.rotation.x = -Math.sin(p * 0.6) * 0.06;
          rightArm.elbowPivot.rotation.x = -0.18;
        }
      } else if (state === 'ambush') {
        const breathe = Math.sin(p * 1.4) * 0.028;
        if (isTitan) {
          pelvis.position.y = 0.80 + breathe;
          pelvis.rotation.set(0.06, 0, 0);
          torsoGroup.rotation.set(0.22, Math.sin(p * 0.5) * 0.06, Math.sin(p * 0.4) * 0.03);
          headGroup.rotation.set(-0.12, Math.sin(p * 0.65) * 0.22, Math.sin(p * 0.5) * 0.06);
          leftLeg.hipPivot.rotation.x = -0.18;
          rightLeg.hipPivot.rotation.x = -0.10;
          leftLeg.kneePivot.rotation.x = 0.28;
          rightLeg.kneePivot.rotation.x = 0.22;
          leftArm.shoulderPivot.rotation.x = -0.95 + Math.sin(p) * 0.08;
          leftArm.elbowPivot.rotation.x = -0.52;
          rightArm.shoulderPivot.rotation.x = -0.65 + Math.sin(p * 0.9) * 0.05;
          rightArm.elbowPivot.rotation.x = -0.35;
        } else {
          pelvis.position.y = 0.80 + breathe;
          pelvis.rotation.set(0.14, 0, 0);
          torsoGroup.rotation.set(0.28, Math.sin(p * 0.55) * 0.08, Math.sin(p * 0.4) * 0.04);
          headGroup.rotation.set(-0.22, Math.sin(p * 0.7) * 0.28, Math.sin(p * 0.5) * 0.08);
          leftLeg.hipPivot.rotation.x = -0.25;
          rightLeg.hipPivot.rotation.x = -0.12;
          leftLeg.kneePivot.rotation.x = 0.42;
          rightLeg.kneePivot.rotation.x = 0.30;
          leftArm.shoulderPivot.rotation.x = -1.2 + Math.sin(p) * 0.1;
          rightArm.shoulderPivot.rotation.x = -1.1 - Math.sin(p) * 0.1;
          leftArm.elbowPivot.rotation.x = -0.58;
          rightArm.elbowPivot.rotation.x = -0.62;
        }
      } else if (state === 'walk') {
        const s = Math.sin(p);
        const c = Math.cos(p);
        const amp = Math.max(0.45, speedRatio);
        pelvis.position.y = 0.86 + Math.abs(c) * 0.042;
        pelvis.rotation.set(0, s * 0.14 * amp, c * 0.04);
        torsoGroup.rotation.set(0.04, -s * 0.16 * amp, 0);
        headGroup.rotation.set(-0.02, s * 0.05, 0);

        leftLeg.hipPivot.rotation.x = s * 0.52 * amp;
        rightLeg.hipPivot.rotation.x = -s * 0.52 * amp;
        // Real knee bend during forward swing recovery!
        leftLeg.kneePivot.rotation.x = Math.max(0.05, -s * 0.62 * amp + 0.15);
        rightLeg.kneePivot.rotation.x = Math.max(0.05, s * 0.62 * amp + 0.15);

        leftArm.shoulderPivot.rotation.x = -s * 0.42 * amp;
        leftArm.elbowPivot.rotation.x = -0.28 - Math.max(0, -s) * 0.25;
        if (role === 'healer') {
          rightArm.shoulderPivot.rotation.x = -1.05 + s * 0.09 * amp;
          rightArm.elbowPivot.rotation.x = -0.35;
        } else if (role === 'guard') {
          rightArm.shoulderPivot.rotation.x = -1.32 + s * 0.06 * amp + recoilKick;
          rightArm.elbowPivot.rotation.x = -0.16;
        } else {
          rightArm.shoulderPivot.rotation.x = s * 0.42 * amp;
          rightArm.elbowPivot.rotation.x = -0.28 - Math.max(0, s) * 0.25;
        }
      } else if (state === 'run') {
        const s = Math.sin(p);
        const c = Math.cos(p);
        pelvis.position.y = 0.83 + Math.abs(c) * 0.085;
        pelvis.rotation.set(0, s * 0.22, 0);
        torsoGroup.rotation.set(0.22, -s * 0.24, 0);
        headGroup.rotation.set(-0.14, Math.sin(p * 0.32) * 0.48, 0); // frantic glance over shoulder!

        leftLeg.hipPivot.rotation.x = s * 0.88;
        rightLeg.hipPivot.rotation.x = -s * 0.88;
        leftLeg.kneePivot.rotation.x = Math.max(0.12, -s * 1.05 + 0.32);
        rightLeg.kneePivot.rotation.x = Math.max(0.12, s * 1.05 + 0.32);

        if (role === 'guard') {
          leftArm.shoulderPivot.rotation.x = -1.02 + s * 0.10;
          leftArm.shoulderPivot.rotation.z = 0.2;
          leftArm.elbowPivot.rotation.x = -0.68;
          rightArm.shoulderPivot.rotation.x = -1.26 + s * 0.06;
          rightArm.elbowPivot.rotation.x = -0.26;
        } else {
          leftArm.shoulderPivot.rotation.x = -s * 0.85;
          rightArm.shoulderPivot.rotation.x = s * 0.85;
          leftArm.elbowPivot.rotation.x = -1.25;
          rightArm.elbowPivot.rotation.x = -1.25;
        }
      } else if (state === 'shamble') {
        const s = Math.sin(p);
        const c = Math.cos(p);
        const sprinter = zombieType === 'sprinter';
        const titan = zombieType === 'titan';
        if (sprinter) {
          pelvis.position.y = 0.82 + Math.abs(c) * 0.095;
          pelvis.rotation.set(0, s * 0.24, 0);
          torsoGroup.rotation.set(0.42, -s * 0.22, 0);
          headGroup.rotation.set(-0.34, 0, 0);
          leftLeg.hipPivot.rotation.x = s * 0.92;
          rightLeg.hipPivot.rotation.x = -s * 0.92;
          leftLeg.kneePivot.rotation.x = Math.max(0.1, -s * 1.05 + 0.28);
          rightLeg.kneePivot.rotation.x = Math.max(0.1, s * 1.05 + 0.28);
          leftArm.shoulderPivot.rotation.x = -1.05 - s * 0.42;
          rightArm.shoulderPivot.rotation.x = -1.05 + s * 0.42;
          leftArm.elbowPivot.rotation.x = -0.78;
          rightArm.elbowPivot.rotation.x = -0.78;
        } else if (titan) {
          // Heavy lumbering bloated zombie waddle carrying the giant concrete hammer
          pelvis.position.y = 0.81 + Math.abs(c) * 0.065;
          pelvis.rotation.set(0.04, s * 0.14, s * 0.065);
          torsoGroup.rotation.set(0.22 + Math.abs(c) * 0.05, -s * 0.18, -s * 0.14);
          headGroup.rotation.set(-0.12, s * 0.09, 0);
          leftLeg.hipPivot.rotation.x = s * 0.50;
          rightLeg.hipPivot.rotation.x = -s * 0.50;
          leftLeg.kneePivot.rotation.x = Math.max(0.10, -s * 0.55 + 0.18);
          rightLeg.kneePivot.rotation.x = Math.max(0.10, s * 0.55 + 0.18);
          leftArm.shoulderPivot.rotation.x = -0.95 - s * 0.25;
          rightArm.shoulderPivot.rotation.x = -0.65 + s * 0.14;
          leftArm.elbowPivot.rotation.x = -0.45;
          rightArm.elbowPivot.rotation.x = -0.35;
        } else {
          // Asymmetric shambling limp!
          pelvis.position.y = 0.83 + Math.abs(c) * 0.055;
          pelvis.rotation.y = s * 0.18 + 0.08;
          pelvis.rotation.z = Math.sin(p * 0.5) * 0.09;
          torsoGroup.rotation.x = 0.24 + Math.sin(p) * 0.05;
          torsoGroup.rotation.z = -Math.sin(p * 0.5) * 0.12;
          headGroup.rotation.z = 0.16 * Math.sin(p * 0.65);
          headGroup.rotation.x = -0.10;

          leftLeg.hipPivot.rotation.x = s * 0.62;
          leftLeg.kneePivot.rotation.x = Math.max(0.08, -s * 0.65 + 0.2);
          // Dragging right leg with stiffer knee
          rightLeg.hipPivot.rotation.x = -s * 0.38 - 0.1;
          rightLeg.kneePivot.rotation.x = 0.14;

          leftArm.shoulderPivot.rotation.x = -1.35 + Math.sin(p * 0.85) * 0.22;
          rightArm.shoulderPivot.rotation.x = -1.18 - Math.sin(p * 0.85) * 0.22;
          leftArm.elbowPivot.rotation.x = -0.35;
          rightArm.elbowPivot.rotation.x = -0.48;
        }
      } else if (state === 'stunned') {
        torsoGroup.rotation.z = Math.sin(p * 5) * 0.24;
        headGroup.rotation.x = -0.22;
        leftArm.elbowPivot.rotation.x = -0.9;
        rightArm.elbowPivot.rotation.x = -0.9;
      }

      // Titan Boss 4-phase telegraphed giant hammer swing (windup -> fast slam -> impact hold -> heavy recover)
      if (hammerSwingTimer > 0) {
        const u = Math.max(0, Math.min(1, 1 - hammerSwingTimer / hammerSwingDur));
        if (u < 0.52) {
          const t = u / 0.52;
          const st = t * t * (3 - 2 * t);
          rightArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.65, -2.65, st);
          rightArm.elbowPivot.rotation.x = THREE.MathUtils.lerp(-0.35, -0.45, st);
          leftArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.85, -2.15, st);
          leftArm.shoulderPivot.rotation.z = THREE.MathUtils.lerp(0, 0.32, st);
          leftArm.elbowPivot.rotation.x = THREE.MathUtils.lerp(-0.45, -0.52, st);
          torsoGroup.rotation.set(
            THREE.MathUtils.lerp(0.22, -0.24, st),
            THREE.MathUtils.lerp(0, -0.28, st),
            0
          );
          headGroup.rotation.x = THREE.MathUtils.lerp(-0.10, -0.28, st);
          pelvis.position.y = THREE.MathUtils.lerp(0.81, 0.90, st);
          pelvis.rotation.x = THREE.MathUtils.lerp(0.04, -0.02, st);
        } else if (u < 0.64) {
          const t = (u - 0.52) / 0.12;
          const q = t * t;
          rightArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-2.65, -0.58, q);
          rightArm.elbowPivot.rotation.x = THREE.MathUtils.lerp(-0.45, -0.14, q);
          leftArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-2.15, -0.35, q);
          leftArm.shoulderPivot.rotation.z = THREE.MathUtils.lerp(0.32, 0.10, q);
          leftArm.elbowPivot.rotation.x = THREE.MathUtils.lerp(-0.52, -0.35, q);
          torsoGroup.rotation.set(
            THREE.MathUtils.lerp(-0.24, 0.54, q),
            THREE.MathUtils.lerp(-0.28, 0.26, q),
            0
          );
          headGroup.rotation.x = THREE.MathUtils.lerp(-0.28, 0.16, q);
          pelvis.position.y = THREE.MathUtils.lerp(0.90, 0.68, q);
          pelvis.rotation.x = THREE.MathUtils.lerp(-0.02, 0.08, q);
        } else if (u < 0.76) {
          // Impact hold — hammer buried in cracked street!
          rightArm.shoulderPivot.rotation.x = -0.58;
          rightArm.elbowPivot.rotation.x = -0.14;
          leftArm.shoulderPivot.rotation.x = -0.35;
          leftArm.shoulderPivot.rotation.z = 0.10;
          leftArm.elbowPivot.rotation.x = -0.35;
          torsoGroup.rotation.set(0.54, 0.26, 0);
          headGroup.rotation.x = 0.16;
          pelvis.position.y = 0.68;
          pelvis.rotation.x = 0.08;
        } else {
          const t = (u - 0.76) / 0.24;
          const st = t * t * (3 - 2 * t);
          rightArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.58, -0.65, st);
          rightArm.elbowPivot.rotation.x = THREE.MathUtils.lerp(-0.14, -0.35, st);
          leftArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.35, -0.85, st);
          leftArm.shoulderPivot.rotation.z = THREE.MathUtils.lerp(0.10, 0, st);
          leftArm.elbowPivot.rotation.x = THREE.MathUtils.lerp(-0.35, -0.45, st);
          torsoGroup.rotation.set(
            THREE.MathUtils.lerp(0.54, 0.22, st),
            THREE.MathUtils.lerp(0.26, 0, st),
            0
          );
          headGroup.rotation.x = THREE.MathUtils.lerp(0.16, -0.10, st);
          pelvis.position.y = THREE.MathUtils.lerp(0.68, 0.81, st);
          pelvis.rotation.x = THREE.MathUtils.lerp(0.08, 0.04, st);
        }
      } else if (slamTimer > 0 && !isTitan) {
        const u = 1 - slamTimer / 0.52;
        if (u < 0.35) {
          const t = u / 0.35;
          leftArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-1.1, -2.85, t);
          rightArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-1.1, -2.85, t);
          leftArm.elbowPivot.rotation.x = -0.22;
          rightArm.elbowPivot.rotation.x = -0.22;
          torsoGroup.rotation.x = THREE.MathUtils.lerp(0.22, -0.26, t);
          pelvis.position.y = THREE.MathUtils.lerp(0.84, 0.94, t);
        } else if (u < 0.62) {
          const t = (u - 0.35) / 0.27;
          leftArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-2.85, -0.65, t);
          rightArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-2.85, -0.65, t);
          leftArm.elbowPivot.rotation.x = -0.32;
          rightArm.elbowPivot.rotation.x = -0.32;
          torsoGroup.rotation.x = THREE.MathUtils.lerp(-0.26, 0.48, t);
          pelvis.position.y = THREE.MathUtils.lerp(0.94, 0.72, t);
        } else {
          const t = (u - 0.62) / 0.38;
          leftArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.65, -1.15, t);
          rightArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(-0.65, -1.15, t);
          torsoGroup.rotation.x = THREE.MathUtils.lerp(0.48, 0.24, t);
          pelvis.position.y = THREE.MathUtils.lerp(0.72, 0.82, t);
        }
      }

      if (alertGroup.visible) {
        alertGroup.rotation.y += dt * 3.2;
        alertGroup.position.y = 1.56 + Math.sin(p * 1.4) * 0.06;
      }
      if (auraDisc && auraDisc.visible) {
        auraDisc.material.opacity = isTitan
          ? 0.62 + 0.22 * Math.sin(p * 1.1)
          : 0.48 + 0.18 * Math.sin(p * 0.9);
      }
      if (healHalo && healHalo.visible) {
        healHalo.material.opacity = 0.42 + 0.22 * Math.sin(p * 1.1);
        const hs = 0.96 + 0.08 * Math.sin(p * 1.1);
        healHalo.scale.set(hs, hs, 1);
      }
      if (rankGroup && rankGroup.visible) {
        rankGroup.rotation.y += dt * (isLastStand ? 3.4 : 1.8);
        rankGroup.position.y = 1.68 + Math.sin(p * 1.2) * 0.05;
      }
      if (rankDisc && rankDisc.visible) {
        rankDisc.material.opacity = isLastStand
          ? 0.56 + 0.28 * Math.sin(p * 3.8)
          : 0.42 + 0.20 * Math.sin(p * 1.3);
      }
      if (isLastStand && minigunBarrelPivot && wMinigun && wMinigun.visible) {
        minigunBarrelPivot.rotation.z += dt * 28.0;
      }
      if (muzzleFlashTimer > 0) {
        muzzleFlashTimer = Math.max(0, muzzleFlashTimer - dt);
        const ms = 0.82 + (muzzleFlashTimer / 0.068) * 0.55;
        if (muzzleFlashTimer > 0) {
          if (isLastStand && muzzleFlashMesh) {
            muzzleFlashMesh.visible = true;
            muzzleFlashMesh.scale.set(ms, ms, ms * 1.55);
          } else if (weaponFlashMeshes.length > 0) {
            const idx = Math.max(0, Math.min(weaponFlashMeshes.length - 1, guardLevel - 1));
            const fm = weaponFlashMeshes[idx];
            if (fm) {
              fm.visible = true;
              fm.scale.set(ms, ms, ms * 1.6);
            }
          }
        } else {
          if (muzzleFlashMesh) muzzleFlashMesh.visible = false;
          weaponFlashMeshes.forEach((m) => { m.visible = false; });
        }
      }
    },
  };
}
