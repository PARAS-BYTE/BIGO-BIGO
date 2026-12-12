import * as T from 'three';
import { type Director, V, batch, mesh, ring, spun, glow, paint, gold, tau, soft } from '../engine/stage';
import { planet, motes, petals } from '../engine/sky';
import { createPetalGeometry } from '../engine/gardenBotany';
import { progress, ease } from '../engine/storyLogic';
import { CONFIG } from '../config';

function meadow(s: Parameters<Director>[0]) {
  const map = paint(256, 256, (c) => {
    for (let i = 0; i < 85; i++) {
      const x = 14 + Math.random() * 228,
        tip = x + (Math.random() - 0.5) * 95,
        y = 42 + Math.random() * 178;
      const g = c.createLinearGradient(0, 256, 0, y);
      g.addColorStop(0, '#051917');
      g.addColorStop(1, i % 3 ? '#315957' : '#709060');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, 256);
      c.quadraticCurveTo(x, 180, tip, y);
      c.quadraticCurveTo(x + 7, 180, x + 6, 256);
      c.fill();
    }
  });
  const wind = { value: 0 };
  const turf = new T.MeshBasicMaterial({ map, side: T.DoubleSide, alphaTest: 0.46 });
  turf.onBeforeCompile = (shader) => {
    shader.uniforms.time = wind;
    shader.vertexShader =
      'uniform float time;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      vec3 transformed=position;
      float phase=instanceMatrix[3].x+.65*instanceMatrix[3].z;
      transformed.x+=uv.y*uv.y*(.085*sin(phase+time*1.15)+.03*cos(phase*3.+time*2.4));
    `,
      );
  };
  // Break up the silhouette of the cards against a continuous leaf-litter layer.
  const ground = paint(512, 512, (c) => {
    c.fillStyle = '#081919';
    c.fillRect(0, 0, 512, 512);
    const tones = ['#0d2a25', '#213931', '#163a36', '#14302d', '#21482d', '#19322d', '#09221f'];
    for (let i = 0; i < 24000; i++) {
      const x = Math.random() * 512,
        y = Math.random() * 512,
        len = 2 + Math.random() * 11;
      c.fillStyle = tones[i % tones.length];
      c.beginPath();
      c.ellipse(x, y, len, len * 0.26, Math.random() * Math.PI, 0, tau);
      c.fill();
    }
  });
  ground.wrapS = ground.wrapT = T.RepeatWrapping;
  ground.repeat.set(8, 2.5);
  const bed = mesh(
    s.scene,
    new T.PlaneGeometry(26, 7),
    new T.MeshStandardMaterial({ map: ground, roughness: 1 }),
    0,
    -0.08,
    2.6,
  );
  bed.rotation.x = -Math.PI / 2;
  bed.receiveShadow = true;
  const g = new T.PlaneGeometry(0.91, 0.61, 1, 3).translate(0, 0.3, 0);
  batch(s.scene, g, turf, Math.floor(720 * s.quality.scale), (o) => {
    const x = Math.random() * 16 - 8,
      z = Math.random() * 4.8 - 0.68;
    o.position.set(x, -0.08, z);
    o.rotation.y = Math.random() * Math.PI;
    o.scale.setScalar(0.42 + 0.46 * Math.random() + 0.11 * Math.sin(x + z));
  });
  const leaf = createPetalGeometry(T, 0.5, 0.19, true);
  batch(
    s.scene,
    leaf,
    new T.MeshStandardMaterial({ color: 0x245638, side: T.DoubleSide, vertexColors: true }),
    Math.floor(280 * s.quality.scale),
    (o) => {
      o.position.set(Math.random() * 18 - 9, 0.02, Math.random() * 5 - 0.56);
      o.rotation.set(-0.28 - Math.random(), Math.random() * tau, 0, 'YXZ');
      o.scale.setScalar(0.18 + Math.random() * 0.49);
    },
  );
  // Scatter small five-petalled blooms in clumps, anchored to individual stems.
  const clumps = Array.from({ length: 46 }, () => [
    Math.random() * 15 - 7.5,
    Math.random() * 4.6 - 0.54,
  ]);
  const count = Math.floor(210 * s.quality.scale) + 95;
  const wild = Array.from({ length: count }, (_, i) => {
    const [x, z] = clumps[i % clumps.length],
      h = 0.14 + Math.random() * 0.24;
    return new V(x + (Math.random() - 0.5) * 0.65, h, z + (Math.random() - 0.5) * 0.55);
  });
  batch(
    s.scene,
    new T.CylinderGeometry(0.005, 0.008, 1, 3),
    new T.MeshBasicMaterial({ color: 0x355438 }),
    count,
    (o, i) => {
      const v = wild[i];
      o.position.set(v.x, v.y * 0.5 - 0.04, v.z);
      o.scale.y = v.y + 0.08;
    },
  );
  const bloom = batch(
    s.scene,
    new T.SphereGeometry(0.025, 5, 3),
    new T.MeshStandardMaterial({ roughness: 0.9 }),
    count * 5,
    (o, i) => {
      const v = wild[Math.floor(i / 5)],
        a = (tau * i) / 5;
      o.position.copy(v);
      o.position.x += 0.018 * Math.cos(a);
      o.position.z += 0.018 * Math.sin(a);
      o.position.y += 0.012 * Math.sin(a);
      o.rotation.x = 0.62;
      o.scale.set(0.79, 0.52, 1);
    },
  );
  const palette = [0xcd7099, 0xae88cd, 0xffcd79, 0xf8abab, 0xb488be].map((c) => new T.Color(c));
  for (let i = 0; i < bloom.count; i++)
    bloom.setColorAt(i, palette[Math.floor(i / 5) % palette.length]);
  return () => {
    wind.value = s.drift;
  };
}

export const garden: Director = (s) => {
  const st = s.story,
    wind = meadow(s),
    fall = petals(s, 30),
    flies = motes(s, 1250, 12, true),
    moon = planet(s);
  const sun = s.lightRig(2.04);
  sun.position.set(-4, 5, 1);
  s.scene.environmentIntensity = .28;
  sun.color.set(0xffe6f3);
  moon.p.scale.setScalar(0.62);
  moon.globe.material.emissiveMap = moon.globe.material.map;
  moon.globe.material.emissive.set(0xfbe6d5);
  glow(moon.p, 0xffcf95, 6).material.opacity = .47;
  s.pick(moon.globe, -1);
  const lantern = new T.Group();
  s.scene.add(lantern);
  const paper = paint(256, 256, (c) => {
    c.fillStyle = '#ffc870';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 16) {
      c.fillStyle = '#91302177';
      c.fillRect(i, 0, 2, 256);
    }
    for (let i = 0; i < 1000; i++) {
      c.fillStyle = '#a0522022';
      c.fillRect(Math.random() * 256, Math.random() * 256, 1, 5);
    }
  });
  const shade = spun(
    lantern,
    [
      [0.25, 0],
      [0.39, 0.13],
      [0.45, 0.6],
      [0.4, 0.92],
      [0.28, 1.1],
      [0, 1.12],
    ],
    new T.MeshStandardMaterial({
      map: paper,
      emissive: 0xff8226,
      emissiveMap: paper,
      emissiveIntensity: 1.8,
      side: T.DoubleSide,
    }),
  );
  ring(lantern, 0.26, 0, 0.022, gold());
  ring(lantern, 0.282, 1.095, 0.019, gold());
  glow(lantern, 0xff9636, 2.4, 0, 0.49).material.opacity = .58;
  const lamp = new T.PointLight(0xffab55, 2, 4);
  lantern.add(lamp);
  const colors = [0xfe6953, 0xffb13c, 0xcb81fa, 0xea2859, 0xffda85, 0xf05195];
  const petal = createPetalGeometry(T, 0.44, 0.264),
    leaf = createPetalGeometry(T, 0.37, 0.16, true);
  const green = new T.MeshStandardMaterial({ color: 0x569044, side: T.DoubleSide, vertexColors: true });
  const stalkMat = new T.MeshStandardMaterial({ color: 0x427345 });
  const veins = paint(128, 128, (c) => {
    const gradient = c.createLinearGradient(0, 0, 0, 128);
    gradient.addColorStop(0, '#fff8f3');
    gradient.addColorStop(.44, '#ffd8df');
    gradient.addColorStop(1, '#a53654');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) {
      const x = i * 1.9;
      c.strokeStyle = i % 3 ? '#fff0d828' : '#a12e602c';
      c.beginPath();
      c.moveTo(64 + .16 * (x - 64), 128);
      c.quadraticCurveTo(x + Math.sin(i) * 13, 66, x, 0);
      c.stroke();
    }
  });
  const pollen = new T.MeshStandardMaterial({ color: 0xffb535, emissive: 0x582200, roughness: .68 });
  const anther = new T.SphereGeometry(0.012, 6, 4);
  const petalPose = new T.Object3D();
  const flowers = CONFIG.reasons.map((_, i) => {
    const plant = new T.Group(), head = new T.Group();
    plant.add(head);
    s.scene.add(plant);
    const bend = i % 2 ? .061 : -.064;
    const stalk = new T.CatmullRomCurve3([new V(), new V(bend, .44, .02), new V(0, 1, 0)]);
    const stem = mesh(plant, new T.TubeGeometry(stalk, 14, 0.013, 7), stalkMat);
    for (let j = 0; j < 3; j++) {
      const base = stalk.getPoint(.28 + j * .18);
      const blade = mesh(stem, leaf, green, base.x, base.y, base.z);
      blade.rotation.set(-.38 - .11 * j, (j % 2 ? -1 : 1) * (1.28 + Math.cos(i + j) * .62), .2, 'YXZ');
      blade.scale.setScalar(1 - j * .13);
    }
    head.position.y = 1;
    const m = new T.MeshStandardMaterial({
      side: T.DoubleSide, color: colors[i], map: veins, bumpMap: veins,
      bumpScale: .012, vertexColors: true, roughness: .63,
    });
    const perLayer = [10, 13, 8, 11, 9, 12][i];
    const crown = new T.InstancedMesh(petal, m, perLayer * 3);
    crown.frustumCulled = false;
    head.add(crown);
    for (let j = 0; j < crown.count; j++) {
      const layer = Math.floor(j / perLayer);
      const tint = new T.Color().setScalar(.89 + .14 * Math.sin(j * 8.2) - layer * .11);
      crown.setColorAt(j, tint.lerp(new T.Color(0xffeedb), j % 4 * .11));
    }
    let opened = -1;
    function bloom(amount: number) {
      if (amount === opened) return;
      opened = amount;
      for (let j = 0; j < crown.count; j++) {
        const layer = Math.floor(j / perLayer);
        const a = (j / perLayer) * tau + layer * .31 + .06 * Math.cos(j);
        const k = progress(amount, layer * .11, .75);
        const tilt = .1 - layer * .29 + .12 * Math.cos(i + j * 13);
        petalPose.rotation.set(-1.22 + (tilt + 1.22) * k, a, .15 * Math.sin(j), 'YXZ');
        petalPose.scale.set((1.15 - layer * .13) * 10 / perLayer, 1, 1.04 - layer * .21 + .08 * Math.sin(j * 6.5));
        petalPose.position.set(.042 * Math.sin(a), layer * .019, .042 * Math.cos(a));
        petalPose.updateMatrix();
        crown.setMatrixAt(j, petalPose.matrix);
      }
      crown.instanceMatrix.needsUpdate = true;
    }
    batch(head, anther, pollen, 70, (o, j) => {
      const r = Math.sqrt(j) * .014;
      o.position.set(r * Math.sin(j * 2.4), .124 - 2.8 * r * r, r * Math.cos(j * 2.4));
      o.scale.y = 1.35 + .3 * Math.cos(j);
    });
    const core = glow(head, 0xffc05b, .42, 0, .15, 0);
    const star = glow(s.scene, 0xfff6da, .72, 0, 0, 0, true);
    star.material.color.multiplyScalar(2);
    const trail = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({
      map: soft(), color: 0xffd693, size: .048, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    }));
    const trace = new Float32Array(96 * 3);
    trail.geometry.setAttribute('position', new T.BufferAttribute(trace, 3));
    trail.frustumCulled = false;
    s.scene.add(trail);
    s.pick(head, i);
    return { plant, head, core, star, stem, bloom, trail, trace };
  });
  const butterflies = Array.from({ length: 5 }, (_, i) => {
    const body = new T.Group();
    s.scene.add(body);
    const wings = [-1, 1].map((sign) => {
      const wing = new T.Group();
      body.add(wing);
      const mat = new T.MeshStandardMaterial({
        color: i % 2 ? 0xcab7ff : 0xffc34f,
        emissive: 0x633328,
        side: T.DoubleSide,
      });
      for (const j of [0, 1])
        mesh(wing, createPetalGeometry(T, j ? 0.116 : 0.18, 0.13), mat, j * 0.055, 0, 0).rotation.y =
          sign * (j ? 1.12 : 2.07);
      return wing;
    });
    return { body, wings };
  });
  const lineGeom = new T.BufferGeometry(),
    coords = new Float32Array(18);
  lineGeom.setAttribute('position', new T.BufferAttribute(coords, 3));
  const thread = new T.LineLoop(
    lineGeom,
    new T.LineBasicMaterial({ color: 0xffd889, transparent: true, opacity: 0.42 }),
  );
  thread.frustumCulled = false;
  s.scene.add(thread);
  const aim = new V(), from = new V(), point = new V();
  return (t) => {
    const rising = st.phase === 'rising',
      ready = st.phase === 'garden' || st.phase === 'garden-ready';
    const k = ready ? 1 : rising ? progress(st.elapsed, 0.55, 2.75) : 0;
    s.camera.position.set(0, 1.72 + k * 1.15, 7.3);
    s.look(aim.set(0, 2.03 - 0.69 * k, 0), 40, 0.048);
    s.light = 0.37 + k * 0.53;
    s.aperture = 0;
    s.zoom = 1 + 0.115 * (1 - k);
    moon.p.position.copy(s.frame(0.54, 0.54, 13));
    moon.p.scale.setScalar((s.portrait ? 0.32 : 0.59) * (1 + st.moon * 0.066));
    s.anchor(-1, moon.globe);
    lantern.visible = !ready;
    lantern.scale.setScalar(s.portrait ? 0.72 : 0.84);
    const f = rising ? ease(st.elapsed / 3.2) : 0;
    const compact = s.root.clientHeight <= 520;
    lantern.position.copy(s.frame((compact ? -.62 : 0) + Math.sin(f * 3.2) * .22, (compact ? -.18 : .38) + f * 1.48, 8 + 7 * f));
    lantern.rotation.z = 0.055 * Math.sin(s.drift * 1.8);
    shade.material.emissiveIntensity = 1.88 + 0.18 * Math.sin(s.drift * 8);
    const width = Math.min(1, s.aspect * 0.95);
    flowers.forEach(({ plant, head, core, star, stem, bloom, trail, trace }, i) => {
      const row = Math.floor(i / 3),
        col = i % 3;
      const z = row ? 2.18 : 0.24;
      const a = (col - 1) * (s.portrait ? .585 : .5) + (row ? .036 : -.036);
      const x = a * (7.3 - z) * s.aspect * 0.36;
      const grow = ready
        ? st.motion
          ? progress(st.elapsed + (st.phase === 'garden-ready' ? 4 : 0), i * 0.095, 0.76)
          : 1
        : 0;
      const open = st.closed.get(i);
      const age = open === undefined ? 0 : st.motion ? t - open : 2;
      const p = progress(age, .1, 1.29);
      const height = (row ? 1.03 : 1.48) + .14 * Math.cos(i * 4.6);
      plant.position.set(x, 0, z);
      plant.visible = grow > 0 && p < 1;
      plant.scale.y = Math.max(.001, grow * (1 - progress(p, .36, 1)));
      stem.scale.y = height;
      head.position.y = height;
      plant.rotation.z = .034 * Math.sin(s.drift * 1.46 + i);
      head.rotation.set(1.11 + row * .22 + .09 * Math.sin(s.drift * 1.7 + i), -.15 * (col - 1), .21 * Math.sin(i * 2.5));
      const unfurl = st.motion && st.phase === 'garden' ? progress(st.elapsed, .32 + i * .095, 1.1) : 1;
      bloom(unfurl);
      head.scale.setScalar(width * (row ? .88 : 1.14) * Math.max(.001, grow * (1 - progress(p, 0, .73))));
      core.material.opacity = .22 + .1 * Math.sin(s.drift + i) + Math.sin(p * Math.PI);
      const end = s.frame(a, [.15, .39, .21, -.12, -.24, -.04][i], 6);
      end.toArray(coords, (row ? 8 - i : i) * 3);
      head.getWorldPosition(from);
      if (open !== undefined) from.y = height;
      const arch = width * (row ? -.33 : .36);
      star.position.lerpVectors(from, end, p);
      star.position.x += arch * Math.sin(p * Math.PI);
      star.position.y += .48 * Math.sin(p * Math.PI);
      star.material.opacity = progress(age, 0, .36);
      star.material.rotation = .2 * Math.sin(i + s.drift * .46);
      star.scale.setScalar((.73 + .10 * Math.sin(s.drift * 2.1 + i)) * Math.min(1, s.aspect * 1.87));
      trail.visible = age > 0 && age < 1.69;
      if (trail.visible) {
        trail.material.opacity = .86 * (1 - progress(age, 1.1, .59));
        for (let j = 0; j < trace.length / 3; j++) {
          const k = progress(age - j * .004, .1, 1.29);
          point.lerpVectors(from, end, k);
          point.x += arch * Math.sin(k * Math.PI) + Math.cos(j * 8) * j * .0016;
          point.y += .48 * Math.sin(k * Math.PI) + Math.sin(j * 8) * j * .0016;
          point.toArray(trace, j * 3);
        }
        trail.geometry.attributes.position.needsUpdate = true;
      }
      s.anchor(i, star);
    });
    thread.visible = st.phase === 'garden-ready';
    thread.material.opacity = st.motion ? .57 * progress(st.elapsed, 0, .84) : .57;
    lineGeom.attributes.position.needsUpdate = true;
    butterflies.forEach(({ body, wings }, i) => {
      body.visible = ready;
      body.scale.setScalar(0.69);
      const a = i * 11 + s.drift * 0.61;
      body.position.set(Math.sin(a + 0.3) * 2.61, 1.66 + Math.sin(a * 3) * 0.54, 1 + Math.cos(a) * 1.2);
      body.rotation.y = a;
      wings.forEach((wing, j) => (wing.rotation.z = (j ? 1 : -1) * Math.sin(s.drift * 21 + i) * 0.95));
    });
    wind();
    fall();
    flies();
  };
};
