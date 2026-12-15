#version 460
// An environment map's light (Renderer::setEnvironment; Flame's Irradiance pass): what a white matte surface facing
// each way reflects of the whole sky, the sky over the half it faces weighed by how square on each part is (the
// irradiance, over pi). Summed over every texel of one of the sky's small mip levels (draw.material.x).
#include "common.glsl"
#include "panorama.glsl"

layout(set = 0, binding = 0) uniform sampler2D sky;
layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

void main()
{
    vec3 n = panoramaDirection(vUv);
    int level = int(draw.material.x + 0.5);
    ivec2 size = textureSize(sky, level);
    vec3 sum = vec3(0.0);
    for (int y = 0; y < size.y; y++)
    {
        float v = (float(y) + 0.5) / float(size.y);
        float area = (2.0 * PI / float(size.x)) * (PI / float(size.y)) * sin(v * PI);
        for (int x = 0; x < size.x; x++)
        {
            float facing = dot(n, panoramaDirection(vec2((float(x) + 0.5) / float(size.x), v)));
            if (facing > 0.0) { sum += texelFetch(sky, ivec2(x, y), level).rgb * (facing * area); }
        }
    }
    outColor = vec4(sum / PI, 1.0);
}
