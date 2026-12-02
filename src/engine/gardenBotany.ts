import type * as ThreeTypes from 'three';
import type { ThreeModule } from '../lib/cdnLibs';

/** A thin, cupped surface with a tapered tip and a softly shaded base. */
export function createPetalGeometry(
  THREE: ThreeModule,
  length: number,
  width: number,
  leaf = false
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
      const y = (leaf ? 0.055 : 0.075) * Math.sin(Math.PI * t)
        + (leaf ? 0.018 : 0.04) * u * u * t;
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

/** One flowering tree with a curved trunk, branching wood and clustered canopy. */
export function createGardenTree(THREE: ThreeModule): ThreeTypes.Group {
  const tree = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: 0x644635, roughness: 0.95 });
  const barkLight = new THREE.MeshStandardMaterial({ color: 0x8b6550, roughness: 0.94 });
  const addTaperedWood = (curve: ThreeTypes.Curve<ThreeTypes.Vector3>, radius: number, material: ThreeTypes.Material) => {
    for (let i = 0; i < 12; i++) {
      const start = curve.getPoint(i / 12);
      const end = curve.getPoint((i + 1) / 12);
      const direction = end.clone().sub(start);
      const segment = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * (1 - (i + 1) / 13), radius * (1 - i / 13), direction.length(), 7),
        material
      );
      segment.position.copy(start).add(end).multiplyScalar(0.5);
      segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      tree.add(segment);
    }
  };
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.05, 1.0, 0),
    new THREE.Vector3(-0.08, 2.25, -0.12),
    new THREE.Vector3(0.18, 3.55, -0.26),
    new THREE.Vector3(0.38, 4.45, -0.34),
  ]);
  addTaperedWood(trunkCurve, 0.27, bark);
  const branches = [
    { from: [-0.04, 2.4, -0.1], to: [-1.25, 4.15, -0.3], radius: 0.105 },
    { from: [0.08, 2.8, -0.2], to: [1.5, 4.25, -0.5], radius: 0.11 },
    { from: [0.2, 3.3, -0.25], to: [-0.4, 5.2, -0.75], radius: 0.09 },
    { from: [0.26, 3.6, -0.3], to: [1.05, 5.2, -0.15], radius: 0.08 },
  ];
  branches.forEach((branch, index) => {
    const [fx, fy, fz] = branch.from;
    const [tx, ty, tz] = branch.to;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(fx, fy, fz),
      new THREE.Vector3((fx + tx) * 0.45, (fy + ty) * 0.55, fz - 0.18),
      new THREE.Vector3(tx, ty, tz)
    );
    addTaperedWood(curve, branch.radius, index % 2 ? bark : barkLight);
  });

  const clumps: Array<[number, number, number, number]> = [
    [-1.4, 4.25, -0.35, 0.95], [-0.65, 4.85, -0.8, 1.0], [0.35, 5.35, -0.35, 1.05],
    [1.45, 4.25, -0.55, 1.0], [1.12, 5.2, -0.1, 0.84], [-0.15, 4.15, 0.15, 0.85],
    [-1.0, 5.15, 0.2, 0.72], [0.65, 4.4, 0.55, 0.82],
  ];
  clumps.forEach(([x, y, z, scale], i) => {
    const start = new THREE.Vector3(i < 4 ? 0.08 : 0.28, 3.25, -0.2);
    const end = new THREE.Vector3(x, y, z);
    const curve = new THREE.QuadraticBezierCurve3(start, start.clone().lerp(end, 0.54).add(new THREE.Vector3(0, 0.18, 0)), end);
    addTaperedWood(curve, 0.06 * scale, i % 2 ? bark : barkLight);
  });

  const leafGeo = new THREE.SphereGeometry(1, 6, 4);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x789169, roughness: 0.93, side: THREE.DoubleSide });
  const canopyLeaves = new THREE.InstancedMesh(leafGeo, leafMat, 1200);
  const leafDummy = new THREE.Object3D();
  const leafTint = new THREE.Color();
  for (let i = 0; i < 1200; i++) {
    const [cx, cy, cz, scale] = clumps[i % clumps.length];
    const angle = i * 2.399963;
    const height = ((i * 43) % 97) / 97 * 1.8 - 0.9;
    const radius = Math.sqrt(Math.max(0.08, 1 - height * height)) * (0.28 + ((i * 19) % 37) / 37 * 0.7);
    leafDummy.position.set(
      cx + Math.cos(angle) * scale * radius,
      cy + height * scale * 0.76,
      cz + Math.sin(angle) * scale * radius * 0.78
    );
    leafDummy.rotation.set(i * 0.72, angle, i * 0.31);
    leafDummy.scale.set(0.072, 0.028, 0.15 + (i % 4) * 0.016);
    leafDummy.updateMatrix();
    canopyLeaves.setMatrixAt(i, leafDummy.matrix);
    leafTint.setHex([0x738a62, 0x93a777, 0x59775c, 0xa0aa7a, 0x8f9d72][i % 5]);
    canopyLeaves.setColorAt(i, leafTint);
  }
  canopyLeaves.instanceMatrix.needsUpdate = true;
  if (canopyLeaves.instanceColor) canopyLeaves.instanceColor.needsUpdate = true;
  tree.add(canopyLeaves);

  const blossomGeo = new THREE.SphereGeometry(0.065, 6, 5);
  const blossomMat = new THREE.MeshStandardMaterial({ color: 0xf0b99a, roughness: 0.88 });
  const blossoms = new THREE.InstancedMesh(blossomGeo, blossomMat, 190);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 190; i++) {
    const [cx, cy, cz, scale] = clumps[i % clumps.length];
    const angle = i * 2.399963;
    const elevation = ((i * 37) % 89) / 89 * 1.5 - 0.65;
    dummy.position.set(
      cx + Math.cos(angle) * scale * 0.77,
      cy + elevation * scale * 0.65,
      cz + Math.sin(angle) * scale * 0.63
    );
    const size = 0.65 + (i % 5) * 0.12;
    dummy.scale.set(size * 1.15, size * 0.45, size * 1.15);
    dummy.updateMatrix();
    blossoms.setMatrixAt(i, dummy.matrix);
  }
  blossoms.instanceMatrix.needsUpdate = true;
  tree.add(blossoms);
  return tree;
}
