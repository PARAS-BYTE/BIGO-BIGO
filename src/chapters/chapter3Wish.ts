import * as T from 'three';
import { type Director, glow, path, soft, tau, V } from '../engine/stage';
import { motes } from '../engine/sky';
import { clamp, progress } from '../engine/storyLogic';

export const wish: Director = (s) => {
  const shot = path([[1, 0.5, 9], [0, 0, 7]], [[0, 0, 0], [0, 0, 0]], [43, 38]);
  const dust = motes(s, 3800, 28);
  s.light = 0.56;
  const star = new T.Group();
  s.scene.add(star);
  const corona = glow(star, 0xffaa53, 2.2);
  const rays = glow(star, 0xfff7de, 1.46, 0, 0, 0, true);
  const heart = glow(star, 0xfff9f2, 0.31);
  rays.material.color.multiplyScalar(2.3);
  heart.material.color.multiplyScalar(4);
  const count = 1550;
  const geo = new T.BufferGeometry();
  const coords = new Float32Array(3 * count), colors = new Float32Array(coords.length);
  const particles = new T.Points(geo, new T.PointsMaterial({
    map: soft(), vertexColors: true, size: 0.042,
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
  }));
  particles.frustumCulled = false;
  const palette = [0xffbf62, 0xffefd6, 0x86ccff, 0xff925b].map(c => new T.Color(c).multiplyScalar(1.8));
  for (let i = 0; i < count; i++) palette[i % palette.length].toArray(colors, 3 * i);
  geo.setAttribute('position', new T.BufferAttribute(coords, 3));
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  s.scene.add(particles);
  let charge = 0;
  const origin = new V(), summit = new V(), pos = new V();
  return (t, dt) => {
    const st = s.story;
    const age = st.phase === 'sealed' && st.motion ? st.elapsed : 0;
    const gather = progress(age, 0, .56);
    const fly = progress(age, .48, 1.45);
    const burst = progress(age, 1.76, .92);
    const pulse = Math.sin(s.drift * 2.7);
    shot(s, t / 4);
    charge += (clamp(st.wishLength / 60) - charge) * (1 - Math.exp(-dt * 4));
    const compact = s.root.clientHeight <= 520 && s.root.clientWidth > 520;
    star.visible = particles.visible = compact || s.root.clientHeight > 420 || age > 0;
    const fit = compact ? .66 : Math.min(1, s.aspect * 1.64);
    origin.copy(s.frame(compact ? -.67 : 0, compact ? .03 : .59, 7));
    summit.copy(s.frame(.13, .68, 11));
    // Bow down into the empty space left by the form before ascending.
    function flight(v: T.Vector3, k: number) {
      v.lerpVectors(origin, summit, k);
      v.x -= Math.sin(k * tau) * fit * .67;
      v.y -= Math.sin(Math.PI * k) * 1.78;
      v.z += Math.sin(Math.PI * k) * 1.12;
      return v;
    }
    flight(star.position, fly);
    const flash = Math.sin(Math.PI * burst);
    star.scale.setScalar(fit * (1 + charge * .16 + pulse * .042 + gather * .22 - .72 * fly + flash * .92));
    rays.material.rotation = .16 + Math.sin(s.drift * .54) * .11 + fly * 1.3;
    corona.material.opacity = .35 + .06 * pulse + charge * .14 + flash * .3;
    s.flash = flash * .33;
    const spread = fit * (1 - gather);
    for (let i = 0; i < count; i++) {
      const seed = (i * .75487767) % 1, lane = i % 3;
      const a = i * 2.4 + s.drift * (.55 + seed * .58) + gather * 2.9;
      const r = (.19 + seed ** 2 * .87) * spread;
      const delay = seed ** 2 * .6;
      const k = progress(age, .48 + delay, 1.45);
      flight(pos, k);
      const spiral = Math.sin(a) * r, tilt = (lane - 1) * .61 - .2;
      const scatter = .012 + Math.sin(Math.PI * k) * seed * .18 + burst * seed * 1.6;
      const x = Math.cos(a) * r;
      coords[i * 3] = pos.x + x * Math.cos(tilt) - spiral * .25 * Math.sin(tilt) + scatter * Math.cos(i * 32);
      coords[i * 3 + 1] = pos.y + x * Math.sin(tilt) + spiral * .25 * Math.cos(tilt) + scatter * Math.sin(i * 32);
      coords[i * 3 + 2] = pos.z + spiral * .9 + scatter * Math.sin(i * 9);
    }
    geo.attributes.position.needsUpdate = true;
    particles.material.size = .043 * fit;
    particles.material.opacity = (.65 + .26 * charge) * (1 - .92 * burst);
    dust();
  };
};
