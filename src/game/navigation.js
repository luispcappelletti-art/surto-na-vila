// Grid-based navigation, flow-field, A* pathfinder & smooth sliding collision resolver
// Eliminates getting stuck on walls, cars, fountains, corners, and harbor bridge entrances.

export function createNavigator(level) {
  const halfW = level.width * 0.5 - 0.85;
  const halfD = level.depth * 0.5 - 0.85;
  const cellSize = 0.7;

  const cols = Math.ceil((halfW * 2) / cellSize);
  const rows = Math.ceil((halfD * 2) / cellSize);
  const originX = -halfW;
  const originZ = -halfD;
  const total = cols * rows;

  function insideAabb(x, z, box, pad = 0) {
    return x >= box.x1 - pad && x <= box.x2 + pad && z >= box.z1 - pad && z <= box.z2 + pad;
  }

  function isOnBridge(x, z, pad = 0) {
    const zPad = Math.min(pad, 0.35);
    for (const br of level.bridgeZones) {
      if (
        x >= br.x1 - 0.55 &&
        x <= br.x2 + 0.55 &&
        z >= br.z1 + zPad &&
        z <= br.z2 - zPad
      ) {
        return true;
      }
    }
    return false;
  }

  // Clone level obstacles so city destruction never mutates shared LEVELS templates on restart
  let activeObstacles = (level.obstacles || []).map((o) => ({ ...o }));

  function isWalkable(x, z, pad = 0.28) {
    if (x < -halfW || x > halfW || z < -halfD || z > halfD) return false;

    for (const box of activeObstacles) {
      if (insideAabb(x, z, box, pad)) return false;
    }

    // Check bridge carve-out BEFORE water zones so bridge entrances have zero invisible lip!
    if (isOnBridge(x, z, pad)) return true;

    for (const wt of level.waterZones) {
      if (insideAabb(x, z, wt, pad * 0.5)) return false;
    }
    return true;
  }

  function toCol(x) {
    return Math.max(0, Math.min(cols - 1, Math.floor((x - originX) / cellSize)));
  }

  function toRow(z) {
    return Math.max(0, Math.min(rows - 1, Math.floor((z - originZ) / cellSize)));
  }

  function toWorldX(c) {
    return originX + (c + 0.5) * cellSize;
  }

  function toWorldZ(r) {
    return originZ + (r + 0.5) * cellSize;
  }

  function idx(c, r) {
    return r * cols + c;
  }

  // Precompute discrete walkability grid (pad slightly generous for smooth agent radii)
  const walkable = new Uint8Array(total);
  for (let r = 0; r < rows; r++) {
    const wz = toWorldZ(r);
    for (let c = 0; c < cols; c++) {
      const wx = toWorldX(c);
      walkable[idx(c, r)] = isWalkable(wx, wz, 0.36) ? 1 : 0;
    }
  }

  // Precompute obstacle clearance map (0 = blocked, 1..3 = cells away from nearest wall)
  const clearance = new Uint8Array(total);
  const cQueue = new Int32Array(total);
  const DIRS4 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  function recomputeClearance() {
    let cqHead = 0;
    let cqTail = 0;
    for (let i = 0; i < total; i++) {
      if (!walkable[i]) {
        clearance[i] = 0;
        cQueue[cqTail++] = i;
      } else {
        clearance[i] = 255;
      }
    }
    while (cqHead < cqTail) {
      const cur = cQueue[cqHead++];
      const cr = (cur / cols) | 0;
      const cc = cur % cols;
      const nextDist = Math.min(3, clearance[cur] + 1);
      for (const [dc, dr] of DIRS4) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const ni = idx(nc, nr);
        if (clearance[ni] === 255) {
          clearance[ni] = nextDist;
          cQueue[cqTail++] = ni;
        }
      }
    }
    for (let i = 0; i < total; i++) {
      if (clearance[i] === 255) clearance[i] = 3;
    }
  }

  recomputeClearance();

  // Carve a destroyed building/car/landmark out of navigation dynamically
  function removeObstacleAt(x, z, aabb = null) {
    const before = activeObstacles.length;
    const removedBoxes = [];
    activeObstacles = activeObstacles.filter((o) => {
      let match = false;
      if (aabb) {
        const ocx = (o.x1 + o.x2) * 0.5;
        const ocz = (o.z1 + o.z2) * 0.5;
        const acx = (aabb.x1 + aabb.x2) * 0.5;
        const acz = (aabb.z1 + aabb.z2) * 0.5;
        if (Math.abs(ocx - acx) < 0.65 && Math.abs(ocz - acz) < 0.65) {
          match = true;
        }
      } else if (insideAabb(x, z, o, 0.35)) {
        match = true;
      }
      if (match) {
        removedBoxes.push(o);
        return false;
      }
      return true;
    });

    if (activeObstacles.length === before) return false;

    for (const box of removedBoxes) {
      const c1 = Math.max(0, toCol(box.x1) - 2);
      const c2 = Math.min(cols - 1, toCol(box.x2) + 2);
      const r1 = Math.max(0, toRow(box.z1) - 2);
      const r2 = Math.min(rows - 1, toRow(box.z2) + 2);
      for (let r = r1; r <= r2; r++) {
        const wz = toWorldZ(r);
        for (let c = c1; c <= c2; c++) {
          const wx = toWorldX(c);
          walkable[idx(c, r)] = isWalkable(wx, wz, 0.36) ? 1 : 0;
        }
      }
    }
    recomputeClearance();
    return true;
  }

  function findNearestOpenCell(c, r, maxRad = 8) {
    if (walkable[idx(c, r)]) return idx(c, r);
    for (let rad = 1; rad <= maxRad; rad++) {
      let best = -1;
      let bestClear = -1;
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.abs(dc) !== rad && Math.abs(dr) !== rad) continue;
          const nc = c + dc;
          const nr = r + dr;
          if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
          const ni = idx(nc, nr);
          if (walkable[ni] && clearance[ni] > bestClear) {
            bestClear = clearance[ni];
            best = ni;
          }
        }
      }
      if (best !== -1) return best;
    }
    return idx(c, r);
  }

  function snapToWalkable(x, z, pad = 0.36) {
    const clampedX = Math.max(-halfW, Math.min(halfW, x));
    const clampedZ = Math.max(-halfD, Math.min(halfD, z));
    if (isWalkable(clampedX, clampedZ, pad)) return [clampedX, clampedZ];
    const ci = findNearestOpenCell(toCol(clampedX), toRow(clampedZ), 12);
    const cr = (ci / cols) | 0;
    const cc = ci % cols;
    return [toWorldX(cc), toWorldZ(cr)];
  }

  function hasLineOfSight(x1, z1, x2, z2, pad = 0.28) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return true;
    const steps = Math.ceil(dist / 0.35);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!isWalkable(x1 + dx * t, z1 + dz * t, pad)) return false;
    }
    return true;
  }

  const DIRS8 = [
    [1, 0, 1.0],
    [-1, 0, 1.0],
    [0, 1, 1.0],
    [0, -1, 1.0],
    [1, 1, 1.414],
    [-1, 1, 1.414],
    [1, -1, 1.414],
    [-1, -1, 1.414],
  ];

  // Multi-source BFS flow-field with no diagonal corner cutting
  function computeFlowField(sources) {
    const dist = new Float32Array(total);
    dist.fill(1e6);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    for (const s of sources) {
      const ci = findNearestOpenCell(toCol(s.x), toRow(s.z), 6);
      if (walkable[ci] && dist[ci] > 0) {
        dist[ci] = 0;
        queue[tail++] = ci;
      }
    }

    while (head < tail) {
      const cur = queue[head++];
      const cr = (cur / cols) | 0;
      const cc = cur % cols;
      const cd = dist[cur];
      for (const [dc, dr, cost] of DIRS8) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const ni = idx(nc, nr);
        if (!walkable[ni]) continue;
        // Prevent diagonal corner cutting!
        if (dc !== 0 && dr !== 0) {
          if (!walkable[idx(cc + dc, cr)] || !walkable[idx(cc, cr + dr)]) continue;
        }
        const nd = cd + cost;
        if (nd < dist[ni]) {
          dist[ni] = nd;
          queue[tail++] = ni;
        }
      }
    }
    return dist;
  }

  function sampleFlow(field, x, z) {
    const c = toCol(x);
    const r = toRow(z);
    const cur = findNearestOpenCell(c, r, 4);
    const cc = cur % cols;
    const cr = (cur / cols) | 0;
    let bestC = cc;
    let bestR = cr;
    let bestD = field[cur];

    for (const [dc, dr] of DIRS8) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const ni = idx(nc, nr);
      if (!walkable[ni]) continue;
      if (dc !== 0 && dr !== 0) {
        if (!walkable[idx(cc + dc, cr)] || !walkable[idx(cc, cr + dr)]) continue;
      }
      if (field[ni] < bestD) {
        bestD = field[ni];
        bestC = nc;
        bestR = nr;
      }
    }

    if (bestC === cc && bestR === cr) return null;
    const tx = toWorldX(bestC);
    const tz = toWorldZ(bestR);
    const dx = tx - x;
    const dz = tz - z;
    const l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  }

  // Pick escape direction maximizing distance from zombies + wall clearance bonus!
  function sampleFlee(zombieField, x, z) {
    const cur = findNearestOpenCell(toCol(x), toRow(z), 4);
    const cc = cur % cols;
    const cr = (cur / cols) | 0;
    let bestC = cc;
    let bestR = cr;
    let bestScore = zombieField[cur] + clearance[cur] * 0.48;

    for (const [dc, dr] of DIRS8) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const ni = idx(nc, nr);
      if (!walkable[ni]) continue;
      if (dc !== 0 && dr !== 0) {
        if (!walkable[idx(cc + dc, cr)] || !walkable[idx(cc, cr + dr)]) continue;
      }
      // Also discourage walking straight into island borders when fleeing
      const edgePen = (nc <= 1 || nc >= cols - 2 || nr <= 1 || nr >= rows - 2) ? 0.65 : 0;
      const score = zombieField[ni] + clearance[ni] * 0.48 - edgePen;
      if (score > bestScore) {
        bestScore = score;
        bestC = nc;
        bestR = nr;
      }
    }

    if (bestC === cc && bestR === cr) return null;
    const dx = toWorldX(bestC) - x;
    const dz = toWorldZ(bestR) - z;
    const l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  }

  // Fast grid A* with simple path smoothing (no diagonal corner cutting)
  function findPath(x1, z1, x2, z2) {
    if (hasLineOfSight(x1, z1, x2, z2, 0.30)) {
      return [[x2, z2]];
    }

    const start = findNearestOpenCell(toCol(x1), toRow(z1), 6);
    const goal = findNearestOpenCell(toCol(x2), toRow(z2), 6);
    if (start === goal) return [[toWorldX(goal % cols), toWorldZ((goal / cols) | 0)]];

    const gScore = new Float32Array(total);
    gScore.fill(1e9);
    const fScore = new Float32Array(total);
    fScore.fill(1e9);
    const cameFrom = new Int32Array(total);
    cameFrom.fill(-1);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);

    const open = [start];
    inOpen[start] = 1;
    gScore[start] = 0;

    const gc = goal % cols;
    const gr = (goal / cols) | 0;
    const heur = (ci) => Math.hypot((ci % cols) - gc, ((ci / cols) | 0) - gr);
    fScore[start] = heur(start);

    let iters = 0;
    let found = false;
    while (open.length > 0 && iters++ < 1200) {
      let bi = 0;
      let bestF = fScore[open[0]];
      for (let i = 1; i < open.length; i++) {
        const f = fScore[open[i]];
        if (f < bestF) {
          bestF = f;
          bi = i;
        }
      }
      const cur = open.splice(bi, 1)[0];
      inOpen[cur] = 0;
      if (cur === goal) {
        found = true;
        break;
      }
      closed[cur] = 1;

      const cc = cur % cols;
      const cr = (cur / cols) | 0;
      for (const [dc, dr, cost] of DIRS8) {
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const ni = idx(nc, nr);
        if (!walkable[ni] || closed[ni]) continue;
        if (dc !== 0 && dr !== 0) {
          if (!walkable[idx(cc + dc, cr)] || !walkable[idx(cc, cr + dr)]) continue;
        }
        const tg = gScore[cur] + cost;
        if (tg < gScore[ni]) {
          cameFrom[ni] = cur;
          gScore[ni] = tg;
          fScore[ni] = tg + heur(ni);
          if (!inOpen[ni]) {
            open.push(ni);
            inOpen[ni] = 1;
          }
        }
      }
    }

    if (!found) {
      return [[x2, z2]];
    }

    const rev = [];
    let p = goal;
    while (p !== -1 && p !== start) {
      rev.push([toWorldX(p % cols), toWorldZ((p / cols) | 0)]);
      p = cameFrom[p];
    }
    rev.reverse();
    // Lightweight skip smoothing
    if (rev.length > 2) {
      const smoothed = [];
      let anchor = [x1, z1];
      let i = 0;
      while (i < rev.length) {
        let furthest = i;
        for (let j = Math.min(rev.length - 1, i + 4); j > i; j--) {
          if (hasLineOfSight(anchor[0], anchor[1], rev[j][0], rev[j][1], 0.30)) {
            furthest = j;
            break;
          }
        }
        smoothed.push(rev[furthest]);
        anchor = rev[furthest];
        i = furthest + 1;
      }
      return smoothed;
    }
    return rev;
  }

  // Smooth collision movement with axis sliding + tangential corner nudge
  function resolveMove(ent, dx, dz, radius = 0.32) {
    const startX = ent.x;
    const startZ = ent.z;
    const stepLen = Math.hypot(dx, dz);

    if (isWalkable(ent.x + dx, ent.z + dz, radius)) {
      ent.x += dx;
      ent.z += dz;
    } else {
      let moved = false;
      if (Math.abs(dx) > 1e-5 && isWalkable(ent.x + dx, ent.z, radius)) {
        ent.x += dx;
        moved = true;
      }
      if (Math.abs(dz) > 1e-5 && isWalkable(ent.x, ent.z + dz, radius)) {
        ent.z += dz;
        moved = true;
      }
      // Tangential micro-slide when hitting a corner head-on
      if (!moved && stepLen > 1e-4) {
        const px = (-dz / stepLen) * stepLen * 0.72;
        const pz = (dx / stepLen) * stepLen * 0.72;
        if (isWalkable(ent.x + px, ent.z + pz, radius)) {
          ent.x += px;
          ent.z += pz;
        } else if (isWalkable(ent.x - px, ent.z - pz, radius)) {
          ent.x -= px;
          ent.z -= pz;
        }
      }
    }

    ent.x = Math.max(-halfW, Math.min(halfW, ent.x));
    ent.z = Math.max(-halfD, Math.min(halfD, ent.z));
    return Math.hypot(ent.x - startX, ent.z - startZ);
  }

  return {
    halfW,
    halfD,
    cellSize,
    cols,
    rows,
    isWalkable,
    snapToWalkable,
    hasLineOfSight,
    computeFlowField,
    sampleFlow,
    sampleFlee,
    findPath,
    resolveMove,
    removeObstacleAt,
  };
}
