import { element, placeholderArt, safeUrl, externalLink } from './dom.js';

export function initModal(works, ui) {
  const dialog = document.querySelector('#M01');
  const lookup = new Map(works.map((work, index) => [work.id, { work, index }]));
  let trigger = null;

  function open(id, opener) {
    const entry = lookup.get(id);
    if (!entry) return;
    const { work, index } = entry;
    trigger = opener;
    const media = dialog.querySelector('.modal-media');
    media.replaceChildren();
    const items = work.media?.length ? work.media : (work.cover ? [{ type: 'image', src: work.cover, alt: work.coverAlt || work.title }] : []);
    for (const item of items) {
      const src = safeUrl(item.src, { localOnly: true });
      if (!src) continue;
      const node = element(item.type === 'video' ? 'video' : 'img');
      if (item.type === 'video') {
        node.controls = true; node.preload = 'metadata'; node.playsInline = true;
        const poster = safeUrl(item.poster, { localOnly: true });
        if (poster) node.poster = poster;
      } else { node.alt = item.alt || work.title; node.loading = 'lazy'; }
      node.src = src;
      node.addEventListener('error', () => node.replaceWith(placeholderArt(work, index, ui)), { once: true });
      media.append(node);
    }
    if (!media.childElementCount) media.append(placeholderArt(work, index, ui));
    dialog.querySelector('.modal-kicker').textContent = work.placeholder ? ui.placeholder : (work.category || ui.pending);
    dialog.querySelector('#modal-title').textContent = work.title;
    dialog.querySelector('.modal-description').textContent = work.description || ui.pending;
    const facts = dialog.querySelector('.modal-facts');
    facts.replaceChildren();
    for (const [label, value] of [[ui.year,work.year],[ui.role,work.role],[ui.tools,work.tools?.join(' / ')]]) {
      const fact = element('div');
      fact.append(element('dt', '', label), element('dd', '', value || ui.pending)); facts.append(fact);
    }
    dialog.querySelector('.modal-tags').replaceChildren(...(work.tags || []).map(tag => element('span', '', tag)));
    const actions = dialog.querySelector('.modal-actions');
    const link = externalLink(`${ui.openSite} ↗`, work.url, 'text-link');
    actions.replaceChildren(link || element('p', 'modal-pending', ui.linkPending));
    dialog.showModal();
    document.body.classList.add('modal-open');
    dialog.scrollTop = 0;
    dialog.querySelector('.modal-close').focus({ preventScroll: true });
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-work-id]');
    if (button) open(button.dataset.workId, button);
  });
  dialog.querySelector('.modal-close').addEventListener('click', () => dialog.close());
  let backdropPointer = false;
  const outside = event => {
    const rect = dialog.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  };
  dialog.addEventListener('pointerdown', event => { backdropPointer = event.target === dialog && outside(event); });
  dialog.addEventListener('click', event => { if (backdropPointer && outside(event)) dialog.close(); backdropPointer = false; });
  dialog.addEventListener('close', () => {
    for (const video of dialog.querySelectorAll('video')) video.pause();
    document.body.classList.remove('modal-open');
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  });
}
