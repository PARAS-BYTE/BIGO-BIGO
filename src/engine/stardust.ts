import * as T from 'three';

// The dissolve and its flying fragments share a moving front in screen space.
export const front = `
float hash(vec2 p) {
  vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
  a+=dot(a,a.yzx+19.19);
  return fract((a.x+a.y)*a.z);
}
float noise2(vec2 p){
  vec2 id=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(id),hash(id+vec2(1,0)),f.x),
             mix(hash(id+vec2(0,1)),hash(id+vec2(1,1)),f.x),f.y);
}
float arrival(vec2 uv) {
  vec2 p=(uv-.5)*vec2(aspect,1.);
  float radius=length(p)*2./length(vec2(aspect,1.));
  float edge=mix(radius,1.-uv.y,direction);
  return .045+.49*edge+.16*noise2(p*6.)+.06*noise2(p*35.);
}`;

// One draw call, no GPU readback. Each fragment takes its colour from the
// departing image, then curves toward the incoming image through a spiral.
export function stardust(uniforms: Record<string, T.IUniform>) {
  const coords = new Float32Array(24000 * 3);
  for (let i = 0; i < coords.length; i++) coords[i] = Math.random();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(coords, 3));
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false, depthWrite: false, transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float aspect, phase, direction, density;
      uniform sampler2D prior, film;
      varying vec4 tint;
      ${front}
      void main() {
        vec2 at=position.xy;
        float seed=position.z;
        float t=clamp((phase-arrival(at)+.04)/.33,0.,1.);
        float life=sin(3.141593*t);
        vec2 axis=vec2(aspect,1.);
        vec2 p=(at-.5)*axis;
        float a=life*(.25+.34*seed)*(.8+.25*cos(13.*length(p)));
        vec2 offset=vec2(cos(seed*371.),sin(seed*371.))*life*(.025+.12*seed);
        vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p*(1.-.43*life)+offset;
        gl_Position=vec4(2.*q/axis,0.,1.);
        gl_PointSize=density*(1.15+3.6*seed*seed)*life;
        vec3 source=mix(texture2D(prior,at).rgb,texture2D(film,at).rgb,t);
        vec3 spark=mix(vec3(.37,.66,1.),vec3(1.,.68,.28),step(.44,seed));
        tint=vec4(sqrt(max(source,vec3(0.)))+.49*spark,life*(.34+.56*seed));
      }`,
    fragmentShader: `
      varying vec4 tint;
      void main(){
        vec2 p=2.*gl_PointCoord-1.;
        float r=dot(p,p);
        gl_FragColor=vec4(tint.rgb,tint.a*max(0.,1.-r));
      }`,
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}
