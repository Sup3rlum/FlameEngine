#version 460
// An environment map's sky (Renderer::setEnvironment), from its panorama's texels as they were read
// (flame::environment): red, green and blue sharing an exponent, (byte + 0.5) * 2^(exponent - 136). The sun in it is
// tens of thousands of times brighter than the sky; read as it is, it would speckle the blurred maps and light
// everything a second time over (the sun is a light of its own, put where the panorama's is: scenes::common's
// useEnvironment). So nothing comes out brighter than draw.material.x, scaled down to that keeping its color.
#include "common.glsl"

layout(set = 0, binding = 0) uniform sampler2D rgbe;    // the bytes, as an 8-bit image
layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

void main()
{
    vec4 t = round(texelFetch(rgbe, ivec2(gl_FragCoord.xy), 0) * 255.0);
    vec3 c = t.a < 0.5 ? vec3(0.0) : (t.rgb + 0.5) * exp2(t.a - 136.0);
    float most = max(c.r, max(c.g, c.b));
    outColor = vec4(c * min(1.0, draw.material.x / max(most, 1e-6)), 1.0);
}
