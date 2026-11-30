/* ===== 1.63: «Ingresar» desde la web (odontovoz.com.ar): el enlace /app/?entrar=1 abre directo la pantalla para entrar con usuario; si ya hay sesión, entra a la app normal ===== */
(function () {
  'use strict';
  const A = window.App, CL = A.cloud;
  if (!A.acts || !A.acts.loginOpen) return;
  let want = false;
  try { const q = new URLSearchParams(location.search); want = q.has('entrar') || location.hash === '#entrar'; } catch (e) { want = false; }
  if (!want) return;
  /* se limpia el enlace para que al recargar no vuelva a abrir el ingreso */
  try { const q = new URLSearchParams(location.search); q.delete('entrar'); const qs = q.toString(); history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + (location.hash === '#entrar' ? '' : location.hash)); } catch (e) { /* nada */ }
  const go = () => {
    if (CL && CL.session) return;                       /* ya entró: se queda en la app */
    document.querySelectorAll('#intro,.intro').forEach(x => { x.hidden = true; });
    try { A.acts.loginOpen(); } catch (e) { /* nada */ }
  };
  /* se espera un instante a que la app recupere la sesión guardada, y se vuelve a mirar */
  setTimeout(go, 1500);
})();
