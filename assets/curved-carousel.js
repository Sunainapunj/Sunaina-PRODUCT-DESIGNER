/* Curved-lens carousel — dependency-free WebGL port.
   Cards sit on one canvas: the centre card is flat, outer cards grow taller and bend away
   with a slight chromatic fringe. Drag, flick, arrow keys or buttons; settles on a spring and loops.

   CurvedCarousel.mount(host, { slides:[{kicker,title,caption,image,alt,href}], label, bend, background, ink,
                                startIndex, onChange(i), onActivate(slide,i) }) -> { destroy(), go(i), index() } */
(function (global) {
  "use strict";
  var VERT =
    "attribute vec2 aUv;uniform vec2 uRes;uniform vec4 uRect;uniform float uBend;varying vec2 vUv;varying float vN;" +
    "void main(){vUv=aUv;float lx=(aUv.x-.5)*uRect.z;float ly=(aUv.y-.5)*uRect.w;float X=uRect.x+lx;" +
    "float nx=(X-uRes.x*.5)/(uRes.x*.5);float s=1.+uBend*nx*nx;vN=nx;" +
    "float Y=uRect.y+ly*s;vec2 p=vec2(X/uRes.x*2.-1.,1.-Y/uRes.y*2.);gl_Position=vec4(p,0.,1.);}";
  var FRAG =
    "precision mediump float;uniform sampler2D uTex;uniform vec2 uSize;varying vec2 vUv;varying float vN;" +
    "float rr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}" +
    "void main(){vec2 uv=vec2(vUv.x,1.-vUv.y);float sh=vN*.012;" +
    "float r=texture2D(uTex,uv+vec2(sh,0.)).r;float g=texture2D(uTex,uv).g;float b=texture2D(uTex,uv-vec2(sh,0.)).b;" +
    "vec2 p=(vUv-.5)*uSize;float d=rr(p,uSize*.5,14.);float a=1.-smoothstep(-1.,1.,d);" +
    "float dim=1.-.38*min(1.,abs(vN)*1.1);gl_FragColor=vec4(vec3(r,g,b)*dim*a,a);}";

  function grid(cx, cy) {
    var pos = [], idx = [], x, y;
    for (y = 0; y <= cy; y++) for (x = 0; x <= cx; x++) pos.push(x / cx, y / cy);
    for (y = 0; y < cy; y++) for (x = 0; x < cx; x++) {
      var a = y * (cx + 1) + x, b = a + 1, c = a + cx + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    return { pos: new Float32Array(pos), idx: new Uint16Array(idx) };
  }
  function springStep(pos, vel, target, dt, w) {
    var a = w * w * (target - pos) - 2 * w * vel;
    vel += a * dt; pos += vel * dt;
    return [pos, vel];
  }
  function mod(a, n) { return ((a % n) + n) % n; }
  function offsetOf(i, pos, n) {
    var d = mod(i - pos, n);
    return d >= n / 2 ? d - n : d;
  }
  function cardSize(w, h) {
    var ch = Math.min(h * (w < 640 ? 0.42 : 0.54), (w * 0.62) / 0.68), cw = ch * 0.68;
    return { w: cw, h: ch };
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var CSS =
    ".cc-root{position:relative;width:100%;height:100%;overflow:hidden;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:grab}" +
    ".cc-root.cc-drag{cursor:grabbing}" +
    ".cc-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}" +
    ".cc-ui{position:absolute;inset:0;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(64px,10svh,96px) clamp(16px,4vw,48px) clamp(18px,4svh,36px);font-family:Georgia,'Times New Roman',serif}" +
    ".cc-head{text-align:center}" +
    ".cc-kick{font:600 11px/1 system-ui,-apple-system,Segoe UI,sans-serif;letter-spacing:.24em;text-transform:uppercase;opacity:.62}" +
    ".cc-title{margin:10px 0 0;font-weight:400;font-size:clamp(28px,5.4vw,58px);line-height:1.05;letter-spacing:-.01em;min-height:1.1em}" +
    ".cc-title span{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em}" +
    ".cc-title i{display:inline-block;font-style:normal;transform:translateY(105%);animation:ccRise .6s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(var(--i)*28ms)}" +
    "@keyframes ccRise{to{transform:none}}" +
    ".cc-foot{display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:14px}" +
    ".cc-cap{font:400 clamp(13px,1.5vw,15px)/1.45 system-ui,-apple-system,Segoe UI,sans-serif;opacity:.7;max-width:34ch;min-height:2.9em}" +
    ".cc-mid{display:flex;flex-direction:column;align-items:center;gap:12px;pointer-events:auto}" +
    ".cc-nav{display:flex;align-items:center;gap:12px}" +
    ".cc-btn{pointer-events:auto;width:44px;height:44px;border-radius:50%;border:1px solid currentColor;background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer;opacity:.8;transition:opacity .2s,transform .2s,background .2s}" +
    ".cc-btn:hover{opacity:1;background:rgba(127,127,127,.18)}.cc-btn:active{transform:scale(.94)}" +
    ".cc-btn:focus-visible{outline:2px solid currentColor;outline-offset:3px}" +
    ".cc-count{font:500 13px/1 system-ui,sans-serif;letter-spacing:.12em;min-width:5.5ch;text-align:center;font-variant-numeric:tabular-nums}" +
    ".cc-bar{width:min(220px,50vw);height:2px;background:rgba(127,127,127,.35);border-radius:2px;overflow:hidden}" +
    ".cc-bar b{display:block;height:100%;width:100%;background:currentColor;transform-origin:left;transform:scaleX(.1);transition:transform .45s cubic-bezier(.2,.8,.2,1)}" +
    ".cc-act{justify-self:end;pointer-events:auto}" +
    ".cc-cta{color:var(--cc-ink);display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:999px;background:currentColor;text-decoration:none;font:600 13px/1 system-ui,sans-serif;letter-spacing:.04em;cursor:pointer;border:0}" +
    ".cc-cta span{color:var(--cc-bg)}" +
    ".cc-cta[hidden]{display:none}" +
    ".cc-fallback{position:absolute;inset:0;display:none;align-items:center;justify-content:center}" +
    ".cc-fallback img{max-height:55%;max-width:70%;border-radius:14px}" +
    "@media(max-width:640px){.cc-foot{grid-template-columns:1fr;justify-items:center;text-align:center}.cc-cap{max-width:30ch;min-height:0}.cc-act{justify-self:center}}" +
    "@media(prefers-reduced-motion:reduce){.cc-title i{animation:none;transform:none}.cc-bar b{transition:none}}";
  function injectCSS() {
    if (document.getElementById("cc-css")) return;
    var st = document.createElement("style"); st.id = "cc-css"; st.textContent = CSS; document.head.appendChild(st);
  }

  var ICON_L = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var ICON_R = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  function mount(host, o) {
    injectCSS();
    var slides = o.slides || [], n = slides.length;
    var bend = o.bend == null ? 0.55 : o.bend;
    var bg = o.background || "#0e0e10", ink = o.ink || "#f3ede4";
    host.innerHTML = "";
    var root = document.createElement("div");
    root.className = "cc-root"; root.style.color = ink; root.style.background = bg; root.style.setProperty("--cc-bg", bg); root.style.setProperty("--cc-ink", ink);
    root.setAttribute("role", "region"); root.setAttribute("aria-roledescription", "carousel");
    root.setAttribute("aria-label", o.label || "Carousel");
    root.innerHTML =
      '<canvas class="cc-canvas" aria-hidden="true"></canvas>' +
      '<div class="cc-fallback"><img alt=""></div>' +
      '<div class="cc-ui"><div class="cc-head"><div class="cc-kick"></div><h2 class="cc-title" aria-live="polite"></h2></div>' +
      '<div class="cc-foot"><p class="cc-cap"></p>' +
      '<div class="cc-mid"><div class="cc-nav"><button type="button" class="cc-btn cc-prev" aria-label="Previous">' + ICON_L + '</button>' +
      '<div class="cc-count" aria-hidden="true"></div><button type="button" class="cc-btn cc-next" aria-label="Next">' + ICON_R + '</button></div>' +
      '<div class="cc-bar" aria-hidden="true"><b></b></div></div>' +
      '<div class="cc-act"><a class="cc-cta" href="#"><span>Open case study →</span></a></div></div></div>';
    host.appendChild(root);

    var canvas = root.querySelector(".cc-canvas"), kickEl = root.querySelector(".cc-kick"), titleEl = root.querySelector(".cc-title"),
      capEl = root.querySelector(".cc-cap"), countEl = root.querySelector(".cc-count"), barEl = root.querySelector(".cc-bar b"),
      cta = root.querySelector(".cc-cta"), fb = root.querySelector(".cc-fallback"), fbImg = fb.querySelector("img");
    var gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true, alpha: true });

    var st = { pos: o.startIndex || 0, vel: 0, target: o.startIndex || 0, w: 0, h: 0, dpr: 1, raf: 0, last: 0, active: -1, drag: null, dead: false };
    var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    function setActive(i) {
      if (i === st.active) return;
      st.active = i;
      var s = slides[i] || {};
      kickEl.textContent = s.kicker || "";
      capEl.textContent = s.caption || "";
      titleEl.setAttribute("aria-label", s.title || "");
      titleEl.innerHTML = String(s.title || "").split(" ").map(function (word, wi, arr) {
        var k = 0;
        return '<span aria-hidden="true">' + word.split("").map(function (ch, ci) {
          return '<i style="--i:' + (wi * 3 + ci) + '">' + esc(ch) + "</i>";
        }).join("") + "</span>" + (wi < arr.length - 1 ? " " : "");
      }).join("");
      countEl.textContent = String(i + 1).padStart(2, "0") + " / " + String(n).padStart(2, "0");
      barEl.style.transform = "scaleX(" + ((i + 1) / n) + ")";
      if (s.href) { cta.hidden = false; cta.setAttribute("href", s.href); } else { cta.hidden = true; }
      if (fbImg) { fbImg.src = s.image || ""; fbImg.alt = s.alt || s.title || ""; }
      if (o.onChange) o.onChange(i);
    }

    /* ---------- GL setup ---------- */
    var prog, bufUv, bufIdx, loc = {}, tex = [], idxCount = 0, ready = [];
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var glOK = !!gl;
    if (glOK) {
      try {
        prog = gl.createProgram();
        gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
        gl.useProgram(prog);
        var g = grid(36, 12);
        bufUv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufUv); gl.bufferData(gl.ARRAY_BUFFER, g.pos, gl.STATIC_DRAW);
        bufIdx = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufIdx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW);
        idxCount = g.idx.length;
        var a = gl.getAttribLocation(prog, "aUv"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        ["uRes", "uRect", "uBend", "uTex", "uSize"].forEach(function (k) { loc[k] = gl.getUniformLocation(prog, k); });
        gl.uniform1i(loc.uTex, 0);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        slides.forEach(function (s, i) {
          var img = new Image();
          if (!/^data:/.test(s.image || "")) img.crossOrigin = "anonymous";
          img.onload = function () {
            if (st.dead) return;
            var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            tex[i] = t; ready[i] = true; kick();
          };
          img.src = s.image;
        });
      } catch (e) { glOK = false; }
    }
    if (!glOK) { canvas.style.display = "none"; fb.style.display = "flex"; }

    function layout() {
      var r = root.getBoundingClientRect();
      st.w = Math.max(1, r.width); st.h = Math.max(1, r.height);
      st.dpr = Math.min(2, global.devicePixelRatio || 1);
      if (glOK) { canvas.width = Math.round(st.w * st.dpr); canvas.height = Math.round(st.h * st.dpr); }
      kick();
    }
    function metrics() {
      var c = cardSize(st.w, st.h);
      return { cw: c.w, ch: c.h, step: c.w * 1.08 + Math.min(40, st.w * 0.03), cy: st.h * (st.w < 640 ? 0.47 : 0.5) };
    }

    function draw() {
      if (!glOK) return;
      var m = metrics();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.uRes, st.w, st.h);
      gl.uniform1f(loc.uBend, bend);
      var order = [];
      for (var i = 0; i < n; i++) order.push({ i: i, off: offsetOf(i, st.pos, n) });
      order.sort(function (a, b) { return Math.abs(b.off) - Math.abs(a.off); });
      order.forEach(function (it) {
        if (!ready[it.i]) return;
        var cx = st.w * 0.5 + it.off * m.step;
        if (cx + m.cw < -m.cw || cx - m.cw > st.w + m.cw) return;
        gl.bindTexture(gl.TEXTURE_2D, tex[it.i]);
        gl.uniform4f(loc.uRect, cx, m.cy, m.cw, m.ch);
        gl.uniform2f(loc.uSize, m.cw, m.ch);
        gl.drawElements(gl.TRIANGLES, idxCount, gl.UNSIGNED_SHORT, 0);
      });
    }

    function frame(t) {
      st.raf = 0;
      if (st.dead) return;
      var dt = Math.min(0.033, (t - (st.last || t)) / 1000 || 0.016); st.last = t;
      if (!st.drag) {
        if (reduced) { st.pos = st.target; st.vel = 0; }
        else { var r = springStep(st.pos, st.vel, st.target, dt, 11); st.pos = r[0]; st.vel = r[1]; }
      }
      setActive(mod(Math.round(st.pos), n));
      draw();
      var moving = st.drag || Math.abs(st.target - st.pos) > 0.0005 || Math.abs(st.vel) > 0.0005;
      if (moving) st.raf = requestAnimationFrame(frame);
      else { st.pos = st.target; st.last = 0; draw(); }
    }
    function kick() { if (!st.raf && !st.dead) st.raf = requestAnimationFrame(frame); }

    function go(i, rel) {
      st.target = rel ? Math.round(st.target) + i : i; st.drag = null; kick();
    }
    function idxNow() { return mod(Math.round(st.pos), n); }

    /* ---------- input ---------- */
    root.addEventListener("pointerdown", function (e) {
      if (e.target.closest && e.target.closest(".cc-btn,.cc-cta")) return;
      st.drag = { x: e.clientX, y: e.clientY, p0: st.pos, lx: e.clientX, lt: performance.now(), v: 0, moved: 0 };
      root.classList.add("cc-drag");
      try { root.setPointerCapture(e.pointerId); } catch (_) { }
      kick();
    });
    root.addEventListener("pointermove", function (e) {
      var d = st.drag; if (!d) return;
      var m = metrics(), now = performance.now();
      d.moved = Math.max(d.moved, Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y));
      st.pos = d.p0 - (e.clientX - d.x) / m.step;
      var dtm = Math.max(1, now - d.lt);
      d.v = d.v * 0.7 + (-(e.clientX - d.lx) / m.step / dtm * 1000) * 0.3;
      d.lx = e.clientX; d.lt = now;
    });
    function end(e) {
      var d = st.drag; if (!d) return;
      st.drag = null; root.classList.remove("cc-drag");
      var m = metrics();
      if (d.moved < 6 && e.type === "pointerup") {
        var rect = root.getBoundingClientRect();
        var off = Math.round((e.clientX - rect.left - st.w * 0.5) / m.step);
        if (off === 0) {
          var s = slides[idxNow()];
          if (o.onActivate && s) o.onActivate(s, idxNow());
          st.target = Math.round(st.pos);
        } else st.target = Math.round(st.pos) + off;
      } else {
        st.vel = d.v;
        st.target = Math.round(st.pos + d.v * 0.22);
      }
      kick();
    }
    root.addEventListener("pointerup", end);
    root.addEventListener("pointercancel", end);

    function onKey(e) {
      if (e.key === "ArrowRight") { go(1, true); e.preventDefault(); }
      else if (e.key === "ArrowLeft") { go(-1, true); e.preventDefault(); }
    }
    document.addEventListener("keydown", onKey);
    root.querySelector(".cc-prev").addEventListener("click", function () { go(-1, true); });
    root.querySelector(".cc-next").addEventListener("click", function () { go(1, true); });
    root.addEventListener("wheel", function (e) {
      var dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(dx) < 12) return;
      if (st.wl && performance.now() - st.wl < 380) return;
      st.wl = performance.now(); go(dx > 0 ? 1 : -1, true);
    }, { passive: true });

    var ro = new ResizeObserver(layout); ro.observe(root);
    layout();
    setActive(mod(Math.round(st.pos), n));
    kick();

    return {
      go: function (i) { go(i, false); },
      index: idxNow,
      resize: layout,
      destroy: function () {
        st.dead = true; cancelAnimationFrame(st.raf); ro.disconnect();
        document.removeEventListener("keydown", onKey);
        if (glOK) { tex.forEach(function (t) { gl.deleteTexture(t); }); var ext = gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); }
        host.innerHTML = "";
      }
    };
  }
  global.CurvedCarousel = { mount: mount };
})(window);
