import * as T from 'three';
import { type Stage, soft, paint, batch, mesh, tau } from './stage';
export function motes(s: Stage, count: number, spread: number, fireflies = false) {
  const n = Math.round(count * s.quality.scale),
    arr = new Float32Array(n * 3),
    colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = (Math.random() - 0.5) * spread * 2;
    arr[3 * i + 1] = (Math.random() - 0.5) * spread;
    arr[3 * i + 2] = (Math.random() - 0.85) * spread;
    new T.Color(fireflies ? 0xffbb53 : i % 4 ? 0xffe3ba : 0xaccfff).toArray(colors, 3 * i);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(arr, 3));
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    blending: T.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      size: { value: fireflies ? 61 : 42 },
      map: { value: soft() },
      density: { value: 1 },
      wind: { value: fireflies ? 0.26 : 0.03 },
    },
    vertexShader: `uniform float time,size,wind,density;varying vec3 tint;
      void main(){vec3 p=position;float seed=p.x*9.+p.z*8.;
        p.y+=wind*sin(time*1.6+seed);p.x+=wind*cos(time*.87+seed);
        vec4 view=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*view;
        float tw=.65+.35*sin(time*(1.4+.6*cos(seed))+seed);
        float mag=fract(sin(seed)*743.932);
        tint=color*tw*(.25+mag*mag);
        gl_PointSize=density*clamp(size*(.3+tw)*(.45+.8*mag)/-view.z,1.8,19.);}`,
    fragmentShader: `varying vec3 tint;uniform sampler2D map;
      void main(){gl_FragColor=vec4(tint,texture2D(map,gl_PointCoord).a);}`,
  });
  const field = new T.Points(geo, mat);
  s.scene.add(field);
  return (z = 0) => {
    mat.uniforms.time.value = s.drift;
    mat.uniforms.density.value = s.pixelRatio;
    field.position.z = z;
    field.rotation.z = s.drift * 0.002;
  };
}

export function petals(s: Stage, n: number) {
  const g = new T.PlaneGeometry(0.105, 0.16, 6, 6),
    v = g.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i);
    v.setXYZ(
      i,
      x * Math.sqrt(Math.max(0, 1 - (y / 0.08) ** 2)) * (1 + y * 4),
      y,
      6 * x * x + 3 * y * y,
    );
  }
  g.computeVertexNormals();
  const p = batch(
    s.scene,
    g,
    new T.MeshStandardMaterial({ color: 0xf084a4, emissive: 0x551626, side: T.DoubleSide }),
    n,
    () => {},
  );
  const m = new T.Object3D();
  p.frustumCulled = false;
  return () => {
    const t = s.drift;
    for (let i = 0; i < n; i++) {
      m.position.set(
        Math.sin(i * 45) * 6 + Math.sin(t + i) * 0.34,
        4 - ((i * 3.137 + t * (0.15 + (i % 5) * 0.055)) % 8),
        Math.cos(47 * i) * 3,
      );
      m.scale.setScalar(0.48 + (i % 4) * 0.09);
      m.rotation.set(t * 0.61 + i, Math.sin(t * 0.5 + i), i + t * 0.72);
      m.updateMatrix();
      p.setMatrixAt(i, m.matrix);
    }
    p.instanceMatrix.needsUpdate = true;
  };
}

export function planet(s: Stage, ringed = false) {
  const p = new T.Group();
  s.scene.add(p);
  const map = paint(1024, 512, (c) => {
    if (ringed) {
      const stops = [
        '#3d3642',
        '#7d5361',
        '#da9971',
        '#f6c688',
        '#844f48',
        '#e7aa76',
        '#f3c696',
        '#9b5e55',
        '#593847',
      ];
      const g = c.createLinearGradient(0, 0, 0, 512);
      stops.forEach((k, i) => g.addColorStop(i / 8, k));
      c.fillStyle = g;
      c.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 1300; i++) {
        const y = Math.random() * 512;
        c.fillStyle = i % 2 ? '#ffe5b013' : '#40173519';
        c.beginPath();
        for (let j = 0; j <= 128; j++) {
          const a = (j * tau) / 128;
          c.lineTo(j * 8, y + Math.sin(a * 5 + y * 0.04) * 1.9 + Math.sin(a * 11 + y * 0.04));
        }
        c.lineTo(1024, y + 3);
        c.lineTo(0, y + 3);
        c.fill();
      }
    } else {
      c.fillStyle = '#d7c7ae';
      c.fillRect(0, 0, 1024, 512);
      for (let i = 0; i < 4800; i++) {
        const x = Math.random() * 1024,
          y = Math.random() * 512,
          r = 1 + Math.pow(Math.random(), 10) * (i < 130 ? 86 : 13);
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, '#423f5235');
        g.addColorStop(0.6, '#46435250');
        g.addColorStop(0.73, '#fff8dc55');
        g.addColorStop(1, '#bbac9800');
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
  });
  const globe = mesh(
    p,
    new T.SphereGeometry(1, 80, 48),
    new T.MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: ringed ? 0.008 : 0.058,
      roughness: 0.91,
      envMapIntensity: 0.05,
    }),
  );
  if (ringed) {
    const band = paint(1024, 4, (c) => {
      for (let x = 0; x < 1024; x++) {
        c.fillStyle =
          'rgba(255,219,163,' +
          ((x > 655 && x < 703) || (x > 861 && x < 880)
            ? 0.015
            : (0.36 + 0.18 * Math.sin(x * 0.052) + Math.random() * 0.38) *
              Math.sin((x / 1024) * Math.PI) ** 0.4) +
          ')';
        c.fillRect(x, 0, 1, 4);
      }
    });
    const g = new T.RingGeometry(1.24, 2.35, 192);
    const v = g.attributes.position;
    for (let i = 0; i < v.count; i++)
      g.attributes.uv.setXY(i, (Math.hypot(v.getX(i), v.getY(i)) - 1.24) / 1.11, 0.5);
    mesh(
      p,
      g,
      new T.MeshBasicMaterial({ map: band, transparent: true, side: T.DoubleSide, depthWrite: false }),
    ).rotation.x = -1.32;
    p.rotation.z = 0.36;
  }
  mesh(
    p,
    new T.SphereGeometry(1.045, 64, 48),
    new T.ShaderMaterial({
      blending: T.AdditiveBlending,
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying float rim; void main(){vec4 p=modelViewMatrix*vec4(position,1.);
    rim=pow(1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz))),3.);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying float rim;void main(){gl_FragColor=vec4(.95,.61,.35,rim*.69);}`,
    }),
  );
  return { p, globe };
}
