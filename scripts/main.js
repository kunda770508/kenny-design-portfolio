import { loadContent, renderContent } from './content.js';
import { initParallax } from './parallax.js';
import { initGallery } from './gallery.js';
import { initModal } from './modal.js';
import { initNavigation, scrollToSection, sectionFromHash } from './navigation.js';
import { initCityEntrance } from './section-transitions.js';
import { initBrandGlitch } from './brand-glitch.js';

initBrandGlitch();
initNavigation();

try {
  const { site, works, galleryWorks } = await loadContent();
  renderContent(site, works);
  if (document.documentElement.dataset.design === 'motion') {
    const { initMotion } = await import('./motion.js');
    initMotion(site.about);
    initCityEntrance();
    const marquee = document.querySelector('.about-marquee');
    if (marquee) {
      const visibility = new IntersectionObserver(([entry]) => {
        marquee.classList.toggle('is-visible', entry.isIntersecting);
      });
      visibility.observe(marquee);
      addEventListener('pagehide', event => {
        if (!event.persisted) visibility.disconnect();
      });
    }

  } else {
    initParallax(site.hero, site.ui);
    initGallery(galleryWorks, site.ui);
  }
  initModal(works, site.ui);
  document.documentElement.dataset.ready = 'true';
  // Honor deep links once JSON-backed layout has reached its final size.
  const proofAnchor = document.documentElement.dataset.edition && ['#treatment', '#career'].includes(location.hash);
  function restoreAnchor() {
    const section = sectionFromHash(location.hash);
    if (section) scrollToSection(section, true);
  }
  if (/^#S0[1-8]$/.test(location.hash) || proofAnchor || document.documentElement.dataset.design === 'motion') {
    requestAnimationFrame(restoreAnchor);
  }
  if (document.documentElement.dataset.design === 'motion') {
    addEventListener('popstate', restoreAnchor);
  }
} catch (error) {
  console.error('Portfolio initialization failed:', error);
  const notice = document.querySelector('.load-error');
  notice.textContent = '網站資料載入失敗。請使用本機預覽網址開啟，並確認 data/site.json 與 data/works.json 格式正確。';
  notice.hidden = false;
}
