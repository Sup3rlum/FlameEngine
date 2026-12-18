#version 460
// Emission's glow (Flame's BlurRenderer, over its emissive target): the G-buffer's emission at half size, blurred by a
// Gaussian across and then down (draw.material.xy: a step, in uvs; one of them 0), for the lighting pass to add round
// whatever glows. (Flame's was 8-bit, so nothing in it was brighter than 1. Scaling down to that keeps the glow round a
// thing as wide as the thing, however bright it is, and scaling rather than clamping each channel keeps its color:
// clamped, a bright blue with a little green in it would glow cyan.)
//
// Each step is read at draw.material.z points along it, no further apart than the texels they're read from, so that
// nothing thin or far away falls between them: read once a step, a lamp a pixel or two wide glowed or didn't as it
// moved across them, in blocks. And the glow is as wide on the screen at any distance, which far away is far wider
// than what glows: so the first pass (draw.material.w 1) fades what's far off, by how much smaller than this blur its
// glow would be there (SIZE), squared, for as much light as that glow's to spread over the blur's width. Otherwise a
// lantern down the hall, a few pixels across, glowed as a blob round itself and hid it.
#include "common.glsl"

layout(set = 0, binding = 0) uniform sampler2D source;
layout(set = 0, binding = 1) uniform sampler2D depthMap;
layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

const int REACH = 5;            // steps each way
const float SPREAD = 2.0;       // the Gaussian's deviation, in steps
const float SIZE = 0.09;        // how wide a glow is (its deviation, world units), as far off as it fades

// How much of the glow of what's drawn round `uv` to keep: all of it near the camera, and from where its glow would be
// narrower than the blur, as much less as its area is. (The nearest of the four depths there, so that a thing's edge,
// half it and half what's behind, fades as far as the thing does.)
float kept(vec2 uv)
{
    vec4 depths = textureGather(depthMap, uv, 0);
    float depth = min(min(depths.x, depths.y), min(depths.z, depths.w));
    if (depth >= 1.0) { return 1.0; }
    mat4 m = draw.frame.projection;
    float z = m[3][2] / (depth - m[2][2]);
    // the blur's deviation (SPREAD steps of 1/360 of the screen's height) in world units at z
    float blur = SPREAD / 360.0 * 2.0 * z / m[1][1];
    return min(1.0, SIZE * SIZE / (blur * blur));
}

void main()
{
    int n = max(1, int(draw.material.z));
    bool first = draw.material.w > 0.5;
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int i = -REACH; i <= REACH; i++)
    {
        for (int j = 0; j < n; j++)
        {
            float x = float(i) + (float(j) + 0.5) / float(n) - 0.5;
            float w = exp(-x * x / (2.0 * SPREAD * SPREAD));
            vec2 uv = vUv + draw.material.xy * x;
            vec3 c = texture(source, uv).rgb;
            c /= max(1.0, max(c.r, max(c.g, c.b)));
            if (first && max(c.r, max(c.g, c.b)) > 0.0) { c *= kept(uv); }
            sum += c * w;
            total += w;
        }
    }
    outColor = vec4(sum / total, 1.0);
}
