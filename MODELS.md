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

## Checking a model

Open the dev menu (P), then **Model viewer**, pick the model, and **View**.
- Drag to turn it, and use the wheel to zoom.
- ◀ ▶ step through its variations.
- **Wireframe** shows its faces.
- **Normals** draws a line out of each face, the way it really faces.
- **Back faces (red)** paints anything seen from behind in red: a gap, or an inside-out face.
