/* ===== 1.83: el menú lateral se cierra solo al entrar a una sección (ventana emergente o cambio de pantalla) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S;
  document.addEventListener('click', ev => {
    const b = ev.target && ev.target.closest && ev.target.closest('#gearMenu .dnav[data-act]'); if (!b) return;
    const tab = S.tab, mod = S.modal && S.modal.type;
    setTimeout(() => {
      const g = document.getElementById('gearMenu'); if (!g || g.hidden) return;
      if ((S.modal && S.modal.type !== mod) || S.tab !== tab || (S.panel && !b.matches('[data-act="gear"]'))) { if (A.hideDrawer) A.hideDrawer(); else g.hidden = true; }
    }, 60);
  });
})();
