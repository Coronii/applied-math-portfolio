// Endless street along the bottom of the page: Emil Rey's parallax layers from Top Ako,
// with a small pixel runner. The world loops forever; scrolling makes the runner sprint.
(() => {
  const RATIO = 3072 / 360; // width of one strip compared to its height
  // Layer speeds from the game, relative to the road
  const LAYERS = [["far", 0.08 / 0.65], ["back", 0.2 / 0.65], ["main", 0.4 / 0.65], ["road", 1]];
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const street = document.createElement("div");
  street.id = "street";
  street.innerHTML = `<div class="haze"></div><div class="haze dark"></div><div class="scene">${
    LAYERS.map(([n]) => `<div class="layer ${n}"></div>`).join("")
  }</div>
  <button type="button" class="runner" aria-label="Make the runner jump"></button>
  <button type="button" class="pause" aria-pressed="false">Pause</button>`;
  document.body.append(street);
  const layers = [...street.querySelectorAll(".layer")];
  const runner = street.querySelector(".runner"), pause = street.querySelector(".pause");
  const night = document.querySelector(".series"), foot = document.querySelector("footer");

  let height = 0, dist = 0, speed = 0, push = 0, stride = 0, jumpAt = null, paused = still.matches, lastY = scrollY, lastT = 0;
  const label = () => { pause.textContent = paused ? "Play" : "Pause"; pause.setAttribute("aria-pressed", paused); };
  const measure = () => { height = street.clientHeight; };
  const frame = (i) => { runner.style.backgroundPositionX = `${(i / 13) * 100}%`; };

  function place() {
    const loop = height * RATIO;
    LAYERS.forEach(([, k], i) => {
      // Wrap by exactly one strip, so the start always meets the end
      const x = (((dist * k) % loop) + loop) % loop;
      layers[i].style.transform = `translate3d(${-x}px,0,0)`;
    });
  }

  function light() {
    const y = innerHeight - height * 0.5, n = night.getBoundingClientRect();
    street.classList.toggle("night", (n.top < y && n.bottom > y) || foot.getBoundingClientRect().top < y);
  }

  const JUMP = 0.72; // seconds in the air
  function tick(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
    const dy = scrollY - lastY; lastY = scrollY;
    if (dy) light();
    if (!paused) {
      // A steady jog, plus a push from scrolling. Scrolling up turns the runner around.
      push += Math.max(-90, Math.min(90, dy)) * 1.6;
      push *= Math.exp(-3.5 * dt);
      push = Math.max(-520, Math.min(520, push));
      const want = 75 + push;
      speed += (want - speed) * Math.min(1, dt * 8);
      dist += speed * dt;
      stride += Math.abs(speed) * dt;
      place();
      const back = speed < -8;
      let lift = 0;
      if (jumpAt !== null) {
        const p = (t - jumpAt) / 1000 / JUMP;
        if (p >= 1) jumpAt = null;
        else { lift = 4 * p * (1 - p) * height * 0.34; frame(10 + Math.min(3, Math.floor(p * 4))); } // projectile arc
      }
      if (jumpAt === null) {
        if (Math.abs(speed) > 230) frame(6 + (Math.floor(stride / 26) % 4));
        else frame(Math.floor(stride / 11) % 6);
      }
      runner.style.transform = `translateY(${-lift}px) scaleX(${back ? -1 : 1})`;
    }
    requestAnimationFrame(tick);
  }

  runner.addEventListener("click", () => { if (jumpAt === null && !paused) jumpAt = performance.now(); });
  pause.addEventListener("click", () => { paused = !paused; push = 0; label(); });
  addEventListener("resize", () => { measure(); place(); light(); });
  measure(); label(); frame(1); place(); light();
  requestAnimationFrame((t) => { lastT = t; tick(t); });
})();
