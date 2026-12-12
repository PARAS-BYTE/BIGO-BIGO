import * as T from 'three';
import type { ChapterManager } from './chapterManager';
import { ease, profiles } from './storyLogic';

export const V = T.Vector3;
export const tau = Math.PI * 2;
export type XYZ = [number, number, number];
export const vec = (p: XYZ) => new V(...p);
export const gold = () =>
  new T.MeshStandardMaterial({ color: 0xf5bd69, metalness: 0.83, roughness: 0.22 });
export function mesh<G extends T.BufferGeometry, M extends T.Material>(
  parent: T.Object3D,
  geometry: G,
  material: M,
  x = 0,
  y = 0,
  z = 0,
) {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function spun<M extends T.Material>(p: T.Object3D, profile: number[][], m: M, y = 0, n = 64) {
  return mesh(
    p,
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      n,
    ),
    m,
    0,
    y,
  );
}
export function ring(p: T.Object3D, r: number, y: number, thickness: number, m: T.Material) {
  const obj = mesh(p, new T.TorusGeometry(r, thickness, 8, 80), m, 0, y);
  obj.rotation.x = Math.PI / 2;
  return obj;
}
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
export function soft(star = false) {
  if (star) return paint(256, 256, (c) => {
    // Falloff, warm atmosphere, a white-hot core and fine diffraction spikes.
    const aura = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [r, color] of [
      [0, '#ffffff'], [.035, '#fffffe'], [.071, '#fff4cdf4'], [.14, '#ffdda795'],
      [.26, '#ffc07f36'], [.48, '#ffb05d0e'], [.75, '#ff9f4d02'], [1, '#ff9c4100'],
    ] as const) aura.addColorStop(r, color);
    c.fillStyle = aura;
    c.fillRect(0, 0, 256, 256);
    c.translate(128, 128);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const length = i % 2 ? 69 : i % 4 ? 108 : 128;
      const beam = c.createLinearGradient(0, 0, 0, length);
      beam.addColorStop(0, '#fff7d9');
      beam.addColorStop(.42, i % 2 ? '#ffdb9944' : '#ffe3b6b0');
      beam.addColorStop(1, '#ffe9b800');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(-9, 0);
      c.quadraticCurveTo(-1.6, 15, 0, length);
      c.quadraticCurveTo(1.6, 15, 9, 0);
      c.fill();
      c.rotate(Math.PI / 4);
    }
  });
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [t, a] of [
      [0, 1],
      [0.09, 0.86],
      [0.28, 0.35],
      [0.6, 0.075],
      [1, 0],
    ])
      g.addColorStop(t, 'rgba(255,255,255,' + a + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
export function glow(p: T.Object3D, color: number, size: number, x = 0, y = 0, z = 0, star = false) {
  const o = new T.Sprite(
    new T.SpriteMaterial({ color, map: soft(star), blending: T.AdditiveBlending, depthWrite: false }),
  );
  o.scale.setScalar(size);
  o.position.set(x, y, z);
  p.add(o);
  return o;
}
export function shadow(p: T.Object3D, r: number, x = 0, y = 0.01, z = 0) {
  const o = mesh(
    p,
    new T.PlaneGeometry(r * 3.4, r * 3.4),
    new T.MeshBasicMaterial({
      map: soft(),
      color: 0x0d0208,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
    }),
    x,
    y,
    z,
  );
  o.rotation.x = -Math.PI / 2;
  return o;
}
export function batch(
  p: T.Object3D,
  geom: T.BufferGeometry,
  mat: T.Material,
  n: number,
  place: (o: T.Object3D, i: number) => void,
) {
  const b = new T.InstancedMesh(geom, mat, n);
  p.add(b);
  const obj = new T.Object3D();
  for (let i = 0; i < n; i++) {
    obj.position.set(0, 0, 0);
    obj.rotation.set(0, 0, 0);
    obj.scale.setScalar(1);
    place(obj, i);
    obj.updateMatrix();
    b.setMatrixAt(i, obj.matrix);
  }
  return b;
}

export function path(points: XYZ[], aim: XYZ[], fov: [number, number]) {
  const curve = new T.CatmullRomCurve3(points.map(vec)),
    target = new T.CatmullRomCurve3(aim.map(vec));
  return (s: Stage, t: number, pan = 0.09) => {
    const k = ease(s.story.motion ? t : 1);
    curve.getPoint(k, s.camera.position);
    s.look(target.getPoint(k), T.MathUtils.lerp(...fov, k), pan);
  };
}

export type Director = (s: Stage) => (t: number, dt: number) => void;
export class Stage {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(38, 1, 0.1, 150);
  mouse = new T.Vector2();
  focus = 8;
  aperture = 0;
  zoom = 1;
  light = 1;
  flash = 0;
  pixelRatio = 1;
  private point = new V();
  private interactive = new Map<T.Object3D, number>();
  private caster = new T.Raycaster();
  private el = new Map<number, HTMLElement>();
  constructor(
    public story: ChapterManager,
    public root: HTMLElement,
  ) {}
  get quality() {
    return profiles[this.story.level];
  }
  get aspect() {
    return this.camera.aspect;
  }
  get portrait() {
    return this.aspect < 0.88;
  }
  get drift() {
    return this.story.motion ? this.story.time : 0;
  }
  look(target: T.Vector3, fov = 38, pan = 0.08) {
    const c = this.camera;
    if (this.story.motion) {
      c.position.x += this.mouse.x * pan;
      c.position.y += this.mouse.y * pan;
    }
    c.lookAt(target);
    c.fov = fov;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.focus = c.position.distanceTo(target);
  }
  frame(x: number, y: number, d: number) {
    const h = d * Math.tan((this.camera.fov * Math.PI) / 360);
    return new V(x * h * this.aspect, y * h, -d).applyMatrix4(this.camera.matrixWorld);
  }
  anchor(i: number, obj: T.Object3D, offset = 0) {
    let tag = this.el.get(i);
    if (!tag?.isConnected) {
      tag = this.root.querySelector<HTMLElement>('[data-anchor="' + i + '"]') || undefined;
      if (tag) this.el.set(i, tag);
    }
    if (!tag) return;
    const p = obj.getWorldPosition(this.point);
    p.y += offset;
    p.project(this.camera);
    // Let the mesh sway within its hit area without moving a touch target under a finger.
    const x = (0.5 + p.x * 0.5) * innerWidth,
      y = (0.5 - p.y * 0.5) * innerHeight;
    if (!tag.style.left || Math.abs(parseFloat(tag.style.left) - x) > 5)
      tag.style.left = Math.round(x) + 'px';
    if (!tag.style.top || Math.abs(parseFloat(tag.style.top) - y) > 5)
      tag.style.top = Math.round(y) + 'px';
  }
  pick(obj: T.Object3D, id: number) {
    this.interactive.set(obj, id);
  }
  hit(ndc: T.Vector2) {
    this.caster.setFromCamera(ndc, this.camera);
    const first = this.caster.intersectObjects(Array.from(this.interactive.keys()), true)[0];
    if (!first) return;
    let obj: T.Object3D | null = first.object;
    while (obj && !this.interactive.has(obj)) obj = obj.parent;
    if (obj) return this.interactive.get(obj);
  }
  lightRig(key = 2.4) {
    const main = new T.DirectionalLight(0xffdfb9, key);
    main.position.set(-3, 6, 4);
    main.castShadow = !!this.quality.shadow;
    const r = this.quality.shadow;
    if (r) main.shadow.mapSize.set(r, r);
    Object.assign(main.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.3, far: 18 });
    main.shadow.normalBias = 0.014;
    main.shadow.bias = -0.0003;
    const rim = new T.DirectionalLight(0x9bbdff, key * 0.48);
    rim.position.set(3, 3, -4);
    const fill = new T.HemisphereLight(0xc6d9ff, 0xb26354, 0.43);
    this.scene.add(main, rim, fill);
    return main;
  }
}
export function dispose(root: T.Object3D) {
  const resources = new Set<{ dispose: () => void }>();
  root.traverse((o) => {
    if (o instanceof T.DirectionalLight || o instanceof T.SpotLight || o instanceof T.PointLight)
      o.shadow?.dispose();
    if (o instanceof T.InstancedMesh) resources.add(o);
    if (o instanceof T.Mesh || o instanceof T.Sprite || o instanceof T.Points || o instanceof T.Line) {
      if (!(o instanceof T.Sprite)) resources.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        resources.add(m);
        for (const v of Object.values(m)) if (v instanceof T.Texture) resources.add(v);
        if (m instanceof T.ShaderMaterial)
          for (const u of Object.values(m.uniforms))
            if (u.value instanceof T.Texture) resources.add(u.value);
      }
    }
  });
  resources.forEach((r) => r.dispose());
  root.clear();
}
