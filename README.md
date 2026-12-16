# tornado

A small 3D game in a 16-bit pixel style. You start as a skinny dust devil on the Great Plains and grow into a tornado by tearing things up.

- **Move:** WASD or arrow keys (on a phone, drag on the left side of the screen)
- **Turn camera:** Q / E (on a phone, drag on the right side)

Everything you destroy makes you a little bigger; big things count for more. Things too big for you just shake.

Barns and barbed-wire fences come apart piece by piece. The wind peels roof sheets and loose boards off first (even a dust devil can), then doors and roof panels, then the wall planks facing the storm; posts and beams need a real tornado. Take out enough of the frame and the rest of the barn collapses. Each piece you pull in grows you a little. Press **F3** to see each piece's stress (green to red) and what holds it up (yellow lines).

Code: `main.js` (world, tornado, camera), `destruct.js` (destructible structures: wind stress, support, loose-piece physics, effects, sounds), `structures.js` (what a barn and a fence post are made of). Grow from Dust Devil through EF0 and EF1 (the most Zone 1 allows). The category, wind speed and progress to the next category are shown top left.

Open `index.html` through any static server (e.g. `python3 -m http.server`); it uses a vendored copy of three.js in `vendor/`.
