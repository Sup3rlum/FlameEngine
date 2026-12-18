#version 460
// Reflections.frag: screen-space reflections, a pass Flame didn't have. The lighting pass reflects only the sky (see
// sky.glsl); here, for smooth surfaces, the mirror direction is marched through the depth buffer, and where it meets
// something on screen, what the lighting pass drew there takes the sky's place. Going behind what's drawn isn't
// meeting it, though: seen from the camera, a ray off a surface farther off goes behind what stands in front of it,
// which mustn't show in its reflection. The ray meets a surface where it goes no more than THICK behind it: where
// it went behind something during a step, it's searched for there, and if the depth on screen jumps there, at the
// edge of something nearer, the ray passes behind that. A ray that goes behind something solid no nearer than where
// it started, and so into it rather than behind it (a hull, over water), takes what's there if it meets nothing
// after; one that stays hidden behind something nearer keeps the sky, as one that leaves the screen does (what's
// there isn't on it). Pieces of a model dissolving (the G-buffer's detail alpha 0) are thin, and the sea's waves (a
// half) hide nothing past them. Off screen or too far along the ray, the sky stays, faded into gradually.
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
const float THICK = 0.3;        // how far behind what's drawn a ray may go and still meet it (how thick it's taken as)
const float PIECES = 0.05;      // and a piece of something dissolving

vec3 viewPosition(vec2 uv, float depth)
{
    vec4 v = draw.frame.inverseProjection * vec4(uv * 2.0 - 1.0, depth, 1.0);
    return v.xyz / v.w;
}

// A view-space point on the screen: its uv, and how far behind what's drawn there it is (negative: in front). (The
// depth of what's drawn, by the projection's terms, as it's divided by z: depth = m22 + m32 / z.)
vec3 behind(vec3 p)
{
    vec4 clip = draw.frame.projection * vec4(p, 1.0);
    vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
    float depth = textureLod(depthMap, uv, 0.0).r;
    mat4 m = draw.frame.projection;
    return vec3(uv, depth >= 1.0 ? -1e9 : p.z - m[3][2] / (depth - m[2][2]));
}

// Whether what's drawn at uv is the sea, which hides nothing.
bool sea(vec2 uv) { return abs(textureLod(detailMap, uv, 0.0).a - 0.5) < 0.25; }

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
    float before = 0.0;         // the last step's distance along the ray
    bool wasBehind = false;     // and whether it was behind what's drawn there
    float hit = -1.0;           // where the ray met something, and a distance before that it hadn't
    float hitFrom = 0.0;
    float inside = -1.0;        // where it first went into something solid, and the step before
    float insideFrom = 0.0;
    float thick = THICK;
    // (right by the start, a surface facing the way this one does is this one meeting itself, where it curves or its
    // normal map tilts it; another, like the floor under a ball's bottom, is met)
    float near = 0.15 + 0.01 * position.z;
    for (int i = 1; i <= STEPS; i++)
    {
        float f = (float(i) - jitter) / float(STEPS);
        float t = REACH * f * f;
        vec3 p = origin + ray * t;
        if (p.z < draw.frame.params.x) { break; }
        vec3 s = behind(p);
        if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0) { break; }
        // (what's drawn there is looked at only where the ray could meet it, or go into it)
        bool isBehind = s.z > 0.0;
        float surface = p.z - s.z;
        bool close = min(origin.z + ray.z * before, p.z) <= surface + THICK;
        bool into = inside < 0.0 && t > near && surface >= min(origin.z, p.z) - THICK;
        float kind = isBehind && (close || into || !wasBehind) ? textureLod(detailMap, s.xy, 0.0).a : 0.5;
        if (abs(kind - 0.5) >= 0.25)
        {
            float th = kind < 0.25 ? PIECES : THICK;
            // met where the step ends, the ray's depth over it reaching the surface's; or else, if it went behind
            // something during it, where it did (if it's no edge, the surface there is where the ray is)
            float from = before;
            float to = t;
            vec2 at = s.xy;
            bool met = min(origin.z + ray.z * from, p.z) <= surface + th;
            if (!met && !wasBehind)
            {
                for (int j = 0; j < REFINE; j++)
                {
                    float mid = 0.5 * (from + to);
                    vec3 m = behind(origin + ray * mid);
                    if (m.z > 0.0) { to = mid; } else { from = mid; }
                }
                vec3 q = origin + ray * to;
                vec3 m = behind(q);
                at = m.xy;
                met = m.z > 0.0 && min(origin.z + ray.z * from, q.z) <= q.z - m.z + th && !sea(at);
            }
            if (met && (to > near || dot(normalize(textureLod(normalMap, at, 0.0).xyz), normal) < 0.7))
            {
                hit = to;
                hitFrom = from;
                thick = th;
                break;
            }
            if (into && kind >= 0.75)
            {
                inside = t;
                insideFrom = before;
            }
        }
        wasBehind = isBehind;
        before = t;
    }
    // a ray that went into something solid and met nothing after sees that rather than the sky (a hull, over water)
    bool behindIt = hit < 0.0 && inside > 0.0;
    if (behindIt)
    {
        hit = inside;
        hitFrom = insideFrom;
    }
    if (hit < 0.0) { return; }

    // within the step, where the ray first went behind a surface (not the sea) no nearer than where the step
    // started, or than where the ray did, going into something
    float lo = hitFrom;
    float hi = hit;
    float fromZ = origin.z + ray.z * (behindIt ? 0.0 : hitFrom);
    for (int i = 0; i < REFINE; i++)
    {
        float mid = 0.5 * (lo + hi);
        vec3 p = origin + ray * mid;
        vec3 s = behind(p);
        if (s.z > 0.0 && p.z - s.z >= min(fromZ, p.z) - thick && !sea(s.xy)) { hi = mid; } else { lo = mid; }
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
