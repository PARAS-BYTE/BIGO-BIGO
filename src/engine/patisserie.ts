import * as T from 'three';
import { batch, gold, mesh, paint, ring, shadow, spun, tau, type Stage } from './stage';
import {
  createButtercreamBump,
  createFrostedTier,
  createGanache,
  createPipedBorder,
} from './cakeSurface';

export function table(s: Stage, r: number) {
  const brass = gold(),
    veins = paint(1024, 1024, (c) => {
      c.fillStyle = '#361428';
      c.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 300; i++) {
        c.beginPath();
        const y = Math.random() * 1800 - 800;
        c.moveTo(0, y);
        c.bezierCurveTo(360, y + 470, 520, y + 140, 1024, y + 880);
        c.strokeStyle = i % 10 ? '#84446625' : '#dfa97b2b';
        c.lineWidth = 0.5 + Math.random() * 3;
        c.stroke();
      }
    });
  const surface = new T.MeshPhysicalMaterial({
    color: 0xffffff,
    map: veins,
    clearcoat: 0.39,
    clearcoatRoughness: 0.42,
    roughness: 0.53,
  });
  const top = mesh(s.scene, new T.CylinderGeometry(r, r - 0.07, 0.21, 96), surface, 0, -0.105);
  top.receiveShadow = true;
  ring(s.scene, r, -0.038, 0.036, brass);
  ring(s.scene, r - 0.2, 0.003, 0.009, brass);
  ring(s.scene, r - 0.24, 0.003, 0.005, brass);
  const light = s.lightRig(2.1);
  s.aperture = 4;
  return light;
}

/** A fluted spiral extrusion with a taper and a bent tip. */
function cream() {
  const g = new T.LatheGeometry(
    Array.from({ length: 22 }, (_, i) => {
      const f = i / 21;
      return new T.Vector2(
        i === 0 ? 0 : 0.153 * (1 - f) ** 0.65 * (1 + 0.18 * Math.sin(f * 16)),
        f * 0.266,
      );
    }),
    48,
  );
  const v = g.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const f = v.getY(i) / 0.266,
      a = Math.atan2(v.getZ(i), v.getX(i)),
      r = 1 + 0.19 * Math.cos(a * 8 - f * 13);
    v.setX(i, v.getX(i) * r + 0.067 * f ** 3);
    v.setZ(i, v.getZ(i) * r);
  }
  g.computeVertexNormals();
  return g;
}

export function confection(parent: T.Object3D) {
  const base = new T.Group();
  parent.add(base);
  const brass = gold(),
    bump = createButtercreamBump(T);
  const white = new T.MeshStandardMaterial({
    color: 0xffecd3,
    roughness: 0.71,
    bumpMap: bump,
    bumpScale: 0.025,
  });
  const cherry = new T.MeshPhysicalMaterial({ color: 0xaf0631, clearcoat: 0.8, roughness: 0.27 });
  const stand = spun(
    base,
    [
      [0, 0.01],
      [0.98, 0.01],
      [1, 0.06],
      [0.85, 0.095],
      [0.46, 0.13],
      [0.32, 0.22],
      [0.35, 0.32],
      [1.5, 0.38],
      [1.63, 0.43],
      [1.66, 0.49],
      [0, 0.49],
    ],
    white,
  );
  stand.receiveShadow = true;
  for (const [r, y] of [
    [0.97, 0.06],
    [0.37, 0.29],
    [1.65, 0.47],
    [1.52, 0.495],
  ])
    ring(base, r, y, 0.018, brass);
  const h = 0.49;
  const sliceAngle = 0.68;
  const solid = new T.Group(),
    cut = new T.Group();
  base.add(solid, cut);
  cut.visible = false;
  const icing = cream();
  for (const [i, r, y, height] of [
    [0, 1.38, h, 0.93],
    [1, 0.91, h + 1, 0.72],
  ]) {
    const tint = i ? 0xffdec4 : 0xf3a590;
    const tier = createFrostedTier(T, r, height, tint, bump);
    tier.position.y = y;
    const top = y + height,
      glaze = createGanache(T, r, top);
    const whole = new T.Group();
    whole.add(tier, glaze);
    whole.add(createPipedBorder(T, Math.round(r * 44), r + 0.023, y - 0.005, 0xffead5));
    const crown = r - 0.12,
      count = i ? 14 : 22;
    batch(whole, icing, white, count, (o, j) => {
      const a = (tau * j) / count;
      o.position.set(Math.sin(a) * crown, top + 0.07, Math.cos(a) * crown);
      o.rotation.y = a;
      o.scale.setScalar(i ? 0.94 : 1.06);
    });
    batch(whole, new T.SphereGeometry(0.098, 18, 12), cherry, count / 2, (o, j) => {
      const a = (tau * (2 * j + 1)) / count;
      o.position.set(Math.sin(a) * crown, top + 0.31, Math.cos(a) * crown);
    });
    batch(whole, new T.SphereGeometry(0.031, 10, 8), brass, count * 6, (o, j) => {
      const a = (tau * j) / (count * 6);
      o.position.set(
        Math.sin(a) * (r + 0.014),
        y + 0.43 - 0.138 * Math.cos(a * (i ? 7 : 11)),
        Math.cos(a) * (r + 0.014),
      );
    });
    whole.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    solid.add(whole);
    const start = -0.04;
    const sponge = new T.MeshStandardMaterial({
      color: 0xcf7951,
      bumpMap: bump,
      bumpScale: 0.12,
      roughness: 0.96,
    });
    for (let layer = 0; layer < 5; layer++) {
      const dh = height / 5;
      const shell = mesh(
        cut,
        new T.CylinderGeometry(r, r, dh, 72, 1, false, start + sliceAngle, tau - sliceAngle),
        tier.material as T.MeshPhysicalMaterial,
        0,
        y + dh * (layer + 0.5),
      );
      shell.castShadow = true;
      for (const a of [start, start + sliceAngle]) {
        const m = layer % 2 ? white : sponge;
        m.side = T.DoubleSide;
        mesh(
          cut,
          new T.PlaneGeometry(r, dh),
          m,
          (r * Math.sin(a)) / 2,
          y + dh * (layer + 0.5),
          (r * Math.cos(a)) / 2,
        ).rotation.y = a - Math.PI / 2;
      }
    }
    mesh(
      cut,
      new T.CylinderGeometry(
        r + 0.025,
        r + 0.025,
        0.14,
        72,
        1,
        false,
        start + sliceAngle,
        tau - sliceAngle,
      ),
      (glaze.children[0] as T.Mesh).material as T.MeshPhysicalMaterial,
      0,
      top + 0.015,
    );
    // Keep the cherries, piped trim and gold pearls on the uncut sector.
    for (const decoration of whole.children.slice(2)) {
      if (!(decoration instanceof T.InstancedMesh) || decoration.geometry === icing) continue;
      const copy = decoration.clone(),
        matrix = new T.Matrix4();
      for (let j = 0; j < copy.count; j++) {
        copy.getMatrixAt(j, matrix);
        const a = Math.atan2(matrix.elements[12], matrix.elements[14]);
        if (a > start - 0.035 && a < start + sliceAngle + 0.035)
          copy.setMatrixAt(j, new T.Matrix4().makeScale(0, 0, 0));
      }
      cut.add(copy);
    }
    batch(cut, icing, white, count - 2, (o, j) => {
      const a = 0.75 + (j * (tau - 0.98)) / (count - 2);
      o.position.set(Math.sin(a) * crown, top + 0.07, Math.cos(a) * crown);
      o.rotation.y = a;
    });
  }
  shadow(base, 1.4);
  return { base, solid, cut };
}
