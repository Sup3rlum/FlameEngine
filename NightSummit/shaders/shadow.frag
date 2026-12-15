#version 460
// Shadow.frag: a variance shadow map stores depth and depth squared, so that filtering them gives a depth's mean and
// variance over the filter, and Chebyshev's inequality an upper bound on how much is lit (VarianceShadow). Built
// again with -DCUTOUT: no shadow where a cut out material's albedo's alpha is below half (as in GBuffer.frag).
layout(location = 0) out vec2 outMoments;
#ifdef CUTOUT
layout(set = 0, binding = 0) uniform sampler2D albedoMap;
layout(location = 0) in vec2 vUv;
#endif

void main()
{
    float d = clamp(gl_FragCoord.z, 0.0, 1.0);   // (casters nearer than the cascade's box are clamped onto it)
    float dx = dFdx(d);
    float dy = dFdy(d);
    outMoments = vec2(d, d * d + 0.25 * (dx * dx + dy * dy));
#ifdef CUTOUT
    if (texture(albedoMap, vUv).a * (1.0 + 0.25 * textureQueryLod(albedoMap, vUv).x) < 0.5) { discard; }
#endif
}
