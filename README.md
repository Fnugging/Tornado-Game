# tornado

A small 3D game in a 16-bit pixel style. You start as a skinny dust devil on the Great Plains and grow into a tornado by tearing things up.

- **Move:** WASD or arrow keys (on a phone, drag on the left side of the screen)
- **Turn camera:** Q / E (on a phone, drag on the right side)

Everything you destroy makes you a little bigger; big things count for more. Things too big for you just shake. Grow from Dust Devil through EF0 and EF1 (the most Zone 1 allows). The category, wind speed and progress to the next category are shown top left.

Open `index.html` through any static server (e.g. `python3 -m http.server`); it uses a vendored copy of three.js in `vendor/`.
