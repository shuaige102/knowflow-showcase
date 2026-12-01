(() => {
  const index = document.getElementById("work-index");
  const motion = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
  for (const spread of index.querySelectorAll(".wi-project")) {
    const entry = spread.querySelector(".wi-entry");
    const show = () => { index.dataset.featured = entry.dataset.open; };
    entry.querySelector(".wi-copy").addEventListener("pointerenter", event => {
      if (event.pointerType !== "touch") show();
    });
    entry.addEventListener("focus", () => {
      if (entry.matches(":focus-visible")) show();
    });
    let scheduled = 0, x = 0, y = 0;
    const paint = () => {
      spread.style.setProperty("--follow-x", (x * 10).toFixed(1) + "px");
      spread.style.setProperty("--follow-y", (y * 7).toFixed(1) + "px");
      scheduled = 0;
    };
    spread.addEventListener("pointermove", event => {
      if (!motion.matches || event.pointerType === "touch") return;
      const surface = event.target.closest(".wi-plate") || spread;
      const box = surface.getBoundingClientRect();
      x = Math.max(-.5, Math.min(.5, (event.clientX - box.left) / box.width - .5));
      y = Math.max(-.5, Math.min(.5, (event.clientY - box.top) / box.height - .5));
      if (!scheduled) scheduled = requestAnimationFrame(paint);
    });
    const reset = () => {
      cancelAnimationFrame(scheduled);
      x = y = 0;
      paint();
    };
    spread.addEventListener("pointerleave", reset);
    motion.addEventListener("change", reset);
  }
})();
