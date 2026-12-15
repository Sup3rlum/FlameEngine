#version 460
// Reflections.frag: screen-space reflections, a pass Flame didn't have. The lighting pass reflects only the sky (see
// sky.glsl); here, for smooth surfaces, the mirror direction is marched through the depth buffer, and where it meets
// something on screen, what the lighting pass drew there takes the sky's place; a ray that passes behind something
// and stays behind it takes what's there (unless it's pieces of a model dissolving, the G-buffer's detail alpha 0,
// which are thin). Off screen or too far along the ray, the sky stays, faded into gradually.
#include "common.glsl"
#include "sky.glsl"

layout(set = 0, binding = 0) uniform sampler2D litMap;
layout(set = 0, binding = 1) uniform sampler2D depthMap;
layout(set = 0, binding = 2) uniform sampler2D normalMap;
layout(set = 0, binding = 3) uniform sampler2D albedoMap;
layout(set = 0, binding = 4) uniform sampler2D detailMap;
layout(set = 0, binding = 5) uniform sampler2D occlusionMap;

layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

const int STEPS = 48;
const int REFINE = 6;
const float REACH = 90.0;       // how far along the ray to look (world units)
const float PIECES = 0.05;      // how far behind a piece of something dissolving a ray may pass and still meet it

vec3 viewPosition(vec2 uv, float depth)
{
    vec4 v = draw.frame.inverseProjection * vec4(uv * 2.0 - 1.0, depth, 1.0);
    return v.xyz / v.w;
}

// A view-space point on the screen: its uv, and how far behind what's drawn there it is (negative: in front).
vec3 behind(vec3 p)
{
    vec4 clip = draw.frame.projection * vec4(p, 1.0);
    vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
    float depth = textureLod(depthMap, uv, 0.0).r;
    return vec3(uv, depth >= 1.0 ? -1e9 : p.z - viewPosition(uv, depth).z);
}

void main()
{
    vec4 lit = texture(litMap, vUv);
    outColor = lit;
    float depth = textureLod(depthMap, vUv, 0.0).r;
    vec4 detail = texture(detailMap, vUv);
    float roughness = clamp(detail.r, 0.04, 1.0);
    if (draw.material.x < 0.5 || depth >= 1.0 || roughness > 0.5) { return; }

    vec3 position = viewPosition(vUv, depth);
    vec3 normal = normalize(texture(normalMap, vUv).xyz);
    vec3 viewDir = normalize(-position);
    vec3 ray = reflect(-viewDir, normal);
    if (ray.z < -0.2) { return; }   // back toward the camera: nothing on screen to meet

    // march, the steps growing along the ray (from a little off the surface, jittered against banding)
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec3 origin = position + normal * (0.02 + 0.002 * position.z);
    float last = 0.0;
    float hit = -1.0;
    float through = -1.0;    // where the ray first went behind something too thick to count as meeting it
    for (int i = 1; i <= STEPS; i++)
    {
        float f = (float(i) - jitter) / float(STEPS);
        float t = REACH * f * f;
        vec3 p = origin + ray * t;
        if (p.z < draw.frame.params.x) { break; }
        vec3 s = behind(p);
        if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0) { break; }
        float thickness = max(0.3, (t - last) * 2.0);
        // (pieces of something dissolving are thin, with gaps the ray comes out of: it meets them only passing just
        // behind them, and doesn't stay behind them; the G-buffer says which they are)
        bool pieces = false;
        if (s.z > 0.0 && (s.z < thickness || through < 0.0))
        {
            pieces = textureLod(detailMap, s.xy, 0.0).a < 0.5;
            if (pieces) { thickness = PIECES; }
        }
        // (a hit right by the start is the surface meeting itself, where it curves or its normal map tilts it)
        if (s.z > 0.0 && s.z < thickness && t > 0.15 + 0.01 * position.z) { hit = t; break; }
        if (s.z <= 0.0) { last = t; }   // (behind something thicker: the ray may come out the other side)
        else if (through < 0.0 && !pieces) { through = t; }
    }
    // a ray that went behind something and never came out sees that rather than the sky (a hull, over water)
    bool behindIt = hit < 0.0 && through > 0.0;
    if (behindIt) { hit = through; }
    if (hit < 0.0) { return; }

    // between the last step in front and the first behind, where the ray met the surface
    float lo = last;
    float hi = hit;
    for (int i = 0; i < REFINE; i++)
    {
        float mid = 0.5 * (lo + hi);
        if (behind(origin + ray * mid).z > 0.0) { hi = mid; } else { lo = mid; }
    }
    vec2 uv = behind(origin + ray * hi).xy;

    // how far to trust it: not near the screen's edges, the ray's end, or a surface seen from behind; less as the
    // surface gets rough (the sharp image would be wrong) and as the ray turns toward the camera
    vec2 edge = min(uv, 1.0 - uv);
    float trust = smoothstep(0.0, 0.06, min(edge.x, edge.y));
    trust *= 1.0 - smoothstep(0.6 * REACH, REACH, hi);
    trust *= 1.0 - smoothstep(0.2, 0.5, roughness);
    trust *= smoothstep(-0.2, 0.15, ray.z);
    if (behindIt) { trust *= 0.85; }
    if (dot(normalize(texture(normalMap, uv).xyz), ray) > 0.1) { trust = 0.0; }
    if (trust <= 0.0) { return; }

    // trade the sky the lighting pass reflected for what's there
    vec3 albedo = texture(albedoMap, vUv).rgb;
    vec3 fresnel0 = mix(vec3(0.04), albedo, detail.g);
    AmbientSpecular sky = ambientSpecular(normal, viewDir, fresnel0, roughness, texture(occlusionMap, vUv).r, position);
    vec3 seen = textureLod(litMap, uv, 0.0).rgb;
    outColor = vec4(lit.rgb + sky.reflectance * trust * (seen - sky.seen * sky.visible), lit.a);
}
