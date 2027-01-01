import * as THREE from 'three';
import { createTextureLibrary } from './graphics/textures.js';
import { createRendererPipeline, buildLevelWorld } from './graphics/worldBuilder.js';
import { createVFXSystem } from './graphics/vfx.js';
import {
  LEVELS,
  ZOMBIE_TYPES,
  PLACEABLE_ZOMBIE_KEYS,
  TACTICAL_ACTIONS,
  getDefaultConfigForLevel,
  buildConfiguredLevel,
} from './game/levels.js';
import { createSimulation } from './game/simulation.js';
import { createSFX } from './audio/sfx.js';

const STORAGE_KEY = 'surto_na_vila_progress_v1';
const CONFIG_STORAGE_KEY = 'surto_na_vila_config_v1';
const MODE_STORAGE_KEY = 'surto_na_vila_mode_v1';

function loadJSON(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}');
  } catch {
    return {};
  }
}

function saveJSON(key, p) {
  try {
    localStorage.setItem(key, JSON.stringify(p));
  } catch {}
}

function formatElapsed(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function zombieIconSVG(type) {
  if (type === 'titan') {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><rect x="3" y="4" width="18" height="8" rx="1.6" fill="#9cff4a" stroke="#223a16" stroke-width="1.3"/><rect x="4.5" y="5.5" width="3" height="5" rx="0.6" fill="#ff7a45"/><rect x="16.5" y="5.5" width="3" height="5" rx="0.6" fill="#ff7a45"/><path d="M10.4 12h3.2v8.8a1.2 1.2 0 0 1-1.2 1.2h-.8a1.2 1.2 0 0 1-1.2-1.2V12z" fill="#6b5b4e" stroke="#223a16" stroke-width="1.1"/><path d="M8.5 7.5l2.5 2 2.2-1.5 2 2" stroke="#1e2d18" stroke-width="1.2" stroke-linecap="round"/></svg>`;
  }
  if (type === 'sprinter') {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="#ffe147"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/></svg>`;
  }
  if (type === 'brute') {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="#46ffb0"><path d="M12 2l8 4v6c0 5.2-3.4 9.5-8 10-4.6-.5-8-4.8-8-10V6l8-4zm0 4.2L7 8.7V12c0 3.7 2.2 6.8 5 7.7 2.8-.9 5-4 5-7.7V8.7l-5-2.5z"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="#62ff66"><circle cx="12" cy="12" r="8" fill="none" stroke="#62ff66" stroke-width="2.2"/><circle cx="9" cy="11" r="2.1"/><circle cx="15" cy="11" r="2.1"/><path d="M8.5 16h7" stroke="#62ff66" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function actionIconSVG(id, color) {
  if (id === 'lure') {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.8" fill="${color}"/></svg>`;
  }
  if (id === 'frenzy') {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="${color}"><path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/></svg>`;
  }
  if (id === 'emp') {
    return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12a10 10 0 0 1 20 0"/><path d="M6 12a6 6 0 0 1 12 0"/><circle cx="12" cy="12" r="2" fill="${color}"/><line x1="12" y1="14" x2="12" y2="21"/></svg>`;
  }
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="${color}" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`;
}

function initGame() {
  const canvas = document.getElementById('game-canvas');
  const pipeline = createRendererPipeline(canvas);
  const textures = createTextureLibrary();
  const sfx = createSFX();

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 320);

  let ultraQuality = true;
  let currentLevelIdx = 0;
  let activeLevel = LEVELS[0];
  let inTitleScreen = true;
  let gameMode = (() => {
    try {
      return localStorage.getItem(MODE_STORAGE_KEY) === 'barracks' ? 'barracks' : 'classic';
    } catch {
      return 'classic';
    }
  })();
  let hudMinimized = false;
  let selectedZombieType = 'walker';
  let selectedAction = null;
  let progress = loadJSON(STORAGE_KEY);
  let customConfigs = loadJSON(CONFIG_STORAGE_KEY);
  let draftConfig = null;
  let wasPausedBeforeModal = false;

  let activeWorld = null;
  let activeVfx = null;
  let activeSim = null;

  // Camera orbit rig
  const camState = {
    target: new THREE.Vector3(0, 0, 0),
    desiredTarget: new THREE.Vector3(0, 0, 0),
    distance: 31,
    desiredDistance: 31,
    angle: 0.56,
    desiredAngle: 0.56,
    pitch: 0.82,
    shake: 0,
  };

  // DOM refs
  const titleScreen = document.getElementById('title-screen');
  const modeBtns = [...document.querySelectorAll('.mode-pill')];
  const levelPicker = document.getElementById('level-picker');
  const btnTitleConfig = document.getElementById('btn-title-config');
  const btnPlay = document.getElementById('btn-play');
  const hud = document.getElementById('hud');
  const btnRestoreHud = document.getElementById('btn-restore-hud');
  const restoreDomPct = document.getElementById('restore-dom-pct');
  const hudLevelName = document.getElementById('hud-level-name');
  const hudTimer = document.getElementById('hud-timer');
  const hudDomPct = document.getElementById('hud-dom-pct');
  const hudProgressFill = document.getElementById('hud-progress-fill');
  const hudInfectedText = document.getElementById('hud-infected-text');
  const hudBarracksBadge = document.getElementById('hud-barracks-badge');
  const bossHpBar = document.getElementById('boss-hp-bar');
  const bossHpText = document.getElementById('boss-hp-text');
  const bossHpFill = document.getElementById('boss-hp-fill');
  const hudDefendersPill = document.getElementById('hud-defenders-pill');
  const btnConfig = document.getElementById('btn-config');
  const btnQuality = document.getElementById('btn-quality');
  const btnSpeed = document.getElementById('btn-speed');
  const btnSound = document.getElementById('btn-sound');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const btnMenu = document.getElementById('btn-menu');
  const btnMinHud = document.getElementById('btn-min-hud');
  const btnRotLeft = document.getElementById('btn-rot-left');
  const btnRotRight = document.getElementById('btn-rot-right');
  const btnCamReset = document.getElementById('btn-cam-reset');
  const dockPlanning = document.getElementById('dock-planning');
  const dockRunning = document.getElementById('dock-running');
  const zombieCards = document.getElementById('zombie-cards');
  const btnClear = document.getElementById('btn-clear');
  const btnLaunch = document.getElementById('btn-launch');
  const actionHint = document.getElementById('action-hint');
  const actionCardsEl = document.getElementById('action-cards');
  const bioValue = document.getElementById('bio-value');
  const bioMiniFill = document.getElementById('bio-mini-fill');
  const comboBadge = document.getElementById('combo-badge');
  const btnRestartRun = document.getElementById('btn-restart-run');
  const configModal = document.getElementById('config-modal');
  const configLevelName = document.getElementById('config-level-name');
  const configZombiesEl = document.getElementById('config-zombies');
  const configDefendersEl = document.getElementById('config-defenders');
  const btnCfgReset = document.getElementById('btn-cfg-reset');
  const btnCfgCancel = document.getElementById('btn-cfg-cancel');
  const btnCfgApply = document.getElementById('btn-cfg-apply');
  const presetBtns = [...document.querySelectorAll('.preset-btn')];
  const resultModal = document.getElementById('result-modal');
  const resultStars = document.getElementById('result-stars');
  const resultTitle = document.getElementById('result-title');
  const resultDesc = document.getElementById('result-desc');
  const btnModalMenu = document.getElementById('btn-modal-menu');
  const btnModalRetry = document.getElementById('btn-modal-retry');
  const btnModalNext = document.getElementById('btn-modal-next');
  const toastEl = document.getElementById('toast');

  let toastTimer = null;
  function showToast(text, kind = 'combo', duration = 1700) {
    toastEl.textContent = text;
    toastEl.className = kind === 'error' ? 'error' : kind === 'guard' ? 'guard' : kind === 'healer' ? 'healer' : '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), duration);
  }

  function getLevelConfig(idx) {
    const base = LEVELS[idx];
    const def = getDefaultConfigForLevel(base);
    return { ...def, ...(customConfigs[idx] || {}) };
  }

  function getMaxZoomDistance() {
    return Math.max(54, Math.max(activeLevel.width, activeLevel.depth) * 1.85);
  }

  // Invalid tap marker mesh (quick red X feedback)
  let invalidRing = null;
  let invalidTimer = 0;

  // Build live tactical action cards ONCE and update them cleanly every tick
  const actionEls = {};
  function buildActionCards() {
    actionCardsEl.innerHTML = '';
    for (const act of TACTICAL_ACTIONS) {
      const btn = document.createElement('button');
      btn.className = 'act-card';
      btn.style.setProperty('--act-col', act.color);
      btn.innerHTML = `
        <div class="act-icon" style="border-color:${act.color}66; background:${act.color}20;">
          ${actionIconSVG(act.id, act.color)}
        </div>
        <div class="act-name">${act.name}</div>
        <div class="act-cost">${act.cost} BIO</div>
        <div class="act-cd hidden"></div>
      `;
      btn.addEventListener('click', () => {
        sfx.unlock();
        if (!activeSim || activeSim.state.phase !== 'running') return;
        const st = activeSim.state;
        const cd = st.actionCooldowns[act.id] || 0;
        if (cd > 0) {
          sfx.playError();
          showToast(`${act.name} em recarga (${Math.ceil(cd)}s)`, 'error', 1000);
          return;
        }
        if (st.bioEnergy < act.cost) {
          sfx.playError();
          showToast(`Precisa de ${act.cost} BIO!`, 'error', 1000);
          return;
        }
        sfx.playClick();
        selectedAction = selectedAction === act.id ? null : act.id;
        updateLiveCounters();
      });
      actionCardsEl.appendChild(btn);
      actionEls[act.id] = {
        btn,
        cdEl: btn.querySelector('.act-cd'),
        spec: act,
      };
    }
  }
  buildActionCards();

  function setHudMinimized(val) {
    hudMinimized = !!val;
    hud.classList.toggle('hud-minimized', hudMinimized);
    btnRestoreHud.classList.toggle('hidden', !hudMinimized);
  }

  function renderModePicker() {
    modeBtns.forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === gameMode);
    });
  }

  function renderLevelPicker() {
    levelPicker.innerHTML = '';
    LEVELS.forEach((lv, idx) => {
      const cfg = getLevelConfig(idx);
      const totalPop = (cfg.civilians || 0) + (cfg.guards || 0) + (cfg.healers || 0);
      const chip = document.createElement('button');
      chip.className = `level-chip ${idx === currentLevelIdx ? 'active' : ''}`;
      const starsEarned = progress[lv.id] || 0;
      const starStr = '★'.repeat(starsEarned) + '☆'.repeat(3 - starsEarned);
      const bCount = gameMode === 'barracks' ? (lv.barracksIndices?.length || 0) : 0;
      const popLabel = bCount > 0 ? `${totalPop} hab. • ${bCount} Quart.` : `${totalPop} hab.`;
      chip.innerHTML = `
        <div class="lc-num">FASE ${idx + 1}</div>
        <div class="lc-name">${lv.name.replace('Praça do ', '').replace('Bairro das ', '')}</div>
        <div class="lc-mood">${lv.subtitle}</div>
        <div class="lc-pop">${popLabel}</div>
        <div class="lc-stars">${starStr}</div>
      `;
      chip.addEventListener('click', () => {
        sfx.unlock();
        sfx.playClick();
        currentLevelIdx = idx;
        renderLevelPicker();
        loadLevel(idx, true);
      });
      levelPicker.appendChild(chip);
    });
  }

  function applyRecommendedCamera(lv) {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.fov = aspect < 0.7 ? 54 : aspect < 1.0 ? 48 : 42;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const portraitBoost = aspect < 0.7 ? 1.48 : aspect < 1.0 ? 1.2 : 0.88;
    const rc = lv.recommendedCamera;
    camState.desiredTarget.set(...rc.target);
    camState.target.copy(camState.desiredTarget);
    camState.desiredDistance = rc.distance * portraitBoost;
    camState.distance = camState.desiredDistance;
    camState.desiredAngle = rc.angle;
    camState.angle = rc.angle;
    camState.pitch = rc.pitch;
  }

  function loadLevel(idx, stayOnTitle = false) {
    currentLevelIdx = idx;
    selectedAction = null;
    setHudMinimized(false);
    const baseLv = LEVELS[idx];
    const lv = buildConfiguredLevel(baseLv, customConfigs[idx] || null, gameMode);
    activeLevel = lv;

    if (activeSim) {
      activeSim.dispose();
      activeSim = null;
    }
    if (activeVfx) {
      activeVfx.dispose();
      activeVfx = null;
    }

    activeWorld = buildLevelWorld(lv, textures, ultraQuality, pipeline.renderer);
    const weatherMode = lv.id === 1 ? 'rain' : lv.id === 2 ? 'harbor' : 'sunny';
    activeVfx = createVFXSystem(
      activeWorld.scene,
      lv.mood.isNight,
      textures.particleOrb,
      weatherMode,
      Math.max(lv.width, lv.depth)
    );

    invalidRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 20),
      new THREE.MeshBasicMaterial({
        color: '#ff4b4b',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    invalidRing.rotation.x = -Math.PI / 2;
    invalidRing.position.y = 0.14;
    invalidRing.visible = false;
    activeWorld.scene.add(invalidRing);

    activeSim = createSimulation({
      level: lv,
      world: activeWorld,
      scene: activeWorld.scene,
      textures,
      vfx: activeVfx,
      sfx,
      onEvent: handleSimEvent,
    });

    selectedZombieType = PLACEABLE_ZOMBIE_KEYS.find((k) => (lv.zombies[k] || 0) > 0) || 'walker';

    pipeline.setupComposer(activeWorld.scene, camera);
    applyRecommendedCamera(lv);
    resultModal.classList.add('hidden');
    configModal.classList.add('hidden');
    bossHpBar.classList.add('hidden');

    inTitleScreen = stayOnTitle;
    titleScreen.classList.toggle('hidden', !stayOnTitle);
    hud.classList.toggle('hidden', stayOnTitle);

    updateHUD();
  }

  function handleSimEvent(type, payload) {
    if (type === 'toast') {
      showToast(payload.text, payload.kind);
    } else if (type === 'shake') {
      camState.shake = Math.max(camState.shake, payload);
    } else if (type === 'tick') {
      updateLiveCounters();
    } else if (type === 'win') {
      selectedAction = null;
      setHudMinimized(false);
      const lv = activeLevel;
      if ((progress[lv.id] || 0) < payload.stars) {
        progress[lv.id] = payload.stars;
        saveJSON(STORAGE_KEY, progress);
      }
      resultStars.textContent = '★'.repeat(payload.stars) + '☆'.repeat(3 - payload.stars);
      resultTitle.textContent = 'CIDADE DOMINADA!';
      const killedTxt = payload.killedCount > 0 ? ` • ${payload.killedCount} esmagados` : '';
      resultDesc.textContent = `100% de domínio em ${lv.name} (${formatElapsed(payload.elapsed)} • ${payload.infectedCount} infectados${killedTxt}).`;
      btnModalNext.classList.toggle('hidden', currentLevelIdx >= LEVELS.length - 1);
      resultModal.classList.remove('hidden');
      renderLevelPicker();
      updateHUD();
    } else if (type === 'lose') {
      selectedAction = null;
      setHudMinimized(false);
      const st = activeSim?.state;
      resultStars.textContent = '☆☆☆';
      resultTitle.textContent = 'SURTO CONTIDO';
      const domTxt = st ? ` Você atingiu ${st.dominationPct}% de domínio (${st.infectedCount + st.killedCount}/${st.totalHumans}).` : '';
      resultDesc.textContent = `${payload.reason || 'Tente outro ponto estratégico!'}${domTxt}`;
      btnModalNext.classList.add('hidden');
      resultModal.classList.remove('hidden');
      updateHUD();
    } else {
      updateHUD();
    }
  }

  // Fast DOM update safe to run every simulation frame (zero innerHTML rebuilds!)
  function updateLiveCounters() {
    if (!activeSim) return;
    const lv = activeLevel;
    const st = activeSim.state;

    hudLevelName.textContent = lv.name;
    hudTimer.textContent = st.phase === 'planning' ? '∞' : formatElapsed(st.elapsed);

    const conquered = st.infectedCount + st.killedCount;
    const pct = Math.min(100, (conquered / Math.max(1, st.totalHumans)) * 100);
    hudProgressFill.style.width = `${pct.toFixed(1)}%`;
    hudDomPct.textContent = `${st.dominationPct}% DOMÍNIO`;
    hudDomPct.className = `hud-dom-pct${st.dominationPct >= 75 ? ' high' : st.dominationPct >= 40 ? ' mid' : ''}`;
    hudInfectedText.textContent = `${conquered}/${st.totalHumans}`;
    restoreDomPct.textContent = `${st.dominationPct}%`;

    if (st.barracksTotal > 0) {
      hudBarracksBadge.textContent = `QUARTÉIS: ${st.barracksActive}/${st.barracksTotal}`;
      hudBarracksBadge.classList.remove('hidden');
    } else {
      hudBarracksBadge.classList.add('hidden');
    }

    if (st.phase === 'running' && st.bossAlive && st.bossMaxHp > 0) {
      bossHpBar.classList.remove('hidden');
      const hpRatio = Math.max(0, Math.min(1, st.bossHp / st.bossMaxHp));
      bossHpFill.style.width = `${(hpRatio * 100).toFixed(1)}%`;
      bossHpFill.style.backgroundColor = hpRatio > 0.55 ? '#3ee86c' : hpRatio > 0.25 ? '#f2be35' : '#f0483e';
      bossHpText.textContent = `${st.bossHp} / ${st.bossMaxHp} HP`;
    } else {
      bossHpBar.classList.add('hidden');
    }

    activeWorld.setInfectionAtmosphere(pct / 100);
    activeVfx.setInfectionRatio(pct / 100);

    if (st.phase === 'running') {
      const bioInt = Math.floor(st.bioEnergy);
      bioValue.textContent = `${bioInt}`;
      bioMiniFill.style.width = `${Math.min(100, (st.bioEnergy / st.maxBioEnergy) * 100).toFixed(1)}%`;

      if (st.lastStandActive) {
        comboBadge.textContent = 'ÚLTIMO GUARDA!';
        comboBadge.classList.add('last-stand');
      } else {
        comboBadge.classList.remove('last-stand');
        const statusBits = [];
        if (st.combo >= 2) statusBits.push(`COMBO x${st.combo}!`);
        if (st.killedCount > 0) statusBits.push(`☠${st.killedCount}`);
        if (st.maxGuardLevel > 1) statusBits.push(`G.NV${st.maxGuardLevel}`);
        comboBadge.textContent = statusBits.length > 0 ? statusBits.join(' • ') : 'SURTO ATIVO';
      }

      if (selectedAction) {
        const spec = TACTICAL_ACTIONS.find((a) => a.id === selectedAction);
        if (!spec || (st.actionCooldowns[selectedAction] || 0) > 0 || st.bioEnergy < spec.cost) {
          selectedAction = null;
        }
      }

      if (selectedAction) {
        const spec = TACTICAL_ACTIONS.find((a) => a.id === selectedAction);
        actionHint.textContent = spec.hint;
        actionHint.classList.remove('hidden');
      } else {
        actionHint.classList.add('hidden');
      }

      for (const id of Object.keys(actionEls)) {
        const { btn, cdEl, spec } = actionEls[id];
        const cd = st.actionCooldowns[id] || 0;
        const armed = selectedAction === id;
        const cantAfford = st.bioEnergy < spec.cost;
        btn.classList.toggle('armed', armed);
        btn.classList.toggle('disabled', cd > 0 || cantAfford);
        if (cd > 0) {
          cdEl.textContent = `${Math.ceil(cd)}s`;
          cdEl.classList.remove('hidden');
        } else {
          cdEl.classList.add('hidden');
        }
      }
    }
  }

  function updateHUD() {
    if (!activeSim) return;
    const lv = activeLevel;
    const st = activeSim.state;

    updateLiveCounters();

    const cLbl = `${st.civilianCount} ${st.civilianCount === 1 ? 'Civil' : 'Civis'}`;
    const gLbl = `${st.guardCount} ${st.guardCount === 1 ? 'Guarda' : 'Guardas'}`;
    const hLbl = `${st.healerCount} ${st.healerCount === 1 ? 'Curandeiro' : 'Curandeiros'}`;
    const bLbl = st.barracksTotal > 0 ? ` • ${st.barracksTotal} ${st.barracksTotal === 1 ? 'Quartel' : 'Quartéis'}` : '';
    hudDefendersPill.textContent = `${cLbl} • ${gLbl} • ${hLbl}${bLbl}`;

    const planning = st.phase === 'planning';
    dockPlanning.classList.toggle('hidden', !planning);
    dockRunning.classList.toggle('hidden', planning);
    btnSpeed.classList.toggle('hidden', st.phase !== 'running');
    btnSpeed.textContent = `${st.speedMult}×`;

    if (!planning) return;

    // Ensure selected zombie type has stock or auto-switch
    if ((st.remaining[selectedZombieType] || 0) <= 0) {
      const next = PLACEABLE_ZOMBIE_KEYS.find((k) => (st.remaining[k] || 0) > 0);
      if (next) selectedZombieType = next;
    }

    // Rebuild compact zombie cards only on planning updates (placeable types only — never 'minion'!)
    zombieCards.innerHTML = '';
    for (const k of PLACEABLE_ZOMBIE_KEYS) {
      const spec = ZOMBIE_TYPES[k];
      const initialCount = lv.zombies[k] || 0;
      if (!spec || initialCount === 0) continue;
      const rem = st.remaining[k] || 0;
      const card = document.createElement('button');
      card.className = `z-card ${k === 'titan' ? 'boss-card ' : ''}${selectedZombieType === k ? 'selected' : ''} ${rem === 0 ? 'empty' : ''}`;
      card.innerHTML = `
        <div class="z-icon" style="background: ${spec.accent}44; border: 1px solid ${spec.color}66;">
          ${zombieIconSVG(k)}
        </div>
        <div class="z-meta">
          <div class="z-name">${spec.name}</div>
          <div class="z-tag">${spec.tag}</div>
        </div>
        <div class="z-count" style="background: ${rem > 0 ? spec.color : '#4b5563'}">${rem}</div>
      `;
      card.addEventListener('click', () => {
        sfx.unlock();
        sfx.playClick();
        selectedZombieType = k;
        updateHUD();
      });
      zombieCards.appendChild(card);
    }

    btnLaunch.disabled = st.placedZombies.length === 0;
  }

  // --- Camera Update ---
  function updateCamera(dt) {
    if (inTitleScreen) {
      camState.desiredAngle += dt * 0.14;
      camState.angle = camState.desiredAngle;
    } else {
      camState.target.lerp(camState.desiredTarget, Math.min(1, dt * 8));
      camState.distance = THREE.MathUtils.lerp(camState.distance, camState.desiredDistance, Math.min(1, dt * 9));
      camState.angle = THREE.MathUtils.lerp(camState.angle, camState.desiredAngle, Math.min(1, dt * 9));
    }

    const horiz = Math.cos(camState.pitch) * camState.distance;
    const vert = Math.sin(camState.pitch) * camState.distance;

    let sx = 0;
    let sy = 0;
    if (camState.shake > 0.005) {
      sx = (Math.random() - 0.5) * camState.shake * 1.4;
      sy = (Math.random() - 0.5) * camState.shake * 1.2;
      camState.shake *= Math.pow(0.06, dt);
    } else {
      camState.shake = 0;
    }

    camera.position.set(
      camState.target.x + Math.sin(camState.angle) * horiz + sx,
      camState.target.y + vert + sy,
      camState.target.z + Math.cos(camState.angle) * horiz
    );
    camera.lookAt(camState.target);
  }

  // --- Raycast & Touch Gesture Handling ---
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const activePointers = new Map();
  let tapStart = null;
  let lastPanPos = null;
  let lastPinchDist = null;

  function screenToWorld(clientX, clientY) {
    if (!activeWorld) return null;
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(activeWorld.groundPlane);
    return hits.length > 0 ? hits[0].point : null;
  }

  function handleCanvasTap(clientX, clientY) {
    if (inTitleScreen || !activeSim) return;
    sfx.unlock();
    const hit = screenToWorld(clientX, clientY);
    if (!hit) return;

    if (activeSim.state.phase === 'running' && selectedAction) {
      const res = activeSim.useAction(selectedAction, hit.x, hit.z);
      if (res.ok) {
        selectedAction = null;
        updateLiveCounters();
      } else if (res.reason === 'blocked') {
        sfx.playError();
        showToast('Local bloqueado! Toque em rua ou praça', 'error', 1100);
        if (invalidRing) {
          invalidRing.position.set(hit.x, 0.14, hit.z);
          invalidRing.visible = true;
          invalidTimer = 0.55;
        }
      }
      return;
    }

    if (activeSim.state.phase !== 'planning') return;

    // Tapping an existing zombie removes/returns it to stock
    if (activeSim.removeZombieNear(hit.x, hit.z)) {
      return;
    }

    // Try placing selected zombie
    if (activeSim.state.remaining[selectedZombieType] > 0) {
      const ok = activeSim.placeZombie(selectedZombieType, hit.x, hit.z);
      if (!ok) {
        sfx.playError();
        showToast('Local bloqueado! Toque na rua ou campinho', 'error', 1100);
        if (invalidRing) {
          invalidRing.position.set(hit.x, 0.14, hit.z);
          invalidRing.visible = true;
          invalidTimer = 0.55;
        }
      }
    } else {
      showToast('Todos os zumbis posicionados! Toque em LIBERAR SURTO', 'combo', 1400);
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (inTitleScreen) return;
    sfx.unlock();
    canvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 1) {
      tapStart = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
      lastPanPos = { x: e.clientX, y: e.clientY };
      lastPinchDist = null;
    } else if (activePointers.size === 2) {
      tapStart = null;
      const pts = [...activePointers.values()];
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!activePointers.has(e.pointerId) || inTitleScreen) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1 && lastPanPos) {
      const dx = e.clientX - lastPanPos.x;
      const dy = e.clientY - lastPanPos.y;
      if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 10) {
        tapStart.moved = true;
      }
      if (tapStart?.moved) {
        const panScale = camState.distance * 0.0018;
        const sinA = Math.sin(camState.angle);
        const cosA = Math.cos(camState.angle);
        camState.desiredTarget.x -= (dx * cosA + dy * sinA) * panScale;
        camState.desiredTarget.z -= (-dx * sinA + dy * cosA) * panScale;
        const limX = activeLevel.width * 0.48;
        const limZ = activeLevel.depth * 0.48;
        camState.desiredTarget.x = THREE.MathUtils.clamp(camState.desiredTarget.x, -limX, limX);
        camState.desiredTarget.z = THREE.MathUtils.clamp(camState.desiredTarget.z, -limZ, limZ);
      }
      lastPanPos = { x: e.clientX, y: e.clientY };
    } else if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist) {
        const ratio = lastPinchDist / Math.max(10, dist);
        camState.desiredDistance = THREE.MathUtils.clamp(camState.desiredDistance * ratio, 12, getMaxZoomDistance());
      }
      lastPinchDist = dist;
    }
  });

  function onPointerUp(e) {
    if (activePointers.size === 1 && tapStart && !tapStart.moved && performance.now() - tapStart.t < 320) {
      handleCanvasTap(e.clientX, e.clientY);
    }
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) lastPinchDist = null;
    if (activePointers.size === 0) {
      tapStart = null;
      lastPanPos = null;
    }
  }
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (inTitleScreen) return;
      e.preventDefault();
      camState.desiredDistance = THREE.MathUtils.clamp(
        camState.desiredDistance + e.deltaY * 0.025,
        12,
        getMaxZoomDistance()
      );
    },
    { passive: false }
  );

  // --- UI Event Wiring ---
  btnPlay.addEventListener('click', () => {
    sfx.unlock();
    sfx.playClick();
    inTitleScreen = false;
    titleScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    applyRecommendedCamera(activeLevel);
    updateHUD();
  });

  btnClear.addEventListener('click', () => activeSim?.clearPlaced());
  btnLaunch.addEventListener('click', () => {
    sfx.unlock();
    activeSim?.startOutbreak();
  });
  btnRestartRun.addEventListener('click', () => {
    sfx.playClick();
    loadLevel(currentLevelIdx, false);
  });

  btnMenu.addEventListener('click', () => {
    sfx.playClick();
    renderLevelPicker();
    loadLevel(currentLevelIdx, true);
  });

  btnQuality.addEventListener('click', () => {
    sfx.playClick();
    ultraQuality = !ultraQuality;
    btnQuality.textContent = ultraQuality ? 'ULTRA' : 'ALTA';
    btnQuality.classList.toggle('alta', !ultraQuality);
    pipeline.setQuality(ultraQuality);
    activeWorld?.setQuality(ultraQuality);
    showToast(ultraQuality ? 'Gráficos ULTRA (Bloom + Sombras 2K)' : 'Gráficos ALTA (Economia de bateria)', 'combo', 1400);
  });

  btnSpeed.addEventListener('click', () => {
    sfx.playClick();
    if (!activeSim) return;
    activeSim.state.speedMult = activeSim.state.speedMult === 1 ? 2 : 1;
    updateHUD();
  });

  btnSound.addEventListener('click', () => {
    const muted = sfx.toggleMute();
    iconSoundOn.classList.toggle('hidden', muted);
    iconSoundOff.classList.toggle('hidden', !muted);
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.unlock();
      sfx.playClick();
      gameMode = btn.dataset.mode === 'barracks' ? 'barracks' : 'classic';
      try {
        localStorage.setItem(MODE_STORAGE_KEY, gameMode);
      } catch {}
      renderModePicker();
      renderLevelPicker();
      loadLevel(currentLevelIdx, true);
    });
  });

  btnMinHud.addEventListener('click', () => {
    sfx.playClick();
    setHudMinimized(true);
  });
  btnRestoreHud.addEventListener('click', () => {
    sfx.playClick();
    setHudMinimized(false);
  });

  btnRotLeft.addEventListener('click', () => {
    sfx.playClick();
    camState.desiredAngle -= Math.PI / 4;
  });
  btnRotRight.addEventListener('click', () => {
    sfx.playClick();
    camState.desiredAngle += Math.PI / 4;
  });
  btnCamReset.addEventListener('click', () => {
    sfx.playClick();
    applyRecommendedCamera(activeLevel);
  });

  btnModalMenu.addEventListener('click', () => {
    sfx.playClick();
    resultModal.classList.add('hidden');
    loadLevel(currentLevelIdx, true);
  });
  btnModalRetry.addEventListener('click', () => {
    sfx.playClick();
    loadLevel(currentLevelIdx, false);
  });
  btnModalNext.addEventListener('click', () => {
    sfx.playClick();
    loadLevel(Math.min(LEVELS.length - 1, currentLevelIdx + 1), false);
  });

  window.addEventListener('resize', () => {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.fov = aspect < 0.7 ? 54 : aspect < 1.0 ? 48 : 42;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    pipeline.setSize(window.innerWidth, window.innerHeight);
  });

  // --- Difficulty Config Modal ---
  const ZOMBIE_CFG_ROWS = [
    { key: 'walker', name: 'Andarilhos', hint: 'Equilibrado', color: '#5cff62', min: 0, max: 20, step: 1 },
    { key: 'sprinter', name: 'Corredores', hint: 'Muito rápido', color: '#ffe147', min: 0, max: 16, step: 1 },
    { key: 'brute', name: 'Brutamontes', hint: 'Tanque + área', color: '#46ffb0', min: 0, max: 12, step: 1 },
    { key: 'titan', name: 'Titã Boss', hint: 'Monstro • mata e cria zumbi fraco', color: '#9cff4a', min: 0, max: 4, step: 1 },
  ];
  const DEFENDER_CFG_ROWS_BASE = [
    { key: 'guards', name: 'Guardas', hint: 'Evoluem com EXP e arma', color: '#7ce6ff', min: 0, max: 12, step: 1 },
    { key: 'healers', name: 'Curandeiros', hint: 'Curam zumbis de volta', color: '#66ffe0', min: 0, max: 8, step: 1 },
    { key: 'civilians', name: 'Civis', hint: 'População da vila', color: '#ffd588', min: 8, max: 90, step: 2 },
  ];
  const BARRACKS_INTERVAL_ROW = {
    key: 'barracksInterval',
    name: 'Quartéis (Intervalo)',
    hint: 'Tempo entre novos guardas',
    color: '#56d8ff',
    min: 8,
    max: 30,
    step: 2,
    suffix: 's',
  };

  function getDefenderRows() {
    return gameMode === 'barracks'
      ? [...DEFENDER_CFG_ROWS_BASE, BARRACKS_INTERVAL_ROW]
      : DEFENDER_CFG_ROWS_BASE;
  }

  function buildPresetConfig(mode) {
    const base = getDefaultConfigForLevel(LEVELS[currentLevelIdx]);
    if (mode === 'easy') {
      return {
        walker: Math.min(20, base.walker + 2),
        sprinter: Math.min(16, base.sprinter + 1),
        brute: Math.min(12, base.brute + 1),
        titan: Math.min(4, (base.titan || 0) + 1),
        guards: Math.max(0, base.guards - 1),
        healers: Math.max(0, base.healers - 1),
        civilians: base.civilians,
        barracksInterval: 20,
      };
    }
    if (mode === 'hard') {
      return {
        walker: Math.max(0, base.walker >= 2 ? base.walker - 1 : base.walker),
        sprinter: base.sprinter,
        brute: base.brute,
        titan: base.titan || 0,
        guards: Math.min(12, base.guards + 2),
        healers: Math.min(8, base.healers + 1),
        civilians: Math.min(90, base.civilians + 6),
        barracksInterval: 10,
      };
    }
    return { ...base };
  }

  function renderConfigList(container, defs) {
    container.innerHTML = '';
    defs.forEach((d) => {
      const val = draftConfig[d.key] ?? d.min;
      const row = document.createElement('div');
      row.className = 'config-row';
      row.innerHTML = `
        <div class="cfg-label-wrap">
          <div class="cfg-dot" style="background:${d.color}; color:${d.color};"></div>
          <div>
            <div class="cfg-name">${d.name}</div>
            <div class="cfg-hint">${d.hint}</div>
          </div>
        </div>
        <div class="cfg-stepper">
          <button class="step-btn" data-act="dec" ${val <= d.min ? 'disabled' : ''}>−</button>
          <span class="step-val">${val}${d.suffix || ''}</span>
          <button class="step-btn" data-act="inc" ${val >= d.max ? 'disabled' : ''}>+</button>
        </div>
      `;
      row.querySelector('[data-act="dec"]').addEventListener('click', () => {
        sfx.playClick();
        draftConfig[d.key] = Math.max(d.min, val - d.step);
        presetBtns.forEach((b) => b.classList.remove('active'));
        renderConfigModal();
      });
      row.querySelector('[data-act="inc"]').addEventListener('click', () => {
        sfx.playClick();
        draftConfig[d.key] = Math.min(d.max, val + d.step);
        presetBtns.forEach((b) => b.classList.remove('active'));
        renderConfigModal();
      });
      container.appendChild(row);
    });
  }

  function renderConfigModal() {
    configLevelName.textContent = `${LEVELS[currentLevelIdx].name} — Fase ${currentLevelIdx + 1}`;
    renderConfigList(configZombiesEl, ZOMBIE_CFG_ROWS);
    renderConfigList(configDefendersEl, getDefenderRows());
    const totalZ =
      (draftConfig.walker || 0) +
      (draftConfig.sprinter || 0) +
      (draftConfig.brute || 0) +
      (draftConfig.titan || 0);
    btnCfgApply.disabled = totalZ < 1;
  }

  function openConfigModal() {
    sfx.unlock();
    sfx.playClick();
    wasPausedBeforeModal = paused;
    paused = true;
    draftConfig = { ...getLevelConfig(currentLevelIdx) };
    presetBtns.forEach((b) => b.classList.remove('active'));
    renderConfigModal();
    configModal.classList.remove('hidden');
  }

  function closeConfigModal() {
    configModal.classList.add('hidden');
    paused = wasPausedBeforeModal;
    lastTime = performance.now();
  }

  btnTitleConfig.addEventListener('click', openConfigModal);
  btnConfig.addEventListener('click', openConfigModal);
  btnCfgCancel.addEventListener('click', () => {
    sfx.playClick();
    closeConfigModal();
  });
  btnCfgReset.addEventListener('click', () => {
    sfx.playClick();
    draftConfig = { ...getDefaultConfigForLevel(LEVELS[currentLevelIdx]) };
    presetBtns.forEach((b) => b.classList.toggle('active', b.dataset.preset === 'normal'));
    renderConfigModal();
  });
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.playClick();
      draftConfig = buildPresetConfig(btn.dataset.preset);
      presetBtns.forEach((b) => b.classList.toggle('active', b === btn));
      renderConfigModal();
    });
  });
  btnCfgApply.addEventListener('click', () => {
    sfx.playClick();
    const totalZ =
      (draftConfig.walker || 0) +
      (draftConfig.sprinter || 0) +
      (draftConfig.brute || 0) +
      (draftConfig.titan || 0);
    if (totalZ < 1) return;
    customConfigs[currentLevelIdx] = { ...draftConfig };
    saveJSON(CONFIG_STORAGE_KEY, customConfigs);
    const stayTitle = inTitleScreen;
    paused = false;
    renderLevelPicker();
    loadLevel(currentLevelIdx, stayTitle);
    showToast(
      `Salvo: ${draftConfig.civilians} Civis • ${draftConfig.guards} Guardas • ${draftConfig.healers} Curandeiros`,
      'healer',
      1800
    );
  });

  // Pause cleanly when app goes to background (Android WebView)
  let paused = false;
  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
    lastTime = performance.now();
  });
  window.__SET_PAUSED__ = (val) => {
    paused = !!val;
    lastTime = performance.now();
  };
  window.__ON_ANDROID_BACK__ = () => {
    if (hudMinimized) {
      setHudMinimized(false);
      return true;
    }
    if (!configModal.classList.contains('hidden')) {
      closeConfigModal();
      return true;
    }
    if (!resultModal.classList.contains('hidden')) {
      resultModal.classList.add('hidden');
      loadLevel(currentLevelIdx, true);
      return true;
    }
    if (selectedAction) {
      selectedAction = null;
      updateLiveCounters();
      return true;
    }
    if (!inTitleScreen) {
      loadLevel(currentLevelIdx, true);
      return true;
    }
    return false;
  };

  // Expose debug helper for Playwright automated visual inspection & stress tests
  window.__GAME_DEBUG__ = {
    setGameMode: (mode) => {
      gameMode = mode === 'barracks' ? 'barracks' : 'classic';
      try {
        localStorage.setItem(MODE_STORAGE_KEY, gameMode);
      } catch {}
      renderModePicker();
      renderLevelPicker();
      loadLevel(currentLevelIdx, inTitleScreen);
    },
    setHudMinimized: (val) => {
      setHudMinimized(val);
    },
    startLevel: (idx) => {
      loadLevel(idx, false);
    },
    showTitle: (idx = 0) => {
      loadLevel(idx, true);
    },
    setLevelConfig: (idx, cfg) => {
      customConfigs[idx] = { ...getLevelConfig(idx), ...cfg };
      saveJSON(CONFIG_STORAGE_KEY, customConfigs);
      renderLevelPicker();
      loadLevel(idx, false);
    },
    openConfig: () => openConfigModal(),
    closeConfig: () => closeConfigModal(),
    placeZombie: (type, x, z) => activeSim?.placeZombie(type, x, z) ?? false,
    startOutbreak: () => activeSim?.startOutbreak() ?? false,
    selectAction: (id) => {
      selectedAction = id || null;
      updateLiveCounters();
    },
    useAction: (id, x, z) => activeSim?.useAction(id, x, z) ?? { ok: false },
    testGunshots: () => {
      sfx.unlock();
      [1, 2, 3, 4].forEach((l) => sfx.playGuardShot(l));
      sfx.playMinigunShot();
      sfx.playLastStandActivate();
      sfx.playTitanWindup();
      sfx.playTitanSmash(true);
      sfx.playTitanKill();
      sfx.playMinionEmerge();
      sfx.playMinionBirth();
      sfx.playBarracksSpawn();
      sfx.playBarracksDestroyed();
      return true;
    },
    getEntitiesSnapshot: () => activeSim?.getEntitiesSnapshot() ?? { humans: [], zombies: [] },
    setCamera: ({ distance, angle, pitch, target }) => {
      if (distance != null) {
        camState.distance = distance;
        camState.desiredDistance = distance;
      }
      if (angle != null) {
        camState.angle = angle;
        camState.desiredAngle = angle;
      }
      if (pitch != null) {
        camState.pitch = pitch;
      }
      if (target) {
        camState.target.set(...target);
        camState.desiredTarget.set(...target);
      }
      updateCamera(0.016);
      pipeline.renderFrame();
    },
    getState: () => ({
      inTitleScreen,
      gameMode,
      hudMinimized,
      levelIdx: currentLevelIdx,
      levelCount: LEVELS.length,
      worldWidth: activeLevel?.width,
      worldDepth: activeLevel?.depth,
      phase: activeSim?.state.phase,
      elapsed: activeSim ? Number(activeSim.state.elapsed.toFixed(2)) : 0,
      infectedCount: activeSim?.state.infectedCount,
      killedCount: activeSim?.state.killedCount ?? 0,
      dominationPct: activeSim?.state.dominationPct,
      curedCount: activeSim?.state.curedCount,
      totalHumans: activeSim?.state.totalHumans,
      guardCount: activeSim?.state.guardCount,
      healerCount: activeSim?.state.healerCount,
      civilianCount: activeSim?.state.civilianCount,
      minionsBorn: activeSim?.state.minionsBorn ?? 0,
      minionsEmerging: activeSim?.state.minionsEmerging ?? 0,
      barracksTotal: activeSim?.state.barracksTotal ?? 0,
      barracksActive: activeSim?.state.barracksActive ?? 0,
      barracksSpawns: activeSim?.state.barracksSpawns ?? 0,
      bossAlive: !!activeSim?.state.bossAlive,
      bossHp: activeSim?.state.bossHp ?? 0,
      bossMaxHp: activeSim?.state.bossMaxHp ?? 0,
      bossCount: activeSim?.state.bossCount ?? 0,
      bioEnergy: activeSim ? Number(activeSim.state.bioEnergy.toFixed(1)) : 0,
      actionCooldowns: activeSim ? { ...activeSim.state.actionCooldowns } : {},
      maxGuardLevel: activeSim?.state.maxGuardLevel ?? 1,
      guardKills: activeSim?.state.guardKills ?? 0,
      actionsUsed: activeSim?.state.actionsUsed ?? 0,
      lastStandActive: !!activeSim?.state.lastStandActive,
      lastStandShots: activeSim?.state.lastStandShots ?? 0,
      guardShots: activeSim?.state.guardShots ?? 0,
      backwardsShots: activeSim?.state.backwardsShots ?? 0,
      destroyedCount: activeSim?.state.destroyedCount ?? 0,
      destroyedBuildings: activeSim?.state.destroyedBuildings ?? 0,
      titanSwings: activeSim?.state.titanSwings ?? 0,
      titanImpacts: activeSim?.state.titanImpacts ?? 0,
      titanTargetRole: activeSim?.state.titanTargetRole ?? null,
      remaining: activeSim?.state.remaining ? { ...activeSim.state.remaining } : {},
      placedCount: activeSim?.state.placedZombies.length,
      ultraQuality,
    }),
  };

  // Boot!
  renderModePicker();
  renderLevelPicker();
  loadLevel(0, true);

  let lastTime = performance.now();
  let totalTime = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    if (paused) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    totalTime += dt;

    if (activeSim) activeSim.update(dt, totalTime);
    if (activeWorld) activeWorld.update(totalTime);
    if (activeVfx && activeWorld) {
      activeVfx.update(dt, totalTime, activeWorld.animContext.smokeAnchors, activeWorld.animContext.fountainAnchors);
    }

    if (invalidRing && invalidTimer > 0) {
      invalidTimer -= dt;
      invalidRing.material.opacity = Math.max(0, invalidTimer / 0.55);
      invalidRing.scale.setScalar(1 + (0.55 - invalidTimer) * 0.9);
      if (invalidTimer <= 0) invalidRing.visible = false;
    }

    updateCamera(dt);
    pipeline.renderFrame();
  }

  requestAnimationFrame(animate);
}

initGame();
