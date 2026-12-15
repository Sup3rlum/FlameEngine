// Global illumination from probes (flame::gi): reading them, and what the passes that make them share. (After
// common.glsl.) The probes are a grid over the scene, draw.frame.giProbes; each holds, in two atlases, its irradiance
// (6 by 6 texels, octahedral, with a border) and its distances to what is round it (mean and mean squared, 14 by 14),
// and in giProbes, how far it was moved from its place on the grid and whether it is on (and if not, whether it is
// inside something or out in the open). The scene's distance field and its surfaces' colors and normals are volumes
// over the same space.

layout(set = 2, binding = 0) uniform sampler2D giIrradiance;
layout(set = 2, binding = 1) uniform sampler2D giDepths;
layout(set = 2, binding = 2) uniform sampler3D giProbeData;    // offset from the grid (xyz), on (w: 1) or off: inside
                                                                // something (0.25) or out in the open (0)
layout(set = 2, binding = 3) uniform sampler3D giField;        // the surfaces' color (rgb), the distance to them (a)
layout(set = 2, binding = 4) uniform sampler3D giNormals;      // their normals (rgb, from 0 to 1)

#define GI_RAYS 128
#define GI_IRRADIANCE_TILE 8
#define GI_DEPTH_TILE 16

bool giOn() { return draw.frame.giCounts.w > 0.5; }

vec2 signNotZero(vec2 v) { return vec2(v.x >= 0.0 ? 1.0 : -1.0, v.y >= 0.0 ? 1.0 : -1.0); }

// A direction as a point of the octahedral square (-1 to 1 each way): the upper half in the middle diamond, the lower
// folded out into the corners.
vec2 octEncode(vec3 n)
{
    vec3 a = n / (abs(n.x) + abs(n.y) + abs(n.z));
    vec2 p = a.xz;
    if (a.y < 0.0) { p = (1.0 - abs(p.yx)) * signNotZero(p); }
    return p;
}

vec3 octDecode(vec2 p)
{
    vec3 n = vec3(p.x, 1.0 - abs(p.x) - abs(p.y), p.y);
    if (n.y < 0.0) { n.xz = (1.0 - abs(n.zx)) * signNotZero(n.xz); }
    return normalize(n);
}

int giProbeIndex(ivec3 c)
{
    ivec3 n = ivec3(draw.frame.giCounts.xyz);
    return c.x + n.x * (c.y + n.y * c.z);
}

ivec3 giProbeCoord(int i)
{
    ivec3 n = ivec3(draw.frame.giCounts.xyz);
    return ivec3(i % n.x, (i / n.x) % n.y, i / (n.x * n.y));
}

// Where probe `i`'s tile in an atlas of `tile`-texel tiles starts.
ivec2 giTileCorner(int i, int tile)
{
    int columns = int(draw.frame.giVolumeSize.w);
    return ivec2(i % columns, i / columns) * tile;
}

// The texel coordinates (not normalized) of `dir` in probe `i`'s tile: its middle, past the border.
vec2 giTileTexel(int i, vec3 dir, int tile)
{
    return vec2(giTileCorner(i, tile)) + 1.0 + (octEncode(dir) * 0.5 + 0.5) * float(tile - 2);
}

// Where probe `c` is: on the grid, moved by its offset.
vec3 giProbePosition(ivec3 c)
{
    return draw.frame.giProbes.xyz + vec3(c) * draw.frame.giProbes.w + texelFetch(giProbeData, c, 0).xyz;
}

// The diffuse light (irradiance over pi, as hemisphereLight's) reaching a surface at `p` (world) facing `n`, from the
// 8 probes round it, each weighted by how near it is (trilinearly), by whether it is in front of the surface (less if
// behind, wrapped), and by whether it can see the surface: from its distances in the surface's direction, Chebyshev's
// bound on the chance that nothing nearer is in the way. `bias` moves the surface off itself first (toward its normal
// and the eye), so its own probes' distances don't hide it. In w, how much it is the probes' to light: the share of
// those round it that are on, against those off out in the open, which leave it to the sky's light (0: none are on).
vec4 giIrradianceAt(vec3 p, vec3 n, vec3 bias)
{
    vec3 origin = draw.frame.giProbes.xyz;
    float spacing = draw.frame.giProbes.w;
    ivec3 counts = ivec3(draw.frame.giCounts.xyz);
    vec3 q = p + bias;
    vec3 g = (q - origin) / spacing;
    ivec3 base = clamp(ivec3(floor(g)), ivec3(0), counts - 2);
    vec3 alpha = clamp(g - vec3(base), 0.0, 1.0);
    vec2 irradianceSize = vec2(textureSize(giIrradiance, 0));
    vec2 depthSize = vec2(textureSize(giDepths, 0));
    vec3 sum = vec3(0.0);
    float total = 0.0;
    float covered = 0.0;
    float open = 0.0;
    for (int k = 0; k < 8; k++)
    {
        ivec3 o = ivec3(k & 1, (k >> 1) & 1, (k >> 2) & 1);
        ivec3 c = base + o;
        vec4 data = texelFetch(giProbeData, c, 0);
        vec3 near = mix(1.0 - alpha, alpha, vec3(o));
        float trilinear = near.x * near.y * near.z;
        // (one off inside something neither lights the surface nor leaves it to the sky: by a thick wall, as many as
        // half the probes round it are in the wall, and the sky's light in their place lit the wall as if outdoors)
        if (data.w < 0.5)
        {
            if (data.w < 0.125) { open += trilinear; }
            continue;
        }
        vec3 at = origin + vec3(c) * spacing + data.xyz;
        // (behind the surface: wrapped, so that a probe just behind it still counts for a little)
        vec3 toProbe = normalize(at - p);
        float wrap = (dot(toProbe, n) + 1.0) * 0.5;
        float w = wrap * wrap + 0.2;
        // whether the probe sees the surface
        vec3 out_ = q - at;
        float d = length(out_);
        int i = giProbeIndex(c);
        vec2 m = textureLod(giDepths, giTileTexel(i, out_ / max(d, 1e-4), GI_DEPTH_TILE) / depthSize, 0.0).rg;
        if (d > m.x)
        {
            float variance = abs(m.y - m.x * m.x);
            float beyond = d - m.x;
            float chebyshev = variance / (variance + beyond * beyond);
            w *= max(chebyshev * chebyshev * chebyshev, 0.0);
        }
        // (the faintest weights crushed further, so a probe that can hardly see the surface hardly counts)
        w = max(w, 1e-6);
        if (w < 0.2) { w *= w * w / 0.04; }
        w *= trilinear;
        vec3 e = textureLod(giIrradiance, giTileTexel(i, n, GI_IRRADIANCE_TILE) / irradianceSize, 0.0).rgb;
        sum += e * w;
        total += w;
        covered += trilinear;
    }
    return vec4(total > 0.0 ? sum / total : vec3(0.0), covered > 0.0 ? covered / (covered + open) : 0.0);
}

// How far to move a surface at `p` facing `n`, seen along `view` (from the eye to it), before seeking its probes.
vec3 giBias(vec3 n, vec3 view)
{
    return n * draw.frame.giParams.x - view * draw.frame.giParams.y;
}

// ---- tracing (the passes that make the probes)

// The i-th of n directions spread evenly over the sphere (spherical Fibonacci).
vec3 sphericalFibonacci(float i, float n)
{
    const float PHI = 1.6180339887;
    float phi = 2.0 * PI * fract(i * (PHI - 1.0));
    float cosTheta = 1.0 - (2.0 * i + 1.0) / n;
    float sinTheta = sqrt(clamp(1.0 - cosTheta * cosTheta, 0.0, 1.0));
    return vec3(cos(phi) * sinTheta, cosTheta, sin(phi) * sinTheta);
}

uint giHash(uint x)
{
    x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16;
    return x;
}

// A rotation chosen at random by `seed` (Shoemake's uniform random quaternion), which turns the rays of an update.
mat3 giRotation(uint seed)
{
    float u1 = float(giHash(seed) & 0xffffffu) / 16777216.0;
    float u2 = float(giHash(seed + 0x9e3779b9u) & 0xffffffu) / 16777216.0;
    float u3 = float(giHash(seed + 0x3c6ef372u) & 0xffffffu) / 16777216.0;
    vec4 q = vec4(sqrt(1.0 - u1) * sin(2.0 * PI * u2), sqrt(1.0 - u1) * cos(2.0 * PI * u2),
                  sqrt(u1) * sin(2.0 * PI * u3), sqrt(u1) * cos(2.0 * PI * u3));
    float x = q.x, y = q.y, z = q.z, w = q.w;
    return mat3(1.0 - 2.0 * (y * y + z * z), 2.0 * (x * y + z * w), 2.0 * (x * z - y * w),
                2.0 * (x * y - z * w), 1.0 - 2.0 * (x * x + z * z), 2.0 * (y * z + x * w),
                2.0 * (x * z + y * w), 2.0 * (y * z - x * w), 1.0 - 2.0 * (x * x + y * y));
}

// Ray `r` of an update turned by `rotation`.
vec3 giRayDirection(int r, mat3 rotation)
{
    return normalize(rotation * sphericalFibonacci(float(r), float(GI_RAYS)));
}

// Where `p` (world) is in the volumes, from 0 to 1 each way.
vec3 giVolumeUvw(vec3 p)
{
    return (p - draw.frame.giVolume.xyz) / (draw.frame.giVolume.w * draw.frame.giVolumeSize.xyz);
}

bool giInVolume(vec3 uvw) { return all(greaterThanEqual(uvw, vec3(0.0))) && all(lessThanEqual(uvw, vec3(1.0))); }

// How far `uvw` (in the volumes) is from the surfaces, thickened by half a voxel: sampled between voxels, an unsigned
// distance doesn't fall to 0 at a surface (it dips to about half a voxel), so a ray would slip through thin walls.
float giSurfaceDistance(vec3 uvw)
{
    return textureLod(giField, uvw, 0.0).a - 0.5 * draw.frame.giVolume.w;
}

// What a ray from `origin` along `dir` (of length 1) meets within `reach`: how far along it (t), or -1 if nothing,
// marching the distance field (sphere tracing). From outside the volumes, from where it enters them: a probe at their
// edge, pushed off a surface (gi_probes.comp), can be just outside, and had all its rays leave the scene at once, its
// distances as far as they go every way; it lit what was round it as if it saw it, through a roof or a floor.
float giTrace(vec3 origin, vec3 dir, float reach)
{
    float voxel = draw.frame.giVolume.w;
    vec3 lo = draw.frame.giVolume.xyz;
    vec3 hi = lo + voxel * draw.frame.giVolumeSize.xyz;
    vec3 inverse = 1.0 / mix(dir, vec3(1e-9), lessThan(abs(dir), vec3(1e-9)));
    vec3 a = (lo - origin) * inverse;
    vec3 b = (hi - origin) * inverse;
    vec3 near = min(a, b);
    vec3 far = max(a, b);
    float enter = max(max(near.x, near.y), max(near.z, 0.0));
    float leave = min(far.x, min(far.y, far.z));
    if (leave <= enter) { return -1.0; }
    float t = enter > 0.0 ? enter + voxel * 0.01 : 0.0;
    for (int i = 0; i < 192 && t < reach; i++)
    {
        vec3 uvw = giVolumeUvw(origin + dir * t);
        if (!giInVolume(uvw)) { return -1.0; }
        float e = giSurfaceDistance(uvw);
        if (e < voxel * 0.1) { return t; }
        t += max(e, voxel * 0.2);
    }
    return -1.0;
}

// How much of a light `reach` away (the sun: however far) reaches `origin` (off a surface) along `dir`: a soft shadow
// from how near the march toward it passes surfaces.
float giVisible(vec3 origin, vec3 dir, float reach)
{
    float voxel = draw.frame.giVolume.w;
    float t = 0.0;
    float lit = 1.0;
    for (int i = 0; i < 96 && t < reach; i++)
    {
        vec3 uvw = giVolumeUvw(origin + dir * t);
        if (!giInVolume(uvw)) { break; }
        float e = giSurfaceDistance(uvw);
        if (e < voxel * 0.1) { return 0.0; }
        lit = min(lit, 8.0 * e / max(t, voxel));
        t += max(e, voxel * 0.4);
    }
    return clamp(lit, 0.0, 1.0);
}

// The voxel `p` (world) is in.
ivec3 giVoxelAt(vec3 p)
{
    ivec3 n = ivec3(draw.frame.giVolumeSize.xyz);
    return clamp(ivec3(floor(giVolumeUvw(p) * vec3(n))), ivec3(0), n - 1);
}

// The surfaces' normal at `p` (world): the nearest surface's, from the voxel it is in (not filtered: either side of
// a wall a few voxels thick has its own).
vec3 giNormalAt(vec3 p)
{
    vec3 n = texelFetch(giNormals, giVoxelAt(p), 0).rgb * 2.0 - 1.0;
    return dot(n, n) > 1e-4 ? normalize(n) : vec3(0.0, 1.0, 0.0);
}

// The normal of the surface a ray along `dir` met at `hit` (giTrace's): from the voxel half a voxel back along it,
// whose middle is on the side the ray came from. (The voxel `hit` is in may have its middle past a wall thinner
// than a voxel, and that side's normal: the ray would seem to have met the wall's back.)
vec3 giHitNormal(vec3 hit, vec3 dir)
{
    return giNormalAt(hit - dir * draw.frame.giVolume.w * 0.5);
}
