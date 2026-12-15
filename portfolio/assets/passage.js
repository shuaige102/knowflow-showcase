// Name the same pieces on the way in and out. These are native links: no
// delay, click trap, or second router. Browsers without page swaps need no JS.
(()=>{
  const root=document.documentElement,quiet=matchMedia("(prefers-reduced-motion:reduce)");
  let current;
  function canonical(href) {
    if(!href)return "";
    return new URL(href,location.href).pathname.replace(/index\.html$/,"");
  }
  function transition(event,other,opening) {
    const view=event.viewTransition;
    if(!view)return;
    const leaving=document.body;
    if(quiet.matches||!leaving||document.querySelector("dialog[open]")||
      document.getElementById("motion")?.getAttribute("aria-pressed")==="true"){
      view.skipTransition();return;
    }
    const url=canonical(other);
    const isHome=leaving.classList.contains("gallery");
    let pair="";
    if (isHome) {
      pair=[...document.querySelectorAll(".work")].find(a=>canonical(a.href)===url)?.dataset.work;
    } else if(url===canonical(document.querySelector(".portfolio")?.href)) {
      pair=leaving.classList.contains("flight")?"race":"know";
    }
    if(!pair)return;
    if(window.scrollY>3){view.skipTransition();return}
    current=view;
    root.dataset.pair=pair;
    root.dataset.direction=opening===isHome?"home":"inside";
    if(pair==="know"&&isHome&&opening){
      root.style.setProperty("--cut-small",getComputedStyle(document.querySelector(".race")).clipPath);
    }
    if(pair==="race"){
      const send=()=>{if(current===view)window.dispatchEvent(new CustomEvent("runway-pass",{detail:{opening,view}}))};
      // pagereveal may precede deferred Three.js and its scene on a cold load.
      if(opening&&document.readyState!=="complete"&&!document.querySelector(".track-art.is-live,.airport-art.is-live")){
        document.addEventListener("DOMContentLoaded",send,{once:true});
      }else send();
    }
    const clear=()=>{
      if(current!==view)return;
      current=null;delete root.dataset.pair;delete root.dataset.direction;
      root.style.removeProperty("--cut-small");
    };
    view.finished.then(clear,clear);
  }
  window.addEventListener("pageswap",e=>transition(e,e.activation?.entry?.url,false));
  window.addEventListener("pagereveal",e=>transition(e,window.navigation?.activation?.from?.url,true));
})();
