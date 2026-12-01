/* ===== 1.69: Centro odontológico (vínculo de cuentas): un centro habilitado por ROAN tiene un código; cada odontólogo, con su cuenta propia, se une con ese código y el centro lo aprueba. Nada de lo existente cambia ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api) return;
  const PUBLIC = 'https://odontovoz.com.ar/app/';
  const ls = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } } };
  const real = () => !!(CL.session && CL.conf && CL.conf() && !A.DEMO && !CL.readonly);
  const lic = () => CL.lic || null;
  const isOwner = () => !!(CL.session && CL.session.user && CL.ownerId && CL.session.user.id === CL.ownerId);
  /* ¿esta cuenta es un centro (lo habilita ROAN desde el panel)? */
  A.centroOn = () => !!(real() && lic() && lic().centro === true);
  const linked = () => ls.get('odontovoz.centroLink', '') === '1';
  const shown = () => real() && isOwner() && (A.centroOn() || linked());
  let info = null, msg = '', pre = '', draft = {};
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  async function load() {
    if (!shown()) { info = null; menu(); return null; }
    try { info = await api('ov_center_me'); if (info && info.link) ls.set('odontovoz.centroLink', '1'); else if (!A.centroOn()) ls.set('odontovoz.centroLink', ''); }
    catch (e) { msg = 'No se pudo traer la información del centro.'; }
    menu(); if (S.modal && S.modal.type === 'ctr') A.renderModal(); return info;
  }
  A.centroLoad = load;

  /* ---------- ventana ---------- */
  const stTxt = s => (s === 'activo' ? 'Aprobado' : s === 'pendiente' ? 'Esperando aprobación' : s);
  MF.ctr = () => {
    let b = '';
    const c = info && info.center, lk = info && info.link;
    if (c) {
      const url = PUBLIC + '?centro=' + encodeURIComponent(c.code);
      b = '<p class="m-lead">Este es tu centro. Los odontólogos se unen con su propia cuenta: ellos manejan su agenda, su caja y su stock; vos ves quién está vinculado.</p>' +
        '<div class="ctr-code"><span>Código del centro</span><b>' + esc(c.code) + '</b></div>' +
        '<div class="row-btns"><button class="btn small primary" data-act="ctrCopy" data-t="' + esc(url) + '">Copiar el link para invitar</button></div>' +
        '<p class="small-note">Mandales ese link o el código. Cada odontólogo entra con su cuenta, pone su número de consultorio y vos lo aprobás acá.</p>' +
        '<h3 class="sl-h">Odontólogos del centro</h3>' +
        ((c.links || []).length ? '<ul class="sl-ul">' + c.links.map(l => '<li class="sl-row"><div class="sl-who"><b>' + esc(l.name || l.email || 'Odontólogo') + '</b><span>' + esc(l.email || '') + ' · ' + esc(stTxt(l.status)) + '</span></div><div class="sl-b"><label class="ctr-room">Consultorio <input id="ctrR' + esc(l.member) + '" value="' + esc(l.room || '') + '" maxlength="30"></label>' +
          '<button class="btn small primary" data-act="ctrSet" data-m="' + esc(l.member) + '" data-st="activo">' + (l.status === 'activo' ? 'Guardar' : 'Aprobar') + '</button><button class="btn small danger" data-act="ctrSet" data-m="' + esc(l.member) + '" data-st="baja">Quitar</button></div></li>').join('') + '</ul>'
          : '<p class="small-note">Todavía no se unió nadie. Mandales el link para invitar.</p>');
    } else if (lk) {
      b = '<p class="m-lead">Estás vinculado a <b>' + esc(lk.name || 'un centro odontológico') + '</b>.</p>' +
        '<div class="ctr-code"><span>Tu consultorio</span><b>' + esc(lk.room || '—') + '</b></div>' +
        '<p class="small-note">Estado: <b>' + esc(stTxt(lk.status)) + '</b>. Tu agenda, tu caja, tu stock y tus historias siguen siendo solo tuyos.</p>' +
        '<div class="row-btns"><button class="btn small danger" data-act="ctrLeave">Salir del centro</button></div>';
    } else {
      b = '<p class="m-lead">Unite al centro donde atendés con el código que te dio el centro.</p>' +
        '<div class="field"><label for="ctrCode">Código del centro</label><input id="ctrCode" value="' + esc(draft.code || pre) + '" maxlength="12" autocapitalize="characters" placeholder="Ej.: C7K2M9QX"></div>' +
        '<div class="field"><label for="ctrName">Tu nombre (como te ve el centro)</label><input id="ctrName" value="' + esc(draft.name || (A.myProName && A.myProName()) || A.CLINIC || '') + '" maxlength="60"></div>' +
        '<div class="field"><label for="ctrRoom">Tu número de consultorio</label><input id="ctrRoom" value="' + esc(draft.room || '') + '" maxlength="30" placeholder="Ej.: 5"></div>' +
        '<div class="row-btns"><button class="btn primary" data-act="ctrJoin">Enviar solicitud</button></div>';
    }
    return A.modalShell('Centro odontológico', b + (msg ? '<p class="m-msg">' + esc(msg) + '</p>' : ''), '<button class="btn primary" data-act="closeModal">Listo</button>');
  };
  A.acts.ctrOpen = async () => { msg = ''; if (!real()) { A.toast('Entrá con tu cuenta para unirte a un centro.'); return; } S.modal = { type: 'ctr' }; A.renderModal(); await load(); };
  A.acts.ctrJoin = async () => {
    const code = (($('#ctrCode') || {}).value || '').trim(), name = (($('#ctrName') || {}).value || '').trim(), room = (($('#ctrRoom') || {}).value || '').trim();
    draft = { code, name, room };
    if (!code) { msg = 'Escribí el código del centro.'; A.renderModal(); return; }
    if (!room) { msg = 'Escribí tu número de consultorio.'; A.renderModal(); return; }
    try { const r = await api('ov_center_join', { p_code: code, p_name: name, p_room: room }); if (r && r.ok) { ls.set('odontovoz.centroLink', '1'); msg = ''; pre = ''; draft = {}; A.toast('Solicitud enviada. El centro tiene que aprobarla.'); } else msg = (r && r.msg) || 'No se pudo enviar.'; }
    catch (e) { msg = 'No se pudo enviar. Revisá la conexión.'; }
    await load(); A.renderModal();
  };
  A.acts.ctrSet = async el => {
    const m = el.getAttribute('data-m'), st = el.getAttribute('data-st'), room = (($('#ctrR' + m) || {}).value || '').trim();
    if (st === 'baja' && !window.confirm('¿Quitar a este odontólogo del centro?')) return;
    try { await api('ov_center_set', { p_member: m, p_status: st, p_room: room || null }); msg = ''; } catch (e) { msg = 'No se pudo guardar.'; }
    await load(); A.renderModal();
  };
  A.acts.ctrLeave = async () => {
    if (!window.confirm('¿Salir del centro? Tu cuenta y tus datos siguen siendo tuyos.')) return;
    try { await api('ov_center_leave'); ls.set('odontovoz.centroLink', ''); info = null; msg = ''; } catch (e) { msg = 'No se pudo salir.'; }
    S.modal = null; A.renderModal(); A.toast('Saliste del centro.'); menu();
  };
  A.acts.ctrCopy = el => { const u = el.getAttribute('data-t'); try { navigator.clipboard.writeText(u).then(() => A.toast('Link copiado.'), () => A.toast('Copialo a mano: ' + u)); } catch (e) { A.toast('Copialo a mano: ' + u); } };

  /* ---------- entrada en el menú: solo si la cuenta es un centro o ya está vinculada ---------- */
  const ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18M5 21V8l7-4 7 4v13"/><path d="M9 21v-5h6v5M9 11h.01M15 11h.01"/></svg>';
  function menu() {
    const nav = $('#gearMenu .dr-nav'); if (!nav) return; const ex = $('#drCentro');
    if (!shown()) { if (ex) ex.remove(); return; }
    if (ex) return;
    nav.insertAdjacentHTML('afterbegin', '<button class="dnav" id="drCentro" data-act="ctrOpen">' + ICO + '<span class="t">Centro odontológico</span></button>');
  }
  const arPrev = A.afterRefresh; A.afterRefresh = function () { if (arPrev) arPrev.apply(this, arguments); try { menu(); } catch (e) { /* nada */ } };
  setTimeout(load, 4000);

  /* el link de invitación del centro: /app/?centro=CODIGO abre «Unirme» con el código puesto */
  try {
    const q = new URLSearchParams(location.search), code = q.get('centro');
    if (code) {
      pre = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); q.delete('centro'); const qs = q.toString(); history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
      let tries = 0; const t = setInterval(() => { tries++; if (real()) { clearInterval(t); if (!A.centroOn()) A.acts.ctrOpen(); } else if (tries > 40) clearInterval(t); }, 1500);
    }
  } catch (e) { /* nada */ }

  const css = document.createElement('style'); css.id = 'ovApp158';
  css.textContent = '.ctr-code{display:flex;flex-direction:column;gap:2px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2);padding:10px 14px;margin:10px 0}.ctr-code span{font-size:12.5px;color:var(--ink-2)}.ctr-code b{font-size:26px;letter-spacing:.14em}' +
    '.ctr-room{display:flex;align-items:center;gap:6px;font-size:13px;color:var(--ink-2)}.ctr-room input{width:90px}';
  document.head.appendChild(css);
})();
