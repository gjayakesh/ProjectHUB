/* ProjectHub — motion layer
   Particle constellation (brain-shaped cloud of outlined triangles), ambient
   drifting particles, scroll reveals, headline word rises, scroll-lit statement
   and a nav that hides on scroll down. Purely decorative: the form works without it. */

(() => {
  "use strict";

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---------- Split headlines into rising words ---------- */
  $$("[data-split]").forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words
      .map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`)
      .join(" ");
  });

  /* ---------- Scroll-lit statement words ---------- */
  const scrubs = $$("[data-scrub]").map((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w) => `<span class="sw">${w}</span>`).join(" ");
    return { el, words: $$(".sw", el) };
  });

  /* ---------- Reveal on enter ---------- */
  const revealTargets = $$("[data-rv], [data-split]");
  if (reduce || !("IntersectionObserver" in window)) {
    revealTargets.forEach((el) => el.classList.add("is-in"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    revealTargets.forEach((el) => io.observe(el));
    // The hero is in view on load: make sure it plays even before the observer fires.
    requestAnimationFrame(() => $$(".hero [data-split], .hero [data-rv]").forEach((el) => el.classList.add("is-in")));
  }

  /* ---------- Nav: tint after leaving the top, hide on scroll down ---------- */
  const topbar = $("#topbar");
  let lastY = window.scrollY;
  function updateNav(y) {
    topbar.classList.toggle("is-scrolled", y > 40);
    const goingDown = y > lastY + 2;
    const goingUp = y < lastY - 2;
    if (!topbar.contains(document.activeElement)) {
      if (goingDown && y > 480) topbar.classList.add("is-hidden");
      else if (goingUp || y <= 480) topbar.classList.remove("is-hidden");
    }
    lastY = y;
  }
  topbar.addEventListener("focusin", () => topbar.classList.remove("is-hidden"));

  /* ---------- Scroll-linked work, batched per frame ---------- */
  const hero = $("#hero");
  const heroCopy = $(".hero__copy");
  const scrollCue = $(".scroll-cue");
  let heroProgress = 0;

  function onScrollFrame() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    updateNav(y);

    // Hero progress: 0 at top, 1 once the hero has mostly scrolled away
    if (hero && hero.offsetParent !== null) {
      const r = hero.getBoundingClientRect();
      heroProgress = clamp(-r.top / r.height);
      if (!reduce && heroCopy) {
        heroCopy.style.transform = `translate3d(0, ${(-heroProgress * 90).toFixed(1)}px, 0)`;
        heroCopy.style.opacity = String(clamp(1 - heroProgress * 1.15).toFixed(3));
        if (scrollCue) scrollCue.style.opacity = String(clamp(1 - heroProgress * 4).toFixed(3));
      }
    } else {
      heroProgress = 1;
    }

    // Statement words light up as the paragraph travels through the viewport
    if (!reduce) {
      scrubs.forEach(({ el, words }) => {
        const r = el.getBoundingClientRect();
        const p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.32));
        const lit = Math.round(p * words.length);
        words.forEach((w, i) => w.classList.toggle("is-lit", i < lit));
      });
    }
  }

  let ticking = false;
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          onScrollFrame();
          if (reduce) drawFrame(0);
        });
      }
    },
    { passive: true }
  );

  /* ---------- Constellation canvas ---------- */
  const canvas = $("#field");
  const ctx = canvas && canvas.getContext("2d");
  const anchor = $(".hero__visual");
  const COLORS = ["#8052ff", "#a98bff", "#ffb829", "#2fd3b0", "#ff4fd8", "#4f8bff", "#ff7a45"];
  const LEVELS = 4; // alpha buckets per colour, so we stroke ~28 paths per frame
  let W = 0, H = 0, dpr = 1;
  let brain = [];
  let dust = [];
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const t0 = performance.now();

  function makeTri(size) {
    const a = rand(0, Math.PI * 2);
    return [Math.cos(a), Math.sin(a), Math.cos(a + 2.094), Math.sin(a + 2.094), Math.cos(a + 4.189), Math.sin(a + 4.189)].map((v) => v * size);
  }

  function colourFor(x, y) {
    // Bands of colour sweep across the cloud, with jitter, so it reads as a spectrum
    const band = ((Math.atan2(y, x) + Math.PI) / (Math.PI * 2)) * COLORS.length + rand(-1, 1.2);
    return ((Math.floor(band) % COLORS.length) + COLORS.length) % COLORS.length;
  }

  function buildBrain(n) {
    const pts = [];
    let guard = 0;
    const push = (x, y, z) => {
      const len = Math.hypot(x, y, z) || 1;
      const s = rand(1.6, 3.8);
      pts.push({
        x, y, z, s,
        tri: makeTri(1),
        c: colourFor(x, y),
        tw: rand(0, Math.PI * 2),
        sp: rand(0.5, 1.7),
        dx: x / len + rand(-0.5, 0.5),
        dy: y / len + rand(-0.5, 0.5) - 0.2,
        dz: z / len + rand(-0.5, 0.5),
      });
    };
    // Cerebrum: a lumpy ellipsoid, denser near its surface, striped by folds
    while (pts.length < n * 0.88 && guard++ < n * 80) {
      const x = rand(-1, 1), y = rand(-1, 1), z = rand(-1, 1);
      const yy = y > 0 ? y * 1.38 : y;
      const ang = Math.atan2(yy, x);
      const bump = 1 + 0.07 * Math.sin(ang * 6 + 0.6) + 0.045 * Math.sin(ang * 13 + 2.1);
      const d = Math.sqrt(x * x + (yy / 0.74) ** 2 + (z / 0.66) ** 2) / bump;
      if (d > 1) continue;
      if (Math.random() > 0.12 + 0.88 * d * d * d) continue;
      const fold = Math.abs(Math.sin(x * 9 + Math.sin(y * 5) * 1.7 + z * 2.5));
      if (Math.random() > 0.3 + 0.7 * fold) continue;
      push(x, y * 0.98, z);
    }
    // Cerebellum: a small striped lobe tucked under the back
    guard = 0;
    while (pts.length < n && guard++ < n * 80) {
      const x = rand(-1, 1), y = rand(-1, 1), z = rand(-1, 1);
      if (x * x + y * y + z * z > 1) continue;
      if (Math.abs(Math.sin(y * 16)) < 0.45) continue;
      push(0.5 + x * 0.3, 0.52 + y * 0.17, z * 0.42);
    }
    return pts;
  }

  function buildDust() {
    const count = Math.round(clamp((W * H) / 9000, 60, 220));
    dust = Array.from({ length: count }, () => ({
      x: rand(0, W),
      y: rand(0, H),
      f: rand(0.15, 0.6), // parallax depth
      vx: rand(-0.06, 0.06),
      s: rand(1.4, 3.2),
      tri: makeTri(1),
      c: Math.floor(rand(0, COLORS.length)),
      a: rand(0.12, 0.42),
      tw: rand(0, Math.PI * 2),
    }));
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = W < 760 ? 900 : 1700;
    if (brain.length !== want) brain = buildBrain(want);
    buildDust();
  }

  const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));

  function drawFrame(now) {
    if (!ctx) return;
    const t = reduce ? 0 : (now - t0) / 1000;
    const y = window.scrollY;
    ctx.clearRect(0, 0, W, H);

    const paths = Array.from({ length: COLORS.length * LEVELS }, () => new Path2D());
    const addTri = (bucket, sx, sy, tri, size) => {
      const p = paths[bucket];
      p.moveTo(sx + tri[0] * size, sy + tri[1] * size);
      p.lineTo(sx + tri[2] * size, sy + tri[3] * size);
      p.lineTo(sx + tri[4] * size, sy + tri[5] * size);
      p.closePath();
    };

    /* Ambient field: slow drift, parallax against scroll */
    for (const d of dust) {
      if (!reduce) d.x += d.vx;
      if (d.x < -10) d.x = W + 10;
      if (d.x > W + 10) d.x = -10;
      const span = H + 40;
      const sy = ((((d.y - y * d.f) % span) + span) % span) - 20;
      const alpha = d.a * (0.7 + 0.3 * Math.sin(t * 1.3 + d.tw));
      const lvl = Math.min(LEVELS - 1, Math.floor(alpha * LEVELS));
      addTri(d.c * LEVELS + lvl, d.x, sy, d.tri, d.s);
    }

    /* Brain constellation, anchored to the hero visual slot */
    const visible = anchor && anchor.getClientRects().length > 0;
    if (visible) {
      const r = anchor.getBoundingClientRect();
      const p = reduce ? 0 : heroProgress;
      const build = reduce ? 0 : 1 - easeOutExpo(clamp((now - t0 - 200) / 2600));
      if (r.bottom > -H * 0.6 && p < 1) {
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const R = Math.min(r.width, r.height) * 0.56;

        mouse.x += (mouse.tx - mouse.x) * 0.04;
        mouse.y += (mouse.ty - mouse.y) * 0.04;
        const yaw = Math.sin(t * 0.16) * 0.38 + mouse.x * 0.35 + p * 1.6 - build * 1.2;
        const pitch = Math.sin(t * 0.11) * 0.08 + mouse.y * 0.18;
        const cyw = Math.cos(yaw), syw = Math.sin(yaw);
        const cp = Math.cos(pitch), sp = Math.sin(pitch);
        const breathe = 1 + Math.sin(t * 0.8) * 0.012;
        const fade = 1 - p * 0.85;
        const scatterBase = p * p * 2.6 + build * 2.8;

        for (const q of brain) {
          const k = scatterBase * q.sp;
          let x = q.x * breathe + q.dx * k;
          let yv = q.y * breathe + q.dy * k;
          let z = q.z * breathe + q.dz * k;
          const x1 = x * cyw - z * syw;
          const z1 = x * syw + z * cyw;
          const y1 = yv * cp - z1 * sp;
          const z2 = yv * sp + z1 * cp;
          const persp = 2.8 / (2.8 + z2);
          const sx = cx + x1 * R * persp;
          const sy = cy + y1 * R * persp;
          if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;
          const depth = clamp((1 - z2) / 2);
          const alpha = (0.3 + 0.7 * depth) * (0.72 + 0.28 * Math.sin(t * 2.1 + q.tw)) * fade * (1 - build * 0.7);
          if (alpha < 0.03) continue;
          const lvl = Math.min(LEVELS - 1, Math.floor(alpha * LEVELS));
          addTri(q.c * LEVELS + lvl, sx, sy, q.tri, q.s * persp);
        }
      }
    }

    ctx.lineWidth = 1;
    ctx.lineJoin = "miter";
    for (let c = 0; c < COLORS.length; c++) {
      ctx.strokeStyle = COLORS[c];
      for (let l = 0; l < LEVELS; l++) {
        ctx.globalAlpha = (l + 1) / LEVELS;
        ctx.stroke(paths[c * LEVELS + l]);
      }
    }
    ctx.globalAlpha = 1;
  }

  let running = false;
  function loop(now) {
    if (!running) return;
    drawFrame(now);
    requestAnimationFrame(loop);
  }
  function start() {
    if (running || reduce) return;
    running = true;
    requestAnimationFrame(loop);
  }

  if (ctx) {
    resize();
    window.addEventListener("resize", () => {
      resize();
      onScrollFrame();
      if (reduce) drawFrame(0);
    });
    window.addEventListener(
      "pointermove",
      (e) => {
        mouse.tx = (e.clientX / W) * 2 - 1;
        mouse.ty = (e.clientY / H) * 2 - 1;
      },
      { passive: true }
    );
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) running = false;
      else start();
    });
    // Re-anchor when the success view swaps the hero out (or back in)
    new MutationObserver(() => {
      onScrollFrame();
      if (reduce) drawFrame(0);
    }).observe($(".intro"), { attributes: true, attributeFilter: ["hidden"] });
  }

  onScrollFrame();
  // Browsers restore the scroll position after load without firing a scroll event
  window.addEventListener("load", () => {
    lastY = window.scrollY;
    onScrollFrame();
    if (reduce) drawFrame(0);
  });
  if (reduce) drawFrame(0);
  else start();
})();
