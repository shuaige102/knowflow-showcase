// A single movable cut. The links always work, including before any animation loads.
(()=>{
  const works=document.querySelector(".works"),pages=[...works.querySelectorAll("[data-work]")];
  const motion=document.querySelector("#motion"),quiet=matchMedia("(prefers-reduced-motion: reduce)");
  const pointer=matchMedia("(any-hover:hover) and (any-pointer:fine)");
  const locked=()=>quiet.matches||motion.getAttribute("aria-pressed")==="true";
  let selected="",x=0,y=0,amount=0,goal=0,last=0,pending=0;
  function tick(now){
    pending=0;
    const elapsed=last?Math.min(60,now-last):16;
    last=now;
    amount+=(goal-amount)*(1-Math.exp(-elapsed/140));
    const moving=Math.abs(goal-amount)>.0008;
    if(!moving){amount=goal;last=0}
    works.style.setProperty("--amount",amount.toFixed(5));
    if(moving)pending=requestAnimationFrame(tick);
  }
  function pose(){
    const race=selected==="race",still=locked();
    window.dispatchEvent(new CustomEvent("gallery-pose",{detail:{
      aim:race ? (x*.72-.06) : 0,interest:race ? 1 : 0,y:race ? y : 0,still
    }}));
  }
  function light(name){
    if(selected!==name){
      selected=name;
      for(const a of pages)a.toggleAttribute("data-lit",a.dataset.work===name);
      goal=locked()?0:name==="know"?1:name==="race"?-1:0;
      if(!pending) pending=requestAnimationFrame(tick);
    }
    pose();
  }
  function reset(){x=y=0;light("")}
  works.addEventListener("pointermove",e=>{
    if(!pointer.matches||e.pointerType==="touch"||!e.isPrimary||e.buttons)return;
    const a=e.target.closest("[data-work]");
    if(!a)return;
    x=Math.max(-1,Math.min(1,(e.clientX/innerWidth-.75)*4));
    y=e.clientY/innerHeight*2-1;
    light(a.dataset.work);
  },{passive:true});
  works.addEventListener("pointerleave",reset);
  works.addEventListener("focusin",e=>{
    const a=e.target.closest("[data-work]");
    if(a?.matches(":focus-visible")){x=y=0;light(a.dataset.work)}
  });
  works.addEventListener("focusout",e=>{if(!works.contains(e.relatedTarget))reset()});
  window.addEventListener("blur",reset);
  window.addEventListener("pageshow",e=>{if(e.persisted)reset()});
  function reflect(){
    motion.hidden=quiet.matches||!works.querySelector(".is-live");
    window.dispatchEvent(new CustomEvent("gallery-play",{detail:!locked()}));
    reset();
  }
  quiet.addEventListener("change",reflect);
  motion.addEventListener("click",()=>{
    const pause=motion.getAttribute("aria-pressed")!=="true";
    motion.setAttribute("aria-pressed",String(pause));
    motion.setAttribute("aria-label",pause?"开启动效":"暂停动效");
    reflect();
  });
  const live=new MutationObserver(reflect);
  for(const surface of works.querySelectorAll(".kinetic,.track-art"))live.observe(surface,{attributeFilter:["class"]});
  reflect();
})();
