import type * as ThreeTypes from 'three';
type ThreeModule = typeof import('three');

/** A thin, cupped surface with a tapered tip and a softly shaded base. */
export function createPetalGeometry(
  THREE: ThreeModule,
  length: number,
  width: number,
  leaf = false,
): ThreeTypes.BufferGeometry {
  const across = leaf ? 8 : 16;
  const along = leaf ? 9 : 16;
  const vertices: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const uv: number[] = [];
  for (let row = 0; row <= along; row++) {
    const t = row / along;
    const outline = Math.max(0.002, Math.sin(Math.PI * t)) ** (leaf ? 0.86 : 0.42);
    const taper = leaf ? 1.17 - 0.5 * t : 0.38 + t;
    for (let col = 0; col <= across; col++) {
      const u = (col / across) * 2 - 1;
      const x = u * width * 0.5 * outline * taper;
      const crease = Math.abs(u) * outline;
      const flute = Math.sin(13 * u + 2 * t);
      // A folded midrib, fluted edges and a recurved lip, all relative to length.
      const y = length * (leaf
        ? .19 * Math.sin(Math.PI * t) + .09 * crease
        : .24 * t * t + .16 * crease ** 2 + (.028 * flute - .13) * t ** 6);
      vertices.push(x, y, length * t);
      uv.push((u + 1) / 2, t);
      const shade = .5 + .5 * t;
      if (leaf) {
        const rib = col === across / 2 ? 1.4 : 1;
        colors.push(shade * rib, shade * rib, .73 + .2 * t);
      } else colors.push(.75 + .25 * t, shade, .65 + .35 * t);
      if (row < along && col < across) {
        const a = row * (across + 1) + col;
        indices.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
