// ---------- Model viewer (dev menu) ----------
// A full-screen panel for looking at every model in the game. Folders and search on the left, the 3D view in the
// middle with a strip of the model's variations under it, and what the game knows about it on the right.
// dev.js loads this file the first time the viewer is opened; while it's closed it does nothing at all. The game
// is paused while it's open. Models come from registry.js (folders, variations) and main.js (building them).

import { CATEGORIES, MODELS } from './registry.js';

const STORE = 'tornado-models-v1';
const CSS = `
.mvx{position:fixed;inset:0;z-index:60;display:grid;grid-template-columns:236px minmax(0,1fr) 236px;grid-template-rows:minmax(0,1fr) 128px;
  background:#16121e;color:#ece6f4;font:11px/1.45 ui-monospace,Menlo,Consolas,monospace}
.mvx[hidden]{display:none}
.mvx button,.mvx select,.mvx input{font:inherit;color:#fff;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);border-radius:4px;padding:3px 7px}
.mvx button{cursor:pointer}.mvx button:hover{background:rgba(255,255,255,.2)}
.mvx button.on{background:#ffe27a;color:#2a2238;border-color:#ffe27a}
.mvx select{background:#2e2840}
.mvx :focus-visible{outline:2px solid #ffe27a;outline-offset:1px}
.mvx .side{grid-row:1/3;display:flex;flex-direction:column;border-right:1px solid rgba(255,255,255,.12);min-height:0;background:rgba(22,18,30,.96)}
.mvx .side header{padding:8px 10px;font-weight:700;letter-spacing:.04em;display:flex;gap:6px;align-items:center}
.mvx .side header button{margin-left:auto}
.mvx .search{margin:0 10px 6px;width:auto}
.mvx .list{overflow-y:auto;flex:1;padding-bottom:10px;overscroll-behavior:contain}
.mvx .fold{display:flex;align-items:center;gap:6px;padding:5px 10px;cursor:pointer;font-weight:700;color:#ffe27a;border-top:1px solid rgba(255,255,255,.06)}
.mvx .fold .n{margin-left:auto;font-weight:400;opacity:.6;color:#ece6f4}
.mvx .sub{padding:3px 10px 1px 22px;opacity:.55;font-size:10px;text-transform:uppercase;letter-spacing:.05em}
.mvx .item{display:flex;align-items:center;gap:8px;padding:2px 10px 2px 18px;cursor:pointer}
.mvx .item:hover{background:rgba(255,255,255,.07)}
.mvx .item.sel{background:rgba(255,226,122,.22)}
.mvx .item.cmp{box-shadow:inset 3px 0 #7ac8ff}
.mvx .item img,.mvx .item .ph{width:34px;height:34px;border-radius:3px;background:#2a2436;flex:none}
.mvx .view{position:relative;min-width:0;min-height:0;overflow:hidden}
.mvx .view canvas{position:absolute;inset:0;display:block;width:100%;height:100%;touch-action:none;cursor:grab}
.mvx .tools{position:absolute;left:8px;top:8px;right:8px;display:flex;flex-wrap:wrap;gap:5px;align-items:center;pointer-events:none}
.mvx .tools>*{pointer-events:auto}
.mvx .tools label{display:flex;gap:4px;align-items:center;background:rgba(22,18,30,.7);padding:2px 6px;border-radius:4px;cursor:pointer}
.mvx .tools button,.mvx .tools select{background:rgba(22,18,30,.7)}
.mvx .tools button.on{background:#ffe27a;color:#2a2238}
.mvx .tag{position:absolute;transform:translate(-50%,-100%);background:rgba(22,18,30,.8);padding:1px 6px;border-radius:3px;white-space:nowrap;pointer-events:none}
.mvx .hint{position:absolute;left:8px;bottom:6px;opacity:.7;background:rgba(22,18,30,.6);padding:1px 6px;border-radius:3px}
.mvx .strip{grid-column:2;display:flex;flex-direction:column;border-top:1px solid rgba(255,255,255,.12);min-width:0;background:rgba(22,18,30,.96)}
.mvx .strip .title{padding:4px 10px;opacity:.8;display:flex;gap:8px;align-items:center}
.mvx .strip .row{display:flex;gap:6px;overflow-x:auto;padding:0 10px 4px;flex:1;min-height:0;align-items:flex-start}
.mvx .var{flex:none;display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;padding:3px;border-radius:4px;border:1px solid transparent;background:none}
.mvx .var img,.mvx .var .ph{width:60px;height:60px;border-radius:3px;background:#2a2436}
.mvx .var.sel{border-color:#ffe27a}
.mvx .var span{max-width:76px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px}
.mvx .mvinfo{grid-column:3;grid-row:1/3;border-left:1px solid rgba(255,255,255,.12);padding:10px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;background:rgba(22,18,30,.96)}
.mvx .mvinfo h2{margin:0;font-size:13px;color:#ffe27a}
.mvx .mvinfo dl{margin:0;display:grid;grid-template-columns:auto 1fr;column-gap:8px;row-gap:2px}
.mvx .mvinfo dt{opacity:.6}.mvx .mvinfo dd{margin:0;color:#cfe8ff;overflow-wrap:anywhere}
.mvx .mvinfo .btns{display:flex;flex-wrap:wrap;gap:5px}
.mvx .mvinfo .msg{color:#9fe8a0;min-height:1.4em}
.mvx .mvinfo h3{margin:4px 0 0;font-size:11px;opacity:.7;font-weight:400;text-transform:uppercase;letter-spacing:.05em}
@media (max-width:900px){.mvx{grid-template-columns:190px minmax(0,1fr);grid-template-rows:minmax(0,1fr) 128px auto}.mvx .side{grid-row:1/4}.mvx .mvinfo{grid-column:2;grid-row:3;max-height:30vh;justify-self:stretch}}
`;

export function createModelViewer(G) {
  const THREE = G.THREE, M = G.models;
  const h = (tag, props = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    el.append(...kids.filter((x) => x != null));
    return el;
  };

  // ---- the model list: the registry, plus anything the game has that it doesn't list ----
  const known = new Set(M.ids), listed = new Set();
  const entries = [];
  for (const m of MODELS) if (known.has(m.id)) { entries.push({ ...m }); listed.add(m.id); }
  for (const id of M.ids) if (!listed.has(id)) entries.push({ id, name: id.split(':')[1], cat: 'Uncategorised', seeds: 2 });
  const missing = MODELS.filter((m) => !known.has(m.id)).map((m) => m.id);   // listed but not in the game
  const byId = new Map(entries.map((e) => [e.id, e]));
  for (const e of entries) {
    e.vars = e.variants
      ? Array.from({ length: e.variants }, (_, i) => ({ variant: i, seed: 1, label: e.labels?.[i] || `Style ${i + 1}` }))
      : Array.from({ length: e.seeds || 1 }, (_, i) => ({ seed: i + 1, label: `Seed ${i + 1}` }));
  }

  // ---- saved state ----
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  const S = {
    open: saved.open || { Nature: true }, last: saved.last || null,
    light: saved.light || 'game', bg: saved.bg || 'dark', spin: !!saved.spin, person: saved.person ?? true, anim: !!saved.anim,
  };
  const persist = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch { /* private mode */ } };

  // ---- DOM ----
  document.head.append(h('style', {}, CSS));
  const search = h('input', { class: 'search', type: 'search', placeholder: 'Search models…', 'aria-label': 'Search models' });
  const list = h('div', { class: 'list', role: 'listbox', 'aria-label': 'Models' });
  const closeBtn = h('button', { type: 'button', title: 'Close (Esc)', onclick: () => close() }, '×');
  const side = h('div', { class: 'side' }, h('header', {}, 'MODELS', h('small', { style: 'opacity:.6;font-weight:400' }, `${entries.length}`), closeBtn), search, list);
  const canvas = h('canvas', {});
  const tags = h('div', {});
  const boxes = {};
  const box = (label, key, fn) => {
    const i = h('input', { type: 'checkbox' }); i.checked = !!T[key]; boxes[key] = i;
    i.addEventListener('change', () => { T[key] = i.checked; fn?.(); rebuild(); });
    return h('label', {}, i, label);
  };
  const T = { wire: false, normals: false, back: false, collide: false, explode: false, support: false };   // display toggles
  const sel = (opts, key, fn) => {
    const s = h('select', {}, ...opts.map(([v, l]) => h('option', { value: v }, l))); s.value = S[key];
    s.addEventListener('change', () => { S[key] = s.value; persist(); fn(); });
    return s;
  };
  const spinBtn = h('button', { type: 'button', title: 'Turntable', onclick: () => { S.spin = !S.spin; spinBtn.classList.toggle('on', S.spin); persist(); } }, '⟳ Turntable');
  spinBtn.classList.toggle('on', S.spin);
  const animBtn = h('button', { type: 'button', title: 'Play the model\'s movement, as in the game', onclick: () => { S.anim = !S.anim; persist(); rebuild(); } }, '▶ Animate');
  const allBtn = h('button', { type: 'button', onclick: () => { mode = mode === 'all' ? 'one' : 'all'; rebuild(true); } }, 'Show all variations');
  const everyBtn = h('button', { type: 'button', title: 'Every model side by side, grouped by folder, for checking style and scale', onclick: () => { mode = mode === 'every' ? 'one' : 'every'; pinned = null; rebuild(true); } }, 'Show all models');
  const cmpBtn = h('button', { type: 'button', title: 'Pin this model, then pick another to compare', onclick: () => toggleCompare() }, 'Compare');
  const personBox = h('input', { type: 'checkbox' }); personBox.checked = S.person;
  personBox.addEventListener('change', () => { S.person = personBox.checked; persist(); rebuild(); });
  const tools = h('div', { class: 'tools' },
    animBtn, allBtn, everyBtn, cmpBtn, spinBtn, h('button', { type: 'button', onclick: () => fit() }, 'Reset view'),
    box('Wireframe', 'wire'), box('Normals', 'normals'), box('Back faces', 'back'), box('Collision', 'collide'), box('Exploded', 'explode'), box('Supports', 'support'),
    h('label', {}, personBox, 'Person'),
    sel([['game', 'In-game light'], ['studio', 'Studio light']], 'light', () => lights()),
    sel([['dark', 'Dark'], ['light', 'Light'], ['sky', 'Sky']], 'bg', () => background()));
  const view = h('div', { class: 'view' }, canvas, tags, tools, h('div', { class: 'hint' }, 'Drag: orbit · Right-drag / two fingers: pan · Wheel / pinch: zoom · ↑↓ models · ←→ variations · Esc: close'));
  const stripTitle = h('span', {}), stripRow = h('div', { class: 'row' });
  const seedBtn = h('button', { type: 'button', title: 'A new random seed', onclick: () => randomSeed() }, '🎲 Random seed');
  const strip = h('div', { class: 'strip' }, h('div', { class: 'title' }, stripTitle, seedBtn), stripRow);
  const info = h('div', { class: 'mvinfo' });
  const el = h('div', { class: 'mvx', hidden: true, role: 'dialog', 'aria-label': 'Model viewer' }, side, view, strip, info);
  document.body.append(el);
  for (const ev of ['pointerdown', 'wheel', 'contextmenu']) el.addEventListener(ev, (e) => e.stopPropagation());
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- 3D ----
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.02, 600);
  const stage = new THREE.Group(); scene.add(stage);
  const grid = new THREE.GridHelper(60, 60, 0x8a8070, 0x5a5448); grid.material.transparent = true; grid.material.opacity = 0.5; scene.add(grid);
  const lightRig = new THREE.Group(); scene.add(lightRig);
  function lights() {
    lightRig.clear();
    if (S.light === 'game') {   // the game's own sky and sun
      const sun = new THREE.DirectionalLight(0xfff2d6, 2.3); sun.position.set(-4, 7, 5);
      lightRig.add(new THREE.HemisphereLight(0xdfe6f4, 0x8a7448, 1.5), sun);
    } else {
      const key = new THREE.DirectionalLight(0xffffff, 2.2), fill = new THREE.DirectionalLight(0xffffff, 0.9);
      key.position.set(5, 8, 6); fill.position.set(-6, 3, -4);
      lightRig.add(new THREE.AmbientLight(0xffffff, 1.0), key, fill);
    }
  }
  let skyTex = null;
  function background() {
    if (S.bg === 'sky') {
      if (!skyTex) {
        const c = document.createElement('canvas'); c.width = 4; c.height = 256;
        const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, '#3f6fb8'); gr.addColorStop(0.55, '#9ab8db'); gr.addColorStop(0.8, '#d6d6c6'); gr.addColorStop(1, '#e4d6b4');
        x.fillStyle = gr; x.fillRect(0, 0, 4, 256);
        skyTex = new THREE.CanvasTexture(c); skyTex.colorSpace = THREE.SRGBColorSpace;
      }
      scene.background = skyTex;
    } else scene.background = new THREE.Color(S.bg === 'dark' ? 0x1e1a26 : 0xd9d3c6);
    grid.material.color = new THREE.Color(S.bg === 'dark' ? 0x5a5448 : 0x9a9080);
  }
  lights(); background();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x101018, wireframe: true });
  const normMat = new THREE.LineBasicMaterial({ color: 0x3080ff });
  // drawn a hair behind: where two parts only touch face to face it loses to the real faces, so red shows just the faces
  // truly seen from behind (a hole, or an inside-out face), not hidden contacts
  const backMat = new THREE.MeshBasicMaterial({ color: 0xff2020, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
  const colMat = new THREE.LineBasicMaterial({ color: 0x40ff90 });
  const supMat = new THREE.LineBasicMaterial({ color: 0xffd040 });
  const BOX_EDGES = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), CYL_EDGES = new THREE.EdgesGeometry(new THREE.CylinderGeometry(1, 1, 1, 8));
  const ROUND = new Set(['cyl8', 'cyl16']);   // shapes whose collision outline is drawn round

  // a person 1.8 m tall, for scale
  const person = (() => {
    const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0x8a94a8, flatShading: true });
    const add = (geo, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); };
    add(new THREE.BoxGeometry(0.14, 0.82, 0.16), -0.1, 0.41, 0); add(new THREE.BoxGeometry(0.14, 0.82, 0.16), 0.1, 0.41, 0);
    add(new THREE.BoxGeometry(0.42, 0.62, 0.22), 0, 1.13, 0);
    add(new THREE.BoxGeometry(0.1, 0.6, 0.12), -0.27, 1.12, 0); add(new THREE.BoxGeometry(0.1, 0.6, 0.12), 0.27, 1.12, 0);
    add(new THREE.SphereGeometry(0.13, 10, 8), 0, 1.6, 0);
    return g;
  })();

  // one model, built and dressed: { root (placed in the layout), spin (turns on the turntable), size, tris, ... }
  const ZERO = new THREE.Vector3(), IDQ = new THREE.Quaternion();
  function makeItem(e, v) {
    const r = M.build(e.id, v), geo = M.bake(r.parts);
    geo.computeBoundingBox();
    const bb = geo.boundingBox, size = bb.getSize(new THREE.Vector3()), ctr = bb.getCenter(new THREE.Vector3());
    const root = new THREE.Group(), spin = new THREE.Group(), body = new THREE.Group();
    root.add(spin); spin.add(body); body.position.set(-ctr.x, 0, -ctr.z);
    const main = new THREE.Mesh(geo, mat);
    const rig = S.anim && !T.explode && M.rig ? M.rig(e.id, v) : null;   // the moving version, when Animate is on
    if (rig) rig.object.traverse((o) => { if (o.isMesh) o.material = mat; });
    const shown = [];   // the meshes on show, each with its own overlays
    if (T.explode) {   // each part on its own, pushed out from the middle
      for (const p of r.parts) {
        const m = new THREE.Mesh(M.bake([{ ...p, pos: ZERO, quat: IDQ }]), mat);
        m.position.copy(p.pos).addScaledVector(p.pos.clone().sub(ctr), 0.7); m.quaternion.copy(p.quat);
        body.add(m);
      }
    } else if (rig) { body.add(rig.object); rig.object.traverse((o) => { if (o.isMesh) shown.push(o); }); }
    else { body.add(main); shown.push(main); }
    const len = Math.max(size.x, size.y, size.z) * 0.035;
    for (const ms of shown) {
      const g0 = ms.geometry;
      if (T.wire) ms.add(new THREE.Mesh(g0, wireMat));
      if (T.back) ms.add(new THREE.Mesh(g0, backMat));   // red wherever a face is seen from behind: a gap, or inside-out
      if (T.normals) {   // a line out of each face, from its own corner order (the way it's really drawn)
        const p = g0.attributes.position, pts = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
        for (let i = 0; i < p.count; i += 3) {
          a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
          n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
          const m = a.add(b).add(c).multiplyScalar(1 / 3);
          pts.push(m.x, m.y, m.z, m.x + n.x * len, m.y + n.y * len, m.z + n.z * len);
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        ms.add(new THREE.LineSegments(g, normMat));
      }
    }
    const inf = M.info(e.id);
    if (T.collide) {
      if (r.defs) {   // structures: each piece is a box (or a cylinder) to the physics
        for (const p of r.parts) {
          const l = new THREE.LineSegments(ROUND.has(p.geo) ? CYL_EDGES : BOX_EDGES, colMat);
          l.position.copy(p.pos); l.quaternion.copy(p.quat); l.scale.copy(p.scale);
          body.add(l);
        }
      } else if (inf.pickupRadius) {   // one-piece things: the circle the storm picks them up from
        const c = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(inf.pickupRadius, inf.pickupRadius, Math.max(0.2, size.y), 24, 1, true)), colMat);
        c.position.set(ctr.x, size.y / 2 + bb.min.y, ctr.z); body.add(c);
      }
    }
    if (T.support && r.defs) {   // a line from each piece to each piece holding it up
      const byName = new Map(), byGrp = new Map();
      r.defs.forEach((d, i) => { if (d.name) byName.set(d.name, i); if (d.grp) (byGrp.get(d.grp) || byGrp.set(d.grp, []).get(d.grp)).push(i); });
      const pts = [];
      r.defs.forEach((d, i) => {
        for (const s of d.sup || []) for (const j of byName.has(s) ? [byName.get(s)] : byGrp.get(s) || []) {
          if (j === i) continue;
          const a = r.parts[i].pos, b = r.parts[j].pos; pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const l = new THREE.LineSegments(g, supMat); l.renderOrder = 2; l.material.depthTest = false; body.add(l);
    }
    // room it takes in the layout: a rolling tumbleweed needs its whole run
    const room = size.clone(); if (T.explode) room.multiplyScalar(1.7); if (rig?.reach) room.x += rig.reach * 2;
    return { e, v, root, spin, size, room, bb, tick: rig?.tick, moves: rig?.what || (S.anim ? (T.explode ? 'Paused in exploded view' : 'Doesn\'t move') : null), tris: geo.attributes.position.count / 3, pieces: r.parts.length, draws: r.drawCalls, info: inf, structure: !!r.defs };
  }

  // ---- what's shown ----
  let cur = null, vi = 0, mode = 'one', pinned = null, items = [];
  const label = (e, v) => (e.variants ? v.label : `Seed ${v.seed}`);
  function rebuild(refit = false) {
    for (const it of items) it.root.traverse((o) => { if (o.geometry && o.geometry !== BOX_EDGES && o.geometry !== CYL_EDGES && !person.children.includes(o)) o.geometry.dispose(); });
    stage.clear(); tags.textContent = ''; items = [];
    if (!cur && mode !== 'every') return;
    const show = mode === 'every' ? entries.filter((x) => x.vars?.length).map((x) => [x, x.vars[0]]) : mode === 'all' ? cur.vars.map((v) => [cur, v]) : pinned ? [[pinned.e, pinned.v], [cur, cur.vars[vi]]] : [[cur, cur.vars[vi]]];
    for (const [e, v] of show) { try { items.push(makeItem(e, v)); } catch (err) { console.warn('model failed', e.id, err); } }
    // lay them out in a row (or a grid), each in its own space. The space is the footprint's diagonal: on the
    // turntable a model sweeps a circle that wide, so neighbours never pass through each other
    const reach = (it) => Math.hypot(it.room.x, it.room.z);
    if (mode === 'every') {   // shelves: every model at its real size, packed left to right in folder order
      const pad = (it) => reach(it) + 0.5, rowMax = Math.sqrt(items.reduce((a, it) => a + pad(it) ** 2, 0)) * 1.7;
      let x = 0, z = 0, depth = 0;
      for (const it of items) {
        const w = pad(it);
        if (x > 0 && x + w > rowMax) { x = 0; z += depth; depth = 0; }
        it.root.position.set(x + w / 2, 0, z + w / 2); x += w; depth = Math.max(depth, w);
      }
      const b = new THREE.Box3(); for (const it of items) b.expandByPoint(it.root.position);
      const mid = b.getCenter(new THREE.Vector3()).setY(0);
      for (const it of items) it.root.position.sub(mid);
    } else {
      const gap = Math.max(1, ...items.map(reach)) * 1.1, cols = items.length > 5 ? Math.ceil(Math.sqrt(items.length)) : items.length;
      items.forEach((it, i) => { const c = i % cols, r = Math.floor(i / cols); it.root.position.set((c - (cols - 1) / 2) * gap, 0, r * gap); });
    }
    items.forEach((it) => {
      stage.add(it.root);
      if (items.length > 1) { it.tag = h('div', { class: 'tag' }, mode === 'every' ? it.e.name : `${it.e.name} · ${label(it.e, it.v)}`); tags.append(it.tag); }
    });
    if (S.person && items.length) {
      const left = Math.min(...items.map((it) => it.root.position.x - it.room.x / 2));
      person.position.set(left - 0.8, 0, items[0].root.position.z); stage.add(person);
    }
    animBtn.classList.toggle('on', S.anim);
    allBtn.classList.toggle('on', mode === 'all'); everyBtn.classList.toggle('on', mode === 'every'); cmpBtn.classList.toggle('on', !!pinned);
    if (refit) fit();
    seedBtn.hidden = !cur || !seeded(cur);
    showInfo(); showStrip();
  }
  // Does another seed make another model? Some are always the same: no dice for those.
  const varies = new Map();
  function seeded(e) {
    if (varies.has(e.id)) return varies.get(e.id);
    const print = (seed) => { let n = 0; for (const p of M.build(e.id, { variant: e.vars[0]?.variant, seed }).parts) for (const v of [p.color.r, p.color.g, p.color.b, ...(p.m ? p.m.elements : [...p.pos.toArray(), ...p.scale.toArray(), ...p.quat.toArray()]), ...String(p.geo).split('').map((c) => c.charCodeAt(0))]) n = (n * 31 + Math.round(v * 1000)) | 0; return n; };
    let is = true; try { is = new Set([1, 777, 4242].map(print)).size > 1; } catch { /* leave the button */ }
    varies.set(e.id, is); return is;
  }

  // ---- camera: orbit, pan, zoom ----
  let yaw = 0.7, pitch = 0.42, dist = 6;
  const target = new THREE.Vector3();
  function fit() {
    const b = new THREE.Box3();
    for (const it of items) b.union(new THREE.Box3().setFromCenterAndSize(it.root.position.clone().setY(it.bb.min.y + it.size.y / 2), it.room));
    if (b.isEmpty()) return;
    b.getCenter(target); const s = b.getSize(new THREE.Vector3());
    dist = Math.max(s.x, s.y, s.z) * 1.6 + 0.6; yaw = 0.7; pitch = 0.42;
  }
  const ptrs = new Map(); let pinch = 0, lastMid = null;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); pinch = 0; lastMid = null; });
  canvas.addEventListener('pointerup', (e) => { ptrs.delete(e.pointerId); pinch = 0; lastMid = null; });
  canvas.addEventListener('pointercancel', (e) => { ptrs.delete(e.pointerId); });
  function pan(dx, dy) {
    const k = dist * 0.0016, right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = new THREE.Vector3(0, 1, 0);
    target.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
  }
  canvas.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2) {   // two fingers: pinch to zoom, move together to pan
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (pinch) dist = Math.max(0.3, dist * (pinch / d));
      if (lastMid) pan(mid.x - lastMid.x, mid.y - lastMid.y);
      pinch = d; lastMid = mid;
    } else if (p.b === 2 || e.shiftKey) pan(dx, dy);
    else { yaw -= dx * 0.01; pitch = Math.max(-1.45, Math.min(1.45, pitch + dy * 0.01)); }
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); dist = Math.max(0.3, dist * Math.exp(e.deltaY * 0.0015)); }, { passive: false });

  // ---- thumbnails: drawn once each, a few a frame, and kept ----
  const thumbs = new Map(), queue = [], waiting = new Map();   // waiting: key -> the images still to fill
  let thumbR = null, thumbScene = null, thumbCam = null;
  const tkey = (e, v) => `${e.id}|${v.variant ?? ''}|${v.seed}`;
  function thumb(e, v, img) {
    const k = tkey(e, v);
    if (thumbs.has(k)) { if (thumbs.get(k)) img.src = thumbs.get(k); return; }
    if (waiting.has(k)) { waiting.get(k).push(img); return; }
    waiting.set(k, [img]); queue.push([e, v]);
  }
  function drawThumb([e, v]) {
    const k = tkey(e, v);
    if (!thumbs.has(k)) {
      if (!thumbR) {
        thumbR = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
        thumbR.setSize(128, 128, false);
        thumbScene = new THREE.Scene(); thumbScene.background = new THREE.Color(0x2a2436);
        const sun = new THREE.DirectionalLight(0xfff2d6, 2.3); sun.position.set(-4, 7, 5);
        thumbScene.add(new THREE.HemisphereLight(0xdfe6f4, 0x8a7448, 1.6), sun);
        thumbCam = new THREE.PerspectiveCamera(32, 1, 0.02, 600);
      }
      let url = '';
      try {
        const r = M.build(e.id, v), g = M.bake(r.parts), m = new THREE.Mesh(g, mat);
        g.computeBoundingSphere();
        const s = g.boundingSphere;
        thumbScene.add(m);
        thumbCam.position.set(s.center.x + s.radius * 1.9, s.center.y + s.radius * 1.3, s.center.z + s.radius * 2.4);
        thumbCam.lookAt(s.center);
        thumbR.render(thumbScene, thumbCam);
        url = thumbR.domElement.toDataURL('image/png');
        thumbScene.remove(m); g.dispose();
      } catch { url = ''; }
      thumbs.set(k, url);
    }
    for (const img of waiting.get(k) || []) if (thumbs.get(k)) img.src = thumbs.get(k);
    waiting.delete(k);
  }

  // ---- sidebar ----
  let visible = [];   // the items in the list, in order, for ↑ ↓
  function renderList() {
    const q = search.value.trim().toLowerCase();
    list.textContent = ''; visible = [];
    for (const cat of CATEGORIES) {
      const inCat = entries.filter((e) => e.cat === cat);
      const match = inCat.filter((e) => !q || `${e.name} ${e.id} ${e.cat} ${e.sub || ''}`.toLowerCase().includes(q));
      if (!inCat.length || (q && !match.length)) continue;
      const open = q ? true : !!S.open[cat];
      const fold = h('div', { class: 'fold', role: 'button', tabindex: 0, 'aria-expanded': open ? 'true' : 'false', onclick: () => { S.open[cat] = !S.open[cat]; persist(); renderList(); } },
        open ? '▾' : '▸', cat, h('span', { class: 'n' }, q ? `${match.length}/${inCat.length}` : `${inCat.length}`));
      list.append(fold);
      if (!open) continue;
      let lastSub = null;
      for (const e of match.slice().sort((a, b) => (a.sub || '').localeCompare(b.sub || ''))) {
        if ((e.sub || '') !== lastSub) { lastSub = e.sub || ''; if (lastSub) list.append(h('div', { class: 'sub' }, lastSub)); }
        const img = h('img', { alt: '' });
        const row = h('div', { class: 'item' + (e === cur ? ' sel' : '') + (pinned?.e === e ? ' cmp' : ''), role: 'option', 'aria-selected': e === cur ? 'true' : 'false', onclick: () => select(e) }, img, e.name);
        e.row = row;
        list.append(row); visible.push(e);
        thumb(e, e.vars[0], img);
      }
    }
    if (missing.length) list.append(h('div', { class: 'sub', style: 'color:#ff9a7a' }, `In the registry but not the game: ${missing.join(', ')}`));
  }
  search.addEventListener('input', () => renderList());

  function select(e, v = 0) {
    cur = e; vi = Math.max(0, Math.min(e.vars.length - 1, v));
    if (mode === 'every') mode = 'one';   // picking a model leaves the overview
    S.last = { id: e.id, vi }; persist();
    for (const x of entries) if (x.row) { x.row.classList.toggle('sel', x === e); x.row.setAttribute('aria-selected', x === e ? 'true' : 'false'); }
    e.row?.scrollIntoView({ block: 'nearest' });
    rebuild(true);
  }
  function toggleCompare() {
    pinned = pinned ? null : cur ? { e: cur, v: cur.vars[vi] } : null;
    if (pinned) mode = 'one';
    renderList(); rebuild(true);
  }
  function randomSeed() {
    if (!cur) return;
    const v = cur.variants ? { variant: cur.vars[vi].variant, seed: 2 + Math.floor(Math.random() * 99999), label: '' } : { seed: 2 + Math.floor(Math.random() * 99999) };
    v.label = cur.variants ? `${cur.vars[vi].label} · seed ${v.seed}` : `Seed ${v.seed}`;
    cur.vars.push(v); vi = cur.vars.length - 1;
    rebuild(mode === 'all');
  }

  // ---- variations strip ----
  function showStrip() {
    stripRow.textContent = '';
    if (!cur) return;
    stripTitle.textContent = `${cur.name} · ${cur.vars.length} variation${cur.vars.length === 1 ? '' : 's'}` + (pinned ? ` · comparing with ${pinned.e.name} (${label(pinned.e, pinned.v)})` : '');
    cur.vars.forEach((v, i) => {
      const img = h('img', { alt: '' });
      stripRow.append(h('button', { type: 'button', class: 'var' + (i === vi && mode !== 'all' ? ' sel' : ''), title: label(cur, v), onclick: () => { vi = i; mode = 'one'; S.last = { id: cur.id, vi }; persist(); rebuild(); } }, img, h('span', {}, label(cur, v))));
      thumb(cur, v, img);
    });
  }

  // ---- info panel ----
  const msg = h('div', { class: 'msg' });
  function showInfo() {
    info.textContent = '';
    if (mode === 'every') {   // the overview: totals, and the heaviest models to check first
      const tris = items.reduce((a, x) => a + x.tris, 0), top = [...items].sort((a, b) => b.tris - a.tris).slice(0, 8);
      info.append(h('h2', {}, 'All models'), h('dl', {},
        h('dt', {}, 'Models'), h('dd', {}, String(items.length)), h('dt', {}, 'Triangles'), h('dd', {}, tris.toLocaleString())),
        h('h3', {}, 'Most triangles'), h('dl', {}, ...top.flatMap((x) => [h('dt', {}, x.e.name), h('dd', {}, x.tris.toLocaleString())])),
        h('div', { class: 'btns' }, h('button', { type: 'button', onclick: () => screenshot() }, 'Screenshot')), msg);
      return;
    }
    const it = mode === 'all' ? items[vi] || items[0] : items[items.length - 1];
    if (!cur || !it) return;
    const v = it.v, f = (n) => n.toFixed(2), I = it.info;
    const row = (k, val) => (val == null || val === '' ? [] : [h('dt', {}, k), h('dd', {}, String(val))]);
    info.append(
      h('h2', {}, it.e.name),
      h('dl', {},
        ...row('Category', it.e.cat + (it.e.sub ? ' › ' + it.e.sub : '')),
        ...row('Id', it.e.id),
        ...row('Variation', label(it.e, v)), ...row('Seed', v.seed),
      ),
      h('h3', {}, 'Model'),
      h('dl', {},
        ...row('Size', `${f(it.size.x)} × ${f(it.size.y)} × ${f(it.size.z)} m`),
        ...row('Animation', it.moves),
        ...row('Triangles', it.tris.toLocaleString()),
        ...row('Draw calls', it.structure ? 'shared (pieces are instanced)' : it.draws),
        ...row(it.structure ? 'Pieces' : 'Breaks into', it.structure ? `${it.pieces} destructible pieces` : `${it.pieces} parts`),
      ),
      h('h3', {}, 'Gameplay'),
      h('dl', {},
        ...row('Growth', I.growth), ...row('Weight', I.weight), ...row('Lifted from', I.lift),
        ...row('Pickup radius', I.pickupRadius != null ? I.pickupRadius + ' m' : null), ...row('Material', I.material),
      ),
      h('div', { class: 'btns' },
        h('button', { type: 'button', disabled: !I.spawnable, onclick: () => { M.spawn(it.e.id, v); msg.textContent = `${it.e.name} placed ahead of the storm. Close the viewer to see it.`; } }, 'Spawn at tornado'),
        h('button', { type: 'button', onclick: () => screenshot() }, 'Screenshot')),
      msg,
    );
  }
  function screenshot() {
    renderer.render(scene, cam);
    const a = h('a', { href: renderer.domElement.toDataURL('image/png'), download: `${mode === 'every' ? 'all-models' : cur.id.replace(':', '-')}-${Date.now()}.png` });
    document.body.append(a); a.click(); a.remove();
    msg.textContent = 'Screenshot saved.';
  }

  // ---- loop (only while open) ----
  let running = false, last = 0;
  const _p = new THREE.Vector3(), _q = new THREE.Vector3();
  function frame(t) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    const w = canvas.clientWidth, hh = canvas.clientHeight;
    if (w && (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(hh * renderer.getPixelRatio()))) { renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); }
    if (S.spin) for (const it of items) it.spin.rotation.y += dt * 0.6;
    for (const it of items) it.tick?.(dt);   // Animate: the game's own movement
    cam.position.set(target.x + Math.cos(pitch) * Math.sin(yaw) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(pitch) * Math.cos(yaw) * dist);
    cam.lookAt(target);
    renderer.render(scene, cam);
    for (const it of items) if (it.tag) {   // labels over each model; in the overview only once it's big enough to see
      _q.copy(it.root.position).setY(it.bb.min.y).project(cam);
      _p.copy(it.root.position).setY(it.bb.max.y + 0.15).project(cam);
      const big = mode !== 'every' || Math.max(Math.abs(_p.y - _q.y) * hh, it.room.x / dist * hh * 0.6) > 26;
      it.tag.style.left = `${(_p.x * 0.5 + 0.5) * w}px`; it.tag.style.top = `${(-_p.y * 0.5 + 0.5) * hh}px`;
      it.tag.style.display = _p.z < 1 && big ? '' : 'none';
    }
    for (let n = 0; n < 2 && queue.length; n++) drawThumb(queue.shift());
  }

  // ---- keys: ↑ ↓ models, ← → variations, Esc closes; none of them reach the game ----
  addEventListener('keydown', (e) => {
    if (el.hidden) return;
    const typing = e.target === search;
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { if (typing && search.value) { search.value = ''; renderList(); } else close(); e.preventDefault(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const i = visible.indexOf(cur), n = visible.length; if (!n) return;
      const down=e.key==='ArrowDown';
      select(visible[i<0 ? (down?0:n-1) : (i+(down?1:n-1))%n]);
      e.preventDefault(); return;
    }
    if (!typing && cur && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      mode = 'one'; vi = (vi + (e.key === 'ArrowRight' ? 1 : cur.vars.length - 1)) % cur.vars.length;
      S.last = { id: cur.id, vi }; persist(); rebuild(); e.preventDefault();
    }
  }, true);
  addEventListener('keyup', (e) => { if (!el.hidden) e.stopImmediatePropagation(); }, true);

  // ---- open / close ----
  let wasPaused = false;
  function open(id) {
    if (!el.hidden) return;
    el.hidden = false;
    wasPaused = G.TUNE.paused; G.TUNE.paused = true;   // the game waits
    G.keys.clear();   // no key stays held down
    renderList();
    const want = byId.get(id) || byId.get(S.last?.id) || visible[0] || entries[0];
    if (want && !S.open[want.cat]) { S.open[want.cat] = true; renderList(); }
    select(want, id ? 0 : S.last?.vi || 0);
    running = true; last = performance.now(); requestAnimationFrame(frame);
  }
  function close() {
    if (el.hidden) return;
    el.hidden = true; running = false;
    G.TUNE.paused = wasPaused;
  }
  return { el, open, close, get isOpen() { return !el.hidden; }, entries, missing, select: (id, v) => select(byId.get(id), v), state: () => ({ cur: cur?.id, vi, mode, pinned: pinned?.e.id, items: items.length, thumbs: thumbs.size, queue: queue.length }), animate: (on) => { S.anim = on; rebuild(); }, toggle: (k, v) => { T[k] = v; if (boxes[k]) boxes[k].checked = v; rebuild(); }, setMode: (m) => { mode = m; rebuild(true); }, toggleCompare, randomSeed,
    view: (y, p, k = 1, dx = 0, dz = 0) => { fit(); yaw = y; pitch = p; dist *= k; target.x += dx; target.z += dz; } };   // (tests: a set camera angle)
}
