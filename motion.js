/* ProjectHub — motion layer
   - Particle brain: thousands of outlined triangles on the surface of an anatomical
     brain (cerebrum, temporal lobes, cerebellum, stem), with folds traced by noise,
     rim-lit amber/violet edges and additive glow.
   - Ambient field: small drifting triangles plus a few large ones, parallax on scroll.
   - Smooth (inertial) wheel scrolling on mouse/trackpad devices.
   - Scroll reveals, rising headline words, scroll-lit statement, auto-hiding nav.
   Purely decorative: the form works without it. Honors prefers-reduced-motion. */

(() => {
  "use strict";

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ======================================================================
     Text: split headlines into rising words, statement into scroll-lit words
     ====================================================================== */
  $$("[data-split]").forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`).join(" ");
  });

  const scrubs = $$("[data-scrub]").map((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w) => `<span class="sw">${w}</span>`).join(" ");
    return { el, words: $$(".sw", el), last: -1 };
  });

  /* ======================================================================
     Reveal on enter
     ====================================================================== */
  const revealTargets = $$("[data-rv], [data-split]");
  if (reduce || !("IntersectionObserver" in window)) {
    revealTargets.forEach((el) => el.classList.add("is-in"));
  } else {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 }
    );
    revealTargets.forEach((el) => io.observe(el));
    requestAnimationFrame(() => $$(".hero [data-split], .hero [data-rv]").forEach((el) => el.classList.add("is-in")));
  }

  /* ======================================================================
     Smooth wheel scrolling (mouse / trackpad only; touch keeps native momentum)
     ====================================================================== */
  const smoothScroll = !reduce && finePointer;
  const scroller = { target: window.scrollY, current: window.scrollY, active: false };
  const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

  if (smoothScroll) {
    window.addEventListener(
      "wheel",
      (e) => {
        if (e.ctrlKey || e.defaultPrevented) return;
        const t = e.target;
        if (t && t.closest && t.closest("textarea, select, [data-native-scroll]")) return;
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        e.preventDefault();
        const dy = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
        if (!scroller.active) scroller.target = scroller.current = window.scrollY;
        scroller.target = clamp(scroller.target + dy, 0, maxScroll());
        scroller.active = true;
      },
      { passive: false }
    );
    // Any other kind of scrolling (keys, scrollbar drag, anchor links, touch) takes over at once
    const release = () => (scroller.active = false);
    window.addEventListener("keydown", release);
    window.addEventListener("pointerdown", release);
    window.addEventListener("touchstart", release, { passive: true });
  }

  function stepScroller() {
    if (!scroller.active) {
      scroller.current = scroller.target = window.scrollY;
      return;
    }
    scroller.current = lerp(scroller.current, scroller.target, 0.085);
    if (Math.abs(scroller.target - scroller.current) < 0.4) {
      scroller.current = scroller.target;
      scroller.active = false;
    }
    window.scrollTo({ top: scroller.current, behavior: "instant" });
  }

  /* ======================================================================
     Nav: tint after leaving the top, hide while scrolling down
     ====================================================================== */
  const topbar = $("#topbar");
  let lastY = window.scrollY;
  function updateNav(y) {
    topbar.classList.toggle("is-scrolled", y > 40);
    if (!topbar.contains(document.activeElement)) {
      if (y > lastY + 4 && y > 480) topbar.classList.add("is-hidden");
      else if (y < lastY - 4 || y <= 480) topbar.classList.remove("is-hidden");
    }
    lastY = y;
  }
  topbar.addEventListener("focusin", () => topbar.classList.remove("is-hidden"));

  /* ======================================================================
     Scroll-linked DOM work (eased toward its target every frame)
     ====================================================================== */
  const hero = $("#hero");
  const heroCopy = $(".hero__copy");
  const scrollCue = $(".scroll-cue");
  let heroTarget = 0;
  let heroProgress = 0;

  function readScroll() {
    const y = window.scrollY;
    updateNav(y);
    if (hero && hero.offsetParent !== null) {
      const r = hero.getBoundingClientRect();
      heroTarget = clamp(-r.top / r.height);
    } else heroTarget = 1;
  }

  function applyScroll(ease) {
    heroProgress = ease ? lerp(heroProgress, heroTarget, 0.12) : heroTarget;
    if (Math.abs(heroProgress - heroTarget) < 0.0005) heroProgress = heroTarget;

    if (!reduce && heroCopy) {
      heroCopy.style.transform = `translate3d(0, ${(-heroProgress * 110).toFixed(2)}px, 0)`;
      heroCopy.style.opacity = clamp(1 - heroProgress * 1.1).toFixed(3);
      if (scrollCue) scrollCue.style.opacity = clamp(1 - heroProgress * 4).toFixed(3);
    }

    if (!reduce) {
      const vh = window.innerHeight;
      scrubs.forEach((s) => {
        const r = s.el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return;
        const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35));
        const pos = p * (s.words.length + 2);
        if (Math.abs(pos - s.last) < 0.01) return;
        s.last = pos;
        s.words.forEach((w, i) => w.style.setProperty("--lit", clamp(pos - i).toFixed(3)));
      });
    }
  }

  /* ======================================================================
     Gradient noise (for brain folds)
     ====================================================================== */
  const perm = new Uint8Array(512);
  {
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y, z) => {
    const u = (h & 15) < 8 ? x : y;
    const v = (h & 15) < 4 ? y : (h & 15) === 12 || (h & 15) === 14 ? x : z;
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
  };
  function noise(x, y, z) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = perm[X] + Y, AA = perm[A] + Z, AB = perm[A + 1] + Z;
    const B = perm[X + 1] + Y, BA = perm[B] + Z, BB = perm[B + 1] + Z;
    return lerp(
      lerp(lerp(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u),
           lerp(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u), v),
      lerp(lerp(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u),
           lerp(grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1), u), v),
      w
    );
  }

  /* ======================================================================
     Brain geometry: union of ellipsoids, surface-sampled, folds via noise ridges.
     Lateral view: +x = back of the head, +y = up, z = left/right.
     ====================================================================== */
  const PARTS = [
    // The left side (z < 0) faces the viewer, so it gets most of the particles.
    { c: [0.0, 0.14, 0.26], r: [1.02, 0.76, 0.5], w: 0.14, kind: "cortex" },   // far hemisphere
    { c: [0.0, 0.14, -0.26], r: [1.02, 0.76, 0.5], w: 0.5, kind: "cortex" },   // near hemisphere
    { c: [-0.02, -0.26, 0.36], r: [0.7, 0.32, 0.36], w: 0.04, kind: "cortex" }, // temporal lobes
    { c: [-0.02, -0.26, -0.36], r: [0.7, 0.32, 0.36], w: 0.14, kind: "cortex" },
    { c: [0.66, -0.42, 0.2], r: [0.36, 0.22, 0.26], w: 0.03, kind: "cerebellum" },
    { c: [0.66, -0.42, -0.2], r: [0.36, 0.22, 0.26], w: 0.08, kind: "cerebellum" },
    { c: [0.26, -0.78, 0], r: [0.085, 0.42, 0.085], w: 0.018, kind: "stem" },
  ];
  const insideOther = (x, y, z, self) =>
    PARTS.some((p, i) => {
      if (i === self) return false;
      const dx = (x - p.c[0]) / p.r[0], dy = (y - p.c[1]) / p.r[1], dz = (z - p.c[2]) / p.r[2];
      return dx * dx + dy * dy + dz * dz < 0.97;
    });
  const totalW = PARTS.reduce((s, p) => s + p.w, 0);
  function pickPart() {
    let r = Math.random() * totalW;
    for (let i = 0; i < PARTS.length; i++) if ((r -= PARTS[i].w) <= 0) return i;
    return 0;
  }

  function buildBrain(n) {
    const pts = [];
    let guard = 0;
    while (pts.length < n && guard++ < n * 60) {
      const pi = pickPart();
      const P = PARTS[pi];
      // random direction on the unit sphere
      let ux = rand(-1, 1), uy = rand(-1, 1), uz = rand(-1, 1);
      const ul = Math.hypot(ux, uy, uz);
      if (ul > 1 || ul < 1e-3) continue;
      ux /= ul; uy /= ul; uz /= ul;
      let x = P.c[0] + ux * P.r[0];
      let y = P.c[1] + uy * P.r[1];
      let z = P.c[2] + uz * P.r[2];
      if (insideOther(x, y, z, pi)) continue;
      // hide the flat inner wall between hemispheres (keeps a visible fissure on top)
      if (P.kind === "cortex" && Math.abs(z) < 0.12 && y > -0.1) continue;

      let nx = ux / P.r[0], ny = uy / P.r[1], nz = uz / P.r[2];
      const nl = Math.hypot(nx, ny, nz);
      nx /= nl; ny /= nl; nz /= nl;

      let keep;
      if (P.kind === "cortex") {
        // gyri: zero-crossings of domain-warped noise trace winding ridges
        const wx = x + 0.3 * noise(x * 1.4 + 11, y * 1.4, z * 1.4);
        const wy = y + 0.3 * noise(x * 1.4, y * 1.4 + 23, z * 1.4);
        const wz = z + 0.3 * noise(x * 1.4, y * 1.4, z * 1.4 + 37);
        const v = Math.abs(noise(wx * 3.4, wy * 3.4, wz * 3.4));
        const ridge = 1 - clamp(v * 4.4);
        keep = 0.06 + 0.94 * ridge * ridge * ridge;
      } else if (P.kind === "cerebellum") {
        keep = 0.15 + 0.85 * Math.pow(Math.abs(Math.sin((y - P.c[1]) * 46 + x * 6)), 6);
      } else {
        keep = 0.4;
      }
      if (Math.random() > keep) continue;

      // a little thickness so the shell glows rather than looking like a wire mesh
      const off = rand(-0.025, 0.02);
      x += nx * off; y += ny * off; z += nz * off;

      const len = Math.hypot(x, y + 0.2, z) || 1;
      pts.push({
        x, y, z, nx, ny, nz,
        s: rand(0.75, 1.25),
        rot: rand(0, Math.PI * 2),
        hue: Math.random(),
        tw: rand(0, Math.PI * 2),
        sp: rand(0.5, 1.6),
        dx: x / len + rand(-0.4, 0.4),
        dy: (y + 0.2) / len + rand(-0.4, 0.4),
        dz: z / len + rand(-0.4, 0.4),
      });
    }
    return pts;
  }

  /* ======================================================================
     Canvas
     ====================================================================== */
  const canvas = $("#field");
  const ctx = canvas && canvas.getContext("2d");
  const anchor = $(".hero__visual");
  // 0 amber, 1 gold, 2 iris, 3 lilac, 4 teal, 5 magenta, 6 pale, 7 blue
  const COLORS = ["#ffb829", "#ffd660", "#8052ff", "#b59cff", "#2fd3b0", "#ff4fd8", "#ece6ff", "#4f8bff"];
  const LEVELS = 5;
  let W = 0, H = 0, dpr = 1;
  let brain = [];
  let dust = [];
  let shards = [];
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const t0 = performance.now();

  function colourFor(q, rim, facing, wy) {
    const h = q.hue;
    if (rim > 0.72) {
      // warm amber/gold along the lower edge, violet across the crown
      if (wy < 0.15) return h < 0.6 ? 0 : h < 0.9 ? 1 : h < 0.96 ? 2 : 4;
      return h < 0.55 ? 2 : h < 0.75 ? 3 : h < 0.92 ? 0 : 5;
    }
    if (rim > 0.5) return h < 0.3 ? 2 : h < 0.48 ? 4 : h < 0.62 ? 5 : h < 0.8 ? 0 : h < 0.9 ? 7 : 3;
    if (facing > 0) return h < 0.5 ? 6 : h < 0.7 ? 3 : h < 0.8 ? 4 : h < 0.9 ? 0 : 5;
    return h < 0.5 ? 2 : h < 0.75 ? 7 : 3;
  }

  function buildField() {
    const count = Math.round(clamp((W * H) / 11000, 50, 170));
    dust = Array.from({ length: count }, () => ({
      x: rand(0, W), y: rand(0, H), f: rand(0.15, 0.55), vx: rand(-0.05, 0.05),
      s: rand(1.6, 3), rot: rand(0, 6.28), c: [0, 2, 3, 4, 5, 7][Math.floor(rand(0, 6))],
      a: rand(0.15, 0.45), tw: rand(0, 6.28),
    }));
    const big = W < 760 ? 7 : 14;
    shards = Array.from({ length: big }, () => ({
      x: rand(0, W), y: rand(0, H * 1.6), f: rand(0.25, 0.7), vx: rand(-0.08, 0.08), vy: rand(-0.05, 0.05),
      s: rand(7, W < 760 ? 13 : 19), rot: rand(0, 6.28), vr: rand(-0.004, 0.004),
      c: [0, 0, 2, 3, 4][Math.floor(rand(0, 5))], a: rand(0.3, 0.6),
    }));
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = W < 760 ? 3200 : 7500;
    if (Math.abs(brain.length - want) > want * 0.2) brain = buildBrain(want);
    buildField();
  }

  const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));

  function drawFrame(now) {
    if (!ctx) return;
    const t = reduce ? 0 : (now - t0) / 1000;
    const y = window.scrollY;
    ctx.clearRect(0, 0, W, H);

    const paths = Array.from({ length: COLORS.length * LEVELS }, () => new Path2D());
    const tri = (bucket, sx, sy, size, rot) => {
      const p = paths[bucket];
      const c = Math.cos(rot) * size, s = Math.sin(rot) * size;
      // equilateral: vertices at rot, rot+120deg, rot+240deg
      p.moveTo(sx + c, sy + s);
      p.lineTo(sx - 0.5 * c - 0.866 * s, sy - 0.5 * s + 0.866 * c);
      p.lineTo(sx - 0.5 * c + 0.866 * s, sy - 0.5 * s - 0.866 * c);
      p.closePath();
    };
    const level = (a) => Math.min(LEVELS - 1, Math.max(0, Math.floor(a * LEVELS)));
    const stroke = (composite) => {
      ctx.globalCompositeOperation = composite;
      for (let c = 0; c < COLORS.length; c++) {
        ctx.strokeStyle = COLORS[c];
        for (let l = 0; l < LEVELS; l++) {
          ctx.globalAlpha = (l + 1) / LEVELS;
          ctx.stroke(paths[c * LEVELS + l]);
          paths[c * LEVELS + l] = new Path2D();
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };
    ctx.lineJoin = "miter";

    /* Ambient particles, parallax against scroll */
    const span = H + 60;
    for (const d of dust) {
      if (!reduce) d.x += d.vx;
      if (d.x < -10) d.x = W + 10; else if (d.x > W + 10) d.x = -10;
      const sy = ((((d.y - y * d.f) % span) + span) % span) - 30;
      const a = d.a * (0.7 + 0.3 * Math.sin(t * 1.2 + d.tw));
      tri(d.c * LEVELS + level(a), d.x, sy, d.s, d.rot);
    }
    const bigSpan = H * 1.6;
    for (const b of shards) {
      if (!reduce) { b.x += b.vx; b.y += b.vy; b.rot += b.vr; }
      if (b.x < -30) b.x = W + 30; else if (b.x > W + 30) b.x = -30;
      const sy = ((((b.y - y * b.f) % bigSpan) + bigSpan) % bigSpan) - H * 0.3;
      if (sy < -30 || sy > H + 30) continue;
      tri(b.c * LEVELS + level(b.a), b.x, sy, b.s, b.rot);
    }
    ctx.lineWidth = 1.2;
    stroke("source-over");

    /* Brain, anchored to the hero visual slot */
    if (anchor && anchor.getClientRects().length) {
      const r = anchor.getBoundingClientRect();
      const p = reduce ? 0 : heroProgress;
      const build = reduce ? 0 : 1 - easeOutExpo(clamp((now - t0 - 150) / 2800));
      if (r.bottom > -H * 0.5 && p < 0.995) {
        // fit the brain (about 2.3 wide x 2.1 tall incl. stem) into the slot
        const R = Math.min(r.width / 2.5, r.height / 2.2);
        const cx = r.left + r.width * 0.5;
        const cy = r.top + r.height * 0.4;

        mouse.x = lerp(mouse.x, mouse.tx, 0.035);
        mouse.y = lerp(mouse.y, mouse.ty, 0.035);
        const yaw = -0.32 + Math.sin(t * 0.13) * 0.22 + mouse.x * 0.28 + p * 0.9 - build * 0.9;
        const pitch = 0.1 + Math.sin(t * 0.09) * 0.05 + mouse.y * 0.12;
        const cyw = Math.cos(yaw), syw = Math.sin(yaw);
        const cp = Math.cos(pitch), sp = Math.sin(pitch);
        const breathe = 1 + Math.sin(t * 0.7) * 0.01;
        // hold the shape through the first part of the scroll, then dissolve
        const fadeOut = 1 - Math.pow(p, 1.6) * 0.92;
        const scatter = p * p * p * 2.4 + build * 2.2;
        const sizeBase = clamp(R / 88, 2, 4);
        const F = 3.2;

        for (const q of brain) {
          const k = scatter * q.sp;
          const x = q.x * breathe + q.dx * k;
          const yv = q.y * breathe + q.dy * k;
          const z = q.z * breathe + q.dz * k;
          // rotate position: yaw (around y) then pitch (around x)
          const x1 = x * cyw + z * syw;
          const z1 = -x * syw + z * cyw;
          const y1 = yv * cp - z1 * sp;
          const z2 = yv * sp + z1 * cp;
          const persp = F / (F + z2);
          const sx = cx + x1 * R * persp;
          const sy = cy - y1 * R * persp;
          if (sx < -12 || sx > W + 12 || sy < -12 || sy > H + 12) continue;
          // rotate the normal the same way to get rim lighting
          const nz1 = -q.nx * syw + q.nz * cyw;
          const nz2 = q.ny * sp + nz1 * cp;
          const facing = -nz2; // > 0 faces the viewer
          const rim = 1 - Math.abs(facing);
          let a = facing > 0 ? 0.55 + rim * 0.45 : 0.05 + rim * rim * 0.45;
          if (q.y < -0.6) a *= 0.6; // the stem sits back in the dark
          a *= (0.75 + 0.25 * Math.sin(t * 1.9 + q.tw)) * fadeOut * (1 - build * 0.75);
          if (a < 0.04) continue;
          const col = colourFor(q, rim, facing, q.y);
          tri(col * LEVELS + level(a), sx, sy, sizeBase * q.s * persp, q.rot + t * 0.15);
        }
        ctx.lineWidth = 1;
        stroke("lighter");
      }
    }
  }

  /* ======================================================================
     Main loop
     ====================================================================== */
  let running = false;
  function loop(now) {
    if (!running) return;
    if (smoothScroll) stepScroller();
    readScroll();
    applyScroll(true);
    drawFrame(now);
    requestAnimationFrame(loop);
  }
  function start() {
    if (running || reduce) return;
    running = true;
    requestAnimationFrame(loop);
  }
  function staticRender() {
    readScroll();
    applyScroll(false);
    drawFrame(0);
  }

  if (ctx) {
    resize();
    window.addEventListener("resize", () => {
      resize();
      if (reduce) staticRender();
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
  }

  if (reduce) {
    window.addEventListener("scroll", () => requestAnimationFrame(staticRender), { passive: true });
    new MutationObserver(staticRender).observe($(".intro"), { attributes: true, attributeFilter: ["hidden"] });
    window.addEventListener("load", staticRender);
    staticRender();
  } else {
    readScroll();
    applyScroll(false);
    window.addEventListener("load", () => {
      lastY = window.scrollY;
      scroller.target = scroller.current = window.scrollY;
      readScroll();
      applyScroll(false);
    });
    start();
  }
})();
