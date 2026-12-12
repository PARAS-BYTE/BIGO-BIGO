import { type Director, path } from '../engine/stage';
import { motes, petals, planet } from '../engine/sky';
import { ease } from '../engine/storyLogic';

export const opening: Director = (s) => {
  const shot = path(
    [
      [-1, 0.2, 9],
      [0.5, 1, 8],
      [1.2, 1.8, 7],
      [0, 3, 6],
    ],
    [
      [0, 0, 0],
      [0, 2, -1],
      [0, 4, -2],
    ],
    [41, 35],
  );
  const dust = motes(s, 1900, 15),
    fall = petals(s, 36),
    moon = planet(s);
  s.lightRig();
  s.light = 0.39;
  return (t) => {
    const k = ease(t / 30);
    shot(s, k);
    moon.p.position.copy(s.frame(0.41, 0.63, 16));
    moon.p.scale.setScalar(0.64);
    moon.globe.rotation.y = s.drift * 0.018;
    s.zoom = 1 + (s.story.motion ? 0.23 * k : 0);
    dust();
    fall();
  };
};
