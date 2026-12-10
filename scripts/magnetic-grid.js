export function initMagneticGrid(section, onDraw, signal, continuation) {
  const canvas = document.createElement('canvas');
  canvas.className = 'magnetic-grid';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  section.prepend(canvas);

  const style = getComputedStyle(section);
  const accent = style.getPropertyValue('--edge-yellow').trim();
  const neutral = style.color;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let dots = [], pointer = null, frame = 0, visible = false;

  function draw() {
    frame = 0;
    if (!visible || document.hidden) return;
    ctx.clearRect(0, 0, section.clientWidth, section.clientHeight);
    let moving = false;
    for (const dot of dots) {
      const dx = pointer ? dot.x - pointer.x : 0;
      const dy = pointer ? dot.y - pointer.y : 0;
      const distance = Math.hypot(dx, dy);
      const force = pointer ? Math.max(0, 1 - distance / 116) ** 2 : 0;
      const reach = 38 * force / (distance || 1);
      const targetX = distance ? dx * reach : force * 38;
      const targetY = dy * reach;
      dot.vx = (dot.vx + (targetX - dot.ox) * .16) * .77;
      dot.vy = (dot.vy + (targetY - dot.oy) * .16) * .77;
      dot.ox += dot.vx;
      dot.oy += dot.vy;
      if (Math.abs(dot.ox-targetX)+Math.abs(dot.oy-targetY)+Math.abs(dot.vx)+Math.abs(dot.vy) > .035) moving = true;
      const intensity = Math.min(1, Math.hypot(dot.ox,dot.oy) / 38);
      ctx.fillStyle = intensity > .045 ? accent : neutral;
      ctx.globalAlpha = .19 + .65 * intensity;
      ctx.beginPath();
      ctx.arc(dot.x+dot.ox, dot.y+dot.oy, 1+2*intensity, 0, 2*Math.PI);
      ctx.fill();
    }
    onDraw?.();
    if (moving) requestDraw();
  }
  function requestDraw() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function reset() {
    const w = section.clientWidth, h = section.clientHeight;
    const scale = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(w*scale);
    canvas.height = Math.round(h*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    dots = [];
    pointer = null;
    const offset = continuation
      ? Math.round(section.getBoundingClientRect().top - continuation.getBoundingClientRect().top)
      : 0;
    const firstRow = ((12 - offset) % 24 + 24) % 24;
    for (let y=firstRow;y<h;y+=24) for (let x=12;x<w;x+=24) {
      dots.push({x,y,ox:0,oy:0,vx:0,vy:0});
    }
    requestDraw();
  }
  section.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType === 'touch') return;
    const rect = section.getBoundingClientRect();
    pointer = {x:event.clientX-rect.left, y:event.clientY-rect.top};
    requestDraw();
  }, {passive:true, signal});
  section.addEventListener('pointerleave', () => {pointer=null; requestDraw();}, {signal});
  const sizes = new ResizeObserver(reset);
  sizes.observe(section);
  if (continuation) sizes.observe(continuation);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) pointer = null;
    requestDraw();
  });
  observer.observe(section);
  reduced.addEventListener('change', reset, {signal});
  document.addEventListener('visibilitychange', requestDraw, {signal});
  signal?.addEventListener('abort', () => {
    sizes.disconnect();
    observer.disconnect();
    cancelAnimationFrame(frame);
    canvas.remove();
  }, {once:true});
  return canvas;
}
