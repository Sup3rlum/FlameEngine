#version 460
// Bloom's way down: each level half the size of the last, by Jimenez's thirteen taps ("Next Generation Post
// Processing in Call of Duty: Advanced Warfare", 2014), which don't flicker as small bright things move. The first
// level, from the HDR image, weighs each group of four taps by how dark it is (Karis' average), so that one pixel
// far brighter than the rest doesn't bloom on its own (draw.material.x: 1 for the first level).
#include "common.glsl"

layout(set = 0, binding = 0) uniform sampler2D source;
layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

float darkness(vec3 c) { return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722))); }

vec3 tap(vec2 offset) { return min(texture(source, vUv + offset).rgb, vec3(60000.0)); }

void main()
{
    vec2 t = 1.0 / vec2(textureSize(source, 0));
    vec3 a = tap(t * vec2(-2.0, -2.0));
    vec3 b = tap(t * vec2(0.0, -2.0));
    vec3 c = tap(t * vec2(2.0, -2.0));
    vec3 d = tap(t * vec2(-1.0, -1.0));
    vec3 e = tap(t * vec2(1.0, -1.0));
    vec3 f = tap(t * vec2(-2.0, 0.0));
    vec3 g = tap(vec2(0.0));
    vec3 h = tap(t * vec2(2.0, 0.0));
    vec3 i = tap(t * vec2(-1.0, 1.0));
    vec3 j = tap(t * vec2(1.0, 1.0));
    vec3 k = tap(t * vec2(-2.0, 2.0));
    vec3 l = tap(t * vec2(0.0, 2.0));
    vec3 m = tap(t * vec2(2.0, 2.0));
    // five groups of four: the middle one counts half, each corner one an eighth
    vec3 groups[5] = vec3[5]((d + e + i + j) * 0.25, (a + b + f + g) * 0.25, (b + c + g + h) * 0.25,
                             (f + g + k + l) * 0.25, (g + h + l + m) * 0.25);
    float weights[5] = float[5](0.5, 0.125, 0.125, 0.125, 0.125);
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int n = 0; n < 5; n++)
    {
        float w = weights[n] * (draw.material.x > 0.5 ? darkness(groups[n]) : 1.0);
        sum += groups[n] * w;
        total += w;
    }
    outColor = vec4(sum / total, 1.0);
}
