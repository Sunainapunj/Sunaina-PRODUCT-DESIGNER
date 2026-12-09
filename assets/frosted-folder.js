/* Frosted Folder: a translucent plastic document folder on a dark table.
   Plain-JS port of the "Frosted Folder Lookbook" React component, so this static site needs no build step.
   It turns toward the pointer, a sheen crosses the plastic and the clips catch the light. Hovering lifts the
   prints inside. Opening pulls the binder clip off, swings the cover round its spine until it lands and slides
   the prints out over the table; closing puts it all back.

   Differences from the original component:
   - up to 6 sheets (the original uses 4); with more than 4 the open spread is laid out in 3 columns
   - a sheet can carry an `href`, so it opens as a link once the folder is open
   - the cover title is a div (role=heading) so page-level heading styles don't leak in

   Usage: FrostedFolder.mount(element, { title, subtitle, line, footer, wordmark, sheets:[{image,alt,code,title,detail,href}], ... }) */
(function () {
  "use strict";

  var ASPECT = 0.75, SPINE = 0.07, HINT_H = 26, PRINT_RATIO = 1.36, MAX_SHEETS = 6;
  var clamp01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var UID = 0;

  /* Blank pages that stay in the folder: centre offset, size (fractions of the folder) and angle. */
  var PAPER = [
    { dx: 0.05, dy: -0.04, w: 0.9, h: 0.955, r: -1.6 },
    { dx: 0.062, dy: 0.004, w: 0.94, h: 0.93, r: 1.1 },
    { dx: 0.055, dy: 0.036, w: 0.86, h: 0.96, r: -0.5 }
  ];
  /* The prints on top of them: sideways offset (of the folder width) and angle of each in the stack. */
  var STACK = [{ dx: -0.02, r: -2.2 }, { dx: 0.025, r: 1.4 }, { dx: -0.01, r: -0.8 }, { dx: 0.015, r: 0.6 }];
  var SPREAD_R = [-3, 1.6, -1.4, 2.8];

  // #region geometry (pure maths, no DOM)
  function layoutFor(W, H, n) {
    var compact = W < 700;
    var g = compact ? 16 : W < 1100 ? 40 : 56;
    var vp = compact ? 18 : 28;
    var cy = (H - vp - HINT_H) / 2;
    var areaH = cy * 2 - vp * 2;
    var fh = Math.max(120, Math.round(compact ? Math.min(areaH / 1.14, (W - g * 2) / 1.1 / ASPECT) : Math.min(areaH / 1.3, H * 0.66, (W / 2 - g) / 1.23 / ASPECT)));
    var fw = Math.round(fh * ASPECT);
    var closed = { x: W / 2 - fw / 2, y: cy - fh / 2 };
    var many = n > 4;
    var cols = compact ? 2 : many ? 3 : Math.max(1, n);
    var rows = Math.ceil(Math.max(1, n) / cols);
    var gap = Math.max(12, Math.round(fw * 0.06));
    var turn = Math.sin(((compact ? 1.5 : 3) * Math.PI) / 180) * (PRINT_RATIO / 2);
    var byHeight = (areaH - gap * (rows - 1)) / rows / PRINT_RATIO;
    var heightCap = many ? byHeight : compact ? (fh * 1.1 - gap * (rows - 1)) / rows / PRINT_RATIO : fw;
    var pw = Math.floor(Math.min((W - g * 2 - gap * (cols - 1)) / (cols + turn * 2), fw * 0.66, heightCap));
    pw = Math.max(60, pw);
    var ph = Math.round(pw * PRINT_RATIO);
    var cards = [];
    for (var i = 0; i < n; i++) {
      var c = i % cols, r = Math.floor(i / cols);
      var inRow = Math.min(cols, n - r * cols);
      cards.push({
        x: W / 2 + (c - (inRow - 1) / 2) * (pw + gap),
        y: cy + (r - (rows - 1) / 2) * (ph + gap),
        r: compact ? SPREAD_R[i % 4] * 0.5 : SPREAD_R[i % 4]
      });
    }
    var bcW = fw * (compact ? 0.24 : 0.27);
    var jaw = { x: closed.x + fw - (bcW * 8) / 120, y: closed.y + fh * 0.415 };
    var hintTop = H - vp - HINT_H;
    // with more than 4 sheets the phone layout fills the stage: park the clip in the strip between the last row and the hint
    var printsBottom = cy + ((rows - 1) / 2) * (ph + gap) + ph / 2;
    var rest = compact
      ? many
        ? { x: W / 2 + fw * 0.3, y: Math.min(hintTop - bcW * 0.3, (printsBottom + hintTop) / 2), r: -16 }
        : { x: W / 2 + fw * 0.3, y: closed.y + fh + (hintTop - closed.y - fh) * 0.52, r: -16 }
      : { x: jaw.x + fw * 0.43 + bcW * 0.92, y: closed.y + fh * 0.97, r: 18 };
    var via = compact
      ? { x: jaw.x + bcW * 0.55, y: jaw.y + (rest.y - jaw.y) * 0.35 }
      : { x: jaw.x + (rest.x - jaw.x) * 0.85, y: jaw.y };
    return { W: W, H: H, compact: compact, g: g, vp: vp, cy: cy, fw: fw, fh: fh, closed: closed, pw: pw, ph: ph, gap: gap, cards: cards, n: n, bcW: bcW, jaw: jaw, rest: rest, via: via };
  }

  function restState(n, open) {
    var v = open ? 1 : 0, p = [], vp = [];
    for (var i = 0; i < n; i++) { p.push(v); vp.push(0); }
    return { cover: v, vc: 0, clip: v, vk: 0, prints: p, vp: vp };
  }

  /* Advance the springs by ms. Order comes from conditions, not from a clock:
     opening: the clip comes off, then the cover swings and lands, then prints leave from the top of the stack;
     closing: prints go home from the bottom of the stack, then the cover swings shut, then the clip goes back on.
     Returns true once everything is at rest. */
  function step(S, open, ms) {
    var n = S.prints.length, i;
    var left = Math.min(ms, 100) / 1000;
    while (left > 1e-6) {
      var dt = Math.min(left, 0.008);
      left -= dt;
      var clipTo = open || S.cover > 0.02 ? 1 : 0;
      S.vk += ((clipTo - S.clip) * 110 - S.vk * 19) * dt;
      S.clip += S.vk * dt;
      var home = true;
      for (i = 0; i < n; i++) if (S.prints[i] > 0.06) home = false;
      var coverTo = open ? (S.clip > 0.4 || S.cover > 0.001 ? 1.07 : -0.07) : home ? -0.07 : 1.07;
      S.vc += ((coverTo - S.cover) * 22 - S.vc * 5.4) * dt;
      S.cover += S.vc * dt;
      if (S.cover > 1) {
        S.cover = 1;
        S.vc = S.vc > 0.3 ? -S.vc * 0.3 : 0;
      } else if (S.cover < 0) {
        S.cover = 0;
        S.vc = S.vc < -0.3 ? -S.vc * 0.24 : 0;
      }
      for (i = 0; i < n; i++) {
        var p = S.prints[i];
        var to = open
          ? (S.cover > 0.56 && (i === n - 1 || S.prints[i + 1] > 0.2)) || p > 0.02 ? 1 : 0
          : i === 0 || S.prints[i - 1] < 0.8 || p < 0.98 ? 0 : 1;
        S.vp[i] += ((to - p) * 90 - S.vp[i] * 15.5) * dt;
        S.prints[i] = p + S.vp[i] * dt;
      }
    }
    var goal = open ? 1 : 0;
    var still = Math.abs(S.clip - goal) < 0.002 && Math.abs(S.vk) < 0.02 && S.cover === goal && S.vc === 0;
    for (i = 0; i < n; i++) if (Math.abs(S.prints[i] - goal) > 0.002 || Math.abs(S.vp[i]) > 0.02) still = false;
    if (still) {
      S.clip = goal; S.vk = 0;
      for (i = 0; i < n; i++) { S.prints[i] = goal; S.vp[i] = 0; }
    }
    return still;
  }

  /* lift: 0..1, how far a hover has raised the prints inside the closed folder. */
  function pose(L, S, lift) {
    var angle = clamp01(S.cover) * 180;
    var cos = Math.cos((angle * Math.PI) / 180);
    var leftEdge = L.compact ? 0 : Math.min(0, SPINE * L.fw + (1 - SPINE) * L.fw * cos);
    var bx = L.W / 2 - (leftEdge + L.fw) / 2;
    var by = L.closed.y;
    var prints = [];
    for (var i = 0; i < L.n; i++) {
      var k = STACK[i % 4], p = S.prints[i], pc = clamp01(p);
      var hx = bx + L.fw * (0.535 + k.dx);
      var hy = by + L.fh * (0.04 + i * 0.012) + L.ph / 2 - lift * (1 - clamp01(S.cover * 6)) * (0.06 + 0.012 * i) * L.fh;
      var c = L.cards[i];
      var swing = Math.max(-5, Math.min(5, S.vp[i] * 1.5)) * (c.x < hx ? 1 : -1);
      prints.push({ x: hx + (c.x - hx) * p, y: hy + (c.y - hy) * p, r: k.r + (c.r - k.r) * p + swing * Math.sin(pc * Math.PI), p: p });
    }
    var u = Math.max(0, Math.min(1.02, S.clip));
    var jx = (1 - u) * (1 - u) * L.jaw.x + 2 * (1 - u) * u * L.via.x + u * u * L.rest.x;
    var jy = (1 - u) * (1 - u) * L.jaw.y + 2 * (1 - u) * u * L.via.y + u * u * L.rest.y;
    return { bx: bx, by: by, angle: angle, front: angle < 90, flash: Math.sin((angle * Math.PI) / 180) * 0.2, clip: { x: jx, y: jy, r: L.rest.r * u }, prints: prints };
  }
  // #endregion

  var NOISE = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='160' height='160' filter='url(%23n)'/></svg>\")";

  var CSS =
    ".ffl-root{position:relative;overflow:hidden;width:100%;background:var(--ffl-bg);color:#dff3f6;font-family:ui-sans-serif,system-ui,-apple-system,'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;isolation:isolate;text-align:left;line-height:normal}" +
    ".ffl-root *{box-sizing:border-box}" +
    ".ffl-root img{max-width:none}" +
    ".ffl-glow{position:absolute;inset:0;pointer-events:none;background:radial-gradient(52% 46% at 50% 47%,color-mix(in srgb,var(--ffl-tint) 13%,transparent),transparent 72%)}" +
    ".ffl-rig{position:absolute;inset:0;perspective:1900px}" +
    ".ffl-shell{position:absolute;left:0;top:0;perspective:2600px;cursor:pointer;-webkit-tap-highlight-color:transparent}" +
    ".ffl-back{position:absolute;inset:0;z-index:1;border-radius:3px 11px 11px 3px;background:linear-gradient(180deg,color-mix(in srgb,var(--ffl-tint) 46%,var(--ffl-d1)),var(--ffl-d2) 34%,var(--ffl-d3) 70%,color-mix(in srgb,var(--ffl-tint) 52%,var(--ffl-d1)));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ffl-tint) 46%,transparent),0 40px 80px -30px rgba(0,0,0,.8)}" +
    ".ffl-tab{position:absolute;z-index:1;left:100%;top:52%;width:3.6%;height:25%;margin-left:-1px;border-radius:0 7px 7px 0;background:linear-gradient(180deg,color-mix(in srgb,var(--ffl-tint) 62%,var(--ffl-d1)),color-mix(in srgb,var(--ffl-tint) 36%,var(--ffl-d1)));box-shadow:inset -1px 0 0 color-mix(in srgb,var(--ffl-tint) 70%,#fff)}" +
    ".ffl-paper{position:absolute;z-index:1;border-radius:2px;background:linear-gradient(180deg,#e2ebef,#d3dfe5);box-shadow:0 0 0 1px rgba(10,40,50,.12),0 6px 16px -8px rgba(0,0,0,.5)}" +
    ".ffl-ruled:after{content:'';position:absolute;inset:9% 11% 12%;background:repeating-linear-gradient(180deg,transparent 0 3.2%,rgba(30,70,84,.11) 3.2% 3.5%)}" +
    ".ffl-sheet{position:absolute;left:0;top:0;z-index:2}" +
    ".ffl-in{position:absolute;inset:0;display:flex;flex-direction:column;padding:var(--ffl-m);background:var(--ffl-paper);border-radius:2px;box-shadow:0 0 0 1px rgba(10,40,50,.16),0 10px 24px -10px rgba(0,0,0,.62);transition:transform .38s cubic-bezier(.2,.8,.2,1),box-shadow .38s;text-decoration:none;color:inherit;cursor:default}" +
    "a.ffl-in{cursor:pointer}" +
    "a.ffl-in:focus-visible{outline:3px solid #2f6bff;outline-offset:3px}" +
    ".ffl-photo{position:relative;flex:1 1 0;min-height:0;overflow:hidden;background:#0c2a33}" +
    ".ffl-photo img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}" +
    ".ffl-cap{flex:none;display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:8px;row-gap:3px;align-items:baseline;padding-top:var(--ffl-m);color:#10242b;font-size:var(--ffl-c);line-height:1.25}" +
    ".ffl-name{font-weight:600;letter-spacing:-.005em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".ffl-code{font-size:.78em;letter-spacing:.16em;text-transform:uppercase;color:#5d7077;white-space:nowrap}" +
    ".ffl-det{grid-column:1 / -1;font-size:.86em;color:#5d7077;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".ffl-open .ffl-sheet:hover .ffl-in{transform:translateY(-8px);box-shadow:0 0 0 1px rgba(10,40,50,.14),0 26px 44px -14px rgba(0,0,0,.7)}" +
    ".ffl-cover{position:absolute;z-index:3;top:0;bottom:0;right:0;border-radius:2px 11px 11px 2px;" +
    "background:linear-gradient(90deg,color-mix(in srgb,var(--ffl-tint) 30%,transparent),transparent 9%,transparent 93%,color-mix(in srgb,var(--ffl-tint) 26%,transparent))," +
    "linear-gradient(180deg,color-mix(in srgb,var(--ffl-tint) 50%,color-mix(in srgb,var(--ffl-d2) 50%,transparent)),color-mix(in srgb,var(--ffl-d2) 93%,transparent) 18%,color-mix(in srgb,var(--ffl-d3) 97%,transparent) 56%,color-mix(in srgb,var(--ffl-d2) 93%,transparent) 80%,color-mix(in srgb,var(--ffl-tint) 60%,color-mix(in srgb,var(--ffl-d1) 70%,transparent)));" +
    "-webkit-backdrop-filter:blur(7px) saturate(1.15);backdrop-filter:blur(7px) saturate(1.15);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ffl-tint) 62%,transparent),inset 0 0 46px color-mix(in srgb,var(--ffl-tint) 20%,transparent)}" +
    ".ffl-cover:before{content:'';position:absolute;inset:0;border-radius:inherit;background-image:" + NOISE + ";opacity:.11;mix-blend-mode:overlay;pointer-events:none}" +
    ".ffl-sheen{position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(100deg,transparent 22%,rgba(226,252,255,var(--ffl-fl)) 50%,transparent 78%),radial-gradient(60% 46% at var(--ffl-lx) var(--ffl-ly),rgba(214,250,255,.26),rgba(214,250,255,.06) 46%,transparent 70%)}" +
    ".ffl-face{position:absolute;inset:0}" +
    ".ffl-head{position:absolute;left:13.5%;top:30.5%;display:grid;row-gap:.9em;text-transform:uppercase;font-size:var(--ffl-s);letter-spacing:.3em;line-height:1;color:rgba(223,243,246,.86)}" +
    ".ffl-title{margin:0 0 .25em;font-size:var(--ffl-t);font-weight:400;letter-spacing:.2em;color:#f1fbfc;font-family:inherit;line-height:1.1}" +
    ".ffl-head p{margin:0;color:inherit;font:inherit;text-transform:inherit;letter-spacing:inherit;max-width:none}" +
    ".ffl-foot{position:absolute;left:13.5%;right:8%;bottom:4.2%;display:flex;align-items:center;justify-content:space-between;gap:6%}" +
    ".ffl-foot p{margin:0;flex:none;text-transform:uppercase;font-size:var(--ffl-s);letter-spacing:.3em;line-height:1;color:rgba(223,243,246,.8);max-width:none}" +
    ".ffl-mark{flex:0 1 54%;min-width:0;height:auto;display:block;overflow:visible}" +
    ".ffl-spine{position:absolute;z-index:4;left:0;top:0;bottom:0;border-radius:3px 0 0 3px;pointer-events:none;background:linear-gradient(90deg,rgba(246,252,252,.92),rgba(196,232,236,.62) 30%,rgba(238,249,250,.74) 34%,rgba(160,216,223,.5) 63%,rgba(230,247,249,.6) 67%,rgba(120,196,206,.36));box-shadow:inset 1px 0 0 rgba(250,254,254,.8),-10px 0 26px -12px rgba(190,236,241,.4)}" +
    ".ffl-pclip{position:absolute;left:5.6%;overflow:visible;pointer-events:none;filter:drop-shadow(0 2px 2px rgba(0,0,0,.45))}" +
    ".ffl-bclip{position:absolute;z-index:9;left:0;top:0;overflow:visible;pointer-events:none;filter:drop-shadow(0 6px 8px rgba(0,0,0,.5))}" +
    ".ffl-hint{position:absolute;left:0;right:0;margin:0 auto;width:max-content;display:flex;align-items:center;gap:.9em;padding:0 14px;border:0;background:none;cursor:pointer;color:rgba(223,243,246,.62);font:inherit;font-size:10px;line-height:1;letter-spacing:.3em;text-transform:uppercase;border-radius:999px;transition:color .25s}" +
    ".ffl-hint:hover{color:#f1fbfc}" +
    ".ffl-hint:focus-visible{outline:1px solid color-mix(in srgb,var(--ffl-tint) 80%,#fff);outline-offset:2px}" +
    ".ffl-hint i{display:block;width:5px;height:5px;border-radius:50%;background:var(--ffl-tint);box-shadow:0 0 10px var(--ffl-tint)}" +
    "@media (prefers-reduced-motion:reduce){.ffl-in,.ffl-hint{transition:none}.ffl-open .ffl-sheet:hover .ffl-in{transform:none}}";

  function injectCSS() {
    if (document.getElementById("ffl-style")) return;
    var s = document.createElement("style");
    s.id = "ffl-style";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function mount(host, o) {
    injectCSS();
    o = o || {};
    var sheets = (o.sheets || []).slice(0, MAX_SHEETS);
    var n = sheets.length;
    var uid = "ffl" + ++UID;
    var openLabel = o.openLabel || "Open file", closeLabel = o.closeLabel || "Close file";
    var defaultOpen = !!o.defaultOpen;
    var title = o.title == null ? "File 01" : o.title;
    var wordmark = o.wordmark == null ? "Folio" : o.wordmark;

    var sheetHTML = sheets.map(function (sh, si) {
      var inner =
        '<div class="ffl-photo"><img src="' + esc(sh.image) + '" alt="' + esc(sh.alt || sh.title) + '" width="502" height="759" decoding="async" draggable="false" style="max-width:none"></div>' +
        '<div class="ffl-cap"><span class="ffl-name">' + esc(sh.title) + "</span>" +
        (sh.code ? '<span class="ffl-code">' + esc(sh.code) + "</span>" : "<span></span>") +
        (sh.detail ? '<span class="ffl-det">' + esc(sh.detail) + "</span>" : "") + "</div>";
      var body = (sh.href || o.onSelect)
        ? '<a class="ffl-in" data-si="' + si + '" href="' + esc(sh.href || "#") + '">' + inner + "</a>"
        : '<div class="ffl-in">' + inner + "</div>";
      return '<div class="ffl-sheet" role="group" aria-label="' + esc((sh.code ? sh.code + ": " : "") + sh.title) + '">' + body + "</div>";
    }).join("");

    var paperHTML = PAPER.map(function (k, i) {
      return '<div class="ffl-paper' + (i === PAPER.length - 1 ? " ffl-ruled" : "") + '" aria-hidden="true" style="left:' + ((0.5 + k.dx - k.w / 2) * 100).toFixed(2) + "%;top:" + ((0.5 + k.dy - k.h / 2) * 100).toFixed(2) + "%;width:" + (k.w * 100).toFixed(2) + "%;height:" + (k.h * 100).toFixed(2) + "%;transform:rotate(" + k.r + 'deg)"></div>';
    }).join("");

    var markHTML = wordmark
      ? '<svg class="ffl-mark" viewBox="0 0 300 84" role="img" aria-label="' + esc(wordmark) + '"><defs>' +
        '<linearGradient id="' + uid + 'c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".42" stop-color="#a9c3ca"/><stop offset=".56" stop-color="#f4fdff"/><stop offset="1" stop-color="#7fa3ad"/></linearGradient>' +
        '<filter id="' + uid + 'f" x="-8%" y="-30%" width="116%" height="160%" color-interpolation-filters="sRGB">' +
        '<feTurbulence type="fractalNoise" baseFrequency="0.016 0.03" numOctaves="2" seed="4" result="n"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="n" scale="24" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
        '<feGaussianBlur in="d" stdDeviation="1.5" result="b"/>' +
        '<feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -6" result="goo"/>' +
        '<feGaussianBlur in="goo" stdDeviation="1.6" result="h"/>' +
        '<feSpecularLighting in="h" surfaceScale="4" specularConstant="1.25" specularExponent="18" lighting-color="#ffffff" result="s"><feDistantLight class="ffl-light" azimuth="235" elevation="44"/></feSpecularLighting>' +
        '<feComposite in="s" in2="goo" operator="in" result="sp"/>' +
        '<feComposite in="goo" in2="sp" operator="arithmetic" k1="0" k2="0.78" k3="0.7" k4="0"/></filter></defs>' +
        '<text x="150" y="60" text-anchor="middle" textLength="270" lengthAdjust="spacingAndGlyphs" font-family="\'Arial Black\',\'Helvetica Neue\',Impact,system-ui,sans-serif" font-weight="900" font-style="italic" font-size="60" fill="none" stroke="url(#' + uid + 'c)" stroke-width="4.6" stroke-linejoin="round" filter="url(#' + uid + 'f)">' + esc(wordmark) + "</text></svg>"
      : "";

    host.innerHTML =
      '<div class="ffl-root">' +
      '<div class="ffl-glow" aria-hidden="true"></div>' +
      '<div class="ffl-rig" style="visibility:hidden"><div class="ffl-shell">' +
      '<div class="ffl-back" aria-hidden="true"></div><div class="ffl-tab" aria-hidden="true"></div>' +
      paperHTML + sheetHTML +
      '<div class="ffl-cover" style="left:' + SPINE * 100 + '%;transform-origin:0 50%"><div class="ffl-sheen" aria-hidden="true"></div><div class="ffl-face">' +
      '<div class="ffl-head"><div class="ffl-title" role="heading" aria-level="2">' + esc(title) + "</div>" +
      (o.subtitle ? "<p>" + esc(o.subtitle) + "</p>" : "") + (o.line ? "<p>" + esc(o.line) + "</p>" : "") + "</div>" +
      '<div class="ffl-foot">' + (o.footer ? "<p>" + esc(o.footer) + "</p>" : "<span></span>") + markHTML + "</div>" +
      '<svg class="ffl-pclip" viewBox="0 0 24 94" aria-hidden="true"><defs><linearGradient class="ffl-grad" id="' + uid + 'p" x1="0" y1="0" x2="1" y2="0" gradientTransform="rotate(18 .5 .5)"><stop offset="0" stop-color="#8fa1a6"/><stop offset=".3" stop-color="#f6fbfc"/><stop offset=".5" stop-color="#7c8d92"/><stop offset=".72" stop-color="#eef6f7"/><stop offset="1" stop-color="#6d7d82"/></linearGradient></defs>' +
      '<path d="M9 26V72a4.5 4.5 0 0 0 9 0V12a8 8 0 0 0-16 0V80a10 10 0 0 0 20 0V30" fill="none" stroke="url(#' + uid + 'p)" stroke-width="2.1" stroke-linecap="round"/></svg>' +
      "</div></div>" +
      '<div class="ffl-spine" style="width:' + SPINE * 100 + '%" aria-hidden="true"></div>' +
      '<svg class="ffl-bclip" viewBox="0 0 120 64" style="transform-origin:80% 50%" aria-hidden="true"><defs>' +
      '<linearGradient id="' + uid + 'w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3f8f9"/><stop offset=".5" stop-color="#8b9a9f"/><stop offset="1" stop-color="#dfe9eb"/></linearGradient>' +
      '<linearGradient id="' + uid + 'b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2c3134"/><stop offset=".35" stop-color="#0c0e0f"/><stop offset="1" stop-color="#1b1f21"/></linearGradient>' +
      '<linearGradient id="' + uid + 'g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".5"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>' +
      '<clipPath id="' + uid + 'k"><path d="M76 5h30a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H76z"/></clipPath></defs>' +
      '<path d="M80 15C60 19 46 27 31 23.5a9 9 0 1 0 0 17C46 37 60 45 80 49" fill="none" stroke="url(#' + uid + 'w)" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M76 5h30a5 5 0 0 1 5 5v44a5 5 0 0 1-5 5H76z" fill="url(#' + uid + 'b)"/>' +
      '<g clip-path="url(#' + uid + 'k)"><rect class="ffl-gloss" x="86" y="5" width="9" height="54" fill="url(#' + uid + 'g)"/></g>' +
      '<path d="M76 5v54" stroke="#3b4246" stroke-width="1.4"/></svg>' +
      '</div></div>' +
      '<button type="button" class="ffl-hint" aria-expanded="false"><i aria-hidden="true"></i><span class="ffl-hl"></span></button></div>';

    var $ = function (sel) { return host.querySelector(sel); };
    var rootEl = $(".ffl-root"), rig = $(".ffl-rig"), shell = $(".ffl-shell"), cover = $(".ffl-cover"), face = $(".ffl-face");
    var tab = $(".ffl-tab"), bclip = $(".ffl-bclip"), pclip = $(".ffl-pclip"), hint = $(".ffl-hint"), hintLabel = $(".ffl-hl");
    var grad = $(".ffl-grad"), light = $(".ffl-light"), gloss = $(".ffl-gloss");
    var sheetEls = [].slice.call(host.querySelectorAll(".ffl-sheet"));

    rootEl.style.setProperty("--ffl-bg", o.background || "#090a08");
    rootEl.style.setProperty("--ffl-tint", o.tint || "#62c8d4");
    var dk = o.dark || ["#06222b", "#082a35", "#061d27"];
    rootEl.style.setProperty("--ffl-d1", dk[0]); rootEl.style.setProperty("--ffl-d2", dk[1]); rootEl.style.setProperty("--ffl-d3", dk[2]);
    rootEl.style.setProperty("--ffl-paper", o.paper || "#f3f7f9");
    rootEl.style.setProperty("--ffl-lx", "50%");
    rootEl.style.setProperty("--ffl-ly", "38%");
    rootEl.style.setProperty("--ffl-fl", "0");
    var height = o.height || "100svh";
    rootEl.style.height = height;
    rootEl.style.minHeight = height;

    var m = { L: null, S: restState(n, defaultOpen), open: defaultOpen, raf: 0, last: 0, reduced: false, mx: 0, my: 0, tx: 0, ty: 0, vx: 0, vy: 0, hover: 0, lift: 0, vl: 0 };

    function setOpenUI() {
      rootEl.classList.toggle("ffl-open", m.open);
      hint.setAttribute("aria-expanded", m.open ? "true" : "false");
      hintLabel.textContent = m.open ? closeLabel : openLabel;
      sheetEls.forEach(function (el) {
        el.setAttribute("aria-hidden", m.open ? "false" : "true");
        if (m.open) el.removeAttribute("inert"); else el.setAttribute("inert", "");
      });
    }

    function applyLayout(L) {
      var fw = L.fw, fh = L.fh, pw = L.pw;
      shell.style.width = fw + "px";
      shell.style.height = fh + "px";
      sheetEls.forEach(function (el) { el.style.width = pw + "px"; el.style.height = L.ph + "px"; });
      rootEl.style.setProperty("--ffl-t", Math.max(11, Math.min(19, fw * 0.031)).toFixed(2) + "px");
      rootEl.style.setProperty("--ffl-s", Math.max(7, Math.min(10.5, fw * 0.0165)).toFixed(2) + "px");
      rootEl.style.setProperty("--ffl-c", Math.max(9.5, Math.min(13, pw * 0.056)).toFixed(2) + "px");
      rootEl.style.setProperty("--ffl-m", Math.max(6, Math.round(pw * 0.05)) + "px");
      tab.style.display = L.compact ? "none" : "";
      var pcH = fh * 0.17;
      pclip.setAttribute("width", pcH * (24 / 94));
      pclip.setAttribute("height", pcH);
      pclip.style.top = -pcH * 0.13 + "px";
      var bcW = L.bcW;
      bclip.setAttribute("width", bcW);
      bclip.setAttribute("height", bcW * (64 / 120));
      bclip.style.marginLeft = fw - bcW * (104 / 120) + "px";
      bclip.style.marginTop = fh * 0.415 - bcW * (32 / 120) + "px";
      hint.style.bottom = L.vp + "px";
      hint.style.height = HINT_H + "px";
      rig.style.visibility = "visible";
    }

    function paint() {
      var s = m.L && m;
      if (!s) return;
      var lay = m.L;
      var P = pose(lay, m.S, m.lift);
      var amp = 10 - 7.5 * (P.angle / 180);
      shell.style.transformOrigin = (lay.W / 2 - P.bx).toFixed(1) + "px " + (lay.cy - P.by).toFixed(1) + "px";
      shell.style.transform = "translate3d(" + P.bx.toFixed(2) + "px," + P.by.toFixed(2) + "px,0) rotateX(" + (-m.ty * amp).toFixed(3) + "deg) rotateY(" + (m.tx * amp).toFixed(3) + "deg)";
      shell.style.setProperty("--ffl-lx", (50 + m.tx * 40).toFixed(1) + "%");
      shell.style.setProperty("--ffl-ly", (38 + m.ty * 34).toFixed(1) + "%");
      shell.style.setProperty("--ffl-fl", P.flash.toFixed(3));
      cover.style.transform = "rotateY(" + (-P.angle).toFixed(2) + "deg)";
      face.style.opacity = P.front ? "1" : "0";
      for (var i = 0; i < P.prints.length; i++) {
        var el = sheetEls[i];
        if (!el) continue;
        var q = P.prints[i];
        var deep = (1 - Math.max(0, Math.min(1, q.p))) * lay.fw * 0.007 * (1 + i * 0.2);
        el.style.transform = "translate3d(" + (q.x - lay.pw / 2 - P.bx - m.tx * deep).toFixed(2) + "px," + (q.y - lay.ph / 2 - P.by - m.ty * deep).toFixed(2) + "px,0) rotate(" + q.r.toFixed(3) + "deg)";
        el.style.zIndex = P.front ? "2" : "6";
      }
      bclip.style.transform = "translate3d(" + (P.clip.x - lay.jaw.x - (P.bx - lay.closed.x)).toFixed(2) + "px," + (P.clip.y - lay.jaw.y).toFixed(2) + "px,0) rotate(" + P.clip.r.toFixed(2) + "deg)";
      if (grad) grad.setAttribute("gradientTransform", "rotate(" + (18 + m.tx * 50 + m.ty * 24).toFixed(1) + " .5 .5)");
      if (light) light.setAttribute("azimuth", (235 + m.tx * 70).toFixed(1));
      if (gloss) gloss.setAttribute("x", (86 + m.tx * 9).toFixed(1));
    }

    function kick() {
      if (m.raf) return;
      m.last = 0;
      var tick = function () {
        var now = performance.now();
        var dt = m.last ? Math.min(100, now - m.last) : 16;
        m.last = now;
        var still = true;
        if (m.reduced) {
          m.S = restState(m.S.prints.length, m.open);
          m.tx = m.ty = m.vx = m.vy = m.lift = m.vl = 0;
        } else {
          still = step(m.S, m.open, dt);
          var left = dt / 1000;
          while (left > 1e-6) {
            var h = Math.min(left, 0.008);
            left -= h;
            m.vx += ((m.mx - m.tx) * 70 - m.vx * 11.5) * h; m.tx += m.vx * h;
            m.vy += ((m.my - m.ty) * 70 - m.vy * 11.5) * h; m.ty += m.vy * h;
            m.vl += ((m.hover - m.lift) * 150 - m.vl * 14) * h; m.lift += m.vl * h;
          }
          if (Math.abs(m.mx - m.tx) > 0.002 || Math.abs(m.my - m.ty) > 0.002 || Math.abs(m.vx) > 0.01 || Math.abs(m.vy) > 0.01) still = false;
          if (Math.abs(m.hover - m.lift) > 0.003 || Math.abs(m.vl) > 0.01) still = false;
        }
        paint();
        m.raf = still ? 0 : requestAnimationFrame(tick);
      };
      m.raf = requestAnimationFrame(tick);
    }

    function onKey(e) { if (e.key === "Escape") toggle(false); }
    function toggle(next) {
      var to = next === undefined ? !m.open : next;
      if (to === m.open) return;
      m.open = to;
      if (to) m.hover = 0;
      setOpenUI();
      if (to) document.addEventListener("keydown", onKey); else document.removeEventListener("keydown", onKey);
      if (o.onOpenChange) o.onOpenChange(to);
      kick();
    }

    if (o.onSelect) rootEl.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a.ffl-in[data-si]");
      if (!a || !m.open) return;
      e.preventDefault();
      var i = +a.getAttribute("data-si");
      o.onSelect(sheets[i], i, e);
    });

    var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    m.reduced = mq.matches;
    mq.addEventListener("change", function () { m.reduced = mq.matches; kick(); });

    new ResizeObserver(function (entries) {
      var r = entries[0].contentRect;
      if (r.width < 10 || r.height < 10) return;
      var lay = layoutFor(r.width, r.height, n);
      m.L = lay;
      if (m.S.prints.length !== n) m.S = restState(n, m.open);
      applyLayout(lay);
      paint();
    }).observe(rootEl);

    rootEl.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || m.reduced) return;
      var r = rootEl.getBoundingClientRect();
      m.mx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      m.my = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      kick();
    });
    rootEl.addEventListener("pointerleave", function () { m.mx = m.my = 0; m.hover = 0; kick(); });
    var hov = function (v) {
      return function (e) {
        if (e.pointerType !== "mouse" || m.reduced) return;
        m.hover = m.open ? 0 : v;
        kick();
      };
    };
    shell.addEventListener("pointerenter", hov(1));
    shell.addEventListener("pointerleave", hov(0));
    shell.addEventListener("click", function () { toggle(); });
    sheetEls.forEach(function (el) { el.addEventListener("click", function (e) { if (m.open) e.stopPropagation(); }); });
    hint.addEventListener("click", function () { toggle(); });

    setOpenUI();
    return { toggle: toggle, isOpen: function () { return m.open; } };
  }

  window.FrostedFolder = { mount: mount };
})();
