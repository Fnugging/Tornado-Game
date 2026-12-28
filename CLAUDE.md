# Tornado game: notes for Claude

## What it is
A katamari-style browser game in a 16-bit pixel look: you start as a dust devil on the Great Plains and grow toward
EF5 by tearing things up and pulling them into the funnel. Plain JavaScript modules with three.js (vendored in
`vendor/`), no build step. Live at https://fnugging.github.io/Tornado-Game/ (GitHub Pages, from `main`).

**Run it:** `python3 -m http.server` in the repo root, then open http://localhost:8000/. `?dev=1` forces the dev menu on.

## Where things live
- `main.js`: the game. Its sections are marked `// ---------- Name ----------`: Progression (size, categories,
  speeds), Renderer, map objects (each type's builder), Tornado, Pickups (drag, lift, orbit, growth), Input, HUD,
  Action bar (Fling, Hurl, Surge, Special), edges of the world, Update and Loop, Dev menu hooks, and the model
  viewer hooks.
- `config.js`: tuning in one place: lift thresholds, weights and weight classes, materials, impact damage, piece
  strengths, slope and water weakening.
- `destruct.js`: destructible structures: wind stress, support graph, collapse, loose-piece physics, impact
  damage, effects and sounds.
- `structures.js`: what each structure is made of (barn, farmhouses, silo, water tower, fences, dock, cabin…).
- `models.js`: hand-built shapes (tubes, hulls, animals, vehicle bodies).
- `people.js`: what the game's people share: the skeleton, the tools for sculpting a body and one-piece trousers (`trousers()`), walking and running.
  `roughneck.js`, `hayseed.js`, `trailertrash.js`, `bumpkin.js` and `miner.js`: the Raging Roughneck, Hysterical Hayseed, Trailer Trash, Backwoods Bumpkin and Malevolent Miner enemies, their shapes and moves (what they do is `moveGuard` in `main.js`).
- `semi.js`: the 18-wheelers' shaped parts: the red long-nosed truck and its polished tank, the blue wedge-nosed one, their fenders and wheels (`semi` in `main.js` puts them together).
- `stormchaser.js`: the Stormchaser, a van with a driver and a passenger filming from his window (where it drives is `updateChasers` and `moveChaser` in `main.js`).
  `drifter.js`: the Dusty Drifter, a friendly hitchhiker (`updateHitcher` and `moveDrifter` in `main.js`).
  `ranger.js`: the Lonely Lookout, a friendly ranger up on the fire lookout, on a skeleton of her own (`updateKeepers` and `moveRanger` in `main.js`).
- `biker.js`: the first of the biker gang, on the Roughneck's skeleton (`poseBiker()`: standing, walking, running). He and the other two stand talking where they are put, then run for their choppers and chase the storm when it comes near (`moveBiker` in `main.js`, numbers in `BIKERS`; `poseRider()` has him in the saddle and getting on). `PATCH` is the blank patch on his vest, whose design is still to be chosen. `biker2.js`: the second, stocky, with frizzy red hair, a red beard with a white streak and a denim vest over a leather jacket; he shares the first one's boots, fists, patch and moves (`GANG` in `main.js` lists them). `biker3.js`: the third, with a low ponytail, red aviators, a bushy beard like the Bumpkin's, a black leather vest over a pale yellow T-shirt, and a tattoo on each forearm.
- `choppers.js`: the gang's three motorcycles, on their stands: slim black (the first biker's), grey with full fenders (the third's), long oxblood (the second's) (`LOOKS`, whose `rider` says whose). `SEAT`, `GRIPS` and `PEGS` are where a rider goes; `readyToRide()` gives them upright with wheels that turn, for when they are ridden (`unpark`, `park` and `rideOn` in `main.js`).
- `sasquatch.js`: the Sasquatch, his shape and walk, on a long-armed skeleton of his own (`updateGiant` and `moveGiant` in `main.js`: rare visits to the mountain woods).
- `scarecrow.js`: the scarecrow, on his post (a special item, still) and as a straw man who stands, walks and runs (`poseScarecrow()`). Used from Special he is a decoy that draws enemies off for 8 seconds (`DECOY` in `main.js`).
- `gasart.js`: the gas station's one-piece parts: the running hare logo and its signs, the neon OPEN sign, window bars, drums, stained awning (`gasstation.js` puts them together).
- `motel.js`: the Green Dolphin Motel: the building, parking lot, vending machines, bench and parking stones, and where each goes (`LAYOUT`; `setOutSite()` in `main.js` puts them out), and its neon sign, a separate item. Its rooms' furniture is pieces of the building (`ROOM`), shut in until a wall goes, then real things.
- `diner.js`: Bob's Good Grub, the diner across from the gas station: the building, its sign and its parking lot (`LAYOUT`, put out by `setOutSite()` in `main.js`). `drivewayRoute()` joins the lot to the nearest road within 45 m, in the game and in the World Builder (`joinRoad()` in `motel.js`, which the motel's lot uses too, from the `gates` in its `LAYOUT`). Its sign letters are Fling items of their own (`LETTERS`).
- `lodge.js`: the lodge, a big log building with galleries and two stone chimneys, the gravel in front of it and its red lawn chairs (`LAYOUT`, put out by `setOutSite()` in `main.js`).
- `bikerbar.js`: The Greasy Gear, a biker bar of jagged stone under a terracotta mansard roof, with its awning, caged window, gothic sign and bar room, and its parking lot: a path to the door, and a way in that curves round to the front; near a road, one strip of road runs the whole way instead (`drivewayRoute`, `closeSpur`).
- `woodfence.js`: the old wood fence and its gate, drawn with the World Builder's Paint tools (a fence item with `look: 'wood'` or `'gate'`; `woodDefs()` in `main.js` places them).
- `chainfence.js`: the Chainlink Fence, the 9-foot Barbed Wire Fence and the Retractable Gate (fence items with `look: 'chainlink'`, `'barbedwire'` or `'slide'`; `steelDefs()` in `main.js` places them). The gate rolls on a track: `setGate(gate, true/false)` opens or shuts one of `gates`; nothing in the game calls it yet (what triggers it is still to be decided).
- `flagpole.js`: the flagpole, a stone pyramid holding a pole with a flag that ripples (`flyFlag()`); plain grey until its design is chosen.
- `crest.js`: the lookout's burning-tree crest, on the ranger's sleeve and the front of her tower.
- `cover.js`: what those enemies can't walk, see or throw through (buildings, trailers, trucks, trains), and their way round it.
- `explosives.js`: the miners' stack of TNT and its plunger, by each mine entrance. TNT thrown with Fling explodes (`TNT` in `config.js`, `explode()` in `main.js`).
- `portraits.js`: head-and-shoulders pictures of those enemies, taken from their models at load, for `meet()` in `main.js` (the first time you meet one).
- `touch.js`: phone and tablet controls (thumb stick, camera drag, pinch, tap to throw). Its layout is the `.touch` rules at the end of the styles in `index.html`; a mouse or key puts it all away.
- `sculpt.js`: what each World Builder terrain tool does to the ground (`world.js` digs with it, `editor.js` draws the tool pictures with it).
- `world.js`: map layout: tiles, ground height, mountains, sea, ground colours (a new zone is one more `TILES` entry).
  `roads.js` and `railway.js`: the highway and the railway.
- `openland.js`: valleys carved into the mountains in the World Builder, opened to the storm where they're gentle enough and join ground it can reach (`passable` in `main.js`).
- `tallgrass.js`: tall grass painted in the World Builder (`tallgrass` strokes), swaying, leaning round the storm and laid flat where it has passed (`TALL` at the top).
- `boats.js`: the blue lobster boat, the red trawler, the lobster trap; `BOATS` there says how each floats, ties up and what gear is on deck (`setBoat`, `tieUp`, `updateBoats` in `main.js`).
- `furrows.js`: furrowed fields, straight evenly spaced rows drawn point to point in the World Builder (a `furrow` item: `points`, `rows`); `FURROW` at the top.
- `funnel.js`: what the tornado looks like: the twisting funnel, wisps, dust round its foot and storm cloud, all shaders (`SWIRL` and `LAYERS` at the top). It only draws: size, path and lean come from `funnelR` and `axisAt` in `main.js`, whose sums it repeats, so change both together.
- `look.js`: the low-res render, 16-shade dither and lighting.
- `gauge.js`: the Composition window's ring chart and the looping tornado clip in its middle.
- `dev.js`: the dev menu (P). `modelviewer.js` + `registry.js`: the model viewer and its list of every model.
- `editor.js`: World Builder catalogue, placement, brushes and saved map edits. Undoing a brush stroke puts back only what it changed: whatever `stamp()` alters in `world.js` (or in the grass and water it calls) must first go through `keep()`.
- `map.js`: the map the game starts with, a World Builder save applied over the generated world at load. Its `changes`
  name built-in objects by the order they're generated in (`s12:barn`, `r5188:mountainrock`), so if you add, remove or
  reorder built-in objects or cliffs, check that those edits still land on the right things. To replace it, put a newer
  save after `export default`. The world without it: `SAVED_MAP = false` in `main.js`, or `?map=original` in the address.

## Asset rules
For models, animation, terrain and set dressing, follow [MODELS.md](MODELS.md).
Before building, pick the closest example in **Art direction and reference models** below.
Read its builder and placement code. Identify the features that make it recognisable at play distance.
Use those features to guide the new work, then run the **Review before handoff** checks.
Preserve the player's current layout and approved assets outside the requested change.

@MODELS.md

## Working rules
- Keep game balance values in the central config (`config.js`, or the tuning blocks at the top of `main.js`), not hard-coded.
- Don't break pickup, Fling, destruction, collapse or impact damage; test with the dev menu (P).
- Keep performance smooth (aim for 60 fps).
- Pull the latest `main` before starting work; make small, clear commits; don't rewrite parts someone else is
  working on without asking.
- When a new rule is agreed, add it to MODELS.md (asset rules) or CLAUDE.md (everything else) and commit it.
