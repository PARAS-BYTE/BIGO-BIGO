import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Stage, dispose, type Director } from './stage';
import { front, stardust } from './stardust';
import { scenery, nextResolution, profiles, chapters, clamp } from './storyLogic';
import type { ChapterManager } from './chapterManager';
import { fireworks } from './fireworks';
import { gate } from '../chapters/chapter0Gate';
import { opening } from '../chapters/chapter1Opening';
import { universe } from '../chapters/chapter2Universe';
import { wish } from '../chapters/chapter3Wish';
import { cake } from '../chapters/chapter4CakeCeremony';
import { distribution } from '../chapters/chapter5Distribution';
import { garden } from '../chapters/chapter6Garden';
import { memories } from '../chapters/chapter7Memory';

const directors: Director[] = [gate, opening, universe, wish, cake, distribution, garden, memories];
const vert = `varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`;
// Display-referred scenery bypasses the film curve. HDR geometry is graded before compositing.
const plate = `varying vec2 v;uniform sampler2D art;uniform vec2 crop,pan;uniform float light,flash;
void main(){
  vec2 p=(v-.5)*crop+.5+pan;
  vec3 col=texture2D(art,p).rgb*light;
  gl_FragColor=vec4(col+flash*(col+.08)*vec3(1.,.7,.35),1.);
}`;
const finish = `varying vec2 v;
uniform sampler2D film, prior, depths, priorDepths;
uniform vec2 pixel;
uniform float phase, direction, focus, aperture, aspect, motion;
${front}
vec3 grade(vec3 x){
  vec3 a=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
  return clamp(a,0.,1.);
}
void main(){
  vec4 src=texture2D(film,v);
  vec3 col=src.rgb;
  float z=texture2D(depths,v).r;
  float d=15./(150.-z*149.9);
  if(z<.99997 && aperture>0.){
    float coc=min(4.,abs(1.-focus/d)*aperture);
    vec3 blur=vec3(0.), bloom=vec3(0.);
    for(int i=0;i<8;i++){
      float a=float(i)*2.4;
      vec2 p=vec2(cos(a),sin(a))*pixel;
      vec3 tap=texture2D(film,v+p*coc).rgb;
      blur+=tap;
      bloom+=max(texture2D(film,v+p*(3.+float(i)*.8)).rgb-1.15,vec3(0.));
    }
    col=mix(col,blur*.125,.76*smoothstep(.3,2.,coc))+bloom*.018;
  }
  if(z<.99997)col=grade(col*.62);
  if(phase<1.){
    vec3 old=texture2D(prior,v).rgb;
    if(texture2D(priorDepths,v).r<.99997)old=grade(old*.62);
    if(motion>.5){
      float t=smoothstep(0.,.23,phase-arrival(v));
      float band=4.*t*(1.-t);
      vec3 ether=mix(vec3(.008,.018,.068),vec3(.16,.067,.056),noise2(v*12.));
      col=mix(mix(old,col,t),ether,band*.92);
    } else col=mix(old,col,smoothstep(0.,1.,phase));
  }
  col*=1.-.22*smoothstep(.22,.72,length(v-.5));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`;

const cache = new Map<string, HTMLImageElement>();
export function preload(name: string) {
  let img = cache.get(name);
  if (!img) {
    img = new Image();
    img.src = '/worlds/' + name + '.webp';
    cache.set(name, img);
    void img.decode().catch(() => {});
  }
  return img;
}

export function install(story: ChapterManager, root: HTMLElement, canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return () => {};
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: false });
  renderer.shadowMap.type = T.PCFShadowMap;
  const env = new RoomEnvironment(),
    generator = new T.PMREMGenerator(renderer);
  const probe = generator.fromScene(env, 0.06, 0.1, 50, { size: 128 });
  env.dispose();
  generator.dispose();
  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  function target() {
    return new T.WebGLRenderTarget(1, 1, {
      type: hdr ? T.HalfFloatType : T.UnsignedByteType,
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    });
  }
  let current = target(),
    old = target();
  const quad = new T.PlaneGeometry(2, 2);
  const bg = {
    art: { value: new T.Texture() },
    crop: { value: new T.Vector2() },
    pan: { value: new T.Vector2() },
    light: { value: 1 },
    flash: { value: 0 },
  };
  const art = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: plate,
      uniforms: bg,
      depthTest: false,
      depthWrite: false,
    }),
  );
  art.frustumCulled = false;
  art.renderOrder = -1000;
  const u = {
    film: { value: current.texture },
    prior: { value: old.texture },
    priorDepths: { value: old.depthTexture },
    depths: { value: current.depthTexture },
    pixel: { value: new T.Vector2() },
    phase: { value: 1 },
    direction: { value: 0 },
    focus: { value: 0 },
    aperture: { value: 0 },
    aspect: { value: 1 },
    density: { value: 1 },
    motion: { value: 1 },
  };
  const output = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: finish,
      uniforms: u,
      depthTest: false,
      depthWrite: false,
    }),
  );
  output.frustumCulled = false;
  const fragments = stardust(u);
  output.add(fragments);
  const ortho = new T.OrthographicCamera();
  let paintedVersion = -1,
    paintedSize = '',
    paintedCut = -1;
  let active = -9,
    stage: Stage,
    update: ReturnType<Director>,
    bursts: ReturnType<typeof fireworks>;
  let ratio = 1,
    avg = 0,
    count = 0,
    transition = 1,
    photo = '',
    live = true;
  const pointer = new T.Vector2();
  const move = (e: PointerEvent) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    if (e.pointerType === 'mouse' && stage && !story.stopped && story.modal === null)
      root.style.cursor = stage.hit(pointer) !== undefined ? 'pointer' : '';
  };
  const pick = (e: MouseEvent) => {
    if (
      !stage ||
      story.stopped ||
      story.modal !== null ||
      (e.target as Element).closest('button,input,form,dialog,select,textarea,label')
    )
      return;
    const i = stage.hit(
      pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
    );
    if (i !== undefined) story.choose(i);
    else if (story.phase === 'final' || story.phase === 'blown') story.fire?.(pointer.x, pointer.y);
  };
  const reset = () => {
    if (stage) {
      stage.scene.remove(art);
      dispose(stage.scene);
    }
  };
  function render(dt: number) {
    const w = root.clientWidth,
      h = root.clientHeight;
    if (!w || !h) return;
    // Hold static reduced-motion frames. Inputs, chapter changes and resizes invalidate them.
    const size = w + 'x' + h + '@' + devicePixelRatio;
    if (
      (story.modal !== null || (!story.motion && story.elapsed > 1.2)) &&
      transition >= 1 &&
      paintedVersion === story.version() &&
      paintedSize === size &&
      paintedCut === story.cut
    )
      return;
    const index = story.index;
    const q = profiles[story.level],
      max = Math.min(q.dpr, devicePixelRatio || 1, Math.sqrt(3600000 / (w * h)));
    const name = scenery(story.backdrop, w / h);
    const img = preload(name);
    if (!img.complete || !img.naturalWidth) return;
    if (photo !== name) {
      photo = name;
      bg.art.value.dispose();
      const texture = new T.Texture(img);
      texture.colorSpace = T.SRGBColorSpace;
      texture.needsUpdate = true;
      bg.art.value = texture;
    }
    if (active !== index) {
      const change = active !== index && active !== -9;
      if (change) {
        [old, current] = [current, old];
        transition = 0;
        u.direction.value = index === 6 || index === 4 ? 1 : 0;
      }
      reset();
      active = index;
      stage = new Stage(story, root);
      stage.camera.aspect = w / h;
      stage.scene.add(art);
      stage.scene.environment = probe.texture;
      stage.scene.environmentIntensity = 0.54;
      renderer.shadowMap.enabled = index === 4 || index === 5;
      update = directors[Math.max(0, index)](stage);
      bursts = fireworks(stage);
      ratio = change ? Math.min(ratio, max) : max;
      count = avg = 0;
      story.fallback = false;
      story.refresh();
      const next = chapters[index + 1];
      if (next) preload(scenery(next[2], w / h));
    }
    if (size !== paintedSize) ratio = max;
    if (dt > 0 && dt <= 0.2 && transition >= 1) {
      avg += dt * 1000;
      if (++count >= 40) {
        ratio = nextResolution(ratio, avg / count, max);
        count = avg = 0;
      }
    }
    const rw = Math.floor(w * Math.min(max, ratio)),
      rh = Math.floor(h * Math.min(max, ratio));
    if (canvas.width !== rw || canvas.height !== rh) renderer.setSize(rw, rh, false);
    // Dense displays already supersample. Avoid allocating two large multisample
    // HDR buffers during transitions on phones.
    const samples = max > 1.5 ? 0 : Math.min(q.samples, renderer.capabilities.maxSamples);
    if (current.samples !== samples) {
      current.dispose();
      current.samples = samples;
    }
    current.setSize(rw, rh);
    stage.camera.aspect = w / h;
    stage.pixelRatio = rw / w;
    stage.mouse.lerp(pointer, 1 - Math.exp(-dt * 3));
    stage.flash = 0;
    update(story.time, dt);
    bursts(story.modal === null ? dt : 0);
    const fit = img.naturalWidth / img.naturalHeight / (w / h);
    const open = story.backdrop === 'gate' || (w < h && story.backdrop === 'hall');
    const scale = open ? 1 : 1.025;
    const sx = (open ? 1 : Math.min(1, 1 / fit)) / (scale * stage.zoom),
      sy = (open ? 1 : Math.min(1, fit)) / (scale * stage.zoom);
    bg.crop.value.set(sx, sy);
    bg.pan.value.copy(stage.mouse).multiplyScalar(!open && story.motion ? 0.009 : 0);
    bg.light.value = stage.light;
    bg.flash.value = stage.flash;
    renderer.setRenderTarget(current);
    renderer.render(stage.scene, stage.camera);
    renderer.setRenderTarget(null);
    transition = clamp(transition + dt / (story.motion ? 1.45 : 0.25));
    u.phase.value = transition;
    fragments.visible = transition < 1 && story.motion;
    u.aspect.value = w / h;
    u.density.value = rw / w;
    u.motion.value = Number(story.motion);
    u.priorDepths.value = old.depthTexture;
    u.film.value = current.texture;
    u.depths.value = current.depthTexture;
    u.prior.value = old.texture;
    u.focus.value = stage.focus;
    u.aperture.value = stage.aperture;
    u.pixel.value.set(1 / rw, 1 / rh);
    renderer.render(output, ortho);
    paintedVersion = story.version();
    paintedCut = story.cut;
    paintedSize = size;
  }
  const lost = () => {
    story.fallback = true;
    story.render = story.fire = undefined;
    root.removeEventListener('pointermove', move);
    root.removeEventListener('click', pick);
    root.style.cursor = '';
    canvas.hidden = true;
    story.refresh();
  };
  canvas.addEventListener('webglcontextlost', lost);
  root.addEventListener('pointermove', move);
  root.addEventListener('click', pick);
  story.render = (dt) => {
    try {
      render(dt);
    } catch (e) {
      console.error(e);
      lost();
    }
  };
  return () => {
    if (!live) return;
    live = false;
    root.removeEventListener('pointermove', move);
    root.removeEventListener('click', pick);
    canvas.removeEventListener('webglcontextlost', lost);
    story.render = story.fire = undefined;
    reset();
    quad.dispose();
    bg.art.value.dispose();
    art.material.dispose();
    output.material.dispose();
    fragments.geometry.dispose();
    fragments.material.dispose();
    old.dispose();
    current.dispose();
    probe.dispose();
    renderer.dispose();
  };
}
