export function createInteraction(host, uniforms, signal) {
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  let x=0, y=0, dx=0, dy=0, active=false, previous=0;
  const reset = () => { active=false; previous=0; dx=0; dy=0; };
  host.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !fine.matches) return;
    const rect=host.getBoundingClientRect();
    const nextX=2*(event.clientX-rect.left)/rect.width-1;
    const nextY=1-2*(event.clientY-rect.top)/rect.height;
    if (active) {
      const seconds=Math.max(.012,(event.timeStamp-previous)/1000);
      dx=Math.max(-1,Math.min(1,(nextX-x)*.17/seconds));
      dy=Math.max(-1,Math.min(1,(nextY-y)*.17/seconds));
    } else {
      uniforms.uPointer.value.set(nextX,nextY);
    }
    x=nextX; y=nextY; active=true; previous=event.timeStamp;
  }, {signal, passive:true});
  host.addEventListener('pointerleave',reset,{signal});
  host.addEventListener('pointercancel',reset,{signal});
  return {
    reset,
    update(seconds) {
      const follow=1-Math.exp(-17*seconds), settle=1-Math.exp(-8*seconds);
      const pointer=uniforms.uPointer.value, velocity=uniforms.uVelocity.value;
      pointer.x+=(x-pointer.x)*follow;
      pointer.y+=(y-pointer.y)*follow;
      velocity.x+=(dx-velocity.x)*follow;
      velocity.y+=(dy-velocity.y)*follow;
      dx*=1-settle; dy*=1-settle;
      uniforms.uStrength.value+=((active ? 1 : 0)-uniforms.uStrength.value)*settle;
    }
  };
}
