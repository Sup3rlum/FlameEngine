#version 460
// The ocean's surface into the G-buffer (flame::ocean): its normal from the waves' slopes, each cascade's sampled
// through its mip levels (as finely as the pixel covers), divided by how the displacement stretches the surface; the
// water's color, lighter over the ground near the shore and where light comes through the crests toward the sun
// (the lighting pass shadows it as it does the rest); and foam where the displacement squeezes the surface toward
// folding it over (where its Jacobian falls below push.ocean.deep.w, at the crests about to break), and where waves
// break on the shore.
#include "ocean.glsl"

layout(set = 0, binding = 0) uniform sampler2DArray displacements;
layout(set = 0, binding = 1) uniform sampler2DArray slopes;

layout(location = 0) in vec2 vPlace;
layout(location = 1) in vec3 vViewPosition;
layout(location = 2) in float vHeight;
layout(location = 3) in vec2 vShore;

layout(location = 0) out vec4 outNormal;     // view space
layout(location = 1) out vec4 outAlbedo;
layout(location = 2) out vec4 outDetail;     // roughness, metallic, ao; a half: the sea, which reflections on
                                             // screen don't meet (reflections.frag)
layout(location = 3) out vec4 outEmissive;

float hash(vec2 p)
{
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}

// Value noise, 0 to 1, a cell a unit.
float noise(vec2 p)
{
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
               u.y);
}

void main()
{
    float depth = vShore.x;
    float waves = push.params.x > 0.5 ? vShore.y : 0.0;
    // (the smallest waves still ruffle calm water)
    float ripples = push.params.x > 0.5 ? max(waves, 0.35) : 0.0;
    vec2 slope = vec2(0.0);
    vec3 stretch = vec3(0.0);       // dDx/dx, dDz/dz, dDx/dz
    for (int c = 0; c < OCEAN_CASCADES && push.params.x > 0.5; c++)
    {
        vec3 at = vec3(vPlace / push.ocean.patches[c], c);
        vec4 s = texture(slopes, at);
        vec4 d = texture(displacements, at);
        float w = c == OCEAN_CASCADES - 1 ? ripples : waves;
        slope += s.xy * w;
        stretch += vec3(s.zw, d.w) * w;
    }
    vec3 normal = normalize(vec3(-slope.x / max(1.0 + stretch.x, 0.2), 1.0, -slope.y / max(1.0 + stretch.y, 0.2)));
    float jacobian = (1.0 + stretch.x) * (1.0 + stretch.y) - stretch.z * stretch.z;

    vec3 world = (push.frame.inverseView * vec4(vViewPosition, 1.0)).xyz;
    vec3 fromEye = normalize(world - push.frame.cameraPosition.xyz);
    float distance = length(vViewPosition);

    // the water: lighter where shallow, and where the sun comes through the crests
    vec3 water = mix(push.ocean.deep.rgb, push.ocean.shallow.rgb,
                     exp(-max(depth, 0.0) / max(push.ocean.shallow.w, 0.01)));
    if (push.frame.counts.x > 0.5)
    {
        vec3 toSun = -normalize(push.frame.dirLights[0].direction.xyz);
        float crest = clamp(vHeight * 1.2, 0.0, 1.0);
        float toward = pow(max(dot(fromEye, toSun), 0.0), 4.0);
        water += push.ocean.scatter.rgb * crest * (0.3 + 2.0 * toward) * smoothstep(-0.05, 0.15, toSun.y);
    }

    // foam, in lace (noise, evened out far off, where it would flicker): on crests folding over, and along the
    // shore, where each wave runs in as a line of it and leaves some behind
    float t = push.ocean.center.w;
    float lace = noise(vPlace * 0.9 + vec2(t * 0.11, -t * 0.07)) * 0.6
               + noise(vPlace * 3.7 - vec2(t * 0.05, t * 0.13)) * 0.3 + noise(vPlace * 11.0) * 0.1;
    lace = mix(lace, 0.5, smoothstep(40.0, 250.0, distance));
    float readily = push.ocean.deep.w;
    float folding = (1.0 - smoothstep(readily - 0.3, readily, jacobian)) * step(0.001, readily);
    float foam = folding * smoothstep(0.25, 0.55, lace + folding * 0.25);
    float band = push.ocean.scatter.w;
    if (band > 0.0 && push.params.x > 0.5 && depth >= 0.0)
    {
        float phase = fract(t / 7.0 + 0.2 * sin(vPlace.x * 0.043 + 1.3) + 0.12 * sin(vPlace.y * 0.061));
        float front = band * (1.0 - phase);
        float line = exp(-abs(depth - front) / (0.06 * band + 0.01)) * (0.4 + 0.6 * phase);
        float left = (1.0 - smoothstep(0.0, band, depth)) * 0.55 * step(front, depth) * (1.0 - 0.6 * phase);
        foam = max(foam, max(line, left) * smoothstep(0.3, 0.6, lace + 0.15 * line));
    }
    foam = clamp(foam, 0.0, 1.0);

    // (far off, the waves too small to see still roughen what the water reflects)
    float roughness = mix(0.03 + 0.17 * smoothstep(40.0, 1200.0, distance), 0.6, foam);
    normal = normalize(mix(normal, vec3(0.0, 1.0, 0.0), foam * 0.5));
    outNormal = vec4(normalize(mat3(push.frame.view) * normal), 1.0);
    outAlbedo = vec4(mix(water, vec3(0.75, 0.78, 0.78), foam), 1.0);
    outDetail = vec4(roughness, 0.0, 1.0, 0.5);
    outEmissive = vec4(0.0, 0.0, 0.0, 1.0);
}
