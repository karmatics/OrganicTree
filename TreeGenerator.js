/**
 * TreeGenerator — pure-JS tree skeleton generator (no THREE dependency, worker-safe).
 *
 * Pipeline:  params -> sanitize -> grow skeleton (by branching order) -> pipe-model radii -> skeleton
 * The skeleton is a graph of nodes {p:[x,y,z], parent, branch, order, kind, r, ...} plus a list of branches
 * (each branch = chain of node indices). Meshing lives in TreeMesher.js.
 *
 * Determinism: every random decision is hashed from (seed -> branch id -> slot -> channel), never from a
 * global stream, so changing one slider only changes what that slider affects.
 *
 * See OrganicTree/docs/TREE_ALGORITHM.html for the full write-up.
 */
class TreeGenerator {
  // ───────────────────────── PARAMETER SCHEMA (single source of truth for UI + docs) ─────────────────────────
  static get SPEC() {
    return [
      { group: 'Seed & Character', open: true, items: [
        { key: 'seed', label: 'Seed', min: 1, max: 999, step: 1, def: 11, int: true, help: 'Which tree you get. Randomness is hashed per branch, so other sliders do not reshuffle the whole tree.' },
        { key: 'age', label: 'Age (growth)', min: 0.15, max: 1, step: 0.01, def: 1, help: 'Growth progress. Low = sapling (trunk first, then limbs, then twigs). Drag it up to watch the tree grow.' },
        { key: 'chaos', label: 'Irregularity', min: 0, max: 1, step: 0.01, def: 0.5, help: 'Master randomness. 0 = tidy, symmetric, evenly spaced. 1 = wild, lopsided, uneven gaps.' },
        { key: 'curviness', label: 'Curviness', min: 0, max: 1.5, step: 0.01, def: 0.55, help: 'How much limbs wander and snake. 0 = ruler-straight.' },
        { key: 'kinks', label: 'Damage kinks', min: 0, max: 1, step: 0.01, def: 0.25, help: 'Sudden elbows where a tip died back and a side shoot took over. Makes old trees look old.' }
      ] },
      { group: 'Trunk', open: true, items: [
        { key: 'trunkHeight', label: 'Bole height (to main fork)', min: 0.8, max: 12, step: 0.1, def: 3.2, help: 'Height of the clear trunk before it splits into main limbs.' },
        { key: 'trunkRadius', label: 'Trunk radius', min: 0.1, max: 1.6, step: 0.01, def: 0.6, help: 'Radius of the trunk just above the root flare. All other thicknesses follow from this via the pipe model.' },
        { key: 'trunkLean', label: 'Trunk lean', min: 0, max: 1, step: 0.01, def: 0.08, help: 'Initial tilt of the trunk (it then straightens toward vertical).' },
        { key: 'trunkLaterals', label: 'Low limbs on bole', min: 0, max: 4, step: 1, def: 1, int: true, help: 'Extra limbs that leave the trunk below the main fork.' },
        { key: 'firstLimbHeight', label: 'Lowest limb height', min: 0.5, max: 8, step: 0.1, def: 1.8, help: 'How high above ground the lowest side limb may start.' }
      ] },
      { group: 'Limbs & Forks', open: true, items: [
        { key: 'limbCount', label: 'Main limbs at crown', min: 1, max: 8, step: 1, def: 4, int: true, help: 'How many big limbs the trunk splits into. 1 = single leader (conifer-like).' },
        { key: 'apicalControl', label: 'Apical control', min: 0, max: 1, step: 0.01, def: 0.1, help: '0 = decurrent (oak: no leader, all forks equal). 1 = excurrent (spruce: one straight leader, weaker side branches).' },
        { key: 'forkAngle', label: 'Fork angle', min: 10, max: 90, step: 1, def: 55, help: 'Angle (degrees) between a parent branch and the branches it forks into.' },
        { key: 'forkCount', label: 'Forks on sub-branches', min: 1, max: 3, step: 1, def: 2, int: true, help: 'Branches each limb splits into at its end. 1 = no end fork (side branches only).' },
        { key: 'lateralDensity', label: 'Side branches per metre', min: 0, max: 2, step: 0.01, def: 0.5, help: 'Density of side branches along a limb.' },
        { key: 'lateralAngle', label: 'Side branch angle', min: 25, max: 100, step: 1, def: 60, help: 'Angle (degrees) at which side branches leave their parent.' },
        { key: 'lateralStart', label: 'Side branches begin at', min: 0, max: 0.9, step: 0.01, def: 0.3, help: 'Fraction along a limb before side branches start (higher = bare inner limb).' },
        { key: 'tipShortening', label: 'Tip shortening', min: 0, max: 1, step: 0.01, def: 0.35, help: 'Side branches nearer the tip are shorter. High values give a conical outline.' }
      ] },
      { group: 'Size & Detail', open: false, items: [
        { key: 'limbLength', label: 'Main limb length (m)', min: 1, max: 16, step: 0.1, def: 6, help: 'Length of the first-order limbs.' },
        { key: 'lengthRatio', label: 'Length ratio per level', min: 0.3, max: 0.95, step: 0.01, def: 0.62, help: 'Each branching level is this fraction of the previous level length.' },
        { key: 'depth', label: 'Branching levels', min: 2, max: 6, step: 1, def: 5, int: true, help: 'How many levels of branching beyond the trunk. More = finer twigs and more cost.' },
        { key: 'segmentLength', label: 'Segment length', min: 0.25, max: 1.2, step: 0.01, def: 0.5, help: 'Skeleton resolution. Smaller = smoother curves, slower.' }
      ] },
      { group: 'Shape forces', open: false, items: [
        { key: 'uprightness', label: 'Uprightness (- weeping)', min: -1, max: 1, step: 0.01, def: 0.4, help: 'Pull toward the light. Positive = limbs curve up at the tips. Negative = weeping.' },
        { key: 'sag', label: 'Sag under weight', min: 0, max: 1, step: 0.01, def: 0.3, help: 'Droop of long horizontal limbs, increasing toward the tip.' }
      ] },
      { group: 'Crown envelope', open: false, items: [
        { key: 'crownWidth', label: 'Crown width (m)', min: 3, max: 40, step: 0.5, def: 14, help: 'Diameter of the volume the foliage is allowed to fill.' },
        { key: 'crownHeight', label: 'Crown height (m)', min: 3, max: 30, step: 0.5, def: 9, help: 'Height of the crown volume.' },
        { key: 'crownBase', label: 'Crown base height (m)', min: 0, max: 15, step: 0.1, def: 3, help: 'Height of the bottom of the crown volume.' },
        { key: 'crownRoundness', label: 'Crown squareness', min: 1.5, max: 6, step: 0.1, def: 2.6, help: '2 = ellipsoid. Higher = boxier, fuller shoulders.' },
        { key: 'crownConfine', label: 'Crown confinement', min: 0, max: 1, step: 0.01, def: 0.55, help: '0 = branches ignore the envelope. 1 = strongly steered inward and pruned outside it.' }
      ] },
      { group: 'Thickness', open: false, items: [
        { key: 'pipeExponent', label: 'Pipe exponent', min: 1.8, max: 3.2, step: 0.01, def: 2.3, help: 'Limb areas add up at forks (r^exponent). 2 = Leonardo rule. Higher = slimmer trunk relative to limbs.' },
        { key: 'taper', label: 'Taper', min: 0, max: 1, step: 0.01, def: 0.35, help: 'Extra thinning along a limb (stands in for unseen twigs).' },
        { key: 'tipRadius', label: 'Twig tip radius (m)', min: 0.004, max: 0.04, step: 0.001, def: 0.012, help: 'Minimum radius at twig ends.' },
        { key: 'junctionFlare', label: 'Junction flare', min: 0, max: 1.5, step: 0.01, def: 0.6, help: 'Swelling collar where a branch leaves its parent.' },
        { key: 'barkRidges', label: 'Bark ridges', min: 0, max: 1, step: 0.01, def: 0.35, help: 'Vertical fluting of the surface.' }
      ] },
      { group: 'Roots & base', open: false, items: [
        { key: 'rootCount', label: 'Surface roots', min: 0, max: 12, step: 1, def: 6, int: true, help: 'Number of big roots radiating from the base.' },
        { key: 'rootLength', label: 'Root length (m)', min: 1, max: 12, step: 0.1, def: 4.5, help: 'Reach of the main roots.' },
        { key: 'rootThickness', label: 'Root thickness', min: 0.15, max: 0.8, step: 0.01, def: 0.42, help: 'Root radius at the base as a fraction of trunk radius.' },
        { key: 'rootBranching', label: 'Root branching', min: 0, max: 1.5, step: 0.01, def: 0.5, help: 'Side roots per root.' },
        { key: 'baseFlare', label: 'Trunk base flare', min: 0, max: 1.5, step: 0.01, def: 0.6, help: 'Buttressing: the trunk swells and flows into the roots.' }
      ] },
      { group: 'Space', open: false, items: [
        { key: 'clearance', label: 'Branch clearance', min: 0, max: 1.5, step: 0.01, def: 0.8, help: 'Avoidance between branches. 0 = may intersect. Higher = branches steer apart and tips that cannot escape are pruned.' }
      ] },
      { group: 'Foliage (preview blobs)', open: false, items: [
        { key: 'leafSize', label: 'Leaf clump size', min: 0.15, max: 1.5, step: 0.01, def: 0.55, help: 'Size of the preview leaf clumps (toggle with the Leaves button).' },
        { key: 'leafCoverage', label: 'Leaf coverage', min: 0, max: 1, step: 0.01, def: 0.6, help: 'Fraction of twig nodes that carry a clump.' }
      ] }
    ];
  }

  static get DEFAULTS() {
    const d = {};
    for (const g of TreeGenerator.SPEC) for (const it of g.items) d[it.key] = it.def;
    return d;
  }

  static sanitize(user) {
    const P = {};
    for (const g of TreeGenerator.SPEC) {
      for (const it of g.items) {
        let v = user && user[it.key] !== undefined ? Number(user[it.key]) : it.def;
        if (!isFinite(v)) v = it.def;
        v = Math.min(it.max, Math.max(it.min, v));
        if (it.int) v = Math.round(v);
        P[it.key] = v;
      }
    }
    return P;
  }

  // ───────────────────────── hashing / noise (per-branch determinism) ─────────────────────────
  static h32(a, b, c) {
    let h = (a | 0) ^ 0x9e3779b9;
    h = Math.imul(h ^ (b | 0), 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h ^ (c | 0), 0xc2b2ae35);
    h ^= h >>> 16;
    h = Math.imul(h ^ ((a | 0) >>> 7), 0x27d4eb2f);
    h ^= h >>> 15;
    return h >>> 0;
  }
  static rnd(a, b, c) { return TreeGenerator.h32(a, b, c) / 4294967296; }
  static vnoise(a, ch, x) {
    const i = Math.floor(x), f = x - i, s = f * f * (3 - 2 * f);
    const r0 = TreeGenerator.rnd(a, i, ch), r1 = TreeGenerator.rnd(a, i + 1, ch);
    return r0 + (r1 - r0) * s;
  }

  // ───────────────────────── main entry ─────────────────────────
  /**
   * @param {object} userParams  any subset of SPEC keys
   * @param {object} env         optional environment hooks: { groundY(x,z), obstacleSDF([x,y,z]) -> signed distance (<0 inside) }
   * @returns skeleton { params, nodes, branches, rootAzimuths, trunkR, stats }
   */
  static generate(userParams, env) {
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const t0 = now();
    const P = TreeGenerator.sanitize(userParams);
    const E = env || {};
    const groundY = typeof E.groundY === 'function' ? E.groundY : () => 0;
    const obstacle = typeof E.obstacleSDF === 'function' ? E.obstacleSDF : null;
    const rnd = TreeGenerator.rnd, vn = TreeGenerator.vnoise, H = TreeGenerator.h32;
    const PI2 = Math.PI * 2, DEG = Math.PI / 180, MAX_NODES = 40000;

    // --- tiny vector helpers (arrays of 3) ---
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const perp = (d) => {
      const ref = Math.abs(d[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
      const u = norm3(cross(ref, d));
      return [u, cross(d, u)];
    };
    // direction at angle `ang` from d, rotated around d by azimuth `az`
    const rotToward = (d, ang, az) => {
      const uv = perp(d), u = uv[0], v = uv[1];
      const s = Math.sin(ang), c = Math.cos(ang), ca = Math.cos(az), sa = Math.sin(az);
      return norm3([
        d[0] * c + (u[0] * ca + v[0] * sa) * s,
        d[1] * c + (u[1] * ca + v[1] * sa) * s,
        d[2] * c + (u[2] * ca + v[2] * sa) * s
      ]);
    };

    const nodes = [], branches = [];
    const grid = new Map(), CELL = 0.75;
    const gkey = (ix, iy, iz) => ((ix + 1024) * 2048 + (iy + 1024)) * 2048 + (iz + 1024);

    // --- age: which branching orders exist and how developed they are ---
    const age = P.age;
    const orderGrowth = (o) => {
      const birth = (o / (P.depth + 1)) * 0.85;
      const x = Math.min(1, Math.max(0, (age - birth) / 0.3));
      return x * x * (3 - 2 * x);
    };
    const ageR = Math.pow(Math.min(1, Math.max(0, (age - 0.1) / 0.9)), 1.2);
    const trunkREff = P.trunkRadius * (0.12 + 0.88 * ageR);
    const sagAge = Math.pow(age, 1.3);
    const Lbase = (o) => P.limbLength * Math.pow(P.lengthRatio, o - 1) * orderGrowth(o);

    // --- crown envelope (superellipsoid): s<1 inside, s>1 outside ---
    const cyC = P.crownBase + P.crownHeight * 0.5, Rx = P.crownWidth * 0.5, Ry = P.crownHeight * 0.5, ce = P.crownRoundness;
    const envS = (x, y, z) => {
      const hx = Math.hypot(x, z) / Rx, hy = Math.abs(y - cyC) / Ry;
      return Math.pow(Math.pow(hx, ce) + Math.pow(hy, ce), 1 / ce);
    };

    const maxOrder = Math.max(P.depth, 2);
    const queue = [];
    for (let o = 0; o <= maxOrder + 1; o++) queue.push([]);
    const rootBid = (P.seed * 7919 + 13) | 0;
    let capped = false;

    // ───────────────────────── grow one branch ─────────────────────────
    const grow = (spec) => {
      const order = spec.order, root = spec.kind === 1, bid = spec.bid;
      const rootBase = trunkREff * P.rootThickness;
      // estimated radius (real radii come later from the pipe model); used for clearance checks
      const rEst = (t) => root
        ? Math.max(0.02, rootBase * Math.pow(0.6, order - 1) * (1 - 0.7 * t))
        : Math.max(0.02, trunkREff * Math.pow(0.55, order) * (1 - 0.6 * t));
      const nSeg = Math.max(2, Math.round(spec.length / (P.segmentLength * (0.35 + 0.65 * Math.pow(0.6, order)))));
      const segLen = spec.length / nSeg;
      const br = { idx: branches.length, bid, order, kind: spec.kind, parentNode: spec.parentNode, nodes: [], forkEnd: false, rootGroup: spec.rootGroup };
      branches.push(br);

      const addNode = (pos, seg, t) => {
        const idx = nodes.length;
        nodes.push({
          p: pos,
          parent: br.nodes.length ? br.nodes[br.nodes.length - 1] : spec.parentNode,
          branch: br.idx, order, kind: spec.kind, seg, t,
          local: br.nodes.length, r: 0, a: 0, re: rEst(t), rootGroup: spec.rootGroup, leaf: false
        });
        br.nodes.push(idx);
        const k = gkey(Math.floor(pos[0] / CELL), Math.floor(pos[1] / CELL), Math.floor(pos[2] / CELL));
        let l = grid.get(k);
        if (!l) { l = []; grid.set(k, l); }
        l.push(idx);
        return idx;
      };

      // --- schedule side branches (by local node index) ---
      const lat = {};
      if (!root && order < P.depth) {
        let count, tS, tE;
        if (order === 0) {
          count = P.trunkLaterals; tS = Math.min(0.85, (P.firstLimbHeight + 0.3) / spec.length); tE = 0.9;
        } else {
          tS = P.lateralStart; tE = 0.94;
          count = Math.round(Math.max(0, tE - tS) * spec.length * P.lateralDensity);
        }
        for (let j = 0; j < count; j++) {
          if (rnd(bid, 100 + j, 1) < P.chaos * 0.2) continue;
          let t = count === 1 ? (tS + tE) * 0.5 : tS + (tE - tS) * (j / (count - 1));
          t += (rnd(bid, 100 + j, 2) - 0.5) * P.chaos * 0.6 * (tE - tS) / Math.max(1, count);
          const li = Math.min(nSeg - 1, Math.max(1, Math.round(t * nSeg)));
          (lat[li] = lat[li] || []).push({ slot: j, t });
        }
      } else if (root && order < 2) {
        const count = Math.round(spec.length * P.rootBranching * 0.7);
        for (let j = 0; j < count; j++) {
          const t = count === 1 ? 0.5 : 0.2 + 0.65 * (j / (count - 1));
          const li = Math.min(nSeg - 1, Math.max(1, Math.round(t * nSeg)));
          (lat[li] = lat[li] || []).push({ slot: j, t });
        }
      }

      const spawnLateral = (L, nodeIdx, dirNow) => {
        const slot = L.slot, t = L.t;
        const az = rnd(bid, 120, 0) * PI2 + slot * 2.39996 + (rnd(bid, 100 + slot, 3) - 0.5) * P.chaos * 1.6;
        let len, d;
        if (root) {
          d = rotToward(dirNow, 0.7 + 0.5 * rnd(bid, 100 + slot, 4), az);
          d = norm3([d[0], d[1] * 0.3, d[2]]);
          len = spec.length * (0.55 - 0.25 * t) * (1 + (rnd(bid, 100 + slot, 5) - 0.5) * P.chaos);
        } else {
          const ang = P.lateralAngle * DEG * (1 + (rnd(bid, 100 + slot, 4) - 0.5) * P.chaos * 0.5);
          d = rotToward(dirNow, ang, az);
          d = norm3([d[0], d[1] + P.uprightness * 0.12, d[2]]);
          len = Lbase(order + 1) * (1 - P.tipShortening * t) * (1 + (rnd(bid, 100 + slot, 5) - 0.5) * P.chaos * 0.8);
          if (order === 0) len *= 0.8;
          len = Math.min(len, spec.length * 0.9);
        }
        if (len < 0.18) return;
        queue[order + 1].push({
          order: order + 1, kind: spec.kind, bid: H(bid, slot, 77) | 0,
          pos: nodes[nodeIdx].p.slice(), dir: d, length: len, parentNode: nodeIdx, rootGroup: spec.rootGroup
        });
      };

      // terminal fork: the branch ends and splits into k children (this is what makes limbs flow out of the trunk)
      const spawnFork = (lastIdx, dirEnd) => {
        if (root || order >= P.depth) return;
        const k = order === 0 ? Math.max(1, Math.round(P.limbCount)) : Math.round(P.forkCount);
        if (order > 0 && k < 2) return;
        const A = P.apicalControl, baseAng = P.forkAngle * DEG, Lb = Lbase(order + 1);
        const az0 = rnd(bid, 200, 0) * PI2;
        for (let j = 0; j < k; j++) {
          const jit = rnd(bid, 210 + j, 1) * 2 - 1, jit2 = rnd(bid, 210 + j, 2) * 2 - 1, jit3 = rnd(bid, 210 + j, 3) * 2 - 1;
          const az = az0 + j * (PI2 / k) + jit * P.chaos * 0.45 * (PI2 / k);
          const leader = j === 0;
          let ang = baseAng * (1 + 0.3 * P.chaos * jit2);
          if (leader) ang *= (1 - A);
          if (k === 1) ang = baseAng * 0.2 * (1 + P.chaos * jit2);
          const lenMul = leader ? (1 + 0.4 * A) : (1 - 0.3 * A);
          const len = Lb * lenMul * (1 + 0.35 * P.chaos * jit3);
          if (len < 0.18) continue;
          queue[order + 1].push({
            order: order + 1, kind: 0, bid: H(bid, 300 + j, 77) | 0,
            pos: nodes[lastIdx].p.slice(), dir: rotToward(dirEnd, ang, az), length: len, parentNode: lastIdx, rootGroup: -1
          });
          br.forkEnd = true;
        }
      };

      // --- walk the branch ---
      let p = spec.pos.slice();
      let dirCur = spec.dir.slice();
      addNode(p, 0, 0);
      let pruned = false, strikes = 0;
      const exempt = root ? 0.5 : 3.0 * rEst(0) + 0.15;
      const margin = 0.05 + 0.08 * P.clearance;
      const useCol = P.clearance > 0.02 && order >= 1;

      for (let i = 1; i <= nSeg; i++) {
        const t = i / nSeg, along = i * segLen;
        const uv = perp(dirCur), u = uv[0], v = uv[1];
        const freq = 0.55 * (1 + 0.3 * order);
        const n1 = vn(bid, 0, along * freq) * 2 - 1, n2 = vn(bid, 1, along * freq) * 2 - 1;
        let wS = P.curviness * (0.3 + 0.7 * P.chaos) * 1.3;
        if (order === 0) wS *= 0.45;
        if (root) wS *= 1.2;
        const d = [
          dirCur[0] + (u[0] * n1 + v[0] * n2) * wS * segLen,
          dirCur[1] + (u[1] * n1 + v[1] * n2) * wS * segLen * (root ? 0.5 : 1),
          dirCur[2] + (u[2] * n1 + v[2] * n2) * wS * segLen
        ];

        // tropisms
        if (root) {
          const g = groundY(p[0], p[2]);
          const dive = Math.max(0, t - 0.55) * spec.length * 0.45;       // roots dive into the soil near their tips
          const target = g + rEst(t) * 0.45 - dive;                      // otherwise hug the surface
          d[1] += Math.max(-0.6, Math.min(0.6, target - p[1])) * 1.6 * segLen;
          d[1] *= 0.9;
          if (order === 1) {                                              // keep running outward
            const hl = Math.hypot(p[0], p[2]) || 1;
            d[0] += p[0] / hl * 0.3 * segLen; d[2] += p[2] / hl * 0.3 * segLen;
          }
        } else if (order === 0) {
          d[1] += 0.3 * segLen * (1 - dirCur[1]);                         // trunk straightens toward vertical
        } else {
          const horiz = Math.sqrt(Math.max(0, 1 - dirCur[1] * dirCur[1]));
          const up = P.uprightness * (0.2 + 0.8 * t) * 0.9;               // tips reach for light
          const sg = P.sag * sagAge * horiz * (0.2 + 0.8 * t) * 0.9;      // cantilever droop
          d[1] += (up - sg) * segLen * 1.4;
        }

        // crown envelope: soft pull inward, prune tips that escape
        if (!root && order >= 1) {
          const s = envS(p[0], p[1], p[2]);
          if (s > 0.8) {
            const w = (s - 0.8) * P.crownConfine * 3.0 * segLen;
            const gx = -p[0] / (Rx * Rx), gy = -(p[1] - cyC) / (Ry * Ry), gz = -p[2] / (Rx * Rx);
            const gl = Math.hypot(gx, gy, gz) || 1;
            d[0] += gx / gl * w; d[1] += gy / gl * w; d[2] += gz / gl * w;
          }
          const pruneS = 1.1 + (1 - P.crownConfine) * 1.3 + (order === 1 ? 0.5 : 0);
          if (s > pruneS) { pruned = true; break; }
          const gy0 = groundY(p[0], p[2]);
          if (p[1] < gy0 + 0.5) d[1] += (gy0 + 0.5 - p[1]) * 2.5 * segLen;   // stay off the ground
        }

        let dd = norm3(d);

        // damage kink: abrupt elbow
        if (!root && order >= 1 && P.kinks > 0 && i > 1 && i < nSeg && rnd(bid, 400 + i, 3) < P.kinks * 0.5 * segLen) {
          const ang = (0.35 + 0.65 * rnd(bid, 400 + i, 4)) * (0.4 + 0.8 * P.kinks);
          dd = rotToward(dd, ang, rnd(bid, 400 + i, 5) * PI2);
        }

        // clearance: repel from non-related nodes of the same kind; obstacle SDF hook
        if (useCol || obstacle) {
          const pc = [p[0] + dd[0] * segLen, p[1] + dd[1] * segLen, p[2] + dd[2] * segLen];
          const rE = rEst(t);
          let fx = 0, fy = 0, fz = 0, tight = false;
          if (useCol && along > exempt) {
            const cx = Math.floor(pc[0] / CELL), cy = Math.floor(pc[1] / CELL), cz = Math.floor(pc[2] / CELL);
            for (let ix = cx - 1; ix <= cx + 1; ix++) for (let iy = cy - 1; iy <= cy + 1; iy++) for (let iz = cz - 1; iz <= cz + 1; iz++) {
              const lst = grid.get(gkey(ix, iy, iz));
              if (!lst) continue;
              for (let m = 0; m < lst.length; m++) {
                const q = nodes[lst[m]];
                if (q.kind !== spec.kind) continue;
                if (q.branch === br.idx && (br.nodes.length - q.local) < 9) continue;
                const ex = pc[0] - q.p[0], ey = pc[1] - q.p[1], ez = pc[2] - q.p[2];
                const d2 = ex * ex + ey * ey + ez * ez;
                const minD = Math.min(0.75, rE + q.re + margin);
                if (d2 >= minD * minD) continue;
                const dist = Math.sqrt(d2) || 1e-4;
                const kf = (minD - dist) / minD;
                fx += ex / dist * kf; fy += ey / dist * kf; fz += ez / dist * kf;
                if (dist < 0.5 * minD) tight = true;
              }
            }
            const fl = Math.hypot(fx, fy, fz);
            if (fl > 1) { fx /= fl; fy /= fl; fz /= fl; }
            fx *= P.clearance * 1.2; fy *= P.clearance * 1.2; fz *= P.clearance * 1.2;
            if (tight && order >= 2) { strikes++; if (strikes >= 3) { pruned = true; break; } } else strikes = 0;
          }
          if (obstacle) {
            const sd = obstacle(pc);
            if (sd < rE + 0.25) {
              const e = 0.1;
              const gx = obstacle([pc[0] + e, pc[1], pc[2]]) - obstacle([pc[0] - e, pc[1], pc[2]]);
              const gy = obstacle([pc[0], pc[1] + e, pc[2]]) - obstacle([pc[0], pc[1] - e, pc[2]]);
              const gz = obstacle([pc[0], pc[1], pc[2] + e]) - obstacle([pc[0], pc[1], pc[2] - e]);
              const gl = Math.hypot(gx, gy, gz) || 1, kf = Math.min(1.5, (rE + 0.25 - sd) / 0.25);
              fx += gx / gl * kf; fy += gy / gl * kf; fz += gz / gl * kf;
            }
          }
          dd = norm3([dd[0] + fx, dd[1] + fy, dd[2] + fz]);
        }

        dirCur = dd;
        p = [p[0] + dirCur[0] * segLen, p[1] + dirCur[1] * segLen, p[2] + dirCur[2] * segLen];
        if (!root && order >= 1) { const gy = groundY(p[0], p[2]) + 0.15; if (p[1] < gy) p[1] = gy; }
        const ni = addNode(p, segLen, t);
        if (lat[i]) for (const L of lat[i]) spawnLateral(L, ni, dirCur);
      }

      if (!pruned && br.nodes.length > 1) spawnFork(br.nodes[br.nodes.length - 1], dirCur);
    };

    // ───────────────────────── seed trunk + roots ─────────────────────────
    const trunkLen = P.trunkHeight * (0.3 + 0.7 * orderGrowth(0));
    const lean = P.trunkLean * 0.6, leanAz = rnd(rootBid, 1, 1) * PI2;
    queue[0].push({
      order: 0, kind: 0, bid: rootBid, pos: [0, -0.3, 0],
      dir: norm3([Math.sin(lean) * Math.cos(leanAz), Math.cos(lean), Math.sin(lean) * Math.sin(leanAz)]),
      length: trunkLen + 0.3, parentNode: -1, rootGroup: -1
    });

    const rootAz = [];
    const rc = P.rootCount, rootAz0 = rnd(rootBid, 2, 2) * PI2, g0 = groundY(0, 0);
    for (let j = 0; j < rc; j++) {
      const bid = H(rootBid, 900 + j, 5) | 0;
      const az = rootAz0 + (j / rc) * PI2 + (rnd(bid, 1, 2) - 0.5) * (PI2 / rc) * P.chaos * 0.9;
      const len = P.rootLength * (0.3 + 0.7 * ageR) * (0.75 + 0.5 * rnd(bid, 2, 2));
      const startR = trunkREff * 0.5;
      queue[1].push({
        order: 1, kind: 1, bid,
        pos: [Math.cos(az) * startR, g0 + trunkREff * 0.85, Math.sin(az) * startR],
        dir: norm3([Math.cos(az) * 0.9, -0.5, Math.sin(az) * 0.9]),
        length: len, parentNode: -1, rootGroup: j
      });
      rootAz.push(az);
    }

    // ───────────────────────── grow by order (big limbs claim space first) ─────────────────────────
    for (let o = 0; o <= maxOrder; o++) {
      for (let q = 0; q < queue[o].length; q++) {
        if (nodes.length >= MAX_NODES) { capped = true; break; }
        grow(queue[o][q]);
      }
    }

    // ───────────────────────── pipe model: radii from tips down ─────────────────────────
    const N = nodes.length, e = P.pipeExponent, inv = 1 / e;
    const tipA = Math.pow(P.tipRadius, e);
    const acc = new Float64Array(N);
    for (let i = N - 1; i >= 0; i--) {
      const nd = nodes[i];
      const isLeaf = !(acc[i] > 0);
      const a = isLeaf ? tipA : acc[i];
      nd.a = a; nd.leaf = isLeaf;
      if (nd.parent >= 0) {
        const par = nodes[nd.parent];
        if (!(nd.kind === 1 && par.kind === 0)) acc[nd.parent] += a * (1 + 0.8 * P.taper * nd.seg);
      }
    }
    const rawBase = Math.pow(nodes[0].a, inv) || 1;
    const S = trunkREff / rawBase;
    const rootFactor = [];
    const rootCountScale = rc > 4 ? Math.sqrt(4 / rc) : 1;
    for (let i = 0; i < N; i++) {
      const nd = nodes[i];
      if (nd.kind === 1 && nd.parent < 0) {
        const raw = Math.pow(nd.a, inv) || 1;
        rootFactor[nd.rootGroup] = (trunkREff * P.rootThickness * rootCountScale) / raw;
      }
    }
    const rMin = P.tipRadius * 0.7;
    for (let i = 0; i < N; i++) {
      const nd = nodes[i];
      const raw = Math.pow(nd.a, inv);
      const f = nd.kind === 1 ? (rootFactor[nd.rootGroup] || S) : S;
      nd.r = Math.max(rMin, raw * f);
    }

    // ───────────────────────── stats ─────────────────────────
    let maxY = 0, spread = 0, tips = 0;
    for (const nd of nodes) {
      if (nd.p[1] > maxY) maxY = nd.p[1];
      if (nd.kind === 0) { const hd = Math.hypot(nd.p[0], nd.p[2]); if (hd > spread) spread = hd; }
      if (nd.leaf && nd.kind === 0) tips++;
    }
    return {
      params: P, nodes, branches, rootAzimuths: rootAz, trunkR: trunkREff,
      stats: { nodes: N, branches: branches.length, tips, height: maxY, spread: spread * 2, capped, ms: now() - t0 }
    };
  }
}

globalThis.TreeGenerator = TreeGenerator;
if (typeof module !== 'undefined' && module.exports) module.exports = TreeGenerator;