import { initMagneticGrid } from './magnetic-grid.js';
import { initMenuGlitch } from './menu-glitch.js';

const publicAnchors = {home:'S01',work:'S02',about:'S04',services:'S05',contact:'S08'};

export function sectionFromHash(hash) {
  const name = hash.slice(1);
  const id = document.documentElement.dataset.design === 'motion' && Object.hasOwn(publicAnchors,name)
    ? publicAnchors[name] : name;
  return document.getElementById(id);
}

const initializedHeaders = new WeakSet();

export function initNavigation() {
  const header = document.querySelector('#S00');
  if (!header || initializedHeaders.has(header)) return;
  initializedHeaders.add(header);
  const update = () => header.classList.toggle('is-scrolled', scrollY > 40);
  addEventListener('scroll', update, { passive: true });
  update();
  document.addEventListener('click', event => {
    const anchor = event.target.closest('a[href^="#"]');
    if (!anchor || (document.documentElement.dataset.design !== 'motion' && !anchor.hash.startsWith('#S')) ||
        event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = sectionFromHash(anchor.hash);
    if (!target) return;
    // V2 entrance links keep native fragments, history and keyboard navigation.
    if ((document.documentElement.dataset.design !== 'motion' && anchor.closest('.hero-v2-navigation')) ||
        (anchor.closest('.hero-actions') && anchor.hash.startsWith('#S')) || anchor.classList.contains('hero-scroll')) return;
    if (document.documentElement.dataset.edition && target.id !== 'S00' && !anchor.classList.contains('skip-link')) return;
    event.preventDefault();
    history.pushState(null, '', anchor.hash);
    scrollToSection(target);
    if (anchor.classList.contains('skip-link')) { target.tabIndex = -1; target.focus({ preventScroll: true }); }
  });
  const nav = header.querySelector('.main-nav');
  const navLinks = [...nav.querySelectorAll('a')];
  const toggle = header.querySelector('.menu-toggle');
  if (toggle && document.documentElement.dataset.design === 'motion') {
    const compact = matchMedia('(max-width:1032px), (max-width:1400px) and (any-pointer:coarse), (max-width:1400px) and (max-aspect-ratio:25/16)');
    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    let menuGrid;
    const playGlitch = initMenuGlitch(toggle);
    function positionReveal() {
      const rect = toggle.getBoundingClientRect();
      nav.style.setProperty('--menu-x', rect.left + rect.width / 2 + 'px');
      nav.style.setProperty('--menu-y', rect.top + rect.height / 2 + 'px');
    }
    window.addEventListener('resize', () => { if (isOpen()) positionReveal(); });
    function setOpen(value, restoreFocus = false) {
      const wasOpen = isOpen();
      const open = value && compact.matches;
      toggle.setAttribute('aria-expanded', String(open));
      nav.inert = compact.matches && !open;
      if (open) {
        menuGrid ??= initMagneticGrid(nav);
        positionReveal();
      } else if (restoreFocus) toggle.focus();
      if (compact.matches && open !== wasOpen) playGlitch(open ? 'open' : 'close');
    }
    navLinks.forEach((link, index) => link.style.setProperty('--menu-index', index));
    toggle.addEventListener('click', () => setOpen(!isOpen()));
    nav.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!isOpen() || !link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      setOpen(false, true);
    });
    document.addEventListener('keydown', event => {
      if (!isOpen()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false, true);
      }
      if (event.key !== 'Tab') return;
      const last = navLinks.at(-1);
      if (event.shiftKey && document.activeElement === toggle) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        toggle.focus();
      }
    });
    compact.addEventListener('change', () => setOpen(false));
    window.addEventListener('pageshow', event => { if (event.persisted) setOpen(false); });
    setOpen(false);
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const link of navLinks) {
        if (sectionFromHash(link.hash) === entry.target) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
  }, { rootMargin: '-20% 0px -60% 0px' });
  document.querySelectorAll('main > section, footer.contact-footer').forEach(section => observer.observe(section));
}

export function scrollToSection(target, instant = false) {
  if (target.id === 'S00') { window.scrollTo({top: 0, behavior: 'instant'}); return; }
  const fullScreen = target.id === 'S02' || (target.id === 'S01' && !document.documentElement.dataset.edition);
  const offset = fullScreen ? 0 : document.querySelector('#S00').offsetHeight;
  const stopped = document.documentElement.dataset.motion === 'paused';
  window.scrollTo({ top: Math.max(0, scrollY + target.getBoundingClientRect().top - offset), behavior: instant || stopped ? 'instant' : 'smooth' });
}
