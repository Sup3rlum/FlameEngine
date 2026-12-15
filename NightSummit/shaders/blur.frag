#version 460
// A 4x4 box blur: evens out the ambient occlusion's 4x4 noise pattern.
layout(set = 0, binding = 0) uniform sampler2D source;
layout(location = 0) in vec2 vUv;
layout(location = 0) out float outValue;

void main()
{
    vec2 texel = 1.0 / vec2(textureSize(source, 0));
    float sum = 0.0;
    for (int x = -2; x < 2; x++)
        for (int y = -2; y < 2; y++)
            sum += texture(source, vUv + (vec2(x, y) + 0.5) * texel).r;
    outValue = sum / 16.0;
}
