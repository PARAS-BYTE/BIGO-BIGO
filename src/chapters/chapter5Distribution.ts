import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { type Director, mesh, paint, shadow, gold, spun, ring, V, glow } from '../engine/stage';
import { table } from '../engine/patisserie';
import { createCakeSliceOnPlate } from '../engine/cakeGeometry';
import { progress } from '../engine/storyLogic';
import { CONFIG } from '../config';

function bow(parent: T.Group, material: T.Material, side: number) {
  const curve = new T.CatmullRomCurve3(
    [
      [0, 0, 0],
      [0.24, 0.27, -0.09],
      [0.46, 0.19, -0.01],
      [0.35, 0.04, 0.065],
      [0, 0, 0.01],
    ].map(([x, y, z]) => new V(x * side, y, z)),
  );
  const g = new T.PlaneGeometry(1, 1, 28, 4),
    v = g.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const t = v.getX(i) + 0.5,
      w = v.getY(i),
      p = curve.getPoint(t);
    v.setXYZ(i, p.x, p.y + w * 0.075 * Math.cos(t * Math.PI) + 0.025 * w * w, p.z + w * 0.15);
  }
  g.computeVertexNormals();
  return mesh(parent, g, material, 0, 0.16, 0);
}
function present(parent: T.Group, i: number) {
  const box = new T.Group(),
    lid = new T.Group();
  box.add(lid);
  parent.add(box);
  const fabric = paint(256, 256, (c) => {
    c.fillStyle = '#fff4ef';
    c.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 256; j += 2) {
      c.fillStyle = '#ae8d801b';
      c.fillRect(j, 0, 1, 256);
      c.fillRect(0, j, 256, 1);
    }
    c.strokeStyle = '#93745366';
    for (let x = 0; x < 5; x++)
      for (let y = 0; y < 5; y++) {
        c.beginPath();
        c.arc(x * 64, y * 64, 27, 0, Math.PI * 2);
        c.stroke();
      }
  });
  const paper = new T.MeshStandardMaterial({
    color: [0xa13557, 0x287975, 0x5461a1, 0xbd6574, 0x694588, 0xedb34e][i],
    map: fabric,
    roughness: 0.51,
    bumpMap: fabric,
    bumpScale: 0.009,
  });
  const satin = new T.MeshPhysicalMaterial({
    color: i === 5 ? 0x982947 : 0xffdb8c,
    roughness: 0.34,
    metalness: 0.4,
    sheen: 0.9,
    sheenColor: 0xffddac,
    side: T.DoubleSide,
  });
  const parcel = mesh(box, new RoundedBoxGeometry(1, 0.72, 1, 2, 0.033), paper, 0, 0.36);
  parcel.castShadow = true;
  mesh(lid, new RoundedBoxGeometry(1.058, 0.19, 1.058, 2, 0.031), paper);
  for (const a of [0, Math.PI / 2]) {
    mesh(box, new RoundedBoxGeometry(0.126, 0.74, 1.009, 2, 0.013), satin, 0, 0.37).rotation.y = a;
    mesh(lid, new RoundedBoxGeometry(0.131, 0.198, 1.065, 2, 0.014), satin).rotation.y = a;
  }
  mesh(lid, new RoundedBoxGeometry(0.19, 0.137, 0.17, 3, 0.046), satin, 0, 0.18);
  const loops = [bow(lid, satin, -1), bow(lid, satin, 1)];
  return { box, lid, loops };
}
export const distribution: Director = (s) => {
  const st = s.story,
    light = table(s, 4.5),
    brass = gold(),
    hero = CONFIG.friendsMessages.length;
  const guests = Array.from({ length: hero + 2 }, (_, i) => {
    const group = new T.Group();
    s.scene.add(group);
    const ajay = i === hero + 1;
    const piece = createCakeSliceOnPlate(T, { isHero: i === hero });
    group.add(piece);
    const gift = ajay ? null : present(group, i);
    const tag = new T.Group();
    group.add(tag);
    if (!ajay) s.pick(group, i);
    shadow(group, 0.9);
    const halo = glow(group, 0xffcc6f, 2, 0, 0.55);
    return { group, piece, gift, tag, halo, ajay };
  });
  const bin = new T.Group();
  s.scene.add(bin);
  spun(
    bin,
    [
      [0, 0],
      [0.38, 0],
      [0.53, 0.9],
      [0.47, 0.92],
      [0.34, 0.12],
      [0, 0.12],
    ],
    new T.MeshStandardMaterial({ color: 0x45505e, metalness: 0.7, roughness: 0.4, side: T.DoubleSide }),
  );
  ring(bin, 0.51, 0.91, 0.046, brass);
  const aim = new V();
  return (t) => {
    const a = st.motion ? t : t * 5.4;
    const zoom = progress(a, 0, 2.05);
    const d = s.portrait ? Math.max(10.7, 5.95 / s.aspect) : Math.max(9.65, 8.2 / s.aspect);
    const tilt = s.portrait ? 1.14 : 0.9;
    s.camera.position.set(
      (1 - zoom) * 1.08,
      d * Math.sin(tilt) * (0.55 + 0.45 * zoom),
      d * Math.cos(tilt),
    );
    s.look(aim.set(0, s.portrait ? 0.46 : 0.96, 0), 40, 0.065);
    s.light = 0.54;
    s.scene.environmentIntensity = 0.35;
    s.aperture = 1.8;
    bin.position.set(1.04, 0, 2.16);
    bin.scale.setScalar(1 - 0.999 * progress(a, 4.2, 0.5));
    bin.visible = a < 4.72;
    light.intensity = st.phase === 'unwrapping' ? 2.04 : 1.41;
    guests.forEach(({ group, piece, gift, tag, halo, ajay }, i) => {
      const start = progress(a, i * 0.125, 0.97),
        slide = progress(a, 2, 1.48);
      const launch = progress(a, 4.3, 0.85);
      const col = [0, 1, 2, 0, 2, 1][i],
        row = i < 3 ? 0 : 1;
      let x = ajay ? 1.04 * slide : (col - 1) * 2.06;
      let z = ajay ? 0.12 + slide * 2.04 : row ? 1.35 : -1.28;
      if (i === hero) {
        x = -0.65 * (1 - launch);
        z = 0.68 + 0.67 * launch;
      }
      if (s.portrait && !ajay) {
        x = ([0, 1, 0, 1, 0, 1][i] - 0.5) * 1.92;
        z = (Math.floor(i / 2) - 1) * 2.12;
      }
      group.position.set(
        x * start,
        0.02 + Math.sin(start * Math.PI) * 1.35 + (ajay ? 0.92 * Math.sin(slide * Math.PI) : 0),
        z * start,
      );
      group.rotation.y = 0.09 * Math.sin(i * 5) + 0.55 * (1 - start);
      const opened = st.read.get(i),
        closing = st.closed.get(i);
      const k = opened === undefined ? 0 : st.motion ? progress(t, opened, 1.09) : 1;
      const gone = closing === undefined || i === hero ? 0 : st.motion ? progress(t, closing, 1.05) : 1;
      const size = i === hero ? 1.18 : 1;
      group.scale.setScalar(size * Math.max(0.001, start) * (ajay ? 1 - 0.99 * slide : 1));
      tag.position.y = 1.74 - k * 0.26;
      if (gift) {
        gift.loops.forEach((b, j) => {
          b.rotation.z = (j ? 1 : -1) * k * 1.7;
          b.scale.z = 1 - 0.95 * k;
        });
        gift.lid.position.set(0, 0.77 + Math.sin(k * Math.PI) * 1.45, -k * 1.2);
        gift.lid.rotation.x = -k * 1.5;
        gift.box.visible = k < 1;
        gift.box.scale.setScalar(1 - 0.999 * progress(k, 0.34, 0.66));
      }
      const reveal = ajay ? 1 : progress(k, 0.22, 0.6);
      piece.visible = reveal > 0;
      piece.scale.setScalar(reveal);
      piece.children.slice(2).forEach((o) => {
        const p = (o.userData.origin ??= o.position.clone());
        o.position.copy(p);
        o.position.y += gone * 4;
        o.position.x += gone * (i % 2 ? 1 : -1) * 2;
        o.scale.setScalar(1 - 0.998 * gone);
        o.rotation.z = gone * 4;
      });
      if (ajay) tag.visible = slide < 1;
      group.visible = !ajay || slide < 1;
      halo.material.opacity = Math.sin(k * Math.PI) * 0.85;
      s.anchor(i, tag);
    });
  };
};
