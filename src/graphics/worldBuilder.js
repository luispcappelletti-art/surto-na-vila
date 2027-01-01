import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createSkyDome, createWaterMaterial, MiniatureGradeShader } from './shaders.js';
import {
  buildHouse,
  buildBarracks,
  buildSoccerPitch,
  buildFountain,
  buildClockTower,
  buildTree,
  buildStreetLamp,
  buildCar,
  buildMarketStall,
  buildBench,
  buildBridge,
  buildHarborBoat,
  buildBush,
  buildFence,
  buildBollard,
} from './props.js';

// Synthesize an HDR-style virtual sky & bounce-light room per level mood
// and prefilter via PMREMGenerator so cars, wet asphalt, windows, and metals show crisp IBL reflections!
function createMoodEnvironment(renderer, mood) {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    const skyMat = new THREE.MeshBasicMaterial({ color: mood.skyMid, side: THREE.BackSide });
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), skyMat));

    // Upper sky cap
    const topLight = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(mood.skyTop).multiplyScalar(1.3), side: THREE.DoubleSide })
    );
    topLight.rotation.x = Math.PI / 2;
    topLight.position.y = 10;
    envScene.add(topLight);

    // Warm/cool ground bounce card
    const groundCard = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(mood.hemiGround).multiplyScalar(0.9), side: THREE.DoubleSide })
    );
    groundCard.rotation.x = -Math.PI / 2;
    groundCard.position.y = -8;
    envScene.add(groundCard);

    // Primary sun/moon highlight card
    const sunCard = new THREE.Mesh(
      new THREE.CircleGeometry(3.5, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(mood.sunColor).multiplyScalar(mood.isNight ? 2.4 : 4.2), side: THREE.DoubleSide })
    );
    const sd = new THREE.Vector3(...mood.sunDir).normalize();
    sunCard.position.copy(sd).multiplyScalar(14);
    sunCard.lookAt(0, 0, 0);
    envScene.add(sunCard);

    // Warm amber lantern reflection strip for twilight/night wet roads & car clearcoat!
    if (mood.isNight) {
      for (const [lx, lz, col] of [
        [-10, 8, '#ffbe66'],
        [10, -8, '#7ce2ff'],
        [0, 12, '#ffab48'],
      ]) {
        const panel = new THREE.Mesh(
          new THREE.PlaneGeometry(4, 3),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(2.6), side: THREE.DoubleSide })
        );
        panel.position.set(lx, 2.5, lz);
        panel.lookAt(0, 0, 0);
        envScene.add(panel);
      }
    }

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt;
  } catch (err) {
    console.warn('PMREM environment unavailable:', err);
    return null;
  }
}

export function createRendererPipeline(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  let composer = null;
  let bloomPass = null;
  let gradePass = null;
  let activeScene = null;
  let activeCamera = null;
  let bloomEnabled = true;

  function setupComposer(scene, camera) {
    activeScene = scene;
    activeCamera = camera;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);

    const buildChain = (useMSAA) => {
      let rt = null;
      if (useMSAA && renderer.capabilities.isWebGL2) {
        rt = new THREE.WebGLRenderTarget(w, h, {
          type: THREE.HalfFloatType,
          samples: 4,
        });
      }
      const c = rt ? new EffectComposer(renderer, rt) : new EffectComposer(renderer);
      c.addPass(new RenderPass(scene, camera));
      const bp = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
        0.32,
        0.48,
        0.84
      );
      c.addPass(bp);
      const gp = new ShaderPass(MiniatureGradeShader);
      gp.uniforms.uWarmth.value = scene.userData.isNight ? 0.015 : 0.032;
      c.addPass(gp);
      c.addPass(new OutputPass());
      return { c, bp, gp };
    };

    try {
      const res = buildChain(true);
      composer = res.c;
      bloomPass = res.bp;
      gradePass = res.gp;
    } catch (err) {
      console.warn('4x MSAA composer unavailable, falling back to standard composer:', err);
      try {
        const res = buildChain(false);
        composer = res.c;
        bloomPass = res.bp;
        gradePass = res.gp;
      } catch (err2) {
        console.warn('EffectComposer unavailable, direct render fallback:', err2);
        composer = null;
      }
    }
  }

  function setSize(w, h) {
    renderer.setSize(w, h);
    if (composer) {
      composer.setSize(w, h);
      if (bloomPass) {
        bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      }
    }
  }

  function setQuality(ultra) {
    bloomEnabled = ultra;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ultra ? 2 : 1.5));
    setSize(window.innerWidth, window.innerHeight);
  }

  function renderFrame() {
    if (bloomEnabled && composer && activeScene && activeCamera) {
      composer.render();
    } else if (activeScene && activeCamera) {
      renderer.render(activeScene, activeCamera);
    }
  }

  return { renderer, setupComposer, setSize, setQuality, renderFrame };
}

export function buildLevelWorld(level, textures, ultra = true, renderer = null) {
  const scene = new THREE.Scene();
  const mood = level.mood;
  const isNight = mood.isNight;
  scene.userData.isNight = isNight;

  // Apply prefiltered HDR IBL environment map
  let envRT = null;
  if (renderer) {
    envRT = createMoodEnvironment(renderer, mood);
    if (envRT) {
      scene.environment = envRT.texture;
      scene.environmentIntensity = isNight ? 0.95 : 0.72;
    }
  }

  const baseFogColor = new THREE.Color(mood.fogColor);
  scene.fog = new THREE.FogExp2(baseFogColor.getHex(), mood.fogDensity);

  const sky = createSkyDome(mood);
  scene.add(sky.mesh);

  const hemi = new THREE.HemisphereLight(mood.hemiSky, mood.hemiGround, mood.hemiIntensity);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(mood.sunColor, mood.sunIntensity);
  const sunDist = Math.max(32, Math.max(level.width, level.depth) * 1.02);
  keyLight.position.set(mood.sunDir[0] * sunDist, mood.sunDir[1] * sunDist, mood.sunDir[2] * sunDist);
  keyLight.castShadow = true;
  const mapRes = ultra ? 2048 : 1024;
  keyLight.shadow.mapSize.set(mapRes, mapRes);
  const halfSpan = Math.max(level.width, level.depth) * 0.68;
  keyLight.shadow.camera.left = -halfSpan;
  keyLight.shadow.camera.right = halfSpan;
  keyLight.shadow.camera.top = halfSpan;
  keyLight.shadow.camera.bottom = -halfSpan;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 140;
  keyLight.shadow.bias = -0.00045;
  keyLight.shadow.normalBias = 0.032;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(mood.rimColor, mood.rimIntensity);
  rimLight.position.set(-mood.sunDir[0] * 24, 14, -mood.sunDir[2] * 24);
  scene.add(rimLight);

  if (mood.accentLights) {
    for (const al of mood.accentLights) {
      const pl = new THREE.PointLight(al.color, al.intensity, al.distance, 1.45);
      pl.position.set(al.x, al.y, al.z);
      scene.add(pl);
    }
  }

  const waterMat = createWaterMaterial(mood);

  const animContext = {
    isNight,
    swayItems: [],
    bobItems: [],
    clockHands: [],
    smokeAnchors: [],
    fountainAnchors: [],
    sirenBeacons: [],
    beaconBeam: null,
  };

  // --- Sculpted Diorama Island Slab ---
  const W = level.width;
  const D = level.depth;
  const slabH = 3.2;

  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.soilCliff,
    normalMap: textures.soilCliffNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.94,
    metalness: 0.02,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    normalMap: textures.grassNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
    metalness: 0.02,
    color: mood.grassTint || '#ffffff',
  });
  const bottomMat = new THREE.MeshStandardMaterial({ color: '#1b1819', roughness: 0.98 });

  const slabGeo = new THREE.BoxGeometry(W, slabH, D);
  const slabMesh = new THREE.Mesh(slabGeo, [sideMat, sideMat, grassMat, bottomMat, sideMat, sideMat]);
  slabMesh.position.y = -slabH * 0.5;
  slabMesh.receiveShadow = true;
  scene.add(slabMesh);

  // Subtle decorative stone skirt under the floating island
  const basePlate = new THREE.Mesh(
    new THREE.BoxGeometry(W - 1.2, 0.7, D - 1.2),
    new THREE.MeshStandardMaterial({ color: '#26242a', roughness: 0.96 })
  );
  basePlate.position.y = -slabH - 0.35;
  scene.add(basePlate);

  // Subtle floating clouds below the horizon for extra diorama depth
  if (!isNight) {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: mood.cloudColor || '#fff2dc',
      roughness: 1,
      transparent: true,
      opacity: 0.62,
    });
    const baseR = Math.max(26, Math.max(W, D) * 0.78);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const dist = baseR + (i % 3) * 8;
      const cg = new THREE.Group();
      for (let j = 0; j < 3; j++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2 + j * 0.5, 1), cloudMat);
        puff.position.set((j - 1) * 2.4, (j === 1 ? 0.5 : 0), 0);
        puff.scale.y = 0.48;
        cg.add(puff);
      }
      cg.position.set(Math.cos(a) * dist, -4.5 + (i % 2) * 3.5, Math.sin(a) * dist);
      cg.rotation.y = a;
      scene.add(cg);
    }
  }

  // --- Walkable Surfaces: Roads, Sidewalks, Plazas, Crosswalks ---
  const roadTexData = level.wetRoads ? textures.asphaltWet : textures.asphaltDry;
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTexData.map,
    normalMap: roadTexData.normalMap,
    normalScale: new THREE.Vector2(level.wetRoads ? 0.7 : 0.95, level.wetRoads ? 0.7 : 0.95),
    roughnessMap: roadTexData.roughnessMap,
    roughness: level.wetRoads ? 0.72 : 0.92,
    metalness: level.wetRoads ? 0.25 : 0.04,
  });

  for (const r of level.roads || []) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.05, r.d), roadMat);
    mesh.position.set(r.x, 0.012, r.z);
    mesh.receiveShadow = true;
    scene.add(mesh);

    if (r.dashes) {
      const dashMat = new THREE.MeshStandardMaterial({ color: '#e8bd4c', roughness: 0.72 });
      if (r.w >= r.d) {
        const count = Math.floor(r.w / 2.2);
        for (let i = 0; i < count; i++) {
          const dMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.14), dashMat);
          dMesh.rotation.x = -Math.PI / 2;
          dMesh.position.set(r.x - r.w * 0.42 + (r.w * 0.84 * i) / Math.max(1, count - 1), 0.042, r.z);
          dMesh.receiveShadow = true;
          scene.add(dMesh);
        }
      } else {
        const count = Math.floor(r.d / 2.2);
        for (let i = 0; i < count; i++) {
          const dMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.95), dashMat);
          dMesh.rotation.x = -Math.PI / 2;
          dMesh.position.set(r.x, 0.042, r.z - r.d * 0.42 + (r.d * 0.84 * i) / Math.max(1, count - 1));
          dMesh.receiveShadow = true;
          scene.add(dMesh);
        }
      }
    }
  }

  const stripeMat = new THREE.MeshStandardMaterial({ color: '#f0ece1', roughness: 0.78 });
  for (const cw of level.crosswalks || []) {
    const num = 5;
    for (let i = 0; i < num; i++) {
      const off = -cw.span * 0.42 + (cw.span * 0.84 * i) / (num - 1);
      const s = new THREE.Mesh(
        new THREE.PlaneGeometry(cw.dir === 'x' ? 0.36 : 1.15, cw.dir === 'x' ? 1.15 : 0.36),
        stripeMat
      );
      s.rotation.x = -Math.PI / 2;
      s.position.set(cw.x + (cw.dir === 'x' ? off : 0), 0.044, cw.z + (cw.dir === 'z' ? off : 0));
      s.receiveShadow = true;
      scene.add(s);
    }
  }

  // Cobblestone plazas with crisp Sobel normalMap & polished-stone roughnessMap
  const cobbleData = level.coolCobble ? textures.cobbleCool : textures.cobbleWarm;
  const plazaMat = new THREE.MeshStandardMaterial({
    map: cobbleData.map,
    normalMap: cobbleData.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: cobbleData.roughnessMap,
    roughness: 0.85,
    metalness: 0.08,
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: '#b8aea0', roughness: 0.86 });

  for (const pl of level.plazas || []) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(pl.w + 0.24, 0.06, pl.d + 0.24), curbMat);
    curb.position.set(pl.x, 0.015, pl.z);
    curb.receiveShadow = true;
    scene.add(curb);

    const tile = new THREE.Mesh(new THREE.BoxGeometry(pl.w, 0.07, pl.d), plazaMat);
    tile.position.set(pl.x, 0.02, pl.z);
    tile.receiveShadow = true;
    scene.add(tile);
  }

  // --- Water Canals (Harbor level!) ---
  for (const wt of level.waters || []) {
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#6e7b8a',
      normalMap: textures.cobbleCool.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.84,
    });
    const wallW = 0.44;
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(wallW, 0.36, wt.d + 0.35), wallMat);
    westWall.position.set(wt.x - wt.w * 0.5 - wallW * 0.42, 0.04, wt.z);
    westWall.receiveShadow = true;
    westWall.castShadow = true;
    scene.add(westWall);

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(wallW, 0.36, wt.d + 0.35), wallMat);
    eastWall.position.set(wt.x + wt.w * 0.5 + wallW * 0.42, 0.04, wt.z);
    eastWall.receiveShadow = true;
    eastWall.castShadow = true;
    scene.add(eastWall);

    // Iron mooring bollards along harbor quay edges (skipping bridge decks)
    for (let bz = -wt.d * 0.44; bz <= wt.d * 0.44; bz += 4.2) {
      const onBridge = (level.bridges || []).some((br) => Math.abs(bz - br.z) < br.d * 0.5 + 0.8);
      if (onBridge) continue;
      for (const side of [-1, 1]) {
        const bol = buildBollard();
        bol.position.set(wt.x + side * (wt.w * 0.5 + 0.19), 0.18, bz);
        scene.add(bol);
      }
    }

    const bed = new THREE.Mesh(
      new THREE.PlaneGeometry(wt.w, wt.d),
      new THREE.MeshBasicMaterial({ color: '#051a2b' })
    );
    bed.rotation.x = -Math.PI / 2;
    bed.position.set(wt.x, 0.015, wt.z);
    scene.add(bed);

    const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(wt.w, wt.d, 28, 40), waterMat);
    waterPlane.rotation.x = -Math.PI / 2;
    waterPlane.position.set(wt.x, 0.11, wt.z);
    scene.add(waterPlane);
  }

  // --- Soccer Pitch ("Campinho") ---
  if (level.soccerPitch) {
    const sp = level.soccerPitch;
    const pitch = buildSoccerPitch(sp.w, sp.d, textures, animContext);
    pitch.position.set(sp.x, 0, sp.z);
    if (sp.rotY) pitch.rotation.y = sp.rotY;
    scene.add(pitch);
  }

  // --- Bridges ---
  for (const br of level.bridges || []) {
    const bridge = buildBridge(br.w, br.d, textures, animContext);
    bridge.position.set(br.x, 0.1, br.z);
    if (br.rotY) bridge.rotation.y = br.rotY;
    scene.add(bridge);
  }

  // --- Destructible City Props Registry ---
  const destructibles = [];
  const collapsing = [];
  let lastWorldTime = null;

  function makeBoxAabb(x, z, hw, hd) {
    return { x1: x - hw, x2: x + hw, z1: z - hd, z2: z + hd };
  }

  function registerDestructible(item) {
    destructibles.push({
      ...item,
      hp: item.maxHp,
      destroyed: false,
      hitShake: 0,
      baseY: item.mesh.position.y,
      baseRotX: item.mesh.rotation.x,
      baseRotZ: item.mesh.rotation.z,
    });
  }

  function isDescendantOf(obj, root) {
    let cur = obj;
    while (cur) {
      if (cur === root) return true;
      cur = cur.parent;
    }
    return false;
  }

  const impactCraters = [];

  function addRadialCracks(group, radius, count = 6, color = '#1f1b1a') {
    const crackMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, depthWrite: false });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const len = radius * (0.65 + Math.random() * 0.55);
      const spoke = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.08 + Math.random() * 0.05), crackMat);
      spoke.rotation.x = -Math.PI / 2;
      spoke.rotation.z = -a;
      spoke.position.set(Math.cos(a) * (len * 0.46), 0.028, Math.sin(a) * (len * 0.46));
      group.add(spoke);
    }
  }

  function spawnImpactCrater(x, z) {
    if (impactCraters.length >= 14) {
      const old = impactCraters.shift();
      scene.remove(old);
    }
    const group = new THREE.Group();
    group.position.set(x, 0.064, z);

    const scorch = new THREE.Mesh(
      new THREE.CircleGeometry(1.05, 12),
      new THREE.MeshBasicMaterial({ color: '#24201e', transparent: true, opacity: 0.68, depthWrite: false })
    );
    scorch.rotation.x = -Math.PI / 2;
    scorch.position.y = 0.015;
    group.add(scorch);

    addRadialCracks(group, 1.45, 6, '#181412');

    const chipMat = new THREE.MeshStandardMaterial({ color: '#5c5854', roughness: 0.94 });
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = 0.45 + Math.random() * 0.65;
      const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + Math.random() * 0.08, 0), chipMat);
      chip.position.set(Math.cos(a) * dist, 0.06, Math.sin(a) * dist);
      chip.rotation.set(Math.random(), Math.random(), Math.random());
      chip.castShadow = true;
      group.add(chip);
    }

    scene.add(group);
    impactCraters.push(group);
  }

  function spawnRubblePile(item) {
    const group = new THREE.Group();
    group.position.set(item.x, 0.062, item.z);

    const w = item.w || (item.isBig ? 3.2 : 1.5);
    const d = item.d || (item.isBig ? 3.2 : 1.5);
    const radius = item.isBig ? Math.max(w, d) * 0.58 : 1.05;
    const crater = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 14),
      new THREE.MeshStandardMaterial({
        color: '#2c2725',
        roughness: 0.98,
        metalness: 0.02,
      })
    );
    crater.rotation.x = -Math.PI / 2;
    crater.position.y = 0.024;
    crater.receiveShadow = true;
    group.add(crater);

    addRadialCracks(group, radius * 1.15, item.isBig ? 8 : 5, '#1a1615');

    const wallMat = new THREE.MeshStandardMaterial({ color: item.wallColor || '#cfc2b0', roughness: 0.92 });
    const roofMat = new THREE.MeshStandardMaterial({
      color: item.roofColor || '#9e4736',
      map: item.isBig ? (textures.roofTiles?.map || null) : null,
      roughness: 0.88,
    });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#5c5856', roughness: 0.94 });
    const timberMat = new THREE.MeshStandardMaterial({ color: '#4f3522', roughness: 0.95 });

    if (item.isBig) {
      // 3-4 jagged broken foundation wall stubs along outer footprint (walkable ruin silhouette!)
      const stubCount = 3 + (Math.random() > 0.45 ? 1 : 0);
      const corners = [
        [-w * 0.36, -d * 0.34, 0],
        [w * 0.36, -d * 0.34, Math.PI * 0.5],
        [-w * 0.34, d * 0.34, -Math.PI * 0.5],
        [w * 0.34, d * 0.32, Math.PI],
      ];
      for (let i = 0; i < stubCount; i++) {
        const [cx, cz, ry] = corners[i];
        const sh = 0.32 + Math.random() * 0.46;
        const sw = 0.85 + Math.random() * 0.65;
        const stub = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.24), wallMat);
        stub.position.set(cx, sh * 0.46, cz);
        stub.rotation.y = ry + (Math.random() - 0.5) * 0.25;
        stub.rotation.z = (Math.random() - 0.5) * 0.14;
        stub.castShadow = true;
        stub.receiveShadow = true;
        group.add(stub);

        // Stepped ragged top bricks
        const capBrick = new THREE.Mesh(new THREE.BoxGeometry(sw * 0.48, 0.16, 0.25), stoneMat);
        capBrick.position.set(cx + (Math.random() - 0.5) * 0.2, sh * 0.94, cz);
        capBrick.rotation.z = (Math.random() - 0.5) * 0.28;
        group.add(capBrick);
      }

      // Collapsed tilted roof slab across one side of the rubble heap
      const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.13, d * 0.54), roofMat);
      roofSlab.position.set((Math.random() - 0.5) * 0.4, 0.28, (Math.random() - 0.5) * 0.4);
      roofSlab.rotation.set(0.36 * (Math.random() > 0.5 ? 1 : -1), Math.random() * Math.PI, 0.32);
      roofSlab.castShadow = true;
      roofSlab.receiveShadow = true;
      group.add(roofSlab);

      // 4 splintered dark timber beams jutting out at varied angles
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.random() * 0.6;
        const beam = new THREE.Mesh(new THREE.BoxGeometry(1.3 + Math.random() * 0.8, 0.09, 0.10), timberMat);
        beam.position.set(Math.cos(a) * radius * 0.28, 0.20 + Math.random() * 0.22, Math.sin(a) * radius * 0.28);
        beam.rotation.set((Math.random() - 0.5) * 0.55, a, (Math.random() - 0.5) * 0.65);
        beam.castShadow = true;
        group.add(beam);
      }

      // 14 stacked masonry blocks & concrete slabs piled higher near the center
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.5;
        const dist = (0.08 + Math.random() * 0.72) * radius;
        const cw = 0.28 + Math.random() * 0.42;
        const ch = 0.12 + Math.random() * 0.22;
        const cd = 0.26 + Math.random() * 0.38;
        const mat = i % 3 === 0 ? wallMat : i % 3 === 1 ? roofMat : stoneMat;
        const chunk = new THREE.Mesh(
          i % 5 === 0 ? new THREE.DodecahedronGeometry(cw * 0.48, 0) : new THREE.BoxGeometry(cw, ch, cd),
          mat
        );
        const centerLift = Math.max(0, 1 - dist / radius) * 0.22;
        chunk.position.set(Math.cos(a) * dist, ch * 0.45 + centerLift, Math.sin(a) * dist);
        chunk.rotation.set((Math.random() - 0.5) * 0.8, Math.random() * Math.PI, (Math.random() - 0.5) * 0.8);
        chunk.castShadow = true;
        chunk.receiveShadow = true;
        group.add(chunk);
      }

      // 2 glowing smoldering ember patches
      const emberMat = new THREE.MeshStandardMaterial({
        color: '#ff9640',
        emissive: new THREE.Color('#ff6a28'),
        emissiveIntensity: 2.0,
        roughness: 0.4,
      });
      for (let i = 0; i < 2; i++) {
        const em = new THREE.Mesh(new THREE.CircleGeometry(0.28 + Math.random() * 0.18, 8), emberMat);
        em.rotation.x = -Math.PI / 2;
        em.position.set((i === 0 ? -0.45 : 0.42), 0.11, (i === 0 ? 0.32 : -0.35));
        group.add(em);
      }

      // 2 persistent smoke anchors on ruined buildings/landmarks
      for (const [sx, sz] of [[-0.45, 0.32], [0.42, -0.35]]) {
        const smokeAnc = new THREE.Object3D();
        smokeAnc.position.set(sx, 0.58, sz);
        group.add(smokeAnc);
        animContext.smokeAnchors.push(smokeAnc);
      }
    } else {
      // Smaller smashed destructibles (cars, stalls, trees, lamps, benches, fences)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.random() * 0.5;
        const dist = (0.14 + Math.random() * 0.68) * radius;
        const cw = 0.18 + Math.random() * 0.22;
        const ch = 0.08 + Math.random() * 0.12;
        const cd = 0.16 + Math.random() * 0.20;
        const mat = i % 3 === 0 ? wallMat : i % 3 === 1 ? roofMat : stoneMat;
        const chunk = new THREE.Mesh(
          i % 4 === 0 ? new THREE.DodecahedronGeometry(cw * 0.52, 0) : new THREE.BoxGeometry(cw, ch, cd),
          mat
        );
        chunk.position.set(Math.cos(a) * dist, ch * 0.48, Math.sin(a) * dist);
        chunk.rotation.set((Math.random() - 0.5) * 0.9, Math.random() * Math.PI, (Math.random() - 0.5) * 0.9);
        chunk.castShadow = true;
        chunk.receiveShadow = true;
        group.add(chunk);
      }
      if (item.kind === 'car') {
        const smokeAnc = new THREE.Object3D();
        smokeAnc.position.set(0, 0.35, 0);
        group.add(smokeAnc);
        animContext.smokeAnchors.push(smokeAnc);
      }
    }

    scene.add(group);
  }

  function damageStructure(item, dmg = 1) {
    if (!item || item.destroyed) {
      return { hit: false, destroyed: false, isBig: false };
    }
    item.hp -= dmg;
    if (item.setHpUI) {
      item.setHpUI(item.hp, item.maxHp);
    }
    if (item.hp > 0) {
      item.hitShake = 0.45;
      return {
        hit: true,
        destroyed: false,
        isBig: item.isBig,
        x: item.x,
        z: item.z,
        wallColor: item.wallColor,
        roofColor: item.roofColor,
      };
    }

    item.destroyed = true;
    item.hitShake = 0;

    // Remove smoke/fountain emitters & siren beacons owned by the destroyed landmark
    animContext.smokeAnchors = animContext.smokeAnchors.filter((anc) => !isDescendantOf(anc, item.mesh));
    if (item.kind === 'fountain') {
      animContext.fountainAnchors = animContext.fountainAnchors.filter((anc) => !isDescendantOf(anc, item.mesh));
    }
    if (item.kind === 'clockTower' && animContext.beaconBeam) {
      animContext.beaconBeam.visible = false;
    }
    if (item.kind === 'barracks') {
      animContext.sirenBeacons = animContext.sirenBeacons.filter((sb) => sb.group !== item.mesh);
    }

    spawnRubblePile(item);
    collapsing.push({
      item,
      timer: 0,
      dur: item.isBig ? 0.36 : 0.26,
      tiltDir: (Math.random() > 0.5 ? 1 : -1) * (item.isBig ? 0.48 : 0.68),
      dropDist: (item.h || 1.8) * 1.15 + 0.55,
    });

    return {
      hit: true,
      destroyed: true,
      isBig: item.isBig,
      x: item.x,
      z: item.z,
      aabb: item.aabb,
      wallColor: item.wallColor,
      roofColor: item.roofColor,
    };
  }

  // --- Houses / Commercial Buildings / Quartéis (Barracks) ---
  (level.buildings || []).forEach((b, idx) => {
    const isBarracks = !!b.isBarracks;
    const house = isBarracks
      ? buildBarracks({ ...b, seed: idx + 1 }, textures, animContext)
      : buildHouse({ ...b, seed: idx + 1 }, textures, animContext);
    house.position.set(b.x, 0, b.z);
    if (b.rotY) house.rotation.y = b.rotY;
    scene.add(house);
    const rot = Math.abs(Math.sin(b.rotY || 0)) > 0.5;
    const hw = (rot ? b.d : b.w) * 0.5 + 0.25;
    const hd = (rot ? b.w : b.d) * 0.5 + 0.25;
    if (isBarracks) {
      const spawnDist = b.d * 0.5 + 1.35;
      const spawnX = b.x + Math.sin(b.rotY || 0) * spawnDist;
      const spawnZ = b.z + Math.cos(b.rotY || 0) * spawnDist;
      registerDestructible({
        kind: 'barracks',
        mesh: house,
        x: b.x,
        z: b.z,
        w: b.w,
        d: b.d,
        h: b.h || 3.2,
        maxHp: 4,
        isBig: true,
        spawnX,
        spawnZ,
        aabb: makeBoxAabb(b.x, b.z, hw, hd),
        wallColor: '#4c5f78',
        roofColor: '#243448',
        setHpUI: house.userData.setBarracksHp,
      });
    } else {
      registerDestructible({
        kind: 'building',
        mesh: house,
        x: b.x,
        z: b.z,
        w: b.w,
        d: b.d,
        h: b.h || 3.0,
        maxHp: 2,
        isBig: true,
        aabb: makeBoxAabb(b.x, b.z, hw, hd),
        wallColor: b.wallColor || '#d8c0a0',
        roofColor: b.roofColor || '#b04832',
      });
    }
  });

  // --- Clock Tower / Landmark ---
  if (level.clockTower) {
    const ct = buildClockTower(textures, animContext);
    ct.position.set(level.clockTower.x, 0, level.clockTower.z);
    scene.add(ct);
    registerDestructible({
      kind: 'clockTower',
      mesh: ct,
      x: level.clockTower.x,
      z: level.clockTower.z,
      w: 3.6,
      d: 3.6,
      h: 6.5,
      maxHp: 3,
      isBig: true,
      aabb: makeBoxAabb(level.clockTower.x, level.clockTower.z, 1.95, 1.95),
      wallColor: '#cfd5dc',
      roofColor: '#9e3e36',
    });
  }

  // --- Plaza Fountain ---
  if (level.fountain) {
    const f = buildFountain(textures, waterMat, animContext);
    f.position.set(level.fountain.x, 0, level.fountain.z);
    scene.add(f);
    registerDestructible({
      kind: 'fountain',
      mesh: f,
      x: level.fountain.x,
      z: level.fountain.z,
      w: 3.2,
      d: 3.2,
      h: 1.9,
      maxHp: 2,
      isBig: true,
      aabb: makeBoxAabb(level.fountain.x, level.fountain.z, 1.9, 1.9),
      wallColor: '#c2c8cc',
      roofColor: '#56cce0',
    });
  }

  // --- Market Stalls ---
  for (const ms of level.stalls || []) {
    const stall = buildMarketStall(ms.color, textures, animContext);
    stall.position.set(ms.x, 0, ms.z);
    if (ms.rotY) stall.rotation.y = ms.rotY;
    scene.add(stall);
    const rot = Math.abs(Math.sin(ms.rotY || 0)) > 0.5;
    registerDestructible({
      kind: 'stall',
      mesh: stall,
      x: ms.x,
      z: ms.z,
      w: 2.0,
      d: 1.1,
      h: 1.8,
      maxHp: 1,
      isBig: false,
      aabb: makeBoxAabb(ms.x, ms.z, rot ? 0.6 : 1.1, rot ? 1.1 : 0.6),
      wallColor: '#9c7248',
      roofColor: ms.color || '#e04f43',
    });
  }

  // --- Cars ---
  for (const carSpec of level.cars || []) {
    const car = buildCar(carSpec.color, carSpec.lightsOn ?? isNight, animContext, textures);
    car.position.set(carSpec.x, 0.03, carSpec.z);
    if (carSpec.rotY) car.rotation.y = carSpec.rotY;
    scene.add(car);
    const rot = Math.abs(Math.sin(carSpec.rotY || 0)) > 0.5;
    registerDestructible({
      kind: 'car',
      mesh: car,
      x: carSpec.x,
      z: carSpec.z,
      w: 1.4,
      d: 2.2,
      h: 1.3,
      maxHp: 1,
      isBig: false,
      aabb: makeBoxAabb(carSpec.x, carSpec.z, rot ? 1.15 : 0.72, rot ? 0.72 : 1.15),
      wallColor: carSpec.color || '#e05643',
      roofColor: '#2c3036',
    });
  }

  // --- Harbor Boats ---
  (level.boats || []).forEach((bt, idx) => {
    const boat = buildHarborBoat(bt.color, animContext, idx + 1, textures);
    boat.position.set(bt.x, 0.15, bt.z);
    if (bt.rotY) boat.rotation.y = bt.rotY;
    scene.add(boat);
  });

  // --- Street Lamps ---
  for (const lp of level.lamps || []) {
    const lamp = buildStreetLamp(lp.color || '#ffcb74', lp.lit ?? true, textures, animContext);
    lamp.position.set(lp.x, 0, lp.z);
    scene.add(lamp);
    registerDestructible({
      kind: 'lamp',
      mesh: lamp,
      x: lp.x,
      z: lp.z,
      h: 2.8,
      maxHp: 1,
      isBig: false,
      aabb: null,
      wallColor: '#363c45',
      roofColor: '#ffe082',
    });
  }

  // --- Trees, Bushes, Benches, Fences ---
  (level.trees || []).forEach((t, idx) => {
    const tree = buildTree(t.style || 'emerald', t.scale || 1, idx + 1, animContext, textures);
    tree.position.set(t.x, 0, t.z);
    scene.add(tree);
    registerDestructible({
      kind: 'tree',
      mesh: tree,
      x: t.x,
      z: t.z,
      h: 3.4,
      maxHp: 1,
      isBig: false,
      aabb: null,
      wallColor: '#69462d',
      roofColor: t.style === 'ipePink' ? '#e87fa8' : t.style === 'ipeGold' ? '#e8be3a' : '#3a8a46',
    });
  });
  for (const b of level.bushes || []) {
    const bush = buildBush(b.color || '#37823a', b.scale || 1, textures);
    bush.position.set(b.x, 0, b.z);
    scene.add(bush);
    registerDestructible({
      kind: 'bush',
      mesh: bush,
      x: b.x,
      z: b.z,
      h: 1.0,
      maxHp: 1,
      isBig: false,
      aabb: null,
      wallColor: '#4c3e2c',
      roofColor: b.color || '#37823a',
    });
  }
  for (const bn of level.benches || []) {
    const bench = buildBench(textures);
    bench.position.set(bn.x, 0, bn.z);
    if (bn.rotY) bench.rotation.y = bn.rotY;
    scene.add(bench);
    registerDestructible({
      kind: 'bench',
      mesh: bench,
      x: bn.x,
      z: bn.z,
      h: 0.9,
      maxHp: 1,
      isBig: false,
      aabb: null,
      wallColor: '#8c5d36',
      roofColor: '#2d3238',
    });
  }
  for (const fn of level.fences || []) {
    const fence = buildFence(fn.len || 3.2);
    fence.position.set(fn.x, 0, fn.z);
    if (fn.rotY) fence.rotation.y = fn.rotY;
    scene.add(fence);
    registerDestructible({
      kind: 'fence',
      mesh: fence,
      x: fn.x,
      z: fn.z,
      h: 1.0,
      maxHp: 1,
      isBig: false,
      aabb: null,
      wallColor: '#8c694a',
      roofColor: '#5c422c',
    });
  }

  const groundPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = 0.05;
  scene.add(groundPlane);

  return {
    scene,
    groundPlane,
    animContext,
    keyLight,
    hemi,
    destructibles,
    damageStructure,
    spawnImpactCrater,
    setQuality(ultraMode) {
      const sz = ultraMode ? 2048 : 1024;
      keyLight.shadow.mapSize.set(sz, sz);
      if (keyLight.shadow.map) {
        keyLight.shadow.map.dispose();
        keyLight.shadow.map = null;
      }
    },
    setInfectionAtmosphere(ratio) {
      const fogTarget = new THREE.Color('#133326');
      scene.fog.color.copy(baseFogColor).lerp(fogTarget, ratio * 0.42);
      hemi.intensity = mood.hemiIntensity * (1 - ratio * 0.08);
    },
    update(time) {
      const dt = lastWorldTime === null ? 0.016 : Math.min(0.08, Math.max(0.001, time - lastWorldTime));
      lastWorldTime = time;

      sky.uniforms.uTime.value = time;
      waterMat.uniforms.uTime.value = time;
      for (const s of animContext.swayItems) {
        const val = Math.sin(time * 1.45 + s.phase) * s.amp;
        if (s.axis === 'y') s.obj.rotation.y = val;
        else s.obj.rotation.z = val;
      }
      for (const b of animContext.bobItems) {
        b.obj.position.y = b.baseY + Math.sin(time * 1.8 + b.phase) * 0.055;
        b.obj.rotation.z = Math.sin(time * 1.2 + b.phase) * 0.04;
      }
      for (const h of animContext.clockHands) {
        h.rotation.z = -time * 0.15;
      }
      if (animContext.beaconBeam) {
        animContext.beaconBeam.rotation.y = time * 0.55;
      }
      for (const sb of animContext.sirenBeacons) {
        sb.pivot.rotation.y = time * 4.8 + sb.phase;
        const flash = Math.sin(time * 9.0 + sb.phase);
        sb.blueMat.emissiveIntensity = flash > 0 ? 2.6 : 0.35;
        sb.redMat.emissiveIntensity = flash <= 0 ? 2.6 : 0.35;
      }

      // Shake damaged structures visibly so player reads cracks/impact
      for (const d of destructibles) {
        if (!d.destroyed && d.hitShake > 0) {
          d.hitShake = Math.max(0, d.hitShake - dt);
          const wobble = Math.sin(time * 52) * (d.hitShake / 0.45) * 0.095;
          d.mesh.rotation.z = d.baseRotZ + wobble;
          d.mesh.rotation.x = d.baseRotX + wobble * 0.55;
          if (d.hitShake === 0) {
            d.mesh.rotation.z = d.baseRotZ;
            d.mesh.rotation.x = d.baseRotX;
          }
        }
      }

      // Animate collapsing buildings & landmarks pancaking/spreading into rubble
      for (let i = collapsing.length - 1; i >= 0; i--) {
        const c = collapsing[i];
        c.timer += dt;
        const u = Math.min(1, c.timer / c.dur);
        const ease = u * u;
        c.item.mesh.scale.set(1 + ease * 0.12, Math.max(0.06, 1 - ease * 0.92), 1 + ease * 0.12);
        c.item.mesh.position.y = c.item.baseY - ease * 0.42;
        c.item.mesh.rotation.z = c.item.baseRotZ + ease * c.tiltDir;
        c.item.mesh.rotation.x = c.item.baseRotX + ease * c.tiltDir * 0.45;
        if (u >= 1) {
          c.item.mesh.visible = false;
          collapsing.splice(i, 1);
        }
      }
    },
  };
}
