(() => {
  const find = selector => document.querySelector(selector);
  const root = document.documentElement;
  const seq = find(".sequence"), intro = find(".intro"), art = find(".kinetic");
  const cinema = find(".cinema"), player = find(".player"), film = find("video");
  const bar = find(".transport"), seek = find(".seek"), play = find(".play");
  const central = find(".central"), volume = find(".volume"), expand = find(".expand");
  const timestamp = find(".timestamp"), duration = find(".duration"), status = find("#play-status");
  const wordmark = document.body.classList.contains("knowflow") ? find("#headline") : null;
  const dock = find("#film-name");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const saveData = navigator.connection?.saveData === true;
  const clamp = (n, min=0, max=1) => Math.max(min, Math.min(max,n));
  function ease(from,to,t) {
    const x = clamp((t-from)/(to-from));
    return x*x*(3-2*x);
  }
  const css = (key,value) => seq.style.setProperty("--"+key,value);
  const px = n => n.toFixed(2)+"px";
  const label = (button,text) => {
    button.title = text;
    button.setAttribute("aria-label",text);
  };
  const time = seconds => {
    const pad = n => String(n).padStart(2,"0");
    return pad(Math.floor(seconds/60))+":"+pad(Math.floor(seconds%60));
  };
  let sticky = false, travel = 0, progress = -1, target = 0, last = 0, frame = 0;
  let starting = false, manualPause = false, autoBlocked = false, ownPause = false;
  let direct = false, fullscreen = false, sleepTimer = 0, timer = 0, failed = false;
  // Only request the movie once the audience scrolls or explicitly starts the screening.
  function loadFilm(retry=false) {
    if (failed && !retry) return;
    if (!film.hasAttribute("src") || failed) {
      failed = false;
      film.preload = "auto";
      film.src = film.dataset.src;
      film.load();
    }
  }
  function pauseFilm() {
    if (film.paused) return;
    ownPause = true;
    film.pause();
  }
  async function start(explicit=false) {
    if (document.querySelector("dialog[open]") || starting || document.hidden || (!explicit && (manualPause || autoBlocked || film.ended || failed))) return;
    if (explicit) { manualPause=false; autoBlocked=false; }
    loadFilm(explicit);
    if (!film.paused) return;
    starting = true;
    try {
      try { await film.play(); }
      catch (e) {
        if (e.name !== "NotAllowedError" || film.muted) throw e;
        film.muted = true;
        await film.play();
      }
    } catch(e) {
      if (e.name !== "AbortError") {
        autoBlocked = true;
        central.hidden = false;
        refresh();
      }
    } finally { starting=false; }
  }
  function toggle() {
    if (film.paused) start(true);
    else { manualPause=true; film.pause(); }
  }
  function refresh() {
    const active = !film.paused && !film.ended;
    central.hidden = active || (sticky && progress<.78);
    play.classList.toggle("playing",active);
    label(play,active ? "暂停" : film.ended ? "重新播放" : "播放");
    label(central,film.ended ? "重新播放影片" : "播放影片");
    if (!active) player.classList.remove("sleeping");
  }
  function sound() {
    const audible = !film.muted && film.volume>0;
    volume.classList.toggle("audible",audible);
    label(volume,audible ? "静音" : "打开声音");
  }
  let hasSoundChoice=false;
  function soundToggle() {
    hasSoundChoice=true;
    if (!film.volume) film.volume=1;
    film.muted = !film.muted;
  }
  function scrubTo(value) {
    if (film.readyState < 1) return;
    film.currentTime = clamp(value,0,film.duration);
    showTime();
  }
  function showTime() {
    const now=film.currentTime || 0, end=film.duration || 25;
    timestamp.textContent=time(film.ended ? Math.ceil(end) : now);
    seek.value=now;
    seek.setAttribute("aria-valuetext",timestamp.textContent+" / "+duration.textContent);
    seek.style.setProperty("--played",(100*now/end).toFixed(3)+"%");
  }
  function wake() {
    clearTimeout(sleepTimer);
    player.classList.remove("sleeping");
    if (fullscreen && !film.paused) {
      sleepTimer = setTimeout(()=>player.classList.add("sleeping"),2200);
    }
  }
  function resizePlayer() {
    fullscreen = document.fullscreenElement === player || document.webkitFullscreenElement === player;
    player.classList.toggle("full",fullscreen);
    label(expand,fullscreen ? "退出全屏" : "全屏播放");
    wake();
    if (!fullscreen) { layout(); go(false); }
  }
  async function expandPlayer() {
    try {
      if (fullscreen) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (document.fullscreenEnabled && player.requestFullscreen) await player.requestFullscreen();
      else if (player.webkitRequestFullscreen) await player.webkitRequestFullscreen();
      else if (film.webkitEnterFullscreen) film.webkitEnterFullscreen();
    } catch(e) {
      status.textContent="浏览器暂时无法进入全屏。";
      status.hidden=false;
      setTimeout(()=>{ if (!failed) status.hidden=true; },2800);
    }
  }
  if (!document.fullscreenEnabled && !player.webkitRequestFullscreen && !film.webkitEnterFullscreen) expand.hidden=true;
  document.addEventListener("fullscreenchange",resizePlayer);
  document.addEventListener("webkitfullscreenchange",resizePlayer);
  player.addEventListener("pointermove",wake);
  player.addEventListener("touchstart",wake,{passive:true});
  seek.addEventListener("input",()=>scrubTo(Number(seek.value)));
  seek.addEventListener("keydown",e=>{
    if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) {
      e.preventDefault();
      scrubTo(film.currentTime+(["ArrowLeft","ArrowDown"].includes(e.key)?-5:5));
    }
  });
  film.addEventListener("loadedmetadata",()=>{
    duration.textContent = time(Math.ceil(film.duration));
    seek.max=film.duration;
    seek.disabled=false;
    showTime();
  });
  film.addEventListener("loadeddata",()=>film.removeAttribute("poster"));
  film.addEventListener("timeupdate",showTime);
  film.addEventListener("volumechange",sound);
  film.addEventListener("error",()=>{
    failed=true;
    status.textContent="影片加载失败，点击播放重试。";
    status.hidden=false;
    refresh();
  });
  film.addEventListener("pause",()=>{
    if (!ownPause && !film.ended) manualPause=true;
    ownPause=false; refresh();
  });
  film.addEventListener("ended",()=>{ refresh(); showTime(); });
  film.addEventListener("play",()=>{
    manualPause=false; autoBlocked=false;
    status.hidden=true; refresh(); wake();
  });
  film.addEventListener("waiting",()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if (film.paused || failed || film.readyState>=3) return;
      status.hidden=false; status.textContent="正在加载影片…";
    },560);
  });
  film.addEventListener("playing",()=>{ clearTimeout(timer);status.hidden=true; });
  film.addEventListener("click",toggle);
  play.addEventListener("click",toggle);
  central.addEventListener("click",toggle);
  volume.addEventListener("click",soundToggle);
  expand.addEventListener("click",expandPlayer);
  function accessible(layer,on) {
    if (layer.inert !== !on) layer.inert=!on;
    if (layer.getAttribute("aria-hidden")!==String(!on)) layer.setAttribute("aria-hidden",String(!on));
  }
  // Measure both real wordmarks once per layout, never during a scrolling frame.
  // On narrow and zoomed screens the two left margins need not coincide.
  let dx=0, dy=0, ratio=1, lift=0;
  function measureTitle(){
    if(!wordmark || !sticky)return;
    wordmark.style.transform="none";
    const from=wordmark.getBoundingClientRect(), to=dock.getBoundingClientRect();
    dx=to.left-from.left; dy=to.top-from.top;
    ratio=to.width/Math.max(1,from.width);
    const gap=player.parentElement.offsetHeight-player.offsetHeight;
    lift=(cinema.offsetHeight-gap+.63*player.offsetHeight)/2 + 3;
  }
  function unfold(p) {
    const quiet=ease(.02,.31,p), move=ease(.04,.795,p), open=ease(.105,.925,p);
    const scale=.63+.37*open;
    wordmark.style.transform=p===0?"none":
      "translate3d("+px(move*dx)+","+px(move*dy)+",0) scale("+(1+move*(ratio-1))+")";
    // Hand the text over to the player's real heading after it has docked.
    css("at-dock",p>=.795?1:0);
    css("type-opacity",1-quiet);
    css("type-shift",px(quiet*(dy>0?-36:38)));
    css("ribbon-opacity",1-ease(.14,.84,p));
    css("still-push",px(ease(0,.8,p)*innerWidth*.19));
    css("film-visible",p<.105?"hidden":"visible");
    css("film-opacity",1);
    css("film-scale",scale);
    css("film-y",px((1-open)*lift));
    css("caption-opacity",ease(.575,.85,p));
    art.dispatchEvent(new CustomEvent("part",{detail:ease(.015,.845,p)}));
  }
  function compose(p) {
    const was=progress;
    progress=p;
    if (wordmark) unfold(p);
    else {
    const scale=ease(.09,.94,p);
    const fade=ease(.02,.36,p);
    css("type-opacity",1-fade);
    css("type-shift",px(fade*64));
    css("cover-opacity",1-ease(.11,.64,p));
    css("film-visible",p<.17?"hidden":"visible");
    css("film-opacity",ease(.17,.53,p));
    css("film-scale",.25+scale*.75);
    css("film-y",px((1-scale)*innerHeight*.155));
    css("caption-opacity",ease(.61,.92,p));
    art.style.setProperty("--push",ease(0,.69,p));
    art.dispatchEvent(new CustomEvent("part",{detail:ease(0,.69,p)}));
    }
    accessible(intro,p < (wordmark ? .31 : .42));
    accessible(cinema,p>=.67);
    if (was<0 || (was<.78)!==(p<.78)) refresh();
  }
  // Keep ordinary browser scrolling. Ease only the visual layers between wheel events.
  function update(now=performance.now(),snap=false) {
    frame=0;
    if (fullscreen) return;
    const box=seq.getBoundingClientRect();
    if (sticky) {
      target=clamp(-box.top/travel);
      if (target!==progress) {
        const elapsed=last ? clamp(now-last,1,66) : 16;
        const factor=1-Math.exp(-elapsed/(wordmark?80:58));
        const close=Math.abs(progress-target)<.001;
        const p=snap || close || progress<0 || (!wordmark && box.bottom<innerHeight*.95) ? target : progress+(target-progress)*factor;
        compose(p);
        if (p!==target) frame=requestAnimationFrame(update);
      }
    }
    last=frame?now:0;
    const rect=film.getBoundingClientRect();
    const visible=clamp((Math.min(innerHeight,rect.bottom)-Math.max(0,rect.top))/Math.max(1,Math.min(innerHeight,rect.height)));
    if (!saveData && !reduced.matches && (!sticky || target>.08) && rect.top<innerHeight+30 && rect.bottom>0) loadFilm();
    if (document.querySelector("dialog[open]") || document.hidden || visible<.2 || (sticky && progress<.45)) pauseFilm();
    else if (visible>.64 && (!sticky || progress>.74) && ((!reduced.matches && !saveData) || direct)) {
      start(direct);
      direct=false;
    }
  }
  function schedule() {
    if (!frame) frame=requestAnimationFrame(update);
  }
  function immediate() {
    cancelAnimationFrame(frame);frame=0;
    update(performance.now(),true);
  }
  function layout() {
    if (fullscreen) return;
    const height=intro.offsetHeight;
    sticky=height>510 && !reduced.matches;
    root.classList.toggle("scroll-stage",sticky);
    travel=clamp(height*.86,380,980);
    css("travel",px(travel));
    progress=-1;
    measureTitle();
    if (!sticky) {
      if(wordmark) wordmark.style.removeProperty("transform");
      accessible(intro,true);accessible(cinema,true);
      art.dispatchEvent(new CustomEvent("part",{detail:0}));
      refresh();
    }
    immediate();
  }
  function go(smooth) {
    const behavior=smooth && !reduced.matches ? "smooth" : "instant";
    if (sticky) scrollTo({top:scrollY+seq.getBoundingClientRect().top+travel,behavior});
    else cinema.scrollIntoView({behavior,block:"center"});
    if (behavior==="instant") immediate();
  }
  for (const link of document.querySelectorAll('a[href="#film"]')) {
    link.addEventListener("click",event=>{
      event.preventDefault();
      const skip=link.classList.contains("skip"), watch=link.classList.contains("watch");
      if (watch) {
        direct=true;
        if (!hasSoundChoice) film.muted=false;
        if (film.ended) film.currentTime=0;
        loadFilm(true);
      }
      go(!skip);
      if (skip) play.focus({preventScroll:true});
    });
  }
  find(".return").addEventListener("click",e=>{
    e.preventDefault();direct=false;pauseFilm();
    scrollTo({top:0,behavior:reduced.matches?"instant":"smooth"});
  });
  document.addEventListener("keydown",e=>{
    if (document.querySelector("dialog[open]")) return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest("a,button,input")) return;
    if (cinema.inert || film.getBoundingClientRect().top>innerHeight*.75) return;
    switch(e.key.toLowerCase()) {
      case " ": case "k": toggle(); break;
      case "f": expandPlayer(); break;
      case "m": soundToggle(); break;
      case "arrowleft": scrubTo(film.currentTime-5); break;
      case "arrowright": scrubTo(film.currentTime+5); break;
      default: return;
    }
    e.preventDefault();
    wake();
  });
  film.controls=false; bar.hidden=false; seek.disabled=true;
  sound();
  window.addEventListener("scroll",schedule,{passive:true});
  window.addEventListener("resize",layout,{passive:true});
  document.addEventListener("visibilitychange",()=>{
    if (document.hidden) pauseFilm();
    else if (fullscreen) start();
    else immediate();
  });
  document.addEventListener("close-panel",schedule);
  document.addEventListener("open-panel",pauseFilm);
  reduced.addEventListener("change",layout);
  if (wordmark) document.fonts.ready.then(layout);
  layout();
  if (["#film","#demo","#film-section"].includes(location.hash)) go(false);
})();
