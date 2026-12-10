export function addIntroReveal(gsap, intro, scroll = null) {
  const text = intro.textContent;
  const segments = scroll
    ? text.match(/\s+|\p{Script=Han}|[\p{Script=Latin}\p{M}\d]+(?:[’'][\p{Script=Latin}\p{M}\d]+)*|./gu)
    : typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter('zh-Hant', {granularity:'word'}).segment(text)].map(item => item.segment)
    : text.match(/\s+|[\x21-\x7e]+|./gu);
  const words = [];
  const content = document.createDocumentFragment();
  for (const segment of segments) {
    if (!segment.trim()) {
      content.append(segment);
      continue;
    }
    const word = document.createElement('span');
    word.className = 'intro-word';
    word.textContent = segment;
    content.append(word);
    words.push(word);
  }
  intro.replaceChildren(content);
  intro.classList.add('reveal-active');
  gsap.to(words, {
    '--word-light':'100%', ease:'none', duration:.2, stagger:{amount:.8},
    scrollTrigger:scroll ?? {trigger:intro,start:'top 94%',end:'bottom 55%',scrub:true}
  });
  return () => {
    intro.classList.remove('reveal-active');
    intro.textContent = text;
  };
}
