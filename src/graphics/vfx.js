import * as THREE from 'three';
import { createShockwaveMaterial } from './shaders.js';

export function createVFXSystem(scene, isNight = false, orbTexture = null, weatherMode = 'sunny', worldSpan = 28) {
  const span = Math.max(26, worldSpan + 4);
  const maxParticles = 340;
  const particleGeo = new THREE.OctahedronGeometry(0.11, 0);
  const particlePool = [];

  for (let i = 0; i < maxParticles; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#62ff66',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(particleGeo, mat);
    mesh.visible = false;
    scene.add(mesh);
    particlePool.push({
      mesh,
      active: false,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      gravity: 0,
      scaleStart: 1,
      scaleEnd: 0.1,
    });
  }

  let cursor = 0;
  function spawnParticle({ x, y, z, vx, vy, vz, life, color, gravity = 0, scaleStart = 1, scaleEnd = 0.1, normalBlend = false }) {
    const p = particlePool[cursor];
    cursor = (cursor + 1) % maxParticles;
    p.active = true;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.gravity = gravity;
    p.scaleStart = scaleStart;
    p.scaleEnd = scaleEnd;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(scaleStart);
    p.mesh.material.color.set(color);
    p.mesh.material.opacity = 1;
    p.mesh.material.blending = normalBlend ? THREE.NormalBlending : THREE.AdditiveBlending;
    p.mesh.visible = true;
  }

  // 3D Physical Tumbling Debris Pool (bouncing masonry blocks, roof tiles, beams & concrete!)
  const maxDebris = 110;
  const debrisGeo = new THREE.BoxGeometry(1, 1, 1);
  const debrisPool = [];
  for (let i = 0; i < maxDebris; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: '#7a756f',
      roughness: 0.85,
      metalness: 0.08,
    });
    const mesh = new THREE.Mesh(debrisGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = false;
    scene.add(mesh);
    debrisPool.push({
      mesh,
      active: false,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      sx: 0.2,
      sy: 0.2,
      sz: 0.2,
      life: 0,
      maxLife: 1.5,
    });
  }
  let debrisCursor = 0;
  function spawnDebrisChunk({ x, y, z, vx, vy, vz, sx = 0.24, sy = 0.16, sz = 0.22, color = '#7a756f', life = 1.6 }) {
    const d = debrisPool[debrisCursor];
    debrisCursor = (debrisCursor + 1) % maxDebris;
    d.active = true;
    d.vx = vx;
    d.vy = vy;
    d.vz = vz;
    d.rx = (Math.random() - 0.5) * 12;
    d.ry = (Math.random() - 0.5) * 12;
    d.rz = (Math.random() - 0.5) * 12;
    d.sx = sx;
    d.sy = sy;
    d.sz = sz;
    d.life = life;
    d.maxLife = life;
    d.mesh.position.set(x, y, z);
    d.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    d.mesh.scale.set(sx, sy, sz);
    d.mesh.material.color.set(color);
    d.mesh.visible = true;
  }

  // Volumetric Soft Dust / Smoke Cloud Pool (THREE.Sprite billowing demolition plumes)
  const maxDust = 55;
  const dustPool = [];
  for (let i = 0; i < maxDust; i++) {
    const mat = new THREE.SpriteMaterial({
      map: orbTexture || undefined,
      color: '#c8bfb2',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    scene.add(sprite);
    dustPool.push({
      sprite,
      active: false,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1.5,
      scaleStart: 1.0,
      scaleEnd: 3.4,
      maxOpacity: 0.55,
    });
  }
  let dustCursor = 0;
  function spawnDustPuff({ x, y, z, vx = 0, vy = 0.8, vz = 0, color = '#d2c6b6', life = 1.4, scaleStart = 1.0, scaleEnd = 3.6, maxOpacity = 0.52 }) {
    const df = dustPool[dustCursor];
    dustCursor = (dustCursor + 1) % maxDust;
    df.active = true;
    df.vx = vx;
    df.vy = vy;
    df.vz = vz;
    df.life = life;
    df.maxLife = life;
    df.scaleStart = scaleStart;
    df.scaleEnd = scaleEnd;
    df.maxOpacity = maxOpacity;
    df.sprite.position.set(x, y, z);
    df.sprite.scale.set(scaleStart, scaleStart, 1);
    df.sprite.material.color.set(color);
    df.sprite.material.opacity = 0;
    df.sprite.visible = true;
  }

  // Shockwaves pool
  const waves = [];
  const waveGeo = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < 24; i++) {
    const mat = createShockwaveMaterial('#62ff6e');
    const mesh = new THREE.Mesh(waveGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    waves.push({ mesh, active: false, progress: 0, speed: 2.2, maxScale: 3.5 });
  }
  let waveCursor = 0;

  // Guard stun/level-up & healer beams (with subtle muzzle flash sparks)
  const beams = [];
  function spawnBeam(x1, y1, z1, x2, y2, z2, color = '#7de6ff', radius = 0.035) {
    const start = new THREE.Vector3(x1, y1, z1);
    const end = new THREE.Vector3(x2, y2, z2);
    const dist = Math.max(0.05, start.distanceTo(end));
    const geo = new THREE.CylinderGeometry(radius, radius, dist, 6);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
    scene.add(mesh);
    const maxLife = radius > 0.05 ? 0.22 : 0.16;
    beams.push({ mesh, life: maxLife, maxLife });

    const dir = end.clone().sub(start).normalize();
    for (let i = 0; i < 3; i++) {
      spawnParticle({
        x: x1 + dir.x * 0.35,
        y: y1,
        z: z1 + dir.z * 0.35,
        vx: dir.x * (2.8 + Math.random() * 2.2) + (Math.random() - 0.5) * 1.4,
        vy: (Math.random() - 0.2) * 1.5,
        vz: dir.z * (2.8 + Math.random() * 2.2) + (Math.random() - 0.5) * 1.4,
        life: 0.08 + Math.random() * 0.05,
        color: i === 0 ? '#ffffff' : '#ffdf78',
        gravity: 2.0,
        scaleStart: 0.85,
        scaleEnd: 0.05,
      });
    }

    const sparkCol = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.32);
    const sparkCount = radius > 0.05 ? 10 : 7;
    for (let i = 0; i < sparkCount; i++) {
      spawnParticle({
        x: x2,
        y: y2,
        z: z2,
        vx: (Math.random() - 0.5) * 4.2,
        vy: 1.5 + Math.random() * 2.5,
        vz: (Math.random() - 0.5) * 4.2,
        life: 0.25 + Math.random() * 0.2,
        color: sparkCol,
        gravity: 9.0,
        scaleStart: radius > 0.05 ? 1.05 : 0.85,
        scaleEnd: 0.05,
      });
    }
  }

  // Hot rapid-fire bullet tracer streak for Last Stand rotary minigun
  function spawnBulletTracer(x1, y1, z1, x2, y2, z2, color = '#ffcf54', radius = 0.028) {
    const start = new THREE.Vector3(x1, y1, z1);
    const end = new THREE.Vector3(x2, y2, z2);
    const dist = Math.max(0.05, start.distanceTo(end));
    const geo = new THREE.CylinderGeometry(radius * 0.7, radius, dist, 5);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    const dir = end.clone().sub(start).normalize();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    scene.add(mesh);
    beams.push({ mesh, life: 0.095, maxLife: 0.095 });

    // Bright orange-white muzzle flash sparks
    for (let i = 0; i < 3; i++) {
      spawnParticle({
        x: x1 + dir.x * 0.42,
        y: y1,
        z: z1 + dir.z * 0.42,
        vx: dir.x * (3.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.8,
        vy: (Math.random() - 0.2) * 1.6,
        vz: dir.z * (3.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.8,
        life: 0.075,
        color: i === 0 ? '#ffffff' : '#ff9838',
        gravity: 2.0,
        scaleStart: 0.95,
        scaleEnd: 0.05,
      });
    }

    // Fiery impact sparks
    for (let i = 0; i < 5; i++) {
      spawnParticle({
        x: x2,
        y: y2,
        z: z2,
        vx: (Math.random() - 0.5) * 4.8,
        vy: 1.2 + Math.random() * 2.4,
        vz: (Math.random() - 0.5) * 4.8,
        life: 0.16 + Math.random() * 0.12,
        color: i % 2 === 0 ? '#ffe078' : '#ff6830',
        gravity: 9.5,
        scaleStart: 0.78,
        scaleEnd: 0.05,
      });
    }
  }

  // Persistent 3D tactical action zones ('lure' | 'emp')
  const zones = [];
  function removeZoneObj(zObj) {
    scene.remove(zObj.group);
    zObj.group.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
  }

  function spawnZoneRing(kind, x, z, radius = 5.5, duration = 6.0) {
    // Only one lure beacon visually active at a time
    if (kind === 'lure') {
      for (let i = zones.length - 1; i >= 0; i--) {
        if (zones[i].kind === 'lure') {
          removeZoneObj(zones[i]);
          zones.splice(i, 1);
        }
      }
    }

    const group = new THREE.Group();
    group.position.set(x, 0.08, z);

    let ring = null;
    let beam = null;
    let disc = null;

    if (kind === 'lure') {
      ring = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.72, radius, 28),
        new THREE.MeshBasicMaterial({
          color: '#5cff62',
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      group.add(ring);

      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.88, 24),
        new THREE.MeshBasicMaterial({
          color: '#9dff66',
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.02;
      group.add(innerRing);

      beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.65, 5.2, 14, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#62ff6e',
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beam.position.y = 2.6;
      group.add(beam);
    } else {
      disc = new THREE.Mesh(
        new THREE.CircleGeometry(radius, 32),
        new THREE.MeshBasicMaterial({
          color: '#7a4dff',
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      disc.rotation.x = -Math.PI / 2;
      group.add(disc);

      ring = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.90, radius, 36),
        new THREE.MeshBasicMaterial({
          color: '#c48aff',
          transparent: true,
          opacity: 0.75,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      group.add(ring);

      beam = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.62, 0.075, 8, 32),
        new THREE.MeshBasicMaterial({
          color: '#7ce6ff',
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beam.rotation.x = Math.PI / 2;
      beam.position.y = 0.35;
      group.add(beam);
    }

    scene.add(group);
    zones.push({ kind, x, z, radius, life: duration, maxLife: duration, group, ring, beam, disc, puffAccum: 0 });
  }

  // Bio-toxic floor splats (capped pool)
  const splats = [];
  const splatGeo = new THREE.CircleGeometry(0.55, 10);
  function spawnSplat(x, z) {
    if (splats.length > 34) {
      const old = splats.shift();
      scene.remove(old);
      old.material.dispose();
    }
    const mat = new THREE.MeshBasicMaterial({
      color: '#4eff6e',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(splatGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.045, z);
    mesh.scale.setScalar(0.7 + Math.random() * 0.7);
    scene.add(mesh);
    splats.push(mesh);
  }

  // Ambient floating diorama atmosphere (fireflies / golden dust / toxic spores)
  const ambientCount = Math.round(70 * Math.min(1.6, span / 28));
  const ambientPos = new Float32Array(ambientCount * 3);
  const ambientPhase = new Float32Array(ambientCount);
  for (let i = 0; i < ambientCount; i++) {
    ambientPos[i * 3] = (Math.random() - 0.5) * span;
    ambientPos[i * 3 + 1] = 0.6 + Math.random() * 6.5;
    ambientPos[i * 3 + 2] = (Math.random() - 0.5) * span;
    ambientPhase[i] = Math.random() * Math.PI * 2;
  }
  const ambientGeo = new THREE.BufferGeometry();
  ambientGeo.setAttribute('position', new THREE.BufferAttribute(ambientPos, 3));
  const ambientMat = new THREE.PointsMaterial({
    color: isNight ? '#ffe394' : '#fff4c8',
    map: orbTexture || undefined,
    size: 0.42,
    transparent: true,
    opacity: isNight ? 0.85 : 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const ambientPoints = new THREE.Points(ambientGeo, ambientMat);
  scene.add(ambientPoints);

  // Weather: Animated slanted rain streaks + expanding puddle ripples for Twilight level!
  let rainLines = null;
  const rainCount = Math.round(190 * Math.min(1.45, span / 30));
  let rippleAccum = 0;
  if (weatherMode === 'rain') {
    const rPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * span;
      const ry = Math.random() * 16;
      const rz = (Math.random() - 0.5) * span;
      rPos[i * 6] = rx;
      rPos[i * 6 + 1] = ry;
      rPos[i * 6 + 2] = rz;
      rPos[i * 6 + 3] = rx - 0.10;
      rPos[i * 6 + 4] = ry - 0.78;
      rPos[i * 6 + 5] = rz - 0.06;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    rainLines = new THREE.LineSegments(
      rGeo,
      new THREE.LineBasicMaterial({ color: '#b8dcff', transparent: true, opacity: 0.24, depthWrite: false })
    );
    scene.add(rainLines);
  }

  // Atmospheric gliding swallows high above sunlit village plaza!
  const birds = [];
  if (weatherMode === 'sunny') {
    const birdMat = new THREE.MeshBasicMaterial({ color: '#2b221e', side: THREE.DoubleSide });
    const wingGeo = new THREE.PlaneGeometry(0.32, 0.09);
    const birdCount = worldSpan >= 36 ? 6 : 4;
    for (let i = 0; i < birdCount; i++) {
      const bg = new THREE.Group();
      const lW = new THREE.Mesh(wingGeo, birdMat);
      lW.position.x = -0.15;
      lW.rotation.x = -Math.PI / 2;
      const rW = new THREE.Mesh(wingGeo, birdMat);
      rW.position.x = 0.15;
      rW.rotation.x = -Math.PI / 2;
      bg.add(lW, rW);
      scene.add(bg);
      birds.push({
        group: bg,
        lW,
        rW,
        radius: worldSpan * 0.28 + i * 2.4,
        height: 6.2 + (i % 2) * 1.4,
        phase: i * 1.35,
        speed: 0.32 + (i % 3) * 0.06,
      });
    }
  }

  let smokeAccum = 0;
  let fountainAccum = 0;

  return {
    spawnInfectionBurst(x, z, big = false) {
      const count = big ? 24 : 16;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
        const spd = (big ? 2.4 : 1.5) + Math.random() * 2.2;
        spawnParticle({
          x,
          y: 0.85,
          z,
          vx: Math.cos(a) * spd,
          vy: 1.8 + Math.random() * 2.8,
          vz: Math.sin(a) * spd,
          life: 0.55 + Math.random() * 0.45,
          color: i % 3 === 0 ? '#d8ff5e' : '#4eff6e',
          gravity: 4.5,
          scaleStart: big ? 1.3 : 0.95,
          scaleEnd: 0.1,
        });
      }
      this.spawnShockwave(x, z, '#62ff6e', big ? 4.8 : 2.8, big ? 1.8 : 2.4);
      spawnSplat(x, z);
    },
    spawnPlacePop(x, z, color = '#5cff62') {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        spawnParticle({
          x,
          y: 0.25,
          z,
          vx: Math.cos(a) * 1.4,
          vy: 1.5 + Math.random() * 1.2,
          vz: Math.sin(a) * 1.4,
          life: 0.4,
          color,
          gravity: 3.2,
          scaleStart: 0.8,
          scaleEnd: 0.08,
        });
      }
      this.spawnShockwave(x, z, color, 2.4, 2.8);
    },
    spawnShockwave(x, z, color = '#62ff6e', maxScale = 3.2, speed = 2.1) {
      const w = waves[waveCursor];
      waveCursor = (waveCursor + 1) % waves.length;
      w.active = true;
      w.progress = 0;
      w.speed = speed;
      w.maxScale = maxScale;
      w.mesh.position.set(x, 0.09, z);
      w.mesh.scale.setScalar(0.5);
      w.mesh.material.uniforms.uColor.value.set(color);
      w.mesh.material.uniforms.uProgress.value = 0;
      w.mesh.visible = true;
    },
    spawnBeam,
    spawnBulletTracer,
    spawnLastStandBurst(x, z) {
      this.spawnShockwave(x, z, '#ff3b2f', 4.8, 1.5);
      this.spawnShockwave(x, z, '#ffaa33', 3.4, 2.2);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 1.4 + Math.random() * 2.8;
        spawnParticle({
          x,
          y: 0.6 + Math.random() * 0.5,
          z,
          vx: Math.cos(a) * spd,
          vy: 2.2 + Math.random() * 3.0,
          vz: Math.sin(a) * spd,
          life: 0.62 + Math.random() * 0.35,
          color: i % 2 === 0 ? '#ff4430' : '#ffcf54',
          gravity: 3.2,
          scaleStart: 1.25,
          scaleEnd: 0.08,
        });
      }
    },
    spawnTitanSlam(x, z) {
      this.spawnShockwave(x, z, '#ff3b2f', 7.0, 1.5);
      this.spawnShockwave(x, z, '#ffaa33', 4.6, 2.1);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 2.0 + Math.random() * 4.2;
        spawnParticle({
          x,
          y: 0.55 + Math.random() * 0.6,
          z,
          vx: Math.cos(a) * spd,
          vy: 2.2 + Math.random() * 3.6,
          vz: Math.sin(a) * spd,
          life: 0.65 + Math.random() * 0.35,
          color: i % 3 === 0 ? '#ff4b36' : i % 3 === 1 ? '#ffae38' : '#ffe680',
          gravity: 6.5,
          scaleStart: 1.5,
          scaleEnd: 0.12,
        });
      }
    },
    spawnTitanStep(x, z) {
      this.spawnShockwave(x, z, '#c4b08e', 2.1, 2.8);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 0.8 + Math.random() * 1.1;
        spawnParticle({
          x,
          y: 0.18,
          z,
          vx: Math.cos(a) * spd,
          vy: 0.7 + Math.random() * 0.9,
          vz: Math.sin(a) * spd,
          life: 0.55 + Math.random() * 0.25,
          color: i % 2 === 0 ? '#9c8b73' : '#786d61',
          gravity: 1.4,
          scaleStart: 1.15,
          scaleEnd: 1.8,
          normalBlend: true,
        });
      }
    },
    spawnTitanHammerImpact(x, z, bigDestruction = false) {
      this.spawnShockwave(x, z, '#ffb443', bigDestruction ? 8.8 : 6.4, 1.35);
      this.spawnShockwave(x, z, '#7dff4a', 6.0, 1.9);

      // 3D tumbling concrete/asphalt chunks bursting out & bouncing across the street
      const chunkCount = bigDestruction ? 22 : 14;
      const concreteCols = ['#5c5855', '#7d7770', '#3b3938'];
      for (let i = 0; i < chunkCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * (bigDestruction ? 4.4 : 3.2);
        const sBase = 0.16 + Math.random() * (bigDestruction ? 0.24 : 0.16);
        spawnDebrisChunk({
          x: x + (Math.random() - 0.5) * 1.1,
          y: 0.35 + Math.random() * 0.45,
          z: z + (Math.random() - 0.5) * 1.1,
          vx: Math.cos(a) * spd,
          vy: 3.4 + Math.random() * (bigDestruction ? 4.8 : 3.5),
          vz: Math.sin(a) * spd,
          sx: sBase * (0.9 + Math.random() * 0.5),
          sy: sBase * (0.55 + Math.random() * 0.45),
          sz: sBase * (0.8 + Math.random() * 0.5),
          color: concreteCols[i % concreteCols.length],
          life: 1.4 + Math.random() * 0.7,
        });
      }

      // Billowing volumetric ground-level dust clouds
      const dustCount = bigDestruction ? 16 : 12;
      for (let i = 0; i < dustCount; i++) {
        const a = (i / dustCount) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 0.9 + Math.random() * 1.9;
        spawnDustPuff({
          x: x + Math.cos(a) * (0.35 + Math.random() * 0.9),
          y: 0.45 + Math.random() * 0.55,
          z: z + Math.sin(a) * (0.35 + Math.random() * 0.9),
          vx: Math.cos(a) * spd,
          vy: 0.55 + Math.random() * 0.95,
          vz: Math.sin(a) * spd,
          color: i % 2 === 0 ? '#d2c6b6' : '#8c847c',
          life: 1.15 + Math.random() * 0.55,
          scaleStart: 1.0,
          scaleEnd: bigDestruction ? 3.8 : 3.2,
          maxOpacity: 0.56,
        });
      }

      // Bright kinetic sparks + toxic lime infection spores
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 2.0 + Math.random() * 3.8;
        spawnParticle({
          x: x + (Math.random() - 0.5) * 0.5,
          y: 0.5 + Math.random() * 0.5,
          z: z + (Math.random() - 0.5) * 0.5,
          vx: Math.cos(a) * spd,
          vy: 2.2 + Math.random() * 3.6,
          vz: Math.sin(a) * spd,
          life: 0.55 + Math.random() * 0.35,
          color: i % 2 === 0 ? '#ffd45e' : '#88ff4a',
          gravity: 7.0,
          scaleStart: 1.35,
          scaleEnd: 0.08,
        });
      }
    },
    spawnBuildingCollapseVFX(x, z, w = 2.0, d = 2.0, h = 2.4, wallColor = '#d8c0a0', roofColor = '#b04832', isBig = true, destroyed = true) {
      if (destroyed) {
        this.spawnShockwave(x, z, '#ff9c42', isBig ? 7.6 : 4.2, 1.5);
        const chunkCount = isBig ? 28 : 14;
        for (let i = 0; i < chunkCount; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = (isBig ? 1.5 : 1.0) + Math.random() * (isBig ? 4.4 : 2.8);
          const pick = i % 4;
          let sx = 0.24 + Math.random() * 0.2;
          let sy = 0.16 + Math.random() * 0.14;
          let sz = 0.22 + Math.random() * 0.18;
          let col = wallColor;
          if (pick === 1) {
            // Flat roof-tile slab
            sx = 0.34 + Math.random() * 0.26;
            sy = 0.07 + Math.random() * 0.05;
            sz = 0.28 + Math.random() * 0.2;
            col = roofColor;
          } else if (pick === 2) {
            // Long dark timber beam
            sx = 0.58 + Math.random() * 0.38;
            sy = 0.09;
            sz = 0.10;
            col = '#5c3f28';
          } else if (pick === 3) {
            // Concrete slab
            col = '#6e6a65';
          }
          spawnDebrisChunk({
            x: x + (Math.random() - 0.5) * w * 0.85,
            y: 0.35 + Math.random() * Math.max(0.8, h * 0.85),
            z: z + (Math.random() - 0.5) * d * 0.85,
            vx: Math.cos(a) * spd,
            vy: (isBig ? 3.0 : 2.2) + Math.random() * (isBig ? 4.6 : 2.8),
            vz: Math.sin(a) * spd,
            sx,
            sy,
            sz,
            color: col,
            life: 1.5 + Math.random() * 0.85,
          });
        }

        const dustCount = isBig ? 18 : 10;
        const dustCols = ['#dfd6c7', '#9c948b', '#524c48'];
        for (let i = 0; i < dustCount; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 0.7 + Math.random() * 1.8;
          spawnDustPuff({
            x: x + (Math.random() - 0.5) * w * 0.9,
            y: 0.5 + Math.random() * Math.max(0.8, h * 0.7),
            z: z + (Math.random() - 0.5) * d * 0.9,
            vx: Math.cos(a) * spd,
            vy: 0.8 + Math.random() * 1.25,
            vz: Math.sin(a) * spd,
            color: dustCols[i % dustCols.length],
            life: 1.35 + Math.random() * 0.75,
            scaleStart: isBig ? 1.25 : 0.95,
            scaleEnd: isBig ? 4.4 : 3.0,
            maxOpacity: 0.58,
          });
        }

        for (let i = 0; i < (isBig ? 14 : 7); i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 1.8 + Math.random() * 3.4;
          spawnParticle({
            x: x + (Math.random() - 0.5) * w * 0.5,
            y: 0.7 + Math.random() * Math.max(0.6, h * 0.6),
            z: z + (Math.random() - 0.5) * d * 0.5,
            vx: Math.cos(a) * spd,
            vy: 2.0 + Math.random() * 3.2,
            vz: Math.sin(a) * spd,
            life: 0.48 + Math.random() * 0.3,
            color: i % 2 === 0 ? '#ffae42' : '#ff6830',
            gravity: 7.5,
            scaleStart: 1.25,
            scaleEnd: 0.08,
          });
        }
      } else {
        // Cracked but still standing (e.g. Clock Tower first blow)
        for (let i = 0; i < 10; i++) {
          const a = Math.random() * Math.PI * 2;
          const spd = 1.2 + Math.random() * 2.5;
          const s = 0.16 + Math.random() * 0.16;
          spawnDebrisChunk({
            x: x + (Math.random() - 0.5) * w * 0.65,
            y: 0.6 + Math.random() * Math.max(0.8, h * 0.65),
            z: z + (Math.random() - 0.5) * d * 0.65,
            vx: Math.cos(a) * spd,
            vy: 2.0 + Math.random() * 2.8,
            vz: Math.sin(a) * spd,
            sx: s * 1.1,
            sy: s * 0.75,
            sz: s,
            color: i % 2 === 0 ? wallColor : '#6e6a65',
            life: 1.15 + Math.random() * 0.45,
          });
        }
        for (let i = 0; i < 8; i++) {
          spawnDustPuff({
            x: x + (Math.random() - 0.5) * w * 0.75,
            y: 0.7 + Math.random() * Math.max(0.8, h * 0.6),
            z: z + (Math.random() - 0.5) * d * 0.75,
            vx: (Math.random() - 0.5) * 1.1,
            vy: 0.75 + Math.random() * 0.9,
            vz: (Math.random() - 0.5) * 1.1,
            color: i % 2 === 0 ? '#dfd6c7' : '#9c948b',
            life: 1.0 + Math.random() * 0.45,
            scaleStart: 0.95,
            scaleEnd: 2.8,
            maxOpacity: 0.46,
          });
        }
      }
    },
    spawnDebrisBurst(x, z, wallColor = '#d8c0a0', roofColor = '#b04832', big = true) {
      this.spawnBuildingCollapseVFX(x, z, big ? 3.2 : 1.4, big ? 3.2 : 1.4, big ? 2.8 : 1.4, wallColor, roofColor, big, true);
    },
    spawnLevelUpBurst(x, z, color = '#ffd84d') {
      this.spawnShockwave(x, z, color, 3.2, 1.9);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
        const spd = 0.8 + Math.random() * 1.6;
        spawnParticle({
          x,
          y: 0.5 + Math.random() * 0.6,
          z,
          vx: Math.cos(a) * spd,
          vy: 2.6 + Math.random() * 2.4,
          vz: Math.sin(a) * spd,
          life: 0.65 + Math.random() * 0.35,
          color: i % 3 === 0 ? '#ffffff' : color,
          gravity: 2.2,
          scaleStart: 1.05,
          scaleEnd: 0.08,
        });
      }
    },
    spawnFrenzyBurst(x, z, radius = 6.8) {
      this.spawnShockwave(x, z, '#ffaa33', radius * 1.8, 1.5);
      this.spawnShockwave(x, z, '#9cff47', radius * 1.25, 2.2);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 2.0 + Math.random() * 3.4;
        spawnParticle({
          x,
          y: 0.65,
          z,
          vx: Math.cos(a) * spd,
          vy: 1.6 + Math.random() * 2.8,
          vz: Math.sin(a) * spd,
          life: 0.55 + Math.random() * 0.35,
          color: i % 2 === 0 ? '#ffbd45' : '#8cff4f',
          gravity: 3.4,
          scaleStart: 1.2,
          scaleEnd: 0.08,
        });
      }
    },
    spawnTitanKillBurst(x, z, isDefender = false) {
      this.spawnShockwave(x, z, '#d9322b', isDefender ? 3.8 : 2.9, 2.2);
      // Crimson-dark splatter particles (distinct from green infection burst!)
      for (let i = 0; i < (isDefender ? 18 : 13); i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.4 + Math.random() * 3.0;
        spawnParticle({
          x: x + (Math.random() - 0.5) * 0.35,
          y: 0.48 + Math.random() * 0.35,
          z: z + (Math.random() - 0.5) * 0.35,
          vx: Math.cos(a) * spd,
          vy: 1.8 + Math.random() * 2.8,
          vz: Math.sin(a) * spd,
          life: 0.55 + Math.random() * 0.32,
          color: i % 3 === 0 ? '#7a1316' : i % 3 === 1 ? '#d93028' : '#3a2b28',
          gravity: 8.6,
          scaleStart: 1.15,
          scaleEnd: 0.12,
          normalBlend: true,
        });
      }
      for (let i = 0; i < 4; i++) {
        spawnDustPuff({
          x: x + (Math.random() - 0.5) * 0.5,
          y: 0.4 + Math.random() * 0.3,
          z: z + (Math.random() - 0.5) * 0.5,
          vx: (Math.random() - 0.5) * 1.2,
          vy: 0.55 + Math.random() * 0.6,
          vz: (Math.random() - 0.5) * 1.2,
          color: '#6b4744',
          life: 0.85,
          scaleStart: 0.65,
          scaleEnd: 2.1,
          maxOpacity: 0.48,
        });
      }
      // Small dark bone/rag chunks
      for (let i = 0; i < 5; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 2.4;
        spawnDebrisChunk({
          x,
          y: 0.45,
          z,
          vx: Math.cos(a) * spd,
          vy: 2.4 + Math.random() * 2.4,
          vz: Math.sin(a) * spd,
          sx: 0.12,
          sy: 0.08,
          sz: 0.12,
          color: i % 2 === 0 ? '#6e1d1e' : '#3b3330',
          life: 0.95,
        });
      }
    },
    spawnBirthOoze(x, y, z) {
      for (let i = 0; i < 4; i++) {
        spawnParticle({
          x: x + (Math.random() - 0.5) * 0.45,
          y: y + (Math.random() - 0.5) * 0.25,
          z: z + (Math.random() - 0.5) * 0.45,
          vx: (Math.random() - 0.5) * 0.75,
          vy: -0.35 + Math.random() * 0.8,
          vz: (Math.random() - 0.5) * 0.75,
          life: 0.42 + Math.random() * 0.2,
          color: i % 2 === 0 ? '#9aff52' : '#4a7a28',
          gravity: 5.5,
          scaleStart: 0.75,
          scaleEnd: 0.12,
        });
      }
    },
    spawnBarracksSpawnVFX(x, z) {
      this.spawnShockwave(x, z, '#56d8ff', 3.4, 2.0);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + Math.random() * 0.2;
        const spd = 0.7 + Math.random() * 1.3;
        spawnParticle({
          x: x + Math.cos(a) * 0.35,
          y: 0.35 + Math.random() * 0.3,
          z: z + Math.sin(a) * 0.35,
          vx: Math.cos(a) * spd,
          vy: 2.0 + Math.random() * 2.2,
          vz: Math.sin(a) * spd,
          life: 0.58 + Math.random() * 0.25,
          color: i % 2 === 0 ? '#7ce6ff' : '#ffffff',
          gravity: 1.8,
          scaleStart: 0.9,
          scaleEnd: 0.08,
        });
      }
    },
    spawnZoneRing,
    spawnHealBeam(x1, y1, z1, x2, y2, z2) {
      spawnBeam(x1, y1, z1, x2, y2, z2, '#66ffe0', 0.038);
      for (let i = 0; i < 8; i++) {
        spawnParticle({
          x: x2,
          y: y2,
          z: z2,
          vx: (Math.random() - 0.5) * 3.0,
          vy: 1.6 + Math.random() * 2.2,
          vz: (Math.random() - 0.5) * 3.0,
          life: 0.36 + Math.random() * 0.2,
          color: i % 2 === 0 ? '#a8fff0' : '#fff4a8',
          gravity: 3.2,
          scaleStart: 0.9,
          scaleEnd: 0.08,
        });
      }
    },
    spawnCureBurst(x, z) {
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 1.6 + Math.random() * 2.0;
        spawnParticle({
          x,
          y: 0.88,
          z,
          vx: Math.cos(a) * spd,
          vy: 2.0 + Math.random() * 2.6,
          vz: Math.sin(a) * spd,
          life: 0.6 + Math.random() * 0.35,
          color: i % 3 === 0 ? '#fff099' : '#5cffdd',
          gravity: 3.0,
          scaleStart: 1.1,
          scaleEnd: 0.08,
        });
      }
      this.spawnShockwave(x, z, '#66ffe0', 3.4, 2.0);
    },
    setInfectionRatio(ratio) {
      const c = new THREE.Color(isNight ? '#ffe394' : '#fff4c8');
      c.lerp(new THREE.Color('#66ff7a'), ratio * 0.85);
      ambientMat.color.copy(c);
      ambientMat.opacity = (isNight ? 0.72 : 0.45) + ratio * 0.35;
    },
    update(dt, time, smokeAnchors = [], fountainAnchors = []) {
      // Particles
      for (let i = 0; i < maxParticles; i++) {
        const p = particlePool[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          p.mesh.visible = false;
          continue;
        }
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const t = 1 - p.life / p.maxLife;
        p.mesh.scale.setScalar(THREE.MathUtils.lerp(p.scaleStart, p.scaleEnd, t));
        p.mesh.material.opacity = (1 - t) * (p.mesh.material.blending === THREE.NormalBlending ? 0.35 : 0.95);
      }

      // 3D Physical Tumbling Debris with real ground bounce
      for (let i = 0; i < maxDebris; i++) {
        const d = debrisPool[i];
        if (!d.active) continue;
        d.life -= dt;
        if (d.life <= 0) {
          d.active = false;
          d.mesh.visible = false;
          continue;
        }
        d.vy -= 16.5 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
        const floorY = d.sy * 0.5 + 0.05;
        if (d.mesh.position.y <= floorY && d.vy < 0) {
          d.mesh.position.y = floorY;
          d.vy = -d.vy * 0.36;
          d.vx *= 0.62;
          d.vz *= 0.62;
          d.rx *= 0.55;
          d.ry *= 0.55;
          d.rz *= 0.55;
        }
        d.mesh.rotation.x += d.rx * dt;
        d.mesh.rotation.y += d.ry * dt;
        d.mesh.rotation.z += d.rz * dt;
        const shrink = d.life < 0.35 ? Math.max(0.01, d.life / 0.35) : 1.0;
        d.mesh.scale.set(d.sx * shrink, d.sy * shrink, d.sz * shrink);
      }

      // Volumetric Soft Dust / Smoke Plumes
      for (let i = 0; i < maxDust; i++) {
        const df = dustPool[i];
        if (!df.active) continue;
        df.life -= dt;
        if (df.life <= 0) {
          df.active = false;
          df.sprite.visible = false;
          continue;
        }
        const drag = Math.pow(0.28, dt);
        df.vx *= drag;
        df.vz *= drag;
        df.sprite.position.x += df.vx * dt;
        df.sprite.position.y += df.vy * dt;
        df.sprite.position.z += df.vz * dt;
        const t = 1 - df.life / df.maxLife;
        const sc = THREE.MathUtils.lerp(df.scaleStart, df.scaleEnd, 1 - (1 - t) * (1 - t));
        df.sprite.scale.set(sc, sc, 1);
        const fade = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85);
        df.sprite.material.opacity = fade * df.maxOpacity;
      }

      // Shockwaves
      for (const w of waves) {
        if (!w.active) continue;
        w.progress += dt * w.speed;
        if (w.progress >= 1) {
          w.active = false;
          w.mesh.visible = false;
          continue;
        }
        w.mesh.scale.setScalar(THREE.MathUtils.lerp(0.6, w.maxScale, w.progress));
        w.mesh.material.uniforms.uProgress.value = w.progress;
      }

      // Guard / healer beams
      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        b.life -= dt;
        if (b.life <= 0) {
          scene.remove(b.mesh);
          b.mesh.geometry.dispose();
          b.mesh.material.dispose();
          beams.splice(i, 1);
        } else {
          b.mesh.material.opacity = b.life / b.maxLife;
        }
      }

      // Persistent tactical action zones
      for (let i = zones.length - 1; i >= 0; i--) {
        const z = zones[i];
        z.life -= dt;
        if (z.life <= 0) {
          removeZoneObj(z);
          zones.splice(i, 1);
          continue;
        }
        const fade = Math.min(1, z.life / 1.2);
        const pulse = 0.94 + Math.sin(time * 5.2 + i) * 0.08;
        if (z.kind === 'lure') {
          z.ring.material.opacity = 0.34 * fade * pulse;
          z.beam.material.opacity = 0.36 * fade * pulse;
          z.puffAccum += dt;
          if (z.puffAccum > 0.22) {
            z.puffAccum = 0;
            spawnParticle({
              x: z.x + (Math.random() - 0.5) * 1.1,
              y: 0.25,
              z: z.z + (Math.random() - 0.5) * 1.1,
              vx: (Math.random() - 0.5) * 0.4,
              vy: 1.8 + Math.random() * 1.0,
              vz: (Math.random() - 0.5) * 0.4,
              life: 0.9,
              color: '#76ff6b',
              gravity: -0.4,
              scaleStart: 0.9,
              scaleEnd: 0.12,
            });
          }
        } else {
          z.disc.material.opacity = 0.22 * fade;
          z.ring.material.opacity = 0.78 * fade * pulse;
          z.beam.rotation.z = time * 2.2;
          z.beam.scale.setScalar(0.85 + Math.sin(time * 6.0) * 0.15);
          z.beam.material.opacity = 0.65 * fade;
          z.puffAccum += dt;
          if (z.puffAccum > 0.16) {
            z.puffAccum = 0;
            const a = Math.random() * Math.PI * 2;
            const r = Math.random() * z.radius * 0.92;
            spawnParticle({
              x: z.x + Math.cos(a) * r,
              y: 0.3 + Math.random() * 1.2,
              z: z.z + Math.sin(a) * r,
              vx: (Math.random() - 0.5) * 1.2,
              vy: 1.0 + Math.random() * 1.6,
              vz: (Math.random() - 0.5) * 1.2,
              life: 0.35,
              color: Math.random() > 0.45 ? '#c48aff' : '#7ce6ff',
              gravity: 2.0,
              scaleStart: 0.95,
              scaleEnd: 0.08,
            });
          }
        }
      }

      // Ambient fireflies / spores gentle drift
      const posAttr = ambientGeo.getAttribute('position');
      for (let i = 0; i < ambientCount; i++) {
        const ph = ambientPhase[i];
        posAttr.array[i * 3 + 1] += Math.sin(time * 0.9 + ph) * dt * 0.25;
        posAttr.array[i * 3] += Math.cos(time * 0.45 + ph) * dt * 0.14;
      }
      posAttr.needsUpdate = true;

      // Chimney smoke puffs
      smokeAccum += dt;
      if (smokeAccum > 0.45 && smokeAnchors.length > 0) {
        smokeAccum = 0;
        const idx = Math.floor(Math.random() * smokeAnchors.length);
        const wp = new THREE.Vector3();
        smokeAnchors[idx].getWorldPosition(wp);
        spawnParticle({
          x: wp.x,
          y: wp.y,
          z: wp.z,
          vx: 0.22 + (Math.random() - 0.5) * 0.16,
          vy: 0.72 + Math.random() * 0.25,
          vz: -0.1 + (Math.random() - 0.5) * 0.16,
          life: 2.2,
          color: isNight ? '#aeb8cc' : '#f2eee9',
          gravity: -0.05,
          scaleStart: 0.95,
          scaleEnd: 2.4,
          normalBlend: true,
        });
      }

      // Rain streaks & puddle ripples
      if (rainLines) {
        const ra = rainLines.geometry.getAttribute('position');
        for (let i = 0; i < rainCount; i++) {
          ra.array[i * 6 + 1] -= dt * 22.0;
          ra.array[i * 6 + 4] -= dt * 22.0;
          ra.array[i * 6] -= dt * 2.4;
          ra.array[i * 6 + 3] -= dt * 2.4;
          if (ra.array[i * 6 + 1] < 0) {
            const nx = (Math.random() - 0.5) * span;
            const ny = 14 + Math.random() * 4;
            const nz = (Math.random() - 0.5) * span;
            ra.array[i * 6] = nx;
            ra.array[i * 6 + 1] = ny;
            ra.array[i * 6 + 2] = nz;
            ra.array[i * 6 + 3] = nx - 0.10;
            ra.array[i * 6 + 4] = ny - 0.78;
            ra.array[i * 6 + 5] = nz - 0.06;
          }
        }
        ra.needsUpdate = true;

        rippleAccum += dt;
        if (rippleAccum > 0.22) {
          rippleAccum = 0;
          const rx = (Math.random() - 0.5) * (span * 0.65);
          const rz = (Math.random() - 0.5) * (span * 0.65);
          this.spawnShockwave(rx, rz, '#a8dcff', 1.15, 2.2);
        }
      }

      // Gliding sunlit village birds
      for (const bd of birds) {
        const a = time * bd.speed + bd.phase;
        bd.group.position.set(Math.cos(a) * bd.radius, bd.height + Math.sin(time * 1.4 + bd.phase) * 0.28, Math.sin(a) * bd.radius);
        bd.group.rotation.y = -a;
        const flap = Math.sin(time * 8.5 + bd.phase * 3) * 0.42;
        bd.lW.rotation.z = flap;
        bd.rW.rotation.z = -flap;
      }

      // Fountain sparkling droplets
      fountainAccum += dt;
      if (fountainAccum > 0.09 && fountainAnchors.length > 0) {
        fountainAccum = 0;
        for (const anc of fountainAnchors) {
          const wp = new THREE.Vector3();
          anc.getWorldPosition(wp);
          const a = Math.random() * Math.PI * 2;
          spawnParticle({
            x: wp.x,
            y: wp.y,
            z: wp.z,
            vx: Math.cos(a) * 0.55,
            vy: 1.9 + Math.random() * 0.65,
            vz: Math.sin(a) * 0.55,
            life: 0.7,
            color: '#9bf2ff',
            gravity: 6.2,
            scaleStart: 0.52,
            scaleEnd: 0.15,
          });
        }
      }
    },
    clearSplats() {
      for (const s of splats) {
        scene.remove(s);
        s.material.dispose();
      }
      splats.length = 0;
    },
    dispose() {
      for (const z of zones) removeZoneObj(z);
      zones.length = 0;
      for (const b of beams) {
        scene.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mesh.material.dispose();
      }
      beams.length = 0;
      for (const p of particlePool) p.mesh.material.dispose();
      for (const d of debrisPool) d.mesh.material.dispose();
      for (const df of dustPool) df.sprite.material.dispose();
      particleGeo.dispose();
      debrisGeo.dispose();
      waveGeo.dispose();
      ambientGeo.dispose();
      ambientMat.dispose();
      this.clearSplats();
    },
  };
}
