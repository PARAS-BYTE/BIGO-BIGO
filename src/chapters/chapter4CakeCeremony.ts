import * as T from 'three';
import { type Director, glow, mesh, soft, paint, spun, gold, V } from '../engine/stage';
import { table, confection } from '../engine/patisserie';
import { getCandlePositions } from '../engine/cakeLogic';
import { createCakeKnife, createCakeSliceOnPlate } from '../engine/cakeGeometry';
import { motes } from '../engine/sky';
import { clamp, ease, progress } from '../engine/storyLogic';

export const cake: Director = (s) => {
  const st = s.story,
    key = table(s, 3.45),
    pastry = confection(s.scene),
    dust = motes(s, 620, 12, true);
  // Only the change from whole cake to sliced cake alters the shadow casters.
  key.shadow.autoUpdate = false;
  key.shadow.needsUpdate = true;
  const light = new T.PointLight(0xffa343, 1, 5);
  light.position.set(0, 3.45, 0.24);
  s.scene.add(light);
  const wax = paint(128, 256, (c) => {
    c.fillStyle = '#fff4d7';
    c.fillRect(0, 0, 128, 256);
    c.fillStyle = '#dc5971';
    for (let i = -2; i < 7; i++) {
      c.beginPath();
      c.moveTo(0, 48 * i);
      c.lineTo(128, 48 * i + 48);
      c.lineTo(128, 48 * i + 66);
      c.lineTo(0, 48 * i + 18);
      c.fill();
    }
  });
  const brass = gold(),
    waxMat = new T.MeshStandardMaterial({ map: wax, roughness: 0.54 });
  const flameMat = new T.MeshBasicMaterial({ color: new T.Color(3.5, .65, .055), transparent: true, opacity: .82, depthWrite: false });
  const innerMat = new T.MeshBasicMaterial({ color: new T.Color(5, 3.4, .87) });
  const candles = new T.Group();
  pastry.base.add(candles);
  const flames = getCandlePositions(5, 0.494, 2.28).map(({ x, y, z }, i) => {
    const stick = spun(
      candles,
      [
        [0, 0],
        [0.047, 0],
        [0.05, 0.65],
        [0.045, 0.68],
        [0, 0.657],
      ],
      waxMat,
    );
    stick.position.set(x, y, z);
    spun(
      stick,
      [
        [0.054, 0],
        [0.062, 0.025],
        [0.058, 0.055],
      ],
      brass,
    );
    mesh(
      stick,
      new T.CylinderGeometry(0.009, 0.011, 0.085),
      new T.MeshBasicMaterial({ color: 0x39150b }),
      0,
      0.7,
    );
    const flame = spun(
      stick,
      [
        [0, 0],
        [0.041, 0.024],
        [0.054, 0.07],
        [0.046, 0.107],
        [0.022, 0.169],
        [0, 0.255],
      ],
      flameMat,
      0.715,
      16,
    );
    const heart = mesh(flame, flame.geometry, innerMat, 0, .008);
    heart.scale.set(.63, .63, .63);
    const halo = glow(flame, 0xff8625, 0.77, 0, 0.09, 0);
    const smoke = new T.Sprite(
      new T.SpriteMaterial({
        map: soft(),
        color: 0xeee2db,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    stick.add(smoke);
    return { flame, smoke, halo, i };
  });
  const server = createCakeKnife(T);
  s.scene.add(server);
  const portion = createCakeSliceOnPlate(T, { isHero: true });
  s.scene.add(portion);
  const confetti = new T.InstancedMesh(
    new T.PlaneGeometry(0.055, 0.105),
    new T.MeshBasicMaterial({ side: T.DoubleSide }),
    150,
  );
  for (let j = 0; j < 150; j++)
    confetti.setColorAt(j, new T.Color([0xffce62, 0xff7893, 0xbde9ff, 0xffeeee][j % 4]));
  s.scene.add(confetti);
  confetti.frustumCulled = false;
  const dummy = new T.Object3D(),
    aim = new V();
  let last = '',
    onAt = -10,
    offAt = -10,
    cutAt = -10;
  return (t) => {
    const phase = st.phase;
    if (phase !== last) {
      if (phase === 'candles') onAt = t;
      if (phase === 'blowing') offAt = t;
      if (phase === 'cut-ready') cutAt = t;
      last = phase;
    }
    const lit = phase !== 'lights',
      on = lit ? (st.motion ? progress(t, onAt, 0.86) : 1) : 0;
    const cutting = ['cut-ready', 'cutting', 'sliced'].includes(phase),
      k = cutting && st.motion ? progress(t, cutAt, 0.8) : Number(cutting);
    const slice = phase === 'sliced' ? 1 : phase === 'cutting' ? ease(st.elapsed / 1.7) : 0;
    const fov = 36,
      dist = Math.max(8.22, 6.2 / s.aspect) + k * 0.65;
    const orbit = st.motion
      ? (1 - k) * (0.38 * (1 - progress(t, 0, 3)) + 0.077 * Math.sin(t * 0.44))
      : 0;
    const roomForGreeting =
      phase === 'blown' ? progress(st.elapsed, 0, 0.55) * (1 - progress(st.elapsed, 2.15, 0.55)) : 0;
    aim.set(0.27 * slice, 1.27 + 0.1 * on - 0.36 * k + (st.motion ? 0.3 * roomForGreeting : 0), 0);
    s.camera.position.set(
      Math.sin(orbit) * dist,
      aim.y + dist * (0.245 + 0.23 * k),
      dist * Math.cos(orbit),
    );
    s.look(aim, fov, 0.1);
    s.focus -= 0.67;
    s.aperture = 0;
    s.light = 0.09 + 0.69 * on;
    s.zoom = 1 + (s.portrait ? 0.012 : 0.035) * on;
    key.intensity = 0.17 + on * 1.51;
    s.scene.environmentIntensity = 0.09 + 0.32 * on;
    const flick = 1 + 0.055 * Math.sin(s.drift * 12) + 0.04 * Math.cos(s.drift * 23);
    light.intensity =
      on *
      1.65 *
      flick *
      (phase === 'candles' ? 1 : phase === 'blowing' ? 1 - clamp(st.elapsed / 1.3) : 0);
    candles.scale.y = 1 - k * 0.999;
    candles.position.y = k * 2.27;
    candles.visible = k < 1;
    flames.forEach(({ flame, halo, smoke, i }) => {
      const age = t - offAt - i * 0.23;
      const burn = phase === 'candles' ? on : phase === 'blowing' ? 1 - progress(age, 0, 0.28) : 0;
      flame.visible = burn > 0;
      flame.scale.set(burn, burn * (flick + 0.08 * Math.sin(i + s.drift * 16)), burn);
      flame.rotation.z = 0.13 * Math.sin(i * 13 + s.drift * 8) + 0.68 * (1 - burn);
      halo.material.opacity = 0.64 * flick;
      smoke.visible = st.motion && age > 0 && age < 1.7;
      if (smoke.visible) {
        smoke.material.opacity = 0.41 * Math.sin(age * 1.84);
        smoke.position.set(0.12 * Math.sin(age * 6 + i), 0.74 + age * 0.55, 0);
        smoke.scale.set(0.14 + age * 0.25, 0.48 + age * 0.39, 1);
      }
    });
    const c = t - offAt - 1.25;
    confetti.visible = st.motion && c >= 0 && c < 3;
    if (confetti.visible)
      for (let i = 0; i < 150; i++) {
        const a = i * 2.399;
        dummy.position.set(
          Math.sin(a) * c * (1 + (i % 6)),
          2 + c * (1 + (i % 7)) - c * c * 3.2,
          Math.cos(a) * c * 2,
        );
        dummy.rotation.set(a + c * 8, i, c * 7);
        dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      }
    confetti.instanceMatrix.needsUpdate = true;
    server.visible = cutting && slice < 0.61;
    server.rotation.y = -1.26;
    server.rotation.z = 0.06;
    server.position.set(0.25, 2.95 - 2.36 * st.cut + progress(slice, 0.04, 0.53) * 3.2, 0.75);
    if (pastry.cut.visible !== (slice > 0.18)) key.shadow.needsUpdate = true;
    pastry.cut.visible = slice > 0.18;
    pastry.solid.visible = !pastry.cut.visible;
    portion.visible = cutting;
    portion.position.set(1.14 + slice * 0.28, 0.02, 1.72);
    portion.rotation.y = -0.55;
    const p = progress(slice, 0.15, 0.78);
    portion.children.slice(2).forEach((o) => {
      o.visible = p > 0;
      o.scale.setScalar(0.5 + 0.5 * p);
      if (o.userData.y === undefined) o.userData.y = o.position.y;
      o.position.y = o.userData.y + (1 - p) * 1.13 + Math.sin(p * Math.PI) * 0.4;
      o.position.x = (o.userData.x ??= o.position.x) - (1 - p) * 1.65;
    });
    dust();
  };
};
