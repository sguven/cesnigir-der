// A loft is a row of elliptical sections following a spine. Keep one indexed
// geometry per moving part, including its markings. Local +X faces forward.
import * as T from 'three';

const palette = new Map();
function colour(hex) {
  if (!palette.has(hex)) palette.set(hex, new T.Color(hex));
  return palette.get(hex);
}

// One small repeating grain for all coats. The mip levels keep hair from
// shimmering when seen from the other side of a field.
let material;
export function coatMaterial() {
  if (material) return material;
  const size = 128, bytes = new Uint8Array(size * size * 4);
  let seed = 158;
  function random() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  const noise = Float32Array.from({ length: size * size }, () => random() - .5);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = y * size + x;
    let v = 217 + noise[n] * 45;
    for (let j = 1; j <= 7; j++) v += noise[((y + (j >> 2)) % size) * size + (x + j) % size] * 27;
    bytes.fill(Math.max(115, Math.min(255, v)), n * 4, n * 4 + 3);
    bytes[n * 4 + 3] = 255;
  }
  const map = new T.DataTexture(bytes, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  material = new T.MeshStandardMaterial({ vertexColors: true, map, roughness: .93 });
  return material;
}

export function sculpt(level) {
  const positions = [], colors = [], uv = [], indices = [];
  const fine = level === 0, far = level === 2;
  // A row holds axial position, centre, two radii, colour, and lateral offset.
  // Orientation is X (trunk), Y (leg/neck) or Z (wing). Optional pigment
  // colours the back, flank and underside independently at each station.
  function loft(axis, rows, sides, pigment, mirror = 1) {
    const n = sides[level];
    let prev, prevTip;
    const reverse = (axis === 'y') !== (mirror < 0);
    function tri(a, b, c) { indices.push(a, reverse ? c : b, reverse ? b : c); }
    for (let k = 0; k < rows.length; k++) {
      const [d, mid, a, b, hex, shift = 0] = rows[k];
      const tip = !a && !b, start = positions.length / 3;
      for (let j = 0; j < (tip ? 1 : n); j++) {
        const angle = j * Math.PI * 2 / n;
        const u = tip ? 0 : Math.cos(angle), v = tip ? 0 : Math.sin(angle);
        const x = axis === 'x' ? d : mid + a * u;
        const y = axis === 'x' ? mid + a * u : axis === 'y' ? d : shift + b * v;
        const z = (axis === 'z' ? d : shift + b * v) * mirror;
        positions.push(x, y, z);
        uv.push(x * 1.75 + z * .51, y * 2.35 + z * 1.17 - x * .2);
        const rgb = colour(pigment ? pigment(hex, u, v, d, k) : hex);
        colors.push(rgb.r, rgb.g, rgb.b);
      }
      if (k) for (let j = 0; j < n; j++) {
        const next = (j + 1) % n;
        if (!prevTip) tri(prev + j, prev + next, start + (tip ? 0 : j));
        if (!tip) tri(prev + (prevTip ? 0 : next), start + next, start + j);
      }
      prev = start; prevTip = tip;
    }
  }
  // Small details use the same indexed surface, with no separate material or draw.
  function oval(hex, x, y, z, a, b, c, slope = 0) {
    const rings = fine ? [-1, -.48, .48, 1] : [-1, 0, 1];
    loft('x', rings.map(t => {
      const r = Math.sqrt(1 - t * t);
      return [x + a * t, y + slope * t, b * r, c * r, hex, z];
    }), [6, 5, 4]);
  }
  function build() {
    const g = new T.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  return { loft, oval, fine, far, build };
}
