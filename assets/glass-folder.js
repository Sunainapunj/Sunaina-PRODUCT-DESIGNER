/* Glass Folder — plain-JS port of the "glass-folder-cards" React component.
   A back panel (cover image), the files inside, and a frosted-glass front panel.
   Hover/focus leans the glass; click / Enter / Space opens it and fans the files.
   Usage: GlassFolder.mount(el, {label, meta, image, files:[{name,meta,image,href}], tone:'auto'|'light'|'dark'}) */
(function () {
  var W = 340, H = 272, HEAD_CLOSED = 14, HEAD_OPEN = 112, FRONT_TOP = 74, FRONT_H = H - FRONT_TOP, MAXV = 4;
  var BACK = "M0 56A22 22 0 0 1 22 34L146 34C170 34 172 0 198 0L318 0A22 22 0 0 1 340 22L340 250A22 22 0 0 1 318 272L22 272A22 22 0 0 1 0 250Z";
  var FRONT = "M0 22A22 22 0 0 1 22 0L118 0C144 0 146 32 172 32L318 32A22 22 0 0 1 340 54L340 " + (FRONT_H - 22) +
    "A22 22 0 0 1 318 " + FRONT_H + "L22 " + FRONT_H + "A22 22 0 0 1 0 " + (FRONT_H - 22) + "Z";
  var uid = 0;

  var CSS = "\
.gf-root{--gf-px:0;--gf-py:0;--gf-ease:cubic-bezier(.2,.8,.2,1);--gf-spring:cubic-bezier(.34,1.36,.5,1);--gf-hinge:0deg;--gf-lift:42px;--gf-spread:0px;--gf-fan:0deg;--gf-stack:15px;--gf-ink:#141416;--gf-ink-soft:rgba(20,20,22,.55);position:relative;display:block;margin:0 auto;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent;isolation:isolate}\
.gf-root[data-tone=dark]{--gf-ink:#f5f5f7;--gf-ink-soft:rgba(245,245,247,.62)}\
.gf-root:hover,.gf-root:focus-within{--gf-hinge:-11deg;--gf-lift:-34px;--gf-spread:8px;--gf-fan:1.4deg;--gf-stack:10px}\
.gf-root[data-open]{--gf-hinge:-24deg;--gf-lift:-96px;--gf-spread:40px;--gf-fan:5deg;--gf-stack:30px}\
.gf-root{transition:height .6s var(--gf-ease)}.gf-stage{transition:transform .6s var(--gf-ease);position:absolute;left:0;top:0;width:340px;height:272px;transform-origin:0 0}\
.gf-tilt{position:absolute;inset:0;transform:perspective(1400px) rotateX(calc(var(--gf-py)*-3deg)) rotateY(calc(var(--gf-px)*4deg));transition:transform .9s var(--gf-ease)}\
.gf-shadow{position:absolute;left:18px;right:18px;bottom:-6px;height:60px;border-radius:40px;background:rgba(16,18,24,.34);filter:blur(22px);transform:translateX(calc(var(--gf-px)*-8px));transition:transform .9s var(--gf-ease),opacity .9s var(--gf-ease)}\
.gf-root[data-tone=dark] .gf-shadow{background:rgba(0,0,0,.62)}\
.gf-back{position:absolute;inset:0;overflow:hidden;background:linear-gradient(180deg,#f3f3f4,#e3e3e6)}\
.gf-root[data-tone=dark] .gf-back{background:linear-gradient(180deg,#2a2a2e,#121214)}\
.gf-art{position:absolute;left:-12px;top:-12px;width:364px;height:296px;max-width:none;object-fit:cover;transform:translate(calc(var(--gf-px)*-7px),calc(var(--gf-py)*-6px)) scale(1.02);transition:transform 1.1s var(--gf-ease)}\
.gf-back-sheen{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0) 22%),radial-gradient(120% 80% at 80% 0%,rgba(255,255,255,.16),rgba(255,255,255,0) 60%);pointer-events:none}\
.gf-rim{position:absolute;left:0;top:0;max-width:none;overflow:visible;pointer-events:none;fill:none}\
.gf-back-rim{width:340px;height:272px}.gf-back-rim path{stroke:rgba(255,255,255,.45);stroke-width:1}\
.gf-root[data-tone=dark] .gf-back-rim path{stroke:rgba(255,255,255,.16)}\
.gf-files{position:absolute;inset:0;z-index:5;pointer-events:none;clip-path:inset(-400px -400px 10px -400px)}\
.gf-sheet{display:block;box-sizing:border-box;position:absolute;left:34px;top:96px;width:272px;height:184px;border-radius:16px;overflow:hidden;cursor:pointer;pointer-events:auto;text-decoration:none;background:#1a1a1d;box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 .5px rgba(0,0,0,.1),0 10px 26px -8px rgba(10,12,20,.28);transform-origin:50% 100%;transform:translate(calc(var(--gf-jx) + var(--gf-slot)*var(--gf-spread)),calc(var(--gf-lift) + var(--gf-depth)*var(--gf-stack)*-1)) rotate(calc(var(--gf-jr) + var(--gf-slot)*var(--gf-fan)));transition:transform .75s var(--gf-spring) calc(var(--gf-depth)*40ms),box-shadow .4s var(--gf-ease),translate .9s var(--gf-ease),opacity .9s var(--gf-ease)}\
.gf-root[data-open] .gf-sheet:hover,.gf-root[data-open] .gf-sheet:focus-visible{transform:translate(calc(var(--gf-jx) + var(--gf-slot)*var(--gf-spread)),calc(var(--gf-lift) + var(--gf-depth)*var(--gf-stack)*-1 - 18px)) rotate(calc(var(--gf-slot)*var(--gf-fan)*.6));box-shadow:0 22px 40px -12px rgba(10,12,20,.42);transition-delay:0s}\
.gf-sheet:focus-visible{outline:2px solid #4c8dff;outline-offset:2px}\
.gf-sheet img{position:absolute;left:0;top:0;width:272px;height:184px;max-width:none;object-fit:cover}\
.gf-sheet::after{content:'';position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,rgba(0,0,0,.5),rgba(0,0,0,0) 38%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2);pointer-events:none}\
.gf-sheet-head{position:absolute;left:14px;right:14px;top:11px;z-index:1;display:flex;align-items:baseline;justify-content:space-between;gap:10px;white-space:nowrap;color:#fafafa}\
.gf-sheet-name{overflow:hidden;text-overflow:ellipsis;font-size:12.5px;font-weight:600}\
.gf-sheet-meta{flex:none;font:10px ui-monospace,Menlo,monospace;letter-spacing:.02em;color:rgba(250,250,250,.72)}\
.gf-front{position:absolute;left:0;top:74px;width:340px;height:198px;z-index:10;-webkit-backdrop-filter:blur(22px) saturate(1.5);backdrop-filter:blur(22px) saturate(1.5);transform-origin:50% 100%;transform:perspective(760px) rotateX(var(--gf-hinge));transition:transform .8s var(--gf-spring),translate 1s var(--gf-ease),opacity 1s var(--gf-ease)}\
.gf-tint{position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.5) 42%,rgba(252,252,252,.93))}\
.gf-root[data-tone=dark] .gf-tint{background:linear-gradient(180deg,rgba(18,18,20,.18),rgba(14,14,16,.62) 46%,rgba(8,8,10,.94))}\
.gf-spec{position:absolute;inset:0;background:radial-gradient(260px 200px at calc(50% + var(--gf-px)*46%) calc(30% + var(--gf-py)*40%),rgba(255,255,255,.5),rgba(255,255,255,0) 70%);mix-blend-mode:soft-light;opacity:.9;pointer-events:none}\
.gf-root[data-tone=dark] .gf-spec{mix-blend-mode:screen;opacity:.16}\
.gf-front-rim{width:340px;height:198px}.gf-front-rim path{stroke-width:2.4}\
.gf-root[data-tone=dark] .gf-front-rim{opacity:.55}\
.gf-hit{all:unset;position:absolute;inset:0;z-index:1;cursor:pointer}\
.gf-hit:focus-visible ~ .gf-label .gf-title{text-decoration:underline;text-underline-offset:4px}\
.gf-label{text-align:left;position:absolute;z-index:2;left:28px;bottom:32px;display:flex;flex-direction:column;gap:4px;max-width:215px;pointer-events:none;color:var(--gf-ink)}\
.gf-title{font-size:18px;font-weight:500;line-height:1.15;letter-spacing:-.012em;}\
.gf-meta{font:12px ui-monospace,Menlo,monospace;letter-spacing:.03em;color:var(--gf-ink-soft);white-space:nowrap}\
.gf-go{position:absolute;right:22px;bottom:22px;z-index:12;width:58px;height:58px;border-radius:18px;display:grid;place-items:center;pointer-events:none;color:#fff;background:radial-gradient(120% 90% at 50% 0%,#3a3a3f,#121214 55%,#050506);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),inset 0 -3px 8px rgba(0,0,0,.7),0 0 0 1px rgba(0,0,0,.75),0 14px 22px -8px rgba(0,0,0,.55)}\
.gf-root[data-tone=dark] .gf-go{color:#111113;background:radial-gradient(120% 90% at 50% 0%,#fff,#ececee 55%,#d2d2d6)}\
.gf-go svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;transition:transform .6s var(--gf-spring)}\
.gf-root[data-open] .gf-go svg{transform:rotate(45deg)}\
.gf-root:not([data-entered]) .gf-back,.gf-root:not([data-entered]) .gf-back-rim{translate:0 22px;opacity:0}\
.gf-root:not([data-entered]) .gf-sheet{translate:0 -120px;opacity:0}\
.gf-root:not([data-entered]) .gf-front{translate:0 46px;opacity:0}\
.gf-root:not([data-entered]) .gf-go,.gf-root:not([data-entered]) .gf-shadow{opacity:0}\
.gf-back,.gf-back-rim{transition:translate 1s var(--gf-ease),opacity .9s var(--gf-ease)}\
.gf-root[data-entered] .gf-front{transition-delay:0s,.42s,.42s}\
.gf-root[data-entered] .gf-sheet{transition-delay:calc(var(--gf-depth)*40ms),0s,calc(.18s + var(--gf-depth)*90ms),calc(.18s + var(--gf-depth)*90ms)}\
@media (prefers-reduced-motion:reduce){.gf-root *{transition-duration:0s!important;transition-delay:0s!important;animation:none!important}.gf-tilt{transform:none}}";

  function rnd(seed) { var a = seed >>> 0; return function () { a = (a + 0x6d2b79f5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function mount(host, o) {
    if (!document.getElementById("gf-style")) {
      var st = document.createElement("style"); st.id = "gf-style"; st.textContent = CSS; document.head.appendChild(st);
    }
    var id = "gf" + (++uid);
    var files = o.files || [];
    var start = Math.max(0, files.length - MAXV), vis = files.slice(start);
    var sheets = vis.map(function (f, v) {
      var slot = vis.length <= 1 ? 0 : (v / (vis.length - 1)) * 2 - 1, j = rnd(hash(f.name) + v);
      var style = "--gf-slot:" + slot + ";--gf-depth:" + (vis.length - 1 - v) + ";--gf-jx:" + ((j() - .5) * 10).toFixed(2) + "px;--gf-jr:" + ((j() - .5) * 3.2).toFixed(2) + "deg;z-index:" + (v + 1);
      var inner = (f.image ? '<img src="' + esc(f.image) + '" alt="" draggable="false" loading="lazy">' : "") +
        '<span class="gf-sheet-head"><span class="gf-sheet-name">' + esc(f.name) + "</span>" + (f.meta ? '<span class="gf-sheet-meta">' + esc(f.meta) + "</span>" : "") + "</span>";
      return f.href ? '<a class="gf-sheet" href="' + esc(f.href) + '" style="' + style + '">' + inner + "</a>"
        : '<div class="gf-sheet" style="' + style + '">' + inner + "</div>";
    }).join("");
    var count = o.meta || (files.length + (files.length === 1 ? " item" : " items"));
    host.innerHTML =
      '<div class="gf-root" data-entered><div class="gf-stage"><div class="gf-tilt"><div class="gf-shadow"></div>' +
      '<div class="gf-back" style="clip-path:path(\'' + BACK + '\')" aria-hidden="true">' + (o.image ? '<img class="gf-art" src="' + esc(o.image) + '" alt="" draggable="false">' : "") + '<div class="gf-back-sheen"></div></div>' +
      '<svg class="gf-rim gf-back-rim" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true"><path d="' + BACK + '"/></svg>' +
      '<div class="gf-front" style="clip-path:path(\'' + FRONT + '\')"><div class="gf-tint"></div><div class="gf-spec"></div>' +
      '<svg class="gf-rim gf-front-rim" viewBox="0 0 ' + W + " " + FRONT_H + '" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient></defs><path d="' + FRONT + '" stroke="url(#' + id + ')"/></svg>' +
      '<button type="button" class="gf-hit" aria-expanded="false" aria-label="Open ' + esc(o.label) + '"></button>' +
      '<div class="gf-label"><span class="gf-title">' + esc(o.label) + '</span><span class="gf-meta">' + esc(count) + "</span></div></div>" +
      '<div class="gf-files" role="list" inert>' + sheets + "</div>" +
      '<div class="gf-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 4.5v15M4.5 12h15"/></svg></div>' +
      "</div></div></div>";
    var root = host.querySelector(".gf-root"), hit = host.querySelector(".gf-hit"), fl = host.querySelector(".gf-files");
    var open = false;
    function tone() { root.dataset.tone = o.tone && o.tone !== "auto" ? o.tone : (document.documentElement.dataset.theme === "dark" ? "dark" : "light"); }
    tone();
    new MutationObserver(tone).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    function set(v) {
      open = v; root.toggleAttribute("data-open", v); fl.toggleAttribute("inert", !v);
      size();
      hit.setAttribute("aria-expanded", v); hit.setAttribute("aria-label", (v ? "Close " : "Open ") + o.label);
    }
    hit.addEventListener("click", function () { set(!open); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && open) { set(false); hit.focus(); } });
    document.addEventListener("pointerdown", function (e) { if (open && !root.contains(e.target)) set(false); });
    var raf = 0, px = 0, py = 0;
    function write() { raf = 0; root.style.setProperty("--gf-px", px.toFixed(3)); root.style.setProperty("--gf-py", py.toFixed(3)); }
    root.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = root.getBoundingClientRect(); px = ((e.clientX - r.left) / r.width) * 2 - 1; py = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(write);
    });
    root.addEventListener("pointerleave", function () { px = 0; py = 0; if (!raf) raf = requestAnimationFrame(write); });
    var stage = host.querySelector(".gf-stage");
    function size() {
      var w = Math.max(240, Math.min(o.maxWidth || 400, host.clientWidth || W)), k = w / W;
      root.style.width = w + "px"; var hd = open ? HEAD_OPEN : HEAD_CLOSED;
      root.style.height = (H + hd) * k + "px";
      stage.style.transform = "translateY(" + hd * k + "px) scale(" + k + ")";
    }
    size();
    if (window.ResizeObserver) new ResizeObserver(size).observe(host); else addEventListener("resize", size);
    return { toggle: function () { set(!open); }, isOpen: function () { return open; } };
  }
  window.GlassFolder = { mount: mount };
})();
