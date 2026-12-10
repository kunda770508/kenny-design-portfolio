import { loadLibrary } from './load-library.js';
import { addCityDepth } from './city-depth.js';
import { addIntroReveal } from './city-intro.js';

export async function initCityDayNight(pan, stage, intro) {
  const night = stage.querySelector('.city-night');
  const dusk = stage.querySelector('.city-dusk');
  if (!night || !dusk) return;
  try {
    const [gsap, ScrollTrigger] = await Promise.all([
      loadLibrary('../assets/services/vendor/gsap-3.13.0.min.js', 'gsap'),
      loadLibrary('../assets/services/vendor/ScrollTrigger-3.13.0.min.js', 'ScrollTrigger'),
      dusk.decode(), night.decode()
    ]);
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add({
      motion:'(prefers-reduced-motion: no-preference)',
      compact:'(max-width: 700px)',
      all:'(min-width: 0px)'
    }, ({conditions})=>{
      if(!conditions.motion){
        stage.classList.add('city-static-night');
        return ()=>stage.classList.remove('city-static-night');
      }
      const progress = {night:0,fog:0};
      const timeline = gsap.timeline({
        defaults:{ease:'none'},
        scrollTrigger:{trigger:pan,start:'top top',end:'bottom bottom',scrub:true,invalidateOnRefresh:true},
        onUpdate(){
          stage.style.setProperty('--city-night-mix',progress.night);
          stage.style.setProperty('--city-night-tint',progress.night * .28);
          stage.style.setProperty('--neon-gain',.16 + .84 * progress.night);
          stage.style.setProperty('--fog-gain',progress.fog);
        }
      });
      timeline.to(progress,{night:.39,fog:.92,duration:.25,ease:'sine.inOut'},.15)
        .to(progress,{night:1,fog:.46,duration:.30,ease:'sine.inOut'},.40)
        .to(progress,{fog:.26,duration:.30},.70);
      const removeDepth = addCityDepth(timeline,stage.querySelector('.contact-city-plate'),conditions.compact);
      return ()=>{
        removeDepth();
        stage.style.removeProperty('--city-night-mix');
        stage.style.removeProperty('--city-night-tint');
        stage.style.removeProperty('--neon-gain');
        stage.style.removeProperty('--fog-gain');
      };
    });
    const root = document.documentElement;
    const ready = new MutationObserver(enableReveal);
    function enableReveal() {
      if (root.dataset.ready !== 'true') return;
      ready.disconnect();
      media.add('(prefers-reduced-motion: no-preference)', () => {
        const restoreIntro = addIntroReveal(gsap, intro);
        const title = stage.querySelector('#contact-footer-title');
        const restoreTitle = addIntroReveal(gsap, title, {
          trigger:pan, start:'top top', scrub:true,
          end:()=>'+=' + Math.min(stage.clientHeight * .6, Math.max(1, pan.offsetHeight - stage.offsetHeight))
        });
        return () => { restoreTitle(); restoreIntro(); };
      });
    }
    ready.observe(root,{attributes:true,attributeFilter:['data-ready']});
    enableReveal();
    window.addEventListener('pagehide',event=>{
      if(event.persisted) return;
      ready.disconnect();
      media.revert();
    });
  } catch {
    // If the night image or animation library fails, the dusk image stays visible.
  }
}
