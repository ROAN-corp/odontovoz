/* ===== 1.66: celular de contacto de la cuenta: se pide al crearla; si falta (cuentas anteriores), la app lo pide una vez y lo guarda para que los administradores puedan avisar de vencimientos ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc, CL = A.cloud, $ = q => document.querySelector(q);
  if (!CL || !CL.api) return;
  const KEY = 'odontovoz.contactSkip';
  const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* nada */ } } };
  const digits = v => String(v || '').replace(/\D/g, '');
  const owner = () => !!(CL.session && CL.session.user && (!CL.ownerId || CL.ownerId === CL.session.user.id) && !CL.member);
  let saving = false, asked = false;
  A.contactSave = async phone => {
    const d = digits(phone); if (d.length < 8 || d.length > 15) throw new Error('Escribí un celular válido, con código de área.');
    await CL.api('/rest/v1/rpc/ov_set_contact', { method: 'POST', body: { p_phone: d } }); if (CL.lic) CL.lic.contact_phone = d; return d;
  };
  async function check() {
    if (saving || A.DEMO || !CL.session || !CL.lic || !owner() || CL.lic.contact_phone || navigator.onLine === false) return;
    /* si lo escribió al crear la cuenta, se guarda solo */
    const m = digits(CL.session.user.phone); if (m.length >= 8) { saving = true; try { await A.contactSave(m); } catch (e) { /* se reintenta */ } finally { saving = false; } if (CL.lic.contact_phone) return; }
    if (asked || (S.modal && S.modal.type !== 'contactAsk')) return;
    const skip = +(ls.get(KEY) || 0); if (skip && Date.now() - skip < 3 * 86400000) return;
    asked = true; S.modal = { type: 'contactAsk' }; A.renderModal();
  }
  MF.contactAsk = () => A.modalShell('Dejanos un celular de contacto',
    '<p class="m-lead">Lo usamos solo para avisarte cuando tu prueba o suscripción esté por vencer, y para ayudarte si necesitás algo. No lo compartimos con nadie.</p>' +
    '<div class="field"><label for="ctPhone">Celular (con código de área)</label><input id="ctPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Ej.: 298 4513279"></div><div id="ctMsg" class="m-msg"></div>',
    '<button class="btn" data-act="contactLater">Más tarde</button><button class="btn primary" data-act="contactGo">Guardar</button>');
  A.acts.contactLater = () => { ls.set(KEY, String(Date.now())); S.modal = null; A.renderModal(); };
  A.acts.contactGo = async () => {
    const msg = $('#ctMsg'), v = ($('#ctPhone') || {}).value || '';
    try { await A.contactSave(v); S.modal = null; A.renderModal(); A.toast('Gracias. Guardamos tu celular de contacto.'); }
    catch (e) { if (msg) msg.textContent = /could not find|schema cache/i.test(String(e.message)) ? 'Todavía no está habilitado en el servidor. Probá más tarde.' : (e.message || 'No se pudo guardar.'); }
  };
  A.contactCheck = check;
  setInterval(check, 20000); setTimeout(check, 8000);
})();
