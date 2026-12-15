// The ambient light, shared by the lighting and reflection passes: Flame lit its scenes' surroundings with
// environment maps (CalcAmbientLight). A scene may have one here too (Renderer::setEnvironment, from an HDR panorama);
// one without is lit from a sky instead, a gradient from the ground up to the horizon and the zenith, with a glow
// round the sun. Where the scene has global illumination (gi.glsl), the diffuse light comes from its probes instead,
// and the sky's reflection is dimmed as far as they see something in the way. (After common.glsl.)
#include "panorama.glsl"
#include "gi.glsl"

// The environment map, where the scene has one (draw.frame.environment.x, how bright it is, above 0): the sky, its
// reflections for each roughness (from 0 at the top mip level to 1 at the last), and the light it sheds on a matte
// surface facing each way.
layout(set = 1, binding = 0) uniform sampler2D environmentSky;
layout(set = 1, binding = 1) uniform sampler2D environmentReflections;
layout(set = 1, binding = 2) uniform sampler2D environmentLight;

bool hasEnvironment() { return draw.frame.environment.x > 0.0; }

// Where a world direction is in the environment map, which is turned right round y by draw.frame.environment.y.
vec2 environmentUv(vec3 worldDir)
{
    float c = cos(draw.frame.environment.y);
    float s = sin(draw.frame.environment.y);
    return panoramaUv(vec3(c * worldDir.x - s * worldDir.z, worldDir.y, s * worldDir.x + c * worldDir.z));
}

vec3 environmentSkyAt(vec3 worldDir)
{
    return textureLod(environmentSky, environmentUv(worldDir), 0.0).rgb * draw.frame.environment.x;
}

vec3 environmentReflection(vec3 worldDir, float roughness)
{
    float last = float(textureQueryLevels(environmentReflections) - 1);
    return textureLod(environmentReflections, environmentUv(worldDir), roughness * last).rgb * draw.frame.environment.x;
}

// The sky in a direction, without the sun's disc (which the sun's own highlight draws in reflections).
vec3 skyGradient(vec3 worldDir)
{
    float up = clamp(worldDir.y, -1.0, 1.0);
    vec3 color = up > 0.0 ? mix(draw.frame.horizonColor.rgb, draw.frame.skyColor.rgb, pow(up, 0.5))
                          : mix(draw.frame.horizonColor.rgb, draw.frame.groundColor.rgb, pow(-up, 0.4));
    if (draw.frame.counts.x > 0.5)
    {
        float toSun = max(dot(worldDir, -normalize(draw.frame.dirLights[0].direction.xyz)), 0.0);
        color += draw.frame.dirLights[0].radiance.rgb * pow(toSun, 12.0) * 0.4;
    }
    return color;
}

// The diffuse light from the half of the sky and ground that a surface facing `worldNormal` sees (what a surface
// facing up sees is the whole dome, from the zenith down to the paler horizon); or from the environment map.
vec3 hemisphereLight(vec3 worldNormal)
{
    if (hasEnvironment())
    {
        return textureLod(environmentLight, environmentUv(worldNormal), 0.0).rgb * draw.frame.environment.x;
    }
    vec3 dome = mix(draw.frame.horizonColor.rgb, draw.frame.skyColor.rgb, 0.6);
    return mix(draw.frame.groundColor.rgb, dome, worldNormal.y * 0.5 + 0.5);
}

// Karis' fit of the split-sum approximation's scale and bias to F0, for GGX: how much of the environment a surface
// reflects, by roughness and angle.
vec2 environmentBRDF(float roughness, float NdotV)
{
    const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
    const vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
    vec4 r = roughness * c0 + c1;
    float a004 = min(r.x * r.x, exp2(-9.28 * NdotV)) * r.x + r.y;
    return vec2(-1.04, 1.04) * a004 + r.zw;
}

// What a surface reflects of its surroundings, as far as the sky goes: `seen` along the mirror direction when the
// surface is smooth, spreading to the whole hemisphere as it gets rough (a mirror sees the sky as bright as it looks;
// a rough surface, like the diffuse light, sees it dimmed by the ambient strength; with an environment map, its
// reflections for the surface's roughness, which are as bright as the map); `reflectance`, how much of that
// comes back; `visible`, how much the surroundings leave unhidden, by the ambient occlusion (Lagarde's specular
// occlusion). With global illumination, the sky is dimmed as far as the probes see less light that way than the
// open sky sheds, and a rough surface sees their light instead. Normal, view direction and position in view space.
struct AmbientSpecular { vec3 seen; vec3 reflectance; float visible; };

float luminance(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

AmbientSpecular ambientSpecular(vec3 normal, vec3 viewDir, vec3 fresnel0, float roughness, float ao, vec3 position)
{
    mat3 toWorld = mat3(draw.frame.inverseView);
    float NdotV = max(dot(normal, viewDir), 1e-4);
    vec2 ab = environmentBRDF(roughness, NdotV);
    vec3 mirror = toWorld * reflect(-viewDir, normal);
    AmbientSpecular s;
    if (hasEnvironment()) { s.seen = environmentReflection(mirror, roughness); }
    else
    {
        s.seen = mix(skyGradient(mirror) * draw.frame.skyColor.a, hemisphereLight(toWorld * normal) * draw.frame.fog.w,
                     roughness);
    }
    if (giOn())
    {
        vec3 world = (draw.frame.inverseView * vec4(position, 1.0)).xyz;
        vec4 g = giIrradianceAt(world, mirror, giBias(toWorld * normal, toWorld * -viewDir));
        // (what the probes would have there with nothing round them: the sky's light, as their rays bring it)
        float open = luminance(hemisphereLight(mirror) * (hasEnvironment() ? 1.0 : draw.frame.skyColor.a));
        float seen = clamp(luminance(g.rgb) / max(open, 1e-4), 0.0, 1.0);
        s.seen = mix(s.seen, mix(s.seen * seen, g.rgb, roughness), g.a);
    }
    s.reflectance = fresnel0 * ab.x + ab.y;
    s.visible = clamp(pow(NdotV + ao, exp2(-16.0 * roughness - 1.0)) - 1.0 + ao, 0.0, 1.0);
    return s;
}
