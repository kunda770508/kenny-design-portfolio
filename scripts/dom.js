export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

export function safeUrl(value, { localOnly = false } = {}) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, document.baseURI);
    if (localOnly) return url.origin === location.origin && /^https?:$/.test(url.protocol) ? url.href : null;
    return /^(https?:|mailto:|tel:)$/.test(url.protocol) ? url.href : null;
  } catch { return null; }
}

export function externalLink(label, url, className) {
  const href = safeUrl(url);
  if (!href) return null;
  const link = element('a', className, label);
  link.href = href;
  if (/^https?:/.test(href) && new URL(href).origin !== location.origin) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `${label}（另開分頁）`);
  }
  return link;
}

export function placeholderArt(work, index, ui) {
  const art = element('span', 'placeholder-art');
  art.dataset.tone = String(index % 3);
  art.setAttribute('aria-hidden', 'true');
  art.append(element('span', 'art-number', String(index + 1).padStart(2, '0')),
    element('span', 'art-label', work.placeholder ? ui.placeholder : ui.mediaPending));
  return art;
}

export function coverArt(work, index, ui, { eager = false } = {}) {
  const fallback = placeholderArt(work, index, ui);
  const url = safeUrl(work.cover, { localOnly: true });
  if (!url) return fallback;
  const img = element('img');
  img.alt = work.coverAlt || work.title;
  img.loading = eager ? 'eager' : 'lazy';
  img.decoding = 'async';
  img.src = url;
  img.addEventListener('error', () => img.replaceWith(fallback), { once: true });
  return img;
}
