#!/bin/sh
# Compiles the GLSL in shaders/ to SPIR-V with glslc (the Vulkan SDK's, or shaderc's). The .spv files are committed,
# so running the engine doesn't need glslc; run this after changing a shader.
set -e
cd "$(dirname "$0")/shaders"
glslc --target-env=vulkan1.3 -O gbuffer.vert -o gbuffer.vert.spv
glslc --target-env=vulkan1.3 -O -DSKINNED gbuffer.vert -o gbuffer_skinned.vert.spv
glslc --target-env=vulkan1.3 -O gbuffer.frag -o gbuffer.frag.spv
glslc --target-env=vulkan1.3 -O -DCUTOUT gbuffer.frag -o gbuffer_cutout.frag.spv
glslc --target-env=vulkan1.3 -O shadow.vert -o shadow.vert.spv
glslc --target-env=vulkan1.3 -O -DSKINNED shadow.vert -o shadow_skinned.vert.spv
glslc --target-env=vulkan1.3 -O -DCUTOUT shadow.vert -o shadow_cutout.vert.spv
glslc --target-env=vulkan1.3 -O -DCUTOUT shadow.frag -o shadow_cutout.frag.spv
for f in shadow ssao blur glow lighting reflections tonemap fxaa bloom_down bloom_up env_decode env_reflections env_light; do glslc --target-env=vulkan1.3 -O $f.frag -o $f.frag.spv; done
glslc --target-env=vulkan1.3 -O fullscreen.vert -o fullscreen.vert.spv
for f in gi_voxelize gi_probes gi_trace meter; do glslc --target-env=vulkan1.3 -O $f.comp -o $f.comp.spv; done
glslc --target-env=vulkan1.3 -O -DSEED gi_flood.comp -o gi_seed.comp.spv
glslc --target-env=vulkan1.3 -O gi_flood.comp -o gi_flood.comp.spv
glslc --target-env=vulkan1.3 -O -DFIELD gi_flood.comp -o gi_field.comp.spv
glslc --target-env=vulkan1.3 -O gi_blend.comp -o gi_irradiance.comp.spv
glslc --target-env=vulkan1.3 -O -DDEPTH gi_blend.comp -o gi_depth.comp.spv
for f in ocean_evolve ocean_fft ocean_assemble; do glslc --target-env=vulkan1.3 -O $f.comp -o $f.comp.spv; done
glslc --target-env=vulkan1.3 -O ocean.vert -o ocean.vert.spv
glslc --target-env=vulkan1.3 -O ocean.frag -o ocean.frag.spv
echo "shaders compiled"
