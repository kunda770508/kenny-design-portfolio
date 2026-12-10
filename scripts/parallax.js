// S01 V2: every frame is a pure function of native scroll progress, never time.
export function initParallax(hero, ui) {
  const section = document.querySelector('#S01');
  if (section.dataset.heroController === 'v2') return;
  section.dataset.heroController = 'v2';
  const scene = section.querySelector('.hero-scene');
  const editionStage = section.querySelector('.edition-stage');
  const composite = section.querySelector('[data-hero-composite]');
  const hint = section.querySelector('.hero-scroll');
  const copy = section.querySelector('.hero-copy');
  const button = document.querySelector('.motion-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 600px)');
  const tablet = matchMedia('(max-width: 1024px)');
  const stack = section.querySelector('.hero-layer-stack');
  const layout = hero.layoutData;
  const portrait = matchMedia('(max-width: 1024px) and (orientation: portrait)');
  const shortLandscape = matchMedia('(max-height: 600px) and (orientation: landscape)');
  const compact = matchMedia(`(max-width: ${layout?.breakpoint_mobile || 767}px)`);
  const layerNodes = new Map([...stack.querySelectorAll('[data-layer]')].map(node => [node.dataset.layer, node]));
  const layers = (layout?.layers || []).map(config => ({ config, node: layerNodes.get(config.id) })).filter(layer => layer.node);
  let stage = null;
  let paused = false;
  let visible = true;
  let frame = 0;
  let metrics = null;
  let progress = 0;
  let inside = false;
  let frozenProgress = 0;
  try { paused = sessionStorage.getItem('kenny-motion-paused') === 'true'; } catch { /* Optional persistence. */ }

  const clamp = value => Math.max(0, Math.min(1, value));
  const phase = (value, start, end) => clamp((value - start) / Math.max(.001, end - start));
  const mix = (start, end, p) => start + (end - start) * p;
  const mode = () => phone.matches ? 'mobile' : tablet.matches ? 'tablet' : 'desktop';

  function syncControl() {
    const stopped = paused || reduced.matches;
    button.disabled = reduced.matches;
    button.setAttribute('aria-pressed', String(stopped));
    const label = reduced.matches ? ui.reducedMotion : stopped ? ui.resume : ui.pause;
    button.setAttribute('aria-label', label);
    button.title = label;
    button.querySelector('span').textContent = stopped ? '▷' : 'Ⅱ';
    document.documentElement.dataset.motion = stopped ? 'paused' : 'active';
  }

  function apply(node, motion, p) {
    if (!motion) return;
    const { start = {}, end = {} } = motion;
    const scale = mix(start.scale ?? 1, end.scale ?? 1, p);
    const x = mix(start.xVW ?? 0, end.xVW ?? 0, p);
    const y = mix(start.yPX ?? 0, end.yPX ?? 0, p);
    node.style.transform = `translate3d(${x}vw,${y}px,0) scale(${scale})`;
    node.style.setProperty('--hero-origin', motion.origin || '70% 55%');
    node.style.opacity = motion.fade ? String(1 - phase(p, motion.fade[0], motion.fade[1])) : '1';
  }

  function measureStage() {
    if (!layout) return;
    const width = scene.offsetWidth;
    const height = scene.offsetHeight;
    const mobileLayout = (compact.matches || portrait.matches) && height >= width;
    const [designWidth, designHeight] = mobileLayout ? layout.mobile_stage : layout.desktop_stage;
    const headerHeight = shortLandscape.matches ? document.querySelector('#S00').offsetHeight : 0;
    const scale = shortLandscape.matches
      ? Math.min(width / designWidth, Math.max(1, height - headerHeight) / designHeight)
      : Math.max(width / designWidth, height / designHeight);
    stage = { width: designWidth * scale, height: designHeight * scale };
    const framing = hero.layered.framing[mobileLayout ? 'mobile' : 'desktop'];
    Object.assign(stack.style, {
      width: `${stage.width}px`, height: `${stage.height}px`,
      left: `${(width - stage.width) * (shortLandscape.matches ? .5 : framing.x)}px`,
      top: `${shortLandscape.matches ? headerHeight : (height - stage.height) * framing.y}px`
    });
    section.dataset.heroArtboard = mobileLayout ? 'mobile' : 'desktop';
    for (const { config, node } of layers) {
      const rect = config[mobileLayout ? 'mobile' : 'desktop'];
      node.hidden = !rect;
      if (!rect) continue;
      const [x, y, w, h] = rect;
      Object.assign(node.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`,
        filter: config.blur_px_at_2560 ? `blur(${config.blur_px_at_2560 * stage.width / 2560}px)` : 'none' });
    }
  }

  function applyLayers(p, device) {
    if (!stage) return;
    const amplitude = hero.layered.amplitude[device];
    for (const { config, node } of layers) {
      if (node.hidden) continue;
      const motion = config.motion;
      const x = (motion.dx || 0) * p * amplitude * stage.width;
      const y = (motion.dy || 0) * p * amplitude * stage.height;
      const scale = mix(1, motion.scale ?? 1, p * amplitude);
      node.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale}) rotate(${config.rotate || 0}deg)`;
      const fade = motion.fade_start === undefined ? 1 : 1 - phase(p, motion.fade_start, motion.fade_end);
      node.style.opacity = String((config.opacity ?? 1) * fade);
    }
  }

  function update() {
    frame = 0;
    if (!metrics) return;
    const offset = scrollY - metrics.top;
    inside = offset >= 0 && offset <= metrics.distance;
    progress = reduced.matches ? 0 : clamp(offset / metrics.distance);
    const p = reduced.matches ? 0 : paused ? frozenProgress : progress;
    section.style.setProperty('--hero-p', p.toFixed(4));
    const device = mode();
    const compositeMotion = hero.motion.composite[device];
    apply(composite, compositeMotion, p);
    applyLayers(p, device);
    const transition = hero.transition[device];
    scene.style.opacity = String(mix(1, transition.opacityEnd, phase(p, transition.start, 1)));
    const hintOpacity = reduced.matches ? 1 : 1 - phase(progress, 0, .18);
    hint.style.opacity = String(hintOpacity);
    hint.style.visibility = hintOpacity <= .01 ? 'hidden' : 'visible';
    hint.inert = hintOpacity <= .01;
    const copyOpacity = reduced.matches || portrait.matches ? 1 : 1 - phase(p, .14, .58);
    copy.style.opacity = String(copyOpacity);
    copy.style.visibility = copyOpacity <= .01 ? 'hidden' : 'visible';
    copy.inert = copyOpacity <= .01;
    section.dataset.heroProgress = progress.toFixed(4);
  }

  function schedule() {
    if (visible && !frame) frame = requestAnimationFrame(update);
  }

  function measure(preserve = false) {
    const keep = preserve && inside && metrics && document.documentElement.dataset.ready === 'true';
    const oldProgress = progress;
    const panel = section.querySelector('.hero-sticky');
    const panelHeight = panel.offsetHeight;
    measureStage();
    metrics = { top: section.getBoundingClientRect().top + scrollY + (portrait.matches ? scene.offsetTop : 0),
      distance: portrait.matches ? Math.max(1, scene.offsetHeight * .8) : phone.matches ? Math.max(1, panelHeight * .8) : Math.max(1, section.offsetHeight - panelHeight) };
    if (editionStage) {
      const header = document.querySelector('#S00').offsetHeight;
      const pinned = getComputedStyle(panel).position === 'sticky';
      const origin = portrait.matches ? editionStage : section;
      metrics.top = scrollY + origin.getBoundingClientRect().top - header;
      metrics.distance = Math.max(1, pinned ? section.offsetHeight - panelHeight : editionStage.offsetHeight * .8);
    }
    if (keep && !reduced.matches) window.scrollTo({ top: metrics.top + oldProgress * metrics.distance, behavior: 'instant' });
    update();
  }

  button.addEventListener('click', () => {
    if (reduced.matches) return;
    frozenProgress = progress;
    paused = !paused;
    try { sessionStorage.setItem('kenny-motion-paused', String(paused)); } catch { /* Optional persistence. */ }
    syncControl(); update();
  });
  reduced.addEventListener('change', () => { syncControl(); measure(); });
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', () => measure(true), { passive: true });
  new ResizeObserver(() => measure()).observe(section);
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    update();
  }, { rootMargin: '100px 0px' }).observe(section);
  syncControl(); measure();
}
