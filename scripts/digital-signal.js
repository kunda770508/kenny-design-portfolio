// Masks are [left, top, width, height] percentages of the full hero.
const settings = {
  image: 'assets/hero/cyberpunk_bg01.webp',
  texture: 'assets/hero/signal-grain.webp',
  grainTile: 540, grainOpacity: .57, matrixOffset: 14,
  splitPx: 7, scanMs: 1800,
  masks: {
    flash: [[0,0,100,100]],
    slices: [[0,61.5,31,10.5],[70,30,30,8]],
    large: [[0,0,70,45],[70,0,30,13],[60,45,10,55]],
    corners: [[0,45,52,55],[70,13,30,87]],
    upper: [[0,0,70,45],[70,0,30,13],[60,45,10,55]],
    thin: [[0,63,31,5],[70,31,30,4]],
    ghost: [[0,0,100,100]]
  },
  // Duration, block mask, slice mask, ghost mask, image opacity, horizontal split multiplier.
  frames: [
    [100], [100,'flash',null,null,.10], [100], [100], [100],
    [2000], [100,null,'slices',null,.82], [100,'large',null,null,.78,.6],
    [100,null,'slices',null,.82], [100], [100,'corners',null,null,.63,1],
    [2000], [100,'corners',null,null,.92,1], [100,'upper',null,null,.76,-.7],
    [200,null,'thin',null,.74], [200,null,'thin','ghost',.67,.65],
    [100,null,null,'ghost',.13,-.4]
  ]
};

export function initDigitalSignal(field, reduced) {
  const portrait = field.nextElementSibling;
  const total = settings.frames.reduce((sum,frame)=>sum+frame[0],0);
  const tracks = [];
  field.style.setProperty('--signal-image','url("'+new URL(settings.image,document.baseURI).href+'")');
  field.style.setProperty('--grain-image','url("'+new URL(settings.texture,document.baseURI).href+'")');
  field.style.setProperty('--grain-size',settings.grainTile+'px');
  field.style.setProperty('--grain-opacity',settings.grainOpacity);


  function layer(className) {
    const node=document.createElement('span');
    node.className=className;
    field.append(node);
    return node;
  }
  function track(node, properties) {
    let elapsed=0;
    const keys=settings.frames.map((frame,i)=>{
      const offset=elapsed/total;
      elapsed+=frame[0];
      return {...properties(frame,i),offset,easing:'steps(1,end)'};
    });
    const animation=node.animate([...keys,{...keys[0],offset:1}],{duration:total,iterations:Infinity});
    animation.pause();
    tracks.push(animation);
  }
  // Every slot covers the whole hero. Only its aperture changes between frames.
  for (const [column,type] of [[1,'block'],[2,'slice'],[3,'ghost']]) {
    const slots=Math.max(...settings.frames.map(f=>settings.masks[f[column]]?.length || 0));
    for(let slot=0;slot<slots;slot++){
      const aperture=layer('signal-aperture '+type);
      track(aperture,frame=>{
        const rect=settings.masks[frame[column]]?.[slot];
        if(!rect) return {opacity:0,clipPath:'inset(0 0 100% 0)'};
        const [x,y,w,h]=rect;
        return {opacity:frame[4]*(type==='ghost'?.42:1),
          clipPath:'inset('+y+'% '+(100-x-w)+'% '+(100-y-h)+'% '+x+'%)'};
      });
      if(type==='slice' || type==='ghost' || slot===0){
        for(const channel of ['red','cyan']){
          const echo=document.createElement('i');
          echo.className='signal-channel '+channel;
          aperture.append(echo);
          track(echo,frame=>({opacity:frame[5]? .67:0,
            transform:'translateX('+((frame[5]||0)*settings.splitPx*(channel==='red'?1:-1))+'px)'}));
        }
      }
    }
  }
  const matrix=layer('signal-matrix');
  track(matrix,(_,i)=>({opacity:i===3||i===4?.8:0,
    transform:'translateX('+(i===3?settings.matrixOffset:-settings.matrixOffset/2)+'px)'}));

  let visible=false, scan=null, prepared=false, finished=false;
  function stopScan(){
    finished=true;
    scan?.cancel();
    scan=null;
    portrait.classList.remove('intro-scan');
  }
  function sync(){
    const active=visible && !document.hidden && !reduced.matches;
    for(const animation of tracks){
      if(active) animation.play();
      else {animation.pause();if(reduced.matches)animation.currentTime=0;}
    }
    if(reduced.matches) stopScan();
    if(!active){scan?.pause();return;}
    if(prepared && !finished){
      if(!scan){
        portrait.classList.add('intro-scan');
        scan=portrait.animate([{'--intro-y':'-260px'},{'--intro-y':'calc(100% + 260px)'}],
          {duration:settings.scanMs,easing:'linear'});
        scan.onfinish=stopScan;
      }
      scan.play();
    }
  }
  const augmented=new Image();
  augmented.src='assets/hero/foreground-augmented-skin-balanced.webp';
  augmented.decode().then(()=>{prepared=true;sync();}).catch(stopScan);
  for(const event of ['pointerdown','pointermove','keydown','focus']){
    portrait.addEventListener(event,stopScan,{once:true});
  }
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(field);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
}
