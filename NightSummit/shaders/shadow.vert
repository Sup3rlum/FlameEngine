#version 460
// Shadow.vert / ShadowSkinned.vert / ShadowCutout.vert: geometry into one cascade of the sun's shadow map (cut out
// materials' with their uvs, which the material's z scales, as in the G-buffer).
#include "common.glsl"

layout(location = 0) in vec3 inPosition;
#ifdef CUTOUT
layout(location = 4) in vec2 inUv;
layout(location = 0) out vec2 vUv;
#endif
#ifdef SKINNED
layout(location = 5) in ivec4 inJoints;
layout(location = 6) in vec4 inWeights;
#endif

void main()
{
    mat4 skin = mat4(1.0);
#ifdef SKINNED
    skin = inWeights.x * draw.joints.m[inJoints.x] + inWeights.y * draw.joints.m[inJoints.y] +
           inWeights.z * draw.joints.m[inJoints.z] + inWeights.w * draw.joints.m[inJoints.w];
#endif
#ifdef CUTOUT
    vUv = inUv * draw.material.z;
#endif
    int cascade = int(draw.material.w);
    gl_Position = draw.frame.cascadeViewProjection[cascade] * draw.world * skin * vec4(inPosition, 1.0);
}
