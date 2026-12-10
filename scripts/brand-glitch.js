export function initBrandGlitch() {
const logoLink = document.querySelector('#S00 .brand');
if (logoLink) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const glitchDuration = 1260;
  let nextGlitch;
  let finishGlitch;

  const stop = () => {
    window.clearTimeout(nextGlitch);
    window.clearTimeout(finishGlitch);
    logoLink.classList.remove('logo-glitch-active');
  };

  const schedule = () => {
    window.clearTimeout(nextGlitch);
    if (reducedMotion.matches || document.hidden) return;
    nextGlitch = window.setTimeout(() => {
      logoLink.classList.remove('logo-glitch-active');
      // Restart the one-shot CSS timeline without polling or touching layout.
      void logoLink.getBoundingClientRect();
      logoLink.classList.add('logo-glitch-active');
      finishGlitch = window.setTimeout(() => logoLink.classList.remove('logo-glitch-active'), glitchDuration);
      schedule();
    }, 4000 + Math.random() * 2000);
  };

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) stop();
    else schedule();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else schedule();
  });
  schedule();
}

}
