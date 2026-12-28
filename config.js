// ---------- Tuning: pickups, heavy things, impacts and piece strengths in one place ----------
// main.js reads PHYS (what the storm picks up and how things hit); destruct.js reads PIECES (what structures are made of).
// The dev menu (P) changes PHYS.impactMult and PHYS.liftMult while you play.

export const PHYS = {
  // Level at which each heavy thing is lifted whole (1 = EF0 begins, 2 = EF1, 3 = EF2).
  // Below it, it rocks on its springs, creeps toward the funnel and sheds loose bits, but stays on the ground.
  // Water towers: below this the wind strips them piece by piece; from it on, it carries them off whole (if still standing).
  lift: { rowboat: 1.0, lobsterboat: 2.0, trawler: 3.0, driftwood: 1.0, dumpster: 1.5, roughneck: 1.0, hayseed: 1.0, trailertrash: 1.0, bumpkin: 1.0, miner: 1.0, drifter: 1.0, ranger: 1.0, biker: 1.0, biker2: 1.0, biker3: 1.0, sasquatch: 2.0, scarecrow: 0, flagpole: 2.0, gaspump: 1.0, stormchaser: 2.0, pine: 1.2, boulder: 1.4, deadtree: 1.6, semi: 3, tractor: 2.0, junkcar: 2.0, cow: 1.0, pickup: 2.0, sedan: 2.0, chopper: 1.0, chopper2: 1.0, chopper3: 1.0, truck: 2.0, shack: 1.0, outhouse: 1.0, mobilehome: 2.0, watertower: 2.0, silo: 2.0, freightcar: 5.0, locomotive: 5.0 },   // (the train: EF4 and up)
  still: { semi: 1.0, gaspump: 1.0, lobsterboat: 1.0, trawler: 1.0, flagpole: 2.0 },   // below this level the storm doesn't budge these at all: no rocking, creeping or shedding
  sway: { semi: 0.016 },   // how far (radians, side to side) one of those rocks on its springs all the same, with a storm that small right over it
  liftMult: 1,   // scales every lift threshold above
  nudge: 1.5,    // metres a vehicle too heavy to lift can be dragged from where it stood (VEHICLES in main.js)

  // How heavy each thing is: sets its weight class (how it gets pulled in and swirls) and how hard it hits when thrown.
  weight: {
    roughneck: 2, hayseed: 2.4, trailertrash: 2.3, bumpkin: 2.3, miner: 2.4, drifter: 2.4, ranger: 2, biker: 2.4, biker2: 2.8, biker3: 2.3, chopper: 3.5, chopper2: 4, chopper3: 3.5, sasquatch: 6, scarecrow: 1.2,
    tumbleweed: 0.05, bone: 0.05, ribs: 0.12, fish: 0.1, lilypad: 0.03, cattail: 0.01, meat: 0.4, boot: 0.1, skull: 0.15, deerskull: 0.12, plank: 0.3, branch: 0.3, debris: 0.3, microwave: 0.4, camcorder: 0.3,
    coal: 0.6, grain: 0.9, crate: 0.8, tnt: 1.4, plunger: 0.4, wheel: 0.8, bike: 0.8, scrap: 0.8, cart: 1, tv: 1, post: 1.5, tire: 1.5, hay: 2, sofa: 2.5, bed: 3, armchair: 1.4, nightstand: 0.8, dresser: 3, roundtable: 1.2, woodchair: 0.7, painting: 0.3, greasebucket: 1.5, flagpole: 9, fridge: 3, trough: 3,
    gaspump: 3, icebox: 3, vending: 4, dumpster: 5, bench: 1.6, picnictable: 2.5, lawnchair: 0.8, parkstone: 2.2, letterB: 0.7, letterO: 0.7, letterApostrophe: 0.3, letterS: 0.7, letterG: 0.7, letterD: 0.7, letterR: 0.7, letterU: 0.7, engine: 4, deadtree: 4, cow: 5, outhouse: 7, driftwood: 1.5, buoy: 0.5, rowboat: 1.5, lobsterboat: 13, trawler: 24, lobstertrap: 0.7, orecart: 2.5, pine: 3, boulder: 5, log: 0.6, cinderblock: 1.2, junkcar: 10, pickup: 10, sedan: 10, stormchaser: 12, truck: 11, semi: 22, tractor: 12, freightcar: 16, mobilehome: 18, watertower: 20, locomotive: 24, silo: 25, barn: 30,
  },
  // What things are made of, for sparks, splinters and sounds when they hit (anything not listed is wood).
  metal: ['greasebucket', 'semi', 'tractor', 'junkcar', 'pickup', 'sedan', 'chopper', 'chopper2', 'chopper3', 'stormchaser', 'truck', 'mobilehome', 'silo', 'watertower', 'engine', 'bike', 'cart', 'fridge', 'microwave', 'tv', 'tire', 'orecart', 'buoy', 'scrap', 'derrick', 'windmill', 'pumpjack', 'locomotive', 'freightcar', 'gaspump', 'icebox', 'gascanopy', 'gassign', 'vending', 'dumpster', 'motelsign', 'letterB', 'letterO', 'letterApostrophe', 'letterS', 'letterG', 'letterD', 'letterR', 'letterU'],

  // Weight classes, lightest first (a thing belongs to the first class whose max it is under):
  //   drag   how fast it's dragged along the ground toward the funnel (1 = light and quick)
  //   tip    how far it tips over while dragged (radians)
  //   rise   seconds to climb from the ground to its orbit
  //   top    where it orbits, as a fraction of the funnel's height
  //   spin   how fast it goes round, relative to light things
  classes: [
    { name: 'light', max: 1, drag: 1, tip: 0.9, rise: [1, 1.8], top: [0.25, 0.9], spin: 1 },
    { name: 'medium', max: 5, drag: 0.55, tip: 0.6, rise: [1.6, 2.6], top: [0.15, 0.5], spin: 0.7 },
    { name: 'heavy', max: Infinity, drag: 0.22, tip: 0.35, rise: [2.6, 3.6], top: [0.06, 0.2], spin: 0.4 },
  ],
  catchTime: 0.8,   // seconds a thing orbits before it counts as collected (growth, pickup list, ammo)
  fadeTime: 0.4,    // when too many are swirling to draw, the oldest fade out over this long (they stay in the inventory)

  // Impacts: load = impactK x weight x speed x impactMult, against each piece's strength (str below).
  // A thrown tractor (12 x ~40 m/s) lands about 14: it knocks out barn posts. A fence post (1.5 x 80) about 3.6:
  // shingles, doors and trim. A tumbleweed about 0.1: nothing.
  impactK: 0.03,
  impactMult: 1,
  near: 2.2,        // pieces up to this many contact radii away still take...
  nearShare: 0.3,   // ...this share of the load
  // Chain reactions: knocked-off or falling pieces faster than `speed` hit other structures (at most `budget` checks a
  // frame). Their load is multiplied by `mult`: a piece of a falling silo comes down with the rest of it behind it.
  chain: { speed: 9, budget: 30, mult: 10 },
  heavyShot: { speed: 34, gravity: 18, min: 5 },   // things at least `min` heavy are hurled on an arc, not shot straight
};

// Structure pieces: str = wind load (about (mph/25)^2 at the funnel's edge) or impact load it takes to tear off.
// dens: mass per m^3; face: how it catches wind; snd: sound; mat: wood / metal / concrete / glass / hay (effects);
// role: when it drops in a collapse.
export const PIECES = {
  // foundations: stay put
  base:      { str: Infinity, dens: 2.4, mat: 'concrete', snd: 'concrete' },
  footing:   { str: Infinity, dens: 2.4, mat: 'concrete', snd: 'concrete' },
  // barns
  shingle:   { str: 0.22, face: 'roof', snd: 'metal', mat: 'metal', role: 'roof', holds: 1 },   // a metal barn's roof sheets (holds: below this level, 1 = EF0, no wind or throw takes them off; the ridge cap over them too)
  cap:       { str: 1.2, dens: 2, face: 'roof', snd: 'metal', mat: 'metal', role: 'roof' },
  loose:     { str: 0.2 },
  door:      { str: 2.4, face: 'wall' },
  trim:      { str: 2.0, face: 'wall', role: 'small' },
  glass:     { str: 2.6, dens: 1.5, face: 'wall', snd: 'glass', mat: 'glass', role: 'small' },
  panel:     { str: 4.5, face: 'roof', role: 'roof' },
  gable:     { str: 6, face: 'wall', role: 'wall' },
  plank:     { str: 7, face: 'wall', role: 'wall' },
  rafter:    { str: 7, role: 'roof' },
  ridge:     { str: 8, role: 'roof' },
  brace:     { str: 8, role: 'frame' },
  beam:      { str: 9, role: 'frame' },
  dpost:     { str: 9, role: 'frame' },
  post:      { str: 11, role: 'frame' },
  hay:       { str: 5, dens: 0.4, snd: 'hay', mat: 'hay' },
  // farmhouses: clapboard siding (its weight counts the sheathing behind it) and asphalt shingles
  furniture: { str: 3, dens: 0.35, role: 'small' },   // a room's furniture: nothing reaches it until the room is broken open (shutIn() in destruct.js)
  siding:    { str: 7, dens: 2.5, face: 'wall', role: 'wall' },
  shake:     { str: 0.5, dens: 0.4, face: 'roof', role: 'roof' },
  roofing:   { str: 2.2, dens: 0.77, face: 'roof', role: 'roof', loose: 0.12, looseStr: 0.2 },   // a segment of house, barn or cabin roof: sheathing boards and the shingles on them, one piece (loose: the share of them with rusted nails, that a dust devil can pull off, and their strength)
  crate:     { str: 3.5, dens: 0.6 },
  barrow:    { str: 3, dens: 1.2, snd: 'metal', mat: 'metal' },
  // fences
  fpost:     { str: 0.3 },
  fcap:      { str: 0.3, role: 'small' },
  wire:      { str: 0.35, dens: 3, snd: 'wire', mat: 'metal', role: 'small' },
  // steel fences and the retractable gate (chainfence.js): a dust devil only rattles them
  steelpost: { str: 0.5, dens: 2.5, snd: 'metal', mat: 'metal', holds: 1 },
  steelbar:  { str: 0.45, dens: 2.5, snd: 'metal', mat: 'metal', role: 'small', holds: 1 },
  chainmesh: { str: 0.45, dens: 50, snd: 'wire', mat: 'metal', role: 'small', holds: 1 },
  // grain silos: sheet-metal rings on a concrete pad
  sheet:     { str: 6, dens: 0.8, face: 'wall', snd: 'metal', mat: 'metal', role: 'wall' },
  rib:       { str: 4, dens: 3, snd: 'metal', mat: 'metal', role: 'small' },
  roofsheet: { str: 1.4, face: 'roof', snd: 'metal', mat: 'metal', role: 'roof' },
  vent:      { str: 1, snd: 'metal', mat: 'metal', role: 'small' },
  rail:      { str: 2.5, dens: 3, snd: 'metal', mat: 'metal', role: 'small' },
  rung:      { str: 1.2, dens: 3, snd: 'metal', mat: 'metal', role: 'small' },
  // water towers: wooden legs and braces, a deck, a riveted tank
  leg:       { str: 12, role: 'frame' },
  tbrace:    { str: 10, role: 'frame' },
  deck:      { str: 9, role: 'frame' },
  tank:      { str: 7, dens: 1.2, face: 'wall', snd: 'metal', mat: 'metal', role: 'frame' },
  band:      { str: 3, dens: 3, snd: 'metal', mat: 'metal', role: 'small' },
  // bits shaken off vehicles (exhausts, fenders, steering wheels, doors)
  vpart:     { str: 1, dens: 2, snd: 'metal', mat: 'metal' },
};

// Barns and farmhouses against something hurled at them: it knocks off the boards nearest to where it hits (`boards` for each point
// of load, up to `most`; as many again of trim, glass and other bits), and the rest, frame and all, is only weakened: it takes
// `share` of the load, those hits add up, and no one hit does more than `limit` of what it takes to break a piece.
// own: a building with numbers of its own. The motel is masonry: a hurled tractor chips a few pieces off and weakens the rest a little.
export const STURDY = { names: ['barn', 'farmhouse', 'motel', 'bikerbar'], boards: 1, most: 20, share: 0.4, limit: 0.3, own: { motel: { boards: 0.6, most: 9, share: 0.15, limit: 0.12 }, bikerbar: { boards: 0.6, most: 9, share: 0.15, limit: 0.12 } } };

// Farmhouses, and barns with a wooden roof: the most planks one gives as it comes apart, and how many boards' worth of
// them a segment of its roof counts for (at 3, a bit over half the planks come off the roof). cabinRoof: the planks a log
// cabin's roof gives, on top of the logs from its walls.
export const HOUSE = { planks: 24, roofShare: 3, cabinRoof: 8 };
// To a storm below this level (1 = EF0) every board and roof segment that comes off one of these gives a plank (a log, from a cabin's walls), not just its share
// of the building's planks. Those past the building's usual number can be flung but don't grow the storm.
export const PLANK_EACH = { below: 1, names: ['barn', 'farmhouse', 'cabin'] };

// How much of a building the wind alone can strip (not fences, and not what's flung, hurled or blown up: that breaks things at any size).
// devil: the most pieces a dust devil ever takes off one building. swoop: from EF0 on, the share of its boards, roof and trim that can
// go each time the storm comes over it (it has to leave and come back for more). frameFrom: below this level (4 = EF3) the frame stands.
// tin: a tin barn roof keeps this share of its sheets, scattered over it, however often a storm below that level (2 = EF1) goes through.
export const WIND_STRIP = { devil: 5, swoop: [0.25, 0.5, 1], frameFrom: 4, tin: { keep: 0.4, below: 2 } };

// Dust as a structure comes down, by its name (`other`: all the rest). cloud: how many big puffs burst out when a large part
// of it gives way (it was 34; none now, so you can see it come apart); piece: the size of the small puffs where each piece breaks off or lands (1 = full size).
export const COLLAPSE_DUST = {
  fence: { cloud: 0, piece: 1 },
  other: { cloud: 0, piece: 0.6 }
};

// An oil derrick comes apart from the top down. A storm below this level (2 = EF1) leaves at least this share of it standing, however often it goes over.
export const RIG_STRIP = { keep: 0.5, below: 2 };

// ---------- The edges of the world (world.js has where they are) ----------
// In the foothills (north and west) and out in the sea (south) the storm weakens: thinner, slower, wobbly, its wind
// softer; it comes back on the plains. `weaken`: how much (0 = not at all); `push`: how hard the slope or the
// headwind off the sea shoves it back. It can never cross the mountains or go out to deep water.
export const EDGES = {
  slope: { weaken: 1, push: 1 },
  water: { weaken: 1, push: 1 },
};

// Over a pond the storm moves at this much of its speed, until its foot is off the water.
export const POND_SPEED = 0.8;

// ---------- Enemies ----------
// The Raging Roughneck (roughneck.js; moveGuard in main.js). Metres, seconds and metres a second.
export const ROUGHNECK = {
  damage: 0.04,     // a wrench that hits takes this share of the current level's growth
  alert: 36,        // the storm this close to his derrick (measured from the edge of its pull) sets him off
  range: 32,        // ...and he throws once it's this close to him
  call: 2,          // the nearest to the storm shouts, and others within this many ground squares join in
  speech: 4,        // seconds his speech bubble stays up
  again: 10,        // the storm back within this many seconds of leaving: any who had turned for home go straight after it again
  crowd: 60,        // derricks this close together count as one place: one man shouts for all of their crews
  chase: 6,         // ground squares they follow the storm from their round before turning back
  stand: 8,         // they stop this far from the edge of its pull, and throw from there
  apart: 2.6,       // between men standing side by side to throw
  pause: 1.1,       // between one throw and the next (the throw itself takes 1.2 s)
  speed: 24,        // how fast a wrench flies
  gravity: 14,
  walk: 1.25, run: 4.4, jog: 2.8,   // (jog: going back)
  drawn: 190,       // past this far from the camera he isn't animated
};
// The Hysterical Hayseed (hayseed.js): the same, but slower on his feet, so he throws from further off.
export const HAYSEED = {
  damage: 0.04,
  alert: 36,        // the same as the Roughneck's
  range: 38,        // his pitchfork carries further than a wrench
  call: 0,          // (he works alone)
  again: Infinity,   // (seconds) he goes on to his next line however long the storm was away
  chase: 8,         // ground squares he follows the storm from his yard
  stand: 13,        // and he keeps further back from it
  apart: 2.6,
  pause: 1.2,
  speed: 27,        // how fast a pitchfork flies
  gravity: 14,
  walk: 1.1, run: 3.8, jog: 2.5,
  drawn: 190,
};

// Trailer Trash (trailertrash.js): beer cans from a distance, and when the storm comes close, a cloud of gas that slows it down.
export const TRAILERTRASH = {
  damage: 0.04, alert: 36, range: 32, call: 2, speech: 4, again: 10, chase: 6, stand: 13, apart: 2.6, pause: 1.1, speed: 24, gravity: 14,
  walk: 1.1, run: 3.9, jog: 2.5, drawn: 190,
  // the belch: `near` how close the storm must be (metres; two ground squares), `again` seconds before he has another in him, the cloud's
  // speed, how fast it slows, how wide it spreads and how long it hangs; then what it leaves of the storm's speed, and for how many seconds
  // from the moment it's hit, in the cloud or out of it
  gas: { near: 8, again: 8, speed: 11, drag: 1.1, size: 3.2, lasts: 3.5, slow: 0.5, hold: 5 },
};

// The Backwoods Bumpkin (bumpkin.js): a shotgun. The buckshot spreads as it flies, so it catches the storm over a wider stretch than anything thrown.
export const BUMPKIN = {
  damage: 0.04, alert: 36, range: 34, call: 2, speech: 4, again: 10, chase: 6, stand: 13, apart: 2.6, pause: 1.6, walk: 1.1, run: 3.9, jog: 2.5, drawn: 190,
  // speed it flies, how far it carries, how wide the pattern is leaving the barrels and how much wider per metre (both are half its width), and how many pellets
  shot: { speed: 42, reach: 46, wide: .5, grow: .075, pellets: 14 },
  woods: 22,        // how far from his cabin his walk takes him
};

// The Malevolent Miner (miner.js): a pickaxe. Heavy boots, so he's a little slower than a Roughneck; beat: metres he walks each way across the front of his mine.
export const MINER = {
  damage: 0.04, alert: 36, range: 32, call: 3, speech: 4, again: 10, chase: 6, stand: 9, apart: 2.6, pause: 1.2, speed: 24, gravity: 14,
  walk: 1.15, run: 4.1, jog: 2.6, drawn: 190, beat: 9,
};

// The Dusty Drifter (drifter.js), no enemy: he walks the highway's shoulder from the tunnel to the east edge, stopping before the gas station
// to thumb a lift. walk: metres a second; stop: how far short of the station's middle he stands, and for how many seconds; near: metres
// from the storm's edge at which he stops and asks it for one; stands: seconds he stops for it before walking on; portrait: ground squares from it at which you're shown his portrait; again: seconds it must have been gone before he asks again; next: seconds
// after he's walked off the map before he's back at the tunnel, and back: after the storm has had him, or something's hit him.
export const DRIFTER = { walk: 1.7, stop: [30, 90], near: 24, portrait: 5, stands: 5, again: 10, next: 20, back: 300, drawn: 190 };

// The Sasquatch (sasquatch.js), no enemy, and rare: he turns up in the mountain woods, one place at a time, and is gone again. haunts: how many places he has, at most; apart: metres between
// them; depth: how far into the hills they are at least, and trees: pines round each (within 16 m); steep: the steepest ground he'll walk. first, away: seconds before he first shows up, and
// between visits; stay: seconds he stays; back: seconds before the next visit after the storm has had him. nearby: the chance he picks a place within `local` metres of the storm, if there is one.
// walk: metres a second; roam: metres from the middle of the place he strolls; pause: seconds he stops between strolls. near: metres from the storm's edge at which he notices it; stares: seconds
// he looks at it; stride, slip: how fast he makes off, and for how many seconds before he's vanished. hidden: metres from the camera beyond which he can come and go without being seen to.
export const SASQUATCH = { haunts: 14, apart: 60, depth: 14, trees: 6, steep: .62, first: [45, 120], away: [60, 180], stay: [50, 110], back: 420, nearby: .6, local: 200,
  walk: 1.5, roam: 13, pause: [3, 9], near: 26, stares: 1.6, stride: 4.2, slip: 6, hidden: 130, portrait: 6, drawn: 190 };

// The Lonely Lookout (ranger.js), no enemy: she lives up on a fire lookout's deck, strolling round it, stopping to look about, and watching the storm through her
// binoculars. walk: metres a second; pause: seconds between strolls, least and most; watch: metres from the storm at which she keeps her binoculars on it; portrait: ground
// squares from it at which you're shown her portrait; reach: the storm level that can take her off the deck (1 = EF0; on the ground it's PHYS.lift.ranger); back: seconds before
// she's up there again after the storm has had her or she's been hit, if the lookout still stands.
export const RANGER = { walk: 1, pause: [5, 14], watch: 170, portrait: 5, reach: 2, back: 300, drawn: 190 };

// The Stormchasers (stormchaser.js), who do no harm: a van that comes onto the map once the storm is an EF0, from the tunnel or the east edge, drives
// up the highway till it's near, then leaves the road and follows the storm to film it. first: seconds after the storm reaches EF0 before it comes,
// and back: seconds after it's lost before another does; road, field: top speed on and off the road, metres a second; leave: metres from the storm at
// which it leaves the road; film: metres from the storm's edge it films from, and slack: how far off that it lets itself get before it moves again; portrait: ground squares from the storm at which you're shown their portrait.
// They flee when the storm heads at them (within `aim` radians of straight at them, for `sure` seconds) from nearer than `scare` metres, or is simply too
// `close`; they go back to following once it has turned away (more than `off` radians) or stopped for `calm` seconds. flight: their top speed as they flee.
// shoot: metres from the storm's edge within which what they film counts as footage.
export const STORMCHASER = { first: 4, back: 120, road: 28, field: 20, leave: 130, film: 40, slack: 9, portrait: 12, scare: 85, close: 16, aim: .6, off: 1.1, sure: .15, calm: 1, flight: 22, shoot: 60, drawn: 110 };

// The biker gang (biker.js, choppers.js): they stand about talking till the storm is within `near` metres (from its edge), run for their choppers and
// chase it. talk: how near each other they must be put to talk; bike: how far off a chopper can be for one of them to take it; late: seconds between the first of them moving and the last;
// run, walk: metres a second on foot; mount: seconds to get on; speed: their top speed; ring: metres from the storm's edge each rides at;
// orbit: how fast they ride round it when it's standing still; lose: metres from its edge at which, after `calm` seconds, they give up and ride home; drawn: how near the camera must be to see them move.
export const BIKERS = { near: 55, talk: 5, bike: 30, late: .7, run: 5.2, walk: 1.4, mount: 1.1, speed: 27, ring: [9, 13, 17], orbit: 11, lose: 120, calm: 4, drawn: 110 };

// Any of them. hits: direct hits from light things thrown (Fling or Discharge) that knock him out; one heavy enough (about a bed), TNT or a Hurl does it at once.
// back: seconds, once knocked out, until he's back at his post, as long as what he guards hasn't been wrecked.
export const KNOCKED_OUT = { hits: 5, back: 300 };
// One hit by something thrown goes for the storm at once, whether he'd noticed it or not, and so do those near him who'd come when he called.
// lasts: seconds he stays angry after the last hit; chase: ground squares further than usual he'll follow the storm meanwhile.
export const ANGERED = { lasts: 15, chase: 12 };

// The red flash round the edge of the screen when something hits the storm: how strong it is for each hundredth of a level's
// growth lost (1 = full; hits close together add up), the least a hit shows, and seconds to fade from full. Its width: #hurt in index.html.
export const HURT_FLASH = { per: 0.15, least: 0.3, fade: 0.7 };

// The portrait shown the first time you meet each kind of enemy: seconds it stays up before it starts to fade.
// How much of its usual growth a thing out of a motel room gives (there are 96 of them, and the motel itself is worth 26).
export const ROOM_GAIN = 0.2;
export const PORTRAIT = { hold: 5 };

// ---------- TNT ----------
// Thrown with Fling it explodes where it hits. blast: how many times as far as a Hurl's blast it reaches; damage: how many times
// as hard it hits as the heaviest thing Hurl can throw (a silo, landing at `speed` m/s, about what a long throw comes down at).
export const TNT = { blast: 2, damage: 1.5, heaviest: 'silo', speed: 40 };
