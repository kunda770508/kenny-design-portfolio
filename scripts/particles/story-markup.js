const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;');

// Also used by the static build so the chapters and first sculpture are
// available while JavaScript loads or when WebGL is unavailable.
export function serviceStoryMarkup(services) {
  const items=services.items;
  const links=items.map(({number,title,sculpture,image},i)=>
    `<a href="#service-${escape(number)}" aria-label="${escape(number)} ${escape(title)}" data-sculpture="${escape(sculpture)}" data-image="${escape(image)}"${i===0?' aria-current="step"':''}>${escape(number)}</a>`
  ).join('');
  const chapters=items.map(({number,title,label,description,tags,image})=>
    `<article class="service-chapter" id="service-${escape(number)}">
      <div class="service-projection service-projection-mobile" aria-hidden="true"><img src="${escape(image)}" alt="" decoding="async" loading="lazy"></div>
      <div class="chapter-copy">
      <h3>${escape(title)}</h3><p class="chapter-label">${escape(label)}</p>
      <p>${escape(description)}</p><p class="chapter-tags">${escape(tags)}</p>
    </div></article>`
  ).join('');
  return `<div class="service-visual">
    <div class="service-projection" aria-hidden="true"><img src="${escape(items[0].image)}" alt="" decoding="async" loading="lazy"></div>
    <div class="service-legend"><span class="sculpture-name">${escape(items[0].sculpture)}</span>
      <nav class="sculpture-steps" aria-labelledby="services-title">${links}</nav>
    </div>
  </div><div class="service-chapters">${chapters}</div>`;
}
