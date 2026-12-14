/* Pixel-stars background — dependency-free port of the "BackgroundPixelStars" component.
   Chunky 16-bit twinkling stars + occasional pixel shooting stars on a fixed canvas.
   PixelStars.mount() -> { destroy() } */
(function (g) {
  var COLORS = ["#FFFFFF", "#FFFFAA", "#AAAAFF", "#FFAAAA", "#AAFFAA", "#FFAAFF", "#AAFFFF"];
  var DENS = 0.00004, TWP = 0.7, TMIN = 2, TMAX = 4, PX = 5, REGEN = 5000, PCT = 0.15, SPX = 2, FPS = 16;
  function mount() {
    var cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0";
    document.body.insertBefore(cv, document.body.firstChild);
    var ctx = cv.getContext("2d"), stars = [], shots = [], raf = 0, last = 0, dead = false, timers = [];
    var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, interval = 1000 / FPS;
    function mk() {
      return { x: Math.floor(Math.random() * (cv.width / PX)) * PX, y: Math.floor(Math.random() * (cv.height / PX)) * PX,
        color: COLORS[Math.floor(Math.random() * COLORS.length)], base: 0, cur: 0, tw: Math.random() < TWP,
        spd: TMIN + Math.random() * (TMAX - TMIN), dir: -1, t: 0, init: function () { this.base = this.cur = Math.random() * .5 + .5; return this; } }.init();
    }
    function size() { cv.width = innerWidth; cv.height = innerHeight; stars = []; for (var i = 0, n = Math.floor(cv.width * cv.height * DENS); i < n; i++) stars.push(mk()); }
    function regen() { for (var i = 0, n = Math.max(1, Math.floor(stars.length * PCT)); i < n; i++) stars[Math.floor(Math.random() * stars.length)] = mk(); }
    function shoot() {
      if (dead) return;
      if (!document.hidden) shots.push({ x: Math.random() * innerWidth, y: 0, a: 45 + Math.random() * 90, sp: Math.random() * 5 + 8, d: 0, tr: [] });
      timers.push(setTimeout(shoot, Math.random() * 4000 + 2000));
    }
    function draw(ts) {
      raf = 0; if (dead) return;
      if (ts - last < interval) { raf = requestAnimationFrame(draw); return; }
      last = ts; ctx.clearRect(0, 0, cv.width, cv.height);
      stars.forEach(function (s) {
        ctx.fillStyle = s.color; ctx.globalAlpha = s.cur; ctx.fillRect(s.x, s.y, PX, PX);
        if (s.tw && !reduce) {
          s.t += 1 / FPS; if (s.t >= s.spd) { s.t = 0; s.dir *= -1; }
          var half = s.t / s.spd < .5; s.cur = (s.dir < 0) === half ? s.base : s.base * .3;
        }
      });
      ctx.globalAlpha = 1;
      shots = shots.map(function (s) {
        var r = s.a * Math.PI / 180, nd = s.d + s.sp, tr = s.tr.slice();
        if (nd % 8 < s.sp) tr.push({ x: s.x, y: s.y, o: 1 });
        tr = tr.map(function (p) { return { x: p.x, y: p.y, o: p.o - .1 }; }).filter(function (p) { return p.o > 0; });
        return { x: s.x + s.sp * Math.cos(r), y: s.y + s.sp * Math.sin(r), a: s.a, sp: s.sp, d: nd, tr: tr };
      }).filter(function (s) { return s.x >= -30 && s.x <= innerWidth + 30 && s.y >= -30 && s.y <= innerHeight + 30; });
      shots.forEach(function (s) {
        var r = s.a * Math.PI / 180;
        s.tr.forEach(function (p) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(r); ctx.translate(-p.x, -p.y); ctx.fillStyle = "rgba(180,242,255," + p.o + ")"; ctx.fillRect(p.x, p.y, SPX, SPX); ctx.restore(); });
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(r); ctx.translate(-s.x, -s.y); ctx.fillStyle = "#fff";
        for (var y = 0; y < 2; y++) for (var x = 0; x < 4; x++) { if ((x === 0 && y === 1) || (x === 3 && y === 0)) continue; ctx.fillRect(s.x + x * SPX, s.y + y * SPX, SPX, SPX); }
        ctx.restore();
      });
      raf = requestAnimationFrame(draw);
    }
    size(); raf = requestAnimationFrame(draw);
    if (!reduce) shoot();
    timers.push(setInterval(regen, REGEN));
    addEventListener("resize", size);
    return { destroy: function () { dead = true; cancelAnimationFrame(raf); timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); removeEventListener("resize", size); cv.remove(); } };
  }
  g.PixelStars = { mount: mount };
})(window);
