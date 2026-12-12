/**
 * TreeMesher — turns a TreeGenerator skeleton into THREE geometry.
 * Step-1 surface: one smooth tube per branch (Catmull-Rom through nodes, parallel-transport frames),
 * flared collars where branches leave their parent, hemispherical caps at ends/forks, root buttressing
 * at the trunk base, bark ridges, vertex-color bark. All branches are merged into ONE BufferGeometry.
 * Step 2 will replace the junction handling with a smooth-union (SDF) surface.
 */
class TreeMesher {
  static build(THREE, sk, opts = {}) {
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const t0 = now();
    const P = sk.params, nodes = sk.nodes, rootAz = sk.rootAzimuths || [];
    const PI2 = Math.PI * 2;
    const pos = [], col = [], idx = [];
    const cLow = new THREE.Color(0x3b2f25), cHigh = new THREE.Color(0x7a6a55), cMoss = new THREE.Color(0x56663a), tmp = new THREE.Color();

    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l < 1e-9 ? [0, 1, 0] : [a[0] / l, a[1] / l, a[2] / l]; };
    const crf = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

    for (const br of sk.branches) {
      const ids = br.nodes, m = ids.length;
      if (m < 2) continue;
      const sub = br.order <= 1 ? 3 : (br.order === 2 ? 2 : 1);
      const K = (m - 1) * sub + 1;
      const cp = ids.map((i) => nodes[i].p), rr = ids.map((i) => nodes[i].r);
      const ext0 = [2 * cp[0][0] - cp[1][0], 2 * cp[0][1] - cp[1][1], 2 * cp[0][2] - cp[1][2]];
      const ext1 = [2 * cp[m - 1][0] - cp[m - 2][0], 2 * cp[m - 1][1] - cp[m - 2][1], 2 * cp[m - 1][2] - cp[m - 2][2]];
      const at = (i) => (i < 0 ? ext0 : (i >= m ? ext1 : cp[i]));

      // sample the spline
      const C = new Array(K), Rr = new Array(K);
      for (let k = 0; k < K; k++) {
        const f = (k / (K - 1)) * (m - 1);
        let i = Math.floor(f); if (i >= m - 1) i = m - 2;
        const t = f - i;
        const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
        C[k] = [crf(a[0], b[0], c[0], d[0], t), crf(a[1], b[1], c[1], d[1], t), crf(a[2], b[2], c[2], d[2], t)];
        Rr[k] = rr[i] + (rr[i + 1] - rr[i]) * t;
      }

      // tangents + parallel-transport frames
      const T = new Array(K), Nn = new Array(K), Bb = new Array(K);
      for (let k = 0; k < K; k++) {
        const a = C[Math.max(0, k - 1)], b = C[Math.min(K - 1, k + 1)];
        T[k] = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      }
      {
        const ref = Math.abs(T[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        Nn[0] = norm(cross(ref, T[0]));
        Bb[0] = cross(T[0], Nn[0]);
        for (let k = 1; k < K; k++) {
          const pn = Nn[k - 1], tk = T[k];
          const dp = pn[0] * tk[0] + pn[1] * tk[1] + pn[2] * tk[2];
          let n = [pn[0] - tk[0] * dp, pn[1] - tk[1] * dp, pn[2] - tk[2] * dp];
          if (Math.hypot(n[0], n[1], n[2]) < 1e-6) { const ref = Math.abs(tk[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; n = cross(ref, tk); }
          Nn[k] = norm(n); Bb[k] = cross(tk, Nn[k]);
        }
      }

      let rmax = 0; for (const r of rr) if (r > rmax) rmax = r;
      const rad = Math.max(5, Math.min(16, Math.round(5 + 18 * Math.sqrt(rmax))));
      const parentR = br.parentNode >= 0 ? nodes[br.parentNode].r : 0;
      const flare = (br.kind === 0 && parentR > 0) ? P.junctionFlare : 0;
      const Lf = Math.max(2 * rr[0], parentR * 1.1);
      const ridgeN = br.order === 0 ? 7 : 5, phase = (br.idx * 1.7) % PI2;
      const to = Math.min(1, br.order / Math.max(1, P.depth));
      const base0 = pos.length / 3;

      const pushRing = (c, N_, B_, radius, shade) => {
        // colour for this ring is set by caller via tmp
        for (let j = 0; j < rad; j++) {
          const th = (j / rad) * PI2, ct = Math.cos(th), st = Math.sin(th);
          pos.push(c[0] + (N_[0] * ct + B_[0] * st) * radius, c[1] + (N_[1] * ct + B_[1] * st) * radius, c[2] + (N_[2] * ct + B_[2] * st) * radius);
          col.push(tmp.r * shade, tmp.g * shade, tmp.b * shade);
        }
      };

      let s = 0;
      for (let k = 0; k < K; k++) {
        if (k > 0) s += Math.hypot(C[k][0] - C[k - 1][0], C[k][1] - C[k - 1][1], C[k][2] - C[k - 1][2]);
        let base = Rr[k];
        if (flare > 0) {
          base *= 1 + flare * Math.exp(-s / Lf);
          const cap = parentR * 0.95 + 1.5 * s;
          if (base > cap) base = cap;
        }
        const y = C[k][1];
        const bf = br.order === 0 && br.kind === 0 ? P.baseFlare * Math.exp(-Math.max(0, y) / (sk.trunkR * 1.4 + 0.2)) : 0;
        const amp = P.barkRidges * 0.11 * Math.min(1, base / 0.12);
        tmp.copy(cLow).lerp(cHigh, Math.pow(to, 0.8));
        if (br.kind === 1) tmp.lerp(cMoss, 0.18);
        const Nk = Nn[k], Bk = Bb[k], c = C[k];
        for (let j = 0; j < rad; j++) {
          const th = (j / rad) * PI2, ct = Math.cos(th), st = Math.sin(th);
          const ox = Nk[0] * ct + Bk[0] * st, oy = Nk[1] * ct + Bk[1] * st, oz = Nk[2] * ct + Bk[2] * st;
          let r = base, ridge = 0;
          if (amp > 0.002) {
            ridge = Math.sin(th * ridgeN + phase + s * 0.9) * 0.7 + Math.sin(th * (2 * ridgeN + 1) - s * 1.7) * 0.3;
            r *= 1 + amp * ridge;
          }
          if (bf > 0.01) {
            const az = Math.atan2(oz, ox);
            let bump = 0;
            for (let q = 0; q < rootAz.length; q++) {
              const dd = Math.atan2(Math.sin(az - rootAz[q]), Math.cos(az - rootAz[q]));
              bump += Math.exp(-dd * dd / 0.2);
            }
            r *= 1 + bf * (0.3 + 0.9 * Math.min(1, bump));
          }
          const shade = 0.78 + 0.22 * (ridge * 0.5 + 0.5);
          pos.push(c[0] + ox * r, c[1] + oy * r, c[2] + oz * r);
          col.push(tmp.r * shade, tmp.g * shade, tmp.b * shade);
        }
      }

      // hemispherical end cap (2 rings + apex): this is the knuckle that child limbs emerge from at forks
      const kE = K - 1, rEnd = Rr[kE], Te = T[kE], Ne = Nn[kE], Be = Bb[kE], cE = C[kE];
      const capAng = [0.61, 1.22];
      for (const phi of capAng) {
        const ring = [cE[0] + Te[0] * rEnd * Math.sin(phi), cE[1] + Te[1] * rEnd * Math.sin(phi), cE[2] + Te[2] * rEnd * Math.sin(phi)];
        pushRing(ring, Ne, Be, rEnd * Math.cos(phi), 0.9);
      }
      const apexIdx = pos.length / 3;
      pos.push(cE[0] + Te[0] * rEnd, cE[1] + Te[1] * rEnd, cE[2] + Te[2] * rEnd);
      col.push(tmp.r * 0.9, tmp.g * 0.9, tmp.b * 0.9);

      const totalRings = K + capAng.length;
      for (let k = 0; k < totalRings - 1; k++) {
        const b0 = base0 + k * rad, b1 = base0 + (k + 1) * rad;
        for (let j = 0; j < rad; j++) {
          const jn = (j + 1) % rad;
          idx.push(b0 + j, b0 + jn, b1 + jn, b0 + j, b1 + jn, b1 + j);
        }
      }
      const bl = base0 + (totalRings - 1) * rad;
      for (let j = 0; j < rad; j++) idx.push(bl + j, bl + (j + 1) % rad, apexIdx);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide });
    const bark = new THREE.Mesh(geo, mat);
    bark.name = 'TreeBark';
    if (opts.shadows !== false) { bark.castShadow = true; bark.receiveShadow = true; }

    const group = new THREE.Group();
    group.name = 'OrganicTreeGroup';
    group.add(bark);
    const leaves = TreeMesher.buildLeaves(THREE, sk, opts);
    if (leaves) group.add(leaves);
    group.userData.bark = bark;
    group.userData.leaves = leaves;

    return { group, bark, leaves, stats: { verts: pos.length / 3, tris: idx.length / 3, leafClumps: leaves ? leaves.count : 0, ms: now() - t0 } };
  }

  // Preview foliage: instanced low-poly clumps on twig nodes (judge crown shape; real foliage comes later)
  static buildLeaves(THREE, sk, opts = {}) {
    const P = sk.params, rnd = TreeGenerator.rnd;
    const minOrder = Math.max(2, P.depth - 1);
    const cand = [];
    for (let i = 0; i < sk.nodes.length; i++) {
      const nd = sk.nodes[i];
      if (nd.kind !== 0 || nd.order < minOrder || nd.t < 0.25) continue;
      if (rnd(i, 4242, 1) > P.leafCoverage) continue;
      cand.push(i);
      if (cand.length >= 7000) break;
    }
    if (!cand.length) return null;
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const inst = new THREE.InstancedMesh(geo, mat, cand.length);
    const dummy = new THREE.Object3D(), color = new THREE.Color();
    cand.forEach((ni, n) => {
      const nd = sk.nodes[ni];
      const r1 = rnd(ni, 4242, 2), r2 = rnd(ni, 4242, 3), r3 = rnd(ni, 4242, 4), r4 = rnd(ni, 4242, 5);
      const s = P.leafSize * (0.7 + 0.6 * r1);
      dummy.position.set(nd.p[0] + (r2 - 0.5) * 0.3, nd.p[1] + (r3 - 0.5) * 0.3, nd.p[2] + (r4 - 0.5) * 0.3);
      dummy.rotation.set(r1 * 6.28, r2 * 6.28, r3 * 6.28);
      dummy.scale.set(s, s * 0.7, s);
      dummy.updateMatrix();
      inst.setMatrixAt(n, dummy.matrix);
      color.setHSL(0.22 + 0.06 * r2, 0.42 + 0.2 * r3, 0.2 + 0.12 * r4);
      inst.setColorAt(n, color);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    if (opts.shadows !== false) inst.castShadow = true;
    inst.name = 'TreeLeafClumps';
    return inst;
  }

  static dispose(group) {
    if (!group) return;
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose()); else o.material.dispose(); }
    });
    if (group.parent) group.parent.remove(group);
  }
}

globalThis.TreeMesher = TreeMesher;
if (typeof module !== 'undefined' && module.exports) module.exports = TreeMesher;