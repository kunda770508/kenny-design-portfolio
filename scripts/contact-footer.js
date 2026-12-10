import { initCityDayNight } from './city-day-night.js';
import { initCityAmbient } from './city-ambient.js';
import { initMagneticGrid } from './magnetic-grid.js';

// Both the city and the reading highlight are indexed by native scroll position.
const footer = document.querySelector('.contact-footer');
const pan = footer.querySelector('.contact-pan');
const stage = footer.querySelector('.contact-window');
initMagneticGrid(stage);
initMagneticGrid(footer.querySelector('.contact-letter'));
let cityVisible = false;
function updateCityPlayback() {
  stage.classList.toggle('city-in-view', cityVisible && !document.hidden);
  scheduleGlitch();
}
new IntersectionObserver(([entry]) => {
  cityVisible = entry.isIntersecting;
  updateCityPlayback();
}).observe(stage);
document.addEventListener('visibilitychange', updateCityPlayback);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
initCityDayNight(pan, stage, footer.querySelector('.contact-intro'));
initCityAmbient(stage, reduced);

// Local city light response and the same brief glitch used by the header.
const brand = stage.querySelector('.contact-brand');
const response = document.createElement('div');
response.className = 'city-response';
response.setAttribute('aria-hidden', 'true');
stage.append(response);
let pointerFrame = 0, pointerX = 0, pointerY = 0;
stage.addEventListener('pointermove', event => {
  if (reduced.matches || event.pointerType === 'touch') return;
  const rect = stage.getBoundingClientRect();
  pointerX = event.clientX - rect.left;
  pointerY = event.clientY - rect.top;
  if (!pointerFrame) pointerFrame = requestAnimationFrame(() => {
    pointerFrame = 0;
    stage.style.setProperty('--city-x', pointerX + 'px');
    stage.style.setProperty('--city-y', pointerY + 'px');
    stage.classList.add('city-pointer');
  });
});
stage.addEventListener('pointerleave', () => stage.classList.remove('city-pointer'));
let glitchTimer, glitchEnd;
function glitch() {
  if (reduced.matches || document.hidden || !cityVisible || !brand) return;
  brand.classList.remove('logo-glitch-active');
  void getComputedStyle(brand.querySelector('.red')).animationName;
  brand.classList.add('logo-glitch-active');
  clearTimeout(glitchEnd);
  glitchEnd = setTimeout(() => brand.classList.remove('logo-glitch-active'), 1260);
}
function scheduleGlitch() {
  clearTimeout(glitchTimer);
  clearTimeout(glitchEnd);
  brand?.classList.remove('logo-glitch-active');
  if (!cityVisible || document.hidden || reduced.matches) return;
  glitch();
  scheduleNext();
}
function scheduleNext() {
  clearTimeout(glitchTimer);
  if (cityVisible && !document.hidden && !reduced.matches)
    glitchTimer = setTimeout(() => {glitch(); scheduleNext();}, 4000 + Math.random()*2000);
}
brand?.addEventListener('pointerenter', glitch);
brand?.addEventListener('pointerdown', glitch);
reduced.addEventListener('change', scheduleGlitch);
