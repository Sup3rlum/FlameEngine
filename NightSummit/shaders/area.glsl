// The clamped cosine's integral over a glowing rectangle (Lambert's formula, edge by edge): the lighting pass's for
// an area light's diffuse light, and its linearly transformed cosine's for the specular (lighting.frag), and global
// illumination's rays' for the light on what they meet (gi_trace.comp). (After common.glsl.)

// An edge's part in Lambert's formula for the clamped cosine's integral over a polygon (unit vectors a to b).
float edgeIntegral(vec3 a, vec3 b)
{
    float x = clamp(dot(a, b), -0.9999, 0.9999);
    return (a.x * b.y - a.y * b.x) * acos(x) * inversesqrt(1.0 - x * x) / (2.0 * PI);
}

// The clamped cosine's integral over a quad (its corners relative to the point, in the cosine's space), clipped to
// the horizon: edge by edge, cutting any that crosses it and closing the cut along it. Positive when the corners go
// round counterclockwise seen from above.
float quadIntegral(vec3 p[4])
{
    float sum = 0.0;
    vec3 exit = vec3(0.0);
    vec3 entry = vec3(0.0);
    bool cut = false;
    for (int i = 0; i < 4; i++)
    {
        vec3 a = p[i];
        vec3 b = p[(i + 1) & 3];
        bool up = a.z > 0.0;
        if (up && b.z > 0.0) { sum += edgeIntegral(normalize(a), normalize(b)); }
        else if (up != (b.z > 0.0))
        {
            vec3 c = mix(a, b, a.z / (a.z - b.z));
            c.z = 0.0;
            if (up) { sum += edgeIntegral(normalize(a), normalize(c)); exit = c; }
            else { sum += edgeIntegral(normalize(c), normalize(b)); entry = c; }
            cut = true;
        }
    }
    if (cut) { sum += edgeIntegral(normalize(exit), normalize(entry)); }
    return sum;
}
