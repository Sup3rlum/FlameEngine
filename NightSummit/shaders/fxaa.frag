#version 460
// Fast approximate antialiasing, in place of SMAA (whose lookup textures stay with the C++ engine): blurs along the
// edges it finds in the tonemapped image's brightness, across them.
layout(set = 0, binding = 0) uniform sampler2D frame;
layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

float luma(vec4 c) { return c.a; }

void main()
{
    vec2 texel = 1.0 / vec2(textureSize(frame, 0));
    vec4 center = texture(frame, vUv);
    float lNW = luma(texture(frame, vUv + vec2(-1.0, -1.0) * texel));
    float lNE = luma(texture(frame, vUv + vec2(1.0, -1.0) * texel));
    float lSW = luma(texture(frame, vUv + vec2(-1.0, 1.0) * texel));
    float lSE = luma(texture(frame, vUv + vec2(1.0, 1.0) * texel));
    float lM = luma(center);
    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
    float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
    if (lMax - lMin < max(0.0312, lMax * 0.125)) { outColor = vec4(center.rgb, 1.0); return; }

    vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
    float reduce = max((lNW + lNE + lSW + lSE) * 0.25 * (1.0 / 8.0), 1.0 / 128.0);
    float scale = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduce);
    dir = clamp(dir * scale, vec2(-8.0), vec2(8.0)) * texel;

    vec3 a = 0.5 * (texture(frame, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(frame, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
    vec3 b = a * 0.5 + 0.25 * (texture(frame, vUv - dir * 0.5).rgb + texture(frame, vUv + dir * 0.5).rgb);
    float lB = sqrt(dot(b, vec3(0.299, 0.587, 0.114)));
    outColor = vec4((lB < lMin || lB > lMax) ? a : b, 1.0);
}
