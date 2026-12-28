/* ===== 1.111: Centro en red · quienes administran personalizan el centro (nombre, teléfono, dirección, correo, web, bienvenida, color y logo del turnero) ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, CL = A.cloud, esc = A.esc, $ = q => document.querySelector(q);
  if (!CL || !CL.api) return;
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const P = { loaded: false, busy: false, name: '', prof: {}, msg: '', err: '' };
  const KEYS = [['phone', 'Teléfono', 'tel', 'Ej.: 299 4123456'], ['wa', 'WhatsApp (con código de área, sin 0 ni 15)', 'tel', 'Ej.: 5492984123456'], ['email', 'Correo del centro', 'email', 'centro@ejemplo.com'], ['address', 'Dirección', 'text', 'Calle, número, localidad'], ['web', 'Web o Instagram', 'text', '@micentro']];
  A.ctrPerfilLoad = async () => {
    P.busy = true; P.err = ''; if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan();
    try { const r = await api('ov_center_profile_get'); if (r) { P.name = r.name || ''; P.prof = r.profile || {}; P.loaded = true; } else P.err = 'No se pudieron traer los datos del centro.'; }
    catch (e) { P.err = 'No se pudieron traer los datos. ¿Corriste el SQL nuevo en Supabase?'; }
    P.busy = false; if (S.tab === 'ctrpan' && A.render.ctrpan) A.render.ctrpan();
  };
  /* obras sociales con las que trabaja el centro: se marcan de las de esta cuenta y se pueden agregar otras */
  const osBox = sel => '<div class="field"><span class="lbl">Obras sociales con las que trabaja el centro</span><div class="cpf-os">' + Array.from(new Set((A.osList ? A.osList() : []).filter(o => o.on && o.kind !== 'particular').map(o => o.sigla).concat(sel))).sort((a, b) => a.localeCompare(b, 'es')).map(s => '<label class="chk"><input type="checkbox" class="cpfOs" value="' + esc(s) + '"' + (sel.indexOf(s) >= 0 ? ' checked' : '') + '> ' + esc(s) + '</label>').join('') + '</div><input id="cpf_osx" maxlength="200" placeholder="¿Falta alguna? Escribila (separá con comas)" aria-label="Agregar otras obras sociales"><p class="small-note">Aparecen para elegir al cargar un paciente y en el turnero del centro, junto con las que marcó cada odontólogo.</p></div>';
  A.ctrPerfilHTML = () => {
    const c = A.centroInfo && A.centroInfo() && A.centroInfo().center, p = P.prof || {};
    if (!P.loaded) return '<p class="small-note">' + (P.busy ? 'Trayendo los datos del centro…' : esc(P.err || '')) + '</p>' + (P.busy ? '' : '<div class="row-btns"><button class="btn" data-act="ctrPerfilReload">Reintentar</button></div>');
    return '<div class="cag-sec"><h2>Datos del centro</h2><p class="small-note">Lo pueden editar quienes administran el centro. Se ve en el turnero online que usan los pacientes.</p>' +
      '<div class="cpf-logo">' + (p.logo ? '<img src="' + esc(p.logo) + '" alt="Logo del centro">' : '<span class="cpf-nologo">Sin logo</span>') + '<div><b>Logo del centro</b><div class="row-btns"><label class="btn small filebtn">' + (p.logo ? 'Cambiar logo' : 'Subir logo') + '<input type="file" accept="image/*" data-chg="ctrPerfilLogo"></label>' + (p.logo ? '<button class="btn small ghost" data-act="ctrPerfilLogoDel">Quitar</button>' : '') + '</div></div></div>' +
      '<div class="field"><label for="cpfName">Nombre del centro</label><input id="cpfName" value="' + esc(P.name) + '" maxlength="80" placeholder="Ej.: Sensa"></div>' +
      KEYS.map(k => '<div class="field"><label for="cpf_' + k[0] + '">' + k[1] + '</label><input id="cpf_' + k[0] + '" type="' + k[2] + '" value="' + esc(p[k[0]] || '') + '" placeholder="' + esc(k[3]) + '" maxlength="120"></div>').join('') +
      '<div class="field"><label for="cpf_hours">Días y horarios de atención del centro</label><textarea id="cpf_hours" rows="2" maxlength="400" placeholder="Ej.: Lunes a viernes de 8 a 20 h">' + esc(p.hours || '') + '</textarea></div>' +
      '<div class="field"><label for="cpf_welcome">Mensaje de bienvenida en el turnero</label><textarea id="cpf_welcome" rows="2" maxlength="400" placeholder="Ej.: Elegí cómo querés atenderte. Es rápido.">' + esc(p.welcome || '') + '</textarea></div>' +
      osBox(Array.isArray(p.os) ? p.os : []) +
      '<div class="field"><label for="cpf_color">Color del turnero</label><input id="cpf_color" type="color" value="' + esc(p.color || '#0b6b6f') + '"></div>' +
      '<div class="row-btns"><button class="btn primary" data-act="ctrPerfilSave">Guardar datos del centro</button>' + (c && c.code ? '<a class="btn" target="_blank" rel="noopener" href="https://odontovoz.com.ar/centro.html?c=' + esc(c.code) + '">Ver el turnero</a>' : '') + '</div>' +
      (P.msg ? '<p class="m-msg">' + esc(P.msg) + '</p>' : '') + '</div>';
  };
  A.acts.ctrPerfilReload = () => A.ctrPerfilLoad();
  const read = () => { const o = { logo: P.prof.logo || '' }; KEYS.forEach(k => { o[k[0]] = (($('#cpf_' + k[0]) || {}).value || '').trim(); }); o.hours = (($('#cpf_hours') || {}).value || '').trim(); o.welcome = (($('#cpf_welcome') || {}).value || '').trim(); o.color = (($('#cpf_color') || {}).value || '').trim(); const n = $('#cpfName'); if (n) P.name = n.value.trim(); const x = $('#cpf_osx'); if (x) o.os = Array.from(document.querySelectorAll('.cpfOs:checked')).map(c => c.value).concat(x.value.split(',').map(s => s.trim()).filter(Boolean)); else if (P.prof.os) o.os = P.prof.os; return o; };
  A.acts.ctrPerfilSave = async () => {
    const o = read(); if (P.name.length < 2) { P.msg = 'Poné el nombre del centro.'; A.render.ctrpan(); return; }
    if (o.color === '#0b6b6f') delete o.color;
    try { const ok = await api('ov_center_profile_set', { p_name: P.name, p_profile: o }); if (ok === false) { P.msg = 'No se pudo guardar.'; } else { P.prof = o; P.msg = ''; if (A.osCentroReset) A.osCentroReset(); A.toast('Datos del centro guardados.'); if (A.centroLoad) A.centroLoad(); } }
    catch (e) { P.msg = 'No se pudo guardar. Revisá la conexión y que hayas corrido el SQL nuevo.'; }
    if (S.tab === 'ctrpan') A.render.ctrpan();
  };
  A.acts.ctrPerfilLogoDel = () => { P.prof = Object.assign({}, read(), { logo: '' }); A.render.ctrpan(); };
  /* el logo se achica a 256 px antes de guardarlo */
  A.chg.ctrPerfilLogo = el => {
    const f = el.files && el.files[0]; if (!f) return; if (!/^image\//.test(f.type)) { A.toast('Ese archivo no es una imagen.'); return; }
    const rd = new FileReader();
    rd.onload = () => { const im = new Image(); im.onload = () => {
      const k = Math.min(1, 256 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k));
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); let u = cv.toDataURL('image/png'); if (u.length > 200000) u = cv.toDataURL('image/jpeg', 0.85);
      if (u.length > 230000) { A.toast('El logo es muy pesado. Probá con otro.'); return; }
      const o = read(); o.logo = u; P.prof = o; A.render.ctrpan();
    }; im.onerror = () => A.toast('No se pudo leer la imagen.'); im.src = rd.result; };
    rd.readAsDataURL(f);
  };
  const css = document.createElement('style'); css.id = 'ovApp195';
  css.textContent = '.cpf-logo{display:flex;gap:12px;align-items:center;margin:10px 0;padding:10px;border:1px dashed var(--line);border-radius:12px;flex-wrap:wrap}.cpf-logo img{max-width:110px;max-height:70px;object-fit:contain;border-radius:8px;background:var(--surface-2);padding:4px}.cpf-os{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:2px 10px;max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:8px 10px}.cpf-os .chk{margin:0;min-height:30px;align-items:center;font-size:13.5px;color:var(--ink)}.cpf-os .chk input{width:18px;height:18px;min-height:0;padding:0;flex:none}.cpf-nologo{width:110px;height:60px;display:grid;place-items:center;border-radius:8px;background:var(--surface-2);font-size:12px;color:var(--ink-2)}';
  document.head.appendChild(css);
})();
