// Shared by the ocean's passes (flame::ocean): what they read about it each frame (OceanData there, member for
// member), and their push constants: the frame's data, the ocean's, and a pass's own parameters.
#define OWN_PUSH
#include "common.glsl"

#define N 256                   // the cascades' tiles, N by N (OCEAN_SIZE)
#define OCEAN_CASCADES 3
#define GRAVITY 9.81
#define PERIOD 200.0            // seconds after which the sea comes round again (OCEAN_PERIOD)

layout(buffer_reference, std430, buffer_reference_align = 16) readonly buffer OceanData
{
    vec4 patches;       // the cascades' tiles' sides (m); choppiness
    vec4 grid;          // rings drawn, the angle between the points round a ring, how high the camera is over the
                        // water (the rings' scale), points round a ring
    vec4 center;        // the grid's center (x, z); the still water's height; the time (in PERIOD)
    vec4 shore;         // the shore's grid: its corner (x, z), how far it reaches along x and z
    vec4 deep;          // the water's color where deep; how readily crests break into foam
    vec4 shallow;       // and near the shore; as far down as the ground shows (m)
    vec4 scatter;       // light through the crests; how deep the water is where waves break on the shore
};

layout(push_constant) uniform Push
{
    FrameData frame;
    OceanData ocean;
    vec4 params;        // the pass's: an FFT's direction (x: 0 along rows, 1 down columns); the surface's waves (x:
                        // 1, or 0 for still water)
} push;

vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }

// i times a complex number
vec2 timesI(vec2 a) { return vec2(-a.y, a.x); }

// What the shore's grid says at `place` (x, z): how deep the water is, and how much of the waves reach it. Past its
// edges, open sea.
vec2 shoreAt(sampler2D shoreMap, vec2 place)
{
    if (push.ocean.shore.z <= 0.0) { return vec2(1000.0, 1.0); }
    vec2 uv = (place - push.ocean.shore.xy) / push.ocean.shore.zw;
    if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) { return vec2(1000.0, 1.0); }
    return textureLod(shoreMap, uv, 0.0).xy;
}
