import { loadLibrary } from './load-library.js';

const rail = 'M600 34 H811 L817 37 H889 L906 20 H1002 L1016 34 H1180';
const half = `<path class="transition-rail" pathLength="100" d="${rail}"/>
  <path class="transition-loop" pathLength="100" d="${rail}"/>
  <path class="transition-detail" d="M830 30v-6m9 6v-6m9 6v-6m9 6v-6m9 6v-6 M1180 23h10V12 M1165 42l-5 6m-3-6-5 6m-3-6-5 6"/>
  <circle class="transition-node transition-detail" cx="1016" cy="34" r="2"/>
  <circle class="transition-detail" cx="1007" cy="34" r="1"/>`;

export async function initSectionTransition(host, variant = 'hud') {
  if (!host || host.classList.contains('has-section-transition')) return;
  const layer = document.createElement('div');
  layer.className = 'section-transition';
  layer.dataset.variant = variant;
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = '<i class="transition-blend"></i><i class="transition-halo"></i>';
  if (variant === 'hud') layer.insertAdjacentHTML('beforeend', `
    <i class="transition-core"></i>
    <svg viewBox="0 0 1200 68" preserveAspectRatio="none" focusable="false">
      <g>${half}</g><g transform="translate(1200) scale(-1 1)">${half}</g>
      <g class="transition-particles">
        <circle cx="577" cy="30" r="1.2"/><circle cx="617" cy="41" r="1"/>
        <circle cx="555" cy="40" r=".9"/><circle cx="639" cy="27" r=".8"/>
      </g>
    </svg>`);
  host.classList.add('has-section-transition');
  if (variant === 'hud') {
    const boundary = document.createElement('div');
    boundary.className = 'transition-boundary';
    boundary.setAttribute('aria-hidden', 'true');
    host.before(boundary);
    boundary.append(layer);
    const view = new IntersectionObserver(([entry]) => {
      layer.classList.toggle('transition-visible', entry.isIntersecting);
    });
    view.observe(layer);
    addEventListener('pagehide', event => {
      if (!event.persisted) view.disconnect();
    });
  } else {
    host.prepend(layer);
  }
  try {
    const gsap = await loadLibrary('../assets/services/vendor/gsap-3.13.0.min.js', 'gsap');
    const ScrollTrigger = await loadLibrary('../assets/services/vendor/ScrollTrigger-3.13.0.min.js', 'ScrollTrigger');
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      if (variant !== 'hud') {
        gsap.fromTo(layer.querySelector('.transition-blend'), {opacity:.68}, {opacity:1, ease:'none',
          scrollTrigger:{
            trigger:layer, start:'top bottom', end:'bottom 43%',
            scrub:Number(getComputedStyle(layer).getPropertyValue('--transition-scrub')) || .9
          }
        });
      }

    });
    addEventListener('pagehide', event => {if (!event.persisted) media.revert();}, {once:true});
  } catch {
    // The static divider is also the reduced-motion and load-failure version.
  }
}


export async function initCityEntrance() {
  const pan = document.querySelector('.contact-pan');
  if (!pan) return;
  try {
    const [gsap, ScrollTrigger] = await Promise.all([
      loadLibrary('../assets/services/vendor/gsap-3.13.0.min.js', 'gsap'),
      loadLibrary('../assets/services/vendor/ScrollTrigger-3.13.0.min.js', 'ScrollTrigger')
    ]);
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(pan, {'--particle-drift':'-12px'}, {'--particle-drift':'26px',ease:'none',scrollTrigger:{
        trigger:pan,start:'top bottom',end:'top top',scrub:1
      }});
    });
    addEventListener('pagehide', event => {if (!event.persisted) media.revert();}, {once:true});
  } catch {
    // The city entrance keeps its static decorative particles.
  }
}
