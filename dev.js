import {createRoom} from './room.js';
import {createEditor} from './editor.js';
// ---------- Dev menu ----------
// Testing and tuning. P opens and closes it, Esc closes it. main.js only loads this file when
// the menu is enabled (DEV_MENU there, or ?dev=1 / ?dev=0), and hands it the game's own
// functions and tuning objects: nothing here copies game logic, it only turns the knobs.
// When the panel is closed it does no work each frame (apart from a screenshot you asked for).

const STORE = 'tornado-dev-v1';
const TYPING = 'input:not([type=range]):not([type=checkbox]), select, textarea';   // fields where keys are text

const CSS = `

.map-editor .water-choice{display:grid;gap:5px}
.map-editor .recent-water{display:flex;gap:4px}
.map-editor .recent-water button{flex:1;min-height:22px;border:1px solid #ffffff80}
.map-editor .paint-swatches{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;padding:5px}
.map-editor .paint-swatches button{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11px;min-width:0;padding:3px;background:radial-gradient(ellipse at center,#534d64,#2b2637);border:2px solid transparent;border-radius:6px}
.map-editor .paint-swatches button:hover,.map-editor .paint-swatches button[aria-pressed=true]{border-color:#ffdf83;color:#ffdf83;background:#494059}
.map-editor .shape-help{margin:0;padding:3px 8px 8px;color:#d3cbe1;line-height:1.45}
.map-editor .level-row{display:flex;align-items:center;gap:7px;color:#a1edd2}
.map-editor .level-row[hidden]{display:none}
.map-editor .brush-panel .level-row label{display:flex;align-items:center;gap:6px;flex:1}
.map-editor .brush-panel .level-row input[type=checkbox]{width:auto}
.map-editor .brush-panel .level-row input[type=number]{width:72px}
body.editing-map .paint-swatches canvas{display:block;position:static;width:100%;height:auto;aspect-ratio:300/184;pointer-events:none;border-radius:3px}
.dev .room-bar{flex:none;padding:8px 14px 0}
.dev .room-field{display:flex;align-items:center;gap:4px;padding:3px;background:#352f47;border:1px solid #65597e;border-radius:4px}
.dev .room-field:focus-within{border-color:#ffe27a}
.dev .room-name{flex:1;min-width:0;background:none;color:white;font:inherit;border:0;outline:0!important;padding:3px 6px}
.dev .room-field button{flex:none;min-height:26px;padding:0 10px}
.dev .room-status{color:#a1edd2;font-size:11px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body.editing-map > dialog.room-invite[open],dialog.room-invite[open]{display:block!important;background:#211d2d;color:#f6efff;padding:18px;border:1px solid #786a91;border-radius:9px;max-width:320px;font:14px/1.6 monospace}
dialog.room-invite::backdrop{background:#0b08167a}
.room-invite button{font:bold 13px monospace;border:none;border-radius:5px;padding:8px 18px;margin-right:8px;background:#ffdf83;cursor:pointer}
/* the game's inventory window and button sit bottom-right: move them clear of the open panel */
@media (min-width:1100px){body.dev-open .inv{right:calc(clamp(370px,34vw,460px) + 20px)}}   /* (the Composition window moves clear of the menu; its button stays with the others) */
.dev{position:fixed;top:8px;right:8px;box-sizing:border-box;width:clamp(370px,34vw,460px);max-width:calc(100vw - 16px);height:min(82vh,680px);z-index:30;display:flex;flex-direction:column;
  background:rgba(22,18,30,.95);color:#ece6f4;border:1px solid rgba(255,255,255,.18);border-radius:6px;
  font:12px/1.4 ui-monospace,Menlo,Consolas,monospace;-webkit-user-select:none;user-select:none;touch-action:auto;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.dev[hidden],.dev [hidden]{display:none!important}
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
.dev .row{display:grid;grid-template-columns:120px minmax(0,1fr) 60px;align-items:center;gap:6px}
.dev .row label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dev input[type=range]{width:100%;margin:0;accent-color:#ffe27a;height:18px}
.dev input.num{width:100%;box-sizing:border-box;background:transparent;border:1px solid transparent;border-radius:3px;color:#fff;font:inherit;text-align:right;padding:1px 3px;-moz-appearance:textfield}
.dev input.num::-webkit-inner-spin-button{display:none}
.dev input.num:hover{border-color:rgba(255,255,255,.25)}
.dev input.num:focus{border-color:#ffe27a;background:rgba(0,0,0,.35);outline:none}
.dev .btns{display:flex;flex-wrap:wrap;gap:4px}
.dev button,.dev select{font:inherit;color:#fff;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);border-radius:4px;padding:3px 7px;cursor:pointer}
.dev button{min-height:28px}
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
body.dev-pick canvas,body.editing-map canvas{cursor:crosshair}
body.editing-map > :not(canvas):not(.map-editor),.map-editor [hidden]{display:none!important}
.dev .map-primary{background:#ffdc71;color:#221a2a;font-weight:bold}
.dev .map-primary:hover{background:#ffe8a3}
.dev .map-launch{margin:7px 10px;min-height:30px}
.map-editor{background:#201c2bf5;font-size:12px}
.map-editor .sec{gap:9px;padding-top:10px}
.map-editor button{min-height:29px;flex:auto}
.map-editor header button{flex:none}
.map-editor header small{color:#a1edd2;opacity:1}
.map-editor input[type=search],.map-editor select{font:inherit;color:white;background:#352f47;padding:6px;border:1px solid #625776;border-radius:4px;min-width:0}
.map-editor .map-inspect{border:1px solid #625776;border-radius:5px;background:radial-gradient(ellipse at 50% 60%,#484259,#231f30);overflow:hidden}
.map-editor .variation-row{display:grid;grid-template-columns:32px minmax(0,1fr) 32px;align-items:center;padding:0 4px}
.map-editor .variation-row button.variation{font:26px/1 monospace;color:#ffdf83;padding:4px 0;min-height:46px}
.map-editor .map-inspect summary{padding:6px 8px;background:#352f47;color:#ffdf83;cursor:pointer}
.map-editor .map-inspect small{float:right;color:#c5bfd3}
.map-editor .map-inspect:not([open]) small{display:none}
body.editing-map .map-inspect canvas{position:static;width:100%;height:clamp(110px,21vh,185px);cursor:grab;touch-action:none;image-rendering:auto}
body.editing-map .map-inspect canvas:active{cursor:grabbing}
.map-editor .brush-panel{display:grid;gap:8px;border:1px solid #65597e;background:#302a40;padding:9px;border-radius:6px}
.map-editor .brush-panel label{display:grid;gap:4px;color:#a1edd2}
.map-editor .brush-panel input{width:100%;accent-color:#ffdf83}
.map-editor .map-shelf{background:#1d1929;border:1px solid #625776;border-radius:5px}
.map-editor .map-shelf summary{padding:7px 9px;cursor:pointer;color:#ffdf83;background:#352f47}
.map-shelf summary small{float:right;color:#a1edd2}
.map-editor .body>div:empty,.map-editor .note:empty,.map-coords:empty{display:none}
.map-editor .shelf-head{display:flex;justify-content:space-between;gap:10px;padding:7px 9px;color:#ffdf83;background:#352f47;font-weight:bold}
.map-editor .shelf-head small{color:#a1edd2;font-weight:normal;white-space:pre}
.map-editor .map-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:5px;padding:6px;}
.map-editor .body>.sec{display:flex;flex-direction:column;height:100%;box-sizing:border-box}
.map-editor .body>.sec>*{flex:none}
.map-editor .body>.sec>.prop-shelf[open]{flex:0 1 auto;min-height:min(185px,30vh);overflow-y:auto}
.map-editor .prop-shelf summary{position:sticky;top:0;z-index:1}
@media(min-width:1500px){
  .map-editor .paint-swatches{grid-template-columns:repeat(6,minmax(0,1fr))}
}
.map-grid strong{grid-column:1/-1;text-transform:uppercase;letter-spacing:.08em;color:#bfb4d3;font-size:10px;padding:4px 1px}
.map-editor .map-grid button{display:flex;flex-direction:column;align-items:center;min-width:0;padding:2px 2px 5px;background:radial-gradient(ellipse at 50% 45%,#50495e,#2f293d);border-color:#544d62}
.map-editor .map-grid button:hover,.map-editor .map-grid button[aria-pressed=true]{border-color:#ffdf83;color:#ffdf83;background:#494059}
.map-editor .map-grid button span{font-size:10px;line-height:1.15;overflow-wrap:anywhere}
body.editing-map .map-grid canvas{position:static;width:100%;height:auto;aspect-ratio:4/3;image-rendering:auto;pointer-events:none}
.map-editor .map-choice{display:grid;grid-template-columns:1fr auto;gap:5px}
.map-editor .map-info{color:#ffdf83;min-height:2.7em}
.map-editor .map-coords{white-space:pre;color:#a1edd2;font-size:11px}
.map-editor .map-fields{display:grid;gap:4px}
.map-editor{container-type:inline-size}
.map-edge{position:absolute;left:-3px;top:0;bottom:0;width:10px;cursor:ew-resize;touch-action:none}
.map-edge:hover,.map-edge:active{background:linear-gradient(90deg,transparent 3px,#ffdf83 3px,#ffdf83 5px,transparent 5px)}
.fine{display:block;min-width:0;cursor:ew-resize;touch-action:none}
.fine input{pointer-events:none;width:100%;display:block}
.map-editor .map-bottom{display:flex;padding:8px;gap:4px;border-top:1px solid #ffffff33}
.map-editor .note{opacity:.82;font-size:11px}
.map-editor input.num{border-color:#625776}
.map-editor .body{min-height:0;overflow:auto}
.dev.map-editor{width:clamp(410px,39vw,780px);bottom:8px;height:auto}
.map-editor .map-bottom{flex-direction:column;gap:7px;background:#201c2b}
.map-editor .map-bottom .btns{display:flex;gap:4px;flex-wrap:nowrap}
.map-editor .map-bottom button{padding:4px;font-size:11px}
.map-editor .map-bottom button.on{background:#ffdc71;color:#211b28}
.map-editor header{gap:5px}
.map-editor header small{flex:1}
.dev.map-editor header button{margin-left:0}
.dev .body{min-height:0;scrollbar-gutter:stable;scrollbar-color:#75668b #211d2d}
.dev .sec,.map-editor .brush-panel{grid-template-columns:minmax(0,1fr)}
.dev .msg:empty,.map-editor .map-coords:empty{display:none}
.dev .live{margin-left:auto;color:#a1edd2;font-weight:400;letter-spacing:0}
.dev header .live+button{margin-left:0;min-width:30px;font-size:16px}
.dev .body>details[open]>summary{background:#3b324d}
.dev .body>details>summary{padding:8px 10px}
.dev .body>details>summary:hover{background:#483d5a}
.dev-menu{font-size:13px;line-height:1.5;height:auto;max-height:calc(100vh - 16px)}   /* as tall as the page it shows (see fit) */
.dev-menu header{padding:10px 14px}
.dev-menu .map-launch{margin:10px 14px;min-height:40px}
.dev-menu .body{overflow-y:auto;padding:0;scrollbar-gutter:auto}
.dev-menu .dev-pages{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:5px;padding:0 14px 10px;border-bottom:1px solid #ffffff26}
.dev-menu .dev-pages button{grid-column:span 3}
.dev-menu .dev-pages button:nth-child(n+5){grid-column:span 4}   /* four, then three */
.dev-menu .dev-pages button{padding:2px;font-size:12px}
.dev-menu .dev-page h3{display:none}
.dev-menu .dev-page h4{margin:6px 0 0;padding-top:12px;border-top:1px solid #ffffff1f;color:#ffe27a;font-size:13px}
.dev-menu .dev-page h3+h4{margin-top:0;padding-top:0;border-top:0}
.dev-menu .dev-page .btns.cats{grid-auto-flow:row;grid-template-columns:2.4fr repeat(6,1fr);gap:4px}
.dev-menu .cats button{padding:2px;font-size:12px}
.dev-menu .sec{padding:12px 14px;gap:10px}
.dev-menu .stats{flex:none;grid-template-columns:auto minmax(0,1fr) auto minmax(0,1fr);padding:6px 14px;font-size:11px;line-height:1.4}
.dev-menu .stats span{grid-column:span 3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dev-menu .stats .half{grid-column:span 1}
.dev-menu .btns,.dev-menu .check{gap:8px}
/* a page's buttons share the full width evenly, so rows line up on both edges */
.dev-menu .dev-page .btns{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px}
.dev-menu .dev-page .btns.three{grid-auto-flow:row;grid-template-columns:repeat(3,minmax(0,1fr))}
.dev-menu .dev-page .btns button{padding:3px 4px}
.dev-menu button,.dev-menu select{min-height:35px}
.dev-menu .row,.dev-menu .check,.dev-menu input[type=range]{min-height:28px}
.dev-menu .row{grid-template-columns:min(148px,42%) minmax(0,1fr) 60px}
.dev-menu .row label{white-space:normal;overflow-wrap:anywhere}
.dev-menu input.num{padding:4px;border-color:#65597e}
.dev-menu .note{font-size:12px;opacity:.8}
@media(max-height:700px){
  .dev-menu .sec{gap:6px;padding:8px 12px}
  .dev-menu header{padding:5px 12px}
  .dev-menu .map-launch{margin:6px 12px}
  .dev-menu button,.dev-menu select{min-height:30px}
}
@media(max-height:800px){   /* short window: a denser top leaves the page more room */
  .dev-menu header{padding:2px 12px}
  .dev-menu .stats{padding:3px 12px;font-size:10px;line-height:1.25}
  .dev-menu .map-launch{margin:4px 12px;min-height:26px;padding:0}
  .dev-menu .dev-pages{gap:3px;padding:0 12px 4px}
  .dev .room-bar{padding:4px 12px 0}
  .dev-menu .dev-pages button{min-height:25px;font-size:11px}
}
@media(max-width:380px){
  .dev-menu .btns.cats{display:flex;flex-wrap:wrap}
  .dev-menu .dev-pages button{font-size:11px}
}
.map-editor .paint-swatches button[aria-pressed=true]{box-shadow:inset 0 0 0 1px #ffdf83}
.map-editor .map-info{min-height:1.4em}
.map-editor .map-bottom,.dev header,.dev .map-launch{flex-shrink:0}
@media(min-width:1100px){
  .map-editor .brush-panel>label{grid-template-columns:145px 1fr;align-items:center}
  .map-editor .water-choice{grid-template-columns:1fr 1fr auto;align-items:end}
  body.editing-map .paint-swatches canvas{max-height:52px;object-fit:cover}
}
@media(max-height:680px){
  .map-editor .map-bottom .note{display:none}
  body.editing-map .paint-swatches canvas{max-height:36px;object-fit:cover}
}
@media(max-width:420px){
  .dev header{flex-wrap:wrap}
  .dev .row{grid-template-columns:90px minmax(0,1fr) 48px}
  .map-editor .paint-swatches{grid-template-columns:repeat(3,minmax(0,1fr))}
  .map-editor .map-bottom .btns{flex-wrap:wrap}
}
.map-editor .brush-panel input[type=color]{width:100%;padding:0;height:26px}
.map-editor .map-grid:empty:after{content:'No matches';grid-column:1/-1}
.map-editor .map-bottom .note{line-height:1.5;color:#d3cbe1}
@container (max-width:380px){
  .map-editor header{flex-wrap:wrap}
  .map-editor .btns,.map-editor .map-bottom .btns{flex-wrap:wrap}
  .map-editor .row{grid-template-columns:76px minmax(0,1fr) 50px}
  .map-editor .brush-panel>label,.map-editor .water-choice{grid-template-columns:1fr}
  .map-editor .paint-swatches{grid-template-columns:repeat(3,minmax(0,1fr))}
}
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
    T('pixelNear', 'Pixel size, close in ×', 0.5, 2.5, 0.05, G.look().state, 0.5),
    T('pixelFar', 'Pixel size, zoomed out ×', 0.5, 2.5, 0.05, G.look().state, 1.1),
    T('ditherAmt', 'Dither strength', 0, 1, 0.05, G.look().state, 0.7),
  ];
  const byKey = Object.fromEntries(SET.map((d) => [d.key, d]));
  // on/off settings that are saved too
  const FLAGS = {
    lockSize: { get: () => TUNE.lockSize, set: (v) => { TUNE.lockSize = v; }, dflt: G.TUNE_DEFAULTS.lockSize },
    pixel: { get: () => TUNE.pixel, set: (v) => G.setPixel(v), dflt: G.TUNE_DEFAULTS.pixel },
    enhanced: { get: () => G.look().state.enhanced, set: (v) => G.setLook({ enhanced: v }), dflt: true },
    blueDither: { get: () => G.look().state.blue, set: (v) => G.setLook({ blue: v }), dflt: false },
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
    d.obj[key] = Math.min(d.max, Math.max(d.min, v));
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
  try { if (G.enabled) saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
  const MOVED = { time: 'world', debug: 'destruction', travel: 'navigation', camera: 'navigation' };   // pages that are now part of another
  let activePage = MOVED[saved.activePage] || saved.activePage || 'tornado';
  let saveTimer = 0;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE, JSON.stringify({ values: values(), flags: flags(), activePage, open: !panel.hidden })); } catch { /* private mode: just don't save */ }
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
    for(const event of ['pointerup','pointercancel','lostpointercapture'])
      range.addEventListener(event, () => { drag = false; });
    range.addEventListener('input', () => { set(+range.value); refresh(); });
    range.addEventListener('change', () => { drag = false; });
    range.addEventListener('dblclick', () => { reset(); refresh(); });
    num.addEventListener('focus', () => num.select());
    num.addEventListener('blur', () => {
      const value=Number(num.value);
      if(num.value.trim()&&Number.isFinite(value)&&num.value!==fmt(get(),step))set(Math.min(max,Math.max(min,value)));
      refresh();
    });
    num.addEventListener('keydown', e => {
      if(e.key!=='Enter'&&e.key!=='Escape')return;
      e.preventDefault();e.stopPropagation();
      if(e.key==='Escape')num.value='';
      num.blur();
    });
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
  // an on/off setting as a button that lights up
  const toggle = (label, key, title, f = FLAGS[key]) => {
    const b = btn(label, () => { if (FLAGS[key]) setFlag(key, !f.get()); else f.set(!f.get()); ui[key](); }, { title });
    ui[key] = () => { const on = !!f.get(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); };
    ui[key]();
    return b;
  };
  const section = (id, title, ...kids) => h('section',
    {class:'sec dev-page',id:'dev-'+id,'aria-label':title,hidden:true},
    h('h3',{},title),...kids);
  const sub = (title) => h('h4', {}, title);   // a heading inside a page
  const msg = (el, text) => { el.textContent = text; clearTimeout(el._t); el._t = setTimeout(() => { el.textContent = ''; }, 3500); };

  const live=h('span',{class:'live'});
  const stat = {};
  const statsEl = h('div', { class: 'stats', 'aria-live': 'off' });
  for (const [k, label] of [['fps', 'FPS'], ['size', 'Size'], ['wind', 'Wind'], ['destroyed', 'Destroyed'], ['bodies', 'Bodies'], ['debris', 'Debris'], ['draw', 'Draw'], ['pos', 'Position']]) {
    stat[k] = h('span', { class: k === 'wind' || k === 'destroyed' ? 'half' : '' });   // the two short ones share a line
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
  );

  // TIME (at the top of the World page)
  const pauseBtn = btn('Pause', () => setPaused(!TUNE.paused));
  const stepBtn = btn('Step 1 frame', () => G.step(), { disabled: true });
  function setPaused(v) {
    TUNE.paused = v;
    pauseBtn.textContent = v ? 'Resume' : 'Pause';
    pauseBtn.classList.toggle('on', v);
    stepBtn.disabled = !v;
  }
  const time = [sub('Time'), h('div', { class: 'btns' }, pauseBtn, stepBtn), setting('timeScale')];

  // WORLD
  const worldMsg = h('div', { class: 'msg' });
  const spawnSel = h('select', { 'aria-label': 'Object to spawn' }, Object.entries(G.SPAWNABLE).map(([k, v]) => h('option', { value: k }, v)));
  let pending = null;   // { kind: 'spawn' | 'teleport', type }
  const pickOnMap = (p, text) => { pending = p; document.body.classList.add('dev-pick'); msg(worldMsg, text); };
  const cancelPick = () => { pending = null; document.body.classList.remove('dev-pick'); };
  const world = section('world', 'World',
    time, sub('Objects & edges'),
    h('div', { class: 'btns' },
      btn('Reset world', () => { room.reset(false);G.resetEnvironment(); msg(worldMsg, 'Every object rebuilt.'); }, { title: 'Rebuild every barn, fence and object in the zone' }),
      btn('Reset all', () => { room.reset(true);G.resetAll(); size.refresh(); msg(worldMsg, 'World, tornado and counters reset.'); }),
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
    setting('slopeWeaken'), setting('slopePush'), setting('waterWeaken'), setting('waterPush'),
  );
  const travel=[sub('Travel'),   // the first half of the Navigation page
    h('div', { class: 'row', style: 'grid-template-columns:44px 1fr' }, h('label', {}, 'Zone'),
      h('select', { 'aria-label': 'Zone' }, h('option', {}, 'Zone 1: ' + G.ZONE.name))),
    h('div', { class: 'btns three' }, [['north', 'North tile'], ['south', 'South tile'], ['mountains', 'Mountains'], ['lookout', 'Fire lookout'], ['route90','Route 90'], ['beach', 'Beach']]
      .map(([k, label]) => btn(label, () => { G.teleport(...G.spots[k]); msg(worldMsg, `Teleported to the ${label.toLowerCase()}.`); }))),
    h('div', { class: 'btns' },
      btn('Click TP', () => pickOnMap({ kind: 'teleport' }, 'Click the ground to teleport there (Esc cancels).'), { title: 'Then click the ground to go there' }),
      toggle('Tile borders', 'bounds', 'Show the tile borders and map edges'),
    ),
  ];

  // DESTRUCTION & PHYSICS
  const destruction = section('destruction', 'Destruction & physics',
    setting('strength'), setting('cap'), setting('gravity'), setting('collapse'), setting('impactMult'), setting('liftMult'),
    sub('Debug'),
    check('Stress colours', 'stress'),
    check('Support connections', 'support'),
    check('Physics hitboxes', 'hitboxes'),
    check('Wind field arrows', 'arrows'),
    check('Show impact damage numbers', 'impactNums'),
    h('div', { class: 'note' }, 'F3 toggles stress colours + support together.'),
  );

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
      document.body.classList.toggle('flying', v);   // (on a phone its buttons take the ability bar's place: touch.js)
    },
  };
  const flyDir = () => { const c = Math.cos(fly.pitch); return [-Math.sin(fly.yaw) * c, Math.sin(fly.pitch), -Math.cos(fly.yaw) * c]; };
  const flyTurn = (dx, dy) => {
    fly.yaw -= dx * 0.005;
    fly.pitch = Math.max(-1.5, Math.min(1.5, fly.pitch - dy * 0.005));
  };
  G.hooks.flyLook = flyTurn;
  G.hooks.flyPush = (m) => { const [x, y, z] = flyDir(), p = G.camera.position; p.set(p.x + x * m, Math.max(0.5, p.y + y * m), p.z + z * m); };
  G.hooks.exitFly = () => { freeCam.set(false); ui.freeCam(); };
  G.hooks.freeCam = (dt, focus) => {
    const k = G.keys, cam = G.camera, sp = (k.has('ShiftLeft') || k.has('ShiftRight') || G.touch.fast ? 80 : 22) * dt;
    const cy = Math.cos(fly.yaw), sy = Math.sin(fly.yaw), cp = Math.cos(fly.pitch);
    const [fx, fy, fz] = flyDir();   // forward
    let mx = 0, my = 0, mz = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) { mx += fx; my += fy; mz += fz; }
    if (k.has('KeyS') || k.has('ArrowDown')) { mx -= fx; my -= fy; mz -= fz; }
    if (k.has('KeyD') || k.has('ArrowRight')) { mx += cy; mz -= sy; }
    if (k.has('KeyA') || k.has('ArrowLeft')) { mx -= cy; mz += sy; }
    if (k.has('KeyE')) my += 1;
    if (k.has('KeyQ')) my -= 1;
    const { x: tx, y: ty, rise } = G.touch;   // a thumb on the stick, and the Up and Down buttons
    mx += tx * cy - ty * fx; my += rise - ty * fy; mz += -tx * sy - ty * fz;
    cam.position.x += mx * sp; cam.position.y = Math.max(0.5, cam.position.y + my * sp); cam.position.z += mz * sp;
    cam.rotation.set(fly.pitch, fly.yaw, 0, 'YXZ');
    const d = Math.min(120, cam.position.y / Math.max(0.15, -fy) * cp);   // where the view meets the ground (for shadows)
    focus.set(cam.position.x - sy * d, 0, cam.position.z - cy * d);
  };
  addEventListener('pointerdown', (e) => { if (TUNE.freeCam && e.button === 2) { fly.look = true; fly.lx = e.clientX; fly.ly = e.clientY; } });
  addEventListener('pointermove', (e) => {
    if (!fly.look) return;
    if (!(e.buttons & 2)) { fly.look = false; return; }
    flyTurn(e.clientX - fly.lx, e.clientY - fly.ly);
    fly.lx = e.clientX; fly.ly = e.clientY;
  });
  addEventListener('pointerup', (e) => { if (e.button === 2) fly.look = false; });
  const navigation = section('navigation', 'Navigation',
    travel, sub('Camera'),
    setting('zoom'),
    h('div', { class: 'btns' }, toggle('Free camera', 'freeCam', 'WASD to fly, Q/E down and up, Shift faster, right-drag to look', { get: freeCam.get, set: (v) => { freeCam.set(v); if (v && document.body.classList.contains('touch')) setOpen(false); } }))   // (on a phone the menu would cover the view),
  );
  const graphics=section('graphics','Graphics',
    check('Pixel filter (16-bit look)', 'pixel'),
    check('Enhanced lighting (off = the original look)', 'enhanced'),
    check('Blue-noise dither (off = Bayer)', 'blueDither'),
    setting('pixelNear'),
    setting('pixelFar'),
    setting('ditherAmt'),
  );

  // TOOLS
  const toolMsg = h('div', { class: 'msg' });
  const area = h('textarea', { spellcheck: false, 'aria-label': 'Settings JSON' });
  const applyBtn = btn('Apply pasted settings', () => applyJSON(area.value));
  const areaBox = h('div', { class: 'sec', style: 'padding:0', hidden: true }, area, h('div', { class: 'btns' }, applyBtn, btn('Close', () => { areaBox.hidden = true; })));
  const settingsJSON = () => JSON.stringify({ ...values(), lockSize: TUNE.lockSize, pixel: TUNE.pixel, enhanced: G.look().state.enhanced, blueDither: G.look().state.blue }, null, 2);
  function applyJSON(text) {
    let o;
    try { o = JSON.parse(text); } catch { msg(toolMsg, 'That isn’t valid JSON.'); return; }
    let n = 0;
    for (const [k, v] of Object.entries(o || {})) {
      if (byKey[k] && typeof v === 'number') { setValue(k, v); n++; }
      else if (['lockSize', 'pixel', 'enhanced', 'blueDither'].includes(k) && typeof v === 'boolean') { setFlag(k, v); n++; }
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

  // MODEL VIEWER: a full-screen browser of every model (modelviewer.js), loaded the first time it's opened
  let viewer = null;
  const modelsMsg = h('div', { class: 'msg' });
  async function openViewer() {
    try {
      if (!viewer) viewer = (await import('./modelviewer.js')).createModelViewer(G);
      viewer.open();
    } catch (e) { msg(modelsMsg, 'Model viewer failed to load.'); console.warn(e); }
  }
  const models = section('models', 'Model viewer',
    h('div', { class: 'btns' }, btn('Open model viewer', openViewer)),
    h('div', { class: 'note' }, 'Every model by folder, with its variations, sizes and gameplay numbers. The game pauses while it’s open; Esc closes it.'),
    modelsMsg,
  );

  // ---- the panel ----
  const style = h('style', {}, CSS);
  const closeBtn = btn('×', () => setOpen(false), { 'aria-label': 'Close dev menu', title: 'Close (P or Esc)' });
  const editor=createEditor(G,{h,btn,slider,freeCam,setPaused,close:()=>setOpen(false)});
  const room=createRoom(G,editor,{h,btn,setOpen,setPaused});
  G.hooks.room=room;
  editor.launch.classList.add('map-launch');
  editor.launch.addEventListener('click',cancelPick);
  const pages=[
    ['Tornado',tornado],['World',world],['Navigation',navigation],['Physics',destruction],
    ['Graphics',graphics],['Models',models],['Tools',tools]
  ];
  const body=h('div',{class:'body'},pages.map(([,page])=>page));
  const switches=pages.map(([name,page])=>btn(name,()=>{
    cancelPick();
    worldMsg.textContent='';
    showPage(page.hidden?page:null);persist();   // the open page's own button folds it away
  },{'aria-controls':page.id}));
  // The panel grows with its page. When the window is too short for that, the page (not the stats or the
  // page buttons, which stay put) is scaled down until it fits, to half size at most.
  function fit(){
    if(!body.isConnected||panel.hidden)return;
    body.style.zoom=1;
    if(body.scrollHeight<=body.clientHeight+1)return;
    let lo=0.5,hi=1;
    for(let i=0;i<7;i++){   // text re-wraps as it shrinks, so search for the largest size that fits
      const z=(lo+hi)/2;body.style.zoom=z;
      if(body.scrollHeight<=body.clientHeight+1)lo=z;else hi=z;
    }
    body.style.zoom=lo;
  }
  addEventListener('resize',()=>{slide?.finish();fit();});
  body.addEventListener('click',()=>requestAnimationFrame(()=>{if(slide?.playState!=='running')resize();}));   // a click can add a message or open a box
  // Changes what the panel shows, then slides its bottom edge from the old height to the new one.
  let slide;
  function resize(change){
    const from=panel.offsetHeight;   // (mid-slide too, so quick clicks carry on from where it is)
    slide?.cancel();
    change?.();
    fit();
    const to=panel.offsetHeight;
    if(!from||!to||Math.abs(to-from)<2||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    body.style.overflowY='hidden';   // no scrollbar flashing by on the way
    const a=slide=panel.animate({height:[from+'px',to+'px']},{duration:260,easing:'cubic-bezier(.45,0,.2,1)'});
    a.onfinish=a.oncancel=()=>{if(slide===a||!slide)body.style.overflowY='';};
  }
  function showPage(current){
    resize(()=>swapPage(current));
  }
  function swapPage(current){
    activePage=current?current.id.slice(4):'none';
    pages.forEach(([,page],i)=>{
      page.hidden=page!==current;
      switches[i].classList.toggle('on',!page.hidden);
      switches[i].setAttribute('aria-pressed',String(!page.hidden));
    });
    if(current&&(current===world||current===navigation))current.append(worldMsg);
    body.scrollTop=0;
  }
  const panel = h('div', { class: 'dev dev-menu', role: 'dialog', 'aria-label': 'Dev menu', hidden: true },
    h('header', {}, 'DEV MENU', h('small', {}, 'P / Esc'), live, closeBtn),
    statsEl,   // always in view, above every button
    room.panel,
    editor.launch,
    h('nav',{class:'dev-pages','aria-label':'Dev menu sections'},switches),body,
  );
  showPage(activePage==='none'?null:pages.find(([,page])=>page.id==='dev-'+activePage)?.[1]||tornado);
  document.head.append(style);
  document.body.append(panel);
  // clicks and wheel in the panel never reach the game (no steering, no flinging)
  for (const ev of ['pointerdown', 'wheel', 'contextmenu']) panel.addEventListener(ev, (e) => e.stopPropagation());

  function setOpen(v) {
    if(!G.enabled)return;   // (?dev=0 or a release build: only the game's map is wanted from here)
    if(!v&&editor.active){   // leaving the World Builder (Play, Esc) comes back to this menu
      if(room.request(false))return;
      editor.leave();v=true;
    }
    panel.hidden = !v;
    document.body.classList.toggle('dev-open', v);
    if (v) {
      if (document.pointerLockElement) document.exitPointerLock();   // free the mouse
      refreshAll();
      tick(true);
      fit();
    } else {
      if (panel.contains(document.activeElement)) document.activeElement.blur();
      cancelPick();
      viewer?.close();
    }
    persist();
  }
  const refreshAll = () => { for (const f of Object.values(ui)) f(); size.refresh(); };

  // P toggles, Esc closes (or cancels a map click); never while typing in a field
  addEventListener('keydown', (e) => {
    const typing = e.target instanceof Element && e.target.closest(TYPING);
    if(room.prompting||viewer?.isOpen)return;
    if(e.code==='Escape'&&!panel.hidden){
      if(typing){
        if(e.target.matches('.num,select'))return;
        if(e.target.type==='search'&&e.target.value){e.target.value='';e.target.dispatchEvent(new Event('input'));}
        else{if(e.target.classList.contains('room-name'))e.target.value='';e.target.blur();}   // Esc backs out without hosting
        e.preventDefault();e.stopImmediatePropagation();return;
      }
      e.preventDefault();e.stopImmediatePropagation();
      if(e.repeat)return;
    }
    if (e.code === 'Escape') {
      if (pending) { cancelPick(); msg(worldMsg, 'Cancelled.'); return; }
      if (!panel.hidden) { setOpen(false); }
      return;
    }
    const isP = e.code === 'KeyP' || e.key === 'p' || e.key === 'P';   // by position or by letter (some browsers and layouts report only one)
    if (!G.enabled || typing || !isP || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();   // P is the menu's, not the game's
    setOpen(panel.hidden);
  }, true);

  // On phones and tablets (no P key): three quick two-finger taps toggle the menu. Counted each time a second
  // finger lands; the three must come within 0.6 s of each other.
  let taps = 0, lastTap = 0;
  addEventListener('touchstart', (e) => {
    if (e.touches.length !== 2 || viewer?.isOpen) return;
    const now = performance.now();
    taps = now - lastTap < 600 ? taps + 1 : 1;
    lastTap = now;
    if (taps < 3) return;
    taps = 0;
    setOpen(panel.hidden);
  }, { capture: true, passive: true });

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
    live.textContent=TUNE.paused?'Paused':'';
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
  let lastFrame = 0;
  G.hooks.frame = (dt, ms) => {
    if (shot) { shot = false; screenshot(); }
    if (panel.hidden) return;
    const seen = performance.now(); frames++; acc += Math.min(5, (seen - (lastFrame || seen)) / 1000); lastFrame = seen;   // (the game's own dt is capped)
    cpu += ms;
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

  if (G.gameMap) {
    try { editor.ship(G.gameMap); } catch (e) { console.error('the game map could not be applied', e); }
  }
  if (saved.open) setOpen(true);
  window.__dev = { get viewer() { return viewer; }, openViewer, open: () => setOpen(true), close: () => setOpen(false), panel, values, flags, applyJSON, settingsJSON };
}
