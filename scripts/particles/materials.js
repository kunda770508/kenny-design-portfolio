const vertex = /* glsl */ `
attribute vec4 aWeb, aTree, aSeed;
attribute vec3 aWebFlow, aRibbon, aTreeFlow, aTreeEnd;
uniform vec4 uWeights;
uniform float uTime, uScatter, uReflection, uPointScale, uAspect, uStrength, uGround;
uniform vec2 uPointer, uVelocity;
varying float vLight, vNode, vDepth, vAlpha;

mat2 turn(float angle) {
  float c = cos(angle), s = sin(angle);
  return mat2(c, s, -s, c);
}

// Transport a flattened cross section around a torus knot. Surface samples
// travel along their own threads, including the moving yellow signals.
vec3 ribbonAt(float t, float width, float skin) {
  float c2 = cos(2.0*t), s2 = sin(2.0*t), c3 = cos(3.0*t), s3 = sin(3.0*t);
  float r = 0.89 + 0.35*c3;
  vec3 centre = vec3(r*c2, r*s2*0.86, 0.55*s3);
  vec3 tangent = normalize(vec3(-1.05*s3*c2-2.0*r*s2,
    (-1.05*s3*s2+2.0*r*c2)*0.86, 1.65*c3));
  vec3 across = normalize(vec3(tangent.y,-tangent.x,0.0));
  vec2 offset = turn(0.5*t + 0.48*s3 + 0.10*sin(uTime*0.43+t)) * vec2(width,skin);
  return centre + across*offset.x + cross(tangent,across)*offset.y;
}

void main() {
  float phase = aSeed.x*6.283185;
  float node = step(0.984,aSeed.w);
  vec3 sphere = position * (1.0 + 0.022*sin(3.0*position.y + uTime));
  sphere.xz = turn(uTime*0.15) * sphere.xz;
  vec3 web = aWeb.xyz + aWebFlow * (0.018+0.022*node)*sin(uTime*1.1+phase);
  web.xz = turn(0.16+0.30*sin(0.16*uTime)) * web.xz;
  web.yz = turn(-0.06+0.035*sin(0.19*uTime)) * web.yz;
  float t = aRibbon.x + uTime*(0.09+0.15*node+0.014*aSeed.z);
  vec3 ribbon = ribbonAt(t, aRibbon.y, aRibbon.z);
  ribbon.xz = turn(0.32+uTime*0.105) * ribbon.xz;
  ribbon.yz = turn(-0.17 + 0.08*sin(uTime*0.24)) * ribbon.yz;
  vec3 tree = aTree.xyz;
  if (node > 0.5) {
    float along = 0.5+0.5*sin(uTime*(0.76+0.58*aSeed.z)+phase);
    tree = mix(mix(aTree.xyz,aTreeFlow,along),mix(aTreeFlow,aTreeEnd,along),along);
    tree.xz += (0.026+0.032*(1.0-along))*vec2(cos(phase),sin(phase));
  } else {
    tree += aTreeFlow * 0.012*sin(1.7*uTime+phase);
  }
  float crown = smoothstep(-0.62,0.9,tree.y);
  tree.x += crown*(0.031*sin(uTime*0.77+tree.y*1.8+tree.z)+0.014*sin(tree.x*4.8+uTime));
  tree.z += crown*0.027*sin(2.7*tree.x+0.64*uTime);
  float pulse = 0.5+0.5*sin(5.2*tree.y-2.0*uTime+tree.z);
  tree.xz = turn(-0.13+uTime*0.085) * tree.xz;

  vec3 p = sphere*uWeights.x + web*uWeights.y + ribbon*uWeights.z + tree*uWeights.w;
  // A seed-dependent vortex gives every trajectory an arc. Both the blended
  // pose and this displacement survive a reversal in the middle of a morph.
  p.xz = turn(uScatter*(1.25*p.y+0.82*(aSeed.y-0.5))) * p.xz;
  vec3 curl = vec3(sin(phase+2.4*p.y), cos(2.9*p.z+phase), sin(3.4*p.x-phase));
  p += uScatter*(0.46*curl + (aSeed.xyz-0.5)*0.43);
  p.y += 0.055 + 0.042*sin(0.85*uTime);

  vec4 view = modelViewMatrix * vec4(p,1.0);
  vec4 clip = projectionMatrix * view;
  vec2 delta = (clip.xy/clip.w-uPointer)*vec2(uAspect,1.0);
  float distanceToPointer = length(delta);
  float influence = 1.0-smoothstep(0.0,0.31,distanceToPointer);
  vec2 away = delta/max(0.013,distanceToPointer);
  p.xy += uStrength*influence*(0.28*away+0.17*uVelocity);
  p.z += uStrength*influence*0.16*sin(phase+distanceToPointer*9.0);

  float height = max(0.0,p.y-uGround);
  if (uReflection > 0.5) {
    p.y = uGround-height*0.19;
    p.x += 0.023*sin(17.0*height+uTime*1.6);
  }
  vDepth = clamp(0.50+0.40*p.z,0.06,1.0);
  float trace = 0.5+0.5*cos(3.0*t-uTime);
  vLight = dot(uWeights,vec4(0.75, aWeb.w*0.84, 0.76+0.39*trace, aTree.w*(0.77+0.33*pulse)));
  vNode = node;
  vAlpha = mix(1.0,0.31*exp(-height*0.83),uReflection);
  vec4 finalView = modelViewMatrix*vec4(p,1.0);
  gl_Position = projectionMatrix*finalView;
  vec2 edge = abs(gl_Position.xy/gl_Position.w);
  vAlpha *= 1.0-uReflection*smoothstep(0.83,0.99,max(edge.x,edge.y));
  gl_PointSize = clamp(uPointScale*(0.65+0.86*aSeed.y+0.8*node)/-finalView.z,1.0,11.0);
}
`;

const fragment = /* glsl */ `
uniform vec3 uCyan, uYellow;
uniform float uGlow, uExposure;
varying float vLight, vNode, vDepth, vAlpha;
void main() {
  vec2 uv = gl_PointCoord*2.0-1.0;
  float r = dot(uv,uv);
  if (r >= 1.0) discard;
  float core = exp(-5.0*r);
  float halo = exp(-2.1*r)*(1.0-r);
  float alpha = (core+0.34*uGlow*halo)*vAlpha*vLight*uExposure*(0.46+0.54*vDepth);
  vec3 colour = mix(uCyan*(0.61+0.39*vDepth),uYellow,vNode);
  gl_FragColor = vec4(colour,min(0.92,alpha*(1.0+0.65*vNode)));
}
`;

export function lightBlend(T) {
  return {
    transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending,
    blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor,
    blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor
  };
}

export function cloudMaterial(T, common, reflection) {
  return new T.ShaderMaterial({
    ...lightBlend(T), uniforms: { ...common, uReflection: {value: reflection ? 1 : 0} },
    vertexShader: vertex, fragmentShader: fragment
  });
}
