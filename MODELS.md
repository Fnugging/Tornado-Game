# Model style guide

## Art direction and reference models

The plains should look like a place where people live and work. A player looking down from
the tornado should recognise a farm, a derelict yard or a fire lookout in a moment. Moving
closer should reveal how it was built, how it has aged and what might break away first.

### Start with the view players see

1. **Choose a neighbour.** Pick a shipped model of similar size and purpose from the table.
   Read its builder. Use a real reference for proportions and the shipped model for scale,
   colour range, amount of detail and movement. Keep the neighbour unchanged.
2. **Block out the silhouette.** Name two features that give the object away from above or
   at an angle. Build those first. Check a plain silhouette beside its neighbour at the
   normal camera distance. If the two features disappear, fix the proportions or spacing
   before adding bolts, hinges or markings.
3. **Separate the materials.** Choose a dominant material, a darker tone for recesses and
   a restrained accent. Check that the roof, walls and openings still separate after the
   pixel filter and dithering. Use broad groups of related face colours. Airbrushed gradients
   flatten the forms and equally noisy faces shimmer when the camera moves.
4. **Put wear where something caused it.** Sun fades exposed boards, water darkens post
   bases, tyres disturb soil and paint chips along handled edges. Let sheltered surfaces
   stay quieter. Change the location and extent of wear across seeded variants.

### Examples worth opening

Paths are relative to the repository root. Search for the named functions.

| Reference | What to study | What to check on the new work |
| --- | --- | --- |
| Dark timber lookout — `structures.js` → `lookout`, `main.js` → `placeLookout` | The legs narrow towards the deck. Each pier reaches the hillside. Dark timber, lighter oak and muted green separate the frame and cabin. | Follow the weight from roof to ground. Look through the braces from below. Check the door, glass and trim at both corners and leave an approach to the steps. |
| Farmhouses and outhouse — `structures.js` → `farmhouse` through `farmhouse5`, `outhouse` | Roof shapes and porches distinguish homes at distance. The small outbuilding still has sills, a floor, a step and uneven board tones. | Vary a repeated building's outline or arrangement. Keep door heights, stair rises and timber thickness believable beside a person. |
| Black bear and coyote — `models.js` → `bearGeometry`, `coyoteGeometry`, `main.js` → `poseBear`, `poseCoyote` | The bear's high rump, descending back, low neck and warm muzzle distinguish it from the lean canine. The back and belly have independent profiles. | Compare front, side and three-quarter views. Watch the rear push, landing and weight shift. Keep ears rooted and legs joined throughout the stride. Check for sliding paws and abrupt heading reversals. |
| Roadside signs — `main.js` → `highwaySign` | A shaped face, narrow post, fasteners and a darker base give a small object scale. | Read the face from the approach. Inspect the back and ground contact. Keep damage local so the sign still reads. |
| Mountain foot — `main.js` → `fillRockEdge`, `buildCrags`, plus `world.js` | Gravel and small stones lead into groups of larger outcrops. The mountain provides the main silhouette. | Check from the valley and above. Bury the downhill edge, match local rock tones and leave stretches of open slope between cliffs. |

### Dress a place around its use

Start with the main structure and an access route. Place related objects in that property's
local coordinates. Check the whole footprint before adding details. See `settlePlains`,
`plotPoint`, `plotFits`, `yardFence` and `trailerJunk` in `main.js`.

- **Working farm.** Pair a house and barn inland. Leave room for a tractor to turn at the
  barn door. Keep cattle by the barn with a trough and a usable pen. Run fences around the
  land they enclose, with an entrance facing the yard. A windmill can serve the trough,
  a silo can serve grain storage. Space water towers well apart.
- **Abandoned farm.** Start with the same working layout. Remove a run of fence and its
  wires, lean a surviving post, weather the house and leave a few bones inside the former
  pen. The old use should still be apparent.
- **Trailer or oil lease.** Give a lone trailer a parked truck and a little clutter by the
  steps. Occasionally pair trailers. Vary oil sites from a solitary derrick to a working
  group. Keep equipment clear of traffic and preserve the highway, tracks and gas station.
- **Forest and mountain.** Vary tree height, crown profile and spacing in groups. Leave
  openings at the lookout and mine. Put tufts near trunks and the grassy sides of rocks.
  Break up the grass line with irregular patches of scree. Avoid a continuous rim of stone,
  repeated vertical pillars or visible grid lines. Keep the northwest basin open for future work.

For example, when adding a feed shed, start with a roof and an open loading bay large enough
for the farm truck. Place it beside the barn with the bay facing the yard. Stack feed under the
dry side, wear the threshold and leave the turning space empty. If the shed only reads as a
dark cube from above, extend the roof or deepen the bay before adding smaller props.

### Review before handoff

- **At play distance:** with the normal pixel filter on, approach, pass and look back.
  Verify silhouette, material contrast, ground contact and clear routes. Check several
  neighbouring instances for repeated shapes, spacing or identical damage.
- **In the viewer:** use **P → Models → Open model viewer → Compare** with the chosen
  reference. Check **Person** for scale, **Animate** for motion and **Supports** for
  structures. Follow the geometry and budget checks below.
- **In the world:** test the relevant interaction, including pickup or breakage. For a
  placeable asset, also check the World Builder preview, ground lock, rotation, deletion,
  undo and save/reload. Check a dense group for frame-time spikes on the target device.
- **Report the evidence:** name the reference, give the triangle count and say which views
  and behaviours were checked. Identify anything untested. Respect requests to leave a
  live preview under the player's control.

## Quick rules

TORNADO GAME — RULES FOR BUILDING MODELS AND ASSETS

### Look and style
1. Low-poly, flat-shaded, in the game's palette. Use part colours and per-face tones for models. Keep terrain texture in the landscape renderer.
2. Build it like the real object. Work out how the real thing is put together (a boot is a sole, a foot and a shaft; a tractor has a hood, radiator, axles and fenders) and model those pieces. Never approximate with one bent tube or a pile of boxes.
3. Get proportions from reference photos. Measure head to body, wheel to cab, horn to skull against real pictures before building. Guessed proportions always look off.
4. One smooth shape beats a stack of parts. Bodies, hulls, hoods, cabs, fenders, bones and horns are a single lofted/tapered shape along a smooth path. Keep separate parts only for things that break off or move.
5. Curves must read as curves: 8–12 sides round (big round things 12–16), enough rings along a bend to look smooth. Tiny things (twigs) can use 3–4 sides.
6. Colour the faces, don't add parts. Bellies, spots, stripes, rust, plates, muzzles and markings are face colours on the main shape, not stuck-on boxes.
7. Slight colour variation between parts and faces so nothing looks like a plain box. Set every colour you use (no accidental white end caps).
8. Detail that reads at play distance: trim, frames, bands, handles, tread, plank lines. Skip detail too small to see from the game camera.
9. Make 2–3 variations of common props (shape, colour or wear) so the map doesn't look copy-pasted.
10. Match the rest: check new models side by side with existing ones for the same level of detail, palette and scale (Model viewer → Show all models).

### Clean geometry
11. No overlapping or z-fighting faces. Two visible faces never share a plane. Keep parallel faces of touching parts at least 3–5 mm apart; bands, trim and decals sit at least 3 mm off the surface.
12. Joins line up exactly: parts butt against each other (a slat ends at the post's face), with no gaps and no clipping. Size fittings from the shape they sit on.
13. No stray or floating pieces: every part touches what holds it up.
14. All faces point outward: nothing inside-out, no dark backwards triangles. Check with Back faces in the viewer (red = problem).
15. Sloped and curved assemblies are laid out along the slope or curve (roofs in along-slope/out-of-slope coordinates; ring pieces placed round the ring), so they line up by construction.
16. Overlapping sheets (shingles, clapboard) are tipped slightly so no two lie in one plane.
17. Where one board tucks under another, make it thinner, and anything crossing it thinner still.

### Ground and placement
18. Pivot at the base, y = 0 is the ground. Wheels touch the ground or rails; flat things lie on it; things in sand or mud sink 1–3 cm. Measure the lowest point, don't guess.
19. Never change the map's random numbers: a builder keeps the same number of `rand()`/`rr()`/`pick()` draws. Use `seeded(n)` for any new variety.
20. Keep each object's size and footprint so the map layout and gameplay don't shift.

### Gameplay and destruction
21. Keep behaviour identical: pickup size, lift threshold, weight, growth value, Fling/Hurl roles.
22. Destructible structures keep a sensible piece breakdown with support links (roof → rafters → beams → posts → foundation), so they still strip, collapse and take impact damage as before. Compare old and new at a few storm sizes.
23. Things that break off or move (mirrors, rust patches, doors, wheels, rods, legs) stay separate parts. Moving parts get a pivot and reach into the body so no gap opens when they swing.
24. Watch weight balance: a thin model can lose most of its mass early and fall apart too soon.

### Performance
25. One draw call per object (merge parts); share repeated shapes so they're built once.
26. Triangle budget: small props 200–1,500; animals and vehicles 1,500–4,500; the biggest buildings and the locomotive up to ~7,000.

### Process
27. Register every model in `registry.js` (name, category, variations) so it shows in the Model viewer.
28. Check every model in the viewer from all angles with Wireframe, Normals and Back faces, plus Animate for moving models.
29. Test in game: pickups, Fling/Hurl, destruction, collapse and impact damage still work, and no errors.
30. Show before/after screenshots and triangle counts. Don't change models that are already approved unless asked.

### Tornado and approved models
31. The tornado is built from shaders and particles, never blocks or cubes, and must look right at every stage from Dust Devil to EF5.
32. Approved models (don't change without asking): tumbleweed, rowboat, driftwood, lily pads, crates, plus any others approved since. Keep this list up to date.

---

The sections below are the detailed technical notes behind these rules.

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
- **House, barn and cabin roofs are one-piece segments** (tin barns keep their strips). A `roofing` piece is boards and shingles together, about a metre square, on
  rafters or purlins (`gableRoof()`, `porch()`, `barn()`, `hut()`). Never lay shingles on such a roof as a separate layer: they must tear off as one.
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
- **Animal contours.** `tube()` takes `faceTone(point, t)` to colour each face by where it is, so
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

Open the dev menu (P), then **Models** → **Open model viewer** (the game pauses; Esc closes it).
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
