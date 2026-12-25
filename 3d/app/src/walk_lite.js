// Low-end walking reuses the existing colour maps and geometry. Project one texture
// and compute diffuse lighting per vertex, without normal, roughness or shadow passes.
import * as THREE from 'three';

function surface(source, data, sun, terrain) {
  const { texture, scale, tint, key } = data;
  const colour = (tint || source.color).clone();
  if (key === 'facade') colour.multiplyScalar(2.8);
  if (key === 'roof') colour.multiplyScalar(2.1);
  if (key === 'rd_asphalt') colour.multiplyScalar(3.1);
  if (key === 'rd_square') colour.multiply(new THREE.Color(0.78, 0.98, 1.23));
  if (key === 'trunk') colour.multiply(new THREE.Color(0.48, 0.57, 0.66));
  if (key === 'ashlar') colour.multiply(new THREE.Color(0.98, 1.08, 1.19));
  if (key === 'leaves') colour.multiplyScalar(2.8);
  const m = new THREE.MeshBasicMaterial({
    color: colour, vertexColors: source.vertexColors, side: source.side,
    map: terrain ? source.map : null, alphaTest: source.alphaTest,
    polygonOffset: source.polygonOffset, polygonOffsetFactor: source.polygonOffsetFactor,
    polygonOffsetUnits: source.polygonOffsetUnits,
  });
  m.onBeforeCompile = shader => {
    shader.uniforms.walkSun = sun;
    shader.uniforms.walkTexture = { value: texture };
    shader.uniforms.walkFrequency = { value: 1/scale };
    const varying = 'varying vec2 vWalkUV; varying float vWalkLight;\n';
    shader.vertexShader = varying + 'uniform vec3 walkSun; uniform float walkFrequency;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec3 p = (modelMatrix * vec4(position,1.)).xyz;
        vec3 n = normalize(mat3(modelMatrix)*normal);
        vec3 a = abs(n);
        vWalkUV = ${terrain ? 'p.xz' : '(a.y > max(a.x,a.z) ? p.xz : (a.x > a.z ? p.zy : p.xy))'} * walkFrequency;
        vWalkLight = 0.38 + 0.18*max(n.y,0.) + 1.08*max(0.,dot(n,walkSun));
        vWalkLight *= 0.56 + 0.44*smoothstep(-0.1,0.4,walkSun.y);
      `);
    shader.fragmentShader = varying + 'uniform sampler2D walkTexture;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec4 base = texture2D(walkTexture,vWalkUV);
        ${terrain ? 'diffuseColor.rgb = mix(diffuseColor.rgb,base.rgb,0.58);' : 'diffuseColor *= base;'}
        diffuseColor.rgb *= vWalkLight;
      `);
  };
  m.customProgramCacheKey = () => terrain ? 'walkLand' : 'walkSurface';
  return m;
}

// Swap only static scenery. Returning to normal quality restores the actual material
// instances so the time slider, layers and other camera modes continue to work.
export function walkMaterials(ctx) {
  const swaps = [], byMaterial = new Map();
  let active = false;
  function prepare(o) {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh) return;
    const src = o.material;
    const terrain = o.name === 'Arazi' || o.name === 'Arazi_Detay';
    let data = src?.userData?.walkSurface;
    if (terrain) data = { texture: ctx.lib.tex('grass_dry_c.jpg', true), scale: 4.2 };
    if (src === ctx.canopy.material) data = { texture: ctx.lib.tex('foliage.png',true), scale: 1.65, key: 'leaves' };
    if (!data || !o.geometry.attributes.normal) return;
    if (!byMaterial.has(src)) byMaterial.set(src, surface(src,data,ctx.skyUniforms.uSun,terrain));
    swaps.push([o,src,byMaterial.get(src)]);
  }
  return enabled => {
    if (active === enabled) return;
    if (!swaps.length) ctx.scene.traverse(prepare);
    for (const [obj,full,lite] of swaps) obj.material = enabled ? lite : full;
    active = enabled;
  };
}
