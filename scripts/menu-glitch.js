import { loadLibrary } from './load-library.js';

export function initMenuGlitch(toggle) {
  const icon = toggle.querySelector('.menu-icon');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  let gsap, jitter, timer;
  loadLibrary('../assets/services/vendor/gsap-3.13.0.min.js', 'gsap')
    .then(library => { gsap = library; })
    .catch(() => {});

  function reset() {
    clearTimeout(timer);
    jitter?.kill();
    icon.style.removeProperty('transform');
    delete toggle.dataset.glitch;
  }

  function play(state) {
    reset();
    if (reduced.matches) return;
    // Restart the CSS slices even when two pointer entries occur in one burst.
    void icon.offsetWidth;
    toggle.dataset.glitch = state;
    const token = state === 'hover' ? '--cyber-hover-duration' : '--cyber-toggle-duration';
    const duration = parseFloat(getComputedStyle(toggle).getPropertyValue(token));
    jitter = gsap?.to(icon, {
      keyframes: [
        { x: 1.5, duration: duration * .17 / 1000 },
        { x: -1, duration: duration * .16 / 1000 },
        { x: 0, duration: duration * .29 / 1000 }
      ],
      ease:'steps(1)'
    });
    timer = setTimeout(reset, duration);
  }

  toggle.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && hover.matches && toggle.getAttribute('aria-expanded') === 'false') {
      play('hover');
    }
  });
  toggle.addEventListener('pointerleave', () => {
    if (toggle.dataset.glitch === 'hover') reset();
  });
  reduced.addEventListener('change', reset);
  return play;
}
