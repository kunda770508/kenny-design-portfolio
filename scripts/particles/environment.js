import { lightBlend } from './materials.js';

export function addEnvironment(T, scene, uniforms) {
  const floor = new T.Mesh(new T.PlaneGeometry(4.2, 4.2), new T.ShaderMaterial({
    ...lightBlend(T), uniforms, side: T.DoubleSide,
    vertexShader: `
      varying vec2 ground;
      varying vec2 screen;
      void main() {
        ground=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        screen=gl_Position.xy/gl_Position.w;
      }`,
    fragmentShader: `
      varying vec2 ground;
      varying vec2 screen;
      uniform vec3 uCyan;
      uniform float uTime, uGlow;
      void main() {
        float radius=length(ground), angle=atan(ground.y,ground.x);
        float wave=radius+0.019*sin(5.0*angle+4.0*radius-0.51*uTime)
                          +0.012*cos(3.0*angle-6.0*radius+0.73*uTime);
        float rings=abs(fract(2.8*wave-0.30*uTime+0.5)-0.5);
        float line=exp(-rings*rings*520.0);
        float fade=smoothstep(0.04,0.30,radius)*(1.0-smoothstep(0.55,1.9,radius));
        fade*=1.0-smoothstep(0.83,0.98,max(abs(screen.x),abs(screen.y)));
        float glint=0.60+0.40*sin(2.0*angle+3.1*radius-uTime*0.47);
        gl_FragColor=vec4(uCyan,fade*(line*0.29*glint+uGlow*0.026*exp(-7.0*rings)));
      }`
  }));
  floor.rotation.x = -Math.PI/2;
  floor.position.y = uniforms.uGround.value;
  floor.renderOrder = 1;
  scene.add(floor);

  const coords = new Float32Array(180*3);
  for (let i=0; i<180; i++) {
    const t = (i+.5)/180;
    const angle = i*2.399963;
    const r = Math.sqrt(t);
    coords.set([1.73*r*Math.cos(angle),1.35*r*Math.sin(angle),-1.8+0.65*Math.sin(i*7.13)], i*3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(coords,3));
  const dust = new T.Points(geometry, new T.ShaderMaterial({
    ...lightBlend(T), uniforms,
    vertexShader: `
      uniform float uTime, uPointScale;
      varying float strength;
      void main() {
        vec3 p=position;
        p.xy+=0.065*vec2(sin(uTime*0.22+p.z*4.0),cos(uTime*0.27+p.x*3.0));
        vec4 eye=modelViewMatrix*vec4(p,1.0);
        strength=0.11+0.08*sin(uTime*0.65+p.z*9.0);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(uPointScale*0.72/-eye.z,1.0,4.0);
      }`,
    fragmentShader: `
      varying float strength;
      uniform vec3 uCyan;
      void main() {
        vec2 p=gl_PointCoord*2.0-1.0;
        gl_FragColor=vec4(uCyan,strength*max(0.0,1.0-dot(p,p)));
      }`
  }));
  scene.add(dust);
  return dust;
}
