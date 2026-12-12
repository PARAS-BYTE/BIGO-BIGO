import * as T from 'three';
import { burstDirection, clamp } from './storyLogic';
import type { Stage } from './stage';

type Spark = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  age: number;
  color: T.Color;
  kind: number;
  size: number;
  pattern: number;
};
const palette = [0xffbd51, 0xff6f88, 0x84dfff, 0xffadc6, 0xdec0ff];
const cues = [
  [0.05, -0.52, 0.42],
  [0.39, 0.56, 0.55],
  [1.32, -0.2, 0.62],
  [2.12, 0.2, 0.38],
  [3.4, -0.65, 0.5],
  [3.45, 0.68, 0.46],
  [4.4, 0, 0.55],
];
/** Screen-aligned shells behind the actors, with rocket, ember, trail, smoke and secondary particles. */
export function fireworks(s: Stage) {
  const st = s.story;
  st.fire = undefined;
  if (![4, 7].includes(st.index)) return () => {};
  const n = Math.round(6500 * s.quality.scale),
    pool: Spark[] = [];
  const pos = new Float32Array(n * 3),
    rgba = new Float32Array(n * 4),
    sizes = new Float32Array(n);
  const geo = new T.BufferGeometry();
  for (const [name, a, width] of [
    ['position', pos, 3],
    ['tint', rgba, 4],
    ['diameter', sizes, 1],
  ] as const)
    geo.setAttribute(name, new T.BufferAttribute(a, width).setUsage(T.DynamicDrawUsage));
  const mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `attribute vec4 tint;attribute float diameter;varying vec4 c;
      void main(){c=tint;gl_Position=vec4(position.xy,.998,1.);gl_PointSize=diameter;}`,
    fragmentShader: `varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(c.rgb,c.a*pow(max(1.-r,0.),2.));}`,
  });
  const sparks = new T.Points(geo, mat);
  sparks.frustumCulled = false;
  s.scene.add(sparks);
  const flash = new T.PointLight(0xffad68, 0, 16);
  s.scene.add(flash);
  let phase = '',
    cue = 0,
    pattern = 0,
    flare = 0,
    clock = 0;
  const add = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    color: T.Color,
    kind: number,
    size: number,
    p = 0,
  ) => {
    if (pool.length < n)
      pool.push({ x, y, z, vx, vy, vz, life, age: 0, color, kind, size, pattern: p });
  };
  const gold = new T.Color(0xffb445),
    smoke = new T.Color(0xc1a9b6);
  function launch(x: number, y: number) {
    if (!st.motion || pool.length > n * 0.75) return;
    const h = Math.max(-0.25, Math.min(0.8, y));
    const d = 0.62 + Math.random() * 0.25,
      dx = (Math.random() - 0.5) * 0.35;
    add(x - dx, -0.91, 0, dx / d, (h + 0.91) / d + 0.56 * d, 0, d, gold, 1, 9, pattern++ % 4);
  }
  st.fire = launch;
  function explode(p: Spark) {
    const count = Math.round(145 * s.quality.scale),
      tint = new T.Color(palette[pattern % 5]);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = burstDirection(p.pattern, i, count);
      const v =
        (0.66 + Math.random() * 0.15) * (p.pattern === 2 && i % 3 ? 0.63 : 1) * (s.portrait ? 0.64 : 1);
      add(
        p.x,
        p.y,
        0,
        (x * v) / s.aspect,
        y * v,
        z * v,
        1.05 + Math.random() * (p.pattern === 1 ? 1.55 : 0.66),
        i % 6 ? tint : gold,
        i % 32 === 0 ? 4 : 2,
        5 + Math.random() * 3,
        p.pattern,
      );
    }
    add(p.x, p.y, 0, 0.022, 0.08, 0, 2.4, smoke, 5, 96);
    flare = 1;
    flash.color.copy(tint);
    flash.position.set(p.x * 4, 4, 1);
    st.audio.cue('firework', 1 + Math.abs(p.x) * 3, p.x);
  }
  return (dt: number) => {
    if (phase !== st.phase) {
      phase = st.phase;
      cue = 0;
      clock = 0;
    }
    if (!st.motion) {
      pool.length = 0;
      geo.setDrawRange(0, 0);
      flash.intensity = 0;
      return;
    }
    if (phase === 'final' || phase === 'blown') {
      clock += dt;
      const c = cues[cue];
      if (c && (clock >= c[0] || (clock + 0.09 >= c[0] && st.audio.pulse > 0.38))) {
        launch(c[1], c[2]);
        cue++;
      }
    }
    flare *= Math.exp(-dt * 5);
    flash.intensity = flare * 14;
    s.flash = flare * 0.48;
    s.camera.rotation.z += flare * 0.002 * Math.sin(st.time * 42);
    for (let i = pool.length - 1; i >= 0; i--) {
      const p = pool[i];
      p.age += dt;
      if (p.age >= p.life) {
        pool[i] = pool[pool.length - 1];
        pool.pop();
        if (p.kind === 1) explode(p);
        continue;
      }
      if (p.kind === 4 && p.age > 0.56) {
        p.kind = 2;
        for (let j = 0; j < 12; j++)
          add(
            p.x,
            p.y,
            p.z,
            (0.19 * Math.sin(j * 2.4)) / s.aspect,
            0.22 * Math.cos(j * 2.4),
            0,
            0.55,
            gold,
            3,
            5,
          );
      }
      const live = p.kind === 1 || p.kind === 2 || p.kind === 4;
      const drag = Math.exp(-(p.kind === 1 ? 0 : 1.24) * dt);
      p.vx *= drag;
      p.vy =
        p.vy * drag - (p.kind === 1 ? 1.12 : p.kind === 5 ? 0 : p.pattern === 1 ? 0.66 : 0.31) * dt;
      p.vz *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (live && (p.kind === 1 || Math.random() < dt * 14))
        add(p.x, p.y, p.z, 0, 0, 0, 0.38, gold, 3, p.kind === 1 ? 6 : 3);
    }
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i],
        a = clamp(1 - p.age / p.life),
        k = 1 / (1 + p.z * 0.28);
      pos[3 * i] = p.x;
      pos[3 * i + 1] = p.y;
      rgba[4 * i] = p.color.r + 0.42 * a;
      rgba[4 * i + 1] = p.color.g * a + 0.16;
      rgba[4 * i + 2] = p.color.b * a * a;
      rgba[4 * i + 3] = p.kind === 5 ? a * 0.11 : p.kind === 1 ? 1 : a * (0.9 + 0.55 * Math.random());
      sizes[i] = p.size * k * (p.kind === 5 ? 2 - a : 0.65 + a * 0.6);
    }
    geo.setDrawRange(0, pool.length);
    Object.values(geo.attributes).forEach((a) => (a.needsUpdate = true));
  };
}
