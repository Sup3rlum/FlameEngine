// The ambient light, shared by the lighting and reflection passes: Flame lit its scenes' surroundings with
// environment maps (CalcAmbientLight), which aren't in the repository; this lights them from a sky instead, a
// gradient from the ground up to the horizon and the zenith, with a glow round the sun. (After common.glsl.)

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
// facing up sees is the whole dome, from the zenith down to the paler horizon).
vec3 hemisphereLight(vec3 worldNormal)
{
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
// a rough surface, like the diffuse light, sees it dimmed by the ambient strength); `reflectance`, how much of that
// comes back; `visible`, how much the surroundings leave unhidden, by the ambient occlusion (Lagarde's specular
// occlusion). Normal and view direction in view space.
struct AmbientSpecular { vec3 seen; vec3 reflectance; float visible; };

AmbientSpecular ambientSpecular(vec3 normal, vec3 viewDir, vec3 fresnel0, float roughness, float ao)
{
    mat3 toWorld = mat3(draw.frame.inverseView);
    float NdotV = max(dot(normal, viewDir), 1e-4);
    vec2 ab = environmentBRDF(roughness, NdotV);
    vec3 mirror = toWorld * reflect(-viewDir, normal);
    AmbientSpecular s;
    s.seen = mix(skyGradient(mirror) * draw.frame.skyColor.a, hemisphereLight(toWorld * normal) * draw.frame.fog.w, roughness);
    s.reflectance = fresnel0 * ab.x + ab.y;
    s.visible = clamp(pow(NdotV + ao, exp2(-16.0 * roughness - 1.0)) - 1.0 + ao, 0.0, 1.0);
    return s;
}
