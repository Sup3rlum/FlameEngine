// Shared by every pass: the frame's data (FrameData in flame::renderer, laid out the same way: only vec4 and mat4,
// so std430 adds no padding) and each draw's push constants. Port of DXShaders/Utilities and the cbuffers of the
// deferred shaders; a buffer address in the push constants stands in for D3D's constant buffer slots.
#extension GL_EXT_buffer_reference : require


#define MAX_DIR_LIGHTS 4
#define MAX_POINT_LIGHTS 64
#define MAX_SPOT_LIGHTS 8
#define MAX_AREA_LIGHTS 64
#define MAX_DISSOLVES 8
#define CASCADES 4
#define PI 3.14159265

struct DirectionalLight { vec4 direction; vec4 radiance; };            // world direction; rgb color, a intensity
struct PointLight { vec4 positionRadius; vec4 radiance; };              // world position, radius; color, intensity
struct SpotLight { vec4 positionRadius; vec4 direction; vec4 radiance; vec4 aperture; }; // aperture: size, sharpness
// A glowing rectangle: world center, range; half its sides (right.w: 1 if it shines both ways); color, intensity.
// It shines along right x up.
struct AreaLight { vec4 centerRange; vec4 right; vec4 up; vec4 radiance; };
// A model cut away where its noise is below a threshold: the threshold, how far above it the band glows, how many
// times over the noise repeats on the mesh's uvs; the glow's color and brightness.
struct Dissolve { vec4 cut; vec4 glow; };

layout(buffer_reference, std430, buffer_reference_align = 16) readonly buffer FrameData
{
    mat4 view;
    mat4 projection;
    mat4 inverseView;
    mat4 inverseProjection;
    vec4 cameraPosition;      // world
    vec4 params;              // near, far, time, exposure
    vec4 counts;              // directional, point, spot lights; parallax steps
    vec4 fog;                 // start, end, thickness, ambient strength
    vec4 skyColor;            // the sky overhead (rgb) and how bright it is (a)
    vec4 horizonColor;
    vec4 groundColor;
    vec4 shadowParams;        // light bleeding reduction, minimum variance, cascade blend, shadow strength
    mat4 cascadeViewProjection[CASCADES];
    vec4 cascadeSplits;       // the view-space depth each cascade reaches
    DirectionalLight dirLights[MAX_DIR_LIGHTS];
    PointLight pointLights[MAX_POINT_LIGHTS];
    SpotLight spotLights[MAX_SPOT_LIGHTS];
    vec4 extra;               // area lights, bloom's strength, emission's glow's strength, highlights' hue kept
    AreaLight areaLights[MAX_AREA_LIGHTS];
    Dissolve dissolves[MAX_DISSOLVES];
    vec4 environment;         // the environment map's brightness (0: none, the sky's gradient instead), how far it is
                              // turned right round y; then unused
    vec4 giProbes;            // global illumination (gi.glsl): where the first probe is (xyz), how far apart they are
    vec4 giCounts;            // how many probes along x, y and z; 1 if it is on (w)
    vec4 giVolume;            // the voxels' corner (xyz) and width (w)
    vec4 giVolumeSize;        // how many voxels along x, y and z; probes in a row of the atlases (w)
    vec4 giParams;            // how far to move a surface toward its normal and toward the eye before seeking probes;
                              // the farthest a probe's distances reach; then unused
    vec4 exposure;            // automatic exposure (meter.comp): how bright the middle of the view is made (0: off,
                              // params.w is the exposure), seconds since the last frame, the lowest and highest
};

layout(buffer_reference, std430, buffer_reference_align = 16) readonly buffer Joints { mat4 m[]; };

// (passes with push constants of their own define OWN_PUSH first: the ocean's, ocean.glsl)
#ifndef OWN_PUSH
layout(push_constant) uniform Draw
{
    mat4 world;
    FrameData frame;
    Joints joints;
    vec4 material;            // emissive strength, parallax scale, uv scale, cascade (shadow passes) or flow (water)
    vec4 surface;             // wet below this world height (x), over a band this deep (y; 0: never wet); how much
                              // the texture is varied at larger scales (z: ground); which of the frame's dissolves
                              // cuts it away, plus one (w; 0: none)
    vec4 layers;              // a layered ground's second and third layers' uv scales, and 1 (z; 0: not layered);
                              // 1 if its albedo's alpha cuts it out (w: the cut out pipelines)
} draw;

// How far above its dissolve's threshold this draw's noise is at `uv` (its own uvs, the material's scale taken out
// again), from the noise map `noise`: below 0, cut away. Far above if nothing dissolves it. (The full size map, as
// Flame's had no others: the coarser ones even the noise out toward a half, which would leave a small or stretched
// patch of uvs all in the glowing band at once; and the shadow passes cut where the camera's does.)
float dissolveAbove(sampler2D noise, vec2 uv)
{
    int d = int(draw.surface.w + 0.5) - 1;
    if (d < 0) { return 1e9; }
    vec4 cut = draw.frame.dissolves[d].cut;
    return textureLod(noise, uv / draw.material.z * cut.z, 0.0).r - cut.x;
}
#endif
