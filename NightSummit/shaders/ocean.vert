#version 460
// The ocean's surface (flame::ocean): a grid of rings round the camera, push.ocean.grid.w points round each, ring i
// above * sinh(i * step) out, so its points are as far apart as the camera is from them, times the step: as fine as
// they need be everywhere, out to the far plane. Each point is moved by the waves' displacement, each cascade's
// sampled at the mip level as coarse as the points are apart (the waves between them left out, rather than caught
// at random and swimming as the camera moves), and by as much of it as reaches there from the open sea (the shore's
// grid).
#include "ocean.glsl"

layout(set = 0, binding = 0) uniform sampler2DArray displacements;
layout(set = 0, binding = 2) uniform sampler2D shoreMap;

layout(location = 0) out vec2 vPlace;           // where on the still water the point was (x, z)
layout(location = 1) out vec3 vViewPosition;
layout(location = 2) out float vHeight;         // how far the waves lift it
layout(location = 3) out vec2 vShore;           // how deep the water is there, and how much of the waves reach it

void main()
{
    int around = int(push.ocean.grid.w);
    int ring = gl_VertexIndex / around;
    float step = push.ocean.grid.y;
    float above = push.ocean.grid.z;
    float u = min(float(ring), push.ocean.grid.x) * step;
    float a = float(gl_VertexIndex - ring * around) * step;
    vec2 place = push.ocean.center.xy + above * sinh(u) * vec2(cos(a), sin(a));
    float apart = above * cosh(u) * step;
    vec2 shore = shoreAt(shoreMap, place);
    vec3 d = vec3(0.0);
    if (push.params.x > 0.5)
    {
        for (int c = 0; c < OCEAN_CASCADES; c++)
        {
            float size = push.ocean.patches[c];
            d += textureLod(displacements, vec3(place / size, c), max(log2(apart * N / size), 0.0)).xyz;
        }
        d *= shore.y;
    }
    vec3 world = vec3(place.x + d.x, push.ocean.center.z + d.y, place.y + d.z);
    vec4 view = push.frame.view * vec4(world, 1.0);
    gl_Position = push.frame.projection * view;
    vPlace = place;
    vViewPosition = view.xyz;
    vHeight = d.y;
    vShore = shore;
}
