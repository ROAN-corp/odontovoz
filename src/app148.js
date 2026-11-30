/* ===== 1.64: al tocar un aviso para administradores (cuenta nueva, vencimientos…) se abre el panel de cuentas ===== */
(function () {
  'use strict';
  const A = window.App;
  if (!A || !A.acts) return;
  A.acts.adminOpen = () => { try { window.open('https://odontovoz.com.ar/admin.html', '_blank', 'noopener'); } catch (e) { /* nada */ } };
})();
