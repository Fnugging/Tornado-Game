# Model style guide

Every object in the game is built in code: from boxes, cylinders and the other shapes in `BASE`
(`main.js`), or from the hand-built shapes in `models.js` (curved tubes, the boat hull, lily pads).
`bake()` merges an object's parts into one mesh (one draw call); the parts are kept so the object
can break apart into them.

## Rules

- **No overlapping or z-fighting faces.** Two visible faces never lie in the same plane. When parts
  touch, they butt up against each other: a slat ends at the post's face instead of running into it.
- **Joins line up exactly**, with no gaps and no clipping. Size fittings from the shape they sit on;
  for example, the boat's thwarts are measured from the hull's inside at their own height.
- **No stray pieces.** Every part touches what holds it up.
- **Faces point outwards.** In `models.js`, `Builder.tri/quad` take the direction a face should
  face and turn it that way, so nothing renders inside-out.
  - `checkGeometry()` tests a shape: every edge should be shared by exactly two faces (`open: 0`),
    and its volume should be positive.
- **Curves read as curves:** 8–12 sides round, and enough rings along a bend that it looks smooth.
  Small things (twigs) can use 3–4 sides.
- **Flat-shaded, in the game's palette.** Vary colour slightly between parts (`shade(hex, k)`), or
  inside one hand-built shape through its vertex tones (the `color` attribute, which `bake`
  multiplies by the part colour). Plain uniform boxes look unfinished.
- **Pivot at the base.** y = 0 is the ground. Things that lie in sand or mud sink a little below it.
- **Keep the map's random numbers.**
  - A builder that uses `rand()`, `rr()` or `pick()` must keep the same number of draws, or every
    object placed after it moves.
  - Use `seeded(n)` for any extra variety.
- **Share repeated shapes.** `shape(key, make)` builds a shape once and shares it, which is how the
  tumbleweeds, logs and lily pads come in 4 variations each.

## Lessons from the model pass

What made the difference across the 8 batches (see `MODEL_AUDIT.md` for every model's before and after):

- **One smooth shape beats a stack of parts.** Animals, hulls, hoods, cabs, fenders, bones and horns read best
  as a single `tube()` along a smoothed path (`smoothPath`) with a radius that changes along it (`lerpT` keys),
  not as boxes and balls pushed together. Keep separate parts for what breaks off or moves.
- **Colour the faces, not extra parts.** Bellies, spots, plates, stripes, rust and muzzles are vertex tones
  picked per face (`faceTone(p, t)`), so they can't flicker against the surface under them. A face's colour
  can depend on where it is round the tube: subtract the path's centre at `t` and look at the offset.
- **Set every colour you use.** A tube with `faceTone` and no `capTone` gets white end caps.
- **Flicker comes from faces only a hair apart.** Bands, trim and decals on a surface sit at least 3 mm off
  it, and two parts that meet never share a face plane.
- **Proportions come from references.** The skull, pickup and longhorn only looked right once they were
  measured against photos: head length to body, wheel size to cab, horn thickness to skull.
- **Ground contact.** Wheels touch the ground or rails, flat things lie on it, things in sand or mud sink
  1–3 cm. Measure the lowest point instead of guessing.
- **Budget:** small props 200–1,500 triangles, animals and vehicles 1,500–4,500, the biggest buildings and
  the locomotive up to ~7,000. One draw call per object either way.
- **Check in the overview.** **Show all models** puts everything side by side at true size; anything plainer,
  busier or the wrong size next to its neighbours stands out at once.

## Structure pieces

Structures (`structures.js`) are lists of pieces, and every piece is one of the shapes in `SHAPES`
(`destruct.js`), named by its `geo`:
- `box` (the default), `cyl` (8 sides) and `cyl16` (16 sides, for anything big and round), `wedge`,
  `tri` (a flat triangle, a facet of a cone roof);
- `arc`, `stave` and `hoop`: one of twelve curved pieces round a ring (a silo panel; a tank stave that
  bulges a little; a band round the outside). Place them with `ringAt()`, and put a band round a ring
  of radius R at `hoopOver(R)` so its inside just touches;
- `trap`: a cone facet cut off half way (a two-pitch roof), with `facetSheet()`, which also does `tri`.
  The facet is the plate's outer face, so neighbouring sheets meet edge to edge outside;
- `taper`: a post narrowing to 0.8 of its width at the top. Two stacked halves meet exactly when the
  upper one is 0.8 as wide as the lower;
- `vcap`: a ridge cap bent over the peak.

Every shape is drawn by one instanced mesh, whatever the number of structures. To add a shape, add it
to `SHAPES`: the destruction system, `bake()` and the viewer pick it up from there.

Things learned on the barn, silo and water tower:
- **Work out sloping parts on the slope.** The barn's roof is measured in (u, v): along the slope and out
  of it. Rafters, panels, shingles, the cap and barge boards then line up by construction.
- **Lapped sheets.** Sheets that overlap (shingle courses) can't lie in the same plane. Tip each one up
  a little so its lower edge rests on the course below.
- **Things on a face.** A board that sits on a face that leans (the tower's legs) is placed with
  `strut(A, B, face)`, from end to end, lying flat on that face.
- **Thin over thick.** Where a brace's end tucks under a frame board, make it thinner than the board, and
  the brace crossing it thinner still, so no two faces lie in one plane.
- **Anchor by position.** Give `D.add` the structure's `origin` (its spot), or other placement (the
  trailers keeping clear of farms) moves whenever the model changes.

Things learned on the farmhouses, fences and hay bales:
- **Clapboard.** `house()` in `structures.js` lays siding as courses tipped out at the bottom. Trim over
  the boards stands off past their lips (`LIP`). Trim round an opening and the bands run the full depth
  (`OUT`), and the boards stop against them.
- **Openings snap to the courses.** A window's cut runs from one course's top to another's bottom, so no
  course is cut part-way and no hole shows under a sill or over a head.
- **Glass goes under its frame.** Tuck the glass's edges under the casing. Where glass and trim edges
  meet exactly, their side faces share a plane and flicker.
- **Shingle tilt follows the spacing.** `TILT = atan(thickness / step)`: steeper roofs need a different
  tilt, or the courses bite into each other.
- **Mind the weight balance.** A thin model can shed most of its weight early and come apart too soon.
  Siding counts the sheathing behind it (`siding`, density 2.5); asphalt shingles are light (`shake`).
  Compare old and new with the wind at a few sizes.
- **Joins between separate parts are worked out from both ends.** A fence wire runs from its post's face
  to where the next post's face actually is (`fencePosts()` in `main.js`), so leaning posts still meet.
- **Variety without the map's random numbers.** Pick a look from something already known (a post's
  number, a bale counter), so adding variations doesn't move anything on the map.

Things learned on the longhorn, vehicles and troughs:
- **Use a real shape, not a stack of boxes.** `models.js` has `roundTopGeometry` (a hood, a cab roof,
  a gearbox), `sectorGeometry` (a curved band: mudguards, a horse head, a tank's round end, a wheel
  arch with `inner` near 0) and `prismGeometry` (any convex outline pushed through a width: a car
  body seen from the side). In `main.js` they are `RTOP(f)`, `SECTOR(inner, a0, a1, n)` and
  `PRISM(key, outline)`. Boxes laid round a curve always overlap at their sides and flicker.
- **2 mm is not enough.** The check counts faces closer than 2 mm as one plane, and they can flicker
  at a distance. Keep parallel faces of touching parts at least 3–5 mm apart.
- **Animals are tubes.** `tube()` takes `faceTone(point, t)` to colour each face by where it is, so
  white patches, socks and a blaze are painted on one body instead of being boxes stuck on it.
  Colours baked into a shape this way are stored as linear RGB (`new THREE.Color(hex)`), and the
  part's own colour is white.
- **Legs that swing reach up into the body,** so no gap opens at the hip at any angle.
- **Named looks.** A model with set looks takes `variant` and lists them in `registry.js` as
  `variants` with `labels`; in the game it takes them in turn from a counter (`LOOKS`).

## Registering a model

Every model goes in `registry.js`, the model viewer's list. Each entry gives:
- its id: `thing:<type>`, `struct:<name>` or `pad:lilypad`;
- a name, a category (one of `CATEGORIES`), and optionally a subcategory;
- its variations, one of:
  - `variants: N` for fixed styles, which the builder takes as `opt.variant` (with names in `labels`);
  - `seeds: N` for procedural models.

A model the game has but the registry doesn't list shows under **Uncategorised**. A registry entry
the game doesn't have is listed in red at the bottom of the viewer's list.

## Checking a model

Open the dev menu (P), then **Model viewer** → **Open model viewer** (the game pauses; Esc closes it).
- **Find a model:** pick it from the folders, or search. ↑ ↓ step through the list.
- **Move the view:** drag to orbit, right-drag or two fingers to pan, wheel or pinch to zoom.
- **Variations:** the strip underneath shows every one; ← → step through them. **Show all variations**
  puts them side by side, and **Random seed** makes a new one for procedural models.
- **Show all models** lays out every model at its true size, grouped by folder, with the triangle totals
  and the heaviest models in the right-hand panel. Labels show once a model is big enough on screen.
- **Wireframe** shows its faces. **Normals** draws a line out of each face, the way it really faces.
  **Back faces** paints in red anything seen from behind: a gap, or an inside-out face.
- **▶ Animate** plays a model's movement as the game moves it (the pumpjack nodding, the longhorn walking
  and running, the tumbleweed rolling). A model with moving parts gets them from `modelRig()` in main.js.
- **Collision** shows the physics boxes, or the pickup radius for one-piece things.
- **Exploded** spreads out the pieces it breaks into. **Supports** draws what holds each piece up.
- **Person** stands a 1.8 m figure beside it for scale (the grid is 1 m).
- **Compare** pins the current model; pick another to see them side by side.
- The right-hand panel shows size, triangles, pieces and gameplay numbers, with **Spawn at tornado**
  and **Screenshot** buttons.
