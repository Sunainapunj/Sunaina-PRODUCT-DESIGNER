/* Gradient carousel — dependency-free 3D card carousel that tints the whole background
   from the dominant colours of the cards. Drag, wheel, arrow keys or buttons; inertia + snap; loops.
   Built from the public behaviour/props of the React Bits "Gradient Carousel" (no vendor code used).

   GradientCarousel.mount(host, { slides:[{kicker,title,caption,image,alt,href}], label, startIndex,
     maxRotationDegrees:28, maxDepthPx:140, minScale:.92, cardGap:28, frictionFactor:.9,
     wheelSensitivity:.6, dragSensitivity:1, backgroundBlur:24, gradientSize:.65, gradientIntensity:.7,
     cardAspectRatio:.8, enableKeyboard:true, background:"#0e0e10", ink:"#f3ede4", onChange(i), onActivate(slide,i) })
   -> { go(i), index(), destroy() } */
(function (global) {
  "use strict";
  var CSS =
    ".gc-root{position:relative;width:100%;height:100%;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:grab;font-family:Georgia,'Times New Roman',serif}" +
    ".gc-root.gc-drag{cursor:grabbing}" +
    ".gc-bg{position:absolute;inset:-12%;pointer-events:none}" +
    ".gc-bg i{position:absolute;border-radius:50%;will-change:background}" +
    ".gc-stage{position:absolute;inset:0;perspective:1400px;perspective-origin:50% 48%}" +
    ".gc-card{position:absolute;left:50%;top:48%;margin:0;border-radius:18px;overflow:hidden;will-change:transform;backface-visibility:hidden;box-shadow:0 30px 60px -24px rgba(0,0,0,.65),0 0 0 1px rgba(255,255,255,.08);background:#222}" +
    ".gc-card img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;-webkit-user-drag:none}" +
    ".gc-card::after{content:'';position:absolute;inset:0;background:#000;opacity:var(--gc-dim,0);pointer-events:none}" +
    ".gc-ui{position:absolute;inset:0;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(64px,10svh,96px) clamp(16px,4vw,48px) clamp(18px,4svh,36px)}" +
    ".gc-head{text-align:center;text-shadow:0 2px 18px rgba(0,0,0,.35)}" +
    ".gc-kick{font:600 11px/1 system-ui,-apple-system,Segoe UI,sans-serif;letter-spacing:.24em;text-transform:uppercase;opacity:.75}" +
    ".gc-title{margin:10px 0 0;font-weight:400;font-size:clamp(28px,5.4vw,58px);line-height:1.05;letter-spacing:-.01em;min-height:1.1em}" +
    ".gc-title span{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em}" +
    ".gc-title i{display:inline-block;font-style:normal;transform:translateY(105%);animation:gcRise .6s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(var(--i)*28ms)}" +
    "@keyframes gcRise{to{transform:none}}" +
    ".gc-foot{display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:14px}" +
    ".gc-cap{font:400 clamp(13px,1.5vw,15px)/1.45 system-ui,-apple-system,Segoe UI,sans-serif;opacity:.85;max-width:34ch;min-height:2.9em;text-shadow:0 1px 12px rgba(0,0,0,.4)}" +
    ".gc-mid{display:flex;flex-direction:column;align-items:center;gap:12px;pointer-events:auto}" +
    ".gc-nav{display:flex;align-items:center;gap:12px}" +
    ".gc-btn{pointer-events:auto;width:44px;height:44px;border-radius:50%;border:1px solid currentColor;background:rgba(0,0,0,.18);color:inherit;display:grid;place-items:center;cursor:pointer;opacity:.9;transition:opacity .2s,transform .2s,background .2s}" +
    ".gc-btn:hover{opacity:1;background:rgba(255,255,255,.18)}.gc-btn:active{transform:scale(.94)}" +
    ".gc-btn:focus-visible{outline:2px solid currentColor;outline-offset:3px}" +
    ".gc-count{font:500 13px/1 system-ui,sans-serif;letter-spacing:.12em;min-width:5.5ch;text-align:center;font-variant-numeric:tabular-nums}" +
    ".gc-bar{width:min(220px,50vw);height:2px;background:rgba(255,255,255,.3);border-radius:2px;overflow:hidden}" +
    ".gc-bar b{display:block;height:100%;width:100%;background:currentColor;transform-origin:left;transform:scaleX(.1);transition:transform .45s cubic-bezier(.2,.8,.2,1)}" +
    ".gc-act{justify-self:end;pointer-events:auto}" +
    ".gc-cta{color:var(--gc-bg);background:var(--gc-ink);display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:999px;text-decoration:none;font:600 13px/1 system-ui,sans-serif;letter-spacing:.04em;cursor:pointer}" +
    ".gc-cta[hidden]{display:none}" +
    "@media(max-width:640px){.gc-foot{grid-template-columns:1fr;justify-items:center;text-align:center}.gc-cap{max-width:30ch;min-height:0}.gc-act{justify-self:center}}" +
    "@media(prefers-reduced-motion:reduce){.gc-title i{animation:none;transform:none}.gc-bar b{transition:none}}";
  function injectCSS() {
    if (document.getElementById("gc-css")) return;
    var st = document.createElement("style"); st.id = "gc-css"; st.textContent = CSS; document.head.appendChild(st);
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function mod(a, n) { return ((a % n) + n) % n; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function offsetOf(i, pos, n) { var d = mod(i - pos, n); return d >= n / 2 ? d - n : d; }

  /* dominant colour: bucket pixels of a tiny copy by hue/lightness, weight by saturation */
  function dominant(img) {
    try {
      var c = document.createElement("canvas"); c.width = c.height = 24;
      var x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, 24, 24);
      var d = x.getImageData(0, 0, 24, 24).data, b = {}, best = null, bw = -1;
      for (var i = 0; i < d.length; i += 4) {
        var r = d[i], g = d[i + 1], bl = d[i + 2], mx = Math.max(r, g, bl), mn = Math.min(r, g, bl);
        var l = (mx + mn) / 510, s = mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
        if (l < .12 || l > .92) continue;
        var k = (r >> 5) + "," + (g >> 5) + "," + (bl >> 5), w = .2 + s * s;
        var o = b[k] || (b[k] = { w: 0, r: 0, g: 0, b: 0 });
        o.w += w; o.r += r * w; o.g += g * w; o.b += bl * w;
        if (o.w > bw) { bw = o.w; best = o; }
      }
      if (best) return [best.r / best.w, best.g / best.w, best.b / best.w];
    } catch (e) { }
    return null;
  }
  function lerpC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgba(c, a) { return "rgba(" + (c[0] | 0) + "," + (c[1] | 0) + "," + (c[2] | 0) + "," + a + ")"; }

  var ICON_L = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var ICON_R = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  function mount(host, o) {
    injectCSS();
    var slides = o.slides || [], n = slides.length;
    var P = {
      rot: o.maxRotationDegrees == null ? 28 : o.maxRotationDegrees, depth: o.maxDepthPx == null ? 140 : o.maxDepthPx,
      minScale: o.minScale == null ? .92 : o.minScale, gap: o.cardGap == null ? 28 : o.cardGap,
      fric: o.frictionFactor == null ? .9 : o.frictionFactor, wheel: o.wheelSensitivity == null ? .6 : o.wheelSensitivity,
      dragS: o.dragSensitivity == null ? 1 : o.dragSensitivity, blur: o.backgroundBlur == null ? 24 : o.backgroundBlur,
      gsize: o.gradientSize == null ? .65 : o.gradientSize, gint: o.gradientIntensity == null ? .7 : o.gradientIntensity,
      aspect: o.cardAspectRatio == null ? .8 : o.cardAspectRatio, keys: o.enableKeyboard !== false
    };
    var bg = o.background || "#0e0e10", ink = o.ink || "#f3ede4";
    host.innerHTML = "";
    var root = document.createElement("div");
    root.className = "gc-root"; root.style.background = bg; root.style.color = ink;
    root.style.setProperty("--gc-bg", bg); root.style.setProperty("--gc-ink", ink);
    root.setAttribute("role", "region"); root.setAttribute("aria-roledescription", "carousel"); root.setAttribute("aria-label", o.label || "Carousel");
    root.innerHTML =
      '<div class="gc-bg" aria-hidden="true" style="filter:blur(' + P.blur + 'px)"><i></i><i></i><i></i></div>' +
      '<div class="gc-stage" aria-hidden="true"></div>' +
      '<div class="gc-ui"><div class="gc-head"><div class="gc-kick"></div><h2 class="gc-title" aria-live="polite"></h2></div>' +
      '<div class="gc-foot"><p class="gc-cap"></p>' +
      '<div class="gc-mid"><div class="gc-nav"><button type="button" class="gc-btn gc-prev" aria-label="Previous">' + ICON_L + '</button>' +
      '<div class="gc-count" aria-hidden="true"></div><button type="button" class="gc-btn gc-next" aria-label="Next">' + ICON_R + '</button></div>' +
      '<div class="gc-bar" aria-hidden="true"><b></b></div></div>' +
      '<div class="gc-act"><a class="gc-cta" href="#">Open case study →</a></div></div></div>';
    host.appendChild(root);
    var q = function (s) { return root.querySelector(s); };
    var stage = q(".gc-stage"), blobs = [].slice.call(root.querySelectorAll(".gc-bg i")),
      kickEl = q(".gc-kick"), titleEl = q(".gc-title"), capEl = q(".gc-cap"), countEl = q(".gc-count"), barEl = q(".gc-bar b"), cta = q(".gc-cta");

    var cards = slides.map(function (s) {
      var el = document.createElement("div"); el.className = "gc-card";
      var img = new Image(); img.alt = s.alt || s.title || ""; img.draggable = false; img.decoding = "async";
      el.appendChild(img); stage.appendChild(el);
      return { el: el, img: img };
    });
    var cols = slides.map(function () { return [120, 100, 200]; });
    cards.forEach(function (c, i) {
      c.img.onload = function () { var d = dominant(c.img); if (d) cols[i] = d; paint(); };
      c.img.src = slides[i].image;
    });

    var st = { pos: o.startIndex || 0, vel: 0, target: null, w: 0, h: 0, raf: 0, drag: null, dead: false, active: -1 };
    var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    function setActive(i) {
      if (i === st.active) return; st.active = i;
      var s = slides[i] || {};
      kickEl.textContent = s.kicker || ""; capEl.textContent = s.caption || "";
      titleEl.setAttribute("aria-label", s.title || "");
      titleEl.innerHTML = String(s.title || "").split(" ").map(function (w, wi, a) {
        return '<span aria-hidden="true">' + w.split("").map(function (ch, ci) { return '<i style="--i:' + (wi * 3 + ci) + '">' + esc(ch) + "</i>"; }).join("") + "</span>" + (wi < a.length - 1 ? " " : "");
      }).join("");
      countEl.textContent = String(i + 1).padStart(2, "0") + " / " + String(n).padStart(2, "0");
      barEl.style.transform = "scaleX(" + ((i + 1) / n) + ")";
      if (s.href) { cta.hidden = false; cta.setAttribute("href", s.href); } else cta.hidden = true;
      if (o.onChange) o.onChange(i);
    }

    function dims() {
      var r = root.getBoundingClientRect(); st.w = Math.max(1, r.width); st.h = Math.max(1, r.height);
      var ch = Math.min(st.h * (st.w < 640 ? .44 : .56), (st.w * (st.w < 640 ? .66 : .5)) / P.aspect);
      st.ch = ch; st.cw = ch * P.aspect; st.step = st.cw + P.gap;
      cards.forEach(function (c) { c.el.style.width = st.cw + "px"; c.el.style.height = st.ch + "px"; c.el.style.marginLeft = -st.cw / 2 + "px"; c.el.style.marginTop = -st.ch / 2 + "px"; });
    }

    function paint() {
      var i0 = Math.floor(st.pos), f = st.pos - i0;
      var ca = cols[mod(i0, n)], cb = cols[mod(i0 + 1, n)], c = lerpC(ca, cb, f), cc = lerpC(cb, cols[mod(i0 + 2, n)], f), cz = lerpC(cols[mod(i0 - 1, n)], ca, f);
      var sz = Math.round(Math.max(st.w, st.h) * P.gsize);
      var pts = [[.5, .42, c], [.12, .8, cz], [.9, .2, cc]];
      blobs.forEach(function (b, k) {
        var pt = pts[k]; b.style.width = b.style.height = sz + "px";
        b.style.left = pt[0] * 100 + "%"; b.style.top = pt[1] * 100 + "%"; b.style.marginLeft = b.style.marginTop = -sz / 2 + "px";
        b.style.background = "radial-gradient(circle," + rgba(pt[2], P.gint * (k ? .7 : 1)) + " 0%," + rgba(pt[2], 0) + " 68%)";
      });
      var half = Math.max(1, Math.floor((n - 1) / 2));
      cards.forEach(function (cd, i) {
        var off = offsetOf(i, st.pos, n), a = Math.abs(off), t = Math.min(1, a / 2);
        var x = off * st.step * (1 - .06 * Math.min(a, 3));
        var rot = -clamp(off, -2, 2) / 2 * P.rot;
        var z = -t * P.depth, sc = 1 - (1 - P.minScale) * Math.min(1, a);
        cd.el.style.transform = "translate3d(" + x.toFixed(1) + "px,0," + z.toFixed(1) + "px) rotateY(" + rot.toFixed(2) + "deg) scale(" + sc.toFixed(3) + ")";
        cd.el.style.zIndex = String(100 - Math.round(a * 10));
        cd.el.style.setProperty("--gc-dim", (Math.min(1, a) * .45).toFixed(2));
        cd.el.style.visibility = a > 3.2 ? "hidden" : "visible";
      });
      setActive(mod(Math.round(st.pos), n));
    }

    function frame() {
      st.raf = 0; if (st.dead) return;
      if (!st.drag) {
        if (reduced) { if (st.target != null) { st.pos = st.target; st.vel = 0; } }
        else if (st.target != null) { /* spring toward snap target */
          var d = st.target - st.pos; st.vel += d * .16; st.vel *= .72; st.pos += st.vel;
          if (Math.abs(d) < .0006 && Math.abs(st.vel) < .0006) { st.pos = st.target; st.vel = 0; st.target = st.pos; paint(); return; }
        } else { /* inertia, then snap */
          st.pos += st.vel; st.vel *= P.fric;
          if (Math.abs(st.vel) < .004) { st.target = Math.round(st.pos); }
        }
      }
      paint();
      if (st.drag || st.target == null || Math.abs(st.target - st.pos) > .0006 || Math.abs(st.vel) > .0006) st.raf = requestAnimationFrame(frame);
    }
    function kick() { if (!st.raf && !st.dead) st.raf = requestAnimationFrame(frame); }
    function go(i, rel) { st.target = rel ? Math.round(st.target != null ? st.target : st.pos) + i : i; st.vel = 0; st.drag = null; kick(); }
    function idxNow() { return mod(Math.round(st.pos), n); }

    root.addEventListener("pointerdown", function (e) {
      if (e.target.closest && e.target.closest(".gc-btn,.gc-cta")) return;
      st.drag = { x: e.clientX, y: e.clientY, p0: st.pos, lx: e.clientX, lt: performance.now(), v: 0, moved: 0 };
      st.target = null; st.vel = 0; root.classList.add("gc-drag");
      try { root.setPointerCapture(e.pointerId); } catch (_) { } kick();
    });
    root.addEventListener("pointermove", function (e) {
      var d = st.drag; if (!d) return; var now = performance.now();
      d.moved = Math.max(d.moved, Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y));
      st.pos = d.p0 - (e.clientX - d.x) * P.dragS / st.step;
      var dt = Math.max(1, now - d.lt); d.v = d.v * .7 + (-(e.clientX - d.lx) * P.dragS / st.step / dt * 16) * .3; d.lx = e.clientX; d.lt = now;
    });
    function end(e) {
      var d = st.drag; if (!d) return; st.drag = null; root.classList.remove("gc-drag");
      if (d.moved < 6 && e.type === "pointerup") {
        var rect = root.getBoundingClientRect(), off = Math.round((e.clientX - rect.left - st.w / 2) / st.step);
        if (off === 0) { var s = slides[idxNow()]; if (o.onActivate && s) o.onActivate(s, idxNow()); st.target = Math.round(st.pos); }
        else st.target = Math.round(st.pos) + off;
      } else { st.vel = clamp(d.v, -.6, .6); st.target = null; }
      kick();
    }
    root.addEventListener("pointerup", end); root.addEventListener("pointercancel", end);
    function onKey(e) {
      if (!P.keys) return;
      if (e.key === "ArrowRight") { go(1, true); e.preventDefault(); } else if (e.key === "ArrowLeft") { go(-1, true); e.preventDefault(); }
    }
    document.addEventListener("keydown", onKey);
    q(".gc-prev").addEventListener("click", function () { go(-1, true); });
    q(".gc-next").addEventListener("click", function () { go(1, true); });
    root.addEventListener("wheel", function (e) {
      var dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(dx) < 4) return;
      st.target = null; st.vel = clamp(st.vel + dx * P.wheel / st.step * .12, -.5, .5); kick();
    }, { passive: true });

    var ro = new ResizeObserver(function () { dims(); paint(); }); ro.observe(root);
    dims(); paint(); st.target = Math.round(st.pos); kick();

    return {
      go: function (i) { go(i, false); }, index: idxNow,
      destroy: function () { st.dead = true; cancelAnimationFrame(st.raf); ro.disconnect(); document.removeEventListener("keydown", onKey); host.innerHTML = ""; }
    };
  }
  global.GradientCarousel = { mount: mount };
})(window);
