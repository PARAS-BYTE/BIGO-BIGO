import { type Director, path } from '../engine/stage';
import { motes, petals } from '../engine/sky';
export const memories: Director = (s) => {
  const shot = path(
    [
      [0, 0, 11],
      [0.4, 0.3, 9],
      [0, 0, 7],
    ],
    [
      [0, 0, 0],
      [0, 0.2, -1],
    ],
    [41, 36],
  );
  const dust = motes(s, 950, 16, true),
    fall = petals(s, 44);
  s.lightRig();
  return (t) => {
    shot(s, t / 12);
    dust();
    fall();
    s.zoom = 1.03 + (s.story.phase === 'ours' ? 0.14 : 0.02);
    s.light = s.story.phase === 'final' ? 0.52 : 0.37;
    s.root.style.setProperty('--tilt', s.story.motion ? s.mouse.x * 3 + 'deg' : '0deg');
  };
};
