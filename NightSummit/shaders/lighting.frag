#version 460
// Lighting.frag: the deferred lighting pass. Everything is lit in view space from the G-buffer: the Cook-Torrance
// BRDF (CookTorrance.hlsl) for each directional, point and spot light, the sun's shadow from its cascades (variance
// shadow maps), rectangle lights by linearly transformed cosines (which Flame didn't have), an ambient term from
// global illumination's probes, the environment map or the sky and ground, emission, and exponential-squared fog
// toward the sun. Where nothing was drawn, the sky. Over both, the emission's glow (glow.frag), where the scene has
// it.
#include "common.glsl"
#include "sky.glsl"
#include "area.glsl"

layout(set = 0, binding = 0) uniform sampler2D depthMap;
layout(set = 0, binding = 1) uniform sampler2D normalMap;
layout(set = 0, binding = 2) uniform sampler2D albedoMap;
layout(set = 0, binding = 3) uniform sampler2D detailMap;
layout(set = 0, binding = 4) uniform sampler2D emissiveMap;
layout(set = 0, binding = 5) uniform sampler2D occlusionMap;
layout(set = 0, binding = 6) uniform sampler2DArray shadowMap;
layout(set = 0, binding = 7) uniform sampler2D ltcInverses;     // the area lights' table (flame::ltc)
layout(set = 0, binding = 8) uniform sampler2D ltcAmplitudes;
layout(set = 0, binding = 9) uniform sampler2D glowMap;         // the emission, blurred (Renderer::renderGlow)

layout(location = 0) in vec2 vUv;
layout(location = 0) out vec4 outColor;

struct PBRData
{
    vec3 position;
    vec3 normal;
    vec3 albedo;
    vec3 viewDir;
    vec3 lightDir;
    float roughness;
    float metallic;
    vec3 fresnel0;
    float ao;
};

float distributionGGX(vec3 N, vec3 H, float roughness)
{
    float a = roughness * roughness;
    float a2 = a * a;
    float NdotH = max(dot(N, H), 0.0);
    float denom = NdotH * NdotH * (a2 - 1.0) + 1.0;
    return a2 / (PI * denom * denom);   // (Flame's had a2 * NdotH on top, which dims every highlight)
}

float geometrySchlickGGX(float NdotV, float roughness)
{
    float r = roughness + 1.0;
    float k = r * r / 8.0;
    return NdotV / (NdotV * (1.0 - k) + k);
}

float geometrySmith(vec3 N, vec3 V, vec3 L, float roughness)
{
    return geometrySchlickGGX(max(dot(N, V), 0.0), roughness) * geometrySchlickGGX(max(dot(N, L), 0.0), roughness);
}

vec3 fresnelSchlick(float cosTheta, vec3 F0)
{
    float t = clamp(1.0 - cosTheta, 0.0, 1.0);
    return F0 + (1.0 - F0) * t * t * t * t * t;
}

vec3 fresnelSchlickRoughness(float cosTheta, vec3 F0, float roughness)
{
    float t = clamp(1.0 - cosTheta, 0.0, 1.0);
    return F0 + (max(vec3(1.0 - roughness), F0) - F0) * t * t * t * t * t;
}

vec3 BRDF(PBRData pbr)
{
    vec3 H = normalize(pbr.viewDir + pbr.lightDir);
    float NdotL = max(dot(pbr.normal, pbr.lightDir), 0.0);
    float NdotV = max(dot(pbr.normal, pbr.viewDir), 0.0);
    float NDF = distributionGGX(pbr.normal, H, pbr.roughness);
    float G = geometrySmith(pbr.normal, pbr.viewDir, pbr.lightDir, pbr.roughness);
    vec3 F = fresnelSchlick(max(dot(H, pbr.viewDir), 0.0), pbr.fresnel0);
    vec3 specular = NDF * G * F / (4.0 * NdotV * NdotL + 0.0001);
    vec3 kD = (1.0 - F) * (1.0 - pbr.metallic);
    vec3 diffuse = kD * pbr.albedo / PI;
    return (diffuse + specular) * NdotL;
}

// VarianceShadow: lit for sure in front of the mean depth; behind it, Chebyshev's bound on the lit fraction, with
// the faintest part cut away (light bleeding through overlapping occluders).
float varianceShadow(vec2 moments, float compare)
{
    if (compare <= moments.x) { return 1.0; }
    float variance = max(moments.y - moments.x * moments.x, draw.frame.shadowParams.y);
    float d = compare - moments.x;
    float pMax = variance / (variance + d * d);
    float cut = draw.frame.shadowParams.x;
    return clamp((pMax - cut) / (1.0 - cut), 0.0, 1.0);
}

float cascadeShadow(vec3 world, int cascade)
{
    vec4 light = draw.frame.cascadeViewProjection[cascade] * vec4(world, 1.0);
    vec3 at = light.xyz / light.w;
    vec2 uv = at.xy * 0.5 + 0.5;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 || at.z > 1.0) { return 1.0; }
    return varianceShadow(texture(shadowMap, vec3(uv, float(cascade))).xy, at.z);
}

// The sun's shadow at a view-space point: from the first cascade that reaches its depth, blended into the next one
// near the end of its range.
float sunShadow(vec3 position, vec3 normal, vec3 lightDir)
{
    float depth = position.z;
    vec3 world = (draw.frame.inverseView * vec4(position + normal * 0.03, 1.0)).xyz;
    for (int i = 0; i < CASCADES; i++)
    {
        float far = draw.frame.cascadeSplits[i];
        if (depth < far)
        {
            float shadow = cascadeShadow(world, i);
            float near = i == 0 ? draw.frame.params.x : draw.frame.cascadeSplits[i - 1];
            float blend = (depth - near) / (far - near);
            float zone = draw.frame.shadowParams.z;
            if (i + 1 < CASCADES && blend > 1.0 - zone)
            {
                shadow = mix(shadow, cascadeShadow(world, i + 1), (blend - (1.0 - zone)) / zone);
            }
            return mix(1.0, shadow, draw.frame.shadowParams.w);
        }
    }
    return 1.0;
}

vec3 directionalLight(DirectionalLight light, PBRData pbr, bool shadowed)
{
    pbr.lightDir = -normalize(mat3(draw.frame.view) * light.direction.xyz);
    float shadow = shadowed ? sunShadow(pbr.position, pbr.normal, pbr.lightDir) : 1.0;
    return BRDF(pbr) * light.radiance.rgb * light.radiance.a * shadow;
}

vec3 pointLight(PointLight light, PBRData pbr)
{
    vec3 at = (draw.frame.view * vec4(light.positionRadius.xyz, 1.0)).xyz;
    pbr.lightDir = normalize(at - pbr.position);
    float distance = length(at - pbr.position);
    float denom = distance / max(light.positionRadius.w, 0.001) + 1.0;
    // (Flame stopped at 0.05, which left a ring where the light ended: this fades to it instead)
    float attenuation = light.radiance.a / (denom * denom) - 0.05;
    if (attenuation <= 0.0) { return vec3(0.0); }
    return BRDF(pbr) * light.radiance.rgb * attenuation;
}

vec3 spotLight(SpotLight light, PBRData pbr)
{
    vec3 at = (draw.frame.view * vec4(light.positionRadius.xyz, 1.0)).xyz;
    vec3 dir = normalize(mat3(draw.frame.view) * light.direction.xyz);
    pbr.lightDir = normalize(at - pbr.position);
    float DdotL = dot(dir, -pbr.lightDir);
    float aperture = clamp((DdotL - light.aperture.x) / (1.0 - light.aperture.y), 0.0, 1.0);
    float distance = length(at - pbr.position);
    float denom = distance / max(light.positionRadius.w, 0.001) + 1.0;
    // (Flame stopped at 0.05, which left a ring where the light ended: this fades to it instead)
    float attenuation = light.radiance.a / (denom * denom) - 0.05;
    if (attenuation <= 0.0) { return vec3(0.0); }
    return BRDF(pbr) * light.radiance.rgb * attenuation * aperture;
}

// ---- area lights: linearly transformed cosines (Heitz et al. 2016). flame::ltc fits the table, and checks the same
// integral against brute force.

// What a point sees of the area lights: for each, the cosine's integral over the light (in the frame of the normal:
// `toLocal`) for the diffuse part, and the transformed cosine's (`toLobe`) for the specular, scaled by how much the
// lobe reflects (`reflectance`). Each fades out toward its range.
vec3 areaLights(PBRData pbr)
{
    int count = int(draw.frame.extra.x);
    if (count == 0) { return vec3(0.0); }
    float NdotV = clamp(dot(pbr.normal, pbr.viewDir), 0.0, 1.0);
    vec2 uv = vec2(pbr.roughness, sqrt(1.0 - NdotV)) * (63.0 / 64.0) + 0.5 / 64.0;
    vec4 t1 = texture(ltcInverses, uv);
    vec4 t2 = texture(ltcAmplitudes, uv);
    vec3 T1 = pbr.viewDir - pbr.normal * dot(pbr.viewDir, pbr.normal);
    T1 = dot(T1, T1) > 1e-8 ? normalize(T1) : normalize(cross(pbr.normal, abs(pbr.normal.x) < 0.9 ? vec3(1, 0, 0) : vec3(0, 1, 0)));
    mat3 toLocal = transpose(mat3(T1, cross(pbr.normal, T1), pbr.normal));
    mat3 toLobe = mat3(vec3(t1.x, 0.0, t1.y), vec3(0.0, 1.0, 0.0), vec3(t1.z, 0.0, t1.w)) * toLocal;
    vec3 reflectance = pbr.fresnel0 * t2.x + (1.0 - pbr.fresnel0) * t2.y;
    vec3 diffuseColor = pbr.albedo * (1.0 - pbr.metallic);
    mat3 view = mat3(draw.frame.view);
    vec3 sum = vec3(0.0);
    for (int i = 0; i < count; i++)
    {
        AreaLight light = draw.frame.areaLights[i];
        vec3 center = (draw.frame.view * vec4(light.centerRange.xyz, 1.0)).xyz - pbr.position;
        float d2 = dot(center, center);
        float range2 = light.centerRange.w * light.centerRange.w;
        if (d2 > range2) { continue; }
        vec3 right = view * light.right.xyz;
        vec3 up = view * light.up.xyz;
        bool twoSided = light.right.w > 0.5;
        if (!twoSided && dot(center, cross(right, up)) >= 0.0) { continue; }    // behind it
        // (the corners round counterclockwise seen from the point, in front)
        vec3 p[4] = vec3[4](center - right - up, center - right + up, center + right + up, center + right - up);
        vec3 local[4] = vec3[4](toLocal * p[0], toLocal * p[1], toLocal * p[2], toLocal * p[3]);
        float diffuse = quadIntegral(local);
        diffuse = twoSided ? abs(diffuse) : max(diffuse, 0.0);
        if (diffuse <= 0.0) { continue; }   // (all of it below the surface's horizon: none for the lobe either)
        vec3 lobe[4] = vec3[4](toLobe * p[0], toLobe * p[1], toLobe * p[2], toLobe * p[3]);
        float specular = quadIntegral(lobe);
        specular = twoSided ? abs(specular) : max(specular, 0.0);
        float fade = clamp(1.0 - (d2 / range2) * (d2 / range2), 0.0, 1.0);
        sum += light.radiance.rgb * light.radiance.a * fade * fade * (diffuseColor * diffuse + reflectance * specular);
    }
    return sum;
}

// CalcAmbientLight: light from the environment map, or from the sky above and the ground below (sky.glsl); or, where
// the scene has global illumination, the diffuse part from its probes (gi.glsl), which bring the sky's light and the
// light bounced off everything else, as far as it reaches.
vec3 ambientLight(PBRData pbr)
{
    vec3 worldNormal = mat3(draw.frame.inverseView) * pbr.normal;
    AmbientSpecular s = ambientSpecular(pbr.normal, pbr.viewDir, pbr.fresnel0, pbr.roughness, pbr.ao, pbr.position);
    vec3 light = hemisphereLight(worldNormal) * draw.frame.fog.w;
    if (giOn())
    {
        vec3 world = (draw.frame.inverseView * vec4(pbr.position, 1.0)).xyz;
        vec4 g = giIrradianceAt(world, worldNormal, giBias(worldNormal, mat3(draw.frame.inverseView) * -pbr.viewDir));
        light = mix(light, g.rgb, g.a);
    }
    vec3 diffuse = light * pbr.albedo * (1.0 - s.reflectance) * (1.0 - pbr.metallic) * pbr.ao;
    return diffuse + s.seen * s.reflectance * s.visible;
}

vec3 skyAt(vec3 worldDir)
{
    if (hasEnvironment())
    {
        // the panorama, and the sun's disc where the sun is (the panorama's own is dimmed: env_decode.frag)
        vec3 sky = environmentSkyAt(worldDir);
        if (draw.frame.counts.x < 0.5) { return sky; }
        float toSun = max(dot(worldDir, -normalize(draw.frame.dirLights[0].direction.xyz)), 0.0);
        return sky + draw.frame.dirLights[0].radiance.rgb * pow(toSun, 900.0) * 40.0;
    }
    vec3 color = skyGradient(worldDir);
    if (draw.frame.counts.x > 0.5)
    {
        float toSun = max(dot(worldDir, -normalize(draw.frame.dirLights[0].direction.xyz)), 0.0);
        color += draw.frame.dirLights[0].radiance.rgb * pow(toSun, 900.0) * 40.0;
    }
    return color * draw.frame.skyColor.a;
}

// ExpSqFog: thicker with distance past `start`, colored toward the sun's color when looking at it.
vec3 fog(vec3 color, vec3 viewVector)
{
    float start = draw.frame.fog.x;
    float end = draw.frame.fog.y;
    float distance = length(viewVector);
    if (distance < start) { return color; }
    vec3 viewDir = normalize(viewVector);
    float depth = (distance - start) / (end - start);
    float VdotL = 0.0;
    if (draw.frame.counts.x > 0.5)
    {
        vec3 lightDir = -normalize(mat3(draw.frame.view) * draw.frame.dirLights[0].direction.xyz);
        VdotL = max(dot(viewDir, lightDir), 0.0);
    }
    vec3 fogColor = mix(draw.frame.horizonColor.rgb * draw.frame.skyColor.a,
                        draw.frame.dirLights[0].radiance.rgb * 0.8, pow(VdotL, 8.0));
    float f = exp(-depth * depth * draw.frame.fog.z);
    return mix(fogColor, color, f);
}

// The emission's glow round this pixel, as bright as emission is (Flame added its blurred emission in place of the
// emission, so the glow covers the emission too).
vec3 glowAt(vec2 uv)
{
    float strength = draw.frame.extra.z;
    return strength > 0.0 ? texture(glowMap, uv).rgb * strength * 5.0 : vec3(0.0);
}

void main()
{
    float depth = texture(depthMap, vUv).r;
    vec4 view = draw.frame.inverseProjection * vec4(vUv * 2.0 - 1.0, depth, 1.0);
    vec3 position = view.xyz / view.w;
    if (depth >= 1.0)
    {
        vec3 dir = normalize(mat3(draw.frame.inverseView) * position);
        outColor = vec4(skyAt(dir) + glowAt(vUv), 1.0);
        return;
    }
    vec4 albedo = texture(albedoMap, vUv);
    vec4 detail = texture(detailMap, vUv);
    PBRData pbr;
    pbr.position = position;
    pbr.normal = normalize(texture(normalMap, vUv).xyz);
    pbr.albedo = albedo.rgb;
    pbr.viewDir = normalize(-position);
    pbr.roughness = clamp(detail.r, 0.04, 1.0);
    pbr.metallic = detail.g;
    pbr.fresnel0 = mix(vec3(0.04), albedo.rgb, detail.g);
    pbr.ao = texture(occlusionMap, vUv).r;
    pbr.lightDir = vec3(0.0);

    vec3 radiance = vec3(0.0);
    for (int i = 0; i < int(draw.frame.counts.x); i++) { radiance += directionalLight(draw.frame.dirLights[i], pbr, i == 0); }
    for (int i = 0; i < int(draw.frame.counts.y); i++) { radiance += pointLight(draw.frame.pointLights[i], pbr); }
    for (int i = 0; i < int(draw.frame.counts.z); i++) { radiance += spotLight(draw.frame.spotLights[i], pbr); }
    radiance += areaLights(pbr);
    radiance += ambientLight(pbr);
    vec3 color = radiance + texture(emissiveMap, vUv).rgb * 5.0;
    outColor = vec4(fog(color, -position) + glowAt(vUv), albedo.a);
}
