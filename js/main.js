"use strict";

/* ---------- Shared helpers ---------- */
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rad = (d) => (d * Math.PI) / 180;
const deltaAngle = (a, b) => ((((b - a) % 360) + 540) % 360) - 180; // shortest way around

/* Sharp canvas that is always drawn in the same logical size. */
function makeCanvas(id, draw) {
  const el = $(id), ctx = el.getContext("2d");
  const W = +el.dataset.w, H = +el.dataset.h;
  const render = () => {
    const w = el.clientWidth;
    if (!w) return;
    const k = (w / W) * (window.devicePixelRatio || 1);
    const pw = Math.round(W * k), ph = Math.round(H * k);
    if (el.width !== pw || el.height !== ph) { el.width = pw; el.height = ph; }
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, W, H);
    draw(ctx, W, H, W / w); // last value: logical units per screen pixel
  };
  const at = (e) => {
    const r = el.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, px: W / r.width };
  };
  new ResizeObserver(render).observe(el);
  return { el, W, H, render, at };
}

function line(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }

function star(c, x, y, r, points = 4, inner = 0.42) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2, q = i % 2 ? r * inner : r;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath(); c.fill();
}

function grid(c, W, H, step) {
  c.strokeStyle = "#1c2a5a"; c.lineWidth = 1;
  for (let x = (W / 2) % step; x < W; x += step) line(c, x, 0, x, H);
  for (let y = (H / 2) % step; y < H; y += step) line(c, 0, y, W, y);
  c.strokeStyle = "#7a4a3a"; c.lineWidth = 2;
  line(c, W / 2, 0, W / 2, H); line(c, 0, H / 2, W, H / 2);
}

/* Lets a list of points be dragged with mouse or touch. */
function dragPoints(cv, toPoint, points, onSelect, onMove) {
  let held = -1;
  cv.el.addEventListener("pointerdown", (e) => {
    const m = cv.at(e), p = toPoint(m);
    const reach = Math.max(26, 26 * m.px); // stays finger-sized on phones
    let best = reach; held = -1;
    points().forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < best) { best = d; held = i; } });
    onSelect(held);
    if (held >= 0) cv.el.setPointerCapture(e.pointerId);
  });
  cv.el.addEventListener("pointermove", (e) => { if (held >= 0) onMove(held, toPoint(cv.at(e))); });
  const drop = () => { held = -1; };
  cv.el.addEventListener("pointerup", drop);
  cv.el.addEventListener("pointercancel", drop);
}

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

/* ---------- ID card ---------- */
$(".id-card").addEventListener("click", (e) => {
  const b = e.currentTarget;
  b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
});

/* ---------- Vector Activities 01 and 02 ---------- */
{
  let pts = [{ x: 300, y: 100 }, { x: -200, y: 150 }], sel = 0;
  const LX = 440, LY = 200;
  const cv = makeCanvas("#vec", (c, W, H, px) => {
    grid(c, W, H, 100);
    const X = (p) => W / 2 + p.x, Y = (p) => H / 2 - p.y;
    const font = Math.max(16, 12 * px);
    c.font = `600 ${font}px "Open Sans", sans-serif`; c.textAlign = "center";
    c.strokeStyle = "#c98a2c"; c.lineWidth = 2;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i], b = pts[j];
      line(c, X(a), Y(a), X(b), Y(b));
      c.fillStyle = "#ffe2b0";
      c.fillText(Math.hypot(a.x - b.x, a.y - b.y).toFixed(0), (X(a) + X(b)) / 2, (Y(a) + Y(b)) / 2 - 8);
    }
    const s = pts[sel];
    if (s) { // the right triangle behind the theorem
      c.lineWidth = 4;
      c.strokeStyle = "#4fd6e0"; line(c, W / 2, H / 2, X(s), H / 2);
      c.strokeStyle = "#ff7d54"; line(c, X(s), H / 2, X(s), Y(s));
      c.strokeStyle = "#ffffff"; line(c, W / 2, H / 2, X(s), Y(s));
    }
    pts.forEach((p, i) => { c.fillStyle = i === sel ? "#ffd84a" : "#ff9a2e"; star(c, X(p), Y(p), i === sel ? 24 : 18); });
  });
  const update = () => {
    cv.render();
    const p = pts[sel];
    $("#vec-del").disabled = !p;
    $("#vec-add").disabled = pts.length >= 6;
    document.querySelectorAll("[data-vec]").forEach((b) => { b.disabled = !p; });
    if (!p) { $("#vec-read").textContent = "Select a point to see its distance from the center."; return; }
    const x = Math.round(p.x), y = Math.round(p.y), t = (v) => (v < 0 ? `(${v})` : v);
    $("#vec-read").textContent = `Point (${x}, ${y})\nd² = ${t(x)}² + ${t(y)}²\nd = √(${x * x} + ${y * y})\nDistance = ${Math.hypot(x, y).toFixed(2)}`;
  };
  const move = (i, p) => { pts[i] = { x: clamp(p.x, -LX, LX), y: clamp(p.y, -LY, LY) }; update(); };
  dragPoints(cv, (m) => ({ x: m.x - cv.W / 2, y: cv.H / 2 - m.y }), () => pts, (i) => { sel = i; update(); }, move);
  const push = (dx, dy) => { if (pts[sel]) move(sel, { x: pts[sel].x + dx, y: pts[sel].y + dy }); };
  document.querySelectorAll("[data-vec]").forEach((b) => b.addEventListener("click", () => push(...b.dataset.vec.split(",").map(Number))));
  cv.el.addEventListener("keydown", (e) => { const a = ARROWS[e.key]; if (a) { e.preventDefault(); push(a[0] * 20, a[1] * 20); } });
  $("#vec-add").addEventListener("click", () => {
    const spots = [[0, 0], [-300, -120], [200, -150], [0, 150], [-100, 50], [360, -60]];
    const s = spots.find(([x, y]) => pts.every((p) => Math.hypot(p.x - x, p.y - y) > 40)) || [40, 40];
    pts.push({ x: s[0], y: s[1] }); sel = pts.length - 1; update();
  });
  $("#vec-del").addEventListener("click", () => { pts.splice(sel, 1); sel = pts.length - 1; update(); });
  update();
}

/* ---------- Vector Activity 03: Untangle ---------- */
const Segment = {
  TOL: 0.5,
  // Signed distance of p from the line through a and b (2D cross product).
  side(a, b, p) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    return len < 1e-4 ? 0 : ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
  },
  pointDistance(p, a, b) {
    const x = b.x - a.x, y = b.y - a.y, l2 = x * x + y * y;
    if (l2 < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
    const t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / l2, 0, 1);
    return Math.hypot(p.x - a.x - x * t, p.y - a.y - y * t);
  },
  intersect(a, b, c, d) {
    const T = Segment.TOL, s = Segment.side, far = (u, v) => (u > T && v < -T) || (u < -T && v > T);
    if (far(s(a, b, c), s(a, b, d)) && far(s(c, d, a), s(c, d, b))) return true;
    const q = Segment.pointDistance;
    return q(c, a, b) < T || q(d, a, b) < T || q(a, c, d) < T || q(b, c, d) < T;
  },
  // Lines that share a dot only conflict when they lie on top of each other.
  overlap(s, p, q) {
    const ux = p.x - s.x, uy = p.y - s.y, vx = q.x - s.x, vy = q.y - s.y;
    const l = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    if (l < 1e-6) return true;
    return Math.abs(ux * vy - uy * vx) / l < 0.01 && ux * vx + uy * vy > 0;
  },
  conflict([a, b], [c, d], p) {
    if (a === c) return b === d || Segment.overlap(p[a], p[b], p[d]);
    if (a === d) return b === c || Segment.overlap(p[a], p[b], p[c]);
    if (b === c) return Segment.overlap(p[b], p[a], p[d]);
    if (b === d) return Segment.overlap(p[b], p[a], p[c]);
    return Segment.intersect(p[a], p[b], p[c], p[d]);
  },
  tangles(edges, p) {
    const bad = new Set(); let count = 0;
    for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++)
      if (Segment.conflict(edges[i], edges[j], p)) { bad.add(i); bad.add(j); count++; }
    return { bad, count };
  },
};

function makeLevel(level, LX, LY) {
  let seed = 20260 + level * 7919; // same level every time
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const t = (level - 1) / 9, n = Math.round(lerp(4, 13, t));
  const place = () => {
    for (let gap = 84; ; gap *= 0.9) {
      const out = [];
      for (let k = 0; k < 400 && out.length < n; k++) {
        const p = { x: lerp(-LX, LX, rnd()), y: lerp(-LY, LY, rnd()) };
        if (out.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= gap)) out.push(p);
      }
      if (out.length === n) return out;
    }
  };
  const solved = place(), all = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) all.push([i, j]);
  const len = ([a, b]) => Math.hypot(solved[a].x - solved[b].x, solved[a].y - solved[b].y);
  all.sort((p, q) => len(p) - len(q));
  const target = clamp(Math.round(n * lerp(1.3, 2.2, t)), n - 1, 3 * n - 6);
  const parent = solved.map((_, i) => i), find = (x) => (parent[x] === x ? x : find(parent[x]));
  const edges = []; let parts = n;
  for (const e of all) {
    if (edges.length >= target && parts === 1) break;
    if (solved.some((p, k) => k !== e[0] && k !== e[1] && Segment.pointDistance(p, solved[e[0]], solved[e[1]]) < 21)) continue;
    if (edges.some((f) => Segment.conflict(e, f, solved))) continue;
    const a = find(e[0]), b = find(e[1]);
    if (edges.length >= target && a === b) continue;
    edges.push(e);
    if (a !== b) { parent[a] = b; parts--; }
  }
  const need = Math.max(1, Math.round(edges.length * 0.3));
  let start = null, most = -1;
  for (let k = 0; k < 200 && most < need; k++) {
    const p = place(), c = Segment.tangles(edges, p).count;
    if (c > most) { most = c; start = p; }
  }
  return { solved, start, edges };
}

{
  const LX = 430, LY = 195, copy = (a) => a.map((p) => ({ ...p }));
  let level = 1, data, pts, sel = 0;
  const cv = makeCanvas("#tangle", (c, W, H) => {
    grid(c, W, H, 120);
    const X = (p) => W / 2 + p.x, Y = (p) => H / 2 - p.y, { bad } = Segment.tangles(data.edges, pts);
    data.edges.forEach(([a, b], i) => {
      c.strokeStyle = bad.has(i) ? "#ff8a70" : "#c9f0d5"; c.lineWidth = bad.has(i) ? 3 : 2.5;
      line(c, X(pts[a]), Y(pts[a]), X(pts[b]), Y(pts[b]));
    });
    pts.forEach((p, i) => { c.fillStyle = i === sel ? "#ffd84a" : "#ff9a2e"; star(c, X(p), Y(p), i === sel ? 23 : 19, 5, 0.5); });
  });
  const update = () => {
    cv.render();
    const n = Segment.tangles(data.edges, pts).count;
    $("#tangle-read").textContent = `Level ${level} / 10\n${n ? `Tangles: ${n}` : "All untangled"}`;
    $("#tangle-prev").disabled = level === 1; $("#tangle-next").disabled = level === 10;
  };
  const load = (l) => { level = clamp(l, 1, 10); data = makeLevel(level, LX, LY); pts = copy(data.start); sel = 0; update(); };
  const move = (i, p) => { pts[i] = { x: clamp(p.x, -LX, LX), y: clamp(p.y, -LY, LY) }; update(); };
  load(1);
  dragPoints(cv, (m) => ({ x: m.x - cv.W / 2, y: cv.H / 2 - m.y }), () => pts, (i) => { if (i >= 0) sel = i; update(); }, move);
  cv.el.addEventListener("keydown", (e) => {
    const a = ARROWS[e.key];
    if (a) { e.preventDefault(); move(sel, { x: pts[sel].x + a[0] * 20, y: pts[sel].y + a[1] * 20 }); }
    else if (e.key.toLowerCase() === "n") { sel = (sel + 1) % pts.length; update(); }
  });
  $("#tangle-prev").addEventListener("click", () => load(level - 1));
  $("#tangle-next").addEventListener("click", () => load(level + 1));
  $("#tangle-reset").addEventListener("click", () => load(level));
  $("#tangle-solve").addEventListener("click", () => { pts = copy(data.solved); update(); });
}

/* ---------- Shape Protocol ---------- */
{
  const U = 90, LX = 4.25, LY = 1.75; // pixels per game unit, movement limits
  const SHAPE = [[-60, -16], [8, -16], [8, -38], [60, 0], [8, 38], [8, 16], [-60, 16]];
  let me, goal, done = false;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const cv = makeCanvas("#trs", (c, W, H) => {
    grid(c, W, H, U);
    const arrow = (o, fill, stroke) => {
      c.save();
      c.translate(W / 2 + o.x * U, H / 2 - o.y * U); c.rotate(-rad(o.r)); c.scale(o.s, o.s);
      c.beginPath(); SHAPE.forEach(([x, y]) => c.lineTo(x, y)); c.closePath();
      c.fillStyle = fill; c.fill(); c.lineWidth = 3 / o.s; c.strokeStyle = stroke; c.stroke();
      c.restore();
    };
    arrow(goal, "#5b3a14", "#ffb52e");
    arrow(me, done ? "#19f0f5" : "#19f0f5aa", "#ffffff");
  });
  const update = () => {
    const pos = Math.hypot(me.x - goal.x, me.y - goal.y), rot = Math.abs(deltaAngle(me.r, goal.r)), sc = Math.hypot(me.s - goal.s, me.s - goal.s);
    const ok = [pos <= 0.1, rot <= 2, sc <= 0.05], mark = (b) => (b ? "✓" : "✗");
    done = ok.every(Boolean);
    cv.render();
    $("#trs-read").textContent = `${mark(ok[0])} Position error ${pos.toFixed(2)} u\n${mark(ok[1])} Rotation error ${rot.toFixed(0)}°\n${mark(ok[2])} Scale error ${sc.toFixed(2)}`;
    $("#trs-status").textContent = done ? "Aligned!" : "Aligning";
  };
  const next = () => {
    me = { x: 0, y: 0, r: 0, s: 1 };
    do { goal = { x: Math.round((Math.random() * 6 - 3) * 4) / 4, y: Math.round((Math.random() * 2 - 1) * 4) / 4 }; } while (Math.hypot(goal.x, goal.y) < 1.5);
    goal.r = (pick([-1, 1]) * pick([30, 45, 60, 75, 90]) + 360) % 360;
    goal.s = pick([0.7, 0.8, 1.2, 1.3, 1.4]);
    update();
  };
  const ACT = {
    left: () => { me.x -= 0.25; }, right: () => { me.x += 0.25; }, up: () => { me.y += 0.25; }, down: () => { me.y -= 0.25; },
    ccw: () => { me.r += 15; }, cw: () => { me.r -= 15; }, small: () => { me.s -= 0.1; }, big: () => { me.s += 0.1; },
  };
  const act = (k) => {
    if (done) return;
    ACT[k]();
    me.x = clamp(me.x, -LX, LX); me.y = clamp(me.y, -LY, LY); me.r = (me.r + 360) % 360; me.s = clamp(Math.round(me.s * 10) / 10, 0.5, 2);
    update();
  };
  const KEYS = { arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", w: "up", arrowdown: "down", s: "down", q: "ccw", e: "cw", z: "small", x: "big" };
  document.querySelectorAll("[data-trs]").forEach((b) => b.addEventListener("click", () => act(b.dataset.trs)));
  cv.el.addEventListener("keydown", (e) => { const k = !e.ctrlKey && !e.metaKey && !e.altKey && KEYS[e.key.toLowerCase()]; if (k) { e.preventDefault(); act(k); } });
  $("#trs-next").addEventListener("click", next);
  next();
}

/* ---------- Liyab sa Kailaliman: cone attack ---------- */
{
  const U = 38; // pixels per game unit
  const foes = [[3, 1.2], [5.2, 2.6], [4.6, -1.6], [-2.2, 1.8], [-5, -0.6], [-3.4, -3.6], [1.2, -3.2], [0.6, 4.2], [8, 0.4]].map(([x, y]) => ({ x, y }));
  const charge = $("#cone-charge"), aim = $("#cone-aim");
  const values = () => { const t = charge.value / 100; return { range: lerp(2.5, 6, t), angle: lerp(50, 120, t), damage: lerp(25, 45, t) }; };
  const isHit = (f, v) => Math.hypot(f.x, f.y) <= v.range && Math.abs(deltaAngle(+aim.value, (Math.atan2(f.y, f.x) * 180) / Math.PI)) <= v.angle / 2;
  const cv = makeCanvas("#cone", (c, W, H) => {
    const v = values(), X = W / 2, Y = H / 2, a = -rad(+aim.value), h = rad(v.angle / 2);
    const glow = c.createRadialGradient(X, Y, 20, X, Y, 330);
    glow.addColorStop(0, "#5b2452"); glow.addColorStop(1, "#0912300a");
    c.fillStyle = glow; c.fillRect(0, 0, W, H);
    c.beginPath(); c.moveTo(X, Y); c.arc(X, Y, v.range * U, a - h, a + h); c.closePath();
    c.fillStyle = "#ffa52e88"; c.fill(); c.strokeStyle = "#ffc25c"; c.lineWidth = 3; c.stroke();
    foes.forEach((f) => {
      const hit = isHit(f, v), x = X + f.x * U, y = Y - f.y * U;
      c.fillStyle = hit ? "#ff5a4a" : "#7d55c9"; c.fillRect(x - 13, y - 13, 26, 26);
      if (hit) { c.strokeStyle = "#fff"; c.lineWidth = 3; c.strokeRect(x - 17, y - 17, 34, 34); }
    });
    c.fillStyle = "#fff4b0"; c.fillRect(X - 15, Y - 15, 30, 30);
  });
  const update = () => {
    const v = values(), n = foes.filter((f) => isHit(f, v)).length;
    $("#cone-read").textContent = `Range ${v.range.toFixed(1)} units\nCone angle ${v.angle.toFixed(0)}°\nDamage ${v.damage.toFixed(0)}\nEnemies hit: ${n}`;
    cv.render();
  };
  const point = (e) => { const p = cv.at(e); aim.value = Math.round((Math.atan2(cv.H / 2 - p.y, p.x - cv.W / 2) * 180) / Math.PI); update(); };
  cv.el.addEventListener("pointermove", point); cv.el.addEventListener("pointerdown", point);
  charge.addEventListener("input", update); aim.addEventListener("input", update);
  update();
}

/* ---------- Top Ako: jump arc ---------- */
{
  const G = 20, DELAY = 0.03, KAPRE = 1.63; // values from the game's JumpConfig
  const slider = $("#jump-speed"), go = $("#jump-go");
  let clock = null; // seconds since the jump was pressed
  const calc = () => {
    const v = +slider.value, h = lerp(1.3, 2.6, (v - 4) / 8), t = 2 * Math.sqrt((2 * h) / G);
    return { v, h, v0: Math.sqrt(2 * G * h), t, total: t + DELAY, length: v * (t + DELAY) };
  };
  const heightAt = (s, j) => { const q = clamp(s - DELAY, 0, j.t); return j.v0 * q - 0.5 * G * q * q; };
  const cv = makeCanvas("#jump", (c, W, H, px) => {
    const j = calc(), S = 66, ground = 400, X0 = 60;
    c.fillStyle = "#b9ecff"; c.fillRect(0, 0, W, H);
    c.fillStyle = "#8d8d95"; c.fillRect(0, ground, W, H - ground);
    c.fillStyle = "#c4c4c9"; c.fillRect(0, ground, W, 10);
    const apexX = X0 + j.v * (DELAY + j.t / 2) * S;
    // The crouching player, as tall as the game's Kapre, under the top of the arc.
    c.fillStyle = "#0b1d48"; c.beginPath(); c.roundRect(apexX - 26, ground - KAPRE * S, 52, KAPRE * S, [24, 24, 0, 0]); c.fill();
    c.strokeStyle = "#e0410f"; c.lineWidth = 4; c.setLineDash([10, 8]); c.beginPath();
    for (let i = 0; i <= 60; i++) { const s = (j.total * i) / 60; c.lineTo(X0 + j.v * s * S, ground - heightAt(s, j) * S); }
    c.stroke(); c.setLineDash([]);
    c.fillStyle = "#0b1d48"; c.textAlign = "center"; c.font = `600 ${Math.max(18, 12 * px)}px "Open Sans", sans-serif`;
    c.fillText(`${j.h.toFixed(2)} m`, apexX, ground - j.h * S - 16);
    const s = clock === null ? 0 : clock, x = X0 + j.v * s * S, y = ground - heightAt(s, j) * S;
    c.fillStyle = "#ff5a26"; c.beginPath(); c.arc(x, y - 16, 16, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#fff"; c.lineWidth = 3; c.stroke();
  });
  const update = () => {
    const j = calc(), gap = j.h - KAPRE;
    $("#jump-read").textContent = `Speed ${j.v.toFixed(1)} m/s\nJump height ${j.h.toFixed(2)} m\nLaunch velocity ${j.v0.toFixed(2)} m/s\nTime in the air ${j.t.toFixed(2)} s\nJump length ${j.length.toFixed(2)} m\n${gap >= 0 ? `Top of the arc is ${gap.toFixed(2)} m above the Kapre` : "Too low to clear the Kapre"}`;
    cv.render();
  };
  slider.addEventListener("input", () => { clock = null; update(); });
  go.addEventListener("click", () => {
    const begin = performance.now(), run = clock = 0;
    go.disabled = true; slider.disabled = true;
    const tick = (now) => {
      clock = Math.min(calc().total, run + Math.max(0, now - begin) / 1000);
      cv.render();
      if (clock < calc().total) requestAnimationFrame(tick);
      else { go.disabled = false; slider.disabled = false; }
    };
    requestAnimationFrame(tick);
  });
  update();
}
