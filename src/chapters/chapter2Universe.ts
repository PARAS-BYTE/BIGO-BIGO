import * as T from 'three';
import { type Director, path, mesh, soft, batch, glow } from '../engine/stage';
import { CONFIG } from '../config';
import { motes, planet } from '../engine/sky';
import { sampleNameTo3DPoints } from '../engine/threeUtils';
import { progress } from '../engine/storyLogic';

export const universe: Director = (s) => {
  const dust = motes(s, 6900, 43),
    saturn = planet(s, true),
    moon = planet(s);
  const shot = path(
    [
      [1, -1, 24],
      [-0.6, 0.6, 15],
      [0, 0, 8],
    ],
    [
      [0, 0, 0],
      [0, 0.12, -1],
    ],
    [53, 39],
  );
  const sun = new T.DirectionalLight(0xffedcf, 3.4);
  sun.position.set(5, 4, 1);
  s.scene.add(sun);
  s.scene.environmentIntensity = 0.19;
  const rockGeo = new T.IcosahedronGeometry(0.29, Math.round(7 * s.quality.scale)),
    v = rockGeo.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i);
    const k = 1 + 0.16 * Math.sin(22 * x + 8 * y) * Math.cos(17 * z);
    v.setXYZ(i, x * k, y * k * 0.78, z * k);
  }
  rockGeo.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    color: 0x72595a,
    roughness: 0.94,
    bumpMap: moon.globe.material.map,
    bumpScale: 0.072,
  });
  const belt = batch(s.scene, rockGeo, mat, Math.floor(50 + 55 * s.quality.scale), (o, i) => {
    o.position.set((i % 2 ? 1 : -1) * (2.6 + Math.random() * 7), Math.sin(i * 9) * 5, i * 0.3 - 9);
    o.rotation.set(i, i * 21, i * 3);
    o.scale.setScalar(0.08 + Math.random() * 0.58);
  });
  const rock = mesh(s.scene, rockGeo, mat);
  s.pick(rock, 0);
  glow(rock, 0xffbf64, 0.44, 0.14, 0.19, 0.24, true);
  const n = Math.round(5600 * s.quality.scale);
  const target = sampleNameTo3DPoints(CONFIG.friendName, n, 5.55, 1.26);
  const geo = new T.BufferGeometry(),
    arr = new Float32Array(n * 3);
  const pts = new T.Points(
    geo,
    new T.PointsMaterial({
      color: new T.Color(2.1, 1.6, 0.92),
      map: soft(true),
      size: 0.086,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  pts.frustumCulled = false;
  geo.setAttribute('position', new T.BufferAttribute(arr, 3));
  s.scene.add(pts);
  const streak = new Float32Array(360 * 6),
    g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(streak, 3));
  const rush = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xffe0be, transparent: true }));
  rush.frustumCulled = false;
  s.scene.add(rush);
  let lastFit = -1;
  return (t) => {
    const a = s.story.motion && s.story.phase === 'warp' ? t : 6,
      fly = progress(a, 0, 3.9),
      form = progress(a, 1.4, 3.4);
    shot(s, fly, 0.15);
    s.light = 0.77;
    saturn.p.position.copy(s.frame(-0.765, 0.69, 16));
    saturn.p.scale.setScalar(s.portrait ? 0.82 : 1.56);
    saturn.globe.rotation.y = s.drift * 0.05;
    moon.p.position.copy(s.frame(0.82, -0.42, 15));
    moon.p.scale.setScalar(s.portrait ? 0.34 : 0.8);
    belt.rotation.z = s.drift * 0.018;
    dust(fly * 4);
    rock.position.copy(s.frame(0.62, 0.56, 7));
    rock.rotation.y = s.drift * 0.23;
    rock.scale.setScalar(s.portrait ? .78 : 1);
    s.anchor(0, rock);
    rush.visible = a < 3.3;
    if (rush.visible) {
      rush.material.opacity = Math.sin((Math.PI * a) / 3.3) * 0.26;
      for (let i = 0; i < 360; i++) {
        const x = Math.cos(i * 41.7) * (1 + (i % 9) * 0.2),
          y = Math.sin(i * 41.7) * (1 + (i % 9) * 0.2),
          z = ((i * 7.13 + a * 17) % 18) - 18 + s.camera.position.z;
        streak.set([x, y, z, x, y, z - 1.6], i * 6);
      }
      g.attributes.position.needsUpdate = true;
    }
    const fit = Math.min(1.2, s.aspect * 0.78);
    pts.material.size = 0.093 * Math.sqrt(fit);
    pts.material.opacity = 0.5 + 0.48 * form;
    if (form === 1 && lastFit === fit) return;
    lastFit = form === 1 ? fit : -1;
    for (let i = 0; i < n; i++) {
      const p = target[i],
        r = 1 - form;
      arr[3 * i] = (p.x + Math.sin(i * 14.319) * 0.008) * fit + Math.cos(i + a) * r * 8;
      arr[3 * i + 1] = (p.y + Math.sin(i * 9.151) * 0.008) * fit + 0.19 + Math.sin(i * 7 + a) * r * 4;
      arr[3 * i + 2] = p.z * 0.14 - (i % 17) * r;
    }
    geo.attributes.position.needsUpdate = true;
  };
};
