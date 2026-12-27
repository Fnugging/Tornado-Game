// Phone and tablet controls. None of this shows or acts until a finger touches the screen, and a mouse or a key press
// puts it away again, so a computer never sees it.
//
//   left half of the screen    drag to move (the stick appears under the thumb, and goes when it lifts)
//   right half                 drag to turn the camera
//   two fingers                pinch to zoom
//   free camera (dev menu)   the same thumbs fly and look, a pinch goes forward or back, and Up, Down, Fast and Exit
//                              buttons take the ability bar's place
//   Fling, Hurl, Special       tap to arm, swipe up or down on the button to change the item; then tap the ground to throw
//
// Every finger is let go when the page loses it for any reason, so the stick can't be left on the screen.

const REACH = 52, DEAD = 0.14;           // the stick: pixels to full speed, and the share of that which does nothing
const TAP_MS = 260, TAP_MOVE = 12;       // a touch shorter and stiller than this is a tap
const SWIPE = 24;                        // pixels up or down a button to turn it to its next item
const UI = 'button,input,select,textarea,a,dialog,.inv,.zonemap,.dev,.map-editor,.actionbar,.flybar,.start';

export function createTouch({ canPlay, flying, exitFly, turn, zoom, tap, arm, reels, start }) {
  const stick = { x: 0, y: 0, rise: 0, fast: false },   // rise, fast: the free camera's buttons
     fingers = new Map(), root = document.body;
  const el = document.createElement('div');
  el.className = 'stick'; el.hidden = true; el.append(document.createElement('i'));
  root.append(el);
  // the free camera's buttons: hold Up or Down, tap Fast to switch it, tap Exit to go back to the storm
  const bar = document.createElement('div'), flyBtn = {};
  bar.className = 'flybar';
  for (const [id, name] of [['up', 'UP'], ['down', 'DOWN'], ['fast', 'FAST'], ['exit', 'EXIT']]) {
    const b = flyBtn[id] = document.createElement('button');
    b.type = 'button'; b.className = 'slot'; b.textContent = name;
    bar.append(b);
  }
  root.append(bar);
  const held = new Map();   // finger -> +1 or -1
  const lift = (id) => { if (id === undefined) held.clear(); else held.delete(id); stick.rise = Math.sign([...held.values()].reduce((a, b) => a + b, 0)); for (const [k, v] of [['up', 1], ['down', -1]]) flyBtn[k].classList.toggle('on', [...held.values()].includes(v)); };
  for (const [k, v] of [['up', 1], ['down', -1]]) {
    flyBtn[k].addEventListener('pointerdown', (e) => { flyBtn[k].setPointerCapture?.(e.pointerId); held.set(e.pointerId, v); lift(null); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) flyBtn[k].addEventListener(ev, (e) => lift(e.pointerId));
  }
  flyBtn.fast.addEventListener('click', () => { stick.fast = !stick.fast; flyBtn.fast.classList.toggle('on', stick.fast); });
  flyBtn.exit.addEventListener('click', () => { release(); exitFly(); });
  let pinch = 0;

  const use = (on) => {
    if (root.classList.contains('touch') === on) return;
    root.classList.toggle('touch', on);
    if (!on) release();
    dispatchEvent(new Event('resize'));
  };
  function drawStick(f) {
    el.hidden = !f;
    if (!f) { stick.x = stick.y = 0; return; }
    let dx = f.x - f.x0, dy = f.y - f.y0;
    const d = Math.hypot(dx, dy), k = d > REACH ? REACH / d : 1;
    dx *= k; dy *= k;
    el.style.left = f.x0 + 'px'; el.style.top = f.y0 + 'px';
    el.firstChild.style.transform = `translate(${dx}px,${dy}px)`;
    const push = Math.min(1, d / REACH), go = push < DEAD ? 0 : (push - DEAD) / (1 - DEAD);
    stick.x = d ? dx / (d * k) * go : 0; stick.y = d ? dy / (d * k) * go : 0;
  }
  const spread = () => { const [a, b] = [...fingers.values()].filter((f) => f.role === 'pinch'); return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  function drop(id) {
    const f = fingers.get(id);
    if (!f) return;
    fingers.delete(id);
    if (f.role === 'move') drawStick(null);
    if (f.role === 'pinch') { pinch = 0; for (const g of fingers.values()) if (g.role === 'pinch') g.role = 'done'; }   // (the finger left behind does nothing until it lifts)
    return f;
  }
  function release() { for (const id of [...fingers.keys()]) drop(id); drawStick(null); lift(); }

  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') use(true); else if (e.pointerType === 'mouse') use(false); }, true);
  addEventListener('keydown', () => use(false), true);

  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !canPlay() || e.target.closest?.(UI)) return;
    const f = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: performance.now(), still: true, role: '' };
    const others = [...fingers.values()], first = others.find((o) => o.role === 'look' || (o.role === 'move' && o.still && f.at - o.at < 250));
    // a second finger beside the camera one, or landing together with the first, is a pinch; a thumb on each side is move and look
    if (first && !others.some((o) => o.role === 'pinch') && (first.role === 'move' || f.x >= innerWidth / 2)) {
      if (first.role === 'move') drawStick(null);
      first.role = f.role = 'pinch'; first.still = f.still = false;
    } else if (f.x < innerWidth / 2 && !others.some((o) => o.role === 'move')) f.role = 'move';
    else if (!others.some((o) => o.role === 'look' || o.role === 'pinch')) f.role = 'look';
    else f.role = 'done';
    fingers.set(e.pointerId, f);
    if (f.role === 'pinch') pinch = spread();
  });
  addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (!canPlay()) { release(); return; }
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    f.x = e.clientX; f.y = e.clientY;
    if (Math.hypot(f.x - f.x0, f.y - f.y0) > TAP_MOVE) f.still = false;
    if (f.role === 'move') { if (!f.still || !el.hidden) drawStick(f); }
    else if (f.role === 'look') turn(dx, dy);
    else if (f.role === 'pinch') { const d = spread(); if (d > 20 && pinch > 20) zoom(pinch / d); pinch = d; }
  });
  addEventListener('pointerup', (e) => {
    const f = drop(e.pointerId);
    if (f && f.still && (f.role === 'move' || f.role === 'look') && performance.now() - f.at < TAP_MS && canPlay() && !flying()) tap(e.clientX, e.clientY);
  });
  addEventListener('pointercancel', (e) => drop(e.pointerId));
  addEventListener('touchend', (e) => { if (!e.touches.length) release(); }, { passive: true });   // no finger left on the glass (at once: later could drop a finger that has just come back)
  addEventListener('touchcancel', (e) => { if (!e.touches.length) release(); }, { passive: true });
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  addEventListener('orientationchange', release);
  for (const ev of ['gesturestart', 'gesturechange']) addEventListener(ev, (e) => e.preventDefault(), { passive: false });   // Safari's own page zoom

  // Fling, Hurl and Special: a tap arms, a swipe turns to the next kind of item
  for (const [id, R] of Object.entries(reels)) {
    let from = null, close = 0;
    R.btn.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault(); start();
      R.btn.setPointerCapture?.(e.pointerId);
      from = { id: e.pointerId, y: e.clientY, swiped: false };
    });
    R.btn.addEventListener('pointermove', (e) => {
      if (from?.id !== e.pointerId) return;
      const dy = e.clientY - from.y;
      if (Math.abs(dy) < SWIPE) return;
      if (!from.swiped) R.show();
      from.swiped = true; from.y = e.clientY;
      R.turn(-Math.sign(dy));   // the tiles follow the finger
    });
    const end = (e) => {
      if (from?.id !== e.pointerId) return;
      const { swiped } = from;
      from = null;
      if (swiped) { clearTimeout(close); close = setTimeout(R.close, 900); }
      else if (e.type === 'pointerup') arm(id);
    };
    R.btn.addEventListener('pointerup', end);
    R.btn.addEventListener('pointercancel', end);
  }
  return stick;
}
