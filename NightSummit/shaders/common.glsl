// Shared by every pass: the frame's data (FrameData in flame::renderer, laid out the same way: only vec4 and mat4,
// so std430 adds no padding) and each draw's push constants. Port of DXShaders/Utilities and the cbuffers of the
// deferred shaders; a buffer address in the push constants stands in for D3D's constant buffer slots.
#extension GL_EXT_buffer_reference : require


#define MAX_DIR_LIGHTS 4
#define MAX_POINT_LIGHTS 64
#define MAX_SPOT_LIGHTS 8
#define MAX_AREA_LIGHTS 64
#define CASCADES 4
#define PI 3.14159265

struct DirectionalLight { vec4 direction; vec4 radiance; };            // world direction; rgb color, a intensity
struct PointLight { vec4 positionRadius; vec4 radiance; };              // world position, radius; color, intensity
struct SpotLight { vec4 positionRadius; vec4 direction; vec4 radiance; vec4 aperture; }; // aperture: size, sharpness
// A glowing rectangle: world center, range; half its sides (right.w: 1 if it shines both ways); color, intensity.
// It shines along right x up.
struct AreaLight { vec4 centerRange; vec4 right; vec4 up; vec4 radiance; };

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
    vec4 extra;               // area lights, bloom's strength; then unused
    AreaLight areaLights[MAX_AREA_LIGHTS];
};

layout(buffer_reference, std430, buffer_reference_align = 16) readonly buffer Joints { mat4 m[]; };

layout(push_constant) uniform Draw
{
    mat4 world;
    FrameData frame;
    Joints joints;
    vec4 material;            // emissive strength, parallax scale, uv scale, cascade (shadow passes) or flow (water)
    vec4 surface;             // wet below this world height (x), over a band this deep (y; 0: never wet); how much
                              // the texture is varied at larger scales (z: ground)
    vec4 layers;              // a layered ground's second and third layers' uv scales, and 1 (z; 0: not layered)
} draw;
