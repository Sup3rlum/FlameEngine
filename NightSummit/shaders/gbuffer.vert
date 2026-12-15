#version 460
// GBuffer.vert / GBufferSkinned.vert: geometry into view space, with its tangent frame for normal mapping. Built
// twice, with -DSKINNED for rigged meshes (4 joints a vertex, as JointTransforms in the HLSL).
#include "common.glsl"

layout(location = 0) in vec3 inPosition;
layout(location = 1) in vec3 inNormal;
layout(location = 2) in vec3 inTangent;
layout(location = 3) in vec3 inBitangent;
layout(location = 4) in vec2 inUv;
#ifdef SKINNED
layout(location = 5) in ivec4 inJoints;
layout(location = 6) in vec4 inWeights;
#endif

layout(location = 0) out vec2 vUv;
layout(location = 1) out vec3 vNormal;
layout(location = 2) out vec3 vTangent;
layout(location = 3) out vec3 vBitangent;
layout(location = 4) out vec3 vViewPosition;
layout(location = 5) out vec2 vWeights;          // the mesh's uv as it is: a layered ground's layers' weights

void main()
{
    mat4 skin = mat4(1.0);
#ifdef SKINNED
    skin = inWeights.x * draw.joints.m[inJoints.x] + inWeights.y * draw.joints.m[inJoints.y] +
           inWeights.z * draw.joints.m[inJoints.z] + inWeights.w * draw.joints.m[inJoints.w];
#endif
    mat4 model = draw.world * skin;
    vec4 view = draw.frame.view * model * vec4(inPosition, 1.0);
    gl_Position = draw.frame.projection * view;
    // (objects are scaled evenly, so the model matrix turns normals as it turns everything else)
    mat3 toView = mat3(draw.frame.view) * mat3(model);
    vNormal = toView * inNormal;
    vTangent = toView * inTangent;
    vBitangent = toView * inBitangent;
    vViewPosition = view.xyz;
    vUv = inUv * draw.material.z;
    vWeights = inUv;
}
