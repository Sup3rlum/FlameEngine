#version 460
// Bloom's way up: a level's own way down, plus the smaller level, spread over its texels by a 3x3 tent.
#include "common.glsl"

layout(set = 0, binding = 0) uniform sampler2D smaller;
layout(set = 0, binding = 1) uniform sampler2D level;
layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

void main()
{
    vec2 t = 1.0 / vec2(textureSize(smaller, 0));
    vec3 spread = texture(smaller, vUv).rgb * 4.0;
    spread += (texture(smaller, vUv + vec2(t.x, 0.0)).rgb + texture(smaller, vUv - vec2(t.x, 0.0)).rgb +
               texture(smaller, vUv + vec2(0.0, t.y)).rgb + texture(smaller, vUv - vec2(0.0, t.y)).rgb) * 2.0;
    spread += texture(smaller, vUv + t).rgb + texture(smaller, vUv - t).rgb +
              texture(smaller, vUv + vec2(t.x, -t.y)).rgb + texture(smaller, vUv + vec2(-t.x, t.y)).rgb;
    outColor = vec4(texture(level, vUv).rgb + spread / 16.0, 1.0);
}
