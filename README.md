# tornado

A small 3D game in a 16-bit pixel style. You start as a skinny dust devil on the Great Plains and grow into a tornado by tearing things up.

- **Move:** WASD or arrow keys (on a phone, drag on the left side of the screen)
- **Turn camera:** Q / E (on a phone, drag on the right side)

Everything you destroy makes you a little bigger; big things count for more. Things too big for you just shake. Grow from Dust Devil through EF0 and EF1 (the most Zone 1 allows). The category, wind speed and progress to the next category are shown top left.

Barns and barbed-wire fences come apart piece by piece. The wind peels roof sheets and loose boards off first (even a dust devil can), then doors and roof panels, then the wall planks facing the storm; posts and beams need a real tornado. Take out enough of the frame and the rest of the barn collapses. Each piece you pull in grows you a little. Press **F3** to see each piece's stress (green to red) and what holds it up (yellow lines).

**Dev menu:** press **P** (Esc closes it) for a testing and tuning panel: set the tornado's size or category, lock it, change growth, speed and wind; rebuild the world, spawn things, teleport; tune piece strength, gravity, the debris cap and collapse delay; show stress, support, hitboxes and wind arrows; pause, step and slow time; zoom or fly a free camera; copy and paste the tuning values as JSON; take a screenshot. Settings are kept in the browser. To ship without it set `DEV_MENU = false` in `main.js`; `?dev=0` hides it and `?dev=1` forces it on.

Code: `main.js` (world, tornado, camera), `destruct.js` (destructible structures: wind stress, support, loose-piece physics, effects, sounds), `structures.js` (what a barn and a fence post are made of), `dev.js` (the dev menu, loaded only when enabled).

Open `index.html` through any static server (e.g. `python3 -m http.server`); it uses a vendored copy of three.js in `vendor/`.
