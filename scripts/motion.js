import { initHeroCounters } from './hero-counters.js';
import { initServiceStory } from './service-story.js';
import { initMagneticGrid } from './magnetic-grid.js';
import { initDigitalSignal } from './digital-signal.js';
import { initPortraitTilt } from './portrait-tilt.js';

export function initMotion(aboutCopy) {
  const card = document.querySelector('#S04 .portrait');
  initPortraitTilt(card, aboutCopy.enableTilt);
  const sparks = [...card.querySelectorAll('.profile-sparks path')];
  const reducedSparkMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let sparkTimer;
  let nextSpark = 0;
  let cardVisible = false;
  function scheduleSpark() {
    clearTimeout(sparkTimer);
    if (!cardVisible || document.hidden || reducedSparkMotion.matches || !sparks.length) return;
    sparkTimer = setTimeout(() => {
      const spark = sparks[nextSpark];
      nextSpark = (nextSpark + 1) % sparks.length;
      spark.animate([
        {opacity:0, scale:'.35'},
        {opacity:1, scale:'2.7', offset:.28},
        {opacity:.65, scale:'1.6', offset:.55},
        {opacity:0, scale:'.45'}
      ], {duration:540, easing:'ease-out'});
      scheduleSpark();
    }, 900 + Math.random() * 2100);
  }
  new IntersectionObserver(([entry]) => {
    cardVisible = entry.isIntersecting;
    scheduleSpark();
  }).observe(card);
  reducedSparkMotion.addEventListener('change', scheduleSpark);
  document.addEventListener('visibilitychange', scheduleSpark);
  initMagneticGrid(document.querySelector("#S04"));

  const portrait=document.querySelector('.cyber-portrait');

  const gallery=document.querySelector('.lab-stage');
  const frame=gallery.querySelector('iframe');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');

  let visible=false;
  const stopped=()=>reduced.matches;
  initDigitalSignal(document.querySelector('.signal-field'), reduced);
  initHeroCounters(document.querySelector('.scan-arcs'), reduced);
  function lens(x,y) {
    portrait.style.setProperty('--x', x+'px');
    portrait.style.setProperty('--y', y+'px');
  }
  portrait.addEventListener('pointermove',e=>{
    if (!stopped()) { const r=portrait.getBoundingClientRect(); lens(e.clientX-r.left,e.clientY-r.top); }
  });
  portrait.onclick=()=>portrait.setAttribute('aria-pressed',portrait.getAttribute('aria-pressed')!=='true');
  portrait.onkeydown=e=>{
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if (!dir) return;
    e.preventDefault();
    const x=parseFloat(portrait.style.getPropertyValue('--x'))||portrait.clientWidth*.5;
    const y=parseFloat(portrait.style.getPropertyValue('--y'))||portrait.clientHeight*.33;
    lens(Math.max(0,Math.min(portrait.clientWidth,x+dir[0]*32)),Math.max(0,Math.min(portrait.clientHeight,y+dir[1]*32)));
  };
  const notify=()=>frame.contentWindow.postMessage({channel:'kenny-lab',visible,paused:stopped()},location.origin);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;notify();}).observe(gallery);
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin || e.source!==frame.contentWindow || e.data?.channel!=='kenny-lab') return;
    if(e.data.ready) notify();
    if(typeof e.data.expanded==='boolean'){
      gallery.dataset.expanded=e.data.expanded;
      document.body.classList.toggle('modal-open',e.data.expanded);
      for(const node of [...gallery.parentElement.children,document.querySelector('header')]) if(node!==gallery) node.inert=e.data.expanded;
    }
  });
  function sync() {
    document.documentElement.dataset.motion=stopped()?'paused':'active';

    notify();
  }

  reduced.addEventListener('change',sync);
  sync();
  initTitleSlices(document.querySelector('#hero-title'), reduced);
  const services = document.getElementById('S05');
  const story = initServiceStory(services.querySelector('.service-story'), reduced);
  for (const title of services.querySelectorAll('.service-chapter h3')) {
    initTitleSlices(title, reduced, story?.signal);
  }
  const about = document.querySelector('#S04');
  const marquee = document.querySelector('.about-marquee');
  if (marquee) initMagneticGrid(marquee, undefined, story?.signal, about);
  initMagneticGrid(services, undefined, story?.signal, about);
}

function initTitleSlices(title, reduced, signal) {
  const text=title.textContent;
  const original=document.createElement('span');
  original.textContent=text;
  title.replaceChildren(original);
  const slices=Array.from({length:6},(_,index)=>{
    const slice=document.createElement('span');
    slice.className='glitch-slice';
    slice.setAttribute('aria-hidden','true');
    slice.textContent=text;
    slice.style.clipPath='inset('+index*100/6+'% 0 '+(5-index)*100/6+'% 0)';
    title.append(slice);
    return slice;
  });
  let visible=false, timer;
  function schedule() {
    clearTimeout(timer);
    title.classList.remove('glitch-active');
    if (!visible || reduced.matches || document.hidden) return;
    timer=setTimeout(()=>{
      for (const slice of slices) {
        const distance=(3+Math.random()*12)*(Math.random()<.5?-1:1);
        slice.style.transform='translateX('+distance+'px)';
      }
      title.classList.add('glitch-active');
      timer=setTimeout(schedule,100);
    },1900+Math.random()*3400);
  }
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();});
  observer.observe(title);
  reduced.addEventListener('change',schedule,{signal});
  document.addEventListener('visibilitychange',schedule,{signal});
  signal?.addEventListener('abort',()=>{
    observer.disconnect();
    clearTimeout(timer);
    title.classList.remove('glitch-active');
    title.textContent=text;
  },{once:true});
}
