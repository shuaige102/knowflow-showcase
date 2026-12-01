(() => {
  for (const plate of document.querySelectorAll("[data-plate]")) {
    const control = plate.querySelector(".turn-leaf");
    const front = plate.querySelector(".front");
    const reverse = plate.querySelector(".reverse");
    control.hidden = false;
    control.addEventListener("click", () => {
      const open = control.getAttribute("aria-pressed") !== "true";
      reverse.hidden = !open;
      front.hidden = open;
      plate.classList.toggle("show-back", open);
      control.setAttribute("aria-pressed", String(open));
      control.querySelector("span").textContent = open ? "翻回封面" : "翻看背面";
    });
  }
  const game = document.querySelector(".play-game");
  const raceFilm = document.querySelector(".watch-race");
  if (game && raceFilm) {
    const touchLayout = window.matchMedia("(hover: none) and (pointer: coarse), (max-width: 43.99rem)");
    function orderActions() {
      const watchFirst = touchLayout.matches;
      game.textContent = watchFirst ? "键盘试玩" : "开始试玩";
      game.classList.toggle("btn", !watchFirst);
      game.classList.toggle("minor", watchFirst);
      raceFilm.classList.toggle("btn", watchFirst);
      raceFilm.classList.toggle("minor", !watchFirst);
      const first = watchFirst ? raceFilm : game;
      if (game.parentElement.firstElementChild !== first) game.parentElement.prepend(first);
    }
    orderActions();
    touchLayout.addEventListener("change", orderActions);
  }

  const sequence = document.querySelector("[data-sequence]");
  if (sequence) {
    const frames = JSON.parse(document.getElementById("drift-data").textContent);
    const controls = sequence.querySelector("[data-shuttle-controls]");
    const slider = sequence.querySelector("#shuttle");
    const picture = sequence.querySelector("#drift-frame");
    const speed = sequence.querySelector("#speed-readout");
    const time = sequence.querySelector("#drift-time");
    const phase = sequence.querySelector("#phase-readout");
    const jumps = [...controls.querySelectorAll("[data-frame]")];
    const path = (i) => "media/drift/" + String(i).padStart(2, "0") + ".webp";
    function showFrame(i) {
      const { elapsed, speed: velocity, phase: label } = frames[i];
      slider.value = i;
      picture.src = path(i);
      time.value = elapsed.toFixed(2);
      speed.value = velocity;
      phase.textContent = label;
      slider.setAttribute("aria-valuetext", elapsed.toFixed(1) + " 秒，" + label + "，每小时 " + velocity + " 公里");
      for (const jump of jumps) jump.setAttribute("aria-pressed", String(jump.textContent === label));
    }
    showFrame(Number(slider.value));
    controls.hidden = false;
    slider.addEventListener("input", () => showFrame(Number(slider.value)));
    for (const button of jumps) button.addEventListener("click", () => showFrame(Number(button.dataset.frame)));
    function warmFrames() {
      frames.forEach((_, index) => { const image = new Image(); image.src = path(index); });
    }
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((changes) => {
        if (changes.some((item) => item.isIntersecting)) {
          warmFrames();
          observer.disconnect();
        }
      }, { rootMargin: "240px" });
      observer.observe(sequence);
    }
  }

  const film = document.getElementById("film");
  if (!film) return;
  const status = document.getElementById("play-status");
  const cover = document.querySelector("[data-film-cover]");
  const poster = document.querySelector(".poster-layer");
  const stage = film.parentElement;
  const links = [...document.querySelectorAll("a[data-seek]")];
  film.hidden = true;
  film.controls = false;
  cover.hidden = false;
  poster.hidden = false;
  function reveal() {
    film.hidden = false;
    film.controls = true;
    poster.hidden = true;
    cover.hidden = true;
  }
  function fallback() {
    reveal();
    const original = document.createElement("a");
    original.href = film.currentSrc || film.src;
    original.textContent = "打开 MP4 原片";
    status.replaceChildren("可使用播放器的播放键，或", original, "。");
  }
  function cue(seconds, playNow) {
    reveal();
    status.replaceChildren();
    film.pause();
    film.currentTime = seconds;
    if (playNow) {
      film.focus({ preventScroll: true });
      film.play().catch((error) => { if (error.name !== "AbortError") fallback(); });
    }
    const box = stage.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) stage.scrollIntoView({ block: "center", behavior: "instant" });
  }
  cover.addEventListener("click", () => cue(0, true));
  stage.addEventListener("click", (event) => {
    if (!cover.hidden && event.target === stage) cue(0, true);
  });
  for (const anchor of links) {
    anchor.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const start = Number(anchor.dataset.seek);
      if (!Number.isFinite(start) || start < 0) return;
      event.preventDefault();
      cue(start, true);
    });
  }
  function cueFromLink() {
    const hash = location.hash.slice(1);
    const chapter = links.find((link) => link.id && link.id === hash);
    if (chapter) cue(Number(chapter.dataset.seek), false);
  }
  window.addEventListener("load", cueFromLink, { once: true });
  window.addEventListener("hashchange", cueFromLink);
  window.addEventListener("pagehide", () => film.pause());
  film.addEventListener("error", fallback);
})();
