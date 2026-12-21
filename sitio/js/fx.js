/* OdontoVoz · efectos de aparición al desplazarse (solo presentación; si algo falla o el equipo pide menos movimiento, todo se ve igual, sin efectos) */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  var root = document.documentElement; root.classList.add('js-fx');
  var sel = '.uc,.about-card,.card-l,.trust li,.plan,.steps li,.ph,.gal-pc figure,.vs>div,.faq details,.qk,.demo,.reel,.sec-head,.aliada-in,.say li,.quick,.pillars li';
  var els = document.querySelectorAll(sel);
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  els.forEach(function (el, i) { el.classList.add('rv'); el.style.setProperty('--d', ((i % 4) * 70) + 'ms'); io.observe(el); });
  setTimeout(function () { document.querySelectorAll('.rv:not(.in)').forEach(function (el) { el.classList.add('in'); }); }, 6000);
})();

/* OdontoVoz · movimiento extra (1.139): entrada de la portada, barra de lectura, barra superior al bajar e inclinación suave de las capturas. Solo presentación: no cambia ningún texto. */
(function () {
  'use strict';
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var root = document.documentElement; root.classList.add('js-mo');
  var bar = document.createElement('div'); bar.className = 'ov-prog'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar);
  var top = document.querySelector('.topbar'), tick = false;
  function onScroll() {
    tick = false;
    var h = document.documentElement.scrollHeight - innerHeight, y = scrollY || pageYOffset;
    bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
    if (top) top.classList.toggle('ov-down', y > 8);
  }
  addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
  if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.hero .demo, .gal3 .frame2, .gal-pc .pc').forEach(function (el) {
      el.classList.add('ov-tilt');
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, yy = (e.clientY - r.top) / r.height - .5;
        el.style.setProperty('--rx', (-yy * 6).toFixed(2) + 'deg'); el.style.setProperty('--ry', (x * 8).toFixed(2) + 'deg');
      });
      el.addEventListener('pointerleave', function () { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
  }
})();

/* OdontoVoz · 3D (1.139): campo de partículas en 3D que ondula como una onda de voz y sigue al mouse, en la portada y el cierre; capturas que entran en perspectiva al bajar. Solo presentación: no cambia ningún texto. */
(function () {
  'use strict';
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var small = innerWidth < 700;
  function field(host, light) {
    var cv = document.createElement('canvas'); cv.className = 'ov-3d'; cv.setAttribute('aria-hidden', 'true');
    host.insertBefore(cv, host.firstChild);
    var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = Math.min(2, devicePixelRatio || 1), run = false, t0 = performance.now();
    var NX = small ? 34 : 64, NZ = small ? 18 : 30, mx = 0, my = 0, tx = 0, ty = 0;
    var col = light ? [14, 141, 146] : [25, 195, 199];
    function size() { var r = host.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function frame(now) {
      if (!run) return;
      var t = (now - t0) / 1000; mx += (tx - mx) * .05; my += (ty - my) * .05;
      ctx.clearRect(0, 0, W, H);
      var cx = W * .5, cy = H * (light ? .64 : .78), f = Math.max(W, H) * .9, cam = 7, rotY = mx * .35, rotX = .42 + my * .15;
      var cy1 = Math.cos(rotY), sy1 = Math.sin(rotY), cx1 = Math.cos(rotX), sx1 = Math.sin(rotX);
      for (var j = 0; j < NZ; j++) {
        for (var i = 0; i < NX; i++) {
          var x = (i / (NX - 1) - .5) * 16, z = (j / (NZ - 1) - .5) * 8;
          var d = Math.sqrt(x * x + z * z);
          var y = (Math.sin(d * 1.1 - t * 1.6) * .45 * Math.exp(-d * .08) + Math.sin(x * .7 + t * 1.1) * .25 + Math.cos(z * 1.2 - t * .8) * .16);
          var X = x * cy1 - z * sy1, Z = x * sy1 + z * cy1;
          var Y = y * cx1 - Z * sx1; Z = y * sx1 + Z * cx1;
          var s = f / (Z + cam); if (s <= 0) continue;
          var px = cx + X * s * .5, py = cy + Y * s * .5;
          if (px < -10 || px > W + 10 || py < -10 || py > H + 10) continue;
          var k = Math.max(0, Math.min(1, (cam + 4 - Z) / 9)), a = (light ? .38 : .5) * k * (.45 + (y + .5) * .6);
          ctx.fillStyle = 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + a.toFixed(3) + ')';
          var r = (light ? 1.5 : 1.7) * k + .3; ctx.fillRect(px - r, py - r, r * 2, r * 2);
        }
      }
      requestAnimationFrame(frame);
    }
    size(); addEventListener('resize', size);
    host.addEventListener('pointermove', function (e) { var r = host.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - .5; ty = (e.clientY - r.top) / r.height - .5; });
    new IntersectionObserver(function (es) { var on = es[0].isIntersecting; if (on && !run) { run = true; requestAnimationFrame(frame); } else if (!on) run = false; }).observe(host);
  }
  var h = document.querySelector('.hero'); if (h) field(h, true);
  var fi = document.querySelector('.final'); if (fi) field(fi, false);
  var shots = document.querySelectorAll('.gal3 .ph, .gal-pc figure');
  if (shots.length) {
    var tick = false;
    function persp() {
      tick = false;
      shots.forEach(function (el, i) {
        var r = el.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight * .7)));
        el.style.setProperty('--px', ((1 - p) * 26).toFixed(1) + 'deg');
        el.style.setProperty('--pz', ((1 - p) * -120).toFixed(0) + 'px');
      });
    }
    document.documentElement.classList.add('js-3d');
    addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(persp); } }, { passive: true }); persp();
  }
})();
