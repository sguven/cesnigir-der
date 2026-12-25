// Tree crowns and trunks. Ground vegetation is baked into the terrain material.
import * as THREE from 'three';
import { addWorldVaryings, triplanarMaterial } from './pbr.js';

// ------------------------------------------------------------------ tree canopies
// The canopies are smooth low-poly volumes with per-vertex colour. A world-space triplanar leaf-cluster
// texture with alpha cut-out makes them porous (light and sky show through) and gives leaf-scale detail;
// the shadow pass uses a depth material with the same cut-out so the shadows are dappled, not solid.
export function canopyMaterials(lib, { quality = 2 } = {}) {
  const fol = lib.tex('foliage.png', true);
  const SAMPLE = /* glsl */`
    vec3 fN = normalize(vWNormal);
    vec3 fW = kk_triW(fN, 3.0);
    vec4 leaf = kk_tri(tFol, vWPos * 0.62, fW);`;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, vertexColors: true, alphaTest: 0.535, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tFol = { value: fol };
    addWorldVaryings(shader, '', '', 'uniform sampler2D tFol;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', SAMPLE + /* glsl */`
        // leaf texture modulates the per-tree vertex colour; darker, bluer in the canopy's lower/inner parts
        diffuseColor.rgb *= leaf.rgb / 0.30;
        diffuseColor.rgb *= 0.64 + 0.36 * smoothstep(-0.6, 0.8, fN.y);
        diffuseColor.a = leaf.a;
        // v1.21: real leaves are greyer olive than paint green
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), diffuseColor.rgb, 0.70);`)
      .replace('#include <opaque_fragment>', /* glsl */`
        // v1.21: light through the leaves. Looking towards the sun a canopy glows yellow-green at its edges instead of
        // being a dark blob, and the shaded side still gets some light wrapped round it.
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 L = directionalLights[ 0 ].direction;
          float back = pow(max(dot(-geometryViewDir, L), 0.0), 3.0);
          float wrap = clamp(dot(normal, L) * 0.5 + 0.5, 0.0, 1.0);
          outgoingLight += diffuseColor.rgb * vec3(1.0, 1.05, 0.7) * directionalLights[ 0 ].color * (0.16 * back + 0.05 * wrap);
        }
        #endif
        #include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        // soften the faceted canopy normals toward a rounded shading, and bend leaves outward a little
        normal = normalize(normal + kk_viewN(fN) * 0.5);`);
  };
  mat.customProgramCacheKey = () => 'kk_canopy2';

  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaTest: 0.535, side: THREE.DoubleSide });
  const patchDepth = (m) => {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.tFol = { value: fol };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNormal;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNormal = normalize(mat3(modelMatrix) * normal);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWPos; varying vec3 vWNormal; uniform sampler2D tFol;
          vec3 kk_triW(vec3 n, float k) { vec3 w = pow(abs(n), vec3(k)); return w / (w.x + w.y + w.z); }
          vec4 kk_tri(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z; }`)
        .replace('#include <map_fragment>', SAMPLE + '\ndiffuseColor.a = leaf.a;');
    };
    m.customProgramCacheKey = () => 'kk_canopy_depth_' + m.type;
    return m;
  };
  patchDepth(depth);
  const distance = patchDepth(new THREE.MeshDistanceMaterial({ alphaTest: 0.535, side: THREE.DoubleSide }));
  return { material: mat, depth, distance };
}

export function trunkMaterial(lib) {
  const wood = lib.set('wood');
  return triplanarMaterial({ set: wood, scale: 0.6, normalScale: 1.2, antiTile: 0.3, sharp: 6, tint: new THREE.Color(0xb49c82), roughBase: 1.0, cacheKey: 'trunk',
    extraFrag: `albedo = vec3(dot(albedo, vec3(0.33))) * vec3(0.77, 0.68, 0.54) * 1.65; albedo *= 0.8 + 0.4 * kk_tri(tRgh, vWPos * 0.9, kkW).r;` });
}
