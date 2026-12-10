import { loadLibrary } from './load-library.js';

const previewMode = new URLSearchParams(location.search).get('preview') === 'particles';
export function initServiceStory(story, reduced) {
  if (!story) return;
  const visual=story.querySelector('.service-visual');
  const projection=visual.querySelector('.service-projection');
  const still=projection.querySelector('img');
  const caption=visual.querySelector('.sculpture-name');
  const links=[...visual.querySelectorAll('.sculpture-steps a')];
  const column=story.querySelector('.service-chapters');
  const chapters=[...column.children];
  const mobileProjections=chapters.map(chapter=>chapter.querySelector('.service-projection-mobile'));
  const mobileClouds=new Map();
  const mobileVisible=new Set();
  const mobile=matchMedia('(max-width:700px)');
  const events=new AbortController();
  const {signal}=events;
  const triggers=[];
  const cityPan=document.querySelector('#S08 .contact-pan');
  let active=-1, cloud=null, visible=false, loading=false, usingTriggers=false;
  let timer=0, scrollFrame=0, connectTimer=0;
  if (previewMode) story.dataset.preview='';

  function select(index) {
    if (active === index) return;
    active=index;
    const link=links[index];
    if (still.getAttribute('src') !== link.dataset.image) still.src=link.dataset.image;
    caption.textContent=link.dataset.sculpture;
    links.forEach((item,i)=>{
      if (i === index) item.setAttribute('aria-current','step');
      else item.removeAttribute('aria-current');
      if (previewMode) chapters[i].hidden=i!==index;
    });
    cloud?.select(index);
  }

  function schedulePreview() {
    clearTimeout(timer);
    if (!previewMode || !cloud || !visible || document.hidden || reduced.matches) return;
    timer=setTimeout(()=>{
      select((active+1)%chapters.length);
      schedulePreview();
    },6300);
  }

  function fromScroll() {
    const line=innerHeight*.55;
    let index=0;
    for (let i=1;i<chapters.length;i++) {
      if (chapters[i].getBoundingClientRect().top > line) break;
      index=i;
    }
    select(index);
  }

  function layout() {
    scrollFrame=0;
    if (!previewMode && !mobile.matches && !usingTriggers) fromScroll();
  }
  function queueLayout() {
    if (!scrollFrame && visible && !previewMode && !mobile.matches && !usingTriggers) {
      scrollFrame=requestAnimationFrame(layout);
    }
  }

  async function connectScroll() {
    if (previewMode) return;
    try {
      const gsap=await loadLibrary('../assets/services/vendor/gsap-3.13.0.min.js','gsap');
      if (signal.aborted) return;
      const ScrollTrigger=await loadLibrary('../assets/services/vendor/ScrollTrigger-3.13.0.min.js','ScrollTrigger');
      if (signal.aborted) return;
      gsap.registerPlugin(ScrollTrigger);
      // Refresh measures at scrollY=0. Flush the site's smooth-scroll style
      // before that temporary jump, including when landing directly at #S05.
      const root=document.documentElement;
      const priorBehavior=root.style.scrollBehavior;
      let restoreFrame=0;
      const beginMeasure=()=>{
        root.style.scrollBehavior='auto';
        void getComputedStyle(root).scrollBehavior;
      };
      const endMeasure=()=>{
        cancelAnimationFrame(restoreFrame);
        restoreFrame=requestAnimationFrame(()=>{
          root.style.scrollBehavior=priorBehavior;
          fromScroll();
        });
      };
      ScrollTrigger.addEventListener('refreshInit',beginMeasure);
      ScrollTrigger.addEventListener('refresh',endMeasure);
      signal.addEventListener('abort',()=>{
        ScrollTrigger.removeEventListener('refreshInit',beginMeasure);
        ScrollTrigger.removeEventListener('refresh',endMeasure);
        cancelAnimationFrame(restoreFrame);
        root.style.scrollBehavior=priorBehavior;
      },{once:true});
      for (const [index,chapter] of chapters.entries()) {
        triggers.push(ScrollTrigger.create({
          trigger:chapter, start:'top 55%', end:'bottom 55%',
          onToggle:self=>{if(self.isActive) select(index);}
        }));
      }
      usingTriggers=true;
      ScrollTrigger.refresh();
      fromScroll();
    } catch {
      // The native threshold calculation also handles offline or blocked scripts.
      if (!signal.aborted) fromScroll();
    }
  }

  let sceneDependencies;
  function loadScene() {
    return sceneDependencies ??= Promise.all([
      loadLibrary('../jack/public/vendor/three-r128.min.js','THREE'),
      import('./service-cloud.js')
    ]);
  }
  async function connectScene() {
    if (loading) return;
    loading=true;
    try {
      const [T, module]=await loadScene();
      if (signal.aborted) return;
      cloud=module.createServiceCloud(projection,T,reduced,previewMode);
      cloud?.select(active);
      cloud?.setVisible(visible);
      schedulePreview();
    } catch {
      // The matched transparent still and the chapter controls are already live.
      projection.classList.remove('cloud-ready');
    }
  }

  // ScrollTrigger measures by temporarily moving the page. Wait for native
  // anchor scrolling to settle before its first refresh.
  function scheduleScrollConnection() {
    clearTimeout(connectTimer);
    connectTimer=setTimeout(()=>{
      window.removeEventListener('scroll',scheduleScrollConnection);
      connectScroll();
    },160);
  }
  const approaching=new IntersectionObserver(entries=>{
    if (!entries.some(entry=>entry.isIntersecting)) return;
    approaching.disconnect();
    window.addEventListener('scroll',scheduleScrollConnection,{passive:true,signal});
    scheduleScrollConnection();
  },{rootMargin:'160px 0px'});
  approaching.observe(visual);
  if (cityPan) approaching.observe(cityPan);
  const viewport=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if (visible) connectScene();
    cloud?.setVisible(visible);
    schedulePreview();
    layout();
  });
  viewport.observe(projection);
  const mobileViewport=new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      if (isIntersecting && mobile.matches) mobileVisible.add(target);
      else mobileVisible.delete(target);
      if (mobileClouds.has(target)) {
        mobileClouds.get(target)?.setVisible(mobileVisible.has(target));
      } else if (mobileVisible.has(target)) {
        mobileClouds.set(target,null);
        loadScene().then(([T,module])=>{
          if (signal.aborted) return;
          const animation=module.createServiceCloud(target,T,reduced,false);
          mobileClouds.set(target,animation);
          animation?.select(mobileProjections.indexOf(target));
          animation?.setVisible(mobileVisible.has(target));
        }).catch(()=>target.classList.remove('cloud-ready'));
      }
    }
  });
  if (!previewMode) mobileProjections.forEach(node=>mobileViewport.observe(node));
  const sizes=new ResizeObserver(queueLayout);
  sizes.observe(visual);
  sizes.observe(column);
  links.forEach((link,index)=>link.addEventListener('click',event=>{
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!previewMode) {
      const rect=chapters[index].getBoundingClientRect();
      const offset=mobile.matches
        ? (document.querySelector('#S00')?.offsetHeight || 0) + 8
        : (innerHeight-rect.height)/2;
      window.scrollTo({top:scrollY+rect.top-offset,behavior:'instant'});
    }
    select(index);
    schedulePreview();
    queueLayout();
  },{signal}));
  addEventListener('scroll',queueLayout,{passive:true,signal});
  addEventListener('resize',queueLayout,{passive:true,signal});
  reduced.addEventListener('change',schedulePreview,{signal});
  document.addEventListener('visibilitychange',schedulePreview,{signal});
  select(0);
  layout();

  function dispose() {
    events.abort();
    clearTimeout(timer);
    clearTimeout(connectTimer);
    cancelAnimationFrame(scrollFrame);
    approaching.disconnect(); viewport.disconnect(); sizes.disconnect(); removal.disconnect();
    triggers.forEach(trigger=>trigger.kill());
    cloud?.dispose();
    mobileViewport.disconnect();
    mobileClouds.forEach(animation=>animation?.dispose());
  }
  const removal=new MutationObserver(()=>{if (!story.isConnected) dispose();});
  for (let parent=story.parentNode;parent;parent=parent.parentNode) removal.observe(parent,{childList:true});
  addEventListener('pagehide',event=>{if (!event.persisted) dispose();},{signal});
  return {signal,dispose};
}
