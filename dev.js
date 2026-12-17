// ---------- Dev menu ----------
// Testing and tuning. P opens and closes it, Esc closes it. main.js only loads this file when
// the menu is enabled (DEV_MENU there, or ?dev=1 / ?dev=0), and hands it the game's own
// functions and tuning objects: nothing here copies game logic, it only turns the knobs.
// When the panel is closed it does no work each frame (apart from a screenshot you asked for).

const STORE = 'tornado-dev-v1';
const TYPING = 'input:not([type=range]):not([type=checkbox]), select, textarea';   // fields where keys are text

const CSS = `
/* the game's inventory window and button sit bottom-right: move them clear of the open panel */
@media (min-width:1100px){body.dev-open .inv,body.dev-open .invbtn{right:320px}}
.dev{position:fixed;top:8px;right:8px;bottom:8px;width:296px;z-index:30;display:flex;flex-direction:column;
  background:rgba(22,18,30,.86);color:#ece6f4;border:1px solid rgba(255,255,255,.18);border-radius:6px;
  font:11px/1.45 ui-monospace,Menlo,Consolas,monospace;-webkit-user-select:none;user-select:none;touch-action:auto;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.dev[hidden]{display:none}
.dev header{display:flex;align-items:center;gap:8px;padding:7px 10px;border-bottom:1px solid rgba(255,255,255,.12);font-weight:700;letter-spacing:.04em}
.dev header small{font-weight:400;opacity:.6;letter-spacing:0}
.dev header button{margin-left:auto}
.dev .stats{padding:6px 10px;border-bottom:1px solid rgba(255,255,255,.12);display:grid;grid-template-columns:auto 1fr;column-gap:10px;color:#cfe8ff}
.dev .stats b{font-weight:400;opacity:.65;color:#ece6f4}
.dev .body{overflow-y:auto;padding:2px 0 10px;flex:1;overscroll-behavior:contain}
.dev details{border-bottom:1px solid rgba(255,255,255,.08)}
.dev summary{cursor:pointer;padding:6px 10px;font-weight:700;color:#ffe27a;list-style-position:inside}
.dev summary:focus-visible{outline:2px solid #ffe27a;outline-offset:-2px}
.dev .sec{padding:2px 10px 8px;display:grid;gap:5px}
.dev .row{display:grid;grid-template-columns:96px 1fr 52px;align-items:center;gap:6px}
.dev .row label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dev input[type=range]{width:100%;margin:0;accent-color:#ffe27a;height:18px}
.dev input.num{width:100%;box-sizing:border-box;background:transparent;border:1px solid transparent;border-radius:3px;color:#fff;font:inherit;text-align:right;padding:1px 3px;-moz-appearance:textfield}
.dev input.num::-webkit-inner-spin-button{display:none}
.dev input.num:hover{border-color:rgba(255,255,255,.25)}
.dev input.num:focus{border-color:#ffe27a;background:rgba(0,0,0,.35);outline:none}
.dev .btns{display:flex;flex-wrap:wrap;gap:4px}
.dev button,.dev select{font:inherit;color:#fff;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);border-radius:4px;padding:3px 7px;cursor:pointer}
.dev button:hover{background:rgba(255,255,255,.2)}
.dev button:focus-visible,.dev select:focus-visible,.dev input:focus-visible{outline:2px solid #ffe27a;outline-offset:1px}
.dev button.on{background:#ffe27a;color:#2a2238;border-color:#ffe27a}
.dev button:disabled{opacity:.4;cursor:default}
.dev select{background:#2e2840;max-width:100%}
.dev .check{display:flex;align-items:center;gap:6px;cursor:pointer}
.dev .check input{margin:0;accent-color:#ffe27a}
.dev .note{opacity:.6;font-size:10px}
.dev .msg{color:#9fe8a0;min-height:1.45em}
.dev textarea{width:100%;box-sizing:border-box;height:110px;background:rgba(0,0,0,.4);color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:4px;font:10px/1.4 ui-monospace,Menlo,monospace}
.dev .cats button{padding:3px 5px}
body.dev-pick canvas{cursor:crosshair}
.mv{position:fixed;inset:8px 312px 8px 8px;z-index:29;background:#d9d3c6;border-radius:6px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.35)}
@media (max-width:720px){.mv{inset:8px 8px 45% 8px}}
.mv[hidden]{display:none}
.mv canvas{display:block;width:100%;height:100%;cursor:grab;touch-action:none}
.mv .bar{position:absolute;left:8px;top:8px;right:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;font:11px/1.4 ui-monospace,Menlo,Consolas,monospace;color:#2a2238}
.mv .bar button,.mv .bar select{font:inherit;background:rgba(255,255,255,.75);border:1px solid rgba(0,0,0,.25);border-radius:4px;padding:3px 7px;cursor:pointer;color:#2a2238}
.mv .bar label{display:flex;gap:4px;align-items:center;background:rgba(255,255,255,.55);padding:2px 6px;border-radius:4px;cursor:pointer}
.mv .info{position:absolute;left:8px;bottom:8px;font:11px/1.4 ui-monospace,Menlo,Consolas,monospace;color:#2a2238;background:rgba(255,255,255,.6);padding:2px 6px;border-radius:4px}
`;

export function initDev(G) {
  const { TUNE, D } = G;

  // ---- tuning values: saved, copied and pasted as one flat set ----
  const T = (key, label, min, max, step, obj, dflt) => ({ key, label, min, max, step, obj, dflt });
  const SET = [
    T('growth', 'Growth rate ×', 0, 10, 0.1, TUNE, G.TUNE_DEFAULTS.growth),
    T('speed', 'Move speed ×', 0.2, 5, 0.05, TUNE, G.TUNE_DEFAULTS.speed),
    T('wind', 'Wind strength ×', 0, 5, 0.05, D.tune, G.D_TUNE.wind),
    T('pull', 'Inward pull ×', 0, 5, 0.05, D.tune, G.D_TUNE.pull),
    T('swirl', 'Swirl ×', 0, 5, 0.05, D.tune, G.D_TUNE.swirl),
    T('lift', 'Lift ×', 0, 5, 0.05, D.tune, G.D_TUNE.lift),
    T('strength', 'Piece strength ×', 0.1, 5, 0.05, D.tune, G.D_TUNE.strength),
    T('cap', 'Debris cap', 10, 500, 10, D.tune, G.D_TUNE.cap),
    T('gravity', 'Gravity', 2, 40, 0.5, D.tune, G.D_TUNE.gravity),
    T('collapse', 'Collapse delay ×', 0, 4, 0.05, D.tune, G.D_TUNE.collapse),
    T('impactMult', 'Impact damage ×', 0, 5, 0.05, G.PHYS, G.PHYS_DEFAULTS.impactMult),
    T('liftMult', 'Lift threshold ×', 0, 3, 0.05, G.PHYS, G.PHYS_DEFAULTS.liftMult),
    T('slopeWeaken', 'Slope weakening ×', 0, 3, 0.05, G.EDGE_TUNE, G.EDGE_DEFAULTS.slopeWeaken),
    T('slopePush', 'Slope pushback ×', 0, 3, 0.05, G.EDGE_TUNE, G.EDGE_DEFAULTS.slopePush),
    T('waterWeaken', 'Water weakening ×', 0, 3, 0.05, G.EDGE_TUNE, G.EDGE_DEFAULTS.waterWeaken),
    T('waterPush', 'Water pushback ×', 0, 3, 0.05, G.EDGE_TUNE, G.EDGE_DEFAULTS.waterPush),
    T('timeScale', 'Time scale ×', 0.1, 3, 0.05, TUNE, G.TUNE_DEFAULTS.timeScale),
    T('zoom', 'Zoom (0 = auto)', 0, 400, 1, TUNE, G.TUNE_DEFAULTS.zoom),
  ];
  const byKey = Object.fromEntries(SET.map((d) => [d.key, d]));
  // on/off settings that are saved too
  const FLAGS = {
    lockSize: { get: () => TUNE.lockSize, set: (v) => { TUNE.lockSize = v; }, dflt: G.TUNE_DEFAULTS.lockSize },
    shake: { get: () => TUNE.shake, set: (v) => { TUNE.shake = v; }, dflt: G.TUNE_DEFAULTS.shake },
    pixel: { get: () => TUNE.pixel, set: (v) => G.setPixel(v), dflt: G.TUNE_DEFAULTS.pixel },
    stress: { get: () => D.setDebug({}).stress, set: (v) => D.setDebug({ stress: v }), dflt: false },
    support: { get: () => D.setDebug({}).support, set: (v) => D.setDebug({ support: v }), dflt: false },
    hitboxes: { get: () => D.setDebug({}).hitboxes, set: (v) => D.setDebug({ hitboxes: v }), dflt: false },
    arrows: { get: () => D.setDebug({}).arrows, set: (v) => D.setDebug({ arrows: v }), dflt: false },
    impactNums: { get: () => G.impactNums.on, set: (v) => { G.impactNums.on = v; }, dflt: false },
    bounds: { get: () => !!G.boundsOn, set: (v) => { G.boundsOn = v; G.showBounds(v); }, dflt: false },
  };

  const values = () => Object.fromEntries(SET.map((d) => [d.key, d.obj[d.key]]));
  const flags = () => Object.fromEntries(Object.entries(FLAGS).map(([k, f]) => [k, f.get()]));
  const ui = {};   // key -> refresh function
  function setValue(key, v, save = true) {
    const d = byKey[key];
    if (!d || typeof v !== 'number' || !Number.isFinite(v)) return;
    d.obj[key] = Math.max(d.key === 'timeScale' ? 0.01 : 0, v);
    ui[key]?.();
    if (save) persist();
  }
  function setFlag(key, v, save = true) {
    if (!FLAGS[key]) return;
    FLAGS[key].set(!!v);
    ui[key]?.();
    if (save) persist();
  }

  // ---- storage ----
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  const sections = saved.sections || {};
  let saveTimer = 0;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE, JSON.stringify({ values: values(), flags: flags(), sections, open: !panel.hidden })); } catch { /* private mode: just don't save */ }
    }, 200);
  }
  for (const [k, v] of Object.entries(saved.values || {})) setValue(k, v, false);
  for (const [k, v] of Object.entries(saved.flags || {})) setFlag(k, v, false);

  // ---- building the panel ----
  const h = (tag, props = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v;
      else if (k in e && k !== 'list') e[k] = v;
      else e.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null) e.append(c);
    return e;
  };
  const btn = (label, fn, props = {}) => h('button', { type: 'button', onclick: fn, ...props }, label);
  const fmt = (v, step) => (step >= 1 ? String(Math.round(v)) : (+v).toFixed(step >= 0.1 ? 1 : 2));

  function slider(label, { min, max, step, get, set, reset, key }) {
    const range = h('input', { type: 'range', min, max, step, title: 'Double-click to reset' });
    const num = h('input', { class: 'num', type: 'text', inputMode: 'decimal', title: 'Click to type a value' });
    let drag = false;
    const refresh = () => {
      const v = get();
      if (!drag) range.value = v;
      if (document.activeElement !== num) num.value = fmt(v, step);
    };
    range.addEventListener('pointerdown', () => { drag = true; });
    range.addEventListener('pointerup', () => { drag = false; });
    range.addEventListener('input', () => { set(+range.value); refresh(); });
    range.addEventListener('change', () => { drag = false; });
    range.addEventListener('dblclick', () => { reset(); refresh(); });
    num.addEventListener('focus', () => num.select());
    const commit = () => { const v = parseFloat(num.value); if (Number.isFinite(v)) set(v); num.blur(); refresh(); };
    num.addEventListener('change', commit);
    num.addEventListener('keydown', (e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { num.blur(); refresh(); e.stopPropagation(); } });
    if (key) ui[key] = refresh;
    refresh();
    return { row: h('div', { class: 'row' }, h('label', { title: label }, label), range, num), refresh };
  }
  const setting = (key) => {
    const d = byKey[key];
    return slider(d.label, { min: d.min, max: d.max, step: d.step, key, get: () => d.obj[key], set: (v) => setValue(key, v), reset: () => setValue(key, d.dflt) }).row;
  };
  const check = (label, key, onChange) => {
    const box = h('input', { type: 'checkbox' });
    const f = FLAGS[key];
    ui[key] = () => { box.checked = f ? f.get() : !!onChange.get(); };
    box.addEventListener('change', () => { if (f) setFlag(key, box.checked); else onChange.set(box.checked); ui[key](); });
    ui[key]();
    return h('label', { class: 'check' }, box, label);
  };
  const section = (id, title, ...kids) => {
    const d = h('details', {}, h('summary', {}, title), h('div', { class: 'sec' }, ...kids));
    d.open = sections[id] ?? id === 'tornado';
    d.addEventListener('toggle', () => { sections[id] = d.open; persist(); });
    return d;
  };
  const msg = (el, text) => { el.textContent = text; clearTimeout(el._t); el._t = setTimeout(() => { el.textContent = ''; }, 3500); };

  // stats (always at the top)
  const stat = {};
  const statsEl = h('div', { class: 'stats', 'aria-live': 'off' });
  for (const [k, label] of [['fps', 'FPS'], ['size', 'Size'], ['wind', 'Wind'], ['destroyed', 'Destroyed'], ['bodies', 'Bodies'], ['debris', 'Debris'], ['draw', 'Draw'], ['pos', 'Position']]) {
    stat[k] = h('span');
    statsEl.append(h('b', {}, label), stat[k]);
  }

  // TORNADO
  const size = slider('Size (level)', {
    min: 0, max: G.MAX_LVL, step: 0.01, get: () => G.st.vis,
    set: (v) => G.setLevel(v), reset: () => G.setLevel(0),
  });
  const catBtns = G.CATS.map((c, i) => btn(c.name === 'DUST DEVIL' ? 'Dust Devil' : c.name, () => { G.setLevel(i); size.refresh(); }));
  const tornado = section('tornado', 'Tornado',
    size.row,
    h('div', { class: 'btns cats' }, catBtns),
    check('Lock size (no growing or shrinking)', 'lockSize'),
    setting('growth'), setting('speed'), setting('wind'), setting('pull'), setting('swirl'), setting('lift'),
    h('div', { class: 'note' }, 'Invincible: the game has no damage or fuel yet, so there is nothing to turn off.'),
  );

  // WORLD
  const worldMsg = h('div', { class: 'msg' });
  const spawnSel = h('select', { 'aria-label': 'Object to spawn' }, Object.entries(G.SPAWNABLE).map(([k, v]) => h('option', { value: k }, v)));
  let pending = null;   // { kind: 'spawn' | 'teleport', type }
  const pickOnMap = (p, text) => { pending = p; document.body.classList.add('dev-pick'); msg(worldMsg, text); };
  const cancelPick = () => { pending = null; document.body.classList.remove('dev-pick'); };
  const world = section('world', 'World',
    h('div', { class: 'btns' },
      btn('Reset environment', () => { G.resetEnvironment(); msg(worldMsg, 'Every object rebuilt.'); }, { title: 'Rebuild every barn, fence and object in the zone' }),
      btn('Reset everything', () => { G.resetAll(); size.refresh(); msg(worldMsg, 'World, tornado and counters reset.'); }),
      btn('Clear debris', () => { G.clearDebris(); msg(worldMsg, 'Debris cleared.'); }),
    ),
    h('div', { class: 'row', style: 'grid-template-columns:44px 1fr' }, h('label', {}, 'Spawn'), spawnSel),
    h('div', { class: 'btns' },
      btn('At tornado', () => { G.spawnAt(spawnSel.value, G.st.p.x, G.st.p.z); msg(worldMsg, 'Spawned at the tornado.'); }),
      btn('Click the map…', () => pickOnMap({ kind: 'spawn', type: spawnSel.value }, 'Click the ground to place it (Esc cancels).')),
    ),
    h('div', { class: 'btns' }, [['tractor', 'Tractor'], ['silo', 'Silo'], ['watertower', 'Water tower']].map(([type, label]) => btn(label, () => {
      // a little way in front of the tornado, where the camera is looking
      const d = 14 + (type === 'tractor' ? 0 : 4), fx = -Math.sin(G.camYaw), fz = -Math.cos(G.camYaw);
      G.spawnAt(type, G.st.p.x + fx * d, G.st.p.z + fz * d);
      msg(worldMsg, `${G.SPAWNABLE[type]} spawned ahead of the tornado.`);
    }, { title: 'Spawn one just ahead of the tornado' }))),
    h('div', { class: 'row', style: 'grid-template-columns:44px 1fr' }, h('label', {}, 'Zone'),
      h('select', { 'aria-label': 'Zone' }, h('option', {}, 'Zone 1: ' + G.ZONE.name))),
    h('div', { class: 'btns' }, [['north', 'North tile'], ['south', 'South tile'], ['mountains', 'Mountains'], ['beach', 'Beach']]
      .map(([k, label]) => btn(label, () => { G.teleport(...G.spots[k]); msg(worldMsg, `Teleported to the ${label.toLowerCase()}.`); }))),
    check('Show tile borders & edges', 'bounds'),
    setting('slopeWeaken'), setting('slopePush'), setting('waterWeaken'), setting('waterPush'),
    h('div', { class: 'btns' },
      btn('Nearest barn', () => { const c = G.nearestBarn(); if (c) G.teleport(c.x + 12, c.z); else msg(worldMsg, 'No barns left standing.'); }),
      btn('Click to teleport…', () => pickOnMap({ kind: 'teleport' }, 'Click the ground to teleport there (Esc cancels).')),
    ),
    worldMsg,
    h('div', { class: 'note' }, 'No time of day or weather in the game yet.'),
  );

  // DESTRUCTION & PHYSICS
  const destruction = section('destruction', 'Destruction & physics',
    setting('strength'), setting('cap'), setting('gravity'), setting('collapse'), setting('impactMult'), setting('liftMult'),
    check('Stress colours', 'stress'),
    check('Support connections', 'support'),
    check('Physics hitboxes', 'hitboxes'),
    check('Wind field arrows', 'arrows'),
    check('Show impact damage numbers', 'impactNums'),
    h('div', { class: 'note' }, 'F3 toggles stress colours + support together.'),
  );

  // TIME
  const pauseBtn = btn('Pause', () => setPaused(!TUNE.paused));
  const stepBtn = btn('Step 1 frame', () => G.step(), { disabled: true });
  function setPaused(v) {
    TUNE.paused = v;
    pauseBtn.textContent = v ? 'Resume' : 'Pause';
    pauseBtn.classList.toggle('on', v);
    stepBtn.disabled = !v;
  }
  const time = section('time', 'Time', h('div', { class: 'btns' }, pauseBtn, stepBtn), setting('timeScale'));

  // CAMERA: free flight with WASD, Q/E down/up, Shift faster, hold the right mouse button to look
  const fly = { yaw: 0, pitch: -0.3, look: false, lx: 0, ly: 0 };
  const freeCam = {
    get: () => TUNE.freeCam,
    set: (v) => {
      if (v) {
        const dir = G.camera.getWorldDirection(G.camera.position.clone());
        fly.yaw = Math.atan2(-dir.x, -dir.z);
        fly.pitch = Math.asin(Math.max(-1, Math.min(1, dir.y)));
      }
      TUNE.freeCam = v;
    },
  };
  G.hooks.freeCam = (dt, focus) => {
    const k = G.keys, cam = G.camera, sp = (k.has('ShiftLeft') || k.has('ShiftRight') ? 80 : 22) * dt;
    const cy = Math.cos(fly.yaw), sy = Math.sin(fly.yaw), cp = Math.cos(fly.pitch);
    const fx = -sy * cp, fy = Math.sin(fly.pitch), fz = -cy * cp;   // forward
    let mx = 0, my = 0, mz = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) { mx += fx; my += fy; mz += fz; }
    if (k.has('KeyS') || k.has('ArrowDown')) { mx -= fx; my -= fy; mz -= fz; }
    if (k.has('KeyD') || k.has('ArrowRight')) { mx += cy; mz -= sy; }
    if (k.has('KeyA') || k.has('ArrowLeft')) { mx -= cy; mz += sy; }
    if (k.has('KeyE')) my += 1;
    if (k.has('KeyQ')) my -= 1;
    cam.position.x += mx * sp; cam.position.y = Math.max(0.5, cam.position.y + my * sp); cam.position.z += mz * sp;
    cam.rotation.set(fly.pitch, fly.yaw, 0, 'YXZ');
    const d = Math.min(120, cam.position.y / Math.max(0.15, -fy) * cp);   // where the view meets the ground (for shadows)
    focus.set(cam.position.x - sy * d, 0, cam.position.z - cy * d);
  };
  addEventListener('pointerdown', (e) => { if (TUNE.freeCam && e.button === 2) { fly.look = true; fly.lx = e.clientX; fly.ly = e.clientY; } });
  addEventListener('pointermove', (e) => {
    if (!fly.look) return;
    if (!(e.buttons & 2)) { fly.look = false; return; }
    fly.yaw -= (e.clientX - fly.lx) * 0.005;
    fly.pitch = Math.max(-1.5, Math.min(1.5, fly.pitch - (e.clientY - fly.ly) * 0.005));
    fly.lx = e.clientX; fly.ly = e.clientY;
  });
  addEventListener('pointerup', (e) => { if (e.button === 2) fly.look = false; });
  const camera = section('camera', 'Camera',
    setting('zoom'),
    h('div', { class: 'btns' }, btn('Auto zoom', () => setValue('zoom', 0))),
    check('Free camera (WASD, Q/E, Shift, right-drag to look)', 'freeCam', freeCam),
    check('Camera shake', 'shake'),
    check('Pixel filter (16-bit look)', 'pixel'),
  );

  // TOOLS
  const toolMsg = h('div', { class: 'msg' });
  const area = h('textarea', { spellcheck: false, 'aria-label': 'Settings JSON' });
  const applyBtn = btn('Apply pasted settings', () => applyJSON(area.value));
  const areaBox = h('div', { class: 'sec', style: 'padding:0', hidden: true }, area, h('div', { class: 'btns' }, applyBtn, btn('Close', () => { areaBox.hidden = true; })));
  const settingsJSON = () => JSON.stringify({ ...values(), lockSize: TUNE.lockSize, shake: TUNE.shake, pixel: TUNE.pixel }, null, 2);
  function applyJSON(text) {
    let o;
    try { o = JSON.parse(text); } catch { msg(toolMsg, 'That isn’t valid JSON.'); return; }
    let n = 0;
    for (const [k, v] of Object.entries(o || {})) {
      if (byKey[k] && typeof v === 'number') { setValue(k, v); n++; }
      else if ((k === 'lockSize' || k === 'shake' || k === 'pixel') && typeof v === 'boolean') { setFlag(k, v); n++; }
    }
    msg(toolMsg, n ? `Applied ${n} settings.` : 'No known settings in that text.');
    if (n) areaBox.hidden = true;
  }
  let resetArmed = 0;
  const resetBtn = btn('Reset all dev settings', () => {
    if (Date.now() - resetArmed > 3000) { resetArmed = Date.now(); msg(toolMsg, 'Click again to reset every dev setting.'); return; }
    resetArmed = 0;
    for (const d of SET) setValue(d.key, d.dflt, false);
    for (const [k, f] of Object.entries(FLAGS)) setFlag(k, f.dflt, false);
    if (TUNE.freeCam) { freeCam.set(false); ui.freeCam(); }
    setPaused(false);
    try { localStorage.removeItem(STORE); } catch { /* ignore */ }
    persist();
    msg(toolMsg, 'Dev settings back to defaults.');
  });
  let shot = false;
  const tools = section('tools', 'Tools',
    h('div', { class: 'btns' },
      btn('Copy settings', async () => {
        const text = settingsJSON();
        try { await navigator.clipboard.writeText(text); msg(toolMsg, 'Settings copied as JSON.'); }
        catch { area.value = text; areaBox.hidden = false; area.select(); msg(toolMsg, 'Copy blocked here: select the text and copy it.'); }
      }),
      btn('Paste settings', async () => {
        try { const text = await navigator.clipboard.readText(); if (!text.trim()) throw 0; applyJSON(text); }
        catch { area.value = ''; areaBox.hidden = false; area.focus(); msg(toolMsg, 'Paste the JSON below, then Apply.'); }
      }),
      btn('Screenshot', () => { shot = true; }),
    ),
    areaBox,
    h('div', { class: 'btns' }, resetBtn),
    toolMsg,
  );

  // MODEL VIEWER: one model alone on a plain background; drag to turn it, wheel or pinch to zoom. Wireframe shows
  // its faces, normals show which way each face points (a line from its middle), back faces paints in red any
  // face seen from behind: through a gap, or one drawn inside-out.
  const viewer = modelViewer();
  const modelSel = h('select', { 'aria-label': 'Model' }, ...G.MODEL_LIST.map((m) => h('option', { value: m }, m)));
  const models = section('models', 'Model viewer',
    h('div', { class: 'btns' }, modelSel, btn('View', () => viewer.open(modelSel.value))),
    h('div', { class: 'note' }, 'Drag to turn, wheel to zoom. Check for gaps, clipping and red (inside-out) faces.'),
  );
  function modelViewer() {
    const THREE = G.THREE;
    let renderer = null, scene, cam, mesh, wire, back, norms, name = '', variant = 0, yaw = 0.7, pitch = 0.45, dist = 4, ctr = new THREE.Vector3(), running = false, drag = null;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const sel = h('select', { 'aria-label': 'Model' }, ...G.MODEL_LIST.map((m) => h('option', { value: m }, m)));
    const box = (label, fn) => { const i = h('input', { type: 'checkbox' }); i.addEventListener('change', () => fn(i.checked)); return [h('label', {}, i, label), i]; };
    const [wl, wi] = box('Wireframe', (v) => { if (wire) wire.visible = v; });
    const [nl, ni] = box('Normals', (v) => { if (norms) norms.visible = v; });
    const [bl, bi] = box('Back faces (red)', (v) => { if (back) back.visible = v; });
    const info = h('div', { class: 'info' });
    const canvas = h('canvas', {});
    const el = h('div', { class: 'mv', hidden: true }, canvas,
      h('div', { class: 'bar' }, sel, btn('◀', () => show(name, variant - 1), { title: 'Previous variation' }), btn('▶', () => show(name, variant + 1), { title: 'Next variation' }), wl, nl, bl, btn('Close', () => close())),
      info);
    sel.addEventListener('change', () => show(sel.value, 0));
    for (const ev of ['pointerdown', 'wheel', 'contextmenu', 'keydown']) el.addEventListener(ev, (e) => e.stopPropagation());
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      yaw -= (e.clientX - drag.x) * 0.01; pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - drag.y) * 0.01));
      drag = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); dist = Math.max(0.2, dist * Math.exp(e.deltaY * 0.0015)); }, { passive: false });
    function setup() {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
      renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xd9d3c6);
      scene.add(new THREE.HemisphereLight(0xdfe6f4, 0x8a7448, 1.5));
      const sun = new THREE.DirectionalLight(0xfff2d6, 2.3); sun.position.set(3, 5, 2); scene.add(sun);
      const grid = new THREE.GridHelper(10, 20, 0x8a8070, 0xb8b0a0); scene.add(grid);
      cam = new THREE.PerspectiveCamera(40, 1, 0.01, 200);
    }
    function show(n, v) {
      if (n !== name) { yaw = 0.7; pitch = 0.45; }   // a new model: start from the usual view
      name = n; variant = v; sel.value = n;
      for (const o of [mesh, wire, back, norms]) if (o) { scene.remove(o); o.geometry.dispose(); }
      let geo;
      try { geo = G.modelGeometry(n, v); } catch (e) { info.textContent = n + ': could not build (' + e.message + ')'; return; }
      mesh = new THREE.Mesh(geo, mat);
      wire = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x1a1428, wireframe: true }));
      back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff2020, side: THREE.BackSide }));
      const p = geo.attributes.position, pts = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3(), nn = new THREE.Vector3();
      geo.computeBoundingBox();
      const size = geo.boundingBox.getSize(new THREE.Vector3()), len = Math.max(size.x, size.y, size.z) * 0.04;
      for (let i = 0; i < p.count; i += 3) {   // each face's normal from its own corner order (the way it's really drawn)
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
        m.copy(a).add(b).add(c).multiplyScalar(1 / 3);
        nn.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
        pts.push(m.x, m.y, m.z, m.x + nn.x * len, m.y + nn.y * len, m.z + nn.z * len);
      }
      const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      norms = new THREE.LineSegments(ng, new THREE.LineBasicMaterial({ color: 0x1060ff }));
      wire.visible = wi.checked; back.visible = bi.checked; norms.visible = ni.checked;
      scene.add(back, mesh, wire, norms);
      geo.boundingBox.getCenter(ctr);
      dist = Math.max(size.x, size.y, size.z) * 1.9 + 0.3;
      info.textContent = `${n} · variation ${v} · ${p.count / 3} triangles · ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} m`;
    }
    function frame() {
      if (!running) return;
      requestAnimationFrame(frame);
      const w = canvas.clientWidth, hh = canvas.clientHeight;
      if (canvas.width !== Math.round(w * renderer.getPixelRatio())) { renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); }
      cam.position.set(ctr.x + Math.cos(pitch) * Math.sin(yaw) * dist, ctr.y + Math.sin(pitch) * dist, ctr.z + Math.cos(pitch) * Math.cos(yaw) * dist);
      cam.lookAt(ctr);
      renderer.render(scene, cam);
    }
    function close() { el.hidden = true; running = false; }
    return {
      el,
      open(n) { if (!renderer) setup(); el.hidden = false; show(n, 0); if (!running) { running = true; frame(); } },
      close, get open_() { return !el.hidden; }, show: (n, v) => show(n, v),
    };
  }

  // ---- the panel ----
  const style = h('style', {}, CSS);
  const closeBtn = btn('×', () => setOpen(false), { 'aria-label': 'Close dev menu', title: 'Close (P or Esc)' });
  const panel = h('div', { class: 'dev', role: 'dialog', 'aria-label': 'Dev menu', hidden: true },
    h('header', {}, 'DEV MENU', h('small', {}, 'P / Esc'), closeBtn),
    statsEl,
    h('div', { class: 'body' }, tornado, world, destruction, time, camera, models, tools),
  );
  document.head.append(style);
  document.body.append(panel, viewer.el);
  // clicks and wheel in the panel never reach the game (no steering, no flinging)
  for (const ev of ['pointerdown', 'wheel', 'contextmenu']) panel.addEventListener(ev, (e) => e.stopPropagation());

  function setOpen(v) {
    panel.hidden = !v;
    document.body.classList.toggle('dev-open', v);
    if (v) {
      if (document.pointerLockElement) document.exitPointerLock();   // free the mouse
      refreshAll();
      tick(true);
    } else {
      if (panel.contains(document.activeElement)) document.activeElement.blur();
      cancelPick();
      viewer.close();
    }
    persist();
  }
  const refreshAll = () => { for (const f of Object.values(ui)) f(); size.refresh(); };

  // P toggles, Esc closes (or cancels a map click); never while typing in a field
  addEventListener('keydown', (e) => {
    const typing = e.target instanceof Element && e.target.closest(TYPING);
    if (e.code === 'Escape') {
      if (pending) { cancelPick(); msg(worldMsg, 'Cancelled.'); return; }
      if (viewer.open_) { viewer.close(); return; }
      if (!panel.hidden) { setOpen(false); }
      return;
    }
    if (typing || e.code !== 'KeyP' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();   // P is the menu's, not the game's
    setOpen(panel.hidden);
  }, true);

  // a click on the map when spawning or teleporting there
  addEventListener('pointerdown', (e) => {
    if (!pending || e.target !== G.renderer.domElement || e.button !== 0) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const p = G.groundAt(e.clientX, e.clientY);
    if (!p) { msg(worldMsg, 'That’s sky — click the ground.'); return; }
    if (pending.kind === 'teleport') { G.teleport(p.x, p.z); msg(worldMsg, `Teleported to ${p.x.toFixed(0)}, ${p.z.toFixed(0)}.`); }
    else { G.spawnAt(pending.type, p.x, p.z); msg(worldMsg, `Spawned ${G.SPAWNABLE[pending.type].toLowerCase()}.`); }
    cancelPick();
  }, true);

  // ---- per frame: only while open (or for a screenshot) ----
  let frames = 0, acc = 0, cpu = 0, lastTick = 0, calls = 0, tris = 0;
  function tick(force) {
    const now = performance.now();
    if (!force && now - lastTick < 250) return;
    const sec = (now - lastTick) / 1000;
    lastTick = now;
    const st = G.st, s = D.stats(), c = G.counts(), l = st.vis;
    if (frames) {
      stat.fps.textContent = `${(frames / Math.max(sec, 1e-3)).toFixed(0)} fps · ${(acc / frames * 1000).toFixed(1)} ms frame · ${(cpu / frames).toFixed(1)} ms cpu`;
      frames = acc = cpu = 0;
    }
    const cat = G.CATS[Math.floor(Math.min(l, G.MAX_LVL))].name;
    stat.size.textContent = `${cat} · level ${l.toFixed(2)} · mass ${st.mass.toFixed(0)}${TUNE.lockSize ? ' · locked' : ''}`;
    stat.wind.textContent = `${Math.round(G.mph(l))} mph`;
    stat.destroyed.textContent = String(st.destroyed);
    stat.bodies.textContent = `${s.moving} moving · ${s.falling} about to fall`;
    stat.debris.textContent = `${s.resting} resting · ${c.fragments} fragments · ${s.attached} attached`;
    stat.draw.textContent = `${calls} calls · ${(tris / 1000).toFixed(0)}k triangles`;
    stat.pos.textContent = `${st.p.x.toFixed(1)}, ${st.p.z.toFixed(1)}${TUNE.paused ? ' · PAUSED' : ''}`;
    size.refresh();
    ui.freeCam?.();
    for (const k of ['stress', 'support']) ui[k]?.();   // F3 can change these
  }
  G.hooks.frame = (dt, ms) => {
    if (shot) { shot = false; screenshot(); }
    if (panel.hidden) return;
    frames++; acc += dt; cpu += ms;
    calls = G.renderer.info.render.calls; tris = G.renderer.info.render.triangles;
    tick(false);
  };
  // the game view (no HUD or menu), scaled up with hard pixels to the window size
  function screenshot() {
    const src = G.renderer.domElement, out = document.createElement('canvas');
    out.width = Math.round(innerWidth * devicePixelRatio);
    out.height = Math.round(innerHeight * devicePixelRatio);
    const g = out.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(src, 0, 0, out.width, out.height);
    out.toBlob((blob) => {
      if (!blob) { msg(toolMsg, 'Screenshot failed.'); return; }
      const a = document.createElement('a'), d = new Date(), p = (n) => String(n).padStart(2, '0');
      a.href = URL.createObjectURL(blob);
      a.download = `tornado-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.png`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      msg(toolMsg, 'Screenshot saved.');
    }, 'image/png');
  }

  if (saved.open) setOpen(true);
  window.__dev = { viewer, open: () => setOpen(true), close: () => setOpen(false), panel, values, flags, applyJSON, settingsJSON };
}
