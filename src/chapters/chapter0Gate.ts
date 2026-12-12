import * as T from 'three';
import { type Director, path, gold, mesh, tau, batch, glow } from '../engine/stage';
import { motes, petals } from '../engine/sky';
import { progress } from '../engine/storyLogic';

/** Twin articulated halves of the birthday astrolabe. */
export const gate: Director = (s) => {
  const dust = motes(s, 1250, 12, true),
    fall = petals(s, 46);
  const shot = path(
    [
      [0, 0.12, 10],
      [0, 0.27, 8.1],
      [0, 0, 6],
    ],
    [
      [0, 0, 0],
      [0, 0, -2],
    ],
    [40, 37],
  );
  s.lightRig();
  const brass = gold();
  const wings = [-1, 1].map((side) => {
    const w = new T.Group();
    s.scene.add(w);
    for (const r of [1.66, 1.73, 1.94]) {
      mesh(w, new T.TorusGeometry(r, 0.016, 8, 96, Math.PI), brass).rotation.z =
        side < 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    batch(w, new T.OctahedronGeometry(1), brass, 49, (o, i) => {
      const a = ((i / 48) * tau) / 2;
      o.position.set(1.83 * side * Math.sin(a), 1.83 * Math.cos(a), 0);
      o.rotation.z = -side * a;
      o.scale.set(0.015, i % 4 ? 0.035 : 0.101, 0.025);
    });
    return w;
  });
  const light = glow(s.scene, 0xffc36a, 4);
  return (t) => {
    const active = s.story.index === 0,
      k = active && s.story.motion ? progress(t, 0, 2.4) : 1;
    shot(s, k);
    s.zoom = active ? 1 + (s.portrait ? 0.16 : 0.33) * k : 1;
    s.light = active ? 0.66 : 1;
    light.visible = k < 1;
    light.material.opacity = Math.sin(k * Math.PI) * 0.65;
    wings.forEach((w, i) => {
      const dir = i ? 1 : -1;
      w.visible = k < 1;
      w.scale.setScalar(1.32);
      w.rotation.y = dir * k * 1.52;
      w.position.x = dir * 2.25 * k;
      w.position.z = k * 5;
    });
    dust();
    fall();
  };
};
