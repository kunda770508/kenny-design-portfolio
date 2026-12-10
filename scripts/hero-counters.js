import { loadLibrary } from './load-library.js';

export function initHeroCounters(arcs, reduced) {
  const counters = [...arcs.querySelectorAll('text[data-copy^="hero.arcValues."]')]
    .map(node => {
      const label = node.textContent;
      const match = /^(\d+)(\+?)$/.exec(label);
      if (!match) return null;
      const [, digits, suffix] = match;
      const target = Number(digits);
      const format = new Intl.NumberFormat(undefined, {
        minimumIntegerDigits: digits.startsWith('0') ? digits.length : 1
      });
      return { node, label, target, suffix, format, value: 0 };
    })
    .filter(Boolean);
  if (!counters.length) return;

  const compact = matchMedia('(max-width:640px)');
  let visible = false;
  let timeline, loading;
  const canPlay = () => visible && !document.hidden && !reduced.matches && !compact.matches;

  function render(counter) {
    const value = Math.min(counter.target, Math.floor(counter.value));
    const text = counter.format.format(value) + (value === counter.target ? counter.suffix : '');
    if (counter.node.textContent !== text) counter.node.textContent = text;
  }

  function sync() {
    if (!canPlay()) {
      timeline?.pause();
      if (reduced.matches || compact.matches) {
        timeline?.invalidate().pause(0);
        for (const {node, label} of counters) node.textContent = label;
      }
      return;
    }
    if (timeline) {
      timeline.play();
      return;
    }
    loading ??= loadLibrary('../assets/services/vendor/gsap-3.13.0.min.js', 'gsap')
      .then(gsap => {
        timeline = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 3.2 });
        counters.forEach((counter, index) => {
          const start = index * .14;
          timeline.set(counter, { value: 0, onComplete: () => render(counter) }, start);
          timeline.to(counter, {
            value: counter.target,
            duration: 1.25,
            ease: 'power3.out',
            onUpdate: () => render(counter)
          }, start + .12);
        });
        sync();
      })
      .catch(() => { loading = undefined; });
  }

  const minimumVisible = .15;
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= minimumVisible;
    sync();
  }, { threshold: minimumVisible }).observe(arcs);
  reduced.addEventListener('change', sync);
  compact.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
}
