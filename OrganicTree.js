/**
 * OrganicTree — scene + slider UI around TreeGenerator / TreeMesher.
 * The slider panel is generated from TreeGenerator.SPEC, so adding a parameter there adds a slider here.
 * After each rebuild the skeleton is available as window.basic3d.skeleton (for treehouse anchors later).
 */
class OrganicTree {
  static get PRESETS() {
    return [
      { name: 'Open-grown oak (default)', p: {} },
      { name: 'Forest oak (tall, narrow)', p: { trunkHeight: 8.5, trunkRadius: 0.42, trunkLaterals: 0, limbCount: 3, apicalControl: 0.5, forkAngle: 30, limbLength: 4.5, lengthRatio: 0.6, sag: 0.1, uprightness: 0.55, crownBase: 7, crownHeight: 9, crownWidth: 7, crownConfine: 0.85, rootCount: 5, rootLength: 2.5, chaos: 0.4, lateralDensity: 0.45 } },
      { name: 'Gnarled ancient', p: { trunkHeight: 2.2, trunkRadius: 0.85, limbCount: 3, limbLength: 6.5, forkAngle: 62, lateralAngle: 70, curviness: 0.95, chaos: 0.8, kinks: 0.75, sag: 0.55, uprightness: 0.3, crownWidth: 17, crownHeight: 8, crownBase: 2.2, trunkLean: 0.3, rootCount: 8, rootLength: 6, rootThickness: 0.5, baseFlare: 1.0, tipShortening: 0.2 } },
      { name: 'Weeping', p: { uprightness: -0.45, sag: 0.8, forkAngle: 38, lateralAngle: 55, limbLength: 6.5, crownWidth: 16, crownHeight: 10, crownBase: 2.5, curviness: 0.45, chaos: 0.4, crownConfine: 0.3, lateralDensity: 0.7 } },
      { name: 'Conifer (apical control test)', p: { trunkHeight: 1.4, trunkRadius: 0.4, trunkLaterals: 0, limbCount: 1, apicalControl: 1, forkAngle: 20, forkCount: 1, limbLength: 11, lengthRatio: 0.5, lateralDensity: 1.1, lateralAngle: 82, lateralStart: 0.08, tipShortening: 0.92, sag: 0.35, uprightness: 0.2, crownWidth: 7, crownHeight: 13, crownBase: 1.2, crownRoundness: 2.2, crownConfine: 0.6, chaos: 0.3, curviness: 0.25, kinks: 0, rootCount: 4, rootLength: 2.2, depth: 4 } },
      { name: 'Young sapling', p: { age: 0.35 } }
    ];
  }

  constructor() {
    this.app = null; this.rootElement = null; this.env = null;
    this.cleanupFns = []; this.destroyed = false;
    this.params = null; this.skeleton = null; this.treeGroup = null;
    this.showLeaves = false; this.wire = false; this.bgMode = 'dusk';
    this.envFields = {};            // step 3: { groundY, obstacleSDF } will be filled here
    this._ui = {}; this._rebuildPending = false;
    this._panel = null; this._statsEl = null; this._helpEl = null; this._jsonEl = null;
  }

  static _h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null && v !== false) el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of kids.flat()) {
      if (kid === null || kid === undefined) continue;
      el.appendChild(typeof kid === 'string' ? document.createTextNode(kid) : kid);
    }
    return el;
  }

  static _fmt(v, it) {
    if (it.int) return String(Math.round(v));
    if (Math.abs(v) >= 100) return v.toFixed(0);
    return it.step >= 0.1 ? v.toFixed(1) : v.toFixed(2);
  }

  // ───────────────────────── lifecycle ─────────────────────────
  async run(env) {
    if (this.rootElement) this.destroy();
    if (typeof TreeGenerator === 'undefined' || typeof TreeMesher === 'undefined') {
      throw new Error('[OrganicTree] TreeGenerator.js / TreeMesher.js not loaded - check luno.json "main" list.');
    }
    const q = (typeof window !== 'undefined' && window.location && window.location.search) ? new URLSearchParams(window.location.search) : null;
    const merged = Object.assign({}, env || {});
    if (q && q.get('hideUi') === '1') merged.hideUi = true;
    this.destroyed = false; this.cleanupFns = []; this.env = merged;
    if (!merged.container) throw new Error('[OrganicTree] run() requires an environment object with a valid container.');

    this.params = Object.assign({}, TreeGenerator.DEFAULTS);

    const parent = merged.container;
    Object.assign(parent.style, { position: 'relative', width: '100%', height: '100%', margin: '0', padding: '0', overflow: 'hidden', background: '#161b22' });
    const canvasId = 'organictree-canvas-' + Math.random().toString(36).slice(2);
    const holder = OrganicTree._h('div', { id: canvasId, tabindex: '0', style: { position: 'absolute', top: '0', left: '0', right: '0', bottom: '0', overflow: 'hidden', background: '#161b22', outline: 'none' } });
    parent.appendChild(holder);
    this.rootElement = holder;

    if (!parent._vibesAppResizeObserver && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => { for (const en of entries) this.onResize(en.contentRect.width, en.contentRect.height); });
      ro.observe(parent);
      parent._vibesAppResizeObserver = ro;
    }

    this.app = new ThreeJSLoader(canvasId, {
      cameraPos: { x: 15, y: 9, z: 19 }, enableControls: true, useThickLines: false, useRaycaster: false,
      commonLoaders: false, environment: false, lighting: false, fov: 46
    });
    await this.app.init(holder);

    this._setupScene();
    this._buildPanel();
    this._rebuild();

    window.threeApp = this.app;
    window.basic3d = this;
    return this;
  }

  onResize(w, h) { if (this.app && typeof this.app.resize === 'function') this.app.resize(w, h); }

  destroy() {
    this.destroyed = true;
    for (const fn of this.cleanupFns.splice(0)) { try { fn(); } catch (e) {} }
    if (this.treeGroup) { TreeMesher.dispose(this.treeGroup); this.treeGroup = null; }
    if (this._panel && this._panel.parentElement) this._panel.parentElement.removeChild(this._panel);
    this._panel = null;
    const par = this.rootElement && this.rootElement.parentElement;
    if (par && par._vibesAppResizeObserver) { try { par._vibesAppResizeObserver.disconnect(); delete par._vibesAppResizeObserver; } catch (e) {} }
    if (this.app && typeof this.app.destroy === 'function') { try { this.app.destroy(); } catch (e) {} }
    if (this.rootElement && this.rootElement.parentElement) this.rootElement.parentElement.removeChild(this.rootElement);
    this.rootElement = null; this.app = null; this.skeleton = null;
    if (window.basic3d === this) window.basic3d = null;
  }

  // ───────────────────────── scene ─────────────────────────
  _setupScene() {
    const THREE = this.app.THREE, scene = this.app.scene, renderer = this.app.renderer;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene.add(new THREE.HemisphereLight(0xbcd0ff, 0x3a3022, 0.75));
    const fill = new THREE.DirectionalLight(0x8fb0ff, 0.25); fill.position.set(-8, 6, -10); scene.add(fill);
    const sun = new THREE.DirectionalLight(0xfff0d8, 1.6);
    sun.position.set(10, 22, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 70;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    scene.add(sun);

    const gGeo = new THREE.CircleGeometry(60, 72); gGeo.rotateX(-Math.PI / 2);
    this.groundMat = new THREE.MeshStandardMaterial({ color: 0x3a4630, roughness: 1 });
    this.ground = new THREE.Mesh(gGeo, this.groundMat); this.ground.receiveShadow = true;
    scene.add(this.ground);
    this._applyBackground();

    const c = this.app.controls;
    if (c) { c.target.set(0, 5.5, 0); c.minDistance = 2; c.maxDistance = 90; c.maxPolarAngle = Math.PI / 2 - 0.02; c.update(); }
  }

  _applyBackground() {
    const THREE = this.app.THREE, scene = this.app.scene;
    const day = this.bgMode === 'day';
    const bg = day ? 0xa9c1d6 : 0x1c2633;
    scene.background = new THREE.Color(bg);
    scene.fog = new THREE.Fog(bg, 35, 110);
    this.groundMat.color.setHex(day ? 0x56703f : 0x3a4630);
    if (this.rootElement) this.rootElement.style.background = day ? '#a9c1d6' : '#1c2633';
  }

  _applyVisibility() {
    if (!this.treeGroup) return;
    const lv = this.treeGroup.userData.leaves, bark = this.treeGroup.userData.bark;
    if (lv) lv.visible = this.showLeaves;
    if (bark) bark.material.wireframe = this.wire;
  }

  // ───────────────────────── rebuild ─────────────────────────
  _scheduleRebuild() {
    if (this._rebuildPending) return;
    this._rebuildPending = true;
    requestAnimationFrame(() => { this._rebuildPending = false; if (!this.destroyed) this._rebuild(); });
  }

  _rebuild() {
    try {
      const THREE = this.app.THREE;
      const sk = TreeGenerator.generate(this.params, this.envFields);
      const built = TreeMesher.build(THREE, sk, { shadows: true });
      if (this.treeGroup) TreeMesher.dispose(this.treeGroup);
      this.treeGroup = built.group;
      this.app.scene.add(this.treeGroup);
      this.skeleton = sk;
      this._applyVisibility();
      const s = sk.stats, m = built.stats;
      if (this._statsEl) {
        this._statsEl.style.color = '#8b949e';
        this._statsEl.textContent = 'nodes ' + s.nodes + ' · branches ' + s.branches + ' · tips ' + s.tips + (s.capped ? ' (CAPPED)' : '') +
          '\nheight ' + s.height.toFixed(1) + ' m · spread ' + s.spread.toFixed(1) + ' m' +
          '\ngen ' + s.ms.toFixed(0) + ' ms · mesh ' + m.ms.toFixed(0) + ' ms · ' + (m.verts / 1000).toFixed(0) + 'k verts';
      }
      this._updateJson();
    } catch (err) {
      console.error('[OrganicTree] rebuild failed', err);
      if (this._statsEl) { this._statsEl.style.color = '#ff7b72'; this._statsEl.textContent = 'ERROR: ' + (err && err.message ? err.message : err) + '\n' + String(err && err.stack ? err.stack : '').split('\n').slice(1, 4).join('\n'); }
    }
  }

  _applyParams(obj) {
    this.params = TreeGenerator.sanitize(Object.assign({}, TreeGenerator.DEFAULTS, obj || {}));
    this._syncUi();
    this._scheduleRebuild();
  }

  _syncUi() {
    for (const g of TreeGenerator.SPEC) for (const it of g.items) {
      const u = this._ui[it.key];
      if (!u) continue;
      u.input.value = this.params[it.key];
      u.val.textContent = OrganicTree._fmt(this.params[it.key], it);
    }
  }

  _updateJson() {
    if (!this._jsonEl) return;
    const def = TreeGenerator.DEFAULTS, diff = {};
    for (const k of Object.keys(def)) if (this.params[k] !== def[k]) diff[k] = this.params[k];
    this._jsonEl.value = JSON.stringify(diff);
  }

  // ───────────────────────── UI ─────────────────────────
  _makeSlider(it) {
    const h = OrganicTree._h;
    const val = h('span', { style: { color: '#79c0ff', minWidth: '40px', textAlign: 'right' } }, OrganicTree._fmt(this.params[it.key], it));
    const input = h('input', { type: 'range', min: it.min, max: it.max, step: it.step, value: this.params[it.key], style: { width: '100%', margin: '2px 0 0', accentColor: '#58a6ff' } });
    const showHelp = () => { if (this._helpEl) this._helpEl.textContent = it.label + ': ' + it.help; };
    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      this.params[it.key] = it.int ? Math.round(v) : v;
      val.textContent = OrganicTree._fmt(this.params[it.key], it);
      showHelp();
      this._scheduleRebuild();
    });
    input.addEventListener('pointerdown', showHelp);
    input.addEventListener('focus', showHelp);
    input.addEventListener('dblclick', () => { this.params[it.key] = it.def; input.value = it.def; val.textContent = OrganicTree._fmt(it.def, it); this._scheduleRebuild(); });
    this._ui[it.key] = { input, val };
    return h('div', { title: it.help }, h('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '10.5px' } }, h('span', {}, it.label), val), input);
  }

  _buildPanel() {
    if (this.env && this.env.hideUi) return;
    const h = OrganicTree._h;
    const docked = Boolean(this.env && this.env.uiContainer);
    const host = docked ? this.env.uiContainer : this.rootElement;
    const B = { padding: '4px 7px', fontSize: '11px', cursor: 'pointer', borderRadius: '4px', border: '1px solid #30363d', background: '#1c2128', color: '#c9d1d9', fontFamily: 'monospace' };
    const mk = (label, fn, extra) => h('button', { style: Object.assign({}, B, extra || {}), onclick: fn }, label);

    const presetSel = h('select', { style: { width: '100%', padding: '4px', fontSize: '11px', background: '#0d1117', color: '#e6edf3', border: '1px solid #30363d', borderRadius: '4px', fontFamily: 'monospace' } });
    OrganicTree.PRESETS.forEach((pr, i) => presetSel.appendChild(h('option', { value: String(i) }, pr.name)));
    presetSel.addEventListener('change', () => this._applyParams(OrganicTree.PRESETS[parseInt(presetSel.value, 10)].p));

    const leavesBtn = mk('Leaves: off', () => { this.showLeaves = !this.showLeaves; leavesBtn.textContent = 'Leaves: ' + (this.showLeaves ? 'on' : 'off'); this._applyVisibility(); }, { flex: 1 });
    const wireBtn = mk('Wire: off', () => { this.wire = !this.wire; wireBtn.textContent = 'Wire: ' + (this.wire ? 'on' : 'off'); this._applyVisibility(); }, { flex: 1 });
    const bgBtn = mk('Bg: dusk', () => { this.bgMode = this.bgMode === 'dusk' ? 'day' : 'dusk'; bgBtn.textContent = 'Bg: ' + this.bgMode; this._applyBackground(); }, { flex: 1 });
    const spinBtn = mk('Spin: off', () => { const c = this.app.controls; if (!c) return; c.autoRotate = !c.autoRotate; c.autoRotateSpeed = 1.2; spinBtn.textContent = 'Spin: ' + (c.autoRotate ? 'on' : 'off'); }, { flex: 1 });
    const seedBtn = mk('New seed', () => { this.params.seed = 1 + Math.floor(Math.random() * 998); this._syncUi(); this._scheduleRebuild(); }, { flex: 1 });
    const resetBtn = mk('Reset all', () => { presetSel.value = '0'; this._applyParams({}); }, { flex: 1 });

    const setView = (pos, tgt) => { const c = this.app.controls; if (!c) return; this.app.camera.position.set(pos[0], pos[1], pos[2]); c.target.set(tgt[0], tgt[1], tgt[2]); c.update(); };
    const views = [['Front', [0, 6, 24], [0, 5.5, 0]], ['3/4', [15, 9, 19], [0, 5.5, 0]], ['Side', [24, 6, 0], [0, 5.5, 0]], ['Top', [0.1, 34, 0.1], [0, 4, 0]], ['Trunk', [3.4, 2.4, 4.6], [0, 1.6, 0]]]
      .map((v) => mk(v[0], () => setView(v[1], v[2])));

    this._statsEl = h('div', { style: { whiteSpace: 'pre-wrap', fontSize: '9.5px', color: '#8b949e', lineHeight: '1.35' } }, 'building...');
    this._helpEl = h('div', { style: { fontSize: '9.5px', color: '#d2a8ff', minHeight: '26px', lineHeight: '1.3' } }, 'Tap a slider for its description. Double-tap a slider to reset it.');

    const head = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '5px', paddingBottom: '5px', borderBottom: '1px solid #30363d' } },
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10.5px', color: '#8b949e' } },
        h('span', {}, 'ORGANIC TREE · step 1'),
        mk('Hide [H]', () => toggleUi(), { padding: '1px 5px', fontSize: '9.5px' })),
      presetSel,
      h('div', { style: { display: 'flex', gap: '4px' } }, seedBtn, resetBtn),
      h('div', { style: { display: 'flex', gap: '4px' } }, leavesBtn, wireBtn),
      h('div', { style: { display: 'flex', gap: '4px' } }, bgBtn, spinBtn),
      h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '3px' } }, views),
      this._statsEl,
      this._helpEl);

    const body = h('div', { style: { overflowY: 'auto', flex: '1 1 auto', paddingTop: '4px', minHeight: '0' } });
    TreeGenerator.SPEC.forEach((g) => {
      const inner = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '5px', padding: '6px 2px 4px' } });
      g.items.forEach((it) => inner.appendChild(this._makeSlider(it)));
      const det = h('details', { style: { borderBottom: '1px solid #21262d' } }, h('summary', { style: { cursor: 'pointer', fontSize: '11px', color: '#e6edf3', padding: '4px 0' } }, g.group), inner);
      if (g.open) det.setAttribute('open', '');
      body.appendChild(det);
    });

    this._jsonEl = h('textarea', { rows: '3', style: { width: '100%', fontSize: '9.5px', background: '#0d1117', color: '#c9d1d9', border: '1px solid #30363d', borderRadius: '4px', fontFamily: 'monospace', boxSizing: 'border-box' } });
    const jsonApply = mk('Apply JSON', () => {
      try { this._applyParams(JSON.parse(this._jsonEl.value || '{}')); }
      catch (e) { this._statsEl.style.color = '#ff7b72'; this._statsEl.textContent = 'Bad JSON: ' + e.message; }
    });
    const pngBtn = mk('Save PNG', () => this._savePng());
    body.appendChild(h('details', { style: { paddingTop: '4px' } },
      h('summary', { style: { cursor: 'pointer', fontSize: '11px', color: '#e6edf3' } }, 'Params JSON / export'),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px' } }, this._jsonEl, h('div', { style: { display: 'flex', gap: '4px' } }, jsonApply, pngBtn))));

    const panel = h('div', {
      style: {
        position: docked ? 'relative' : 'absolute', top: docked ? 'auto' : '10px', left: docked ? 'auto' : '10px',
        width: docked ? '100%' : '268px', maxHeight: docked ? '100%' : 'calc(100% - 20px)',
        background: 'rgba(13,17,23,0.9)', border: '1px solid #30363d', borderRadius: '8px', padding: '8px', zIndex: '20',
        color: '#c9d1d9', fontFamily: 'monospace', fontSize: '11px', display: 'flex', flexDirection: 'column', gap: '4px',
        backdropFilter: 'blur(6px)', boxSizing: 'border-box', overflow: 'hidden'
      }
    }, head, body);

    let hidden = false;
    const toggleUi = () => { hidden = !hidden; panel.style.display = hidden ? 'none' : 'flex'; };
    const onKey = (e) => {
      if (e.key !== 'h' && e.key !== 'H') return;
      const a = document.activeElement;
      if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT')) return;
      toggleUi();
    };
    window.addEventListener('keydown', onKey);
    this.cleanupFns.push(() => window.removeEventListener('keydown', onKey));

    host.appendChild(panel);
    this._panel = panel;
  }

  _savePng() {
    if (!this.app || !this.app.renderer) return;
    this.app.renderer.render(this.app.scene, this.app.camera);
    this.app.renderer.domElement.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = 'organic-tree-seed' + this.params.seed + '.png';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, 'image/png');
  }

  // ───────────────────────── embedding API (treehouse step will use skeleton) ─────────────────────────
  buildInto(THREE, parentObj, opts = {}) {
    const params = Object.assign({}, TreeGenerator.DEFAULTS, opts.params || {});
    const sk = TreeGenerator.generate(params, opts.env || {});
    const built = TreeMesher.build(THREE, sk, { shadows: opts.shadows !== false });
    if (parentObj) parentObj.add(built.group);
    this.skeleton = sk; this.treeGroup = built.group;
    return { group: built.group, skeleton: sk, stats: built.stats };
  }
  static buildInto(THREE, parentObj, opts = {}) { return new OrganicTree().buildInto(THREE, parentObj, opts); }
}

globalThis.OrganicTree = OrganicTree;
window.OrganicTree = OrganicTree;
if (typeof module !== 'undefined' && module.exports) module.exports = OrganicTree;