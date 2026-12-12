import * as T from 'three';
import { type Director, V, batch, mesh, ring, spun, glow, paint, gold, tau } from '../engine/stage';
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
      g.addColorStop(1, i % 3 ? '#468263' : '#719470');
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
  batch(s.scene, g, turf, Math.floor(1350 + 800 * s.quality.scale), (o) => {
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
    Math.floor(520 * s.quality.scale),
    (o) => {
      o.position.set(Math.random() * 18 - 9, 0.02, Math.random() * 5 - 0.56);
      o.rotation.set(-0.28 - Math.random(), Math.random() * tau, 0, 'YXZ');
      o.scale.setScalar(0.23 + Math.random() * 0.68);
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
  const sun = s.lightRig(1.47);
  sun.color.set(0xffe6f3);
  moon.p.scale.setScalar(0.62);
  moon.globe.material.emissiveMap = moon.globe.material.map;
  moon.globe.material.emissive.set(0xfbe6d5);
  glow(moon.p, 0xffcf95, 6);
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
  glow(lantern, 0xff9636, 2.9, 0, 0.49);
  const lamp = new T.PointLight(0xffab55, 2, 4);
  lantern.add(lamp);
  const colors = [0xfb705d, 0xfda938, 0xdc8af3, 0xee326a, 0xffcf68, 0xdf6096];
  const petal = createPetalGeometry(T, 0.44, 0.285),
    leaf = createPetalGeometry(T, 0.42, 0.21, true);
  const shadeColor = new T.Color();
  const green = new T.MeshStandardMaterial({ color: 0x3c762f, side: T.DoubleSide });
  const flowers = CONFIG.reasons.map((_, i) => {
    const plant = new T.Group(),
      head = new T.Group();
    plant.add(head);
    s.scene.add(plant);
    const stalk = new T.CatmullRomCurve3([new V(0, 0, 0), new V(0.055, 0.45, 0.02), new V(0, 1, 0)]);
    const stem = mesh(plant, new T.TubeGeometry(stalk, 10, 0.018, 6), green);
    for (const side of [-1, 1])
      mesh(plant, leaf, green, 0, 0.45 + side * 0.1).rotation.set(-0.47, 1.37 * side, 0, 'YXZ');
    head.position.y = 1;
    head.rotation.x = 1.15 - i * 0.038;
    const m = new T.MeshPhysicalMaterial({
      side: T.DoubleSide,
      color: colors[i],
      vertexColors: true,
      roughness: 0.67,
      sheen: 0.55,
      sheenColor: 0xffe8ce,
    });
    const crown = batch(head, petal, m, 27, (o, j) => {
      const layer = Math.floor(j / 9);
      o.rotation.set(
        -0.06 - layer * 0.38 + 0.07 * Math.sin(i * 3 + j * 2),
        (j / 9) * tau + layer * 0.35,
        0.08 * Math.cos(i + j),
        'YXZ',
      );
      o.scale.setScalar(1.08 - layer * 0.17);
      o.position.y = layer * 0.021;
    });
    for (let j = 0; j < crown.count; j++)
      crown.setColorAt(j, shadeColor.setScalar(0.58 + 0.38 * (j / 27) + 0.056 * Math.sin(j)));
    batch(head, new T.SphereGeometry(0.024, 7, 5), gold(), 38, (o, j) => {
      const r = Math.sqrt(j) * 0.018;
      o.position.set(r * Math.sin(j * 2.4), 0.13 - r * 0.3, r * Math.cos(j * 2.4));
    });
    const core = glow(head, 0xffbb53, 0.68, 0, 0.16, 0);
    const star = glow(s.scene, 0xffdf93, 0.72, 0, 0, 0, true);
    s.pick(head, i);
    return { plant, head, core, star, stem };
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
  const aim = new V();
  return (t) => {
    const rising = st.phase === 'rising',
      ready = st.phase === 'garden' || st.phase === 'garden-ready';
    const k = ready ? 1 : rising ? progress(st.elapsed, 0.55, 2.75) : 0;
    s.camera.position.set(0, 1.72 + k * 1.15, 7.3);
    s.look(aim.set(0, 2.03 - 0.69 * k, 0), 40, 0.048);
    s.light = 0.37 + k * 0.53;
    s.aperture = 1.9;
    s.zoom = 1 + 0.115 * (1 - k);
    moon.p.position.copy(s.frame(0.54, 0.54, 13));
    moon.p.scale.setScalar((s.portrait ? 0.32 : 0.59) * (1 + st.moon * 0.066));
    s.anchor(-1, moon.globe);
    lantern.visible = !ready;
    lantern.scale.setScalar(s.portrait ? 0.72 : 0.84);
    const f = rising ? ease(st.elapsed / 3.2) : 0;
    lantern.position.copy(s.frame(Math.sin(f * 3.2) * 0.22, 0.38 + f * 1.22, 8 + 7 * f));
    lantern.rotation.z = 0.055 * Math.sin(s.drift * 1.8);
    shade.material.emissiveIntensity = 1.88 + 0.18 * Math.sin(s.drift * 8);
    const width = Math.min(1, s.aspect * 0.95);
    flowers.forEach(({ plant, head, core, star, stem }, i) => {
      const row = Math.floor(i / 3),
        col = i % 3;
      const z = row ? 2.18 : 0.24;
      const a = (col - 1) * 0.6 + (row ? 0.036 : -0.036);
      const x = a * (7.3 - z) * s.aspect * 0.36;
      const grow = ready
        ? st.motion
          ? progress(st.elapsed + (st.phase === 'garden-ready' ? 4 : 0), i * 0.095, 0.76)
          : 1
        : 0;
      const open = st.closed.get(i),
        p = open === undefined ? 0 : st.motion ? progress(t, open, 1.2) : 1;
      const height = (row ? 1.03 : 1.48) + 0.1 * Math.cos(i * 4.6);
      plant.position.set(x, 0, z);
      plant.scale.set(1, grow * (1 - 0.94 * progress(p, 0.26, 0.74)), 1);
      stem.scale.y = height;
      head.position.y = height;
      plant.rotation.z = 0.032 * Math.sin(s.drift * 2 + i);
      head.scale.setScalar(width * (0.87 + 0.09 * Math.cos(i * 3)) * Math.max(0.001, grow * (1 - p)));
      core.material.opacity = 0.65 + 0.22 * Math.sin(s.drift + i);
      const end = s.frame(a, [0.17, 0.32, 0.15, -0.11, -0.22, -0.095][i] ?? 0, 6);
      end.toArray(coords, (row ? 8 - i : i) * 3);
      star.position.copy(head.getWorldPosition(new V())).lerp(end, p);
      star.material.opacity = p;
      star.scale.setScalar((0.64 + 0.09 * Math.sin(s.drift * 3 + i)) * Math.min(1, s.aspect * 1.65));
      s.anchor(i, star);
    });
    thread.visible = st.phase === 'garden-ready';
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
