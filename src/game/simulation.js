import * as THREE from 'three';
import { ZOMBIE_TYPES, GUARD_LEVELS, TACTICAL_ACTIONS } from './levels.js';
import { createNavigator } from './navigation.js';
import { createCharacterRig } from '../graphics/characters.js';
import { createPlacementRingMaterial } from '../graphics/shaders.js';

export function createSimulation({ level, world, scene, textures, vfx, sfx, onEvent }) {
  const nav = createNavigator(level);

  const entitiesGroup = new THREE.Group();
  scene.add(entitiesGroup);

  const placementRingsGroup = new THREE.Group();
  scene.add(placementRingsGroup);

  const civCount = level.civilians?.length || 0;
  const guardCount = level.guards?.length || 0;
  const healerCount = level.healers?.length || 0;

  const barracksList = (world?.destructibles || [])
    .filter((d) => d.kind === 'barracks')
    .map((d, idx) => ({
      item: d,
      spawnX: d.spawnX,
      spawnZ: d.spawnZ,
      interval: level.barracksInterval || 14,
      timer: 7.0 + idx * 4.0,
    }));

  const state = {
    phase: 'planning', // 'planning' | 'running' | 'won' | 'lost'
    gameMode: level.gameMode || 'classic',
    speedMult: 1,
    civilianCount: civCount,
    guardCount,
    healerCount,
    totalHumans: civCount + guardCount + healerCount,
    infectedCount: 0,
    killedCount: 0,
    dominationPct: 0,
    curedCount: 0,
    minionsBorn: 0,
    minionsEmerging: 0,
    barracksTotal: barracksList.length,
    barracksActive: barracksList.length,
    barracksSpawns: 0,
    bossAlive: false,
    bossHp: 0,
    bossMaxHp: 0,
    bossCount: 0,
    remaining: { ...level.zombies },
    placedZombies: [],
    combo: 0,
    comboTimer: 0,
    elapsed: 0,
    bioEnergy: 35,
    maxBioEnergy: 100,
    actionCooldowns: { lure: 0, frenzy: 0, emp: 0, spawn: 0 },
    activeZones: [],
    maxGuardLevel: 1,
    guardKills: 0,
    actionsUsed: 0,
    lastStandActive: false,
    lastStandShots: 0,
    guardShots: 0,
    backwardsShots: 0,
    destroyedCount: 0,
    destroyedBuildings: 0,
    titanSwings: 0,
    titanImpacts: 0,
    titanTargetRole: null,
  };

  function getHealthyCount() {
    let n = 0;
    for (const h of humans) {
      if (!h.infected && !h.dead) n += 1;
    }
    return n;
  }

  function syncDominationPct() {
    const healthy = getHealthyCount();
    const conquered = Math.max(0, state.totalHumans - healthy);
    state.dominationPct = Math.min(
      100,
      Math.round((conquered / Math.max(1, state.totalHumans)) * 100)
    );
  }

  function checkWinCondition() {
    if (state.phase !== 'running') return false;
    state.barracksActive = barracksList.filter((b) => !b.item.destroyed).length;
    if (getHealthyCount() === 0 && state.barracksActive === 0) {
      state.phase = 'won';
      sfx.playWin();
      onEvent('win', {
        stars: computeStars(),
        elapsed: state.elapsed,
        infectedCount: state.infectedCount,
        killedCount: state.killedCount,
      });
      return true;
    }
    return false;
  }

  function angleDiff(from, to) {
    let d = to - from;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function turnToward(current, target, maxStep) {
    const d = angleDiff(current, target);
    if (Math.abs(d) <= maxStep) return target;
    return current + Math.sign(d) * maxStep;
  }

  function getMuzzlePos(h, fwd = 0.62) {
    const sinY = Math.sin(h.yaw);
    const cosY = Math.cos(h.yaw);
    return [
      h.x + sinY * fwd + cosY * 0.16,
      0.84,
      h.z + cosY * fwd - sinY * 0.16,
    ];
  }

  const humans = [];
  const zombies = [];
  const ringMats = [];

  // Shared navigation flow-fields recalculated periodically during outbreak
  let humanFlow = null;
  let zombieField = null;
  let flowAccum = 0;

  function canPlaceAt(x, z) {
    if (!nav.isWalkable(x, z, 0.45)) return false;
    for (const pz of state.placedZombies) {
      if (Math.hypot(pz.x - x, pz.z - z) < 1.15) return false;
    }
    return true;
  }

  function makeHumanEntity(spec, role, idx) {
    const [sx, sz] = nav.snapToWalkable(spec.x, spec.z, 0.36);
    const route = (spec.route || [[sx, sz]]).map((pt) => nav.snapToWalkable(pt[0], pt[1], 0.36));
    const rig = createCharacterRig(role, { variant: idx, isNight: level.mood.isNight }, textures);
    rig.root.position.set(sx, 0.05, sz);
    entitiesGroup.add(rig.root);

    return {
      id: `${role[0]}${idx}`,
      role,
      x: sx,
      z: sz,
      yaw: Math.random() * Math.PI * 2,
      route,
      routeIdx: 0,
      path: [],
      pathTargetKey: '',
      infected: false,
      dead: false,
      panic: false,
      immuneTimer: 0,
      jamTimer: 0,
      aimTimer: 0,
      xp: 0,
      level: 1,
      kills: 0,
      lastStand: false,
      cooldown: role === 'healer' ? 1.0 + Math.random() * 0.4 : 0.45 + Math.random() * 0.35,
      stuckTimer: 0,
      checkX: sx,
      checkZ: sz,
      rig,
    };
  }

  function spawnHumans() {
    humans.length = 0;
    (level.civilians || []).forEach((c, idx) => humans.push(makeHumanEntity(c, 'civilian', idx)));
    (level.guards || []).forEach((g, idx) => humans.push(makeHumanEntity(g, 'guard', idx)));
    (level.healers || []).forEach((hl, idx) => humans.push(makeHumanEntity(hl, 'healer', idx)));
  }

  spawnHumans();

  function addZombieVisual(type, x, z) {
    const spec = ZOMBIE_TYPES[type];
    const rig = createCharacterRig('zombie', { zombieType: type, isNight: level.mood.isNight }, textures);
    rig.root.position.set(x, 0.05, z);
    entitiesGroup.add(rig.root);

    const rMat = createPlacementRingMaterial(spec.color);
    ringMats.push(rMat);
    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(spec.detectRadius * 0.9, spec.detectRadius * 0.9),
      rMat
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.065, z);
    placementRingsGroup.add(ring);

    return { rig, ring };
  }

  function placeZombie(type, x, z) {
    if (state.phase !== 'planning') return false;
    if ((state.remaining[type] || 0) <= 0) return false;
    if (!canPlaceAt(x, z)) return false;

    state.remaining[type] -= 1;
    const vis = addZombieVisual(type, x, z);
    state.placedZombies.push({ type, x, z, ...vis });
    vfx.spawnPlacePop(x, z, ZOMBIE_TYPES[type].color);
    sfx.playPlace();
    onEvent('update');
    return true;
  }

  function removeZombieNear(x, z) {
    if (state.phase !== 'planning') return false;
    let bestIdx = -1;
    let bestD = 1.25;
    for (let i = 0; i < state.placedZombies.length; i++) {
      const p = state.placedZombies[i];
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) return false;
    const [rem] = state.placedZombies.splice(bestIdx, 1);
    entitiesGroup.remove(rem.rig.root);
    placementRingsGroup.remove(rem.ring);
    state.remaining[rem.type] += 1;
    sfx.playRemove();
    onEvent('update');
    return true;
  }

  function clearPlaced() {
    if (state.phase !== 'planning') return;
    while (state.placedZombies.length > 0) {
      const rem = state.placedZombies.pop();
      entitiesGroup.remove(rem.rig.root);
      placementRingsGroup.remove(rem.ring);
      state.remaining[rem.type] += 1;
    }
    sfx.playRemove();
    onEvent('update');
  }

  function refreshFlowFields() {
    const healthy = humans.filter((h) => !h.infected && !h.dead);
    const aliveZ = zombies.filter((z) => z.alive);
    if (healthy.length > 0) humanFlow = nav.computeFlowField(healthy);
    if (aliveZ.length > 0) zombieField = nav.computeFlowField(aliveZ);
  }

  function startOutbreak() {
    if (state.phase !== 'planning' || state.placedZombies.length === 0) return false;
    state.phase = 'running';
    placementRingsGroup.visible = false;

    for (const p of state.placedZombies) {
      const spec = ZOMBIE_TYPES[p.type];
      const isTitan = p.type === 'titan';
      if (isTitan) {
        p.rig.setBossHp(spec.hp, spec.hp, true);
      }
      zombies.push({
        type: p.type,
        x: p.x,
        z: p.z,
        yaw: 0,
        hp: spec.hp,
        maxHp: spec.hp,
        speed: spec.speed,
        infectRadius: spec.infectRadius,
        stunTimer: 0,
        frenzyTimer: 0,
        attackCooldown: 0,
        stepAccum: 0,
        swingTimer: 0,
        swingImpactFired: false,
        titanPath: [],
        titanPathKey: '',
        birthTimer: isTitan ? 4.0 : 0,
        birthing: null,
        stuckTimer: 0,
        checkX: p.x,
        checkZ: p.z,
        sourceHuman: null, // starter zombie placed by player
        rig: p.rig,
        alive: true,
      });
      vfx.spawnShockwave(p.x, p.z, spec.color, 3.6, 1.8);
    }

    refreshFlowFields();
    flowAccum = 0;
    sfx.playOutbreakStart();
    onEvent('phase');
    return true;
  }

  function segmentHitsWater(x1, z1, x2, z2) {
    const waterZones = level.waterZones || [];
    if (waterZones.length === 0) return false;
    const bridgeZones = level.bridgeZones || [];
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(1, Math.ceil(dist / 0.6));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      let onBridge = false;
      for (const br of bridgeZones) {
        if (px >= br.x1 - 0.55 && px <= br.x2 + 0.55 && pz >= br.z1 + 0.1 && pz <= br.z2 - 0.1) {
          onBridge = true;
          break;
        }
      }
      if (onBridge) continue;
      for (const wt of waterZones) {
        if (px >= wt.x1 && px <= wt.x2 && pz >= wt.z1 && pz <= wt.z2) {
          return true;
        }
      }
    }
    return false;
  }

  function findBlockingDestructible(x1, z1, x2, z2) {
    const list = world?.destructibles;
    if (!list || list.length === 0) return null;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const segLenSq = dx * dx + dz * dz;
    if (segLenSq < 0.01) return null;

    let closest = null;
    let closestDist = Infinity;
    for (const d of list) {
      if (d.destroyed || !d.aabb) continue;
      const t = Math.max(0, Math.min(1, ((d.x - x1) * dx + (d.z - z1) * dz) / segLenSq));
      const cx = x1 + dx * t;
      const cz = z1 + dz * t;
      const halfExtent = Math.max(d.w || 1.6, d.d || 1.6) * 0.5;
      const distToSeg = Math.hypot(d.x - cx, d.z - cz);
      if (distToSeg <= halfExtent + 1.4) {
        const distFromStart = Math.hypot(d.x - x1, d.z - z1);
        if (distFromStart < closestDist) {
          closestDist = distFromStart;
          closest = d;
        }
      }
    }
    return closest;
  }

  function cleanupZombieRig(z) {
    if (z.birthing?.rig) {
      entitiesGroup.remove(z.birthing.rig.root);
      z.birthing.rig.dispose?.();
      z.birthing = null;
    }
    if (z.rig) {
      entitiesGroup.remove(z.rig.root);
      z.rig.dispose?.();
    }
  }

  function killZombieByGuard(guard, z) {
    if (!z.alive) return;
    z.alive = false;
    cleanupZombieRig(z);
    const gSpec = GUARD_LEVELS[guard.level - 1] || GUARD_LEVELS[0];
    vfx.spawnShockwave(z.x, z.z, gSpec.beamColor, 2.4, 2.4);

    state.guardKills += 1;
    guard.kills += 1;
    const xpGain = z.type === 'titan' ? 80 : z.type === 'brute' ? 40 : z.type === 'sprinter' ? 20 : z.type === 'minion' ? 10 : 15;
    guard.xp += xpGain;

    let leveled = false;
    while (guard.level < GUARD_LEVELS.length && guard.xp >= GUARD_LEVELS[guard.level].xp) {
      guard.level += 1;
      leveled = true;
    }

    if (leveled) {
      const newSpec = GUARD_LEVELS[guard.level - 1];
      guard.rig.setGuardLevel(guard.level, false);
      vfx.spawnLevelUpBurst(guard.x, guard.z, guard.level >= 4 ? '#ff78ff' : '#ffd84d');
      sfx.playGuardLevelUp(guard.level);
      state.maxGuardLevel = Math.max(state.maxGuardLevel, guard.level);
      onEvent('toast', {
        text: `GUARDA NV.${guard.level} • ${newSpec.weapon.toUpperCase()}!`,
        kind: 'guard',
      });
      onEvent('shake', 0.16);
      onEvent('update');
    }
  }

  function killHumanByTitan(human) {
    if (human.infected || human.dead) return;
    human.dead = true;
    human.panic = false;
    human.jamTimer = 0;
    human.path = [];
    entitiesGroup.remove(human.rig.root);

    const isGuard = human.role === 'guard';
    const isHealer = human.role === 'healer';
    state.killedCount += 1;
    state.bioEnergy = Math.min(state.maxBioEnergy, state.bioEnergy + (isGuard || isHealer ? 10 : 4));
    syncDominationPct();

    vfx.spawnTitanKillBurst(human.x, human.z, isGuard || isHealer);
    sfx.playTitanKill();

    if (isGuard) {
      onEvent('toast', { text: 'GUARDA ESMAGADO! +10 BIO', kind: 'error' });
    } else if (isHealer) {
      onEvent('toast', { text: 'CURANDEIRO ESMAGADO! +10 BIO', kind: 'error' });
    }
    onEvent('update');
    checkWinCondition();
  }

  function infectHuman(human, byBrute = false) {
    if (human.infected || human.dead || human.immuneTimer > 0) return;
    human.infected = true;
    human.panic = false;
    human.jamTimer = 0;
    human.path = [];
    state.infectedCount += 1;
    syncDominationPct();
    state.combo += 1;
    state.comboTimer = 3.6;

    const isGuard = human.role === 'guard';
    const isHealer = human.role === 'healer';
    state.bioEnergy = Math.min(state.maxBioEnergy, state.bioEnergy + (isGuard || isHealer ? 14 : 6));

    human.rig.applyZombieLook(isGuard ? 'sprinter' : 'walker');
    vfx.spawnInfectionBurst(human.x, human.z, byBrute || isGuard || isHealer);
    sfx.playInfect(state.combo, isGuard || isHealer);

    zombies.push({
      type: isGuard ? 'sprinter' : 'walker',
      x: human.x,
      z: human.z,
      yaw: human.yaw,
      hp: isGuard ? 4 + (human.level >= 3 ? 1 : 0) : 3,
      maxHp: isGuard ? 4 + (human.level >= 3 ? 1 : 0) : 3,
      speed: isGuard ? 3.25 : 2.48,
      infectRadius: 1.05,
      stunTimer: 0,
      frenzyTimer: 0,
      attackCooldown: 0.30,
      stuckTimer: 0,
      checkX: human.x,
      checkZ: human.z,
      sourceHuman: human,
      rig: human.rig,
      alive: true,
    });

    if (isGuard) {
      onEvent('toast', { text: 'GUARDA INFECTADO! +14 BIO', kind: 'guard' });
    } else if (isHealer) {
      onEvent('toast', { text: 'CURANDEIRO INFECTADO! +14 BIO', kind: 'healer' });
    } else if (state.combo >= 3) {
      onEvent('toast', { text: `SURTO x${state.combo}!`, kind: 'combo' });
    }
    onEvent('shake', byBrute || isGuard || isHealer ? 0.25 : 0.10);
    onEvent('update');

    checkWinCondition();
  }

  function cureZombie(z) {
    if (!z.alive) return;
    z.alive = false;
    vfx.spawnCureBurst(z.x, z.z);
    sfx.playCure();

    if (z.sourceHuman && !z.sourceHuman.dead) {
      const h = z.sourceHuman;
      h.infected = false;
      h.immuneTimer = 2.6;
      const [sx, sz] = nav.snapToWalkable(z.x, z.z, 0.36);
      h.x = sx;
      h.z = sz;
      h.yaw = z.yaw;
      h.path = [];
      h.rig.root.position.set(sx, 0.05, sz);
      h.rig.applyHumanLook(h.level, h.lastStand);
      state.infectedCount = Math.max(0, state.infectedCount - 1);
      syncDominationPct();
      state.curedCount += 1;
      onEvent('toast', { text: 'ZUMBI CURADO!', kind: 'healer' });
    } else {
      cleanupZombieRig(z);
      state.curedCount += 1;
      onEvent('toast', { text: 'ZUMBI NEUTRALIZADO!', kind: 'healer' });
    }
    onEvent('update');
  }

  function useAction(actionId, x, z) {
    if (state.phase !== 'running') return { ok: false, reason: 'phase' };
    const spec = TACTICAL_ACTIONS.find((a) => a.id === actionId);
    if (!spec) return { ok: false, reason: 'unknown' };
    if ((state.actionCooldowns[actionId] || 0) > 0) return { ok: false, reason: 'cooldown' };
    if (state.bioEnergy < spec.cost) return { ok: false, reason: 'energy' };

    if (actionId === 'lure') {
      const [lx, lz] = nav.snapToWalkable(x, z, 0.42);
      const field = nav.computeFlowField([{ x: lx, z: lz }]);
      state.activeZones = state.activeZones.filter((az) => az.kind !== 'lure');
      state.activeZones.push({ kind: 'lure', x: lx, z: lz, radius: spec.radius, timer: spec.duration, field });
      vfx.spawnZoneRing('lure', lx, lz, spec.radius, spec.duration);
      sfx.playActionLure();
      onEvent('toast', { text: 'ISCA ATIVADA! HORDA ATRAÍDA', kind: 'combo' });
    } else if (actionId === 'frenzy') {
      let boosted = 0;
      for (const zv of zombies) {
        if (!zv.alive) continue;
        if (Math.hypot(zv.x - x, zv.z - z) <= spec.radius) {
          zv.frenzyTimer = Math.max(zv.frenzyTimer, spec.duration);
          zv.hp += 2;
          zv.stunTimer = 0;
          zv.rig.setFrenzy(true);
          boosted += 1;
        }
      }
      vfx.spawnFrenzyBurst(x, z, spec.radius);
      sfx.playActionFrenzy();
      onEvent('shake', 0.16);
      onEvent('toast', {
        text: boosted > 0 ? `FRENESI x${boosted}! +45% VEL.` : 'ONDA DE FRENESI!',
        kind: 'combo',
      });
    } else if (actionId === 'emp') {
      state.activeZones.push({ kind: 'emp', x, z, radius: spec.radius, timer: spec.duration, field: null });
      let jammedCount = 0;
      for (const h of humans) {
        if (h.infected || h.dead) continue;
        if (Math.hypot(h.x - x, h.z - z) <= spec.radius) {
          if (h.role === 'guard' || h.role === 'healer') {
            h.jamTimer = Math.max(h.jamTimer, 2.2);
            h.rig.setJammed(true);
            jammedCount += 1;
          }
        }
      }
      vfx.spawnZoneRing('emp', x, z, spec.radius, spec.duration);
      sfx.playActionEmp();
      onEvent('shake', 0.2);
      onEvent('toast', {
        text: jammedCount > 0 ? `APAGÃO PEM! ${jammedCount} DESATIVADO(S)` : 'APAGÃO PEM ATIVO!',
        kind: 'guard',
      });
    } else if (actionId === 'spawn') {
      const [sx, sz] = nav.snapToWalkable(x, z, 0.42);
      if (Math.hypot(sx - x, sz - z) > 1.8) {
        return { ok: false, reason: 'blocked' };
      }
      const zSpec = ZOMBIE_TYPES.sprinter;
      const rig = createCharacterRig('zombie', { zombieType: 'sprinter', isNight: level.mood.isNight }, textures);
      rig.root.position.set(sx, 0.05, sz);
      rig.setFrenzy(true);
      entitiesGroup.add(rig.root);
      zombies.push({
        type: 'sprinter',
        x: sx,
        z: sz,
        yaw: Math.random() * Math.PI * 2,
        hp: zSpec.hp + 1,
        maxHp: zSpec.hp + 1,
        speed: zSpec.speed,
        infectRadius: zSpec.infectRadius,
        stunTimer: 0,
        frenzyTimer: 2.0,
        attackCooldown: 0.2,
        stuckTimer: 0,
        checkX: sx,
        checkZ: sz,
        sourceHuman: null,
        rig,
        alive: true,
      });
      vfx.spawnInfectionBurst(sx, sz, true);
      sfx.playActionSpawn();
      onEvent('shake', 0.18);
      onEvent('toast', { text: 'REFORÇO! +1 CORREDOR', kind: 'combo' });
    }

    state.bioEnergy = Math.max(0, state.bioEnergy - spec.cost);
    state.actionCooldowns[actionId] = spec.cooldown;
    state.actionsUsed += 1;
    onEvent('update');
    return { ok: true };
  }

  function computeStars() {
    if (state.curedCount <= 2 && state.elapsed <= 140) return 3;
    if (state.elapsed <= 240) return 2;
    return 1;
  }

  // Watchdog: recovers any moving agent whose net displacement is near zero
  function updateWatchdog(ent, dt, onStuck) {
    ent.stuckTimer += dt;
    if (ent.stuckTimer >= 0.70) {
      const moved = Math.hypot(ent.x - ent.checkX, ent.z - ent.checkZ);
      ent.checkX = ent.x;
      ent.checkZ = ent.z;
      ent.stuckTimer = 0;
      if (moved < 0.13) {
        const [nx, nz] = nav.snapToWalkable(ent.x, ent.z, 0.38);
        ent.x = nx;
        ent.z = nz;
        if (onStuck) onStuck();
      }
    }
  }

  function followPathTo(ent, tx, tz, speed, dt, onReach, keepFacing = false) {
    const key = `${Math.round(tx * 2)},${Math.round(tz * 2)}`;
    if (ent.pathTargetKey !== key || ent.path.length === 0) {
      ent.path = nav.findPath(ent.x, ent.z, tx, tz);
      ent.pathTargetKey = key;
    }

    const next = ent.path[0] || [tx, tz];
    const dx = next[0] - ent.x;
    const dz = next[1] - ent.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.45) {
      ent.path.shift();
      if (ent.path.length === 0 && Math.hypot(tx - ent.x, tz - ent.z) < 0.72) {
        if (onReach) onReach();
      }
      return;
    }

    const mx = (dx / dist) * speed * dt;
    const mz = (dz / dist) * speed * dt;
    nav.resolveMove(ent, mx, mz, 0.32);
    if (!keepFacing) {
      ent.yaw = Math.atan2(dx, dz);
    }

    updateWatchdog(ent, dt, () => {
      ent.path = [];
      ent.pathTargetKey = '';
      if (onReach) onReach();
    });
  }

  function stepPatrol(human, speed, dt) {
    const target = human.route[human.routeIdx];
    followPathTo(human, target[0], target[1], speed, dt, () => {
      human.routeIdx = (human.routeIdx + 1) % human.route.length;
    });
  }

  function stepFlee(human, nearestZ, speed, dt, keepFacing = false) {
    let dir = zombieField ? nav.sampleFlee(zombieField, human.x, human.z) : null;
    if (!dir) {
      let fx = human.x - nearestZ.x;
      let fz = human.z - nearestZ.z;
      const fl = Math.hypot(fx, fz) || 1;
      dir = [fx / fl, fz / fl];
    }
    nav.resolveMove(human, dir[0] * speed * dt, dir[1] * speed * dt, 0.32);
    if (!keepFacing) {
      human.yaw = Math.atan2(dir[0], dir[1]);
    }
    updateWatchdog(human, dt, () => {
      if (zombieField) {
        const alt = nav.sampleFlee(zombieField, human.x, human.z);
        if (alt) nav.resolveMove(human, alt[0] * 0.45, alt[1] * 0.45, 0.32);
      }
    });
  }

  function update(rawDt, time) {
    if (placementRingsGroup.visible) {
      for (const m of ringMats) m.uniforms.uTime.value = time;
    }

    if (state.phase === 'planning') {
      const dt = Math.min(rawDt, 0.05);
      for (const h of humans) {
        const patrolSpd = h.role === 'guard' ? 1.12 : h.role === 'healer' ? 0.98 : 0.74;
        stepPatrol(h, patrolSpd, dt);
        h.rig.root.position.set(h.x, 0.05, h.z);
        h.rig.root.rotation.y = h.yaw;
        h.rig.updateAnim(dt, 'walk', 0.6);
      }
      for (const pz of state.placedZombies) {
        pz.rig.updateAnim(dt, 'ambush', 0, pz.type);
      }
      return;
    }

    if (state.phase !== 'running') {
      for (const z of zombies) {
        if (z.alive) z.rig.updateAnim(rawDt, 'ambush', 0, z.type);
      }
      return;
    }

    const dt = Math.min(rawDt * state.speedMult, 0.08);
    state.elapsed += dt;
    state.bioEnergy = Math.min(state.maxBioEnergy, state.bioEnergy + 4.5 * dt);

    for (const k of Object.keys(state.actionCooldowns)) {
      if (state.actionCooldowns[k] > 0) {
        state.actionCooldowns[k] = Math.max(0, state.actionCooldowns[k] - dt);
      }
    }

    for (let i = state.activeZones.length - 1; i >= 0; i--) {
      state.activeZones[i].timer -= dt;
      if (state.activeZones[i].timer <= 0) {
        state.activeZones.splice(i, 1);
      }
    }

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    flowAccum += dt;
    if (flowAccum >= 0.22 || !humanFlow || !zombieField) {
      refreshFlowFields();
      flowAccum = 0;
    }

    const aliveZombies = zombies.filter((z) => z.alive);
    const healthyHumans = humans.filter((h) => !h.infected && !h.dead);
    const activeBarracks = barracksList.filter((b) => !b.item.destroyed);
    state.barracksActive = activeBarracks.length;

    if (aliveZombies.length === 0) {
      state.phase = 'lost';
      sfx.playLose();
      const defendersLabel =
        state.healerCount > 0 && state.guardCount > 0
          ? 'Os guardas e curandeiros contiveram o surto!'
          : state.healerCount > 0
            ? 'Os curandeiros neutralizaram o surto!'
            : 'Os guardas contiveram o surto!';
      onEvent('lose', { reason: defendersLabel });
      return;
    }

    // --- Quartéis (Barracks) Guard Reinforcement Loop ---
    let aliveGuardsNow = healthyHumans.filter((h) => h.role === 'guard');
    const maxLiveGuards = Math.min(14, Math.max(8, (level.guards?.length || 2) + 6));
    if (activeBarracks.length > 0) {
      const gPool = level.guardPool?.length ? level.guardPool : level.guards;
      for (const bs of activeBarracks) {
        bs.timer -= dt;
        if (bs.timer <= 0) {
          if (aliveGuardsNow.length < maxLiveGuards) {
            const [sx, sz] = nav.snapToWalkable(bs.spawnX, bs.spawnZ, 0.36);
            const routeSrc = gPool?.length
              ? gPool[(state.barracksSpawns + Math.floor(Math.random() * gPool.length)) % gPool.length]
              : { route: [[sx, sz]] };
            const newGuard = makeHumanEntity({ x: sx, z: sz, route: routeSrc.route }, 'guard', humans.length);
            humans.push(newGuard);
            healthyHumans.push(newGuard);
            aliveGuardsNow.push(newGuard);
            state.totalHumans += 1;
            state.guardCount += 1;
            state.barracksSpawns += 1;
            syncDominationPct();
            vfx.spawnBarracksSpawnVFX(sx, sz);
            sfx.playBarracksSpawn();
            onEvent('toast', { text: 'QUARTEL: NOVO GUARDA!', kind: 'guard' });
            onEvent('update');
            bs.timer = bs.interval;
          } else {
            bs.timer = 2.0;
          }
        }
      }
    }

    const lureZone = state.activeZones.find((az) => az.kind === 'lure') || null;
    const empZones = state.activeZones.filter((az) => az.kind === 'emp');

    // --- Last Guard Standing Detection (only when no active Quartéis can send reinforcements!) ---
    const aliveGuards = healthyHumans.filter((h) => h.role === 'guard');
    if (aliveGuards.length === 0) {
      state.lastStandActive = false;
    } else if (
      state.barracksActive === 0 &&
      !aliveGuards.some((g) => g.lastStand) &&
      aliveGuards.length === 1 &&
      state.guardCount >= 1
    ) {
      const shouldActivate =
        state.guardCount >= 2 || (state.guardCount === 1 && state.dominationPct >= 35);
      if (shouldActivate) {
        const lg = aliveGuards[0];
        lg.lastStand = true;
        lg.jamTimer = 0;
        lg.cooldown = 0.08;
        state.lastStandActive = true;
        lg.rig.setLastStand(true, false);
        vfx.spawnLastStandBurst(lg.x, lg.z);
        sfx.playLastStandActivate();
        onEvent('toast', { text: 'ÚLTIMO GUARDA! METRALHADORA ATIVADA!', kind: 'error' });
        onEvent('shake', 0.32);
        onEvent('update');
      }
    }

    // --- Update Humans (Civilians, Guards, Healers) ---
    for (const h of healthyHumans) {
      if (h.immuneTimer > 0) h.immuneTimer = Math.max(0, h.immuneTimer - dt);
      if (h.jamTimer > 0) h.jamTimer = Math.max(0, h.jamTimer - dt);
      if (h.aimTimer > 0) h.aimTimer = Math.max(0, h.aimTimer - dt);

      let inEmp = false;
      for (const ez of empZones) {
        if (Math.hypot(h.x - ez.x, h.z - ez.z) <= ez.radius) {
          inEmp = true;
          if (h.role === 'guard' || h.role === 'healer') {
            h.jamTimer = Math.max(h.jamTimer, 1.2);
          }
        }
      }
      const speedMod = inEmp ? 0.55 : 1.0;

      let nearestZ = null;
      let nearestD = Infinity;
      for (const z of aliveZombies) {
        if (!z.alive) continue;
        const d = Math.hypot(z.x - h.x, z.z - h.z);
        if (d < nearestD) {
          nearestD = d;
          nearestZ = z;
        }
      }

      if (h.role === 'civilian') {
        if (nearestZ && nearestD < 6.0) {
          h.panic = true;
          h.rig.alertGroup.visible = true;
          stepFlee(h, nearestZ, 2.10 * speedMod, dt);
          h.rig.updateAnim(dt, 'run', speedMod);
        } else {
          h.panic = false;
          h.rig.alertGroup.visible = false;
          stepPatrol(h, 1.04 * speedMod, dt);
          h.rig.updateAnim(dt, 'walk', 0.8 * speedMod);
        }
      } else if (h.role === 'guard') {
        if (h.jamTimer > 0) {
          h.rig.setJammed(true);
          h.rig.alertGroup.visible = true;
          stepPatrol(h, 1.42 * 0.55, dt);
          h.rig.updateAnim(dt, 'stunned', 0);
        } else if (h.lastStand) {
          // Ultra-aggressive Last Guard Standing — 360° full-auto rotary minigun!
          h.rig.setJammed(false);
          h.cooldown = Math.max(0, h.cooldown - dt);
          let sawZombie = null;
          let sawDist = Infinity;
          let bestScore = Infinity;
          for (const z of aliveZombies) {
            if (!z.alive) continue;
            const d = Math.hypot(z.x - h.x, z.z - h.z);
            if (d >= 10.5) continue;
            if (nav.hasLineOfSight(h.x, h.z, z.x, z.z, 0.18)) {
              const score = d + z.hp * 0.25;
              if (score < bestScore) {
                bestScore = score;
                sawZombie = z;
                sawDist = d;
              }
            }
          }

          if (sawZombie) {
            h.rig.alertGroup.visible = true;
            const targetYaw = Math.atan2(sawZombie.x - h.x, sawZombie.z - h.z);
            h.yaw = turnToward(h.yaw, targetYaw, 22.0 * dt);
            const aimErr = Math.abs(angleDiff(h.yaw, targetYaw));
            h.aimTimer = 0.35;

            if (h.cooldown <= 0 && aimErr < 0.28) {
              const mgCooldown = Math.max(0.095, 0.135 - (h.level - 1) * 0.015);
              const mgDmg = 0.72 + (h.level - 1) * 0.20;
              state.guardShots += 1;
              state.lastStandShots += 1;
              if (Math.abs(angleDiff(h.yaw, targetYaw)) > 0.35) {
                state.backwardsShots += 1;
              }
              h.yaw = targetYaw;
              h.cooldown = mgCooldown;
              sawZombie.hp -= mgDmg;
              if (sawZombie.frenzyTimer <= 0) {
                const st = sawZombie.type === 'titan' ? 0.04 : 0.08;
                sawZombie.stunTimer = Math.max(sawZombie.stunTimer, st);
              }
              const [mx, my, mz] = getMuzzlePos(h, 0.84);
              const jx = (Math.random() - 0.5) * 0.24;
              const jz = (Math.random() - 0.5) * 0.24;
              vfx.spawnBulletTracer(
                mx,
                my,
                mz,
                sawZombie.x + jx,
                0.82 + (Math.random() - 0.5) * 0.18,
                sawZombie.z + jz,
                '#ffcf54',
                0.028
              );
              h.rig.triggerMuzzleFlash();
              h.rig.triggerRecoil();
              sfx.playMinigunShot();
              if (sawZombie.hp <= 0) {
                killZombieByGuard(h, sawZombie);
              }
            }

            if (sawZombie.alive && sawDist < 4.0) {
              stepFlee(h, sawZombie, 2.05 * speedMod, dt, true);
              h.rig.updateAnim(dt, 'aim_walk', 0.95 * speedMod);
            } else if (sawZombie.alive && sawDist > 6.8) {
              followPathTo(h, sawZombie.x, sawZombie.z, 1.75 * speedMod, dt, null, true);
              h.yaw = turnToward(h.yaw, targetYaw, 22.0 * dt);
              h.rig.updateAnim(dt, 'aim_walk', 0.9 * speedMod);
            } else {
              h.rig.updateAnim(dt, 'aim', 0);
            }
          } else if (nearestZ) {
            // Hunt zombies aggressively across the entire city!
            h.rig.alertGroup.visible = true;
            followPathTo(h, nearestZ.x, nearestZ.z, 2.20 * speedMod, dt, null);
            h.rig.updateAnim(dt, 'run', 0.95 * speedMod);
          } else {
            h.rig.alertGroup.visible = false;
            stepPatrol(h, 1.65 * speedMod, dt);
            h.rig.updateAnim(dt, 'walk', 0.85 * speedMod);
          }
        } else {
          h.rig.setJammed(false);
          const gSpec = GUARD_LEVELS[h.level - 1] || GUARD_LEVELS[0];
          h.cooldown = Math.max(0, h.cooldown - dt);
          let sawZombie = null;
          let sawDist = Infinity;
          let bestScore = Infinity;
          for (const z of aliveZombies) {
            if (!z.alive) continue;
            const d = Math.hypot(z.x - h.x, z.z - h.z);
            if (d >= gSpec.range) continue;
            const toZAngle = Math.atan2(z.x - h.x, z.z - h.z);
            const diff = angleDiff(h.yaw, toZAngle);
            if (
              (Math.abs(diff) < 0.95 || d < 4.2) &&
              nav.hasLineOfSight(h.x, h.z, z.x, z.z, 0.18)
            ) {
              const score = d + z.hp * 0.45;
              if (score < bestScore) {
                bestScore = score;
                sawZombie = z;
                sawDist = d;
              }
            }
          }

          if (sawZombie) {
            h.rig.alertGroup.visible = true;
            const targetYaw = Math.atan2(sawZombie.x - h.x, sawZombie.z - h.z);
            h.yaw = turnToward(h.yaw, targetYaw, 18.0 * dt);
            const aimErr = Math.abs(angleDiff(h.yaw, targetYaw));
            h.aimTimer = 0.35;

            if (h.cooldown <= 0 && aimErr < 0.24) {
              state.guardShots += 1;
              if (Math.abs(angleDiff(h.yaw, targetYaw)) > 0.35) {
                state.backwardsShots += 1;
              }
              h.yaw = targetYaw;
              h.cooldown = gSpec.cooldown;
              sawZombie.hp -= gSpec.dmg;
              const stunDur = sawZombie.type === 'titan' ? 0.06 : gSpec.stun;
              sawZombie.stunTimer = Math.max(sawZombie.stunTimer, stunDur);
              const [mx, my, mz] = getMuzzlePos(h, 0.56 + (h.level - 1) * 0.08);
              vfx.spawnBeam(
                mx,
                my,
                mz,
                sawZombie.x,
                0.85,
                sawZombie.z,
                gSpec.beamColor,
                gSpec.beamRadius
              );
              h.rig.triggerMuzzleFlash();
              h.rig.triggerRecoil();
              sfx.playGuardShot(h.level);

              const hitX = sawZombie.x;
              const hitZ = sawZombie.z;
              if (sawZombie.hp <= 0) {
                killZombieByGuard(h, sawZombie);
              }
              if (gSpec.splash > 0) {
                for (const oz of aliveZombies) {
                  if (!oz.alive || oz === sawZombie) continue;
                  if (Math.hypot(oz.x - hitX, oz.z - hitZ) <= gSpec.splash) {
                    oz.hp -= 1.0;
                    const oStun = oz.type === 'titan' ? 0.06 : 0.25;
                    oz.stunTimer = Math.max(oz.stunTimer, oStun);
                    if (oz.hp <= 0) {
                      killZombieByGuard(h, oz);
                    }
                  }
                }
              }
            }

            if (sawZombie.alive && sawDist < 3.6) {
              stepFlee(h, sawZombie, 1.85 * speedMod, dt, true);
              h.rig.updateAnim(dt, 'aim_walk', 0.9 * speedMod);
            } else {
              h.rig.updateAnim(dt, 'aim', 0);
            }
          } else {
            h.rig.alertGroup.visible = false;
            stepPatrol(h, 1.42 * speedMod, dt);
            h.rig.updateAnim(dt, 'walk', 0.85 * speedMod);
          }
        }
      } else if (h.role === 'healer') {
        if (h.jamTimer > 0) {
          h.rig.setJammed(true);
          h.rig.alertGroup.visible = true;
          stepPatrol(h, 1.20 * 0.55, dt);
          h.rig.updateAnim(dt, 'stunned', 0);
        } else {
          h.rig.setJammed(false);
          h.cooldown = Math.max(0, h.cooldown - dt);

          // Find best zombie in healing beam range (prefer zombies converted from humans!)
          let bestTarget = null;
          let bestScore = Infinity;
          for (const z of aliveZombies) {
            if (!z.alive) continue;
            const d = Math.hypot(z.x - h.x, z.z - h.z);
            if (d <= 5.4 && nav.hasLineOfSight(h.x, h.z, z.x, z.z, 0.18)) {
              const score = d - (z.sourceHuman ? 1.5 : 0);
              if (score < bestScore) {
                bestScore = score;
                bestTarget = z;
              }
            }
          }

          if (bestTarget) {
            const targetYaw = Math.atan2(bestTarget.x - h.x, bestTarget.z - h.z);
            h.yaw = turnToward(h.yaw, targetYaw, 16.0 * dt);
            const aimErr = Math.abs(angleDiff(h.yaw, targetYaw));
            h.aimTimer = 0.35;

            if (h.cooldown <= 0 && aimErr < 0.30) {
              if (Math.abs(angleDiff(h.yaw, targetYaw)) > 0.35) {
                state.backwardsShots += 1;
              }
              h.yaw = targetYaw;
              h.cooldown = 2.5;
              bestTarget.hp -= 2;
              bestTarget.stunTimer = bestTarget.type === 'titan' ? 0.06 : 0.35;
              const [mx, my, mz] = getMuzzlePos(h, 0.52);
              vfx.spawnHealBeam(mx, my, mz, bestTarget.x, 0.85, bestTarget.z);
              sfx.playHealBeam();
              if (bestTarget.hp <= 0) {
                cureZombie(bestTarget);
              }
            }
          }

          if (nearestZ && nearestZ.alive && nearestD < 2.3) {
            h.rig.alertGroup.visible = true;
            const keepAim = !!(bestTarget && bestTarget.alive && h.aimTimer > 0);
            stepFlee(h, nearestZ, 1.90 * speedMod, dt, keepAim);
            h.rig.updateAnim(dt, keepAim ? 'aim_walk' : 'run', 0.9 * speedMod);
          } else if (bestTarget && bestTarget.alive) {
            h.rig.alertGroup.visible = false;
            h.rig.updateAnim(dt, 'aim', 0);
          } else if (nearestZ && nearestZ.alive && nearestD >= 5.4 && nearestD < 11.5) {
            h.rig.alertGroup.visible = false;
            followPathTo(h, nearestZ.x, nearestZ.z, 1.50 * speedMod, dt, null);
            h.rig.updateAnim(dt, 'walk', 0.88 * speedMod);
          } else {
            h.rig.alertGroup.visible = false;
            stepPatrol(h, 1.20 * speedMod, dt);
            h.rig.updateAnim(dt, 'walk', 0.78 * speedMod);
          }
        }
      }

      h.rig.root.position.set(h.x, 0.05, h.z);
      h.rig.root.rotation.y = h.yaw;
    }

    // --- Update Zombies ---
    const TITAN_SWING_DUR = 1.35;
    const TITAN_IMPACT_U = 0.60;
    const TITAN_COOLDOWN = 2.85;
    const BIRTH_DUR = 2.4;
    const BIRTH_INTERVAL = 8.5;
    state.titanTargetRole = null;

    let liveMinionsCount = 0;
    let bossCount = 0;
    let bossHpSum = 0;
    let bossMaxHpSum = 0;
    for (const zz of aliveZombies) {
      if (zz.type === 'minion') liveMinionsCount += 1;
      if (zz.type === 'titan') {
        bossCount += 1;
        bossHpSum += Math.max(0, zz.hp);
        bossMaxHpSum += zz.maxHp || ZOMBIE_TYPES.titan.hp;
      }
    }

    for (const z of aliveZombies) {
      if (!z.alive) continue;
      const isTitan = z.type === 'titan';
      const isMinion = z.type === 'minion';
      z.attackCooldown = Math.max(0, z.attackCooldown - dt);
      if (z.frenzyTimer > 0) {
        z.frenzyTimer = Math.max(0, z.frenzyTimer - dt);
      }
      const frenzied = z.frenzyTimer > 0;
      z.rig.setFrenzy(frenzied);
      const frenzyMult = frenzied ? 1.45 : 1.0;

      // Update Boss 3D world-space HP bar & belly-emerging weak zombie
      if (isTitan) {
        z.rig.setBossHp(z.hp, z.maxHp || ZOMBIE_TYPES.titan.hp, true);
        if (z.birthing) {
          z.birthing.timer -= dt;
          z.birthing.oozeAccum += dt;
          const u = Math.max(0, Math.min(1, 1 - z.birthing.timer / BIRTH_DUR));
          const sinY = Math.sin(z.yaw);
          const cosY = Math.cos(z.yaw);
          const fwd = 0.96 + u * 0.92;
          const by = u < 0.55
            ? THREE.MathUtils.lerp(1.22, 0.88, u / 0.55)
            : THREE.MathUtils.lerp(0.88, 0.05, (u - 0.55) / 0.45);
          const bScale = 0.46 + u * 0.54;
          z.birthing.rig.root.position.set(z.x + sinY * fwd, by, z.z + cosY * fwd);
          z.birthing.rig.root.rotation.y = z.yaw;
          z.birthing.rig.root.scale.setScalar(bScale);
          z.birthing.rig.updateAnim(dt, 'shamble', 1.2, 'minion');
          if (z.birthing.oozeAccum >= 0.22) {
            z.birthing.oozeAccum = 0;
            vfx.spawnBirthOoze(z.x + sinY * fwd, by + 0.22, z.z + cosY * fwd);
          }
          if (z.birthing.timer <= 0) {
            const [mx, mz] = nav.snapToWalkable(z.x + sinY * 1.55, z.z + cosY * 1.55, 0.36);
            const mRig = z.birthing.rig;
            mRig.root.scale.setScalar(1.0);
            mRig.root.position.set(mx, 0.05, mz);
            const mSpec = ZOMBIE_TYPES.minion;
            zombies.push({
              type: 'minion',
              x: mx,
              z: mz,
              yaw: z.yaw,
              hp: mSpec.hp,
              maxHp: mSpec.hp,
              speed: mSpec.speed,
              infectRadius: mSpec.infectRadius,
              stunTimer: 0,
              frenzyTimer: 0,
              attackCooldown: 0.35,
              stuckTimer: 0,
              checkX: mx,
              checkZ: mz,
              sourceHuman: null,
              rig: mRig,
              alive: true,
            });
            liveMinionsCount += 1;
            state.minionsBorn += 1;
            vfx.spawnPlacePop(mx, mz, mSpec.color);
            sfx.playMinionBirth();
            z.birthing = null;
            z.birthTimer = BIRTH_INTERVAL;
            onEvent('update');
          }
        } else {
          z.birthTimer = (z.birthTimer ?? 4.0) - dt;
          if (z.birthTimer <= 0 && liveMinionsCount < 16) {
            const mRig = createCharacterRig('zombie', { zombieType: 'minion', isNight: level.mood.isNight }, textures);
            mRig.root.scale.setScalar(0.46);
            mRig.root.position.set(z.x + Math.sin(z.yaw) * 0.96, 1.22, z.z + Math.cos(z.yaw) * 0.96);
            entitiesGroup.add(mRig.root);
            z.birthing = { rig: mRig, timer: BIRTH_DUR, oozeAccum: 0 };
            state.minionsEmerging += 1;
            sfx.playMinionEmerge();
            onEvent('toast', { text: 'CRIA NASCENDO DO BOSS!', kind: 'combo' });
          }
        }
      }

      if (z.stunTimer > 0) {
        z.stunTimer = Math.max(0, z.stunTimer - dt);
        // Never let bullet micro-stuns cancel or freeze an in-progress Titan hammer swing
        if (!(isTitan && (z.swingTimer || 0) > 0)) {
          z.rig.updateAnim(dt, 'stunned', 0, z.type);
          continue;
        }
      }

      let target = null;
      let targetIsBarracks = false;
      let bestD = Infinity;

      if (isTitan) {
        // Titan Boss hunts living guards first, even if civilians are closer!
        for (const h of healthyHumans) {
          if (h.infected || h.dead || h.role !== 'guard' || h.immuneTimer > 0) continue;
          const d = Math.hypot(h.x - z.x, h.z - z.z);
          if (d < bestD) {
            bestD = d;
            target = h;
          }
        }
        if (!target) {
          for (const h of healthyHumans) {
            if (h.infected || h.dead || h.role !== 'guard') continue;
            const d = Math.hypot(h.x - z.x, h.z - z.z);
            if (d < bestD) {
              bestD = d;
              target = h;
            }
          }
        }
        // If no living guards remain, march straight to demolish the nearest active Quartel!
        if (!target && activeBarracks.length > 0) {
          for (const bs of activeBarracks) {
            const d = Math.hypot(bs.item.x - z.x, bs.item.z - z.z);
            if (d < bestD) {
              bestD = d;
              target = bs.item;
              targetIsBarracks = true;
            }
          }
        }
      } else if (isMinion) {
        // Weak zombies born from the Boss specifically hunt citizens (civilians) first!
        for (const h of healthyHumans) {
          if (h.infected || h.dead || h.role !== 'civilian' || h.immuneTimer > 0) continue;
          const d = Math.hypot(h.x - z.x, h.z - z.z);
          if (d < bestD) {
            bestD = d;
            target = h;
          }
        }
        if (!target) {
          for (const h of healthyHumans) {
            if (h.infected || h.dead || h.role !== 'civilian') continue;
            const d = Math.hypot(h.x - z.x, h.z - z.z);
            if (d < bestD) {
              bestD = d;
              target = h;
            }
          }
        }
      }

      if (!target) {
        for (const h of healthyHumans) {
          if (h.infected || h.dead || h.immuneTimer > 0) continue;
          const d = Math.hypot(h.x - z.x, h.z - z.z);
          if (d < bestD) {
            bestD = d;
            target = h;
          }
        }
      }

      // If all remaining humans are temporarily immune, still chase nearest healthy
      if (!target) {
        for (const h of healthyHumans) {
          if (h.infected || h.dead) continue;
          const d = Math.hypot(h.x - z.x, h.z - z.z);
          if (d < bestD) {
            bestD = d;
            target = h;
          }
        }
      }

      // Anti-softlock: when all humans are conquered, hordes siege any remaining active Quartel!
      if (!target && activeBarracks.length > 0) {
        for (const bs of activeBarracks) {
          const d = Math.hypot(bs.item.x - z.x, bs.item.z - z.z);
          if (d < bestD) {
            bestD = d;
            target = bs.item;
            targetIsBarracks = true;
          }
        }
      }

      if (isTitan && target && state.titanTargetRole !== 'guard') {
        state.titanTargetRole = targetIsBarracks ? 'barracks' : (target.role || null);
      }

      // --- Active 2-phase Titan Boss Hammer Swing ---
      if (isTitan && (z.swingTimer || 0) > 0) {
        z.swingTimer = Math.max(0, z.swingTimer - dt);
        const u = 1 - z.swingTimer / TITAN_SWING_DUR;

        if (u < 0.52) {
          // Slight lumbering creep and slow turn during overhead windup (NO destruction yet!)
          if (target && !z.swingLockedStruct) {
            const desiredYaw = Math.atan2(target.x - z.x, target.z - z.z);
            z.yaw = turnToward(z.yaw, desiredYaw, 1.4 * dt);
          }
          const creep = z.speed * 0.12 * frenzyMult;
          nav.resolveMove(z, Math.sin(z.yaw) * creep * dt, Math.cos(z.yaw) * creep * dt, 0.34);
        }

        if (u >= TITAN_IMPACT_U && !z.swingImpactFired) {
          z.swingImpactFired = true;
          state.titanImpacts += 1;

          const impX = z.x + Math.sin(z.yaw) * 2.55;
          const impZ = z.z + Math.cos(z.yaw) * 2.55;

          // Boss KILLS humans in front of the hammer blow or crushed at its feet (does NOT infect!)
          for (const h of healthyHumans) {
            if (h.infected || h.dead) continue;
            const dImp = Math.hypot(h.x - impX, h.z - impZ);
            const dBody = Math.hypot(h.x - z.x, h.z - z.z);
            if (dImp <= z.infectRadius || dBody <= 1.75) {
              killHumanByTitan(h);
            }
          }

          // Smash buildings, Quartéis, landmarks, cars & props caught in the hammer's blast radius
          let anyDestroyed = false;
          let anyBigDestroyed = false;
          let barracksDown = false;
          let bigLabel = 'PRÉDIO';
          if (world?.destructibles?.length) {
            for (const d of world.destructibles) {
              if (d.destroyed) continue;
              const structHalf = d.isBig ? Math.max(d.w || 3.2, d.d || 3.2) * 0.5 : 0.75;
              if (Math.hypot(d.x - impX, d.z - impZ) <= structHalf + 2.35) {
                const res = world.damageStructure(d, 2);
                if (res.hit) {
                  vfx.spawnBuildingCollapseVFX(
                    res.x,
                    res.z,
                    d.w || 1.6,
                    d.d || 1.6,
                    d.h || 2.0,
                    res.wallColor,
                    res.roofColor,
                    res.isBig,
                    res.destroyed
                  );
                }
                if (res.destroyed) {
                  anyDestroyed = true;
                  state.destroyedCount += 1;
                  if (res.isBig) {
                    state.destroyedBuildings += 1;
                    anyBigDestroyed = true;
                    if (d.kind === 'barracks') {
                      bigLabel = 'QUARTEL';
                      barracksDown = true;
                      state.bioEnergy = Math.min(state.maxBioEnergy, state.bioEnergy + 20);
                      state.barracksActive = barracksList.filter((b) => !b.item.destroyed).length;
                    } else {
                      bigLabel = d.kind === 'clockTower' ? 'FAROL' : d.kind === 'fountain' ? 'CHAFARIZ' : 'PRÉDIO';
                      state.bioEnergy = Math.min(state.maxBioEnergy, state.bioEnergy + 10);
                    }
                  }
                  if (res.aabb) {
                    nav.removeObstacleAt(res.x, res.z, res.aabb);
                    flowAccum = 99;
                  }
                }
              }
            }
          }

          vfx.spawnTitanHammerImpact(impX, impZ, anyBigDestroyed);
          if (!anyBigDestroyed) {
            world?.spawnImpactCrater?.(impX, impZ);
          }
          onEvent('shake', anyBigDestroyed ? 0.52 : 0.34);
          if (barracksDown) {
            sfx.playBarracksDestroyed();
            onEvent('toast', { text: 'QUARTEL DESTRUÍDO! +20 BIO', kind: 'error' });
            onEvent('update');
            checkWinCondition();
          } else {
            sfx.playTitanSmash(anyBigDestroyed || anyDestroyed);
            if (anyBigDestroyed) {
              onEvent('toast', { text: `${bigLabel} DESTRUÍDO! +10 BIO`, kind: 'error' });
              onEvent('update');
            } else if (anyDestroyed) {
              onEvent('update');
            }
          }
        }

        z.rig.root.position.set(z.x, 0.05, z.z);
        z.rig.root.rotation.y = z.yaw;
        z.rig.updateAnim(dt, 'shamble', frenzyMult, z.type);
        continue;
      }

      const lured =
        lureZone &&
        Math.hypot(z.x - lureZone.x, z.z - lureZone.z) <= 11.0 &&
        (!target || bestD > 2.2);

      if (lured || target) {
        let dirX = 0;
        let dirZ = 0;
        let blockingStruct = null;

        if (lured && lureZone.field) {
          const flow = nav.sampleFlow(lureZone.field, z.x, z.z);
          if (flow) {
            dirX = flow[0];
            dirZ = flow[1];
          } else {
            const dx = lureZone.x - z.x;
            const dz = lureZone.z - z.z;
            const dist = Math.hypot(dx, dz) || 1;
            dirX = dx / dist;
            dirZ = dz / dist;
          }
        } else if (target) {
          const directLOS = !targetIsBarracks && nav.hasLineOfSight(z.x, z.z, target.x, target.z, 0.30);
          if (directLOS) {
            const dx = target.x - z.x;
            const dz = target.z - z.z;
            const dist = Math.hypot(dx, dz) || 1;
            dirX = dx / dist;
            dirZ = dz / dist;
            if (isTitan) z.titanPath = [];
          } else if (isTitan) {
            blockingStruct = targetIsBarracks ? target : findBlockingDestructible(z.x, z.z, target.x, target.z);
            if (blockingStruct && !segmentHitsWater(z.x, z.z, blockingStruct.x, blockingStruct.z)) {
              // Smash straight through blocking buildings/Quartéis/cars/landmarks on dry land!
              const dx = blockingStruct.x - z.x;
              const dz = blockingStruct.z - z.z;
              const dist = Math.hypot(dx, dz) || 1;
              dirX = dx / dist;
              dirZ = dz / dist;
            } else {
              // Follow bridge-aware A* path across canals toward the hunted guard or Quartel!
              const pKey = `${Math.round(target.x * 0.5)},${Math.round(target.z * 0.5)}`;
              z.titanPathTimer = (z.titanPathTimer || 0) - dt;
              if (z.titanPathKey !== pKey || !z.titanPath || z.titanPath.length === 0 || z.titanPathTimer <= 0) {
                z.titanPath = nav.findPath(z.x, z.z, target.x, target.z);
                z.titanPathKey = pKey;
                z.titanPathTimer = 0.5;
              }
              while (z.titanPath.length > 0 && Math.hypot(z.titanPath[0][0] - z.x, z.titanPath[0][1] - z.z) < 0.65) {
                z.titanPath.shift();
              }
              const wp = z.titanPath[0] || [target.x, target.z];
              const dx = wp[0] - z.x;
              const dz = wp[1] - z.z;
              const dist = Math.hypot(dx, dz) || 1;
              dirX = dx / dist;
              dirZ = dz / dist;
            }
          } else if (targetIsBarracks) {
            const dx = target.x - z.x;
            const dz = target.z - z.z;
            const dist = Math.hypot(dx, dz) || 1;
            dirX = dx / dist;
            dirZ = dz / dist;
          } else if (humanFlow) {
            const flow = nav.sampleFlow(humanFlow, z.x, z.z);
            if (flow) {
              dirX = flow[0];
              dirZ = flow[1];
            } else {
              const dx = target.x - z.x;
              const dz = target.z - z.z;
              const dist = Math.hypot(dx, dz) || 1;
              dirX = dx / dist;
              dirZ = dz / dist;
            }
          }
        }

        // Gentle separation so hordes fan out organically
        let sepX = 0;
        let sepZ = 0;
        for (const o of aliveZombies) {
          if (o === z || !o.alive) continue;
          const odx = z.x - o.x;
          const odz = z.z - o.z;
          const od = Math.hypot(odx, odz);
          if (od > 0.001 && od < 0.85) {
            sepX += (odx / od) * (0.85 - od) * 1.4;
            sepZ += (odz / od) * (0.85 - od) * 1.4;
          }
        }

        const vx = dirX + sepX * (isTitan ? 0.14 : 0.42);
        const vz = dirZ + sepZ * (isTitan ? 0.14 : 0.42);
        const vl = Math.hypot(vx, vz) || 1;
        const spd = z.speed * frenzyMult;
        nav.resolveMove(z, (vx / vl) * spd * dt, (vz / vl) * spd * dt, isTitan ? 0.34 : 0.32);
        if (Math.hypot(dirX, dirZ) > 0.01) {
          z.yaw = isTitan ? turnToward(z.yaw, Math.atan2(dirX, dirZ), 5.5 * dt) : Math.atan2(dirX, dirZ);
        }

        if (isTitan) {
          z.stepAccum = (z.stepAccum || 0) + dt;
          if (z.stepAccum >= 1.1) {
            z.stepAccum = 0;
            vfx.spawnTitanStep(z.x, z.z);
            onEvent('shake', 0.07);
          }
        }

        updateWatchdog(z, dt, () => {
          if (isTitan) {
            z.titanPath = [];
            z.titanPathKey = '';
          }
          const fld = lured && lureZone.field ? lureZone.field : humanFlow;
          if (fld) {
            const f = nav.sampleFlow(fld, z.x, z.z);
            if (f) nav.resolveMove(z, f[0] * 0.55, f[1] * 0.55, 0.32);
          }
        });

        // Titan Boss slow telegraphed hammer windup trigger (destruction/kill occurs ONLY at impact u >= 0.60!)
        if (isTitan && z.attackCooldown <= 0) {
          let strikeTarget = null;
          let lockedStruct = false;

          if (!targetIsBarracks && target && bestD <= 3.6 && !target.dead) {
            strikeTarget = target;
          }

          if (!strikeTarget) {
            let nearFrontD = Infinity;
            for (const h of healthyHumans) {
              if (h.infected || h.dead) continue;
              const dh = Math.hypot(h.x - z.x, h.z - z.z);
              if (dh <= 2.9 && Math.abs(angleDiff(z.yaw, Math.atan2(h.x - z.x, h.z - z.z))) < 1.25 && dh < nearFrontD) {
                nearFrontD = dh;
                strikeTarget = h;
              }
            }
          }

          if (!strikeTarget && world?.destructibles?.length) {
            if (blockingStruct && !blockingStruct.destroyed) {
              const reachB = blockingStruct.isBig
                ? Math.max(blockingStruct.w || 3.2, blockingStruct.d || 3.2) * 0.5 + 2.5
                : 3.2;
              if (Math.hypot(blockingStruct.x - z.x, blockingStruct.z - z.z) <= reachB) {
                strikeTarget = blockingStruct;
                lockedStruct = true;
              }
            }
            if (!strikeTarget) {
              let bestSD = Infinity;
              for (const d of world.destructibles) {
                if (d.destroyed) continue;
                const reach = d.isBig ? Math.max(d.w || 3.2, d.d || 3.2) * 0.5 + 2.5 : 3.2;
                const dd = Math.hypot(d.x - z.x, d.z - z.z);
                if (dd <= reach && Math.abs(angleDiff(z.yaw, Math.atan2(d.x - z.x, d.z - z.z))) < 1.2 && dd < bestSD) {
                  bestSD = dd;
                  strikeTarget = d;
                  lockedStruct = true;
                }
              }
            }
          }

          if (strikeTarget) {
            z.yaw = Math.atan2(strikeTarget.x - z.x, strikeTarget.z - z.z);
            z.swingTimer = TITAN_SWING_DUR;
            z.swingImpactFired = false;
            z.swingLockedStruct = lockedStruct;
            z.attackCooldown = TITAN_COOLDOWN;
            state.titanSwings += 1;
            z.rig.triggerHammerSwing(TITAN_SWING_DUR);
            sfx.playTitanWindup();
          }
        } else if (!isTitan && targetIsBarracks && target && z.attackCooldown <= 0) {
          // Regular horde zombie siege attack on remaining Quartel (anti-softlock!)
          const halfE = Math.max(target.w || 3.4, target.d || 2.8) * 0.5;
          if (bestD <= halfE + 1.5) {
            z.attackCooldown = 1.2;
            const res = world.damageStructure(target, 1);
            if (res.hit) {
              vfx.spawnBuildingCollapseVFX(res.x, res.z, target.w || 3.4, target.d || 2.8, target.h || 3.2, res.wallColor, res.roofColor, true, res.destroyed);
            }
            if (res.destroyed) {
              state.destroyedCount += 1;
              state.destroyedBuildings += 1;
              state.bioEnergy = Math.min(state.maxBioEnergy, state.bioEnergy + 20);
              state.barracksActive = barracksList.filter((b) => !b.item.destroyed).length;
              if (res.aabb) {
                nav.removeObstacleAt(res.x, res.z, res.aabb);
                flowAccum = 99;
              }
              sfx.playBarracksDestroyed();
              onEvent('toast', { text: 'QUARTEL DESTRUÍDO! +20 BIO', kind: 'error' });
              onEvent('update');
              checkWinCondition();
            }
          }
        } else if (!isTitan && !targetIsBarracks && target && bestD <= z.infectRadius && z.attackCooldown <= 0 && target.immuneTimer <= 0) {
          // Regular infection check (Brute slams in area!)
          if (z.type === 'brute') {
            z.attackCooldown = 0.78;
            sfx.playBruteSlam();
            for (const h of healthyHumans) {
              if (!h.infected && !h.dead && h.immuneTimer <= 0 && Math.hypot(h.x - z.x, h.z - z.z) <= z.infectRadius + 0.35) {
                infectHuman(h, true);
              }
            }
          } else {
            infectHuman(target, false);
          }
        }
      }

      z.rig.root.position.set(z.x, 0.05, z.z);
      z.rig.root.rotation.y = z.yaw;
      z.rig.updateAnim(dt, 'shamble', frenzyMult, z.type);
    }

    state.bossAlive = bossCount > 0;
    state.bossCount = bossCount;
    state.bossHp = Math.ceil(bossHpSum);
    state.bossMaxHp = Math.ceil(bossMaxHpSum);

    onEvent('tick');
  }

  function getEntitiesSnapshot() {
    return {
      humans: humans
        .filter((h) => !h.infected && !h.dead)
        .map((h) => ({
          id: h.id,
          role: h.role,
          x: Number(h.x.toFixed(2)),
          z: Number(h.z.toFixed(2)),
          yaw: Number(h.yaw.toFixed(2)),
          aiming: h.aimTimer > 0,
          panic: h.panic,
          immune: h.immuneTimer > 0,
          level: h.level,
          xp: h.xp,
          kills: h.kills,
          jammed: h.jamTimer > 0,
          lastStand: !!h.lastStand,
        })),
      zombies: zombies
        .filter((z) => z.alive)
        .map((z) => ({
          type: z.type,
          x: Number(z.x.toFixed(2)),
          z: Number(z.z.toFixed(2)),
          yaw: Number(z.yaw.toFixed(2)),
          hp: Number(z.hp.toFixed(2)),
          maxHp: Number((z.maxHp || ZOMBIE_TYPES[z.type]?.hp || z.hp).toFixed(2)),
          fromHuman: !!z.sourceHuman,
          frenzy: z.frenzyTimer > 0,
          swinging: (z.swingTimer || 0) > 0,
          birthing: !!z.birthing,
        })),
    };
  }

  function dispose() {
    for (const z of zombies) {
      if (z.birthing?.rig) z.birthing.rig.dispose?.();
      z.rig?.dispose?.();
    }
    for (const pz of state.placedZombies) {
      pz.rig?.dispose?.();
    }
    for (const h of humans) {
      h.rig?.dispose?.();
    }
    scene.remove(entitiesGroup);
    scene.remove(placementRingsGroup);
    ringMats.forEach((m) => m.dispose());
  }

  return {
    state,
    isWalkable: nav.isWalkable,
    canPlaceAt,
    placeZombie,
    removeZombieNear,
    clearPlaced,
    startOutbreak,
    useAction,
    update,
    getEntitiesSnapshot,
    dispose,
  };
}
