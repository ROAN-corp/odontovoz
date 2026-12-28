/* ===== 1.115: Centro en red · cuenta solo de administración (sin odontólogo ni agenda propia) y aviso claro si la cuenta no figura como centro ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, CL = A.cloud, esc = A.esc;
  if (!CL) return;
  const on = () => !!(A.CFG && A.CFG.ctrSoloAdm);
  const isBoss = () => !!(A.centroInfo && A.centroInfo() && A.centroInfo().center);
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const mark = () => { try { document.body.classList.toggle('ctr-soloadm', on() && real()); } catch (e) { /* nada */ } };
  /* 1.163: cuentas sin odontólogo propio. La app pone un «Profesional» de relleno (con horarios de fábrica) cuando no hay ninguno
     cargado: en la cuenta de un centro no es nadie, y una cuenta marcada «solo de administración» no ofrece ninguno */
  const relleno = p => !!(p && p.blank && !p.custom && p.name === 'Profesional');
  const isCenter = () => !!(A.centroOn && A.centroOn()) || isBoss();
  A.ownPros = list => (on() ? [] : isCenter() ? (list || []).filter(p => !relleno(p)) : list || []);
  /* la casilla, también en Configuración › Profesionales */
  A.soloAdmHTML = () => (isCenter() ? '<label class="chk"><input type="checkbox" data-chg="ctrSoloAdm"' + (on() ? ' checked' : '') + '> Esta cuenta es solo de administración: sin odontólogo ni agenda propia</label>' : '');
  /* agenda propia fuera de vista: el botón del menú se esconde y cualquier acceso lleva al Centro en red */
  if (!document.getElementById('ctrSoloAdmCss')) { const st = document.createElement('style'); st.id = 'ctrSoloAdmCss'; st.textContent = 'body.ctr-soloadm .dnav[data-tab="agenda"]{display:none}'; document.body.appendChild(st); }
  /* se envuelve cuando termina de cargar todo: el arranque redefine A.acts.tab más abajo */
  setTimeout(() => { const tabPrev = A.acts.tab;
  A.acts.tab = function (el) { if (on() && real() && el && el.getAttribute && el.getAttribute('data-tab') === 'agenda' && A.acts.cagOpen) return A.acts.cagOpen(); return tabPrev.apply(this, arguments); }; }, 0);
  const arPrev = A.afterRefresh; A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); mark(); };
  /* al abrir la app con esta cuenta, entra directo al Centro en red (una vez por sesión) */
  setTimeout(() => { mark(); try { if (on() && real() && !sessionStorage.getItem('odontovoz.ctrSoloGo') && S.tab === 'inicio' && A.acts.cagOpen) { sessionStorage.setItem('odontovoz.ctrSoloGo', '1'); A.acts.cagOpen(); } } catch (e) { /* nada */ } }, 6000);
  /* tarjeta en «Datos del centro» */
  const hPrev = A.ctrPerfilHTML;
  A.ctrPerfilHTML = () => (hPrev ? hPrev() : '') + (A.memberRaw && A.memberRaw() && A.memberRaw().role !== 'admin' && !(A.isSocio && A.isSocio()) ? '' : '<div class="cag-sec"><h2>Esta cuenta</h2><label class="chk"><input type="checkbox" data-chg="ctrSoloAdm"' + (on() ? ' checked' : '') + '> Esta cuenta es solo de administración: sin odontólogo ni agenda propia</label><p class="small-note">Sirve para la cuenta que arma el centro y que usan las secretarias. Se esconde la agenda de esta cuenta y no sale ningún odontólogo propio en «Agenda de todos». Los odontólogos del centro entran con su propia cuenta y no se tocan. Lo podés volver a cambiar cuando quieras.</p></div>');
  A.chg.ctrSoloAdm = el => { if (el.checked) A.CFG.ctrSoloAdm = true; else delete A.CFG.ctrSoloAdm; (A.saveNow || A.save)(); mark(); if (A.tnPublish) A.tnPublish(true); if (S.modal) A.renderModal(); A.toast(el.checked ? 'Listo: esta cuenta ya no muestra agenda propia.' : 'Esta cuenta vuelve a mostrar su agenda.'); if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan(); };
  /* si la cuenta no figura como centro, se dice por qué (antes solo decía «no estás en ningún centro») */
  A.ctrDiag = () => {
    if (isBoss() || !real()) return '';
    const mail = (CL.session && CL.session.user && CL.session.user.email) || '', own = !!(CL.session && CL.session.user && CL.ownerId && CL.session.user.id === CL.ownerId);
    const hab = A.centroOn && A.centroOn();
    let why = hab ? 'El servidor no devolvió el centro de esta cuenta. Probá «Cerrar sesión» y volver a entrar, o avisá a ROAN.' : (own ? 'Esta cuenta todavía no está habilitada como centro. ROAN la habilita desde el panel de licencias (opción «Centro en red»).' : 'Entraste con un usuario del equipo que no administra el centro. Pedile al titular que te dé «Centro en red: acceso total» (Ajustes › Usuarios del equipo › Permisos). Si ya lo tenés, falta correr el SQL nuevo (secretaria-total).');
    return '<div class="cag-ban bad"><b>No aparecen las opciones para administrar el centro</b><span>' + esc(why) + (mail ? ' Cuenta actual: ' + esc(mail) + '.' : '') + '</span></div>';
  };
})();
