/* ===== 1.160: ver la contraseña (o el PIN) que se está escribiendo ===== */
(function () {
  'use strict';
  /* cada campo de contraseña o PIN suma su botón «Mostrar», también los que aparecen después */
  const add = i => {
    if (i.dataset.pweye) return; i.dataset.pweye = '1';
    i.setAttribute('autocapitalize', 'off'); i.setAttribute('autocorrect', 'off'); i.spellcheck = false;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pw-eye'; b.textContent = '👁 Mostrar'; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('mousedown', e => e.preventDefault());                 /* no cierra el teclado */
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const see = i.type === 'password'; i.type = see ? 'text' : 'password'; b.textContent = see ? '🙈 Ocultar' : '👁 Mostrar'; b.setAttribute('aria-pressed', String(see)); });
    i.insertAdjacentElement('afterend', b);
  };
  let due = false;
  const scan = () => { due = false; document.querySelectorAll('input[type=password]:not([data-pweye])').forEach(add); };
  new MutationObserver(() => { if (!due) { due = true; requestAnimationFrame(scan); } }).observe(document.body, { childList: true, subtree: true });
  scan();
  const css = document.createElement('style');
  css.textContent = '.pw-eye{display:block;margin:4px 0 0 auto;padding:6px 10px;border:0;background:none;color:inherit;opacity:.8;font:inherit;font-size:13px;cursor:pointer}';
  document.head.appendChild(css);
})();
