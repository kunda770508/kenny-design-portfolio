import { serviceStoryMarkup } from './particles/story-markup.js';
import { element, coverArt, safeUrl, externalLink } from './dom.js';

export async function loadContent() {
  const [siteResponse, worksResponse] = await Promise.all([
    fetch('data/site.json'), fetch('data/works.json')
  ]);
  if (!siteResponse.ok || !worksResponse.ok) throw new Error('Content request failed');
  const [site, source] = await Promise.all([siteResponse.json(), worksResponse.json()]);
  if (!site.hero || !site.ui || !Array.isArray(source.items) || !Array.isArray(source.placeholders)) throw new Error('Invalid content structure');
  const works = (source.items.length ? source.items : source.placeholders).slice().sort((a, b) => a.order - b.order);
  // Study images are available only in the local design proofs and carry their own captions.
  if (document.documentElement.dataset.edition && !source.items.length) {
    for (const work of works) {
      if (!work.placeholder || !work.layoutStudy) continue;
      work.cover = work.layoutStudy.src;
      work.coverAlt = work.layoutStudy.alt;
      work.subtitle = work.layoutStudy.caption;
      work.category = site.directions.ui.workStudy;
    }
    site.ui.placeholder = site.directions.ui.workStudy;
  }
  const ids = new Set();
  for (const work of works) {
    if (!work.id || ids.has(work.id)) throw new Error('Work IDs must be unique');
    ids.add(work.id);
  }
  // The supplied layout stays the single source of layer coordinates and depth.
  if (!document.documentElement.dataset.design && site.hero.mode === 'layered') {
    try {
      const url = safeUrl(site.hero.layout, { localOnly: true });
      if (!url) throw new Error('Invalid Hero layout URL');
      const response = await fetch(url);
      if (!response.ok) throw new Error('Hero layout request failed');
      const layout = await response.json();
      const validBox = box => Array.isArray(box) && box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0;
      if (!layout.layers?.length || !layout.layers.every(layer => validBox(layer.desktop) && (!layer.mobile || validBox(layer.mobile))) ||
          ![layout.desktop_stage, layout.mobile_stage].every(size => Array.isArray(size) && size.length === 2 && size.every(value => Number.isFinite(value) && value > 0))) {
        throw new Error('Invalid Hero layout structure');
      }
      site.hero.layoutData = layout;
      site.hero.layoutBase = new URL('.', url).href;
    } catch (error) {
      console.warn('Hero layout unavailable; composite reference restored.', error);
    }
  }
  return { site, works, galleryWorks: works.filter(work => work.featured) };
}

export function renderContent(site, works) {
  for (const node of document.querySelectorAll('[data-copy]')) {
    const value = node.dataset.copy.split('.').reduce((object, key) => object?.[key], site);
    if (typeof value === 'string') node.textContent = value;
  }
  if (!document.documentElement.dataset.edition) document.title = `${site.brand.name} — 個人作品集`;
  if (!document.documentElement.dataset.design) renderHero(site.hero);
  if (document.querySelector('.work-list')) renderWorks(works, site.ui);
  renderAbout(site.about);
  renderServices(site.services);
  if (document.querySelector('.tool-list')) renderTools(site.tools);
  if (document.querySelector('.contact-actions')) renderContact(site.contact);
}

function renderHero(hero) {
  const section = document.querySelector('#S01');
  const stack = section.querySelector('.hero-layer-stack');
  const reference = section.querySelector('[data-hero-image]');
  const source = section.querySelector('[data-hero-mobile]');
  reference.src = safeUrl(hero.composite.src, { localOnly: true });
  reference.alt = hero.composite.alt;
  source.srcset = safeUrl(hero.composite.mobileSrc, { localOnly: true });
  reference.style.setProperty('--hero-image-position', hero.composite.position);
  section.dataset.heroMode = 'composite-reference';
  stack.replaceChildren();
  if (hero.mode !== 'layered' || !hero.layoutData) return;
  const images = [];
  for (const layer of hero.layoutData.layers) {
    const image = element('img', 'hero-layer');
    image.dataset.layer = layer.id;
    image.alt = '';
    image.decoding = 'async';
    image.draggable = false;
    image.style.zIndex = String(layer.z);
    const url = safeUrl(new URL(layer.web, hero.layoutBase).href, { localOnly: true });
    if (!url) return;
    image.src = url;
    stack.append(image);
    images.push(image);
  }
  // Never reveal partially loaded layers or a blank canvas. No-JS keeps the picture.
  Promise.all(images.map(image => image.decode())).then(() => {
    section.dataset.heroMode = 'layered';
  }).catch(error => {
    section.dataset.heroMode = 'composite-reference';
    console.warn('Hero image unavailable; composite reference restored.', error);
  });
}

function renderWorks(works, ui) {
  const list = document.querySelector('.work-list');
  works.forEach((work, index) => {
    const button = element('button', 'work-row');
    button.type = 'button';
    button.dataset.workId = work.id;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', `${work.subtitle || work.title}，${ui.detail}`);
    const thumb = element('span', 'work-thumbnail');
    thumb.append(coverArt(work, index, ui));
    const info = element('span', 'work-info');
    info.append(element('span', 'work-title', work.title), element('span', 'work-subtitle', work.subtitle));
    const arrow = element('span', 'work-arrow', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(element('span', 'work-number', String(index + 1).padStart(2, '0')), thumb, info,
      element('span', 'work-category', work.category || ui.pending), arrow);
    list.append(button);
  });
}

function renderAbout(about) {
  const portrait = document.querySelector('.portrait-content');
  const imageUrl = safeUrl(about.portrait, { localOnly: true });
  const monogram = element('span', 'portrait-monogram', about.portraitMonogram);
  monogram.setAttribute('aria-hidden', 'true');
  if (imageUrl) {
    const image = element('img');
    image.src = imageUrl;
    image.alt = about.portraitAlt;
    image.loading = 'lazy';
    image.addEventListener('error', () => {
      image.replaceWith(monogram);
    }, { once: true });
    portrait.append(image);
  } else portrait.append(monogram);
  for (const paragraph of about.paragraphs) document.querySelector('.about-paragraphs').append(element('p', '', paragraph));
}

function renderServices(services) {
  const story = document.querySelector('.service-story');
  if (story) {
    // Keep live JSON edits in sync with the pre-rendered, no-script edition.
    story.innerHTML = serviceStoryMarkup(services);
    return;
  }
  const grid = document.querySelector('.service-grid');
  for (const service of services.items) {
    const article = element('article', 'service-item');
    article.append(element('span', 'service-number', service.number), element('h3', '', service.title),
      element('p', '', service.description), element('p', 'service-tags', service.tags));
    grid.append(article);
  }
}

function renderTools(tools) {
  const list = document.querySelector('.tool-list');
  for (const tool of tools.items) {
    const item = element('div', 'tool-item');
    const term = element('dt');
    term.append(element('span', 'eyebrow', tool.label), element('span', 'tool-title', tool.title));
    const definition = element('dd');
    definition.append(element('span', 'tool-names', tool.tools), element('p', '', tool.description));
    item.append(term, definition);
    list.append(item);
  }
}

function renderContact(contact) {
  const actions = document.querySelector('.contact-actions');
  const links = contact.links.map(link => externalLink(`${link.label} ↗`, link.url, 'contact-button')).filter(Boolean);
  if (links.length) actions.append(...links);
  else {
    const pending = element('span', 'contact-button', contact.pendingLabel);
    pending.setAttribute('aria-disabled', 'true');
    actions.append(pending);
  }
}
