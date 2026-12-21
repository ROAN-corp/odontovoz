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
