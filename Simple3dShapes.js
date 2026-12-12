class Simple3dShapes {
  constructor() {}

  static buildPrimitives(app, scene) {
      const THREE = app.THREE;
      const meshes = [];
      const wireObjects = [];
      const organicMeshes = [];

      const rootGroup = new THREE.Group();
      const foliageGroup = new THREE.Group();
      rootGroup.add(foliageGroup);
      scene.add(rootGroup);

      // Neutral monochrome clay palette + crisp ink wireframes
      const clayMaterials = {
        bark: new THREE.MeshLambertMaterial({
          color: 0xc9cfd8,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1
        }),
        wood: new THREE.MeshLambertMaterial({
          color: 0xd8dee6,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1
        }),
        wall: new THREE.MeshLambertMaterial({
          color: 0xebeff5,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1
        }),
        roof: new THREE.MeshLambertMaterial({
          color: 0xb6bfcc,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1
        }),
        stone: new THREE.MeshLambertMaterial({
          color: 0xc2c9d4,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1
        }),
        foliage: new THREE.MeshLambertMaterial({
          color: 0xd4dce6,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1
        }),
        accent: new THREE.MeshLambertMaterial({
          color: 0xaab4c2,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1
        }),
        dark: new THREE.MeshLambertMaterial({
          color: 0x5c6675,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1
        })
      };
      clayMaterials.foliage.userData.isFoliage = true;

      const lineMat = new THREE.LineBasicMaterial({
        color: 0x161d26,
        transparent: true,
        opacity: 0.9
      });

      const triWireMat = new THREE.LineBasicMaterial({
        color: 0x161d26,
        transparent: true,
        opacity: 0.78
      });

      const ctx = {
        THREE,
        clayMaterials,
        lineMat,
        triWireMat,
        meshes,
        wireObjects,
        organicMeshes,
        rootGroup,
        foliageGroup
      };

      // 1. Ground Mound & Grid
      this._buildGround(ctx);

      const grid = new THREE.GridHelper(9, 18, 0x6b7c93, 0x6b7c93);
      grid.position.y = -0.06;
      grid.material.transparent = true;
      grid.material.opacity = 0.26;
      grid.visible = true;
      scene.add(grid);

      // 2. Ancient Tree: Trunk, Roots, Boughs, Hollow, Burls, Foliage
      this._buildTree(ctx);

      // 3. Lower House Built Into Trunk (Doors, Windows, Chimney, Stepping Path)
      this._buildLowerHouse(ctx);

      // 4. Mid-Level Wrap-Around Balcony & Spiral Staircase
      this._buildBalconyAndStairs(ctx);

      // 5. Upper Level: Loft Cabin, Turret Spire, Suspension Bridge, Lookout & Hanging Pod
      this._buildUpperArchitecture(ctx);

      // 6. Whimsical Landmarks & Multi-Angle Props
      this._buildWhimsicalProps(ctx);

      // Controller for live viewport render styles (Full Tri Wire default)
      const controller = this._createStyleController(ctx, app, grid);
      controller.setStyle('full-tri');
      controller.setBackground('dark');

      return { meshes, grid, controller, rootGroup, foliageGroup };
    }

  static _createStyleController(ctx, app, grid) {
      const { THREE, clayMaterials, lineMat, triWireMat, meshes, wireObjects, foliageGroup } = ctx;
      let currentStyle = 'full-tri';
      let currentBg = 'dark';
      let triWireBuilt = false;

      const ensureTriWire = () => {
        if (triWireBuilt) return;
        triWireBuilt = true;
        meshes.forEach((mesh) => {
          if (!mesh.geometry) return;
          const wf = new THREE.WireframeGeometry(mesh.geometry);
          const lines = new THREE.LineSegments(wf, triWireMat);
          lines.visible = false;
          lines.renderOrder = 2;
          mesh.add(lines);
          mesh.userData.triWire = lines;
        });
      };

      const setBackground = (mode) => {
        currentBg = mode;
        const isPaper = mode === 'paper';
        const bgHex = isPaper ? 0xf6f8fa : 0x161b22;
        if (app.scene) {
          app.scene.background = new THREE.Color(bgHex);
        }
        if (app.renderer && app.renderer.domElement && app.renderer.domElement.parentElement) {
          app.renderer.domElement.parentElement.style.background = isPaper ? '#f6f8fa' : '#161b22';
        }

        const isLineOnly = currentStyle === 'xray-wire' || currentStyle === 'hidden-line';
        if (isLineOnly && !isPaper) {
          lineMat.color.setHex(0xcbe2ff);
          triWireMat.color.setHex(0xcbe2ff);
          triWireMat.opacity = currentStyle === 'xray-wire' ? 0.58 : 0.78;
        } else {
          lineMat.color.setHex(0x161d26);
          triWireMat.color.setHex(0x161d26);
          triWireMat.opacity = currentStyle === 'xray-wire' ? 0.55 : 0.78;
        }
      };

      const setStyle = (style) => {
        currentStyle = style;
        const allClay = Object.values(clayMaterials);
        const usesTri = style === 'full-tri' || style === 'hidden-line' || style === 'xray-wire';

        if (usesTri) ensureTriWire();

        meshes.forEach((m) => {
          m.visible = true;
          if (m.userData.triWire) m.userData.triWire.visible = usesTri;
        });

        if (style === 'full-tri') {
          allClay.forEach((mat) => {
            if (mat.userData.isFoliage) {
              mat.colorWrite = true;
              mat.transparent = true;
              mat.opacity = 0.22;
              mat.depthWrite = false;
            } else {
              mat.colorWrite = true;
              mat.transparent = false;
              mat.opacity = 1.0;
              mat.depthWrite = true;
            }
            mat.needsUpdate = true;
          });
          wireObjects.forEach((w) => (w.visible = false));
        } else if (style === 'hidden-line') {
          allClay.forEach((mat) => {
            mat.colorWrite = false;
            mat.transparent = false;
            mat.opacity = 1.0;
            mat.depthWrite = !mat.userData.isFoliage;
            mat.needsUpdate = true;
          });
          wireObjects.forEach((w) => (w.visible = false));
        } else if (style === 'xray-wire') {
          allClay.forEach((mat) => {
            mat.colorWrite = false;
            mat.transparent = false;
            mat.opacity = 1.0;
            mat.depthWrite = false;
            mat.needsUpdate = true;
          });
          wireObjects.forEach((w) => (w.visible = false));
        } else if (style === 'solid-wire') {
          allClay.forEach((mat) => {
            mat.colorWrite = true;
            mat.transparent = false;
            mat.opacity = 1.0;
            mat.depthWrite = true;
            mat.needsUpdate = true;
          });
          wireObjects.forEach((w) => (w.visible = true));
        } else if (style === 'clay-only') {
          allClay.forEach((mat) => {
            if (mat.userData.isFoliage) {
              mat.colorWrite = true;
              mat.transparent = true;
              mat.opacity = 0.38;
              mat.depthWrite = false;
            } else {
              mat.colorWrite = true;
              mat.transparent = false;
              mat.opacity = 1.0;
              mat.depthWrite = true;
            }
            mat.needsUpdate = true;
          });
          wireObjects.forEach((w) => (w.visible = false));
        }

        setBackground(currentBg);
      };

      const setFoliageVisible = (vis) => {
        foliageGroup.visible = Boolean(vis);
      };

      const setGridVisible = (vis) => {
        if (grid) grid.visible = Boolean(vis);
      };

      return {
        setStyle,
        setBackground,
        setFoliageVisible,
        setGridVisible,
        getStyle: () => currentStyle,
        getBackground: () => currentBg
      };
    }
  static _addPart(ctx, geometry, matKey, options = {}) {
    const { THREE, clayMaterials, lineMat, meshes, wireObjects, rootGroup } = ctx;
    const parent = options.parent || rootGroup;
    const mat = clayMaterials[matKey] || clayMaterials.wood;

    const mesh = new THREE.Mesh(geometry, mat);
    mesh.userData.locked = true;
    mesh.renderOrder = 0;

    if (options.pos) mesh.position.set(options.pos[0], options.pos[1], options.pos[2]);
    if (options.rot) mesh.rotation.set(options.rot[0], options.rot[1], options.rot[2]);
    if (options.scale) mesh.scale.set(options.scale[0], options.scale[1], options.scale[2]);

    let wireLine = null;
    if (options.customLines) {
      wireLine = new THREE.LineSegments(options.customLines, lineMat);
    } else if (options.wireMode !== 'none') {
      const thresh = options.edgeThreshold !== undefined ? options.edgeThreshold : 22;
      const edges = new THREE.EdgesGeometry(geometry, thresh);
      wireLine = new THREE.LineSegments(edges, lineMat);
    }

    if (wireLine) {
      wireLine.renderOrder = 1;
      mesh.add(wireLine);
      wireObjects.push(wireLine);
    }

    parent.add(mesh);
    meshes.push(mesh);
    return mesh;
  }

  static _buildOrganicTube(ctx, points, radiusFn, opts = {}) {
    const { THREE } = ctx;
    const tubularSegments = opts.tubularSegments || 18;
    const radialSegments = opts.radialSegments || 10;
    const closedStart = opts.closedStart !== false;
    const closedEnd = opts.closedEnd !== false;

    const vecs = points.map((p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
    const curve = new THREE.CatmullRomCurve3(vecs);
    const frames = curve.computeFrenetFrames(tubularSegments, false);

    const positions = [];
    const indices = [];
    const linePositions = [];

    const ringVerts = [];
    for (let i = 0; i <= tubularSegments; i++) {
      const t = i / tubularSegments;
      const P = curve.getPointAt(t);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      const ring = [];

      for (let j = 0; j < radialSegments; j++) {
        const theta = (j / radialSegments) * Math.PI * 2;
        const r = Math.max(0.004, radiusFn(t, theta));
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);

        const vx = P.x + r * (cos * N.x + sin * B.x);
        const vy = P.y + r * (cos * N.y + sin * B.y);
        const vz = P.z + r * (cos * N.z + sin * B.z);
        const idx = positions.length / 3;
        positions.push(vx, vy, vz);
        ring.push([vx, vy, vz, idx]);
      }
      ringVerts.push(ring);
    }

    for (let i = 0; i < tubularSegments; i++) {
      for (let j = 0; j < radialSegments; j++) {
        const jNext = (j + 1) % radialSegments;
        const a = ringVerts[i][j];
        const b = ringVerts[i + 1][j];
        const c = ringVerts[i + 1][jNext];
        const d = ringVerts[i][jNext];

        indices.push(a[3], d[3], c[3], a[3], c[3], b[3]);

        // Clean quad-topology wireframe (longitudinal rib + ring edge, no diagonals)
        linePositions.push(a[0], a[1], a[2], b[0], b[1], b[2]);
        linePositions.push(a[0], a[1], a[2], d[0], d[1], d[2]);
      }
    }

    // Final end ring wireframe
    const lastRing = ringVerts[tubularSegments];
    for (let j = 0; j < radialSegments; j++) {
      const p1 = lastRing[j];
      const p2 = lastRing[(j + 1) % radialSegments];
      linePositions.push(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    }

    if (closedStart) {
      const p0 = curve.getPointAt(0);
      const startCenter = positions.length / 3;
      positions.push(p0.x, p0.y, p0.z);
      for (let j = 0; j < radialSegments; j++) {
        const jNext = (j + 1) % radialSegments;
        indices.push(startCenter, ringVerts[0][jNext][3], ringVerts[0][j][3]);
      }
    }

    if (closedEnd) {
      const p1 = curve.getPointAt(1);
      const endCenter = positions.length / 3;
      positions.push(p1.x, p1.y, p1.z);
      for (let j = 0; j < radialSegments; j++) {
        const jNext = (j + 1) % radialSegments;
        indices.push(endCenter, lastRing[j][3], lastRing[jNext][3]);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));

    return { geometry, lineGeometry, curve };
  }

  static _buildGround(ctx) {
    const { THREE } = ctx;
    // Gently sculpted organic terrain disc
    const geom = new THREE.CylinderGeometry(2.75, 2.85, 0.14, 28, 3);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const ang = Math.atan2(z, x);
      if (y > 0) {
        // Keep central dwelling footprint relatively level, undulate outer mossy ring
        const outerFactor = Math.max(0, (r - 0.9) / 1.85);
        const bump =
          outerFactor *
          (0.06 * Math.sin(ang * 3 + 0.5) + 0.04 * Math.cos(ang * 5 - r * 1.4));
        const edgeSlope = r > 2.2 ? -0.05 * ((r - 2.2) / 0.65) : 0;
        pos.setY(i, 0.01 + bump + edgeSlope);
      } else {
        pos.setY(i, -0.08);
      }
    }
    geom.computeVertexNormals();
    this._addPart(ctx, geom, 'stone', { edgeThreshold: 26 });
  }

  static _buildTree(ctx) {
      const { THREE, foliageGroup } = ctx;

      // Main gnarled trunk
      const trunkSpec = this._buildOrganicTube(
        ctx,
        [
          [0.0, -0.04, 0.0],
          [0.05, 0.68, 0.03],
          [-0.07, 1.48, -0.04],
          [0.03, 2.15, 0.02],
          [0.0, 2.78, -0.02]
        ],
        (t, theta) => {
          const base =
            0.74 * Math.pow(1 - t, 0.55) + 0.28 * t + (t < 0.2 ? 0.12 * (1 - t / 0.2) : 0);
          const flute = 1 + 0.055 * Math.sin(theta * 5 + t * 3.5) + 0.03 * Math.cos(theta * 3 - t * 5);
          return base * flute;
        },
        { tubularSegments: 22, radialSegments: 14 }
      );
      this._addPart(ctx, trunkSpec.geometry, 'bark', { customLines: trunkSpec.lineGeometry });

      // 7 Sweeping Organic Buttress Roots (leaving front entrance + back cellar clear)
      const rootAngles = [
        { ang: 0.95, len: 1.95, arch: 0.04, r0: 0.22 },
        { ang: 1.62, len: 2.1, arch: 0.14, r0: 0.2 },
        { ang: 2.35, len: 1.85, arch: 0.03, r0: 0.21 },
        { ang: 3.12, len: 2.05, arch: 0.05, r0: 0.23 },
        { ang: 4.18, len: 1.95, arch: 0.16, r0: 0.21 },
        { ang: 4.88, len: 2.15, arch: 0.04, r0: 0.22 },
        { ang: 5.52, len: 1.75, arch: 0.03, r0: 0.18 }
      ];

      rootAngles.forEach((rc, idx) => {
        const ca = Math.sin(rc.ang);
        const cz = Math.cos(rc.ang);
        const perpX = cz;
        const perpZ = -ca;
        const wiggle = (idx % 2 === 0 ? 1 : -1) * 0.18;

        const rootSpec = this._buildOrganicTube(
          ctx,
          [
            [ca * 0.42, 0.52, cz * 0.42],
            [ca * 0.85 + perpX * wiggle * 0.5, 0.28 + rc.arch, cz * 0.85 + perpZ * wiggle * 0.5],
            [ca * (rc.len * 0.68) + perpX * wiggle, 0.1 + rc.arch * 0.6, cz * (rc.len * 0.68) + perpZ * wiggle],
            [ca * rc.len + perpX * wiggle * 0.4, -0.02, cz * rc.len + perpZ * wiggle * 0.4]
          ],
          (t, theta) => rc.r0 * (1 - 0.78 * t) * (1 + 0.08 * Math.sin(theta * 3 + t * 4)),
          { tubularSegments: 14, radialSegments: 8 }
        );
        this._addPart(ctx, rootSpec.geometry, 'bark', { customLines: rootSpec.lineGeometry });
      });

      // Primary Upper Boughs (carefully routed so stairs, bridge, and lookout deck have clean clearance)
      const boughs = [
        // Bough 1: Left bough supporting turret & hanging pod
        {
          pts: [
            [-0.08, 2.22, 0.04],
            [-0.78, 2.6, 0.28],
            [-1.52, 2.95, 0.34],
            [-1.85, 3.38, 0.22]
          ],
          r0: 0.26,
          r1: 0.07
        },
        // Bough 2: Lower-right branch passing UNDER bridge and cradling Lookout Platform at [2.05, 1.72, 0.48],
        // then curving outside the outer railing so it never blocks stairs or walkway!
        {
          pts: [
            [0.14, 1.28, -0.02],
            [1.02, 1.24, 0.24],
            [1.98, 1.56, 0.46],
            [2.48, 1.82, 0.48],
            [2.64, 2.64, 0.34]
          ],
          r0: 0.23,
          r1: 0.065
        },
        // Bough 2b: High right canopy fork well above stairs & balcony
        {
          pts: [
            [0.1, 2.58, -0.04],
            [0.85, 3.04, 0.08],
            [1.48, 3.5, 0.08]
          ],
          r0: 0.2,
          r1: 0.06
        },
        // Bough 3: Back crown bough
        {
          pts: [
            [0.0, 2.52, -0.02],
            [-0.18, 3.18, -0.68],
            [0.08, 3.88, -0.52]
          ],
          r0: 0.24,
          r1: 0.07
        },
        // Bough 4: Front-center crown bough
        {
          pts: [
            [0.02, 2.58, 0.04],
            [0.24, 3.22, 0.56],
            [0.12, 3.92, 0.42]
          ],
          r0: 0.22,
          r1: 0.06
        },
        // Small crooked twig for hanging birdhouse (front-right high)
        {
          pts: [
            [0.75, 2.95, 0.14],
            [1.12, 2.86, 0.58],
            [1.32, 2.94, 0.72]
          ],
          r0: 0.06,
          r1: 0.024
        },
        // Small crooked twig left-back
        {
          pts: [
            [-0.75, 2.6, 0.25],
            [-1.12, 2.95, -0.35],
            [-1.38, 3.25, -0.55]
          ],
          r0: 0.09,
          r1: 0.03
        }
      ];

      boughs.forEach((b) => {
        const bSpec = this._buildOrganicTube(
          ctx,
          b.pts,
          (t, theta) => b.r0 * (1 - t) + b.r1 * t + 0.01 * Math.sin(theta * 3 + t * 5),
          { tubularSegments: 16, radialSegments: 8 }
        );
        this._addPart(ctx, bSpec.geometry, 'bark', { customLines: bSpec.lineGeometry });
      });

      // Owl Hollow (high front-left on trunk)
      const hollowAng = -0.55;
      const hx = Math.sin(hollowAng) * 0.44;
      const hz = Math.cos(hollowAng) * 0.44;
      const hollowRim = new THREE.TorusGeometry(0.11, 0.035, 8, 12);
      this._addPart(ctx, hollowRim, 'bark', {
        pos: [hx, 2.08, hz],
        rot: [0, hollowAng, 0],
        edgeThreshold: 28
      });
      const hollowHole = new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12);
      this._addPart(ctx, hollowHole, 'dark', {
        pos: [hx * 0.94, 2.08, hz * 0.94],
        rot: [Math.PI / 2, 0, -hollowAng],
        edgeThreshold: 25
      });

      // Knobby Tree Burls
      const burl1 = new THREE.IcosahedronGeometry(0.16, 1);
      this._addPart(ctx, burl1, 'bark', {
        pos: [-0.42, 1.15, 0.28],
        scale: [1.1, 0.85, 0.9],
        edgeThreshold: 18
      });
      const burl2 = new THREE.IcosahedronGeometry(0.14, 1);
      this._addPart(ctx, burl2, 'bark', {
        pos: [0.36, 1.92, -0.28],
        scale: [0.95, 1.15, 0.85],
        edgeThreshold: 18
      });

      // Sculpted Foliage Canopy Clusters (inside foliageGroup)
      const canopyBlobs = [
        { pos: [0.05, 4.02, 0.05], r: 0.72, scale: [1.3, 0.82, 1.25], seed: 1.1 },
        { pos: [-0.72, 3.72, 0.25], r: 0.62, scale: [1.25, 0.78, 1.1], seed: 2.3 },
        { pos: [-1.52, 3.52, 0.22], r: 0.58, scale: [1.3, 0.75, 1.15], seed: 3.7 },
        { pos: [-1.88, 3.35, 0.15], r: 0.44, scale: [1.15, 0.78, 1.1], seed: 4.4 },
        { pos: [0.88, 3.74, 0.14], r: 0.62, scale: [1.25, 0.8, 1.15], seed: 5.2 },
        { pos: [1.55, 3.58, 0.08], r: 0.54, scale: [1.25, 0.76, 1.1], seed: 6.1 },
        { pos: [2.56, 2.86, 0.3], r: 0.46, scale: [1.2, 0.75, 1.15], seed: 7.5 },
        { pos: [0.1, 3.92, -0.68], r: 0.6, scale: [1.25, 0.82, 1.15], seed: 8.2 },
        { pos: [-0.88, 3.45, -0.58], r: 0.5, scale: [1.2, 0.78, 1.15], seed: 9.4 },
        { pos: [0.35, 3.78, 0.68], r: 0.52, scale: [1.2, 0.76, 1.1], seed: 10.6 },
        { pos: [-1.35, 3.32, -0.52], r: 0.42, scale: [1.15, 0.76, 1.1], seed: 11.3 }
      ];

      canopyBlobs.forEach((cb) => {
        const geom = new THREE.IcosahedronGeometry(cb.r, 1);
        const pos = geom.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i);
          const vy = pos.getY(i);
          const vz = pos.getZ(i);
          const len = Math.hypot(vx, vy, vz) || 1;
          const nx = vx / len;
          const ny = vy / len;
          const nz = vz / len;
          const wobble =
            1 +
            0.14 * Math.sin(nx * 4.2 + cb.seed) +
            0.12 * Math.cos(ny * 3.8 - cb.seed * 0.7) +
            0.1 * Math.sin(nz * 5.0 + cb.seed * 1.3);
          pos.setXYZ(i, vx * wobble, vy * wobble, vz * wobble);
        }
        geom.computeVertexNormals();
        this._addPart(ctx, geom, 'foliage', {
          parent: foliageGroup,
          pos: cb.pos,
          scale: cb.scale,
          edgeThreshold: 12
        });
      });
    }
  static _buildLowerHouse(ctx) {
    const { THREE } = ctx;

    // --- 1. MAIN FRONT ARCHED ELF DOORWAY (at angle ~16 deg, front-right) ---
    const doorGroup = new THREE.Group();
    const doorAng = 0.28;
    doorGroup.position.set(Math.sin(doorAng) * 0.62, 0.02, Math.cos(doorAng) * 0.62);
    doorGroup.rotation.y = doorAng;
    ctx.rootGroup.add(doorGroup);

    // Protruding curved porch alcove body embedded into trunk
    const alcove = new THREE.BoxGeometry(0.54, 0.74, 0.36);
    this._addPart(ctx, alcove, 'wall', { parent: doorGroup, pos: [0, 0.37, -0.06] });

    // Arched stone/timber door frame surround
    const frameL = new THREE.BoxGeometry(0.07, 0.56, 0.14);
    const frameR = new THREE.BoxGeometry(0.07, 0.56, 0.14);
    this._addPart(ctx, frameL, 'stone', { parent: doorGroup, pos: [-0.21, 0.3, 0.12] });
    this._addPart(ctx, frameR, 'stone', { parent: doorGroup, pos: [0.21, 0.3, 0.12] });

    const archTop = new THREE.TorusGeometry(0.21, 0.055, 8, 12, Math.PI);
    this._addPart(ctx, archTop, 'stone', { parent: doorGroup, pos: [0, 0.56, 0.12], edgeThreshold: 25 });

    // Arched Wooden Door Slab (shape extruded)
    const doorShape = new THREE.Shape();
    doorShape.moveTo(-0.17, 0);
    doorShape.lineTo(0.17, 0);
    doorShape.lineTo(0.17, 0.54);
    doorShape.absarc(0, 0.54, 0.17, 0, Math.PI, false);
    doorShape.lineTo(-0.17, 0);
    const doorGeom = new THREE.ExtrudeGeometry(doorShape, {
      depth: 0.05,
      bevelEnabled: false,
      curveSegments: 10
    });
    this._addPart(ctx, doorGeom, 'wood', { parent: doorGroup, pos: [0, 0.04, 0.08], edgeThreshold: 25 });

    // Vertical plank grooves / trim battens on door
    [-0.085, 0, 0.085].forEach((px) => {
      const h = px === 0 ? 0.66 : 0.62;
      const batten = new THREE.BoxGeometry(0.015, h, 0.015);
      this._addPart(ctx, batten, 'accent', { parent: doorGroup, pos: [px, 0.05 + h * 0.5, 0.132] });
    });

    // Iron strap hinges & round doorknob & peephole
    [0.2, 0.45].forEach((hy) => {
      const hinge = new THREE.BoxGeometry(0.14, 0.032, 0.02);
      this._addPart(ctx, hinge, 'dark', { parent: doorGroup, pos: [-0.1, hy, 0.14] });
    });
    const knob = new THREE.SphereGeometry(0.025, 8, 8);
    this._addPart(ctx, knob, 'dark', { parent: doorGroup, pos: [0.11, 0.31, 0.155], edgeThreshold: 30 });
    const peepRim = new THREE.TorusGeometry(0.045, 0.012, 6, 10);
    this._addPart(ctx, peepRim, 'accent', { parent: doorGroup, pos: [0, 0.53, 0.14], edgeThreshold: 28 });

    // Overhanging Crooked Porch Canopy Roof over front door
    const eaveL = new THREE.BoxGeometry(0.36, 0.04, 0.34);
    const eaveR = new THREE.BoxGeometry(0.36, 0.04, 0.34);
    this._addPart(ctx, eaveL, 'roof', {
      parent: doorGroup,
      pos: [-0.15, 0.84, 0.16],
      rot: [0.08, 0, 0.46]
    });
    this._addPart(ctx, eaveR, 'roof', {
      parent: doorGroup,
      pos: [0.15, 0.84, 0.16],
      rot: [0.08, 0, -0.46]
    });
    // Canopy gable infill & side brackets
    const gableCone = new THREE.CylinderGeometry(0.02, 0.28, 0.18, 3);
    this._addPart(ctx, gableCone, 'wall', {
      parent: doorGroup,
      pos: [0, 0.79, 0.14],
      scale: [1.4, 1, 0.7]
    });
    [-0.23, 0.23].forEach((bx) => {
      const bracket = new THREE.BoxGeometry(0.04, 0.22, 0.04);
      this._addPart(ctx, bracket, 'wood', {
        parent: doorGroup,
        pos: [bx, 0.67, 0.2],
        rot: [0.55, 0, 0]
      });
    });

    // 2 Stone Threshold Steps
    const step1 = new THREE.CylinderGeometry(0.32, 0.34, 0.06, 10);
    this._addPart(ctx, step1, 'stone', {
      parent: doorGroup,
      pos: [0, 0.03, 0.22],
      scale: [1.1, 1, 0.65]
    });
    const step2 = new THREE.CylinderGeometry(0.38, 0.4, 0.045, 10);
    this._addPart(ctx, step2, 'stone', {
      parent: doorGroup,
      pos: [0.03, 0.0, 0.38],
      scale: [1.1, 1, 0.6]
    });

    // Winding Stepping Stone Path out to front-right
    const stoneCoords = [
      [0.36, 0.015, 1.14, 0.17, 0.2],
      [0.48, 0.015, 1.4, 0.15, -0.15],
      [0.64, 0.015, 1.66, 0.18, 0.35],
      [0.86, 0.015, 1.88, 0.16, 0.1],
      [1.12, 0.015, 2.08, 0.15, -0.3],
      [1.42, 0.012, 2.22, 0.14, 0.2]
    ];
    stoneCoords.forEach(([sx, sy, sz, sr, srot]) => {
      const st = new THREE.CylinderGeometry(sr * 0.92, sr, 0.035, 7);
      this._addPart(ctx, st, 'stone', {
        pos: [sx, sy, sz],
        rot: [0, srot, 0],
        scale: [1.2, 1, 0.88]
      });
    });

    // --- 2. ROUND PORTHOLE WINDOW (Front-Left, -48 deg) ---
    const portGroup = new THREE.Group();
    const portAng = -0.84;
    portGroup.position.set(Math.sin(portAng) * 0.5, 0.78, Math.cos(portAng) * 0.5);
    portGroup.rotation.y = portAng;
    ctx.rootGroup.add(portGroup);

    const portBacking = new THREE.CylinderGeometry(0.18, 0.2, 0.18, 12);
    this._addPart(ctx, portBacking, 'wall', {
      parent: portGroup,
      pos: [0, 0, -0.02],
      rot: [Math.PI / 2, 0, 0]
    });
    const portFrame = new THREE.TorusGeometry(0.165, 0.035, 8, 14);
    this._addPart(ctx, portFrame, 'wood', {
      parent: portGroup,
      pos: [0, 0, 0.06],
      edgeThreshold: 26
    });
    const portPane = new THREE.CylinderGeometry(0.14, 0.14, 0.02, 12);
    this._addPart(ctx, portPane, 'dark', {
      parent: portGroup,
      pos: [0, 0, 0.055],
      rot: [Math.PI / 2, 0, 0]
    });
    // Window mullions (+)
    this._addPart(ctx, new THREE.BoxGeometry(0.28, 0.022, 0.025), 'wood', {
      parent: portGroup,
      pos: [0, 0, 0.075]
    });
    this._addPart(ctx, new THREE.BoxGeometry(0.022, 0.28, 0.025), 'wood', {
      parent: portGroup,
      pos: [0, 0, 0.075]
    });
    // Windowsill + tiny flower pot
    this._addPart(ctx, new THREE.BoxGeometry(0.32, 0.035, 0.11), 'wood', {
      parent: portGroup,
      pos: [0, -0.19, 0.08]
    });
    this._addPart(ctx, new THREE.CylinderGeometry(0.04, 0.028, 0.065, 8), 'accent', {
      parent: portGroup,
      pos: [0.07, -0.14, 0.1]
    });

    // --- 3. FACETED BAY WINDOW + FLOWER BOX (Right Side, +64 deg) ---
    const bayGroup = new THREE.Group();
    const bayAng = 1.12;
    bayGroup.position.set(Math.sin(bayAng) * 0.54, 0.78, Math.cos(bayAng) * 0.54);
    bayGroup.rotation.y = bayAng;
    ctx.rootGroup.add(bayGroup);

    const bayBody = new THREE.CylinderGeometry(0.24, 0.22, 0.42, 6);
    this._addPart(ctx, bayBody, 'wall', { parent: bayGroup, pos: [0, 0, 0.02] });
    const bayRoof = new THREE.ConeGeometry(0.29, 0.18, 6);
    this._addPart(ctx, bayRoof, 'roof', { parent: bayGroup, pos: [0, 0.29, 0.02] });
    // 3 dark window panes on front faces of hexagon
    [-0.52, 0, 0.52].forEach((pAng) => {
      const pane = new THREE.BoxGeometry(0.11, 0.24, 0.025);
      this._addPart(ctx, pane, 'dark', {
        parent: bayGroup,
        pos: [Math.sin(pAng) * 0.21, 0.02, Math.cos(pAng) * 0.21 + 0.02],
        rot: [0, pAng, 0]
      });
    });
    // Flower box + 4 little blooms
    this._addPart(ctx, new THREE.BoxGeometry(0.32, 0.075, 0.11), 'wood', {
      parent: bayGroup,
      pos: [0, -0.21, 0.23]
    });
    [-0.1, -0.03, 0.04, 0.11].forEach((fx, fi) => {
      const flower = new THREE.IcosahedronGeometry(0.032, 0);
      this._addPart(ctx, flower, 'foliage', {
        parent: bayGroup,
        pos: [fx, -0.15 + (fi % 2) * 0.02, 0.24],
        edgeThreshold: 15
      });
    });

    // --- 4. BACK ROOT-CELLAR ARCHED DOOR (Back-Left, -142 deg) ---
    const backGroup = new THREE.Group();
    const backAng = -2.48;
    backGroup.position.set(Math.sin(backAng) * 0.56, 0.02, Math.cos(backAng) * 0.56);
    backGroup.rotation.y = backAng;
    ctx.rootGroup.add(backGroup);

    this._addPart(ctx, new THREE.BoxGeometry(0.46, 0.48, 0.28), 'wall', {
      parent: backGroup,
      pos: [0, 0.24, -0.05]
    });
    this._addPart(ctx, new THREE.TorusGeometry(0.17, 0.045, 7, 10, Math.PI), 'stone', {
      parent: backGroup,
      pos: [0, 0.34, 0.09],
      edgeThreshold: 25
    });
    const cellarDoor = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10);
    this._addPart(ctx, cellarDoor, 'wood', {
      parent: backGroup,
      pos: [0, 0.22, 0.08],
      rot: [Math.PI / 2, 0, 0]
    });
    this._addPart(ctx, new THREE.BoxGeometry(0.3, 0.03, 0.03), 'dark', {
      parent: backGroup,
      pos: [0, 0.22, 0.11]
    });
    this._addPart(ctx, new THREE.CylinderGeometry(0.26, 0.28, 0.04, 8), 'stone', {
      parent: backGroup,
      pos: [0, 0.02, 0.18],
      scale: [1.1, 1, 0.65]
    });

    // --- 5. CROOKED CHIMNEY + SMOKE RINGS (Left-Back, -110 deg) ---
    const chimSpec = this._buildOrganicTube(
      ctx,
      [
        [-0.5, 0.1, -0.18],
        [-0.64, 0.85, -0.25],
        [-0.78, 1.55, -0.34],
        [-0.7, 2.25, -0.3],
        [-0.82, 2.92, -0.36]
      ],
      (t) => 0.19 * (1 - 0.52 * t),
      { tubularSegments: 16, radialSegments: 8 }
    );
    this._addPart(ctx, chimSpec.geometry, 'stone', { customLines: chimSpec.lineGeometry });

    // Stone firebox bulge at base
    this._addPart(ctx, new THREE.CylinderGeometry(0.24, 0.3, 0.52, 8), 'stone', {
      pos: [-0.5, 0.26, -0.18]
    });
    // Flared chimney pot collar at top
    this._addPart(ctx, new THREE.CylinderGeometry(0.125, 0.095, 0.12, 8), 'accent', {
      pos: [-0.83, 2.96, -0.36],
      rot: [0, 0, 0.12]
    });
    // 3 Rising Wireframe Smoke Puff Rings
    [
      [-0.86, 3.16, -0.37, 0.075],
      [-0.92, 3.38, -0.39, 0.1],
      [-0.96, 3.64, -0.4, 0.13]
    ].forEach(([sx, sy, sz, sr]) => {
      this._addPart(ctx, new THREE.TorusGeometry(sr, 0.02, 6, 10), 'wall', {
        pos: [sx, sy, sz],
        rot: [Math.PI / 2 + 0.15, 0.1, 0],
        edgeThreshold: 25
      });
    });
  }

  static _buildBalconyAndStairs(ctx) {
      const { THREE } = ctx;
      const balcY = 1.48;
      const startAng = -1.66; // ~ -95 deg (left)
      const endAng = 1.76; // ~ +101 deg (right-back, where stairs arrive)
      const numPlanks = 24;
      const innerR = 0.42;
      const outerR = 1.04;

      // Individual radial balcony deck planks
      for (let i = 0; i < numPlanks; i++) {
        const t = (i + 0.5) / numPlanks;
        const ang = startAng + t * (endAng - startAng);
        const midR = (innerR + outerR) * 0.5;
        const len = outerR - innerR + 0.04 * Math.sin(i * 1.9);
        const plank = new THREE.BoxGeometry(0.115, 0.045, len);
        this._addPart(ctx, plank, 'wood', {
          pos: [Math.sin(ang) * midR, balcY, Math.cos(ang) * midR],
          rot: [0, ang, 0]
        });
      }

      // Curved outer fascia beam
      const rimPts = [];
      for (let i = 0; i <= 16; i++) {
        const ang = startAng + (i / 16) * (endAng - startAng);
        rimPts.push([Math.sin(ang) * (outerR + 0.01), balcY - 0.02, Math.cos(ang) * (outerR + 0.01)]);
      }
      const rimSpec = this._buildOrganicTube(ctx, rimPts, () => 0.036, {
        tubularSegments: 20,
        radialSegments: 6
      });
      this._addPart(ctx, rimSpec.geometry, 'wood', { customLines: rimSpec.lineGeometry });

      // Curved under-deck support knee braces (7 struts)
      for (let i = 0; i < 7; i++) {
        const ang = startAng + 0.2 + (i / 6) * (endAng - startAng - 0.4);
        const braceSpec = this._buildOrganicTube(
          ctx,
          [
            [Math.sin(ang) * 0.42, balcY - 0.48, Math.cos(ang) * 0.42],
            [Math.sin(ang) * 0.72, balcY - 0.22, Math.cos(ang) * 0.72],
            [Math.sin(ang) * 0.96, balcY - 0.04, Math.cos(ang) * 0.96]
          ],
          () => 0.035,
          { tubularSegments: 6, radialSegments: 6 }
        );
        this._addPart(ctx, braceSpec.geometry, 'bark', { customLines: braceSpec.lineGeometry });
      }

      // Balcony Railing Posts & Curved Handrail
      // Leaves two clean functional gates:
      //  1) Ladder Gate at -0.52 rad (-0.66 .. -0.38)
      //  2) Suspension Bridge Exit at +1.18 rad (+1.00 .. +1.36)
      //  3) Spiral Staircase Arrival at endAng (+1.60 .. +1.76)
      const railSections = [
        { a0: startAng + 0.04, a1: -0.66, posts: 5 },
        { a0: -0.38, a1: 1.0, posts: 7 },
        { a0: 1.36, a1: 1.58, posts: 2 }
      ];

      railSections.forEach((sec) => {
        const railTopPts = [];
        const railMidPts = [];
        for (let i = 0; i < sec.posts; i++) {
          const t = sec.posts === 1 ? 0 : i / (sec.posts - 1);
          const ang = sec.a0 + t * (sec.a1 - sec.a0);
          const rx = Math.sin(ang) * (outerR - 0.03);
          const rz = Math.cos(ang) * (outerR - 0.03);
          const tilt = Math.sin(i * 2.1) * 0.045;
          const postH = 0.34 + (i === 0 || i === sec.posts - 1 ? 0.04 : 0);

          this._addPart(ctx, new THREE.CylinderGeometry(0.022, 0.028, postH, 6), 'wood', {
            pos: [rx, balcY + postH * 0.5, rz],
            rot: [tilt, 0, -tilt * 0.8]
          });
          railTopPts.push([rx, balcY + 0.34, rz]);
          railMidPts.push([rx, balcY + 0.18, rz]);
        }

        if (railTopPts.length >= 2) {
          const topRail = this._buildOrganicTube(ctx, railTopPts, () => 0.024, {
            tubularSegments: Math.max(6, railTopPts.length * 2),
            radialSegments: 6
          });
          this._addPart(ctx, topRail.geometry, 'wood', { customLines: topRail.lineGeometry });

          const midRail = this._buildOrganicTube(ctx, railMidPts, () => 0.015, {
            tubularSegments: Math.max(6, railMidPts.length * 2),
            radialSegments: 5
          });
          this._addPart(ctx, midRail.geometry, 'wood', { customLines: midRail.lineGeometry });
        }
      });

      // --- SPIRAL WOODEN STAIRCASE (climbs unobstructed from back +178 deg -> +103 deg at balcony) ---
      const numSteps = 12;
      const stairStartAng = 3.12; // ~179 deg (back)
      const stairEndAng = 1.8; // ~103 deg (right-back, arrives cleanly onto balcony!)
      const stairR = 0.98;
      const stairHandrailPts = [];
      const outerStringerPts = [];

      // Ground stone landing pad at foot of spiral stairs
      this._addPart(ctx, new THREE.CylinderGeometry(0.28, 0.32, 0.05, 8), 'stone', {
        pos: [Math.sin(3.2) * stairR, 0.025, Math.cos(3.2) * stairR]
      });

      for (let k = 0; k < numSteps; k++) {
        const t = k / (numSteps - 1);
        const ang = stairStartAng + t * (stairEndAng - stairStartAng);
        const sy = 0.09 + t * (balcY - 0.11);
        const sx = Math.sin(ang) * stairR;
        const sz = Math.cos(ang) * stairR;

        // Wooden tread step
        const tread = new THREE.BoxGeometry(0.19, 0.044, 0.42);
        this._addPart(ctx, tread, 'wood', {
          pos: [sx, sy, sz],
          rot: [0, ang, 0]
        });

        // Inner bracket strut back to trunk
        const bracket = new THREE.BoxGeometry(0.04, 0.04, 0.34);
        this._addPart(ctx, bracket, 'bark', {
          pos: [Math.sin(ang) * (stairR - 0.24), sy - 0.06, Math.cos(ang) * (stairR - 0.24)],
          rot: [-0.28, ang, 0]
        });

        // Outer baluster post on every step for crisp spiral stair silhouette
        const px = Math.sin(ang) * (stairR + 0.19);
        const pz = Math.cos(ang) * (stairR + 0.19);
        this._addPart(ctx, new THREE.CylinderGeometry(0.017, 0.021, 0.35, 6), 'wood', {
          pos: [px, sy + 0.175, pz]
        });
        stairHandrailPts.push([px, sy + 0.35, pz]);
        outerStringerPts.push([px, sy - 0.025, pz]);
      }

      const stairRailSpec = this._buildOrganicTube(ctx, stairHandrailPts, () => 0.022, {
        tubularSegments: 18,
        radialSegments: 6
      });
      this._addPart(ctx, stairRailSpec.geometry, 'wood', { customLines: stairRailSpec.lineGeometry });

      const stringerSpec = this._buildOrganicTube(ctx, outerStringerPts, () => 0.028, {
        tubularSegments: 18,
        radialSegments: 6
      });
      this._addPart(ctx, stringerSpec.geometry, 'bark', { customLines: stringerSpec.lineGeometry });
    }

  static _buildUpperArchitecture(ctx) {
      const { THREE } = ctx;
      const balcY = 1.48;

      // --- 1. UPPER TRUNK LOFT CABIN & GABLE ROOF (Front-Right, y=1.48..2.45) ---
      const cabinGroup = new THREE.Group();
      const cabAng = 0.35; // ~20 deg
      cabinGroup.position.set(Math.sin(cabAng) * 0.44, balcY, Math.cos(cabAng) * 0.44);
      cabinGroup.rotation.y = cabAng;
      ctx.rootGroup.add(cabinGroup);

      this._addPart(ctx, new THREE.BoxGeometry(0.68, 0.62, 0.52), 'wall', {
        parent: cabinGroup,
        pos: [0, 0.31, 0]
      });
      [-0.33, 0.33].forEach((tx) => {
        this._addPart(ctx, new THREE.BoxGeometry(0.055, 0.64, 0.055), 'wood', {
          parent: cabinGroup,
          pos: [tx, 0.32, 0.25]
        });
      });

      // Double arched balcony doors
      [-0.095, 0.095].forEach((dx) => {
        this._addPart(ctx, new THREE.BoxGeometry(0.16, 0.42, 0.03), 'wood', {
          parent: cabinGroup,
          pos: [dx, 0.22, 0.265]
        });
        this._addPart(ctx, new THREE.BoxGeometry(0.09, 0.14, 0.02), 'dark', {
          parent: cabinGroup,
          pos: [dx, 0.31, 0.278]
        });
      });

      // Pitched Gable Roof + Attic Round Window
      const gablePrism = new THREE.CylinderGeometry(0.02, 0.48, 0.58, 3);
      this._addPart(ctx, gablePrism, 'wall', {
        parent: cabinGroup,
        pos: [0, 0.72, 0],
        rot: [Math.PI / 2, 0, 0],
        scale: [0.85, 0.85, 0.55]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.48, 0.045, 0.68), 'roof', {
        parent: cabinGroup,
        pos: [-0.2, 0.78, 0.02],
        rot: [0, 0, 0.58]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.48, 0.045, 0.68), 'roof', {
        parent: cabinGroup,
        pos: [0.2, 0.78, 0.02],
        rot: [0, 0, -0.58]
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.022, 0.022, 0.72, 6), 'wood', {
        parent: cabinGroup,
        pos: [0, 0.93, 0.02],
        rot: [Math.PI / 2, 0, 0]
      });
      this._addPart(ctx, new THREE.TorusGeometry(0.075, 0.018, 6, 10), 'wood', {
        parent: cabinGroup,
        pos: [0, 0.72, 0.27],
        edgeThreshold: 25
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.065, 0.065, 0.02, 10), 'dark', {
        parent: cabinGroup,
        pos: [0, 0.72, 0.265],
        rot: [Math.PI / 2, 0, 0]
      });

      // --- 2. ASYMMETRIC ELF TURRET & CROOKED SPIRE ROOF (Left-Front, [-0.72, 1.48, 0.36]) ---
      const turretPos = [-0.72, balcY, 0.36];
      const turretGroup = new THREE.Group();
      turretGroup.position.set(turretPos[0], turretPos[1], turretPos[2]);
      ctx.rootGroup.add(turretGroup);

      this._addPart(ctx, new THREE.CylinderGeometry(0.35, 0.29, 0.92, 8), 'wall', {
        parent: turretGroup,
        pos: [0, 0.46, 0]
      });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this._addPart(ctx, new THREE.BoxGeometry(0.035, 0.92, 0.035), 'wood', {
          parent: turretGroup,
          pos: [Math.sin(a) * 0.31, 0.46, Math.cos(a) * 0.31],
          rot: [0, a, -0.06]
        });
      }
      const tWinAng = -0.75;
      this._addPart(ctx, new THREE.BoxGeometry(0.14, 0.24, 0.05), 'dark', {
        parent: turretGroup,
        pos: [Math.sin(tWinAng) * 0.31, 0.5, Math.cos(tWinAng) * 0.31],
        rot: [0, tWinAng, 0]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.18, 0.035, 0.07), 'wood', {
        parent: turretGroup,
        pos: [Math.sin(tWinAng) * 0.32, 0.37, Math.cos(tWinAng) * 0.32],
        rot: [0, tWinAng, 0]
      });

      const spireSpec = this._buildOrganicTube(
        ctx,
        [
          [0, 0.88, 0],
          [-0.02, 1.18, 0.02],
          [-0.09, 1.48, 0.05],
          [-0.2, 1.78, 0.08]
        ],
        (t) => 0.46 * Math.pow(1 - t, 0.88) + 0.015,
        { tubularSegments: 12, radialSegments: 10 }
      );
      this._addPart(ctx, spireSpec.geometry, 'roof', {
        parent: turretGroup,
        customLines: spireSpec.lineGeometry
      });

      this._addPart(ctx, new THREE.BoxGeometry(0.16, 0.16, 0.18), 'wall', {
        parent: turretGroup,
        pos: [0.16, 1.14, 0.22],
        rot: [0, 0.55, 0]
      });
      this._addPart(ctx, new THREE.ConeGeometry(0.14, 0.14, 4), 'roof', {
        parent: turretGroup,
        pos: [0.16, 1.28, 0.22],
        rot: [0, 0.55 + Math.PI / 4, 0]
      });

      this._addPart(ctx, new THREE.CylinderGeometry(0.012, 0.015, 0.24, 6), 'dark', {
        parent: turretGroup,
        pos: [-0.2, 1.88, 0.08]
      });
      this._addPart(ctx, new THREE.TorusGeometry(0.06, 0.014, 6, 10, Math.PI * 1.35), 'accent', {
        parent: turretGroup,
        pos: [-0.2, 2.0, 0.08],
        rot: [0, 0.4, 0.8],
        edgeThreshold: 25
      });

      // --- 3. OUTER LOOKOUT NEST PLATFORM & SUSPENSION BRIDGE (Front-Right, cleanly supported from below by Bough 2) ---
      const lookoutPos = [2.05, 1.72, 0.48];
      const lookoutGroup = new THREE.Group();
      lookoutGroup.position.set(lookoutPos[0], lookoutPos[1], lookoutPos[2]);
      ctx.rootGroup.add(lookoutGroup);

      // Circular wooden deck with radial rim
      this._addPart(ctx, new THREE.CylinderGeometry(0.44, 0.4, 0.06, 12), 'wood', {
        parent: lookoutGroup,
        pos: [0, 0, 0]
      });
      // Under-deck cradle beams resting onto Bough 2
      this._addPart(ctx, new THREE.BoxGeometry(0.58, 0.05, 0.12), 'bark', {
        parent: lookoutGroup,
        pos: [0, -0.05, 0]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.12, 0.05, 0.58), 'bark', {
        parent: lookoutGroup,
        pos: [0, -0.05, 0]
      });

      // Lookout perimeter railing posts (leave bridge opening facing -X toward main balcony)
      const lRailPts = [];
      for (let i = 0; i <= 8; i++) {
        const ang = -Math.PI * 0.78 + (i / 8) * (Math.PI * 1.56);
        const px = Math.cos(ang) * 0.4;
        const pz = Math.sin(ang) * 0.4;
        const h = i === 1 || i === 7 ? 0.68 : 0.34;
        this._addPart(ctx, new THREE.CylinderGeometry(0.02, 0.024, h, 6), 'wood', {
          parent: lookoutGroup,
          pos: [px, h * 0.5, pz]
        });
        lRailPts.push([px, 0.34, pz]);
      }
      const lRailSpec = this._buildOrganicTube(ctx, lRailPts, () => 0.02, {
        tubularSegments: 14,
        radialSegments: 5
      });
      this._addPart(ctx, lRailSpec.geometry, 'wood', {
        parent: lookoutGroup,
        customLines: lRailSpec.lineGeometry
      });

      // Curved cloth/shingle canopy over lookout nest
      this._addPart(ctx, new THREE.CylinderGeometry(0.36, 0.42, 0.05, 8, 1, false, -1.2, 2.4), 'roof', {
        parent: lookoutGroup,
        pos: [0.04, 0.72, 0],
        rot: [0, 0, -0.22]
      });

      // Mounted Brass-Style Telescope on Tripod inside Lookout Nest
      const scopeGroup = new THREE.Group();
      scopeGroup.position.set(0.12, 0.03, 0.14);
      scopeGroup.rotation.y = 0.55;
      lookoutGroup.add(scopeGroup);
      [0, 2.1, 4.2].forEach((la) => {
        this._addPart(ctx, new THREE.CylinderGeometry(0.01, 0.012, 0.34, 5), 'wood', {
          parent: scopeGroup,
          pos: [Math.cos(la) * 0.07, 0.15, Math.sin(la) * 0.07],
          rot: [Math.sin(la) * 0.35, 0, -Math.cos(la) * 0.35]
        });
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.045, 0.026, 0.36, 8), 'accent', {
        parent: scopeGroup,
        pos: [0, 0.34, 0.04],
        rot: [Math.PI / 2 - 0.25, 0, 0]
      });

      // --- SAGGING ROPE-AND-PLANK SUSPENSION BRIDGE ---
      const bridgeExitAng = 1.18;
      const bStart = new THREE.Vector3(
        Math.sin(bridgeExitAng) * 0.99,
        balcY + 0.01,
        Math.cos(bridgeExitAng) * 0.99
      );
      const bEnd = new THREE.Vector3(lookoutPos[0] - 0.39, lookoutPos[1] + 0.01, lookoutPos[2] - 0.02);
      const numBridgePlanks = 7;
      const sagAmount = 0.11;

      const bridgeLeftPts = [];
      const bridgeRightPts = [];
      const bridgeDir = new THREE.Vector3().subVectors(bEnd, bStart);
      const bridgeSide = new THREE.Vector3(-bridgeDir.z, 0, bridgeDir.x).normalize().multiplyScalar(0.17);

      [bStart, bEnd].forEach((ep) => {
        [-1, 1].forEach((sideSign) => {
          this._addPart(ctx, new THREE.CylinderGeometry(0.024, 0.028, 0.42, 6), 'wood', {
            pos: [ep.x + bridgeSide.x * sideSign, ep.y + 0.21, ep.z + bridgeSide.z * sideSign]
          });
        });
      });

      for (let i = 0; i <= numBridgePlanks + 1; i++) {
        const t = i / (numBridgePlanks + 1);
        const p = new THREE.Vector3().lerpVectors(bStart, bEnd, t);
        const sag = sagAmount * 4 * t * (1 - t);
        p.y -= sag;

        bridgeLeftPts.push([p.x + bridgeSide.x, p.y + 0.34 - sag * 0.2, p.z + bridgeSide.z]);
        bridgeRightPts.push([p.x - bridgeSide.x, p.y + 0.34 - sag * 0.2, p.z - bridgeSide.z]);

        if (i >= 1 && i <= numBridgePlanks) {
          const plankYaw = Math.atan2(bridgeDir.x, bridgeDir.z);
          this._addPart(ctx, new THREE.BoxGeometry(0.36, 0.032, 0.085), 'wood', {
            pos: [p.x, p.y, p.z],
            rot: [0, plankYaw, (i % 2 === 0 ? 1 : -1) * 0.04]
          });

          if (i % 2 === 1) {
            [-1, 1].forEach((ss) => {
              const topY = p.y + 0.34 - sag * 0.2;
              const hLen = topY - p.y;
              this._addPart(ctx, new THREE.CylinderGeometry(0.008, 0.008, hLen, 5), 'accent', {
                pos: [p.x + bridgeSide.x * ss, p.y + hLen * 0.5, p.z + bridgeSide.z * ss]
              });
            });
          }
        }
      }

      [bridgeLeftPts, bridgeRightPts].forEach((pts) => {
        const ropeSpec = this._buildOrganicTube(ctx, pts, () => 0.014, {
          tubularSegments: 14,
          radialSegments: 5
        });
        this._addPart(ctx, ropeSpec.geometry, 'accent', { customLines: ropeSpec.lineGeometry });
      });

      // --- 4. HANGING LANTERN GAZEBO POD (Left Outer Bough, [-1.52, 2.02, 0.34]) ---
      const podPos = [-1.52, 2.02, 0.34];
      const podGroup = new THREE.Group();
      podGroup.position.set(podPos[0], podPos[1], podPos[2]);
      ctx.rootGroup.add(podGroup);

      this._addPart(ctx, new THREE.CylinderGeometry(0.015, 0.015, 0.72, 6), 'dark', {
        parent: podGroup,
        pos: [0, 0.58, 0]
      });
      this._addPart(ctx, new THREE.ConeGeometry(0.28, 0.22, 6), 'roof', {
        parent: podGroup,
        pos: [0, 0.16, 0]
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.24, 0.12, 0.14, 6), 'wood', {
        parent: podGroup,
        pos: [0, -0.32, 0]
      });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this._addPart(ctx, new THREE.BoxGeometry(0.025, 0.36, 0.025), 'wood', {
          parent: podGroup,
          pos: [Math.sin(a) * 0.22, -0.09, Math.cos(a) * 0.22]
        });
      }
      this._addPart(ctx, new THREE.OctahedronGeometry(0.11, 0), 'wall', {
        parent: podGroup,
        pos: [0, -0.09, 0],
        edgeThreshold: 10
      });
    }

  static _buildWhimsicalProps(ctx) {
      const { THREE } = ctx;

      // 1. Pulley Hoist & Hanging Wooden Bucket (Front-Right Balcony Edge, +0.74 rad)
      const hoistAng = 0.74;
      const hoistBase = [Math.sin(hoistAng) * 0.96, 1.82, Math.cos(hoistAng) * 0.96];
      const hoistGroup = new THREE.Group();
      hoistGroup.position.set(hoistBase[0], hoistBase[1], hoistBase[2]);
      hoistGroup.rotation.y = hoistAng;
      ctx.rootGroup.add(hoistGroup);

      this._addPart(ctx, new THREE.BoxGeometry(0.06, 0.65, 0.06), 'wood', {
        parent: hoistGroup,
        pos: [0, 0, 0]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.055, 0.055, 0.36), 'wood', {
        parent: hoistGroup,
        pos: [0, 0.32, 0.14]
      });
      this._addPart(ctx, new THREE.TorusGeometry(0.06, 0.015, 6, 10), 'dark', {
        parent: hoistGroup,
        pos: [0, 0.25, 0.28],
        rot: [0, Math.PI / 2, 0],
        edgeThreshold: 25
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.009, 0.009, 1.25, 5), 'accent', {
        parent: hoistGroup,
        pos: [0, -0.38, 0.28]
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.11, 0.085, 0.18, 8), 'wood', {
        parent: hoistGroup,
        pos: [0, -1.04, 0.28]
      });

      // 2. Bunting Pennant Garland between Turret Spire & Upper Cabin Gable
      const gStart = new THREE.Vector3(-0.62, 2.52, 0.42);
      const gEnd = new THREE.Vector3(0.32, 2.38, 0.56);
      const gPts = [];
      const numFlags = 6;
      for (let i = 0; i <= numFlags + 1; i++) {
        const t = i / (numFlags + 1);
        const p = new THREE.Vector3().lerpVectors(gStart, gEnd, t);
        p.y -= 0.16 * 4 * t * (1 - t);
        gPts.push([p.x, p.y, p.z]);
        if (i >= 1 && i <= numFlags) {
          const flag = new THREE.ConeGeometry(0.048, 0.09, 3);
          this._addPart(ctx, flag, i % 2 === 0 ? 'wall' : 'accent', {
            pos: [p.x, p.y - 0.045, p.z],
            rot: [Math.PI, 0.3, 0],
            scale: [1, 1, 0.3]
          });
        }
      }
      const gRope = this._buildOrganicTube(ctx, gPts, () => 0.008, {
        tubularSegments: 12,
        radialSegments: 4
      });
      this._addPart(ctx, gRope.geometry, 'dark', { customLines: gRope.lineGeometry });

      // 3. Three Hanging Hexagonal Lanterns
      const lanternPositions = [
        [0.52, 0.94, 0.72], // beside front door
        [-0.64, 1.92, 0.78], // on left balcony post beside ladder gate
        [2.05, 1.32, 0.48] // under lookout nest
      ];
      lanternPositions.forEach(([lx, ly, lz]) => {
        const lg = new THREE.Group();
        lg.position.set(lx, ly, lz);
        ctx.rootGroup.add(lg);
        this._addPart(ctx, new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), 'dark', {
          parent: lg,
          pos: [0, 0.15, 0]
        });
        this._addPart(ctx, new THREE.ConeGeometry(0.08, 0.07, 6), 'roof', {
          parent: lg,
          pos: [0, 0.07, 0]
        });
        this._addPart(ctx, new THREE.CylinderGeometry(0.065, 0.05, 0.11, 6), 'wall', {
          parent: lg,
          pos: [0, -0.02, 0]
        });
      });

      // 4. Crooked Mailbox on Post (near stepping stone path)
      const mbGroup = new THREE.Group();
      mbGroup.position.set(1.06, 0.02, 1.32);
      mbGroup.rotation.set(0.06, -0.45, -0.08);
      ctx.rootGroup.add(mbGroup);
      this._addPart(ctx, new THREE.CylinderGeometry(0.03, 0.038, 0.48, 6), 'wood', {
        parent: mbGroup,
        pos: [0, 0.24, 0]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.14, 0.12, 0.22), 'accent', {
        parent: mbGroup,
        pos: [0, 0.52, 0]
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.07, 0.07, 0.22, 8, 1, false, 0, Math.PI), 'accent', {
        parent: mbGroup,
        pos: [0, 0.58, 0],
        rot: [Math.PI / 2, 0, Math.PI / 2]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.015, 0.11, 0.045), 'wall', {
        parent: mbGroup,
        pos: [0.085, 0.59, -0.04]
      });

      // 5. Crooked Directional Signpost (by path entrance)
      const signGroup = new THREE.Group();
      signGroup.position.set(0.24, 0.02, 1.56);
      signGroup.rotation.set(-0.05, 0.3, 0.06);
      ctx.rootGroup.add(signGroup);
      this._addPart(ctx, new THREE.CylinderGeometry(0.028, 0.036, 0.62, 6), 'wood', {
        parent: signGroup,
        pos: [0, 0.31, 0]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.3, 0.075, 0.025), 'wall', {
        parent: signGroup,
        pos: [0.05, 0.54, 0.02],
        rot: [0, 0.2, 0.08]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.26, 0.07, 0.025), 'wall', {
        parent: signGroup,
        pos: [-0.04, 0.42, -0.02],
        rot: [0, -0.35, -0.06]
      });

      // 6. Balcony Bistro Table + Chair + Teapot (Front-Center Balcony, -0.14 rad)
      const tblAng = -0.14;
      const tblPos = [Math.sin(tblAng) * 0.8, 1.5, Math.cos(tblAng) * 0.8];
      const tblGroup = new THREE.Group();
      tblGroup.position.set(tblPos[0], tblPos[1], tblPos[2]);
      ctx.rootGroup.add(tblGroup);
      this._addPart(ctx, new THREE.CylinderGeometry(0.14, 0.14, 0.025, 10), 'wood', {
        parent: tblGroup,
        pos: [0, 0.2, 0]
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.022, 0.045, 0.2, 6), 'wood', {
        parent: tblGroup,
        pos: [0, 0.1, 0]
      });
      this._addPart(ctx, new THREE.SphereGeometry(0.042, 8, 6), 'wall', {
        parent: tblGroup,
        pos: [0.02, 0.25, 0],
        scale: [1.1, 0.85, 1.1],
        edgeThreshold: 22
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.018, 0.015, 0.032, 6), 'wall', {
        parent: tblGroup,
        pos: [-0.06, 0.23, 0.04]
      });

      const chAng = 0.08;
      this._addPart(ctx, new THREE.CylinderGeometry(0.08, 0.07, 0.025, 8), 'wood', {
        pos: [Math.sin(chAng) * 0.82, 1.62, Math.cos(chAng) * 0.82]
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.02, 0.035, 0.12, 6), 'wood', {
        pos: [Math.sin(chAng) * 0.82, 1.55, Math.cos(chAng) * 0.82]
      });

      // 7. Usable Leaning Wooden Ladder (Front-Left -0.52 rad -> climbs directly into open balcony gate!)
      const ladAng = -0.52;
      const ladFootR = 1.48;
      this._addPart(ctx, new THREE.CylinderGeometry(0.24, 0.26, 0.04, 8), 'stone', {
        pos: [Math.sin(ladAng) * ladFootR, 0.02, Math.cos(ladAng) * ladFootR]
      });

      const ladGroup = new THREE.Group();
      ladGroup.position.set(Math.sin(ladAng) * ladFootR, 0.03, Math.cos(ladAng) * ladFootR);
      ladGroup.rotation.y = ladAng;
      ladGroup.rotation.x = -0.299; // tilts inward cleanly from r=1.48 to balcony rim r=1.03 at y=1.48
      ctx.rootGroup.add(ladGroup);

      [-0.12, 0.12].forEach((lx) => {
        this._addPart(ctx, new THREE.CylinderGeometry(0.02, 0.024, 1.72, 6), 'wood', {
          parent: ladGroup,
          pos: [lx, 0.86, 0]
        });
      });
      for (let r = 0; r < 7; r++) {
        this._addPart(ctx, new THREE.CylinderGeometry(0.014, 0.014, 0.25, 5), 'wood', {
          parent: ladGroup,
          pos: [0, 0.2 + r * 0.21, 0],
          rot: [0, 0, Math.PI / 2]
        });
      }

      // 8. Wooden Barrel & Twin Crates (under left turret overhang, clear of ladder)
      this._addPart(ctx, new THREE.CylinderGeometry(0.13, 0.12, 0.34, 10), 'wood', {
        pos: [-1.02, 0.18, 0.34]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.22, 0.2, 0.22), 'wood', {
        pos: [-0.88, 0.11, 0.62],
        rot: [0, 0.4, 0]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.16, 0.15, 0.16), 'wood', {
        pos: [-0.88, 0.28, 0.62],
        rot: [0, -0.25, 0]
      });

      // 9. Chopping Stump with Wedged Axe & Firewood Stack (near Chimney on Left-Back)
      this._addPart(ctx, new THREE.CylinderGeometry(0.13, 0.16, 0.24, 8), 'bark', {
        pos: [-1.18, 0.13, -0.45]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.09, 0.07, 0.025), 'dark', {
        pos: [-1.18, 0.27, -0.45],
        rot: [0.1, 0.5, 0.35]
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.014, 0.014, 0.32, 6), 'wood', {
        pos: [-1.12, 0.39, -0.42],
        rot: [0.1, 0.5, -0.45]
      });
      [
        [-0.95, 0.07, -0.78],
        [-0.84, 0.07, -0.76],
        [-0.73, 0.07, -0.74],
        [-0.9, 0.15, -0.77],
        [-0.79, 0.15, -0.75]
      ].forEach(([lx, ly, lz]) => {
        this._addPart(ctx, new THREE.CylinderGeometry(0.045, 0.048, 0.28, 7), 'bark', {
          pos: [lx, ly, lz],
          rot: [Math.PI / 2, 0, 0.2]
        });
      });

      // 10. Giant Stylized Toadstool / Mushroom Clusters around Roots
      const mushroomClusters = [
        { pos: [-1.32, 0.02, 0.96], scale: 1.0, tilt: 0.15 },
        { pos: [-1.48, 0.02, 0.82], scale: 0.65, tilt: -0.2 },
        { pos: [-1.22, 0.02, 1.12], scale: 0.45, tilt: 0.25 },
        { pos: [1.38, 0.02, 0.92], scale: 0.95, tilt: -0.14 },
        { pos: [1.54, 0.02, 0.78], scale: 0.6, tilt: 0.22 },
        { pos: [1.18, 0.02, -1.18], scale: 1.05, tilt: 0.12 },
        { pos: [1.02, 0.02, -1.32], scale: 0.68, tilt: -0.18 },
        { pos: [-1.05, 0.02, -1.35], scale: 0.88, tilt: 0.16 },
        { pos: [-1.22, 0.02, -1.24], scale: 0.52, tilt: -0.2 }
      ];
      mushroomClusters.forEach((m) => {
        const mg = new THREE.Group();
        mg.position.set(m.pos[0], m.pos[1], m.pos[2]);
        mg.scale.setScalar(m.scale);
        mg.rotation.z = m.tilt;
        ctx.rootGroup.add(mg);
        this._addPart(ctx, new THREE.CylinderGeometry(0.036, 0.055, 0.24, 7), 'wall', {
          parent: mg,
          pos: [0, 0.12, 0]
        });
        this._addPart(ctx, new THREE.ConeGeometry(0.16, 0.12, 9), 'roof', {
          parent: mg,
          pos: [0, 0.26, 0]
        });
      });

      // 11. Hanging Birdhouse on Crooked Front-Right Upper Twig
      const bhGroup = new THREE.Group();
      bhGroup.position.set(1.28, 2.66, 0.72);
      bhGroup.rotation.y = 0.4;
      ctx.rootGroup.add(bhGroup);
      this._addPart(ctx, new THREE.CylinderGeometry(0.008, 0.008, 0.22, 5), 'dark', {
        parent: bhGroup,
        pos: [0, 0.18, 0]
      });
      this._addPart(ctx, new THREE.BoxGeometry(0.14, 0.16, 0.14), 'wall', {
        parent: bhGroup,
        pos: [0, 0, 0]
      });
      this._addPart(ctx, new THREE.ConeGeometry(0.13, 0.11, 4), 'roof', {
        parent: bhGroup,
        pos: [0, 0.13, 0],
        rot: [0, Math.PI / 4, 0]
      });
      this._addPart(ctx, new THREE.CylinderGeometry(0.028, 0.028, 0.02, 8), 'dark', {
        parent: bhGroup,
        pos: [0, 0.02, 0.072],
        rot: [Math.PI / 2, 0, 0]
      });
    }
}

globalThis.Simple3dShapes = Simple3dShapes;
if (typeof module !== 'undefined' && module.exports) module.exports = Simple3dShapes;