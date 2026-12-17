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
