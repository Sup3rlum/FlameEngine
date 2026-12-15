// Equirectangular panoramas, as flame::environment reads them: across, the compass all the way round, the middle
// looking along +z and the right along +x; down, from straight up to straight down. (After common.glsl, for PI.)

vec3 panoramaDirection(vec2 uv)
{
    float around = (uv.x - 0.5) * 2.0 * PI;
    float down = uv.y * PI;
    return vec3(sin(around) * sin(down), cos(down), cos(around) * sin(down));
}

vec2 panoramaUv(vec3 d)
{
    return vec2(atan(d.x, d.z) / (2.0 * PI) + 0.5, acos(clamp(d.y, -1.0, 1.0)) / PI);
}
