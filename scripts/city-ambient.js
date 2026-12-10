export function initCityAmbient(stage, reduced) {
  let visible = false;
  const events = new AbortController();
  const {signal} = events;
  function sync() {
    stage.classList.toggle('city-ambient-running', visible && !document.hidden &&
      !reduced.matches && document.documentElement.dataset.motion !== 'paused');
  }
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const mode = new MutationObserver(sync);
  mode.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  view.observe(stage);
  document.addEventListener('visibilitychange',sync,{signal});
  reduced.addEventListener('change',sync,{signal});
  window.addEventListener('pagehide',event=>{
    if(event.persisted)return;
    view.disconnect();
    mode.disconnect();
    events.abort();
  },{signal});
}
