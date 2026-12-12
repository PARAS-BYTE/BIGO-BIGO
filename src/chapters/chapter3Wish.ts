import * as T from 'three';
import { type Director, glow, path, mesh, gold } from '../engine/stage';
import { motes } from '../engine/sky';
import { progress } from '../engine/storyLogic';

export const wish: Director = (s) => {
  const shot = path(
    [
      [1, 0.5, 9],
      [0, 0, 7],
    ],
    [
      [0, 0, 0],
      [0, 0, 0],
    ],
    [43, 38],
  );
  const dust = motes(s, 3800, 28);
  s.lightRig();
  s.light = 0.45;
  const star = new T.Group();
  s.scene.add(star);
  const g = new T.OctahedronGeometry(0.21),
    metal = gold();
  mesh(star, g, metal).scale.y = 1.9;
  mesh(star, g, metal).scale.x = 1.77;
  glow(star, 0xffbf56, 1.6);
  glow(star, 0xffedc1, 0.9, 0, 0, 0.21, true);
  return (t) => {
    const k = s.story.phase === 'sealed' ? progress(s.story.elapsed, 0, 1.2) : 0;
    shot(s, t / 4);
    star.position.copy(s.frame(0, 0.68 - k * 0.68, 7 - 5 * k));
    star.rotation.y = s.drift * 0.65;
    star.scale.setScalar(0.85 + k * 2.4);
    dust();
  };
};
