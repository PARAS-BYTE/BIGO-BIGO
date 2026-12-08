import type * as ThreeTypes from 'three';
import type { ThreeModule } from '../lib/cdnLibs';

/** Small, repeatable height variation for the porous surface of buttercream. */
export function createButtercreamBump(THREE: ThreeModule): ThreeTypes.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(128, 128);
  let seed = 24731;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const grain = (seed >>> 24) - 128;
      const swirl = Math.sin(x * 0.14 + Math.sin(y * 0.09) * 2.5) * 14;
      const value = Math.max(0, Math.min(255, 128 + grain * 0.34 + swirl));
      const index = (y * 128 + x) * 4;
      image.data[index] = value;
      image.data[index + 1] = value;
      image.data[index + 2] = value;
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1.5);
  texture.needsUpdate = true;
  return texture;
}

/** A gently uneven, rounded buttercream tier rather than a hard cylinder. */
export function createFrostedTier(
  THREE: ThreeModule,
  radius: number,
  height: number,
  color: number,
  bumpMap: ThreeTypes.Texture
): ThreeTypes.Mesh {
  const profile = [
    [0, 0],
    [radius - 0.09, 0],
    [radius - 0.01, 0.025],
    [radius + 0.012, 0.09],
    [radius + 0.008, height * 0.52],
    [radius, height - 0.09],
    [radius - 0.045, height - 0.015],
    [radius - 0.11, height],
    [0, height],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geometry = new THREE.LatheGeometry(profile, 64);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const r = Math.hypot(x, z);
    if (r < radius * 0.6) continue;
    const a = Math.atan2(z, x);
    const y = positions.getY(i);
    const wobble = 1 + Math.sin(a * 7 + y * 4) * 0.004 + Math.sin(a * 13 - y * 3) * 0.003;
    positions.setX(i, x * wobble);
    positions.setZ(i, z * wobble);
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.76,
    metalness: 0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.72,
    sheen: 0.18,
    sheenColor: new THREE.Color(0xffdfc1),
    sheenRoughness: 0.68,
    bumpMap,
    bumpScale: 0.022,
  });
  return new THREE.Mesh(geometry, material);
}

/** A continuous ganache edge with irregular, rounded drips. */
export function createGanache(THREE: ThreeModule, radius: number, topY: number): ThreeTypes.Group {
  const group = new THREE.Group();
  const material = new THREE.MeshPhysicalMaterial({
    color: 0x65322e,
    roughness: 0.27,
    metalness: 0,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
    side: THREE.DoubleSide,
  });
  const capProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius - 0.06, 0),
    new THREE.Vector2(radius + 0.025, 0.015),
    new THREE.Vector2(radius + 0.035, 0.065),
    new THREE.Vector2(radius - 0.02, 0.09),
    new THREE.Vector2(0, 0.09),
  ];
  const cap = new THREE.Mesh(new THREE.LatheGeometry(capProfile, 72), material);
  cap.position.y = topY;
  group.add(cap);

  const segments = 120;
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const drip = Math.pow(Math.max(0, Math.cos(angle * 13 + Math.sin(angle * 3) * 0.7)), 10);
    const length = 0.105 + drip * (0.19 + 0.05 * Math.sin(angle * 5) ** 2);
    const r = radius + 0.026;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    vertices.push(x, topY + 0.04, z, x, topY - length, z);
    if (i < segments) {
      const n = i * 2;
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  group.add(new THREE.Mesh(geometry, material));
  return group;
}

/** Instanced piped rosettes keep the detailed border inexpensive to draw. */
export function createPipedBorder(
  THREE: ThreeModule,
  count: number,
  radius: number,
  y: number,
  color: number
): ThreeTypes.InstancedMesh {
  const profile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.046, 0.008),
    new THREE.Vector2(0.072, 0.042),
    new THREE.Vector2(0.059, 0.083),
    new THREE.Vector2(0.032, 0.112),
    new THREE.Vector2(0, 0.12),
  ];
  const geometry = new THREE.LatheGeometry(profile, 24);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const angle = Math.atan2(z, x);
    const ridges = 1 + 0.12 * Math.cos(angle * 9);
    positions.setX(i, x * ridges);
    positions.setZ(i, z * ridges);
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhysicalMaterial({ color, roughness: 0.72, metalness: 0 });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.rotation.y = angle;
    const scale = 0.9 + 0.08 * Math.sin(i * 2.3);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}
