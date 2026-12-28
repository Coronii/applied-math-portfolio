// Pixel-art level behind the page. Scrolling down walks through it sideways.
(() => {
  const PX = 4; // one art pixel = 4 screen pixels
  const SKY = [248, 216, 171], GLOW = [251, 228, 190];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const cv = document.createElement("canvas");
  cv.id = "sky";
  cv.setAttribute("aria-hidden", "true");
  document.body.prepend(cv);
  const c = cv.getContext("2d");
  const sky = document.createElement("canvas");
  let W = 0, H = 0;

  // Small repeatable random number for each world position
  const rnd = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  // Sky: two colors blended with an ordered (Bayer) dither, like old consoles did
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function resize() {
    const w = Math.ceil(innerWidth / PX), h = Math.ceil(innerHeight / PX);
    if (w === W && h === H) return;
    W = cv.width = sky.width = w;
    H = cv.height = sky.height = h;
    const s = sky.getContext("2d"), img = s.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const col = (y / H - 0.25) * 1.3 > (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? GLOW : SKY;
      img.data.set([...col, 255], (y * W + x) * 4);
    }
    s.putImageData(img, 0, 0);
  }

  function sun(p) {
    // The sun rises and sets along a projectile arc as the page scrolls
    const r = 11, x = Math.round(W * (0.08 + 0.84 * p)), y = Math.round(H * (0.84 - 2.8 * p * (1 - p)));
    c.fillStyle = "#ffe9b8";
    for (let j = -r; j <= r; j++) {
      const half = Math.floor(Math.sqrt(r * r - j * j));
      if (j > 3 && j % 3 === 0) continue;
      c.fillRect(x - half, y + j, half * 2 + 1, 1);
    }
  }

  const CLOUD = [[6, 0, 9], [3, 1, 15], [1, 2, 22], [0, 3, 26], [2, 4, 21]];
  function clouds(shift) {
    c.fillStyle = "#fdeccf";
    const gap = 74, span = Math.ceil(W / gap) + 2;
    for (let layer = 0; layer < 2; layer++) {
      const off = shift * (layer ? 0.5 : 0.25), first = Math.floor(off / gap);
      for (let i = first - 1; i < first + span; i++) {
        const k = rnd(i + layer * 50);
        const x = Math.round(i * gap + k * 40 - off), y = Math.round(H * (0.08 + 0.5 * rnd(i * 3 + layer * 9)));
        for (const [a, b, w] of CLOUD) c.fillRect(x + a, y + b, layer ? w : w - 4, 1);
      }
    }
  }

  const ground = (x, l) => Math.round((l
    ? 9 + 3 * Math.sin(x / 31) + 2 * Math.sin(x / 13 + 1)
    : 19 + 6 * Math.sin(x / 47 + 2) + 3 * Math.sin(x / 19)) / 2) * 2;
  function hills(off, l, color) {
    c.fillStyle = color;
    for (let x = 0; x < W; x++) { const h = ground(x + off, l); c.fillRect(x, H - h, 1, h); }
  }

  const FRONDS = [[-6, 1, 3], [-5, 0, 5], [-2, -1, 5], [1, 0, 5], [4, 1, 3], [-7, 2, 2], [6, 2, 2], [-3, 1, 7]];
  function palms(off) {
    const gap = 58, first = Math.floor(off / gap);
    for (let i = first - 1; i < first + W / gap + 2; i++) {
      if (rnd(i * 7) < 0.35) continue;
      const wx = Math.round(i * gap + rnd(i) * 30), x = wx - off, tall = 9 + Math.floor(rnd(i * 5) * 6), y = H - ground(wx, 1);
      for (let j = 0; j < tall; j++) c.fillRect(x + Math.floor(j / 5), y - j, 2, 1);
      for (const [a, b, w] of FRONDS) c.fillRect(x + a + Math.floor(tall / 5), y - tall + b, w, 1);
    }
  }

  function draw(t) {
    const max = document.documentElement.scrollHeight - innerHeight;
    const walk = scrollY / PX;
    c.drawImage(sky, 0, 0);
    sun(max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0);
    clouds(walk * 0.12 + (still.matches ? 0 : t / 700));
    hills(Math.round(walk * 0.18), 0, "#f7d09c");
    const near = Math.round(walk * 0.4);
    c.fillStyle = "#f5c993";
    palms(near);
    hills(near, 1, "#f5c993");
  }

  // Redraw on scroll, plus 10 times a second for the clouds
  let last = -1e9, moved = true;
  addEventListener("scroll", () => { moved = true; }, { passive: true });
  addEventListener("resize", () => { resize(); moved = true; });
  function loop(t) {
    if (moved || (!still.matches && t - last > 100)) { draw(t); last = t; moved = false; }
    requestAnimationFrame(loop);
  }
  resize();
  requestAnimationFrame(loop);

  // Night sky tile for the vector section: stars on a dotted coordinate grid
  const tile = (seed, n, grid) => {
    const k = document.createElement("canvas"), S = 120;
    k.width = k.height = S;
    const g = k.getContext("2d");
    if (grid) { g.fillStyle = "#1d2c5c"; for (let i = 0; i < S; i += 4) { g.fillRect(i, 0, 1, 1); g.fillRect(0, i, 1, 1); } }
    for (let i = 0; i < n; i++) {
      const x = 3 + Math.floor(rnd(seed + i) * (S - 6)), y = 3 + Math.floor(rnd(seed + i + 99) * (S - 6));
      g.fillStyle = ["#6d79b0", "#ffb52e", "#8f9acb"][i % 3];
      g.fillRect(x, y, 1, 1);
      if (i % 5 === 0) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
    }
    return `url(${k.toDataURL()})`;
  };
  const night = document.querySelector(".series");
  night.style.setProperty("--stars", tile(1, 16, true));
  night.style.setProperty("--twinkle", tile(400, 9, false));
})();
