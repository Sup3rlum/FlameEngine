# FlameEngine
Flame is an open source game engine that I wrote my self as a way to improve knowledge of game development.

## Images

The helmet dissolving, in Flame:

<img src="https://github.com/Sup3rlum/FlameEngine/blob/30866b2bd97a95a2af32a1ddaf937f0875d172d2/Showcase/helm_dissolve.gif?raw=true" width="900" height="490">

## Flame on NightSummit

[`NightSummit/`](NightSummit) rewrites Flame's main parts in [NightSummit](https://github.com/Sup3rlum/ProjectNightSummit),
on Vulkan 1.3: the math, the asset formats, the ECS scene, skeletal animation and the deferred PBR renderer. It
reads Flame's own levels and models, and glTF, and its showcase has seven scenes. [Its README](NightSummit/README.md)
says how to build and run it. Everything below is rendered by it, with `./showcase --png`; the pairs are rendered
with and without one feature (`--off`).

### Scenes

<table>
<tr>
<td><img src="NightSummit/docs/alley.jpg" width="440"><br><sub><b>The alley</b> at 16:48, built from Poly Haven's building kits and props</sub></td>
<td><img src="NightSummit/docs/night.jpg" width="440"><br><sub>The alley at night, lit by its lamps and windows</sub></td>
</tr>
<tr>
<td><img src="NightSummit/docs/seoul.jpg" width="440"><br><sub><b>Seoul</b>: a back lane at night after rain, with people walking it</sub></td>
<td><img src="NightSummit/docs/signs.jpg" width="440"><br><sub>Seoul's signs, lettered in real Korean; each is a rectangle light</sub></td>
</tr>
<tr>
<td><img src="NightSummit/docs/cove.jpg" width="440"><br><sub><b>The cove</b>: photoscanned cliffs, a fort and ships at anchor on an FFT ocean, about 39 million triangles</sub></td>
<td><img src="NightSummit/docs/bay.jpg" width="440"><br><sub>The cove from above: the beach, the pier, and the fort on its headland</sub></td>
</tr>
<tr>
<td><img src="NightSummit/docs/lanterns.jpg" width="440"><br><sub>The cove's pier at dusk, lit by lanterns</sub></td>
<td><img src="NightSummit/docs/spheres.jpg" width="440"><br><sub><b>The castle</b>: gold and red plastic, from mirror smooth to fully rough, on polished marble</sub></td>
</tr>
<tr>
<td><img src="NightSummit/docs/dusk.jpg" width="440"><br><sub>The castle's courtyard at dusk: two cars in flake paint, and Flame's characters</sub></td>
<td><img src="NightSummit/docs/atrium.jpg" width="440"><br><sub><b>Sponza</b>, Flame's own showcase scene, in its own textures, with global illumination</sub></td>
</tr>
<tr>
<td><img src="NightSummit/docs/hall.jpg" width="440"><br><sub><b>The gallery</b>: the afternoon sun across a marble hall, bounced round it by global illumination</sub></td>
<td><img src="NightSummit/docs/colors.jpg" width="440"><br><sub>The gallery's color room at night: a Cornell box and neon tubes, their light bounced too</sub></td>
</tr>
</table>

### Rendering

<table>
<tr><th>Off</th><th>On</th></tr>
<tr><td colspan="2"><b>Cascaded variance shadow maps.</b> The sun's four cascades, each fitted to a sphere round its slice of the view and moved in whole texels, so they don't shimmer as the camera moves.</td></tr>
<tr>
<td><img src="NightSummit/docs/gallery/shadows-off.jpg" width="440"></td>
<td><img src="NightSummit/docs/gallery/shadows-on.jpg" width="440"></td>
</tr>
<tr><td colspan="2"><b>Ambient occlusion.</b> SSAO from depth and normals, blurred, in place of HBAO+: corners and contacts darken. (This pair is Sponza without global illumination, which finds most of this occlusion by itself.)</td></tr>
<tr>
<td><img src="NightSummit/docs/gallery/occlusion-off.jpg" width="440"></td>
<td><img src="NightSummit/docs/gallery/occlusion-on.jpg" width="440"></td>
</tr>
<tr><td colspan="2"><b>Screen-space reflections.</b> The mirror ray is marched through the depth buffer, and what it meets replaces the sky the ambient light assumed. Flame has them but leaves them off.</td></tr>
<tr>
<td><img src="NightSummit/docs/gallery/reflections-off.jpg" width="440"></td>
<td><img src="NightSummit/docs/gallery/reflections-on.jpg" width="440"></td>
</tr>
<tr><td colspan="2"><b>Reflections in puddles.</b> Seoul's asphalt is wet after rain. With screen-space reflections its puddles mirror the lit shopfronts and signs; without them, they hold only the sky's light.</td></tr>
<tr>
<td><img src="NightSummit/docs/gallery/puddles-off.jpg" width="440"></td>
<td><img src="NightSummit/docs/gallery/puddles-on.jpg" width="440"></td>
</tr>
<tr><td colspan="2"><b>Environment maps.</b> An HDR panorama is the sky, and the ambient light and the reflections for every roughness come from it, as in Flame; the sun stands where the photograph's does. The castle and the helmet have Poly Haven's skies, and the other scenes a computed one that moves with the time of day. This pair is the helmet with the computed sky (<code>--hour 13</code>) and with its park.</td></tr>
<tr>
<td><img src="NightSummit/docs/gallery/environment-off.jpg" width="440"></td>
<td><img src="NightSummit/docs/gallery/environment-on.jpg" width="440"></td>
</tr>
<tr><td colspan="2"><b>Global illumination.</b> Sponza is lit by the sun's light bouncing round it. A grid of probes traces rays through a distance field of the scene, and each surface takes its ambient light from the probes round it that can see it. This is dynamic diffuse global illumination (Majercik et al. 2019), with the rays marched in compute shaders instead of traced by ray tracing hardware. Flame lit everything by the open sky, however deep in the arcades it was. The camera adapts as eyes do, between the sunlit atrium and its arcades.</td></tr>
<tr>
<td><img src="NightSummit/docs/gallery/gi-off.jpg" width="440"></td>
<td><img src="NightSummit/docs/gallery/gi-on.jpg" width="440"></td>
</tr>
<tr><td colspan="2"><b>Parallax occlusion mapping.</b> Materials with relief march their height maps along the view ray: the courtyard's cobbles and the pattern blocks.</td></tr>
<tr>
<td><img src="NightSummit/docs/gallery/parallax-off.jpg" width="440"></td>
<td><img src="NightSummit/docs/gallery/parallax-on.jpg" width="440"></td>
</tr>
<tr><td colspan="2"><b>Rectangle lights.</b> Lit signs are rectangles, integrated over linearly transformed cosines (Heitz et al. 2016), with the table fitted in the port.</td></tr>
<tr>
<td><img src="NightSummit/docs/gallery/rectangles-off.jpg" width="440"></td>
<td><img src="NightSummit/docs/gallery/rectangles-on.jpg" width="440"></td>
</tr>
<tr><td colspan="2"><b>Bloom.</b> Bright light spreads into what is round it: six levels down and back up, the first averaged by brightness.</td></tr>
<tr>
<td><img src="NightSummit/docs/gallery/bloom-off.jpg" width="440"></td>
<td><img src="NightSummit/docs/gallery/bloom-on.jpg" width="440"></td>
</tr>
</table>

### Time of day

The sun moves and colors the computed sky through dusk into night (hold T and G in the showcase).

<table>
<tr>
<td><img src="NightSummit/docs/gallery/hour-1648.jpg" width="290"><br><sub>16:48</sub></td>
<td><img src="NightSummit/docs/gallery/hour-1824.jpg" width="290"><br><sub>18:24</sub></td>
<td><img src="NightSummit/docs/gallery/hour-2100.jpg" width="290"><br><sub>21:00</sub></td>
</tr>
</table>

### Skeletal animation

<table>
<tr>
<td><img src="NightSummit/docs/gallery/characters-castle.jpg" width="440"><br><sub>Flame's own rigged models (<code>.fl3d</code>), played by their <code>.anim</code> clips</sub></td>
<td><img src="NightSummit/docs/gallery/characters-seoul.jpg" width="440"><br><sub>Rigged glTF characters walking routes, at the pace that keeps their feet planted</sub></td>
</tr>
</table>

### Dissolve

The dissolve from the gif at the top, ported (`./showcase --scene helmet`). A Perlin noise map, read at the mesh's
texture coordinates, decides which fragments are discarded as a threshold swings from 0 to 1 and back. The band just
above the cut is burnt and glows light blue, with the halo Flame got by blurring its emission, and the shadow is cut away
with the model. The original's textures for the helmet aren't in the repository, so here it is polished gold.

<img src="NightSummit/docs/dissolve.gif" width="900">

## Features

### Graphics
Flame uses a deferred renderer with a PBR Metallic/Roughness workflow. Currently, the graphical features supported by the renderer are:
  - Physics based BRDF local illumination
  - CSM with Variance filtering
  - Parallax Occlusion Mapping (POMs)
  - SMAA
  - HBAO+
  - Screen Space Reflections (Currently disabled, working on improving them performance-wise)
  - HDR Rendering with ACES filimc tonemapping curves

### Environment

There is support for dynamic atmospheric scattering, however it isn't adjusted and calibrated properly. In addition to that I will be adding lens flares and support for environment/irradiance maps once I finish working on a level/environment system.

I have also developed a very flexible particle system which I have yet to use to its full potential and experiment with.

### Scene

Flame's game scene architecture is entirely based on the Entity Component System (ECS) model. It uses a custom made ECS that I specifically designed with cache optimization in mind. The system was inspired by Unity's DOTS, where entity data is tightly packed in memory buckets which are smartly allocated on the fly. Each bucket is created against an entity archetype and is represented by a chain of memory block nodes, each with the same signature. In addition, I have employed various compile time and RTTI techniques to keep the memory footprint of the system minimal, as well as to increase iteration and look up speeds of entity systems as much as possible.  

### Physics

Flame uses NVIDIA's PhysX API to simulate a physical environment. Currently only basic geometry, cooked triangle meshes and character controllers are supported. Much work is needed to integrate all of PhysX' features into flame. One of the more low-level challenges is to incorporate the API into the ECS by making use of custom heap allocators, which might actually be quite the challenge itself.

### Assets

Flame currently uses its own asset system and formats for models, materials and shaders. FlameEncoder is used for composing material, environment and effect graphs using nodes. There is also a Blender plugin that I have made which exports geometry directly into Flame's native model format FL3D.


### Editor

Currently the editor is broken. Otherwise it worked just fine, it is a WPF .NET 5 based application with hooks to the engine and a native rendering surface. Currently Interop between the engine and the editor is quite cumbersome to incorporate without a dedicated interface layer which I will work on in the future.

### Planned features

Currently the roadmap outlines itself as follows:

- Improving compute integration
- Improving atmospheric scattering shaders
- Incorporating asset compilers into editor
- Integrating more of PhysX's features

## Dependencies

  - PhysX 4.1
  - HBAO+  4.0
  - DirectX 11
  - OpenGL 4.0
  - glew32
  - libpng
  - OpenSSL
  - C# 8
  - .NET Core 3.1
  - ImageSharp

## Licensing

Please contact me for any licensing enquiries.
