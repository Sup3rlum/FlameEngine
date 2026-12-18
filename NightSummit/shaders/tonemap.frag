#version 460
// PostProcess.frag: bloom mixed in (where the scene has it), exposure (the scene's, or where automatic exposure has
// adapted to: meter.comp), then the ACES filmic curve (ACESFilm in ACES.hlsl), into an sRGB target (the hardware
// applies the curve Flame's LinearToSRGB did), with a little noise against banding. The alpha is the color's
// brightness, for FXAA to find edges by.
//
// The curve, on each channel on its own, takes whatever's much brighter than the screen can show to white: its
// channels all near 1, however unlike they were. Where the scene asks (Environment.highlightHue, draw.frame.extra.w),
// what's bright keeps some of its color: mixed toward the curve on its brightest channel, the others kept in
// proportion to it. (Only what's bright: below, the curve's toe on each channel is as it was.)
#include "common.glsl"

layout(set = 0, binding = 0) uniform sampler2D hdrMap;
layout(set = 0, binding = 1) uniform sampler2D bloomMap;   // the sum of bloom's six levels (renderBloom)
layout(set = 0, binding = 2) uniform sampler2D exposureMap;    // automatic exposure's (one texel)
layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

vec3 acesFilm(vec3 x)
{
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main()
{
    vec3 hdr = texture(hdrMap, vUv).rgb;
    float bloom = draw.frame.extra.y;
    if (bloom > 0.0) { hdr = mix(hdr, texture(bloomMap, vUv).rgb / 6.0, bloom); }
    float exposure = draw.frame.exposure.x > 0.0 ? texelFetch(exposureMap, ivec2(0), 0).r : draw.frame.params.w;
    vec3 x = hdr * exposure;
    vec3 color = acesFilm(x);
    float peak = max(x.r, max(x.g, x.b));
    float keep = draw.frame.extra.w * smoothstep(0.25, 1.5, peak);
    if (keep > 0.0) { color = mix(color, x * (acesFilm(vec3(peak)).r / peak), keep); }
    float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233) * 2.0)) * 43758.5453);
    color += (noise - 0.5) / 255.0;
    float luma = sqrt(dot(color, vec3(0.299, 0.587, 0.114)));
    outColor = vec4(color, luma);
}
