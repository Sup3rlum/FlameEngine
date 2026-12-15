#version 460
// Emission's glow (Flame's BlurRenderer, over its emissive target): the G-buffer's emission at half size, blurred by a
// Gaussian across and then down (draw.material.xy: a step, in uvs; one of them 0), for the lighting pass to add round
// whatever glows. (Flame's was 8-bit, so nothing in it was brighter than 1. Scaling down to that keeps the glow round a
// thing as wide as the thing, however bright it is, and scaling rather than clamping each channel keeps its color:
// clamped, a bright blue with a little green in it would glow cyan.)
#include "common.glsl"

layout(set = 0, binding = 0) uniform sampler2D source;
layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

const int REACH = 5;            // taps each way
const float SPREAD = 2.0;       // the Gaussian's deviation, in steps

void main()
{
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int i = -REACH; i <= REACH; i++)
    {
        float w = exp(-float(i * i) / (2.0 * SPREAD * SPREAD));
        vec3 c = texture(source, vUv + draw.material.xy * float(i)).rgb;
        sum += c / max(1.0, max(c.r, max(c.g, c.b))) * w;
        total += w;
    }
    outColor = vec4(sum / total, 1.0);
}
