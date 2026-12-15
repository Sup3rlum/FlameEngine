#version 460
// One level of an environment map's reflections (Renderer::setEnvironment; Flame's IrradianceSpecular): the sky as a
// surface of roughness draw.material.x reflects it, seen square on, by importance sampling GGX (Karis, "Real Shading
// in Unreal Engine 4", 2013). Each sample reads the sky's mip level whose texels are about as big as the share of
// the lobe the sample stands for, so that a few hundred are enough without speckling (Colbert and Krivanek, "GPU-
// Based Importance Sampling", 2007). At roughness 0, the sky itself, at mip level draw.material.y (this level's size).
#include "common.glsl"
#include "panorama.glsl"

layout(set = 0, binding = 0) uniform sampler2D sky;
layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

const uint SAMPLES = 256u;

void main()
{
    vec3 n = panoramaDirection(vUv);
    float roughness = draw.material.x;
    if (roughness <= 0.0)
    {
        outColor = vec4(textureLod(sky, vUv, draw.material.y).rgb, 1.0);
        return;
    }
    float a = roughness * roughness;
    vec3 side = normalize(cross(abs(n.y) < 0.999 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), n));
    vec3 other = cross(n, side);
    vec2 size = vec2(textureSize(sky, 0));
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (uint i = 0u; i < SAMPLES; i++)
    {
        // a half vector, as GGX spreads them (Hammersley's points), and the direction it reflects the view into
        vec2 xi = vec2(float(i) / float(SAMPLES), float(bitfieldReverse(i)) * 2.3283064365386963e-10);
        float phi = 2.0 * PI * xi.x;
        float cosTheta = sqrt((1.0 - xi.y) / (1.0 + (a * a - 1.0) * xi.y));
        float sinTheta = sqrt(1.0 - cosTheta * cosTheta);
        vec3 h = side * (sinTheta * cos(phi)) + other * (sinTheta * sin(phi)) + n * cosTheta;
        vec3 l = 2.0 * dot(n, h) * h - n;
        float nl = dot(n, l);
        if (nl <= 0.0) { continue; }
        // its share of the sphere (1 / (samples * pdf), the pdf D / 4 with the view along the normal), and a texel's
        // where it lands (smaller toward the poles)
        float q = cosTheta * cosTheta * (a * a - 1.0) + 1.0;
        float pdf = a * a / (PI * q * q) * 0.25;
        float share = 1.0 / (float(SAMPLES) * pdf + 1e-4);
        float texel = (2.0 * PI / size.x) * (PI / size.y) * max(sqrt(1.0 - l.y * l.y), 1e-3);
        float lod = max(0.5 * log2(share / texel) + 1.0, 0.0);
        sum += textureLod(sky, panoramaUv(l), lod).rgb * nl;
        total += nl;
    }
    outColor = vec4(sum / max(total, 1e-6), 1.0);
}
