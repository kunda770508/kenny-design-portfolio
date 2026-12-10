import { makeParticleAttributes } from './particles/shapes.js';
import { ParticleMorph } from './particles/morph.js';
import { cloudMaterial } from './particles/materials.js';
import { addEnvironment } from './particles/environment.js';
import { createInteraction } from './particles/interaction.js';

function qualityLevels(preview) {
  const mobile = innerWidth <= 700 || (matchMedia('(pointer: coarse)').matches && innerHeight < 530);
  const tablet = !mobile && innerWidth <= 1100;
  if (mobile) return [3200, 4800, 6400];
  if (tablet) return preview ? [5500, 7000, 8000] : [6500, 9500, 13000];
  return preview ? [8000] : [15000, 20000, 28000];
}

export function createServiceCloud(host, T, reduced, preview) {
  const canvas = document.createElement('canvas');
  canvas.className = 'service-cloud';
  const options = { alpha:true, antialias:false, depth:false, stencil:false, premultipliedAlpha:true };
  const context = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
  if (!context) return null;
  const renderer = new T.WebGLRenderer({canvas, context, ...options});
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(38, 1, .1, 25);
  const mobileProjection = host.classList.contains("service-projection-mobile");
  const css = getComputedStyle(host);
  const morph = new ParticleMorph();
  const uniforms = {
    uTime:{value:0}, uWeights:{value:morph.weights}, uScatter:{value:0},
    uCyan:{value:new T.Color(css.getPropertyValue('--edge-blue').trim())},
    uYellow:{value:new T.Color(css.getPropertyValue('--edge-yellow').trim())},
    uGround:{value:-1.21}, uAspect:{value:1}, uPointScale:{value:1},
    uPointer:{value:new T.Vector2()}, uVelocity:{value:new T.Vector2()}, uStrength:{value:0},
    uGlow:{value:1}, uExposure:{value:1}
  };

  const geometry = new T.BufferGeometry();
  const mirrorGeometry = new T.BufferGeometry();
  const sculpture = new T.Points(geometry,cloudMaterial(T,uniforms,false));
  const reflection = new T.Points(mirrorGeometry,cloudMaterial(T,uniforms,true));
  sculpture.frustumCulled = reflection.frustumCulled = false;
  sculpture.renderOrder = 3;
  reflection.renderOrder = 2;
  scene.add(sculpture,reflection);
  const dust = addEnvironment(T,scene,uniforms);
  const events = new AbortController();
  const pointer = createInteraction(host,uniforms,events.signal);
  let levels = [], tier = 0, capacity = 0;
  let width=0, height=0, elapsed=0, lastStamp=null, sampleTime=0, samples=0;
  let shape=0, frame=0, visible=false, lost=false, disposed=false;
  host.append(canvas);

  function applyQuality() {
    const count = levels[tier];
    const compact = innerWidth <= 700;
    const dpr = Math.min(devicePixelRatio || 1, compact ? 1.35 : 1.65, tier === 0 && !preview ? 1.15 : 1.65);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width,height,false);
    geometry.setDrawRange(0,count);
    mirrorGeometry.setDrawRange(0,Math.round(count*(compact ? .26 : .45)));
    dust.geometry.setDrawRange(0,compact ? 70 : 180);
    uniforms.uGlow.value = tier === 0 && !preview ? .65 : 1;
    const worldScale = Math.min(width,height)/490;
    uniforms.uPointScale.value = dpr*Math.max(.70,worldScale)*15.3;
    uniforms.uExposure.value = Math.min(1.45, 1.02*Math.sqrt(15000/count));
  }

  function resize() {
    width=host.clientWidth; height=host.clientHeight;
    if (!width || !height) return;
    const next=qualityLevels(preview);
    if (next.at(-1) !== levels.at(-1)) {
      levels=next;
      tier=Math.floor(levels.length/2);
      sampleTime=samples=0;
    }
    // On resize grow only if crossing into a larger device tier. The seeded
    // catalogue has the same prefix at each size, preserving every active ID.
    if (levels.at(-1) > capacity) {
      if (capacity) { geometry.dispose(); mirrorGeometry.dispose(); }
      capacity=levels.at(-1);
      for (const [name, attribute] of Object.entries(makeParticleAttributes(capacity))) {
        const buffer=new T.BufferAttribute(attribute.array,attribute.size);
        geometry.setAttribute(name,buffer);
        mirrorGeometry.setAttribute(name,buffer);
      }
    }
    camera.aspect=width/height;
    const distance=Math.max(1.72,1.77/(camera.aspect * (mobileProjection ? 1.5 : 1)))/Math.tan(camera.fov*Math.PI/360);
    camera.position.set(0,distance*.17-.20,distance);
    camera.lookAt(0,-.20,0);
    camera.updateProjectionMatrix();
    uniforms.uAspect.value=camera.aspect;
    applyQuality();
    requestFrame();
  }

  function tune(seconds) {
    if (levels.length === 1 || seconds <= 0) return;
    sampleTime+=seconds;
    samples++;
    if (sampleTime < 2.5 || samples < 20) return;
    const interval=sampleTime/samples;
    const next=interval > .024 ? Math.max(0,tier-1)
      : interval < .0185 ? Math.min(levels.length-1,tier+1) : tier;
    sampleTime=samples=0;
    if (next !== tier) { tier=next; applyQuality(); }
  }

  function requestFrame() {
    if (!frame && visible && !document.hidden && !disposed && !lost && width && height) {
      frame=requestAnimationFrame(draw);
    }
  }

  function draw(stamp) {
    frame=0;
    if (!visible || document.hidden || lost || disposed) return;
    const seconds=lastStamp === null ? 0 : (stamp-lastStamp)/1000;
    lastStamp=stamp;
    if (reduced.matches) {
      morph.select(shape+1,elapsed,true);
      uniforms.uStrength.value=0;
    } else {
      elapsed+=seconds;
      if (elapsed >= .30) morph.select(shape+1,elapsed);
      morph.update(elapsed);
      pointer.update(seconds);
      tune(seconds);
    }
    uniforms.uTime.value=elapsed;
    uniforms.uScatter.value=morph.scatter;
    renderer.render(scene,camera);
    host.classList.add('cloud-ready');
    if (!reduced.matches) requestFrame();
  }

  function suspend() {
    cancelAnimationFrame(frame);
    frame=0; lastStamp=null; samples=sampleTime=0;
    pointer.reset();
    uniforms.uStrength.value=0;
  }
  function setVisible(value) {
    if (value && !visible && mobileProjection && !reduced.matches) {
      elapsed = 0;
      morph.select(0,elapsed,true);
    }
    visible=value;
    if (visible && !document.hidden) requestFrame();
    else suspend();
  }
  const signal=events.signal;
  reduced.addEventListener('change',()=>{suspend();requestFrame();},{signal});
  document.addEventListener('visibilitychange',()=>setVisible(visible),{signal});
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    lost=true;
    host.classList.remove('cloud-ready');
    suspend();
  },{signal});
  canvas.addEventListener('webglcontextrestored',()=>{
    lost=false;
    resize();
    requestFrame();
  },{signal});
  const sizes=new ResizeObserver(resize);
  sizes.observe(host);
  resize();

  return {
    setVisible,
    select(index) {
      shape=index;
      if (elapsed >= .30 || reduced.matches) morph.select(shape+1,elapsed,reduced.matches);
      requestFrame();
    },
    dispose() {
      disposed=true;
      suspend();
      sizes.disconnect();
      events.abort();
      scene.traverse(object=>{object.geometry?.dispose(); object.material?.dispose();});
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      host.classList.remove('cloud-ready');
    }
  };
}
