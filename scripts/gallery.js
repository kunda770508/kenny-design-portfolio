import { element, coverArt } from './dom.js';

export function initGallery(works, ui) {
  const section = document.querySelector('#S02');
  const panel = section.querySelector('.gallery-sticky');
  const stage = section.querySelector('.gallery-stage');
  const previous = section.querySelector('[data-gallery-prev]');
  const next = section.querySelector('[data-gallery-next]');
  const current = section.querySelector('[data-gallery-current]');
  const total = section.querySelector('[data-gallery-total]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 600px)');
  const edition = document.documentElement.dataset.edition;
  const portrait = matchMedia('(max-width: 1024px) and (orientation: portrait)');
  const last = Math.max(0, works.length - 1);
  let active = 0;
  let position = 0;
  let stepDistance = 1;
  let entryDistance = 0;
  let scrollEnabled = false;
  let gap = 1;
  let pendingFrame = 0;
  let measured = false;
  let inside = false;
  let gesture = null;
  let suppressClick = false;

  const cards = works.map((work, index) => {
    const card = element('button', 'gallery-card');
    card.type = 'button';
    card.dataset.workId = work.id;
    card.setAttribute('aria-haspopup', 'dialog');
    card.setAttribute('aria-label', `${work.subtitle || work.title}，${ui.detail}`);
    const frame = element('span', 'gallery-frame');
    const art = element('span', 'gallery-art');
    art.append(coverArt(work, index, ui, { eager: !edition && index < 2 }));
    frame.append(art);
    const caption = element('span', 'gallery-caption');
    const arrow = element('span', '', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    caption.append(element('strong', '', work.title), arrow);
    card.append(frame, caption, element('span', 'gallery-category', work.category || ui.pending));
    card.addEventListener('click', event => {
      if (index !== active) { event.preventDefault(); event.stopPropagation(); select(index); }
    });
    stage.append(card);
    return card;
  });

  const clamp = value => Math.max(0, Math.min(last, value));
  const sectionTop = () => scrollY + section.getBoundingClientRect().top;

  // Fractional positions follow scroll/finger distance directly, without a timer.
  function render(value) {
    position = clamp(value);
    const selected = Math.round(position);
    cards.forEach((card, index) => {
      const offset = index - position;
      const distance = Math.abs(offset);
      const limited = Math.max(-3, Math.min(3, offset));
      const x = limited * gap;
      let y = Math.pow(Math.abs(limited), 1.55) * (mobile.matches ? 27 : 42);
      let rotation = limited * (mobile.matches ? 8 : 9);
      let scale = 1 - Math.min(distance, 2) * .1;
      if (!edition) { y *= -.75; rotation *= -.65; }
      if (edition === 'overprint') { y = 0; rotation = 0; scale = 1; }
      if (edition === 'contour') { y = limited * (mobile.matches ? -18 : -34); rotation = 0; }
      card.style.transform = `translate3d(calc(-50% + ${x}px),calc(-50% + ${y}px),0) rotate(${rotation}deg) scale(${scale})`;
      card.style.opacity = String(distance <= 1 ? 1 - distance * .28 : Math.max(0, 2 - distance) * .72);
      card.style.zIndex = String(10 - Math.min(8, Math.round(distance * 2)));
      card.style.pointerEvents = distance > 1.25 ? 'none' : '';
      card.inert = distance > 1.25;
      card.setAttribute('aria-hidden', String(distance > 1.25));
      card.setAttribute('aria-current', String(index === selected));
      card.tabIndex = index === selected ? 0 : -1;
    });
    active = selected;
    const label = works.length ? String(active + 1).padStart(2, '0') : '00';
    if (current.textContent !== label) current.textContent = label;
    previous.disabled = !works.length || position <= .001;
    next.disabled = !works.length || position >= last - .001;
    section.style.setProperty('--gallery-progress', String(last ? position / last : 1));
    section.dataset.galleryPosition = position.toFixed(3);
  }

  function update() {
    pendingFrame = 0;
    const rect = section.getBoundingClientRect();
    inside = rect.top <= 1 && rect.bottom >= panel.offsetHeight - 1;
    if (gesture?.dragging || !scrollEnabled) return;
    render((scrollY - sectionTop() - entryDistance) / stepDistance);
  }

  function schedule() { if (!pendingFrame) pendingFrame = requestAnimationFrame(update); }

  function measure() {
    // Keep the pre-resize state: S01 changes height before this handler runs.
    const wasPinned = measured && inside;
    const savedPosition = position;
    scrollEnabled = works.length > 1 && !reduced.matches && document.documentElement.dataset.motion !== 'paused' && !(edition && portrait.matches);
    const height = panel.offsetHeight;
    entryDistance = height * .12;
    stepDistance = Math.max(mobile.matches ? 300 : 540, height * (mobile.matches ? .62 : .8));
    const travel = scrollEnabled ? entryDistance + last * stepDistance + height * .24 : 0;
    section.style.setProperty('--gallery-scroll-distance', `${travel}px`);
    section.dataset.galleryMode = scrollEnabled ? 'scroll' : 'manual';
    gap = (cards[0]?.offsetWidth || 280) * (mobile.matches ? .98 : 1.25);
    if (wasPinned) {
      window.scrollTo({ top: sectionTop() + (scrollEnabled ? entryDistance + savedPosition * stepDistance : 0), behavior: 'instant' });
    }
    if (scrollEnabled) update();
    else render(savedPosition);
    measured = true;
  }

  // Buttons, keyboard and horizontal drags share the same scroll position.
  function select(index) {
    const value = clamp(index);
    if (scrollEnabled) {
      window.scrollTo({ top: sectionTop() + (value === 0 ? 0 : entryDistance + value * stepDistance), behavior: 'instant' });
    }
    render(value);
  }

  previous.addEventListener('click', () => {
    select(Math.ceil(position) - 1);
    if (previous.disabled && !next.disabled) next.focus({ preventScroll: true });
  });
  next.addEventListener('click', () => {
    select(Math.floor(position) + 1);
    if (next.disabled && !previous.disabled) previous.focus({ preventScroll: true });
  });
  stage.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      select(event.key === 'ArrowRight' ? Math.floor(position) + 1 : Math.ceil(position) - 1);
      cards[active]?.focus({ preventScroll: true });
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault(); select(event.key === 'Home' ? 0 : last); cards[active]?.focus({ preventScroll: true });
    }
  });
  stage.addEventListener('click', event => {
    if (suppressClick) { event.preventDefault(); event.stopPropagation(); suppressClick = false; }
  }, true);
  stage.addEventListener('pointerdown', event => {
    suppressClick = false;
    if (event.isPrimary && event.button === 0) gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, position, dragging: false };
  });
  stage.addEventListener('pointermove', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.dragging && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      gesture.dragging = true;
      stage.classList.add('is-dragging');
      stage.setPointerCapture(event.pointerId);
    }
    if (gesture.dragging) render(gesture.position - dx / gap);
  });
  stage.addEventListener('pointerup', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const finished = gesture;
    gesture = null;
    stage.classList.remove('is-dragging');
    if (!finished.dragging) return;
    suppressClick = true;
    const dx = event.clientX - finished.x;
    let destination = Math.round(position);
    if (destination === Math.round(finished.position) && Math.abs(dx) > 40) destination += dx < 0 ? 1 : -1;
    select(destination);
  });
  stage.addEventListener('pointercancel', () => { gesture = null; stage.classList.remove('is-dragging'); if (scrollEnabled) schedule(); else render(active); });
  stage.addEventListener('dragstart', event => event.preventDefault());

  total.textContent = String(works.length).padStart(2, '0');
  if (!works.length) stage.append(element('p', 'gallery-empty', ui.mediaPending));
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', measure, { passive: true });
  reduced.addEventListener('change', measure);
  new MutationObserver(measure).observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  measure();
}
