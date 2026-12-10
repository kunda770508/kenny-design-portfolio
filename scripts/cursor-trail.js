const motion = matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)');
const root = document.documentElement;
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');

if (ctx) {
  canvas.className = 'cursor-trail';
  canvas.setAttribute('aria-hidden', 'true');
  const points = [];
  const limit = 28;
  let tip, frame = 0, settledFrames = 0;
  let width = 0, height = 0, ratio = 0, accent;

  function fit() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (width === innerWidth && height === innerHeight && ratio === dpr) return;
    width = innerWidth;
    height = innerHeight;
    ratio = dpr;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function draw() {
    frame = 0;
    if (!tip) return;
    points.push(tip);
    if (points.length > limit) points.shift();
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = ctx.fillStyle = accent;
    ctx.lineCap = 'round';

    for (let i = 1; i < points.length; i++) {
      const previous = points[i - 1], current = points[i], next = points[i + 1] || current;
      if (previous === current && current === next) continue;
      const weight = i / limit;
      ctx.globalAlpha = weight * weight * .72;
      ctx.lineWidth = .4 + weight * 4;
      ctx.beginPath();
      ctx.moveTo((previous.x + current.x) / 2, (previous.y + current.y) / 2);
      ctx.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 3, 0, 2 * Math.PI);
    ctx.fill();
    if (++settledFrames < limit) frame = requestAnimationFrame(draw);
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    tip = undefined;
    points.length = 0;
    canvas.remove();
    root.classList.remove('cursor-trail-active');
  }

  function move(event) {
    if (event.pointerType !== 'mouse' || !motion.matches || root.dataset.motion === 'paused' ||
        event.target instanceof HTMLIFrameElement) {
      if (tip) reset();
      return;
    }
    const host = event.target.closest('dialog:modal') || document.body;
    if (canvas.parentElement !== host) {
      reset();
      host.append(canvas);
      accent = getComputedStyle(root).getPropertyValue('--edge-yellow').trim() || getComputedStyle(root).color;
      root.classList.add('cursor-trail-active');
    }
    fit();
    tip = {x:event.clientX, y:event.clientY};
    settledFrames = 0;
    if (!frame) frame = requestAnimationFrame(draw);
  }

  document.addEventListener('pointermove', move, {passive:true, capture:true});
  document.addEventListener('pointerover', event => {
    if (event.target instanceof HTMLIFrameElement) reset();
  });
  root.addEventListener('pointerleave', reset);
  document.addEventListener('pointercancel', reset);
  document.addEventListener('close', reset, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  window.addEventListener('blur', reset);
  window.addEventListener('resize', reset);
  window.addEventListener('pagehide', reset);
  motion.addEventListener('change', reset);
  new MutationObserver(reset).observe(root, {attributes:true, attributeFilter:['data-motion']});
}
