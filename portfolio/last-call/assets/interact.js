(() => {
  if (document.body.classList.contains("site-know")) {
    const redirectOldTrial = () => {
      if (location.hash === "#try") location.replace("#film-section");
    };
    window.addEventListener("hashchange", redirectOldTrial);
    redirectOldTrial();
    return;
  }
  const vehicle = document.querySelector(".vehicle");
  if (!vehicle) return;
  const controls = vehicle.querySelector(".vehicle-tools");
  controls.hidden = false;
  const labels = { all:"可选座驾，四轮登机箱。", case:"直立的蓝色硬壳，保留拉杆和搭扣。", wheels:"加宽的四轮底盘，两侧装着排气管。" };
  const buttons = [...controls.querySelectorAll("[data-detail]")];
  for (const button of buttons) {
    button.addEventListener("click", () => {
      vehicle.dataset.view = button.dataset.detail;
      for (const item of buttons) item.setAttribute("aria-pressed",String(item===button));
      vehicle.querySelector(".detail-caption").textContent = labels[button.dataset.detail];
    });
  }
})();
