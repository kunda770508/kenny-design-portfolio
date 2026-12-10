
(() => {
  const footer = document.querySelector('.kj-footer');
  const svg = footer.querySelector('.kj-frame');
  const outlines = svg.querySelectorAll('[data-outline]');
  const status = svg.querySelector('.kj-status');
  function draw() {
    const {width:w,height:h} = footer.getBoundingClientRect();
    if (!w || !h) return;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const right = w-2, bottom = h-2;
    const d = `M 36 2 H ${Math.round(w*.20)} l 7 5 H ${right-16} L ${right} 23 V ${bottom-25} L ${right-25} ${bottom} H ${Math.round(w*.78)} l -8 -7 H ${Math.round(w*.29)} l -8 7 H 17 L 2 ${bottom-15} V 35 Z`;
    outlines.forEach(path => path.setAttribute('d',d));
    status.setAttribute('transform',`translate(${w-75} 4)`);
  }
  draw();
  if ('ResizeObserver' in window) new ResizeObserver(draw).observe(footer);
  else window.addEventListener('resize',draw);
})();
