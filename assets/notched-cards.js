/* Notched project cards — dependency-free port of the "NotchedProjectCard" component, laid out as a
   horizontally scrollable row (touch swipe, mouse drag, wheel, arrow buttons, keyboard).
   NotchedCards.mount(host,{title,hint,surface,cards:[{href,title,description,image,imageAlt,badge,tags[],accent,accentForeground}]})
   -> { destroy() } */
(function (g) {
  var DISC = 64, BLOCK = 80, FILLET = 28;
  var CSS =
    ".nc-root{position:absolute;inset:0;display:flex;flex-direction:column;color:#f3ede4;font-family:system-ui,-apple-system,'Segoe UI',sans-serif}" +
    ".nc-head{padding:clamp(22px,5svh,44px) clamp(18px,4vw,56px) 0;padding-right:84px}" +
    ".nc-kick{font:700 11px/1 system-ui;letter-spacing:.24em;text-transform:uppercase;opacity:.6}" +
    ".nc-title{margin:10px 0 0;font:400 clamp(30px,5vw,56px)/1.05 Georgia,'Times New Roman',serif;letter-spacing:-.01em}" +
    ".nc-hint{margin-top:10px;font:500 13px/1.3 system-ui;opacity:.6}" +
    ".nc-scroll{flex:1;min-height:0;display:flex;align-items:center;gap:clamp(16px,2.4vw,32px);overflow-x:auto;overflow-y:hidden;padding:20px clamp(18px,4vw,56px) 28px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.3) transparent;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;cursor:grab}" +
    ".nc-scroll.nc-drag{cursor:grabbing}" +
    ".nc-scroll.nc-drag a{pointer-events:none}" +
    ".nc-card{flex:0 0 auto;width:clamp(270px,78vw,400px);display:flex;flex-direction:column;border-radius:28px;color:inherit;text-decoration:none;outline:none;-webkit-user-drag:none;user-select:none;-webkit-user-select:none}" +
    ".nc-card:focus-visible{box-shadow:0 0 0 2px #f3ede4,0 0 0 5px rgba(243,237,228,.4)}" +
    ".nc-cov{position:relative}" +
    ".nc-img{position:relative;aspect-ratio:4/3;overflow:hidden;border-radius:28px;background:#1b1b1f}" +
    ".nc-img img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:scale .5s;-webkit-user-drag:none}" +
    ".nc-card:hover .nc-img img{scale:1.04}" +
    ".nc-badge{position:absolute;left:0;right:0;top:0;display:flex;justify-content:center;padding-top:16px;pointer-events:none}" +
    ".nc-badge span{border:1px solid rgba(255,255,255,.4);background:rgba(0,0,0,.3);border-radius:99px;padding:4px 10px;font:500 11px/1.2 system-ui;color:#fff;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}" +
    ".nc-blk{position:absolute;right:0;bottom:0;width:" + BLOCK + "px;height:" + BLOCK + "px;border-top-left-radius:" + (BLOCK - DISC / 2) + "px}" +
    ".nc-fil{position:absolute;width:" + FILLET + "px;height:" + FILLET + "px}" +
    ".nc-arrow{position:absolute;right:0;bottom:0;width:" + DISC + "px;height:" + DISC + "px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.12);color:#f3ede4;transition:background-color .3s,color .3s,scale .3s}" +
    ".nc-card:hover .nc-arrow,.nc-card:focus-visible .nc-arrow{background:var(--ac);color:var(--acf);scale:1.05}" +
    ".nc-arrow svg{transition:transform .3s}.nc-card:hover .nc-arrow svg{transform:translate(2px,-2px)}" +
    ".nc-card h3{margin:20px 0 0;font:500 clamp(21px,2.4vw,26px)/1.15 system-ui;letter-spacing:-.01em}" +
    ".nc-card p{margin:8px 0 0;font:400 14px/1.55 system-ui;opacity:.68}" +
    ".nc-tags{list-style:none;margin:14px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:8px}" +
    ".nc-tags li{border-radius:6px;background:rgba(255,255,255,.12);padding:5px 8px;font:700 10px/1 system-ui;letter-spacing:.08em;text-transform:uppercase}" +
    ".nc-nav{position:absolute;right:clamp(16px,4vw,56px);bottom:clamp(14px,3svh,26px);display:flex;gap:10px;z-index:2}" +
    ".nc-nav button{width:46px;height:46px;border-radius:50%;border:1px solid rgba(243,237,228,.5);background:rgba(14,14,16,.6);color:#f3ede4;display:grid;place-items:center;cursor:pointer;transition:background .2s,transform .2s}" +
    ".nc-nav button:hover{background:rgba(243,237,228,.18)}.nc-nav button:active{transform:scale(.94)}" +
    ".nc-nav button:focus-visible{outline:2px solid #f3ede4;outline-offset:3px}" +
    "@media(max-width:640px){.nc-nav{display:none}}" +
    "@media(prefers-reduced-motion:reduce){.nc-img img,.nc-arrow{transition:none}.nc-scroll{scroll-behavior:auto}}";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var ARROW = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9"/></svg>';
  var L = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var R = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  function mount(host, o) {
    if (!document.getElementById("nc-css")) { var st = document.createElement("style"); st.id = "nc-css"; st.textContent = CSS; document.head.appendChild(st); }
    var surface = o.surface || "#0e0e10", cards = o.cards || [];
    host.innerHTML = "";
    var root = document.createElement("div"); root.className = "nc-root"; root.style.background = surface;
    root.innerHTML =
      '<div class="nc-head"><div class="nc-kick">' + esc(o.kicker || "") + '</div><h2 class="nc-title">' + esc(o.title || "") + '</h2><div class="nc-hint">' + esc(o.hint || "") + "</div></div>" +
      '<div class="nc-scroll" tabindex="0" role="region" aria-label="' + esc(o.title || "Projects") + '">' +
      cards.map(function (c) {
        var ac = c.accent || "#ffd25c", fg = c.accentForeground || "#0a0a0a";
        return '<a class="nc-card" href="' + esc(c.href) + '" draggable="false" style="--ac:' + ac + ";--acf:" + fg + '"><div class="nc-cov"><div class="nc-img"><img src="' + esc(c.image) + '" alt="' + esc(c.imageAlt || c.title) + '" draggable="false">' +
          (c.badge ? '<div class="nc-badge"><span>' + esc(c.badge) + "</span></div>" : "") + "</div>" +
          '<div class="nc-blk" aria-hidden="true" style="background:' + surface + '"></div>' +
          '<div class="nc-fil" aria-hidden="true" style="right:0;bottom:' + BLOCK + "px;background:radial-gradient(circle at top left,transparent " + (FILLET - .5) + "px," + surface + " " + FILLET + 'px)"></div>' +
          '<div class="nc-fil" aria-hidden="true" style="bottom:0;right:' + BLOCK + "px;background:radial-gradient(circle at top left,transparent " + (FILLET - .5) + "px," + surface + " " + FILLET + 'px)"></div>' +
          '<span class="nc-arrow" aria-hidden="true">' + ARROW + "</span></div><h3>" + esc(c.title) + "</h3>" +
          (c.description ? "<p>" + esc(c.description) + "</p>" : "") +
          ((c.tags || []).length ? '<ul class="nc-tags">' + c.tags.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") + "</a>";
      }).join("") + "</div>" +
      '<div class="nc-nav"><button type="button" class="nc-p" aria-label="Scroll left">' + L + '</button><button type="button" class="nc-n" aria-label="Scroll right">' + R + "</button></div>";
    host.appendChild(root);
    var sc = root.querySelector(".nc-scroll");
    var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var cur = 0, tgt = 0, raf = 0, ours = false, vel = 0;
    function max() { return Math.max(0, sc.scrollWidth - sc.clientWidth); }
    function clamp(v) { return Math.max(0, Math.min(max(), v)); }
    function tick() {
      raf = 0;
      var d = tgt - cur;
      if (Math.abs(d) < .3) { cur = tgt; } else { cur += d * .11; }
      ours = true; sc.scrollLeft = cur; ours = false;
      if (cur !== tgt) raf = requestAnimationFrame(tick);
    }
    function go(v) { tgt = clamp(v); if (reduce) { cur = tgt; sc.scrollLeft = cur; return; } if (!raf) raf = requestAnimationFrame(tick); }
    sc.addEventListener("scroll", function () { if (Math.abs(sc.scrollLeft - cur) > 2.5) { cur = tgt = sc.scrollLeft; } }, { passive: true });
    function by(dir) { go(tgt + dir * Math.min(sc.clientWidth * .8, 520)); }
    root.querySelector(".nc-p").onclick = function () { by(-1); };
    root.querySelector(".nc-n").onclick = function () { by(1); };
    /* mouse drag with momentum (touch scrolls natively with its own inertia) */
    var d = null, moved = 0;
    sc.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      cancelAnimationFrame(raf); raf = 0; cur = tgt = sc.scrollLeft;
      d = { x: e.clientX, l: sc.scrollLeft, lx: e.clientX, lt: performance.now() }; moved = 0; vel = 0;
    });
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
    function mv(e) {
      if (!d) return; var dx = e.clientX - d.x; moved = Math.max(moved, Math.abs(dx));
      if (moved > 5) sc.classList.add("nc-drag");
      if (moved > 5) {
        var now = performance.now(), dt = Math.max(1, now - d.lt);
        vel = vel * .75 + (-(e.clientX - d.lx) / dt) * .25; d.lx = e.clientX; d.lt = now;
        cur = tgt = clamp(d.l - dx); ours = true; sc.scrollLeft = cur; ours = false;
      }
    }
    function up() {
      if (!d) return; d = null;
      if (moved > 5 && !reduce) go(cur + vel * 380);
      setTimeout(function () { sc.classList.remove("nc-drag"); }, 0);
    }
    sc.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("a"); if (a && a.getAttribute("href") === "#") e.preventDefault(); });
    sc.addEventListener("click", function (e) { if (moved > 5) { e.preventDefault(); moved = 0; } }, true);
    /* wheel: glide sideways smoothly (trackpad horizontal swipes stay native) */
    sc.addEventListener("wheel", function (e) {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); go((raf ? tgt : sc.scrollLeft) + e.deltaY * (e.deltaMode === 1 ? 32 : 1.15)); }
    }, { passive: false });
    function key(e) { if (e.key === "ArrowRight") { by(1); e.preventDefault(); } else if (e.key === "ArrowLeft") { by(-1); e.preventDefault(); } }
    document.addEventListener("keydown", key);
    return { destroy: function () { cancelAnimationFrame(raf); document.removeEventListener("keydown", key); window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); host.innerHTML = ""; } };
  }
  g.NotchedCards = { mount: mount };
})(window);
