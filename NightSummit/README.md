# Flame on NightSummit

The main parts of Flame, rewritten in [NightSummit](https://github.com/Sup3rlum/ProjectNightSummit): its math, its
asset formats, the ECS scene, skeletal animation and the deferred PBR renderer, on Vulkan 1.3 instead of Direct3D. It
reads the repository's own assets: the levels in `Showcase/Assets/Maps`, and the models and rigged characters in
`Showcase/Assets/Models`, animated by their `.anim` sequences. It also reads glTF and GLB, for models from elsewhere,
rigged and animated ones included.

The showcase has seven scenes. **The alley** (the default) is a back alley built from
[Poly Haven](https://polyhaven.com)'s free models and textures. **Seoul** is a lane of shops and restaurants in Seoul
at night after rain: every sign, shopfront and lit window is a rectangle light, the signs' words are real Korean, and
people walk up the lane and along the street. **The cove** is a smugglers' cove from Poly Haven's Smuggler's Cove
collection: photoscanned cliffs, a fort, ships at anchor and a pier, about 39 million triangles in all, on a sea
whose waves are made by FFTs.
**The castle** is the Castle level with every material made for it, and a courtyard laid out to show what the
renderer does, under a photographed sky. **Sponza** is Flame's own showcase scene, in its real textures and lit by the
sun's light bouncing round it (global illumination, which Flame didn't have). **The helmet** is Flame's dissolve as
the gif at the top of the [repository's README](../README.md) shows it: the helmet burning away in blue sparks and
coming back, here in a park. **The gallery** is an art gallery built to show light and materials: sunlight across a
marble hall, spheres of twelve materials, a car under softboxes, a Cornell box and neon tubes, all of it lit by the
light bouncing round it, the lamps' as well as the sun's.

<img src="docs/alley.jpg" width="900">
<img src="docs/factory.jpg" width="900">
<img src="docs/cobbles.jpg" width="900">
<img src="docs/night.jpg" width="900">
<img src="docs/seoul.jpg" width="900">
<img src="docs/signs.jpg" width="900">
<img src="docs/tent.jpg" width="900">
<img src="docs/corner.jpg" width="900">
<img src="docs/rooftops.jpg" width="900">
<img src="docs/cove.jpg" width="900">
<img src="docs/fort.jpg" width="900">
<img src="docs/bay.jpg" width="900">
<img src="docs/lanterns.jpg" width="900">
<img src="docs/castle.jpg" width="900">
<img src="docs/spheres.jpg" width="900">
<img src="docs/cars.jpg" width="900">
<img src="docs/dusk.jpg" width="900">
<img src="docs/atrium.jpg" width="900">
<img src="docs/dissolve.gif" width="900">
<img src="docs/hall.jpg" width="900">
<img src="docs/metals.jpg" width="900">
<img src="docs/studio.jpg" width="900">
<img src="docs/colors.jpg" width="900">

## Running it

You need `nsc` (NightSummit's compiler), a GPU with Vulkan 1.3, and GLFW. The alley, Seoul and the cove also need
curl, once, to download their assets, and the castle and the helmet to download their skies. `glslc` is needed only to
change the shaders: the compiled SPIR-V is in `shaders/`. Run everything from this folder, since it reads
`../Showcase/Assets` and `assets/`.

```sh
./build.sh                  # or NSC=/path/to/nsc ./build.sh
nsc fetch.ns --run          # once: four scenes' models and textures, and two skies (about 1 GB), into assets/
                            # (nsc fetch.ns --run alley: only the alley's, about 200 MB; --run seoul: about
                            # 165 MB; --run cove: about 700 MB; --run sponza: Sponza's own model and a lantern,
                            # about 55 MB; --run skies: about 50 MB)
./showcase                  # the alley
./showcase --scene seoul    # Seoul
./showcase --scene cove     # the cove
./showcase --scene castle   # the castle
./showcase --scene sponza   # Sponza
./showcase --scene helmet   # the dissolving helmet
./showcase --scene gallery  # the gallery
./showcase --map Castle     # any level in ../Showcase/Assets/Maps, in Sponza's place
./build.sh test             # every module's tests
```

**Controls.** W A S D move, Space and C go up and down, and dragging with the left mouse button looks around. Hold
Shift to move faster. Hold T to run the day forward and G to run it back, from sunrise to night (in the castle and
the helmet, that first trades their photographed sky for the computed one, which can move). Press 1, 2 and 3 to
toggle shadows, ambient occlusion and reflections, 4 to toggle the coarser meshes drawn far off, 5 to toggle bloom
and emission's glow, 6 parallax occlusion mapping, 7 the rectangle lights, 8 global illumination and 9 the cove's
waves (still water without them); Esc quits. The
title bar shows the time of day (under the computed sky), the frame rate and what was drawn.

**Options.** `--view` starts at a camera preset (alley 0 to 4, Seoul 0 to 4, cove 0 to 4, castle 0 to 6, Sponza 0 to
3, helmet 0 to 1, gallery 0 to 5), or `--camera x,y,z,yaw,pitch` (in degrees) anywhere. `--hour` sets the time of
day: 6 is sunrise, 18 sunset, and it's night by 21. The alley starts at 16.8 (16:48), Seoul at 21.5, the cove at 16.5
and the gallery at 16. The castle and
the helmet have the sun where their skies were photographed, unless `--hour` gives them the computed sky, as T and G
do (from 13.5 in the castle). `--off` starts without some of the renderer's features, as the keys toggle them: any of
`shadows`, `occlusion`, `reflections`, `coarser`, `bloom`, `parallax`, `rectangles`, `gi` and `waves`, separated by commas
(`--coarser off` is `--off coarser`). The comparisons in the [repository's README](../README.md) are made with it.

**Without a window.** `./showcase --png out.png --view 1` renders one frame into a PNG. `--time` is how many seconds
the scene runs first (2 by default), and `--size 1280x720` sets the image size. The Vulkan validation layer is on
whenever it's installed, and the program prints how many errors it reported (none, at the time of writing).

## The alley

Poly Haven's "Hidden Alley" collection is a set of modular building kits and props. `fetch.ns` downloads them as
glTF with JPEG textures, along with three of Poly Haven's ground textures. `flame/gltf.ns` reads them, and
`scenes/alley.ns` puts them together:

- **Four buildings**, assembled piece by piece from two facade kits. Plastered apartments run along the west side:
  five floors, three back doors, and balcony doors onto a fire escape. A brick factory runs along the east side:
  six floors, with garage and loading doors. Lower blocks face the alley across the streets at either end. Each
  building is a list of walls per 3 m column, with windows of several sizes, a band between floors, a crown, and a
  base below the sidewalk. Where a building turns onto the street, the kit's corner pieces are used. A seeded hash
  picks which windows are lit.
- **The fire escape**, from its kit's landings, railings, stairs (stretched to the 3 m floors) and a drop ladder.
- **Props**: drainpipes, ducts, air conditioners, bins and rubbish bags, crates, barrels, tyres, a boombox, a rat,
  a covered car, road barriers, a hydrant, a manhole, a graffitied shutter with its spray cans, and a camera.
- **The ground**: cobbles between curbed sidewalks, and asphalt on the streets. Each texture set's height map drives
  parallax occlusion. The ground is wet. Water pools where the height map is low, so the gaps between the cobbles
  are dark and mirror smooth, and the screen-space reflections show the walls and the sky in them.
- **Lights**: a lamp over each back door, security lights over the factory's doors, and street lamps at the
  corners, eight spot lights in all (the renderer's limit). There is also a flickering fire in a barrel stove,
  and lit windows.

At 16:48 the sun is low over the apartments. The factory wall is half in sunlight, with the shadow's edge running
along it. Hold T: the sun sets around 18:00, and by 21:00 only the lamps, the fire and the windows give light,
which the wet cobbles reflect.

The kits are hundreds of small meshes that share a few dozen materials. Each mesh is drawn five times (four shadow
cascades and the G-buffer), so drawing them one at a time would mean thousands of draws. Instead, the scene merges
every piece that shares a material into one mesh before uploading it (`Batches` in `scenes/common.ns`). The result
is 60 draws for 1.6 million triangles. The textures are decoded in parallel, so the alley loads in about 8 seconds,
and it runs at about 100 fps on a laptop RTX 3050.

## Seoul

A golmok, a back lane of shops and restaurants in Seoul, at half past nine after rain. The lane is 5 m wide and 44 m
long, and runs out onto a main street. `scenes/seoul.ns` builds most of it, and Poly Haven provides the textures and
the smaller street furniture:

- **Twenty buildings** of three to seven floors, clad in Poly Haven's wall tiles and cladding. Each is a list of
  floors, with a letter per window: dark glass, a home's light behind curtains, an office's behind blinds, or a
  business's name across it. Shops and restaurants are open on the ground floor under light-box signs, lit from
  inside, and the closed ones are shuttered. Roofs have stair huts, water tanks and air conditioners, for the view
  from above.
- **Lettering.** The signs say real things in Korean: 포장마차, 노래연습장, PC방, 편의점 24시. `scenes/lettering.ns`
  draws them stroke by stroke. A Hangul syllable is built from its letters as it is written: its first consonant,
  its vowel and any final consonant, each in the place the vowel's shape decides. That covers all 11,172 syllables,
  with Latin capitals and digits beside them. Neon tubes are bent along the strokes, and light boxes, menus, tarps
  and road markings have them painted on.
- **Inside the shops**: steel tables and red stools, grills under hoods for the barbecue restaurants, shelves of
  goods in the convenience stores and pharmacies, menus on the walls, and lamps.
- **The street**: a street-food tent glowing orange, with tables, bulbs and lettering. Also drum tables, crates,
  plastic chairs, vending machines, a payphone, lanterns, potted plants, gas pipes, air conditioners, and utility
  poles with street lamps and the cables strung between them and the buildings. The asphalt is wet, and puddles
  reflect the signs.
- **Lights**: about 250 rectangle lights (the signs, shopfronts, neon and lit windows), 44 point lights (lamps in
  the shops, bulbs, lanterns and sconces) and six street lamps.
- **People**: ten passers-by and six who stand about, nine of Quaternius' characters in clothes of their own colours
  (`scenes/people.ns`). Six walk up the lane, along the main street, across it and back; four walk the main street's
  pavements, crossing over at either end. Of the six who stand, one is on the payphone, one buys a drink from the
  vending machine, one waits in the tent's door, two talk on the far pavement, and one stands outside the convenience
  store.

**Walking.** The characters come as GLB files, with a skeleton, skins and two dozen animations made in place.
`loadRiggedGltf` in `flame/gltf.ns` merges a character's meshes onto one skeleton, mirrors its bind poses and
keyframes into Flame's left-handed space, and gathers its flat-coloured materials into one small palette texture,
since a rigged model is drawn with one material. A walker (`Walker` in `flame/scene.ns`) follows a route, a loop of
corners rounded off, up and down the curbs. The walk is played at the pace that keeps its feet on the ground:
`groundVelocity` in `flame/animation.ns` measures how fast a planted foot goes back under the body when the clip
plays at 24 frames a second, and a walker plays its walk faster or slower by how its own speed compares. A walker
slows behind another going its way, and of two whose paths cross, one gives way. A test in `scenes/seoul.ns` checks
that the routes keep clear of the walls, of everything on the ground, of the people standing, and of each other where
they run opposite ways.

**Rectangle lights.** A lit sign is a rectangle, not a point. The light it sends into a surface's GGX lobe has no
closed form, but the light it sends through a clamped cosine does. Heitz, Dupuy, Hill and Neubelt's *linearly
transformed cosines* (2016) bend the cosine into a lobe very like GGX's with a 3×3 matrix. A table gives that matrix
for each roughness and viewing angle, and the lighting pass brings the rectangle's corners through it and integrates
the polygon edge by edge. The table is fitted here: `flame/ltc.ns` fits it on every core, and `fit-ltc.ns` writes it
to `shaders/ltc.bin`. The module's tests check the lighting pass's integral and the fitted lobes against brute force.
A light can be lit on both sides, and each has a range beyond which it is skipped. Each frame, the renderer keeps the
64 nearest rectangle lights whose range is in view, and likewise the 64 nearest point lights.

**Bloom.** Bright light spreads into what is around it: the HDR image is downsampled over six levels and added
back on the way up. Each scene sets its strength, and only Seoul and the helmet set one. Emission glows round itself
too, a few pixels off, as in Flame (see the dissolve below). The castle, Sponza and the helmet have that.

With the sun down, the shadow cascades are only cleared, not drawn. Seoul loads in about 6 seconds and runs at
about 50 fps on a laptop RTX 3050. Without its rectangle lights it reaches the 60 fps vsync cap.

## The cove

Poly Haven's "Smuggler's Cove" collection is a set of photoscanned coastal cliffs and rocks, a modular fort and pier,
three ships, cargo and plants. `fetch.ns` downloads them (about 700 MB) with three ground textures, and
`scenes/cove.ns` puts them together:

- **The bay**, between two headlands. Each side is three cliff scans placed end to end, and more round the headlands'
  tips, where they meet the open sea. Shelves of rock run along the waterline, boulders lie on the sand, and the beach
  curves out to the cliffs.
- **The fort**, built from its kit on the eastern headland: four round towers, thick walls with a walk behind the
  parapet, seven cannons on the walls over the bay and the sea, and a gate.
- **The pier**, from its kit, running out from the beach to a pinnace. Two Dutch ships lie at anchor further out.
- **Cargo**: barrels, crates, buckets and a treasure chest on the beach and the pier. Lanterns stand along the pier,
  by the gate and on the wall walk, each with a flickering light, for the dusk.
- **The ground**: a 400 by 430 m heightfield in one layered material. Its layers are wet sand by the water, moss over
  rock (an aerial scan), and patches of bare, rocky ground, with more of that on slopes and toward the rims. The mesh
  carries each layer's weight in its uvs, and the shader mixes the layers where their height maps stand highest: sand
  fills the hollows between stones instead of fading through them. Each layer tiles at its own scale, from where it is.
- **Plants**: ferns, grass, sorrel and larger plants in patches over the headlands. Their leaves are drawn on cards,
  cut out by their alpha maps. The smallest are drawn only as far off as they would still be more than a pixel or two.
- **The sea**: open water with waves made by FFTs (see the next section), smaller in the bay and breaking on the beach.
  The screen-space reflections fill it with the cliffs and the ships.

The cliff scans are millions of triangles each, and the whole cove is about 39 million. Drawn as it is, five times a
frame (four shadow cascades and the G-buffer), it ran at 23 fps. What brings it to between 40 and 70 fps on a laptop
RTX 3050, depending on the view:

- **Coarser meshes.** When the scene loads, every mesh of 8,192 triangles or more gets up to six coarser versions,
  made by vertex clustering (`clustered` in `flame/content.ns`). Its vertices are merged per cell of a grid, from 2 cm
  to 64 cm. A cell keeps the texture's charts apart, so seams don't smear, and splits by which way its normals face,
  so thin walls keep both sides. A version is kept only if it has at most 60% of the last one's triangles. Each frame,
  each mesh is drawn with its coarsest version whose cells are at most a pixel and a half wide where it is, or two
  texels of the shadow cascade. That takes the shadows from 67 million triangles a frame to between 10 and 25 million.
  Up close, nothing changes, and from a few meters off the difference is hard to see (about 33 dB PSNR against
  `--coarser off`).
- **Culling.** Each cascade and the camera skip what is outside them, and the small plants what is beyond their reach.
- **Loading** is parallel. The textures are decoded and the coarser meshes made on every core, the biggest meshes first,
  handed to the threads as they finish. Every mesh and its coarser versions are uploaded through one staging buffer. The
  cove loads in about 10 seconds and uses about 4.2 GB of video memory.

## The sea

The cove's sea is an ocean simulation of the kind films and games use (Tessendorf's "Simulating Ocean Water"). Flame's
water was a flat sheet with a normal map drifting over it. The sea here is the sum of tens of thousands of waves, each
going its own way at the speed deep water gives its length. Their sizes are drawn at random from a wave spectrum:
how much of a sea's height waves of each length and direction usually hold.
`flame/ocean.ns` makes it on the CPU when the scene loads, and the GPU sums the waves each frame with inverse FFTs:

- **The spectrum.** JONSWAP, in Goda's form, by significant wave height and peak period, spread round the waves'
  heading by Donelan and Banner's function. There are two wave trains: the breeze's sea, a meter high with a 5.2 s
  period, and a swell 0.7 m high with a 10 s period and a narrower spread. Both come in from the open sea toward the
  beach. Each train is scaled so the waves on the grids are as high as it asks. Tests measure the height the grids
  end up with (by Parseval's theorem, from the waves' amplitudes), and check that every wave's opposite sits where
  the FFT needs it for the heights to come out real.
- **Three cascades**, 256 by 256 waves each, on tiles 600, 87 and 14 m wide. Each holds its own band of wave
  lengths: the first the swell and the long waves, the last the ripples. The bands part where the next tile holds
  six of its longest waves, and no tile is a whole number of another, so their repeats don't line up.
- **Each frame**, `ocean_evolve.comp` turns every wave on to the moment, at its deep-water frequency (rounded to a
  whole number of cycles in 200 seconds, after which the sea comes round again). From that it makes the spectra of
  eight real fields: the height; its slopes; the sideways displacement, which sharpens the crests and flattens the
  troughs; and that displacement's derivatives. Two real fields go in each complex number, four in each texel.
  `ocean_fft.comp` runs radix-2 Stockham FFTs in shared memory, a workgroup per row and then per column.
  `ocean_assemble.comp` writes the displacement and the slopes, and blits halve them into mip levels. All of it
  takes about 0.8 ms on a laptop RTX 3050, the surface included.
- **The surface** is a grid of rings round the camera, out to the far plane. Each ring is farther out than the last by
  as much as the camera is farther from it, so its triangles look about the same size everywhere. `ocean.vert` moves
  each point by the displacement, sampling each cascade at the mip level as coarse as the points are apart. Waves
  too short for the grid are left out rather than caught at random, where they would swim as the camera moves.
  `ocean.frag` takes the normal from the slopes at the pixel's own mip level, divided by how much the displacement
  stretches the surface. Far off, the water gets rougher, standing in for the waves too small to see, which widens
  the sun's glitter.
- **Foam** forms where the displacement folds the surface over: where its Jacobian, how much the waves squeeze the
  surface, drops below 0.9 at a crest about to break. Along the shore, each wave runs in as a line of foam and leaves
  some behind. Both are broken into lace by noise.
- **The shore.** The scene gives the sea a grid of how deep the ground is under it, and how much of the waves get
  there. In the cove, two thirds of them get into the bay, past the headlands, and less over the last 2.5 m of
  depth, so the water lies still where it meets the sand. The water is lighter over the shallows. Light through the
  crests, toward the sun, lightens them too, and the lighting pass shadows that with the rest.
- **Reflections.** The sea writes a half into the G-buffer's detail alpha, and reflections pass over its waves rather
  than meet them. Otherwise a ray off the back of one wave would go behind the next, and the screen-space reflections
  would show the water in streaks, where the sky belongs.

The ships don't ride the waves, and the water goes through their hulls as the flat sheet did. Pressing 9, or `--off
waves`, stills the water, into a mirror.

## The castle

The Castle level comes with one material name for all of it, so the scene gives each part its own: sandstone
walls, granite towers and a limestone keep in dressed stone, a cobbled courtyard, and grass round the outside.
Each is sized to the level's texture coordinates, so a course of stone is about 60 cm. Along the keep's south side,
where the early afternoon sun gets past the walls, from west to east:

- **Spheres** on a stepped plinth of polished black marble: gold in front and red plastic behind, from mirror
  smooth on the left to fully rough on the right. The plinth reflects them, and they reflect each other.
- **Blocks**, one for each of the material patterns: ashlar, brick, cobbles, planks, tiles, marble, cloth and
  brushed copper. Those with relief use parallax occlusion mapping.
- **The helmet**, turning on a marble pedestal under a spot light, and dissolving (see below; view 6 is close to it).
- **Two cars.** The McLaren turns on a steel disc under three spot lights, and the Koenigsegg is parked beside it.
  Both are in flake paint.
- **The characters**, walking and posing, and benches and tables.
- **Torches** on the walls, each with a flickering light.

The sky is a photograph, Poly Haven's partly cloudy Kloofendal sky, which lights the courtyard and which the
spheres, the plinth and the cars reflect (see Environment maps, below). Its sun is 48° up, so the keep's shadow
reaches across the courtyard. Hold T to trade it for the computed sky at 13:30, when everything there is in the sun,
and watch the tower shadows sweep across the courtyard. By 18:00 the sun has gone behind the walls, and the torches
and the spot lights take over.

## Sponza

Flame's `sponza.flen` is the Sponza atrium (Crytek's, as Morgan McGuire mended it) without its materials: its 381
brushes all name brick, but for two that name grass. `nsc fetch.ns --run sponza` downloads the model itself, from
Khronos' glTF samples, with Alexandre Pestana's PBR textures: 25 materials (the stone, brick, marble floor and
columns, the lion's relief, the curtains and banners, the plants, the chains and the hanging pots), each with its
color, normals, roughness and metal, at 1024 texels square. `scenes/sponza.ns` draws it in the level's place, and
builds the level's brushes, in pale sandstone, only when it isn't there.

- **Where.** Matched vertex by vertex, the level is the glTF's vertices times 0.0357914 with x and z turned round,
  to within a hundredth of a unit. Turning both is a turn about the vertical; but glTF is right-handed and the
  engine left-handed, so the level is a mirror image of the real atrium. The model is turned and scaled to the
  level, and then moved across the middle of the atrium (z = 1.35), which both are symmetric about, but for what
  hangs in the arcades. So the characters, the helmet, the lamps and the cameras stand where they did.
- **Leaves and chains** are cut out of their cards by their color images' alpha. Those images are PNGs, which
  NightSummit's `std::image` reads now: inflate (stored blocks, and fixed and dynamic Huffman codes), PNG's five
  filters, every color type and bit depth, palettes, transparency and interlacing. Each of the three takes 30 to
  70 ms. A masked glTF material whose color image has holes is cut out (`flame/gltf.ns`).
- **Darker.** Every material's color is multiplied by 0.588, as it was in the original. That darker stone sends
  less of the sunlit floor's light round the arcades (see Global illumination), so view 0 now stands at the
  atrium's west end, on its middle, where it used to stand deep in the west arcade, which came out black.
- **Lanterns.** The ground floor has 24: one in each arch of the two colonnades along the atrium, hung from its
  crown before the curtain, and one from the vault over each bay of the aisles behind them and of the corners of the
  halls at the ends. They are Poly Haven's wooden lantern (the cove's), their glass glowing, on iron rods. Each is a
  warm point light that wavers slowly, by 5% at most, as a flame behind glass does. Point lights cast no shadows
  here, so each reaches only about 12 units, about a bay, and little of its light lands where a wall would have
  stopped it. Without the download (`--run sponza` fetches it now), glowing spheres stand in. Only Sponza has them:
  other levels' ground floors are elsewhere.
- **A warmer sun.** Sponza's sun is golden by day (`Daylight.warmth` 0.6: its light (1, 0.88, 0.74), where the
  other scenes' is (1, 0.95, 0.88)). That alone hardly showed: exposed for the arcades, the sunlit atrium is many
  times brighter than the screen can show, and the filmic curve, on each channel on its own, took it to white
  whatever the sun's color (even an orange sun's). So Sponza's highlights also keep half their color
  (`Environment.highlightHue`, see A frame), and the sunlit floor and walls come out pale gold. The sun's light
  barely reaches the arcades bounced, in any case: the probes there see little of the sunlit floor, and the sky's
  light and the lanterns' bring nearly all of theirs.

## The dissolve

Flame's showcase dissolved its helmet (`Showcase/RenderModel`, `DXShaders/Showcase/Dissolve.frag`): a noise map, read
at the mesh's texture coordinates, says which fragments are discarded. They are those whose noise is below a
threshold that swings from 0 to 1 and back as `sin(time)` does. The band just above the threshold glows blue, so the
model crackles away and comes back. A model joins in through `Model.dissolve`, which names one of the scene's
`Dissolve`s. That holds the threshold's swing, the glow's band, color and brightness, and the material whose detail
map holds the noise.

- **The noise.** Flame's mask (`Materials/dissolve_mask.flmt`) isn't in the repository, so `dissolveNoise` in
  `flame/materials.ns` makes one: Perlin noise in three octaves, 512 texels square and tiling, stretched to reach from
  0 to 1. Most of it is near a half, as in Flame's, so the helmet loses a few specks first, then most of itself in a
  rush, while the glowing band is at its widest, then the last pieces.
- **Drawing it.** Dissolving models are drawn with the cut-out pipelines, with the noise bound beside their own
  material. The G-buffer pass discards below the threshold. So does the shadow pass, so the shadow goes too. The
  noise is read at full size only, since Flame's mask had no mipmaps. Coarser levels would even the noise out toward a
  half, and a small patch of texture coordinates would then glow all at once.
- **The glow.** Flame added a flat blue to the emission over 0.03 of the noise. Here the band is 0.07 wide, brightest
  at the cut and fading away from it. Under it the surface is burnt: black, rough and no longer metal, so the glow
  shows on its own. On a sunlit gold helmet, Flame's blue added to the surface came out lavender. The glow is a
  light blue, with a third as much green as blue and a little red, and not too bright: the filmic curve curves each
  channel on its own, so a brighter glow would go white and a purer blue would go cyan at the cut and deep blue
  where it fades. As it is, the glow is palest at the cut and deepens a little as it fades.
- **The halo.** Flame's lighting pass didn't read the emission it was given: it read the emission blurred
  (`BlurRenderer`: halved, then a Gaussian down and across, added to the original). So everything that glowed lit
  the pixels round it, and that halo is most of the glow in Flame's gif. Here `Environment.glow` does the same: the
  emission is halved and blurred across and down (`shaders/glow.frag`), and the lighting pass adds it over the lit
  image and the sky. Flame's blurred image was 8-bit, so nothing in it was brighter than 1. Scaling down to that
  keeps the halo as wide as the band, however bright the band is, and the band's color (clamping each channel would
  turn it cyan). The helmet scene's glow is 1.5, a little more than Flame's. Flame's halo, the same width on the
  screen at any distance, was far wider than what glowed once that was far off: a lantern down Sponza's hall, a few
  pixels across, glowed as a blob that hid it. So from about 12 units away, what glows glows less, by how much
  smaller its halo would be there, squared. And each of the blur's steps is read at as many points as it is pixels
  long: read once a step, something a pixel or two wide fell between them, and its halo came out in streaks.
- **Reflections.** The screen-space reflections treat a dissolving model's pieces as thin (the G-buffer marks them).
  Otherwise rays slip behind the pieces and pick up whatever is there, in grainy speckles.

## Environment maps

Flame's showcase lit its scenes with an environment map, `Materials/pure_sky.flenv`, which isn't in the repository.
That is a sky in a cube map, with copies blurred for each roughness and one for the light it sheds on matte surfaces,
made from it by `IrradianceRenderer` and its shaders. Here the castle and the helmet have one, from Poly Haven's HDR
panoramas (`nsc fetch.ns --run skies`): a partly cloudy sky with nothing under it over the castle, like Flame's pure
sky, and a park round the helmet, like the forest in Flame's gif. The other scenes keep the computed sky, which moves
with the time of day: the alley, Seoul and the cove have their dusks and nights, and inside the Sponza atrium,
where little sky shows, most of the light is the sun's, bounced (see Global illumination, below). Without the
download, the castle and the helmet have the computed sky too.

- **Reading.** `flame/environment.ns` reads Radiance `.hdr` files: 8-bit color sharing an exponent, each row
  run-length encoded, with every count checked against the file. The panorama is equirectangular: across it is all
  the way round, and down it from straight up to straight down. A 4K panorama reads in about 70 ms.
- **Preparing**, on the GPU, once, in `Renderer::setEnvironment`. The texels are decoded into a 16-bit float image
  with its mip chain (`env_decode.frag`). From that come six reflection levels at half its size, for roughness 0 to 1
  (`env_reflections.frag`). Each texel is the sky seen through GGX: 256 directions importance-sampled, each read from
  the mip whose texels are about as big as its share of the lobe, as Flame's `IrradianceSpecular` does. Last comes a
  32×16 map of the light a surface facing each way gets from the whole sky, summed over the 64-wide mip
  (`env_light.frag`).
- **The sun.** A photographed sun is bright beyond anything else: in both skies here, its texels are about 100,000
  times the sky's average. As it is, it would light everything a second time, on top of the scene's sun, and sparkle
  through the reflection levels. So the decoder dims the sky to at most 32, keeping its color, and the scene's sun
  moves to where the panorama's is: `findSun` takes the centre of the brightest texels, if the brightest is more than
  50 times the average (an overcast sky has no sun). The shadows then fall the way the photograph's do.
  `Environment.mapTurn` turns a map round y: the castle's keeps the sun over the courtyard, and the helmet's puts the
  shadow where the camera sees it.
- **Lighting.** The ambient light comes from the map in place of the computed sky (`shaders/sky.glsl`): diffuse from
  its light map, and specular from the reflection level for the surface's roughness, which screen-space reflections
  still replace where they find something on screen. The lighting pass draws the panorama behind everything, with the
  sun's disc where it is. A photograph has one time of day, so T and G, and `--hour`, take a scene off its map
  (`Scene::leaveMap`), back to the computed sky and its own sun.

## Global illumination

Flame's ambient light came from the sky alone. A surface deep in Sponza's arcades was lit as if the whole sky it
faced were open to it, and only the ambient occlusion darkened its corners. Here Sponza is lit by the light that
bounces round it instead. This is dynamic diffuse global illumination (Majercik, Guertin, Nowrouzezahrai and
McGuire, 2019): a grid of probes, each tracing rays round it and keeping the light they bring back. DDGI traces them
with ray tracing hardware. Here they are marched through a distance field of the scene in compute shaders, so any
Vulkan 1.3 GPU runs it. The code is in `flame/gi.ns`, `Renderer::buildGlobalIllumination` and
`updateGlobalIllumination`, and `shaders/gi*`. Below is Sponza's view 1 without it and with it:

<img src="docs/gallery/gi-off.jpg" width="440"> <img src="docs/gallery/gi-on.jpg" width="440">

- **The distance field** is made on the GPU, once, when the scene loads (`gi_voxelize.comp` and `gi_flood.comp`).
  The static meshes are voxelized: not those that move, dissolve or are skinned. Each triangle offers the voxels
  round it its distance and its color, packed together into 32 bits, and an atomic minimum keeps the nearest. A
  second pass writes the winner's normal. Jump flooding (Rong and Tan, 2006) then grows the field from those
  surface voxels: each pass looks half as far as the one before, from half the volume down to the next voxel. A
  scene gets at most 8 million voxels; Sponza's are 0.42 units wide.
- **The probes**, about 10,000 of them: 33 by 15 by 21 in Sponza, 4.2 units apart (`gi_probes.comp`). A probe too
  near a surface is moved away from it, up the field's gradient. A probe is switched off if it is inside something:
  a quarter or more of 64 rays meet the backs of surfaces. It is also switched off if no surface is near enough to
  read it.
- **Tracing** (`gi_trace.comp`). Each probe traces 128 rays, spread evenly over the sphere (spherical Fibonacci) and
  turned at random each update. A ray that meets a surface brings back its color times the light on it. That is the
  sun's light, with a soft shadow marched toward the sun, plus the probes' own light from their last update, so each
  update adds a bounce. In the gallery, the lamps' light too (see The gallery, below). A ray that leaves the scene
  brings back the sky's light, or the environment map's under one.
  The renderer draws both sides of everything, and some of Sponza's faces are the wrong way round, so a ray lights
  whichever side it meets.
- **Blending** (`gi_blend.comp`). The rays are blended into each probe's irradiance, an octahedral map 6 texels
  square, and its distances to what is round it, 14 texels square, in two atlases. Each update keeps 95% of what the
  probe held, or as little as 70% where the light changed a lot. The noise of 128 rays averages out over the updates.
- **When.** As the scene loads, every probe is updated 48 times, so they settle; that takes about a second. After
  that, 1,536 probes are updated each frame in turn, so the whole grid every seven frames. That costs about 3 ms a
  frame on a laptop's RTX 3050.
- **Lighting** (`shaders/gi.glsl`). The lighting pass takes a surface's diffuse ambient light from the 8 probes
  round it, trilinearly. Each probe is weighted by how much it faces the surface and by whether it can see the
  surface: Chebyshev's bound on its distances, as variance shadow maps do, so light doesn't leak through walls. The
  point looked up is pushed off the surface a little, along its normal and toward the camera. The specular ambient
  light is the sky along the mirror direction. It is dimmed by as much as the probes find the sky hidden, and rough
  surfaces take the probes' light itself.
- **Probes that are off.** A probe inside a wall is left out, and the others round the surface share its weight. A
  probe off because nothing is near it leaves its share to the sky's light, as the rays of a probe out in the open
  would have brought back. At first both kinds left theirs to the sky. A thick wall holds as many as half the probes
  round the surfaces beside it, so those surfaces were lit half as if outdoors: brighter and bluer than the vault and
  floor round them, as if light leaked in. The galleries' outer walls showed it most.
- **Sponza's stone.** Flame's level names one material, brick, for everything, and Sponza used to be a deep red
  brick. That sends back a quarter of the red light on it and a twentieth of the green and blue, so the light
  bouncing round the arcades was nearly gone by the time it reached their vaults and bays, and they came out black.
  A path tracer marched through the same field, with four bounces and no probes, found them just as dark, so the
  probes were right and the brick was the trouble. Sponza is now built of its own stone (see Sponza, above), or,
  until that's downloaded, of pale sandstone with paler floor tiles. Its own stone sends back about a fifth of the
  light, where the sandstone sent back half, so its arcades are darker than the stand-ins' were, as the real
  atrium's are. Levels opened with `--map` keep the brick.
- **Exposure.** Without global illumination, the ambient light is the sky's, dimmed by `Environment.ambient` (0.35),
  which stands in for how much of the sky is hidden. The rays find that out for themselves, so they take the sky as
  bright as it is drawn. The atrium then comes out as dark next to the open sky as it really is: its arcades get a
  small part of the light on the sunlit floor, and no one exposure shows both. So Sponza's camera adapts, as eyes do
  (`Environment.autoExposure`, `Renderer::meter` and `shaders/meter.comp`). Each frame, a compute pass meters the
  lit image: the geometric mean of its brightness at 64 by 64 points, weighted toward the middle. The exposure moves
  toward what makes that 0.08, over a second or so, faster into the light than out of it. It stays between a
  quarter of the scene's exposure and 16 times it. Once the sun is down, it aims lower, down to a quarter as bright
  at night, so that night stays night.
- **Sponza's sun.** It used to cross the atrium's narrow opening, and reached the floor at no hour. The floor is what
  lights the arcades, so the sun is turned now: its bearing is 49° instead of 160°, and round midday it shines along
  the atrium onto the floor.

Key 8 toggles global illumination, and `--off gi` starts without it. Sponza and the gallery have it, as does any
level opened with `--map`; the other scenes don't yet. Its limits:

- Only static meshes are in the field. People and moving things are lit by the probes, but cast no bounce light or
  shadow into them.
- Small and thin things are coarse in the voxels, so the light they bounce is only roughly where they are.
- The light is diffuse only. Reflections still come from the sky, dimmed by the probes, and from the screen.
- When T and G run the day fast, the bounced light lags behind the sun: the grid takes seven frames to update, and
  each update keeps most of what the last one found.
- The deepest corners, the bays off the arcades and the tops of the arches over them, are still dim. They are dim
  for real (the path tracer finds them so), and the filmic curve darkens what is dim further.
- A surface takes the light of probes a couple of units in front of it, which see more of what it faces. A wall
  facing the arches across a gallery comes out about a fifth brighter than the path tracer finds it.

## The gallery

An art gallery, built in code (`scenes/gallery.ns`) to show the renderer's light and materials, and global
illumination above all. Three rooms open into each other in a row, 50 m long, 14 m deep and 7.5 m high:

- **The sun hall**, in the middle. Four tall south windows let the afternoon sun in across a polished marble floor,
  under a beamed ceiling. On a black granite plinth stand twelve spheres, each of another material: gold, copper,
  chrome, brushed aluminium, iron, car paint, porcelain, black lacquer, jade, marble, walnut and terracotta. Four
  blocks in relief (cut stone, brick, cobbles and boards) stand on a low stand, and the helmet turns and dissolves on
  a pedestal. Three paintings hang on a deep red wall, with benches before them, and track lights hang over it all
  for the evening.
- **The studio**, to the east, with grey walls and a black epoxy floor that mirrors what is in it. The car turns on a
  steel disc under a big softbox, between a warm strip light on one side and a cool one on the other, with a band of
  light low along the far wall. A chrome sphere and a black lacquer one reflect them.
- **The color room**, to the west. A Cornell box stands open to the room, red on the left, green on the right and
  white inside, with two white blocks, lit from a panel in its ceiling. Along the north wall, seven neon tubes in four
  colors stand over a black pool that mirrors them.
- **The courtyard**, outside the windows: a paved terrace, a lawn, a reflecting pool and sandstone walls.

The hall's lights are spot lights; the studio's softboxes, the box's panel and the tubes are rectangle lights, each
with a glowing panel. By day the hall is lit mostly by the sun patches on its floor, bounced. The side rooms have no
windows and get only what comes through their doorways, so the camera adapts from room to room
(`Environment.autoExposure`). Hold T, or start at `--hour 21`, and after dark the gallery's own lights light it.

**The lamps' light, bounced.** Global illumination bounced only the sun's and the sky's light. With
`Environment.bounceLamps`, which the gallery sets, a probe's ray brings back the light of the lamps, spot lights and
rectangle lights on what it meets too (`gi_trace.comp`). Each ray picks one light at random, weighted by how much each
would light the point, and marches a shadow ray toward it through the distance field. The rest of the 128 rays, and
the updates after, average out the choice. Their direct light still has no shadows (only the sun's does), but their
bounced light has. Below is the Cornell box at night without global illumination and with it: the panel's light
bounces off the floor onto the box's ceiling, and the red and green walls color the blocks.

<img src="docs/gallery/lamps-off.jpg" width="440"> <img src="docs/gallery/lamps-on.jpg" width="440">

Building the gallery turned up two faults in global illumination, now fixed:

- **Probes outside the voxels.** The grid's outermost probes sit on the scene's bounds or just past them, and the
  voxels covered only the bounds. In the gallery, the bottom layer of probes, under the floors, and the top layer,
  above the roof, were outside them. A ray that started outside the voxels counted as having left the scene, so
  every ray of those probes met the sky. Their distances then said nothing was near them in any direction, and
  Chebyshev's bound let them light the rooms through the floor and the roof, as if they could see them. Now the
  voxels cover every probe (`giGrid`). A probe at their edge, pushed off a surface, can still end up just outside
  them, so a ray that starts outside is traced from where it enters them (`giTrace`). The color room, which has no
  windows, came out many times brighter than a path tracer through the same field finds it; now they agree.
- **A rectangle lighting its own panel.** A ray that meets a rectangle light's panel meets it a voxel or so in front
  of it, where the rectangle lights it nearly as brightly as it glows. The rectangle's light was counted twice
  there: once on the panel, and once directly on everything the panel's light reaches. The panels are small, so few
  rays met them, and each that did brought back a lot. The probes near the neon tubes came out in blotches of the
  tubes' colors. A rectangle's light now leaves out points on its own panel.

## What maps to what

| Flame (C++) | Here | |
|---|---|---|
| `Core/Math` (TVector, TQuaternion, TMatrix4, FTransform, AABB) | `flame/math.ns` | column-major `Mat4`, left-handed like Flame (x right, y up, z forward), Vulkan's 0 to 1 depth |
| `ContentSystem/ImportScripts` (IS_Mesh, IS_RiggedMesh, IS_AnimationSequence, IS_Level) | `flame/content.ns` | `.fl3d`, `.fl3d.anim` and `.flen` readers, which check every count and index against the file; meshes' coarser versions |
| `GameSystem/Animation` (Skeleton, SkeletonPose, AnimationComponent) | `flame/animation.ns` | keyframes sampled with slerp; skinning matrices for the GPU; how fast a walk clip carries its model |
| `GameSystem/EntityComponent`, `GameSystem/Common/Scene` | `flame/scene.ns` | components are plain structs, and entity types are structs made of them, kept in a NightSummit `Bag` (archetype tables, like Flame's EntityWorld); walkers on routes |
| `GameSystem/Material`, `.flmt` files | `flame/materials.ns` | materials drawn in code from a description (a pattern, colors, roughness, metal, relief); the levels' `.flmt` files aren't in the repository |
| `FlameRI` | `flame/rhi.ns` | textures with mip chains, samplers, descriptor sets and pipelines, over NightSummit's `vulkan` library |
| `Renderer/Deferred`, `DXShaders/Renderer` | `flame/renderer.ns`, `shaders/` | the deferred renderer |
| `Showcase/RenderModel`, `DXShaders/Showcase/Dissolve.frag` | `Dissolve` in `flame/scene.ns`, `dissolveNoise` in `flame/materials.ns`, `shaders/gbuffer.frag` and `shadow.frag` built with `-DCUTOUT` | the dissolve |
| `Renderer/Effects/BlurRenderer`, `DXShaders/Renderer/PostProcess/GaussianBlur*` | `Renderer::renderGlow`, `shaders/glow.frag` | emission's glow |
| `GameSystem/Environment/EnvironmentMap`, `Renderer/Environment/IrradianceRenderer`, `DXShaders/Utilities/PBR/Irradiance*` | `flame/environment.ns`, `Renderer::setEnvironment`, `shaders/env_*.frag` and `sky.glsl` | environment maps, from HDR panoramas |
| | `flame/gi.ns`, `Renderer::buildGlobalIllumination` and `updateGlobalIllumination`, `shaders/gi*` | global illumination from probes traced through a distance field (DDGI) |
| | `flame/ocean.ns`, `Renderer::buildOcean` and `updateOcean`, `shaders/ocean*` | the cove's sea: waves from a spectrum, summed by inverse FFTs on the GPU |
| | `Renderer::meter`, `shaders/meter.comp` | automatic exposure: the lit image metered, and the exposure adapting as eyes do |
| | `flame/gltf.ns` | glTF 2.0 models, as `.gltf` or `.glb`: meshes, node transforms, metallic-roughness materials, skins and animations, mirrored into Flame's left-handed space |
| `Showcase`, `GameScripts/PlayerScript` | `showcase.ns`, `scenes/` | the window, the options and the first-person camera; the seven scenes, and in `scenes/common.ns` what they share |
| | `scenes/lettering.ns` | Hangul syllables, Latin capitals and digits as strokes, for neon and painted signs |
| | `scenes/people.ns` | Seoul's people: the characters, dressed, walking and standing |
| | `flame/ltc.ns`, `fit-ltc.ns`, `shaders/area.glsl` | the rectangle lights' table (linearly transformed cosines), fitted to GGX; their diffuse light, which global illumination shares |
| | `fetch.ns` | downloads the alley's, Seoul's and the cove's assets and two skies from Poly Haven, Seoul's people from Poly Pizza, and Sponza's own model from Khronos' glTF samples |

## A frame

The frame follows `DeferredRenderer::Render`:

1. **Staging.** The camera, lights and shadow cascades go into one buffer per frame in flight, which the shaders
   read through its address. The joint matrices of every rigged model go into another. Where the scene has global
   illumination, the next 1,536 of its probes trace their rays through the distance field, and blend what they
   bring back into their irradiance and distances. Where it has a sea, its waves are turned on to the moment and
   summed by inverse FFTs.
2. **Shadows.** The sun has four cascades of variance shadow maps (depth and depth squared). Each cascade is
   fitted to a sphere around its slice of the view, so its size doesn't change as the camera turns, and moved
   in whole shadow-map texels, so it doesn't shimmer as the camera moves. The slices step between even and
   geometric splits, which keeps more resolution near the camera. Flame splits the view evenly and fits a box,
   which does neither. Depth is clamped rather than clipped, so the keep, 130 units tall, still casts its whole
   shadow into a cascade whose box ends well below its top. Far off, coarser versions of the meshes stand in, and
   in each cascade, versions whose cells are no wider than two of its texels. When the sun is down, the cascades
   are only cleared.
3. **G-buffer.** View-space normals, albedo, roughness/metallic/occlusion and emission are written for static and
   GPU-skinned geometry. Materials with relief get parallax occlusion mapping. Where a mesh's tangents are
   degenerate, the tangent frame is rebuilt from screen-space derivatives. Many of the meshes have such tangents,
   and Flame's shader turns them into black pixels. Layered ground mixes three materials by the weights in its mesh
   and by their height maps. Cut-out materials, such as leaves on cards, are drawn after the rest, with pipelines of
   their own that discard where the alpha map is below half, and so are models that dissolve. Everything else keeps
   early depth testing. A sea's surface is drawn last.
4. **Ambient occlusion** from depth and normals, blurred.
5. **Lighting.** Flame's metallic/roughness BRDF lights the G-buffer for the sun, point and spot lights, into an HDR
   image. Rectangle lights are integrated over linearly transformed cosines. Only the 64 nearest point lights and the
   64 nearest rectangle lights whose reach is in view are passed in (in view or not, where their light bounces: the
   probes need them all). Ambient light comes from the environment map,
   where the scene has one: diffuse from its light map, and specular from its reflection level for the surface's
   roughness. Otherwise it comes from the sky and the ground: diffuse from the hemisphere a surface faces, and
   specular from the sky along the mirror direction. Where the scene has global illumination, the diffuse part
   comes instead from the 8 probes round the surface that can see it, and the specular part is dimmed where they
   find the sky hidden. The specular term uses the split-sum fit for its strength and is hidden where the ambient
   occlusion says the surroundings are close. Fog is applied and the sky (the panorama, if there is one) is drawn
   behind everything. Where the scene has it, the emission's glow is added over both: the emission, halved and
   blurred just after the G-buffer is drawn, what's far off fading.
6. **Reflections.** For smooth surfaces, the mirror ray is marched through the depth buffer. Where it meets
   something on screen, what the lighting pass drew there replaces the sky the ambient term assumed. Going behind
   what's drawn isn't meeting it: from the camera, a ray off the floor beyond a pillar goes behind the pillar, which
   mustn't show in the floor there. So a ray meets a surface only where it goes less than 0.3 m behind it. Where it
   goes behind something during a step, the step is searched for the place. If the depth on screen jumps there, at
   the edge of something nearer, the ray passes behind it and goes on. A ray that went into something no nearer
   than its start (a hull, from the water) and meets nothing after shows that. One left hidden behind something
   nearer keeps the sky, since what it would meet isn't on screen. Rays pass behind the pieces of a model that is
   dissolving, which are thin, and over the sea's waves.
7. **Post-processing.** Bloom is downsampled over six levels and added back on the way up. The first level
   averages by brightness (Karis), so a single bright pixel doesn't flicker. Where the scene's camera adapts
   (Sponza's and the gallery's), the lit image is metered, and the exposure moves toward what it asks. Exposure and
   the ACES filmic curve then produce an sRGB image, and FXAA writes the result to the window or to the image being
   saved. The curve works on each channel on its own, so whatever is much brighter than the screen can show goes
   white. Where a scene asks (Sponza), the bright keep some of their color: the curve is mixed toward the curve of
   their brightest channel, the others kept in proportion.

## Differences from Flame

- **Stand-ins.** SSAO replaces HBAO+ (NVIDIA's library) and FXAA replaces SMAA. Each material is the same four maps
  a `.flmt` holds, made from noise and one of fifteen patterns (`Surface` and `Pattern` in `flame/materials.ns`). A
  level's materials are picked from the words in their names (brick, grass, gold, steel, wood, cloth...). Sponza's
  level names only two materials, brick and grass, so the showcase draws Sponza's own model in its place, with its
  textures (see Sponza); until that's downloaded, it builds Sponza of pale sandstone with tiled floors. Environment
  maps are Poly Haven's HDR panoramas in place of Flame's cube maps, which aren't in the repository; what Flame's
  `IrradianceRenderer` made from them is made in much the same way when a scene loads.
- **Added.** Screen-space reflections, which Flame has but leaves disabled. A time of day (`Daylight` in
  `flame/scene.ns`) moves the sun and colors it and the sky, through dusk into night. There are flickering lights,
  too. glTF models with JPEG and PNG textures (decoded by NightSummit's `std::image`), static batching, and wet
  surfaces. Coarser meshes for distance and shadows, made by vertex clustering when a scene loads. Layered ground,
  cut-out foliage, and draw distances for small things. Rectangle lights (linearly transformed cosines, with the
  table fitted here) and bloom. Rigged and animated glTF characters, and walkers that follow routes at the pace of
  their walk. Global illumination: probes whose rays are traced through a distance field. Automatic exposure, which
  adapts as eyes do. An FFT ocean.
- **Left out.** PhysX, the Ultralight UI, atmospheric scattering (a sky gradient takes its place), particles, the
  editor and FlameEncoder.
- **Fixed.** `DistributionGGX` in Flame's BRDF multiplied its numerator by `NdotH`, which darkens highlights; this
  port uses `a²` alone. Point and spot lights fade to zero at their cutoff instead of ending in a visible ring.
  Flame's CPU-side `Mat4 * Mat4` computes `(r·l)ᵀ`; the port uses the ordinary product, and converts where files
  store matrices. Some animations store their keyframes out of order (cyborg's run 0, 128, 163, 81, 29...), and
  the loader sorts them by time.
- **The skinning convention**, worked out from the files: matrices are stored column by column, keyframes are
  relative to the parent joint, bind poses are in model space, and a joint's skinning matrix is its model-space
  pose times its inverse bind pose. Animation times are Blender frames, played at 24 per second.

## The rigged models

`dude`, `cyborg` and `dummy` animate cleanly, and the showcase uses them. `flame/animation.ns` has tests that skin
`dude` and `idle` and check the mesh doesn't tear. `idle` skins cleanly too, but its clip barely leaves the bind
pose, so it would stand in a T. The other rigs don't work in Flame's format either:

- `spiderman`: its skeleton is in centimeters with z up, around a mesh 1.9 units tall with y up. The file was
  exported without the armature's transform. `loadRiggedMesh` refuses it and says why.
- `faller` is in centimeters too, 190 units across.
- `untitled` and `taunt` stretch whichever way their matrices are read. A tenth of their edges change length by more
  than 1% of the model's size (4% for `taunt`), against at most 0.4% for the four above. In motion they come
  apart. `taunt`'s clip has cyborg's skeleton, but on cyborg's mesh it twists the body.
- `test` weights vertices to joints that don't exist, which the loader reports.

## Credits

The alley's, Seoul's and the cove's models and textures are from [Poly Haven](https://polyhaven.com), released as
CC0; the cove's are its "Smuggler's Cove" collection and three of its ground textures. So are the castle's and the
helmet's skies: `kloofendal_48d_partly_cloudy_puresky` and `park_parking`. They are not part of this
repository: `fetch.ns` downloads them into `assets/`, which git ignores. Each asset is in a folder named after it,
and Poly Haven's page for it is `https://polyhaven.com/a/<name>`.

Sponza is Crytek's Sponza model (by Frank Meinl, modified by Morgan McGuire), with Alexandre Pestana's PBR
textures, as Khronos keeps it in its [glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Sponza).
It is not CC0: it is under the CRYENGINE Limited License Agreement (`assets/Sponza/LICENSE.md`, which `fetch.ns`
downloads with it), and it is not part of this repository either.

Seoul's people are characters from [Quaternius](https://quaternius.com)' Ultimate Modular Men and Women packs,
downloaded from [Poly Pizza](https://poly.pizza) into `assets/people/`. All are CC0 but one: the woman in the suit
is "Suit" by Quaternius ([poly.pizza/m/sOUciDsoVV](https://poly.pizza/m/sOUciDsoVV)), licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
