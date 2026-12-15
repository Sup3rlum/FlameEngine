#version 460
// GBuffer.frag and GBufferPOM.frag: a material's maps into the G-buffer. The detail map holds height (r),
// roughness (g), metallic (b) and ambient occlusion (a), as in Flame; a parallax scale above 0 marches the height
// map along the view ray first (parallax occlusion mapping), a flow above 0 (water) sets the normal map drifting, and
// a surface wet below some height (a beach) is darker and glossier there. A layered material (ground) mixes its maps
// with two other materials' (sets 1 and 2) by weights in the mesh's uvs. Built again with -DCUTOUT, for materials
// whose albedo's alpha says where they are (leaves on cards): none of them where that is below half; and for models
// that dissolve (Dissolve.frag), whose noise is in set 1's detail map: none of them where it is below the dissolve's
// threshold, and the band just above that glowing.
#include "common.glsl"

layout(set = 0, binding = 0) uniform sampler2D albedoMap;
layout(set = 0, binding = 1) uniform sampler2D normalMap;
layout(set = 0, binding = 2) uniform sampler2D detailMap;
layout(set = 0, binding = 3) uniform sampler2D emissiveMap;
layout(set = 1, binding = 0) uniform sampler2D albedoMap1;
layout(set = 1, binding = 1) uniform sampler2D normalMap1;
layout(set = 1, binding = 2) uniform sampler2D detailMap1;
layout(set = 2, binding = 0) uniform sampler2D albedoMap2;
layout(set = 2, binding = 1) uniform sampler2D normalMap2;
layout(set = 2, binding = 2) uniform sampler2D detailMap2;

layout(location = 0) in vec2 vUv;
layout(location = 1) in vec3 vNormal;
layout(location = 2) in vec3 vTangent;
layout(location = 3) in vec3 vBitangent;
layout(location = 4) in vec3 vViewPosition;
layout(location = 5) in vec2 vWeights;

layout(location = 0) out vec4 outNormal;     // view space
layout(location = 1) out vec4 outAlbedo;
layout(location = 2) out vec4 outDetail;     // roughness, metallic, ao; 0 if not to be reflected on screen (a)
layout(location = 3) out vec4 outEmissive;

vec2 parallax(vec2 uv, vec3 viewTangent, float scale)
{
    float steps = max(draw.frame.counts.w, 8.0);
    float layer = 1.0 / steps;
    vec2 shift = viewTangent.xy / max(viewTangent.z, 0.2) * scale * layer;
    float depth = 0.0;
    float height = 1.0 - textureLod(detailMap, uv, 0.0).r;
    vec2 at = uv;
    for (int i = 0; i < 64 && depth < height; i++)
    {
        at -= shift;
        depth += layer;
        height = 1.0 - textureLod(detailMap, at, 0.0).r;
    }
    // between the last two steps, where the ray crossed the surface
    vec2 before = at + shift;
    float after = height - depth;
    float prior = (1.0 - textureLod(detailMap, before, 0.0).r) - (depth - layer);
    float t = after / (after - prior);
    return mix(at, before, clamp(t, 0.0, 1.0));
}

// The tangent frame at this pixel. Many of the meshes carry degenerate tangents in places (parallel to the normal,
// or a zero bitangent), which would turn the normal into NaN, so where the file's frame is unusable it is built
// from how position and uv change across the screen instead (Schüler's cotangent frame).
void tangentFrame(vec3 n, out vec3 t, out vec3 b)
{
    vec3 dp1 = dFdx(vViewPosition);
    vec3 dp2 = dFdy(vViewPosition);
    vec2 du1 = dFdx(vUv);
    vec2 du2 = dFdy(vUv);
    vec3 along = vTangent - n * dot(n, vTangent);
    vec3 side = cross(n, along);
    if (dot(along, along) > 1e-8 && dot(vBitangent, vBitangent) > 1e-8)
    {
        t = normalize(along);
        b = normalize(side) * (dot(side, vBitangent) < 0.0 ? -1.0 : 1.0);
        return;
    }
    vec3 dp2perp = cross(dp2, n);
    vec3 dp1perp = cross(n, dp1);
    vec3 T = dp2perp * du1.x + dp1perp * du2.x;
    vec3 B = dp2perp * du1.y + dp1perp * du2.y;
    if (dot(T, T) > 1e-20 && dot(B, B) > 1e-20)
    {
        // T and B are both across n already
        t = normalize(T);
        b = normalize(cross(n, t)) * (dot(cross(n, t), B) < 0.0 ? -1.0 : 1.0);
        return;
    }
    // the uv doesn't change either: any frame will do
    t = normalize(abs(n.y) < 0.99 ? cross(vec3(0.0, 1.0, 0.0), n) : cross(vec3(1.0, 0.0, 0.0), n));
    b = cross(n, t);
}

void main()
{
    vec3 n = normalize(vNormal);
    vec3 t;
    vec3 b;
    tangentFrame(n, t, b);
    vec2 uv = vUv;
    vec3 bump;
    vec4 detail;
    vec4 albedo;
    if (draw.layers.z > 0.0)
    {
        // ground in three layers, each tiled by its own scale from where it is (x east, -z north, as the ground's
        // uvs would run). The weights say how much of each a place has; where they mix, a layer shows where its
        // height map stands highest (sand fills the hollows between the rocks first, then covers them).
        vec3 world = (draw.frame.inverseView * vec4(vViewPosition, 1.0)).xyz;
        vec2 ground = vec2(world.x, -world.z);
        uv = ground * draw.material.z;
        vec2 uv1 = ground * draw.layers.x;
        vec2 uv2 = ground * draw.layers.y;
        vec4 d0 = texture(detailMap, uv);
        vec4 d1 = texture(detailMap1, uv1);
        vec4 d2 = texture(detailMap2, uv2);
        vec3 w = vec3(max(1.0 - vWeights.x - vWeights.y, 0.0), vWeights.x, vWeights.y);
        vec3 a = w + vec3(d0.r, d1.r, d2.r) * 0.5;
        vec3 k = max(a - (max(a.x, max(a.y, a.z)) - 0.2), 0.0);
        k /= k.x + k.y + k.z;
        bump = (texture(normalMap, uv).xyz * 2.0 - 1.0) * k.x + (texture(normalMap1, uv1).xyz * 2.0 - 1.0) * k.y +
               (texture(normalMap2, uv2).xyz * 2.0 - 1.0) * k.z;
        detail = d0 * k.x + d1 * k.y + d2 * k.z;
        albedo = texture(albedoMap, uv) * k.x + texture(albedoMap1, uv1) * k.y + texture(albedoMap2, uv2) * k.z;
    }
    else
    {
        if (draw.material.y > 0.0)
        {
            vec3 toEye = normalize(-vViewPosition);
            vec3 viewTangent = vec3(dot(toEye, t), dot(toEye, b), dot(toEye, n));
            uv = parallax(uv, viewTangent, draw.material.y);
        }
        bump = texture(normalMap, uv).xyz * 2.0 - 1.0;
        detail = texture(detailMap, uv);
        albedo = texture(albedoMap, uv);
    }
#ifdef CUTOUT
    // (the mipmaps average the alpha, which would thin the leaves far off: the coarser the mip, the more it counts)
    float coverage = draw.layers.w > 0.5 ? albedo.a * (1.0 + 0.25 * textureQueryLod(albedoMap, uv).x) : 1.0;
    albedo.a = 1.0;
    float above = dissolveAbove(detailMap1, vUv);
#endif
    if (draw.material.w > 0.0)
    {
        // water: its waves twice, at two sizes, turned apart and drifting different ways, added (a whiteout blend)
        float t = draw.frame.params.z * draw.material.w;
        vec2 turned = mat2(0.8, 0.6, -0.6, 0.8) * uv * 0.43;
        vec3 other = texture(normalMap, turned + fract(vec2(-t * 0.61, t * 0.83))).xyz * 2.0 - 1.0;
        bump = texture(normalMap, uv + fract(vec2(t, t * 0.37))).xyz * 2.0 - 1.0;
        // (calmer far off and seen edge on, where the waves would shimmer and their repeats show)
        float calm = mix(1.0, 0.35, smoothstep(40.0, 400.0, length(vViewPosition)));
        calm *= mix(0.3, 1.0, smoothstep(0.02, 0.3, abs(dot(n, normalize(-vViewPosition)))));
        bump = normalize(vec3((bump.xy + other.xy) * calm, bump.z * other.z));
    }
    vec3 normal = normalize(t * bump.x + b * bump.y + n * bump.z);
    if (!gl_FrontFacing) { normal = -normal; }
    if (draw.surface.z > 0.0)
    {
        // the texture at two much larger scales, as lighter and darker than it is on average, so its repeats don't
        // line up into a pattern across a big surface (the ground)
        const vec3 luma = vec3(0.2126, 0.7152, 0.0722);
        float average = max(dot(textureLod(albedoMap, uv, 14.0).rgb, luma), 0.02);
        float near = dot(texture(albedoMap, mat2(0.8, -0.6, 0.6, 0.8) * uv * 0.17 + vec2(0.31, 0.77)).rgb, luma);
        float far = dot(texture(albedoMap, mat2(0.6, 0.8, -0.8, 0.6) * uv * 0.037 + vec2(0.53, 0.19)).rgb, luma);
        float shade = clamp(sqrt(near * far) / average, 0.55, 1.6);
        albedo.rgb *= mix(1.0, shade, draw.surface.z);
    }
    if (draw.surface.y > 0.0)
    {
        // wet toward the water: darker, glossier and flatter below the line, the hollows (low in the height map)
        // first
        float height = (draw.frame.inverseView * vec4(vViewPosition, 1.0)).y;
        float wet = clamp((draw.surface.x - height) / draw.surface.y + 0.5 + (0.5 - detail.r) * 0.8, 0.0, 1.0);
        albedo.rgb *= mix(1.0, 0.55, wet);
        detail.g = mix(detail.g, 0.1, wet);
        normal = normalize(mix(normal, gl_FrontFacing ? n : -n, wet * 0.6));
    }
#ifdef CUTOUT
    if (coverage < 0.5 || above <= 0.0) { discard; }
    // the band above the cut glowing, brightest at the cut and fading away from it, and burnt there (black, rough,
    // no longer metal: the glow alone shows, as on Flame's dark helmet, rather than mixed with the surface); and all
    // of it marked as pieces, which rays on screen pass behind (reflections.frag)
    vec3 glow = vec3(0.0);
    float solid = 1.0;
    if (draw.surface.w > 0.5)
    {
        Dissolve d = draw.frame.dissolves[int(draw.surface.w + 0.5) - 1];
        float rim = 1.0 - clamp(above / d.cut.y, 0.0, 1.0);
        float burnt = smoothstep(0.0, 0.2, rim);
        albedo.rgb *= 1.0 - burnt;
        detail.g = mix(detail.g, 1.0, burnt);
        detail.b *= 1.0 - burnt;
        glow = d.glow.rgb * d.glow.w * rim * rim;
        solid = 0.0;
    }
#endif
    outNormal = vec4(normal, 1.0);
    outAlbedo = vec4(albedo.rgb * mix(0.3, 1.0, detail.a), albedo.a);
#ifdef CUTOUT
    outDetail = vec4(detail.g, detail.b, detail.a, solid);
    outEmissive = vec4(texture(emissiveMap, uv).rgb * draw.material.x + glow, 1.0);
#else
    outDetail = vec4(detail.g, detail.b, detail.a, 1.0);
    outEmissive = vec4(texture(emissiveMap, uv).rgb * draw.material.x, 1.0);
#endif
}
