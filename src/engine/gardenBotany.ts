import type * as ThreeTypes from 'three';
type ThreeModule = typeof import('three');

/** A thin, cupped surface with a tapered tip and a softly shaded base. */
export function createPetalGeometry(
  THREE: ThreeModule,
  length: number,
  width: number,
  leaf = false,
): ThreeTypes.BufferGeometry {
  const across = 8;
  const along = 10;
  const vertices: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= along; row++) {
    const t = row / along;
    const outline = Math.pow(Math.sin(Math.PI * t), leaf ? 0.8 : 0.65);
    const taper = leaf ? 0.76 + 0.24 * t : 0.82 + 0.18 * t;
    for (let col = 0; col <= across; col++) {
      const u = (col / across) * 2 - 1;
      const x = u * width * 0.5 * outline * taper;
      const y = (leaf ? 0.055 : 0.075) * Math.sin(Math.PI * t) + (leaf ? 0.018 : 0.04) * u * u * t;
      const z = t * length;
      vertices.push(x, y, z);
      const shade = leaf ? 0.78 + 0.22 * t : 0.78 + 0.22 * Math.sin(Math.PI * t);
      colors.push(shade, leaf ? shade : 0.86 + 0.14 * t, leaf ? shade : 0.82 + 0.18 * t);
      if (row < along && col < across) {
        const a = row * (across + 1) + col;
        indices.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
