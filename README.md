# tornado

A small 3D game in a 16-bit pixel style. You start as a skinny dust devil on the Great Plains and grow into a tornado by tearing things up.

- **Move:** WASD or arrow keys (on a phone, drag on the left side of the screen)
- **Turn camera:** Q / E (on a phone, drag on the right side)

Everything you pull in makes you a little bigger; big things count for more. Nothing pops: things slide toward you, tip, lift off and spiral up the funnel before they count. Heavy things (tractors, mobile homes) are lifted whole only once you're big enough (about EF1); until then they rock, creep toward you and shed loose parts. Heavy things orbit lower and slower, and hurling one is slow, arcs high and hits hard. Grow from Dust Devil through EF0 and EF1 (the most Zone 1 allows). The category, wind speed and progress to the next category are shown top left.

Barns and barbed-wire fences come apart piece by piece. The wind peels roof sheets and loose boards off first (even a dust devil can), then doors and roof panels, then the wall planks facing the storm; posts and beams need a real tornado. Take out enough of the frame and the rest of the barn collapses. Silos (rings of metal panels) and water towers (four legs, braces, a tank) work the same way: lose a lower ring or a leg and the top topples over. Water towers only come apart in the wind while you're small (up to EF0). From EF1 the wind leaves a standing tower alone and carries it off whole into Hurl storage, though a throw can still knock it down at any size.

Anything you throw damages what it hits by its weight × speed: a tumbleweed does nothing, a fence post knocks a board loose, a flung tractor tears through a barn wall or takes out a water tower leg. Pieces knocked loose can hit other things too. Each piece you pull in grows you a little. Press **F3** to see each piece's stress (green to red) and what holds it up (yellow lines).

**Dev menu:** press **P** (Esc closes it) for a testing and tuning panel: set the tornado's size or category, lock it, change growth, speed and wind; rebuild the world, spawn things, teleport; tune piece strength, impact damage, lift thresholds, gravity, the debris cap and collapse delay; show stress, support, hitboxes, wind arrows and impact damage numbers; pause, step and slow time; zoom or fly a free camera; copy and paste the tuning values as JSON; take a screenshot. Settings are kept in the browser. To ship without it set `DEV_MENU = false` in `main.js`; `?dev=0` hides it and `?dev=1` forces it on.

Tuning values (lift thresholds, weights, orbit per weight class, impact damage, piece strengths and materials) are all in `config.js`.

Code: `main.js` (world, tornado, camera), `destruct.js` (destructible structures: wind stress, support, loose-piece physics, effects, sounds), `structures.js` (what a barn, fence post, silo and water tower are made of), `dev.js` (the dev menu, loaded only when enabled).

Open `index.html` through any static server (e.g. `python3 -m http.server`); it uses a vendored copy of three.js in `vendor/`.
