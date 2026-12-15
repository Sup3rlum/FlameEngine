#version 460
// Screen-space ambient occlusion, in place of HBAO+ (an NVIDIA library): how much of the hemisphere above each
// point the depth buffer shows is blocked, from samples within `radius` of it.
#include "common.glsl"

layout(set = 0, binding = 0) uniform sampler2D depthMap;
layout(set = 0, binding = 1) uniform sampler2D normalMap;

layout(location = 0) in vec2 vUv;
layout(location = 0) out float outOcclusion;

vec3 viewPosition(vec2 uv)
{
    vec4 p = draw.frame.inverseProjection * vec4(uv * 2.0 - 1.0, textureLod(depthMap, uv, 0.0).r, 1.0);
    return p.xyz / p.w;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main()
{
    float depth = textureLod(depthMap, vUv, 0.0).r;
    if (depth >= 1.0) { outOcclusion = 1.0; return; }
    vec3 p = viewPosition(vUv);
    vec3 n = normalize(textureLod(normalMap, vUv, 0.0).xyz);
    // a turn of the kernel per pixel, from a 4x4 pattern the blur afterwards evens out
    vec2 pixel = floor(gl_FragCoord.xy);
    float angle = hash(mod(pixel, 4.0)) * 2.0 * PI;
    vec3 random = vec3(cos(angle), sin(angle), 0.0);
    vec3 t = normalize(random - n * dot(random, n));
    vec3 b = cross(n, t);
    const float radius = 0.6;
    const int SAMPLES = 16;
    float blocked = 0.0;
    for (int i = 0; i < SAMPLES; i++)
    {
        // a point in the hemisphere, more of them near the center
        float fi = float(i);
        float r = (fi + 1.0) / float(SAMPLES);
        float a = fi * 2.399963 + angle;
        float z = sqrt(1.0 - (fi + 0.5) / float(SAMPLES));
        float s = sqrt(1.0 - z * z);
        vec3 dir = t * (cos(a) * s) + b * (sin(a) * s) + n * z;
        vec3 q = p + dir * radius * mix(0.1, 1.0, r * r);
        vec4 clip = draw.frame.projection * vec4(q, 1.0);
        vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
        if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { continue; }
        float sceneZ = viewPosition(uv).z;
        float range = smoothstep(0.0, 1.0, radius / abs(p.z - sceneZ));
        blocked += (sceneZ <= q.z - 0.02 ? 1.0 : 0.0) * range;
    }
    outOcclusion = 1.0 - blocked / float(SAMPLES);
}
