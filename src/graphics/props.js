import * as THREE from 'three';
import { createLightConeMaterial } from './shaders.js';

function addShadow(obj, cast = true, receive = true) {
  obj.castShadow = cast;
  obj.receiveShadow = receive;
  return obj;
}

function addContactAO(group, w, d, textures, opacity = 0.58, y = 0.042) {
  const mat = new THREE.MeshBasicMaterial({
    map: textures.aoRect,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  group.add(mesh);
  return mesh;
}

export function buildHouse(spec, textures, context) {
  const {
    w = 3.2,
    d = 2.6,
    h = 2.6,
    wallColor = '#e8c9a1',
    roofColor = '#c4553a',
    trimColor = '#f4ead8',
    shutterColor = '#3f6f73',
    awningColor = null,
    signLabel = null,
    signBg = '#2b1c14',
    signFg = '#ffdfa0',
    roofStyle = 'gable',
    hasChimney = true,
    hasBalcony = false,
    hasWaterTank = false,
    litRatio = 0.72,
    seed = 1,
  } = spec;

  const group = new THREE.Group();
  const isNight = context.isNight;

  // Grounded contact ambient occlusion
  addContactAO(group, w + 1.0, d + 1.0, textures, 0.56, 0.042);

  // Beveled stone plinth
  const baseMat = new THREE.MeshStandardMaterial({
    color: '#7a7268',
    roughness: 0.9,
    metalness: 0.04,
  });
  const plinth = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.34, d + 0.22), baseMat));
  plinth.position.y = 0.17;
  group.add(plinth);
  const plinthCap = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.07, d + 0.28), baseMat));
  plinthCap.position.y = 0.34;
  group.add(plinthCap);

  // Main stucco walls with Sobel normal map
  const stuccoPBR = textures.getStuccoPBR(wallColor, trimColor);
  const wallMat = new THREE.MeshStandardMaterial({
    map: stuccoPBR.map,
    normalMap: stuccoPBR.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0.02,
  });
  const body = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat));
  body.position.y = 0.34 + h * 0.5;
  group.add(body);

  // Corner quoins / vertical pilasters + belt molding
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColor,
    roughness: 0.78,
    metalness: 0.03,
  });
  const pillarGeo = new THREE.BoxGeometry(0.2, h + 0.06, 0.2);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = addShadow(new THREE.Mesh(pillarGeo, trimMat));
      p.position.set(sx * (w * 0.5 - 0.02), 0.34 + h * 0.5, sz * (d * 0.5 - 0.02));
      group.add(p);
    }
  }
  const isTwoStory = h >= 2.7;
  if (isTwoStory) {
    const belt = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.12, d + 0.16), trimMat));
    belt.position.y = 0.34 + h * 0.5;
    group.add(belt);
  }

  // Metal rain gutters & corner downspout pipe
  const gutterMat = new THREE.MeshStandardMaterial({ color: '#394048', roughness: 0.42, metalness: 0.65 });
  const roofBaseY = 0.34 + h;
  const overhang = 0.36;
  const roofH = Math.min(1.6, Math.max(1.0, d * 0.46));

  for (const sz of [-1, 1]) {
    const gutter = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, w + overhang * 2 + 0.06, 8), gutterMat), false, false);
    gutter.rotation.z = Math.PI / 2;
    gutter.position.set(0, roofBaseY - 0.04, sz * (d * 0.5 + overhang - 0.06));
    group.add(gutter);
  }
  const downspout = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, h + 0.15, 7), gutterMat), false, false);
  downspout.position.set(w * 0.5 + 0.08, (h + 0.2) * 0.5, d * 0.5 + 0.04);
  group.add(downspout);

  // Roof with deep Sobel normal map + exposed wooden rafters under eaves!
  const roofPBR = textures.getRoofPBR(roofColor);
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofPBR.map,
    normalMap: roofPBR.normalMap,
    normalScale: new THREE.Vector2(1.35, 1.35),
    roughness: 0.72,
    metalness: 0.06,
  });
  const rafterMat = new THREE.MeshStandardMaterial({ color: '#5c3b22', roughness: 0.88 });

  if (roofStyle === 'hip') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.77, roofH, 4),
      roofMat
    );
    cone.rotation.y = Math.PI / 4;
    cone.scale.set((w + overhang * 2) / (Math.max(w, d) * 1.07), 1, (d + overhang * 2) / (Math.max(w, d) * 1.07));
    cone.position.y = roofBaseY + roofH * 0.5 - 0.04;
    addShadow(cone);
    group.add(cone);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#d1a34b', roughness: 0.32, metalness: 0.78 })
    );
    cap.position.y = roofBaseY + roofH - 0.02;
    group.add(cap);
  } else {
    const halfD = d * 0.5 + overhang;
    const shape = new THREE.Shape();
    shape.moveTo(-halfD, 0);
    shape.lineTo(0, roofH);
    shape.lineTo(halfD, 0);
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: w + overhang * 2,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.045,
      bevelSegments: 2,
    });
    extrudeGeo.center();
    extrudeGeo.rotateY(Math.PI / 2);
    const roofMesh = addShadow(new THREE.Mesh(extrudeGeo, roofMat));
    roofMesh.position.y = roofBaseY + roofH * 0.5 - 0.05;
    group.add(roofMesh);

    const ridge = addShadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, w + overhang * 2 + 0.14, 10), roofMat)
    );
    ridge.rotation.z = Math.PI / 2;
    ridge.position.y = roofBaseY + roofH - 0.01;
    group.add(ridge);

    // Exposed wooden rafter tails along front & back eaves
    const rafCount = Math.max(4, Math.floor(w / 0.55));
    for (let i = 0; i <= rafCount; i++) {
      const rx = -w * 0.5 + (w / rafCount) * i;
      for (const sz of [-1, 1]) {
        const raf = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.24), rafterMat);
        raf.position.set(rx, roofBaseY - 0.02, sz * (d * 0.5 + 0.16));
        group.add(raf);
      }
    }

    // Solid gable end walls
    const innerShape = new THREE.Shape();
    innerShape.moveTo(-d * 0.49, 0);
    innerShape.lineTo(0, roofH - 0.08);
    innerShape.lineTo(d * 0.49, 0);
    innerShape.closePath();
    const gGeo = new THREE.ShapeGeometry(innerShape);
    const leftG = new THREE.Mesh(gGeo, wallMat);
    leftG.rotation.y = -Math.PI / 2;
    leftG.position.set(-w * 0.5 - 0.01, roofBaseY - 0.02, 0);
    group.add(leftG);
    const rightG = new THREE.Mesh(gGeo, wallMat);
    rightG.rotation.y = Math.PI / 2;
    rightG.position.set(w * 0.5 + 0.01, roofBaseY - 0.02, 0);
    group.add(rightG);
  }

  // Double-flue brick chimney + smoke anchor
  if (hasChimney) {
    const chimMat = new THREE.MeshStandardMaterial({ color: '#9c4e3b', roughness: 0.9 });
    const chim = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.98, 0.46), chimMat));
    chim.position.set(w * 0.28, roofBaseY + roofH * 0.78, -d * 0.18);
    group.add(chim);

    const chimCap = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.11, 0.60), baseMat));
    chimCap.position.set(chim.position.x, chim.position.y + 0.5, chim.position.z);
    group.add(chimCap);

    const flueMat = new THREE.MeshStandardMaterial({ color: '#b56e4d', roughness: 0.85 });
    for (const fx of [-0.11, 0.11]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.22, 10), flueMat);
      pot.position.set(chim.position.x + fx, chim.position.y + 0.64, chim.position.z);
      group.add(pot);
    }

    const smokeAnchor = new THREE.Object3D();
    smokeAnchor.position.set(chim.position.x, chim.position.y + 0.8, chim.position.z);
    group.add(smokeAnchor);
    context.smokeAnchors.push(smokeAnchor);
  }

  // Optional rooftop water tank with support & AC unit on side wall
  if (hasWaterTank) {
    const tankMat = new THREE.MeshStandardMaterial({ color: '#286a9c', roughness: 0.46, metalness: 0.08 });
    const tank = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.27, 0.36, 14), tankMat));
    tank.position.set(-w * 0.26, roofBaseY + roofH * 0.62, -d * 0.14);
    group.add(tank);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.36, 0.08, 14), tankMat);
    lid.position.y = 0.21;
    tank.add(lid);
  }

  // AC condenser unit mounted on right side for lived-in realism
  if (seed % 2 === 1) {
    const acMat = new THREE.MeshStandardMaterial({ color: '#d8d5cf', roughness: 0.55, metalness: 0.2 });
    const ac = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.48), acMat), false, false);
    ac.position.set(w * 0.5 + 0.12, 1.25, -d * 0.26);
    const fan = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), gutterMat);
    fan.rotation.y = Math.PI / 2;
    fan.position.set(0.125, 0, 0.06);
    ac.add(fan);
    group.add(ac);
  }

  // Recessed 3D Windows with physical clearcoat glass over interior lit room plane!
  const darkWinMat = new THREE.MeshPhysicalMaterial({
    map: textures.windowDark,
    roughness: 0.12,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const litWinMat = new THREE.MeshStandardMaterial({
    map: isNight ? textures.windowLitWarm : textures.windowLitCool,
    emissive: new THREE.Color(isNight ? '#ffad42' : '#ffd588'),
    emissiveMap: isNight ? textures.windowLitWarm : textures.windowLitCool,
    emissiveIntensity: isNight ? 1.65 : 0.72,
    roughness: 0.22,
  });
  const glassOverlayMat = new THREE.MeshPhysicalMaterial({
    color: '#d8ecff',
    transparent: true,
    opacity: 0.18,
    roughness: 0.05,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const shutterMat = new THREE.MeshStandardMaterial({ color: shutterColor, roughness: 0.74 });
  const mullionMat = new THREE.MeshStandardMaterial({ color: '#3b281e', roughness: 0.7 });
  const flowerColors = ['#ff5a7a', '#ffd447', '#ec6ff5', '#ff7b3b'];

  const addWindow = (lx, ly, lz, rotY, winSeed) => {
    const wGroup = new THREE.Group();
    const isLit = ((winSeed * 37 + seed * 13) % 100) / 100 < litRatio;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.70), isLit ? litWinMat : darkWinMat);
    pane.position.z = 0.015;
    wGroup.add(pane);

    // Physical clearcoat glass glint sitting slightly forward of the interior plane
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.70), glassOverlayMat);
    glass.position.z = 0.036;
    wGroup.add(glass);

    // 3D window frame & mullions
    const frameH = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.07), mullionMat);
    frameH.position.set(0, 0, 0.038);
    const frameV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.07), mullionMat);
    frameV.position.set(0, 0, 0.038);
    wGroup.add(frameH, frameV);

    // Molded projecting sill + lintel
    const sill = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.085, 0.18), trimMat), true, false);
    sill.position.set(0, -0.37, 0.075);
    const lintel = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.08, 0.14), trimMat), false, false);
    lintel.position.set(0, 0.39, 0.055);
    wGroup.add(sill, lintel);

    for (const side of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.70, 0.05), shutterMat);
      sh.position.set(side * 0.37, 0, 0.042);
      wGroup.add(sh);
    }

    if (winSeed % 2 === 0) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.13, 0.18),
        new THREE.MeshStandardMaterial({ color: '#6b452a', roughness: 0.88 })
      );
      box.position.set(0, -0.45, 0.12);
      wGroup.add(box);
      const leafMat = new THREE.MeshStandardMaterial({ color: '#388534', roughness: 0.82 });
      const flowerMat = new THREE.MeshStandardMaterial({
        color: flowerColors[(winSeed + seed) % flowerColors.length],
        roughness: 0.65,
      });
      for (let f = -1; f <= 1; f++) {
        const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 1), leafMat);
        tuft.position.set(f * 0.18, -0.35, 0.14);
        wGroup.add(tuft);
        const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.048, 7, 6), flowerMat);
        blossom.position.set(f * 0.18 + 0.02, -0.29, 0.18);
        wGroup.add(blossom);
      }
    }

    wGroup.position.set(lx, ly, lz);
    wGroup.rotation.y = rotY;
    group.add(wGroup);
  };

  const frontCols = w >= 3.6 ? [-1.1, 0, 1.1] : [-0.82, 0.82];
  if (isTwoStory) {
    frontCols.forEach((cx, i) => addWindow(cx, 0.34 + h * 0.74, d * 0.5, 0, i + 1));
    frontCols.forEach((cx, i) => addWindow(cx, 0.34 + h * 0.74, -d * 0.5, Math.PI, i + 10));
  } else {
    addWindow(-w * 0.29, 0.34 + h * 0.52, d * 0.5, 0, 2);
    addWindow(w * 0.29, 0.34 + h * 0.52, d * 0.5, 0, 3);
    addWindow(0, 0.34 + h * 0.52, -d * 0.5, Math.PI, 4);
  }
  addWindow(-w * 0.5, 0.34 + h * (isTwoStory ? 0.72 : 0.52), 0, -Math.PI / 2, 7);
  addWindow(w * 0.5, 0.34 + h * (isTwoStory ? 0.72 : 0.52), 0, Math.PI / 2, 8);

  if (hasBalcony && isTwoStory && !signLabel) {
    const balSlab = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.1, 0.58), baseMat));
    balSlab.position.set(0, 0.34 + h * 0.51, d * 0.5 + 0.27);
    group.add(balSlab);

    const railMat = new THREE.MeshStandardMaterial({ color: '#242830', roughness: 0.42, metalness: 0.72 });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.05, 0.05), railMat);
    topRail.position.set(0, balSlab.position.y + 0.42, d * 0.5 + 0.52);
    group.add(topRail);
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.03), railMat);
      bar.position.set(i * (w * 0.09), balSlab.position.y + 0.21, d * 0.5 + 0.52);
      group.add(bar);
    }
  }

  // Paneled front door with handle & stone step
  const doorMat = new THREE.MeshStandardMaterial({
    color: '#5a311e',
    normalMap: textures.woodPlankNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.72,
  });
  const doorW = awningColor ? 0.94 : 0.68;
  const doorH = 1.15;
  const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.09), doorMat);
  door.position.set(0, 0.34 + doorH * 0.5, d * 0.5 + 0.02);
  group.add(door);

  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#e8bd54', roughness: 0.22, metalness: 0.9 })
  );
  knob.position.set(doorW * 0.32, 0.34 + doorH * 0.46, d * 0.5 + 0.085);
  group.add(knob);

  const step = addShadow(new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.48, 0.14, 0.42), baseMat));
  step.position.set(0, 0.07, d * 0.5 + 0.22);
  group.add(step);

  // Storefront awning + iron brackets + crisp framed sign + gooseneck lamps
  if (awningColor) {
    const awningMat = new THREE.MeshStandardMaterial({
      map: textures.getAwning(awningColor),
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    const awn = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.08, 0.88), awningMat));
    awn.position.set(0, 1.60, d * 0.5 + 0.38);
    awn.rotation.x = 0.36;
    group.add(awn);

    for (const sx of [-1, 1]) {
      const shopGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.max(0.56, w * 0.25), 0.82),
        litWinMat
      );
      shopGlass.position.set(sx * (w * 0.3), 0.95, d * 0.5 + 0.028);
      group.add(shopGlass);
      const sOverlay = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.56, w * 0.25), 0.82), glassOverlayMat);
      sOverlay.position.set(sx * (w * 0.3), 0.95, d * 0.5 + 0.04);
      group.add(sOverlay);

      // Diagonal iron awning bracket
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.62), gutterMat);
      bracket.position.set(sx * (w * 0.36), 1.48, d * 0.5 + 0.26);
      bracket.rotation.x = 0.36;
      group.add(bracket);
    }
  }

  if (signLabel) {
    const signTex = textures.getSign(signLabel, signBg, signFg);
    const signW = Math.min(w * 0.80, 2.02);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: new THREE.Color(signFg),
      emissiveMap: signTex,
      emissiveIntensity: isNight ? 1.05 : 0.26,
      roughness: 0.4,
    });
    const signBoard = addShadow(
      new THREE.Mesh(
        new THREE.BoxGeometry(signW, 0.56, 0.13),
        [gutterMat, gutterMat, gutterMat, gutterMat, signMat, gutterMat]
      )
    );
    signBoard.position.set(0, awningColor ? 2.08 : 1.78, d * 0.5 + 0.19);
    group.add(signBoard);

    // Pair of vintage gooseneck lamps shining down on the shop sign!
    const lampBulbMat = new THREE.MeshStandardMaterial({
      color: '#fff6d8',
      emissive: new THREE.Color('#ffbe55'),
      emissiveIntensity: isNight ? 2.8 : 0.9,
    });
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 6), gutterMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(sx * signW * 0.42, signBoard.position.y + 0.40, d * 0.5 + 0.28);
      group.add(arm);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.07, 8), gutterMat);
      shade.position.set(arm.position.x, arm.position.y - 0.05, arm.position.z + 0.12);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), lampBulbMat);
      bulb.position.set(shade.position.x, shade.position.y - 0.04, shade.position.z);
      group.add(shade, bulb);
    }
  }

  return group;
}

export function buildSoccerPitch(w, d, textures, context) {
  const group = new THREE.Group();

  const borderMat = new THREE.MeshStandardMaterial({ color: '#c4b89f', roughness: 0.88 });
  const border = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, 0.09, d + 0.36), borderMat), false, true);
  border.position.y = 0.028;
  group.add(border);

  // High-res 1024px manicured pitch with normalMap & mowing-stripe roughnessMap!
  const pitchMat = new THREE.MeshStandardMaterial({
    map: textures.soccerGrass,
    normalMap: textures.soccerNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.soccerRoughness,
    roughness: 0.92,
    metalness: 0.02,
  });
  const turf = new THREE.Mesh(new THREE.PlaneGeometry(w, d), pitchMat);
  turf.rotation.x = -Math.PI / 2;
  turf.position.y = 0.076;
  turf.receiveShadow = true;
  group.add(turf);

  // Detailed metallic goals with woven transparent net texture!
  const postMat = new THREE.MeshStandardMaterial({ color: '#f5f7fa', roughness: 0.28, metalness: 0.55 });
  const netMat = new THREE.MeshStandardMaterial({
    map: textures.netMesh,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    depthWrite: false,
    roughness: 0.85,
  });

  const goalW = d * 0.32;
  const goalH = 0.90;
  const goalDepth = 0.68;

  for (const sx of [-1, 1]) {
    const g = new THREE.Group();
    const xPos = sx * (w * 0.5 - 0.34);

    const postGeo = new THREE.CylinderGeometry(0.045, 0.045, goalH, 10);
    const p1 = addShadow(new THREE.Mesh(postGeo, postMat));
    p1.position.set(0, goalH * 0.5, -goalW * 0.5);
    const p2 = addShadow(new THREE.Mesh(postGeo, postMat));
    p2.position.set(0, goalH * 0.5, goalW * 0.5);
    const bar = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, goalW + 0.09, 10), postMat));
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, goalH, 0);
    g.add(p1, p2, bar);

    // Back diagonal metal supports
    const backX = sx * goalDepth;
    const diagLen = Math.hypot(backX * 0.72, goalH);
    const diagGeo = new THREE.CylinderGeometry(0.025, 0.025, diagLen, 6);
    for (const sz of [-1, 1]) {
      const diag = new THREE.Mesh(diagGeo, postMat);
      diag.position.set(backX * 0.36, goalH * 0.5, sz * goalW * 0.5);
      diag.rotation.z = sx * Math.atan2(backX * 0.72, goalH);
      g.add(diag);
    }

    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(goalW, goalH), netMat);
    backNet.position.set(backX * 0.72, goalH * 0.5, 0);
    backNet.rotation.y = Math.PI / 2;
    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(backX) * 0.72, goalW), netMat);
    topNet.rotation.x = Math.PI / 2;
    topNet.position.set(backX * 0.36, goalH, 0);
    g.add(backNet, topNet);

    for (const sz of [-1, 1]) {
      const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(backX) * 0.72, goalH), netMat);
      sideNet.position.set(backX * 0.36, goalH * 0.5, sz * goalW * 0.5);
      g.add(sideNet);
    }

    g.position.set(xPos, 0.075, 0);
    group.add(g);
  }

  // Tall chain-link ball-stop fence behind north edge for authentic Brazilian campinho charm
  const chainMat = new THREE.MeshStandardMaterial({
    map: textures.netMesh,
    color: '#d8e0e8',
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ironPoleMat = new THREE.MeshStandardMaterial({ color: '#45505c', roughness: 0.48, metalness: 0.7 });
  const fenceZ = -d * 0.5 - 0.14;
  const fMesh = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.88, 1.45), chainMat);
  fMesh.position.set(0, 0.8, fenceZ);
  group.add(fMesh);
  for (let i = -2; i <= 2; i++) {
    const fp = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.56, 7), ironPoleMat));
    fp.position.set(i * (w * 0.22), 0.78, fenceZ);
    group.add(fp);
  }

  // Swaying corner flags
  const flagMat = new THREE.MeshStandardMaterial({ color: '#ff4938', roughness: 0.65, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.58, 7), poleMat);
      pole.position.set(sx * (w * 0.45), 0.36, sz * (d * 0.45));
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.17), flagMat);
      flag.position.set(0.13, 0.19, 0);
      pole.add(flag);
      group.add(pole);
      context.swayItems.push({ obj: flag, phase: (sx + 2) * 1.3 + (sz + 2) * 2.1, amp: 0.22, axis: 'y' });
    }
  }

  // 2-tier wooden sideline bleachers with plank normal map
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodPlankNormal,
    roughness: 0.85,
  });
  for (const sx of [-1.8, 1.8]) {
    const b1 = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.20, 0.36), woodMat));
    b1.position.set(sx, 0.16, -d * 0.5 - 0.58);
    const b2 = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.20, 0.36), woodMat));
    b2.position.set(sx, 0.38, -d * 0.5 - 0.90);
    group.add(b1, b2);
  }

  // Crisp textured classic soccer ball resting flush on center spot
  const ball = addShadow(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 24, 18),
      new THREE.MeshStandardMaterial({
        map: textures.soccerBall,
        roughness: 0.34,
        metalness: 0.04,
      })
    )
  );
  ball.position.set(0.0, 0.255, 0.0);
  ball.rotation.set(0.35, 0.6, 0.2);
  group.add(ball);

  return group;
}

export function buildFountain(textures, waterMat, context) {
  const group = new THREE.Group();
  addContactAO(group, 4.3, 4.3, textures, 0.52, 0.045);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: '#d8d1c4',
    normalMap: textures.cobbleWarm.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.78,
    metalness: 0.05,
  });
  const trimStone = new THREE.MeshStandardMaterial({ color: '#b5aca0', roughness: 0.85 });

  const plinth = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.80, 1.94, 0.17, 10), trimStone));
  plinth.position.y = 0.085;
  const basinOuter = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.54, 1.46, 0.58, 10), stoneMat));
  basinOuter.position.y = 0.41;
  const rim = addShadow(new THREE.Mesh(new THREE.TorusGeometry(1.46, 0.14, 10, 12), stoneMat));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.68;
  group.add(plinth, basinOuter, rim);

  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(1.36, 20), waterMat);
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.y = 0.64;
  group.add(waterDisc);

  const glow = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 1.18, 22),
    new THREE.MeshBasicMaterial({
      color: '#46f0ff',
      transparent: true,
      opacity: context.isNight ? 0.38 : 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.655;
  group.add(glow);

  const ped = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.10, 12), stoneMat));
  ped.position.y = 0.94;
  const upperBowl = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.28, 0.28, 12), stoneMat));
  upperBowl.position.y = 1.44;
  const upperWater = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), waterMat);
  upperWater.rotation.x = -Math.PI / 2;
  upperWater.position.y = 1.585;
  const finial = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), stoneMat));
  finial.position.y = 1.74;
  group.add(ped, upperBowl, upperWater, finial);

  // Curved translucent water jet arcs!
  const arcMat = new THREE.MeshPhysicalMaterial({
    color: '#baf6ff',
    transparent: true,
    opacity: 0.56,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(a) * 0.48, 1.56, Math.sin(a) * 0.48),
      new THREE.Vector3(Math.cos(a) * 0.85, 1.85, Math.sin(a) * 0.85),
      new THREE.Vector3(Math.cos(a) * 1.02, 0.64, Math.sin(a) * 1.02)
    );
    const arc = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.032, 6, false), arcMat);
    group.add(arc);
  }

  const jetAnchor = new THREE.Object3D();
  jetAnchor.position.set(0, 1.92, 0);
  group.add(jetAnchor);
  context.fountainAnchors.push(jetAnchor);
  return group;
}

export function buildClockTower(textures, context) {
  const group = new THREE.Group();
  addContactAO(group, 4.4, 4.4, textures, 0.62, 0.045);

  const stuccoPBR = textures.getStuccoPBR('#ddd2be', '#f4ead8');
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stuccoPBR.map,
    normalMap: stuccoPBR.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.86,
  });
  const slatePBR = textures.getRoofPBR('#324d63'); // aged slate/copper patina!
  const slateMat = new THREE.MeshStandardMaterial({
    map: slatePBR.map,
    normalMap: slatePBR.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughness: 0.56,
    metalness: 0.22,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#e6b84b',
    emissive: new THREE.Color('#c88b20'),
    emissiveIntensity: 0.38,
    roughness: 0.24,
    metalness: 0.86,
  });
  const copperBronze = new THREE.MeshStandardMaterial({
    color: '#9e6b3b',
    roughness: 0.32,
    metalness: 0.82,
  });

  const plinth = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.42, 3.6), new THREE.MeshStandardMaterial({ color: '#78716a', roughness: 0.9 })));
  plinth.position.y = 0.21;
  const base = addShadow(new THREE.Mesh(new THREE.BoxGeometry(3.25, 2.2, 3.25), stoneMat));
  base.position.y = 1.2;
  group.add(plinth, base);

  // Corner buttresses for Gothic lighthouse character
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const butt = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.5, 0.45), stoneMat));
      butt.position.set(sx * 1.56, 1.3, sz * 1.56);
      group.add(butt);
    }
  }

  const shaft = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.38, 3.1, 2.38), stoneMat));
  shaft.position.y = 3.7;
  group.add(shaft);

  // Open belfry arches with swinging bronze bell inside!
  const belfryY = 5.65;
  const collar = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.22, 2.74), stoneMat));
  collar.position.y = 5.25;
  const capCollar = addShadow(new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.22, 2.72), stoneMat));
  capCollar.position.y = 6.28;
  group.add(collar, capCollar);

  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-0.95, 0.95]) {
      const col = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.96, 0.32), stoneMat));
      col.position.set(sx, belfryY + 0.1, sz);
      group.add(col);
    }
  }
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 6.1, 0);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.36, 0.52, 14), copperBronze);
  bell.position.y = -0.32;
  bellPivot.add(bell);
  group.add(bellPivot);
  context.swayItems.push({ obj: bellPivot, phase: 0, amp: 0.24, axis: 'z' });

  // Glowing stained-glass arches on lower walls
  const glassMat = new THREE.MeshStandardMaterial({
    map: textures.windowLitWarm,
    emissive: new THREE.Color('#ffbe55'),
    emissiveMap: textures.windowLitWarm,
    emissiveIntensity: context.isNight ? 1.85 : 0.72,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const gWin = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.38), glassMat);
    gWin.position.set(Math.sin(a) * 1.64, 1.25, Math.cos(a) * 1.64);
    gWin.rotation.y = a;
    group.add(gWin);
  }

  // 4 high-res Roman-numeral clock faces with 3D brass bezel & rotating hands
  const clockTex = textures.clockFace;
  const clockMat = new THREE.MeshStandardMaterial({
    map: clockTex,
    emissive: new THREE.Color('#ffdfa0'),
    emissiveMap: clockTex,
    emissiveIntensity: context.isNight ? 1.2 : 0.42,
    transparent: true,
    roughness: 0.35,
  });
  const handMat = new THREE.MeshBasicMaterial({ color: '#241710' });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const dial = new THREE.Group();
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 8, 28), goldMat);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.73, 28), clockMat);
    dial.add(face, bezel);
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.48, 0.03), handMat);
    minHand.geometry.translate(0, 0.2, 0);
    minHand.position.z = 0.04;
    const hrHand = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.34, 0.03), handMat);
    hrHand.geometry.translate(0, 0.14, 0);
    hrHand.position.z = 0.05;
    hrHand.rotation.z = -1.1;
    dial.add(minHand, hrHand);
    dial.position.set(Math.sin(a) * 1.22, 4.18, Math.cos(a) * 1.22);
    dial.rotation.y = a;
    group.add(dial);
    context.clockHands.push(minHand);
  }

  const spire = addShadow(new THREE.Mesh(new THREE.ConeGeometry(1.78, 3.0, 4), slateMat));
  spire.rotation.y = Math.PI / 4;
  spire.position.y = 7.82;
  group.add(spire);

  // Lighthouse beacon lantern + rotating volumetric beam sweeping the harbor!
  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#fff2c2',
    emissive: new THREE.Color('#ffd055'),
    emissiveIntensity: context.isNight ? 2.9 : 0.9,
  });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), beaconMat);
  orb.position.y = 9.38;
  group.add(orb);

  if (context.isNight) {
    const beamPivot = new THREE.Group();
    beamPivot.position.y = 9.38;
    const beamMat = createLightConeMaterial('#ffe28a', 0.22);
    const b1 = new THREE.Mesh(new THREE.ConeGeometry(2.8, 12.5, 18, 1, true), beamMat);
    b1.rotation.z = Math.PI / 2;
    b1.rotation.y = 0;
    b1.position.set(-6.2, -1.6, 0);
    b1.rotation.z = Math.PI / 2 - 0.24;
    const b2 = b1.clone();
    b2.position.set(6.2, -1.6, 0);
    b2.rotation.z = -Math.PI / 2 + 0.24;
    beamPivot.add(b1, b2);
    group.add(beamPivot);
    context.beaconBeam = beamPivot;
  }

  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), goldMat);
  crossV.position.y = 9.8;
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.08), goldMat);
  crossH.position.y = 9.88;
  group.add(crossV, crossH);

  return group;
}

export function buildTree(style = 'emerald', scale = 1, seed = 1, context, textures) {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.94,
  });

  if (style === 'cypress') {
    const trunk = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 1.0, 8), trunkMat));
    trunk.position.y = 0.5;
    group.add(trunk);

    const crown = new THREE.Group();
    const folMat = new THREE.MeshStandardMaterial({
      color: '#2a6b38',
      roughness: 0.84,
      map: textures.leafCluster,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 6; i++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(1.15 - i * 0.1, 1.35), folMat);
      card.position.y = 1.45 + i * 0.28;
      card.rotation.y = (i * Math.PI) / 3;
      addShadow(card);
      crown.add(card);
    }
    const core = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.46, 2.5, 8), new THREE.MeshStandardMaterial({ color: '#1e542b', roughness: 0.9 })));
    core.position.y = 1.95;
    crown.add(core);
    group.add(crown);
    context.swayItems.push({ obj: crown, phase: seed * 1.7, amp: 0.032, axis: 'z' });
  } else {
    const palettes = {
      emerald: ['#1f612d', '#2f8a3c', '#52ba50'],
      ipePink: ['#9e3265', '#db5c95', '#ff9bc7'],
      ipeGold: ['#a66e14', '#e0a224', '#ffd857'],
      autumn: ['#8c321c', '#cc5c22', '#f09c32'],
      nightPine: ['#144034', '#1f5e4b', '#308564'],
    };
    const pal = palettes[style] || palettes.emerald;

    // Tapered trunk with visible branching limbs
    const trunk = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, 1.35, 10), trunkMat));
    trunk.position.y = 0.66;
    group.add(trunk);

    for (let b = 0; b < 3; b++) {
      const ba = (b * Math.PI * 2) / 3 + seed;
      const limb = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.085, 0.82, 7), trunkMat));
      limb.position.set(Math.cos(ba) * 0.22, 1.25, Math.sin(ba) * 0.22);
      limb.rotation.z = -Math.cos(ba) * 0.58;
      limb.rotation.x = Math.sin(ba) * 0.58;
      group.add(limb);
    }

    // Lush layered alpha-cutout leaf cluster crown (replaces simple spheres!)
    const crown = new THREE.Group();
    crown.position.y = 1.62;
    const offsets = [
      [0, 0.45, 0, 1.28, 2],
      [-0.52, 0.08, 0.34, 1.05, 1],
      [0.50, 0.14, 0.28, 1.02, 2],
      [0.14, -0.02, -0.52, 1.04, 0],
      [-0.36, 0.30, -0.34, 0.98, 1],
      [0.34, 0.40, -0.18, 0.96, 2],
      [-0.14, -0.12, 0.32, 0.92, 0],
    ];
    offsets.forEach(([ox, oy, oz, sz, ci], idx) => {
      const cMat = new THREE.MeshStandardMaterial({
        color: pal[ci],
        map: textures.leafCluster,
        alphaTest: 0.38,
        side: THREE.DoubleSide,
        roughness: 0.78,
      });
      // Crossed triple cards per tuft for dense 360-degree miniature foliage
      const tuft = new THREE.Group();
      for (let r = 0; r < 3; r++) {
        const card = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), cMat);
        card.rotation.set(r === 2 ? Math.PI * 0.42 : 0.2, (r * Math.PI) / 3 + idx * 0.4, 0);
        addShadow(card);
        tuft.add(card);
      }
      tuft.position.set(ox, oy, oz);
      crown.add(tuft);
    });
    group.add(crown);
    context.swayItems.push({ obj: crown, phase: seed * 2.1, amp: 0.042, axis: 'z' });

    // Fallen blossoms carpet under Ipê trees!
    if (style === 'ipePink' || style === 'ipeGold') {
      const pMat = new THREE.MeshBasicMaterial({ color: pal[2], transparent: true, opacity: 0.75 });
      for (let i = 0; i < 8; i++) {
        const pa = (i / 8) * Math.PI * 2 + seed;
        const pr = 0.55 + (i % 3) * 0.36;
        const petal = new THREE.Mesh(new THREE.CircleGeometry(0.08, 6), pMat);
        petal.rotation.x = -Math.PI / 2;
        petal.position.set(Math.cos(pa) * pr, 0.048, Math.sin(pa) * pr);
        group.add(petal);
      }
    }
  }

  group.scale.setScalar(scale);
  return group;
}

export function buildStreetLamp(colorHex = '#ffcb74', isLit = true, textures, context) {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: '#222730', roughness: 0.38, metalness: 0.8 });

  const base = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 0.38, 10), ironMat));
  base.position.y = 0.19;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 10), ironMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.38;
  const pole = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.072, 2.32, 10), ironMat));
  pole.position.y = 1.48;
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.22, 6), ironMat);
  lanternCap.position.y = 2.88;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), ironMat);
  finial.position.y = 3.02;
  group.add(base, collar, pole, lanternCap, finial);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff9e6',
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: isLit ? (context.isNight ? 3.0 : 1.8) : 0.2,
    roughness: 0.15,
  });
  const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.24, 6), bulbMat);
  bulb.position.y = 2.66;
  group.add(bulb);

  if (isLit) {
    const coneOpacity = context.isNight ? 0.28 : 0.12;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.58, 2.65, 18, 1, true), createLightConeMaterial(colorHex, coneOpacity));
    cone.position.y = 1.32;
    group.add(cone);

    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 3.5),
      new THREE.MeshBasicMaterial({
        map: colorHex.toLowerCase().includes('7c') ? textures.glowDiscCyan : textures.glowDiscWarm,
        transparent: true,
        opacity: context.isNight ? 0.78 : 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.052;
    group.add(disc);
  }
  return group;
}

export function buildCar(colorHex = '#d94d4d', lightsOn = true, context, textures) {
  const group = new THREE.Group();
  if (textures) addContactAO(group, 1.7, 2.7, textures, 0.62, 0.028);

  // Automotive metallic clearcoat paint!
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.22,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const cabinMat = new THREE.MeshPhysicalMaterial({
    color: '#f5f2eb',
    roughness: 0.24,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#1b3146',
    roughness: 0.06,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e6ec', roughness: 0.18, metalness: 0.94 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#181a1f', roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#d8dde5', roughness: 0.26, metalness: 0.85 });

  // Sculpted lower body + curved fenders + sloped hood
  const lower = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.40, 2.22), bodyMat));
  lower.position.y = 0.39;
  const hood = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 0.72), bodyMat));
  hood.position.set(0, 0.61, 0.70);
  hood.rotation.x = 0.09;
  const trunk = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 0.48), bodyMat));
  trunk.position.set(0, 0.60, -0.82);
  trunk.rotation.x = -0.06;
  group.add(lower, hood, trunk);

  // Two-tone cabin with angled front/rear windshields
  const cabin = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.42, 1.08), cabinMat));
  cabin.position.set(0, 0.81, -0.10);
  const windows = new THREE.Mesh(new THREE.BoxGeometry(1.045, 0.27, 0.92), glassMat);
  windows.position.set(0, 0.78, -0.10);
  const windF = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.36), glassMat);
  windF.position.set(0, 0.78, 0.455);
  windF.rotation.x = -0.28;
  const windR = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.34), glassMat);
  windR.position.set(0, 0.78, -0.655);
  windR.rotation.y = Math.PI;
  windR.rotation.x = -0.24;
  group.add(cabin, windows, windF, windR);

  // Side wing mirrors
  for (const sx of [-0.56, 0.56]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.07), chromeMat);
    mirror.position.set(sx, 0.68, 0.36);
    group.add(mirror);
  }

  // Chrome bumpers, front radiator grille slats & license plate
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.11, 0.13), chromeMat);
  fBump.position.set(0, 0.24, 1.14);
  const rBump = fBump.clone();
  rBump.position.z = -1.14;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.06), chromeMat);
  grille.position.set(0, 0.42, 1.11);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.03), new THREE.MeshStandardMaterial({ color: '#f2f0e6', roughness: 0.5 }));
  plate.position.set(0, 0.25, 1.21);
  group.add(fBump, rBump, grille, plate);

  // Rubber tires + metallic 5-spoke-style hubcaps
  const wGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.17, 16);
  wGeo.rotateZ(Math.PI / 2);
  const hGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.185, 10);
  hGeo.rotateZ(Math.PI / 2);
  for (const sx of [-0.58, 0.58]) {
    for (const sz of [-0.68, 0.68]) {
      const wheel = addShadow(new THREE.Mesh(wGeo, wheelMat));
      wheel.position.set(sx, 0.23, sz);
      wheel.add(new THREE.Mesh(hGeo, rimMat));
      group.add(wheel);
    }
  }

  // Headlights + volumetric night cones + ruby taillights
  const hlMat = new THREE.MeshStandardMaterial({
    color: '#fff9df',
    emissive: new THREE.Color('#ffdf8a'),
    emissiveIntensity: lightsOn ? (context.isNight ? 2.8 : 0.85) : 0,
  });
  const tlMat = new THREE.MeshStandardMaterial({
    color: '#ff3b30',
    emissive: new THREE.Color('#ff1c14'),
    emissiveIntensity: lightsOn ? (context.isNight ? 2.1 : 0.55) : 0,
  });
  for (const sx of [-0.40, 0.40]) {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 12), chromeMat);
    bezel.position.set(sx, 0.45, 1.12);
    const hl = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), hlMat);
    hl.position.set(sx, 0.45, 1.125);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.06), tlMat);
    tl.position.set(sx, 0.45, -1.12);
    group.add(bezel, hl, tl);

    if (lightsOn && context.isNight) {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.75, 14, 1, true), createLightConeMaterial('#ffe7a8', 0.18));
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(sx, 0.42, 2.5);
      group.add(beam);
    }
  }

  return group;
}

export function buildMarketStall(stripeHex, textures, context) {
  const group = new THREE.Group();
  addContactAO(group, 2.5, 1.6, textures, 0.5, 0.044);

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodPlankNormal,
    roughness: 0.86,
  });
  const table = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.66, 0.96), woodMat));
  table.position.y = 0.33;
  group.add(table);

  for (const sx of [-0.90, 0.90]) {
    for (const sz of [-0.43, 0.43]) {
      const p = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.82, 0.08), woodMat));
      p.position.set(sx, 0.91, sz);
      group.add(p);
    }
  }

  const canopy = addShadow(new THREE.Mesh(
    new THREE.BoxGeometry(2.22, 0.09, 1.52),
    new THREE.MeshStandardMaterial({ map: textures.getAwning(stripeHex), roughness: 0.84 })
  ));
  canopy.position.set(0, 1.84, 0.06);
  canopy.rotation.x = 0.22;
  group.add(canopy);

  const crateColors = ['#e84a3d', '#f59c24', '#4ab53d', '#f2cc35'];
  for (let i = -1; i <= 1; i++) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.48), woodMat);
    crate.position.set(i * 0.58, 0.72, 0.08);
    group.add(crate);
    for (let f = 0; f < 4; f++) {
      const fruit = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 7),
        new THREE.MeshStandardMaterial({ color: crateColors[(i + 2 + f) % crateColors.length], roughness: 0.42 })
      );
      fruit.position.set(i * 0.58 + (f % 2 === 0 ? -0.11 : 0.11), 0.82, f < 2 ? -0.05 : 0.18);
      group.add(fruit);
    }
  }

  if (context.isNight) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#fff2cc', emissive: new THREE.Color('#ffbe55'), emissiveIntensity: 2.6 })
    );
    bulb.position.set(0, 1.62, 0.48);
    group.add(bulb);
  }
  return group;
}

export function buildBench(textures) {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures ? textures.woodPlank : null,
    color: '#a87042',
    roughness: 0.84,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#232832', roughness: 0.44, metalness: 0.72 });
  const seat = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.36), woodMat));
  seat.position.y = 0.32;
  const back = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.30, 0.07), woodMat));
  back.position.set(0, 0.54, -0.15);
  back.rotation.x = -0.18;
  group.add(seat, back);
  for (const sx of [-0.46, 0.46]) {
    const leg = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.32), ironMat));
    leg.position.set(sx, 0.16, 0);
    group.add(leg);
  }
  return group;
}

export function buildBridge(w, d, textures, context) {
  const group = new THREE.Group();
  const plankMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    normalMap: textures.woodPlankNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.85,
  });
  const railMat = new THREE.MeshStandardMaterial({ color: '#5c3b22', roughness: 0.82 });

  const deck = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), plankMat));
  deck.position.y = 0.06;
  group.add(deck);

  for (const sz of [-d * 0.5 + 0.12, d * 0.5 - 0.12]) {
    const rail = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, 0.10, 0.10), railMat));
    rail.position.set(0, 0.74, sz);
    group.add(rail);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.06), railMat);
    midRail.position.set(0, 0.44, sz);
    group.add(midRail);

    const posts = Math.max(3, Math.floor(w / 1.4));
    for (let i = 0; i <= posts; i++) {
      const px = -w * 0.5 + (w / posts) * i;
      const post = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.90, 0.15), railMat));
      post.position.set(px, 0.46, sz);
      group.add(post);

      if (i === 0 || i === posts) {
        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.115, 10, 8),
          new THREE.MeshStandardMaterial({
            color: '#fff4d6',
            emissive: new THREE.Color('#ffbe55'),
            emissiveIntensity: context.isNight ? 2.7 : 0.75,
          })
        );
        lantern.position.set(px, 0.98, sz);
        group.add(lantern);
      }
    }
  }
  return group;
}

export function buildHarborBoat(colorHex = '#e65b4c', context, seed = 1, textures) {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.34,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f2ece1', roughness: 0.6 });
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures ? textures.woodPlank : null,
    normalMap: textures ? textures.woodPlankNormal : null,
    roughness: 0.84,
  });
  const mastMat = new THREE.MeshStandardMaterial({ color: '#78502e', roughness: 0.82 });

  const hull = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.44, 2.38), hullMat));
  hull.position.y = 0.08;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 2.42), whiteMat);
  trim.position.y = 0.28;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 2.22), deckMat);
  deck.position.y = 0.27;
  group.add(hull, trim, deck);

  const bowShape = new THREE.Shape();
  bowShape.moveTo(-0.59, 0);
  bowShape.lineTo(0.59, 0);
  bowShape.lineTo(0, 0.78);
  bowShape.closePath();
  const bowGeo = new THREE.ExtrudeGeometry(bowShape, { depth: 0.44, bevelEnabled: false });
  bowGeo.rotateX(Math.PI / 2);
  const bow = addShadow(new THREE.Mesh(bowGeo, hullMat));
  bow.position.set(0, 0.30, 1.19);
  group.add(bow);

  const trimBowGeo = new THREE.ExtrudeGeometry(bowShape, { depth: 0.08, bevelEnabled: false });
  trimBowGeo.rotateX(Math.PI / 2);
  const trimBow = new THREE.Mesh(trimBowGeo, whiteMat);
  trimBow.scale.set(1.03, 1, 1.03);
  trimBow.position.set(0, 0.32, 1.19);
  group.add(trimBow);

  // Wheelhouse cabin with glowing porthole windows!
  const cabin = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.56, 0.92), whiteMat));
  cabin.position.set(0, 0.56, -0.35);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 1.04), hullMat);
  roof.position.set(0, 0.86, -0.35);
  const portholeMat = new THREE.MeshStandardMaterial({
    color: '#fff4cf',
    emissive: new THREE.Color('#ffbe55'),
    emissiveIntensity: context.isNight ? 2.2 : 0.4,
  });
  const wFront = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.22), portholeMat);
  wFront.position.set(0, 0.62, 0.115);
  group.add(cabin, roof, wFront);

  // Classic red & white lifebuoy ring on side
  const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 14), new THREE.MeshStandardMaterial({ color: '#e64238', roughness: 0.5 }));
  buoy.rotation.y = Math.PI / 2;
  buoy.position.set(0.42, 0.58, -0.35);
  group.add(buoy);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.06, 1.58, 8), mastMat);
  mast.position.set(0, 1.02, 0.46);
  const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), mastMat);
  cross.rotation.z = Math.PI / 2;
  cross.position.set(0, 1.48, 0.46);
  group.add(mast, cross);

  if (context.isNight) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#fff6da', emissive: new THREE.Color('#ffbe55'), emissiveIntensity: 2.6 })
    );
    bulb.position.set(0, 1.84, 0.46);
    group.add(bulb);
  }

  context.bobItems.push({ obj: group, baseY: 0.15, phase: seed * 1.9 });
  return group;
}

export function buildBush(colorHex = '#37823a', scale = 1, textures) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({
    color: colorHex,
    map: textures ? textures.leafCluster : null,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.85,
  });
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.62), m);
    c.position.set((i % 2 === 0 ? -0.1 : 0.12), 0.24, (i < 2 ? -0.05 : 0.08));
    c.rotation.set(0.25, (i * Math.PI) / 4, 0);
    addShadow(c);
    g.add(c);
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildFence(len = 3.2) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#e8dfd0', roughness: 0.82 });
  const posts = Math.max(2, Math.round(len / 0.8));
  for (let i = 0; i <= posts; i++) {
    const x = -len * 0.5 + (len / posts) * i;
    const p = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.11), mat));
    p.position.set(x, 0.28, 0);
    g.add(p);
  }
  const r1 = addShadow(new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.06), mat));
  r1.position.y = 0.38;
  const r2 = r1.clone();
  r2.position.y = 0.19;
  g.add(r1, r2);
  return g;
}

export function buildBollard() {
  const mat = new THREE.MeshStandardMaterial({ color: '#2b3038', roughness: 0.5, metalness: 0.72 });
  const g = new THREE.Group();
  const base = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.30, 8), mat));
  base.position.y = 0.15;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.08, 8), mat);
  cap.position.y = 0.32;
  g.add(base, cap);
  return g;
}

export function buildBarracks(spec, textures, context) {
  const {
    w = 3.8,
    d = 2.8,
    h = 3.2,
    seed = 1,
  } = spec;

  const group = new THREE.Group();
  const isNight = context.isNight;

  addContactAO(group, w + 1.2, d + 1.4, textures, 0.64, 0.042);

  // Heavy dark stone foundation plinth
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#39424f', roughness: 0.9, metalness: 0.1 });
  const plinth = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.38, d + 0.34), plinthMat));
  plinth.position.y = 0.19;
  group.add(plinth);

  // Armored slate-blue concrete fortress walls
  const stuccoPBR = textures.getStuccoPBR('#4c5f78', '#2c3c52');
  const wallMat = new THREE.MeshStandardMaterial({
    color: '#9db4cc',
    map: stuccoPBR.map,
    normalMap: stuccoPBR.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.80,
    metalness: 0.14,
  });
  const body = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat));
  body.position.y = 0.38 + h * 0.5;
  group.add(body);

  // Dark steel corner buttresses & trim belt
  const steelMat = new THREE.MeshStandardMaterial({ color: '#243448', roughness: 0.44, metalness: 0.72 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, h + 0.12, 0.32), steelMat));
      col.position.set(sx * (w * 0.5 + 0.02), 0.38 + h * 0.5, sz * (d * 0.5 + 0.02));
      group.add(col);
    }
  }
  const belt = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.14, d + 0.24), steelMat));
  belt.position.y = 0.38 + h * 0.52;
  group.add(belt);

  // Fortified parapet roof with concrete battlements
  const roofY = 0.38 + h;
  const roofSlab = addShadow(new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.24, d + 0.28), steelMat));
  roofSlab.position.y = roofY + 0.12;
  group.add(roofSlab);

  const parapetMat = new THREE.MeshStandardMaterial({ color: '#3b4f66', roughness: 0.82, metalness: 0.18 });
  const merlonCountX = Math.max(3, Math.floor(w / 0.85));
  for (let i = 0; i < merlonCountX; i++) {
    const mx = -w * 0.44 + (w * 0.88 * i) / Math.max(1, merlonCountX - 1);
    for (const sz of [-1, 1]) {
      const m = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.24), parapetMat));
      m.position.set(mx, roofY + 0.42, sz * (d * 0.5 + 0.02));
      group.add(m);
    }
  }

  // Barred security windows glowing cool cyan-amber
  const winMat = new THREE.MeshStandardMaterial({
    color: '#d8f4ff',
    emissive: new THREE.Color(isNight ? '#58c8ff' : '#3a90c4'),
    emissiveIntensity: isNight ? 1.45 : 0.45,
    roughness: 0.25,
  });
  for (const sx of [-1, 1]) {
    for (const wy of [0.38 + h * 0.32, 0.38 + h * 0.72]) {
      const wPane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.46), winMat);
      wPane.position.set(sx * w * 0.30, wy, d * 0.5 + 0.025);
      group.add(wPane);
      const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.48, 0.04), steelMat);
      bar1.position.set(sx * w * 0.30 - 0.12, wy, d * 0.5 + 0.045);
      const bar2 = bar1.clone();
      bar2.position.x = sx * w * 0.30 + 0.12;
      group.add(bar1, bar2);
    }
  }

  // Heavy double steel dispatch doors + front step
  const doorMat = new THREE.MeshStandardMaterial({ color: '#1b2636', roughness: 0.38, metalness: 0.78 });
  const door = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.38, 0.14), doorMat));
  door.position.set(0, 0.38 + 0.69, d * 0.5 + 0.03);
  group.add(door);

  const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.38, 0.16), new THREE.MeshStandardMaterial({ color: '#58d8ff', emissive: new THREE.Color('#38b6ff'), emissiveIntensity: 1.2 }));
  doorSeam.position.set(0, 0.38 + 0.69, d * 0.5 + 0.03);
  group.add(doorSeam);

  // Golden shield emblem above door
  const shieldMat = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 0.85, roughness: 0.24 });
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.08, 6), shieldMat);
  shield.rotation.x = Math.PI / 2;
  shield.position.set(0, 0.38 + 1.56, d * 0.5 + 0.10);
  group.add(shield);

  // Crisp glowing QUARTEL sign
  const signTex = textures.getSign('QUARTEL', '#0c1f38', '#7ce6ff');
  const signW = Math.min(w * 0.84, 2.25);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: new THREE.Color('#7ce6ff'),
    emissiveMap: signTex,
    emissiveIntensity: isNight ? 1.15 : 0.42,
    roughness: 0.35,
  });
  const signBoard = addShadow(
    new THREE.Mesh(
      new THREE.BoxGeometry(signW, 0.58, 0.14),
      [steelMat, steelMat, steelMat, steelMat, signMat, steelMat]
    )
  );
  signBoard.position.set(0, Math.min(roofY - 0.12, 0.38 + h * 0.80), d * 0.5 + 0.18);
  group.add(signBoard);

  // Glowing cyan dispatch pad in front of door
  const padMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.78, 20),
    new THREE.MeshBasicMaterial({
      color: '#56d8ff',
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  padMesh.rotation.x = -Math.PI / 2;
  padMesh.position.set(0, 0.068, d * 0.5 + 1.05);
  group.add(padMesh);

  // Rooftop communications mast + rotating blue/red tactical siren beacon!
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.35, 8), steelMat);
  mast.position.set(w * 0.25, roofY + 0.9, -d * 0.15);
  group.add(mast);

  const sirenPivot = new THREE.Group();
  sirenPivot.position.set(-w * 0.22, roofY + 0.48, 0.05);
  const sirenBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 0.18, 12), steelMat);
  sirenPivot.add(sirenBase);
  const blueMat = new THREE.MeshStandardMaterial({
    color: '#6ce0ff',
    emissive: new THREE.Color('#2bb8ff'),
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const redMat = new THREE.MeshStandardMaterial({
    color: '#ff6b6b',
    emissive: new THREE.Color('#ff2e2e'),
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const blueDome = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), blueMat);
  blueDome.position.set(-0.14, 0.18, 0);
  const redDome = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), redMat);
  redDome.position.set(0.14, 0.18, 0);
  sirenPivot.add(blueDome, redDome);
  group.add(sirenPivot);

  if (context.sirenBeacons) {
    context.sirenBeacons.push({ group, pivot: sirenPivot, blueMat, redMat, phase: seed * 1.1 });
  }

  // Floating 3D Quartel HP/Status sprite above roof
  const hpCanvas = document.createElement('canvas');
  hpCanvas.width = 160;
  hpCanvas.height = 34;
  const hpCtx = hpCanvas.getContext('2d');
  const hpTex = new THREE.CanvasTexture(hpCanvas);
  hpTex.colorSpace = THREE.SRGBColorSpace;
  const hpSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: hpTex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
  );
  hpSprite.position.set(0, roofY + 2.15, 0);
  hpSprite.scale.set(2.8, 0.60, 1);
  hpSprite.renderOrder = 9;
  group.add(hpSprite);

  let lastBKey = '';
  function setBarracksHp(hp, maxHp) {
    const sh = Math.max(0, Math.ceil(hp));
    const sm = Math.max(1, Math.ceil(maxHp));
    if (sh <= 0) {
      hpSprite.visible = false;
      return;
    }
    const key = `${sh}/${sm}`;
    if (key === lastBKey) return;
    lastBKey = key;
    hpCtx.clearRect(0, 0, 160, 34);
    hpCtx.fillStyle = 'rgba(10, 18, 34, 0.88)';
    hpCtx.fillRect(2, 2, 156, 30);
    hpCtx.strokeStyle = 'rgba(124, 230, 255, 0.65)';
    hpCtx.lineWidth = 2;
    hpCtx.strokeRect(2, 2, 156, 30);
    hpCtx.font = 'bold 11px "Trebuchet MS", sans-serif';
    hpCtx.fillStyle = '#9ee8ff';
    hpCtx.textAlign = 'left';
    hpCtx.textBaseline = 'middle';
    hpCtx.fillText('QUARTEL', 10, 12);
    hpCtx.textAlign = 'right';
    hpCtx.fillStyle = '#ffffff';
    hpCtx.fillText(`${sh}/${sm}`, 150, 12);
    const ratio = Math.max(0, Math.min(1, hp / sm));
    hpCtx.fillStyle = 'rgba(255,255,255,0.18)';
    hpCtx.fillRect(10, 20, 140, 8);
    hpCtx.fillStyle = ratio > 0.5 ? '#4dc8ff' : ratio > 0.25 ? '#f2be35' : '#f0483e';
    hpCtx.fillRect(10, 20, 140 * ratio, 8);
    hpTex.needsUpdate = true;
  }
  setBarracksHp(4, 4);
  group.userData.setBarracksHp = setBarracksHp;
  group.userData.hpTex = hpTex;

  return group;
}
