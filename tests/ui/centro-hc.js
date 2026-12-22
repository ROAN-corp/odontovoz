/* 1.153: Centro en red · tocar el nombre de un paciente en la agenda del centro abre su historia clínica (solo lectura).
   Datos inventados. Uso: node tests/ui/centro-hc.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), INDEX = process.env.INDEX || path.join(ROOT, 'index.html');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1500, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  const asked = []; let sql = true, cons = true;
  await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') { const d = body.p_from; return { ok: true, code: 'CT', name: 'C', dentists: [{ m: 'hA', name: 'Dr A', room: '1' }], days: { [d]: [
      { m: 'hA', i: 'a1', t: 600, d: 30, n: 'Uno Inventado', w: 'Control', s: 'pendiente', p: '1155550001' },
      { m: 'hA', i: 'a2', t: 720, d: 30, n: 'Dos Inventado', w: '', s: 'pendiente' }] } }; }
    if (fn === 'ov_cag_patient') { asked.push(body.p_i); if (!sql) throw new Error('Could not find the function public.ov_cag_patient');
      return body.p_i === 'a1' ? { ok: true, dni: '30111222', name: 'Uno Inventado', cov: 'OSPE', phone: '1155550001' } : { ok: false }; }
    if (fn === 'ov_chc_list') return { ok: true, cons, entries: [
      { id: 'n-indep', date: '2026-11-03', at: '2026-11-03T10:00', kind: 'nota', text: 'Conducto en pieza 36', name: 'Dra. Independiente', mine: false },
      { id: 'n-local', date: '2026-10-01', at: '2026-10-01T10:00', kind: 'nota', text: 'Limpieza completa', name: 'Del Centro', mine: true },
      { id: 'n-mal', date: '2026-09-01', at: '2026-09-01T10:00', kind: 'nota', text: 'Cargada por error', name: 'Dra. Independiente', mine: false },
      { id: 'n-mal~v', date: '2026-09-02', at: '2026-09-02T10:00', kind: 'anulacion', ref: 'n-mal', text: 'Anulada: era de otro paciente', name: 'Dra. Independiente', mine: false }] };
    if (fn === 'ov_cag_acts_list' || fn === 'ov_cag_rem_list' || fn === 'ov_cag_log_list') return [];
    if (fn === 'ov_booking_claim' || fn === 'ov_cag_acts_pending') return [];
    return null; });
  await pg.goto('file://' + INDEX); await pg.waitForTimeout(1800);
  const ids = await pg.evaluate(async () => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S, w = ms => new Promise(r => setTimeout(r, ms));
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1', email: 'x@prueba.test' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = { centro: true }; A.cloud.ownerId = 'u1'; A.cloud.sync = async () => {}; A.cloud.queue = () => {};
    A.cloud.api = (p, o) => window.__srv(p.split('/rpc/')[1], o && o.body); A.waOpen = () => {};
    const p = A.addPatient({ first: 'Uno', last: 'Inventado', dni: '30.111.222', phone: '1155550001', cov: 'OSPE' }), pd = A.pd(p.id);
    pd.notes = [{ id: 'n-local', date: '2026-10-01', text: 'Limpieza completa', autor: 'Del Centro' }]; pd.hc.meds = 'Anticoagulante inventado'; A.touchPd(p.id);
    const homonimo = A.addPatient({ first: 'Dos', last: 'Inventado', dni: '22000111' }); A.pd(homonimo.id).notes = [{ id: 'h1', date: '2026-01-01', text: 'NO DEBE VERSE' }];
    const pro = A.PROS[0].id, a = { id: A.uid(), pid: p.id, pro, date: A.today(), start: 900, dur: 30, what: 'Control', status: 'pendiente' };
    A.mutate([A.today()], () => { A.day(A.today()).push(a); });
    A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro Prueba', links: [] } }); A.isSolo = () => false; A.acts.cagOpen(); await w(900);
    return { pid: p.id, own: a.id };
  });
  const tap = async (name, where) => pg.evaluate(async ([name, where]) => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.closeModal(); if (A.S.panel) { A.S.panel = null; A.renderPanel(); } await w(350);
    const blk = [...document.querySelectorAll('.cag-gw .blk')].find(e => e.textContent.includes(name) && e.getAttribute('data-h')); if (!blk) return { nada: true };
    (where === 'nombre' ? blk.querySelector('.nm') : blk).click(); await w(800);
    const m = A.S.modal; return { type: m && m.type, txt: (document.querySelector('.chc') || {}).innerText || '', link: !!blk.querySelector('.nm[data-act="cagHC"]'), panel: A.S.panel && A.S.panel.type }; }, [name, where]);

  /* ---------- el dueño: turno de un odontólogo vinculado ---------- */
  let r = await tap('Uno Inventado', 'nombre');
  ok(r.type === 'cagHC' && r.link, 'tocar el nombre abre la historia clínica', r);
  ok(/DNI 30111222/.test(r.txt) && /Anticoagulante inventado/.test(r.txt), 'con los datos y antecedentes del paciente', r.txt);
  ok(/Conducto en pieza 36/.test(r.txt) && /Dra\. Independiente/.test(r.txt) && (r.txt.match(/Limpieza completa/g) || []).length === 1, 'junta lo propio con lo del centro, sin repetir', r.txt);
  ok(/Anulada: era de otro paciente/.test(r.txt), 'la nota anulada se ve como anulada', r.txt);
  ok(r.txt.indexOf('Conducto en pieza 36') < r.txt.indexOf('Limpieza completa'), 'ordenadas por fecha, lo último arriba', r.txt);
  ok(!/Sin el consentimiento/.test(r.txt), 'con consentimiento no muestra el aviso', r.txt);
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '-historia.png' });
  const vt = await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); document.querySelector('[data-act="cagApptOpen"]').click(); await w(500); const t = A.S.modal && A.S.modal.type, btn = document.querySelector('button.btn[data-act="cagHC"][data-h]'); if (!btn) return { t, btn: false }; btn.click(); await w(800); return { t, btn: true, despues: A.S.modal && A.S.modal.type, volver: !!document.querySelector('[data-act="cagApptOpen"]') }; });
  ok(vt.t === 'cagAppt' && vt.btn && vt.despues === 'cagHC' && vt.volver, '«Ver el turno» y desde el turno «Historia clínica», ida y vuelta', vt);
  r = await tap('Uno Inventado', 'turno');
  ok(r.type === 'cagAppt', 'tocar el resto del turno abre el turno, como antes', r);
  cons = false; r = await tap('Uno Inventado', 'nombre'); cons = true;
  ok(/Sin el consentimiento del paciente/.test(r.txt), 'sin consentimiento avisa qué no se muestra', r.txt);
  r = await tap('Dos Inventado', 'nombre');
  ok(r.type === 'cagHC' && /No se pudo identificar/.test(r.txt) && !/NO DEBE VERSE/.test(r.txt), 'si no se sabe quién es, no adivina por el nombre', r.txt);
  sql = false; r = await tap('Uno Inventado', 'nombre'); sql = true;
  ok(/Falta correr el SQL nuevo \(centro-hc\)/.test(r.txt), 'sin el SQL nuevo lo dice claro', r.txt);

  /* ---------- la secretaría ---------- */
  const secre = perms => pg.evaluate(async perms => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.closeModal(); await w(350);
    A.cloud.member = { role: 'recepcion', name: 'Sofi Prueba', perms }; A.cloud.ownerId = 'due'; A.S.role = 'recepcion'; A.render.ctrpan(); await w(300); return { hc: A.canHC() }; }, perms);
  ok((await secre({})).hc === true, 'la secretaría lo trae puesto');
  r = await tap('Uno Inventado', 'nombre');
  ok(r.type === 'cagHC' && /Conducto en pieza 36/.test(r.txt) && /Solo lectura/.test(r.txt), 'secretaría: ve la historia, solo lectura', r);
  ok(await pg.evaluate(() => !!document.querySelector('.chc') && !document.querySelector('.chc textarea, .chc [data-act]:not([data-act="cagHCMore"])')), 'sin nada para escribir ni editar');
  r = await pg.evaluate(async own => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.closeModal(); await w(350);
    const n = document.querySelector('.cag-hcl[data-id="' + own + '"]'); if (!n) return { nada: true, html: [...document.querySelectorAll('.cag-gw .blk')].map(e => e.outerHTML.slice(0, 160)) }; n.click(); await w(800);
    const t = A.S.modal && A.S.modal.type, txt = (document.querySelector('.chc') || {}).innerText || ''; const ver = document.querySelector('[data-act="openAppt"][data-close]'); if (ver) ver.click(); await w(500);
    return { t, txt, panel: A.S.panel && A.S.panel.type, modal: A.S.modal && A.S.modal.type, btn: !!document.querySelector('#panelHost .chc-open') }; }, ids.own);
  ok(r.t === 'cagHC' && /Limpieza completa/.test(r.txt), 'turno de la cuenta del centro: también abre la historia', r);
  ok(r.panel === 'appt' && !r.modal && r.btn, '«Ver el turno» abre el turno de siempre, que también tiene el botón', r);
  const ficha = await pg.evaluate(async pid => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); if (A.S.panel) { A.S.panel = null; A.renderPanel(); } A.openFicha(pid, 'datos'); await w(900);
    const n = document.querySelectorAll('#view-ficha > .chc-open').length, btn = document.querySelector('#view-ficha > .chc-open, #panelHost .chc-open'); if (!btn) return { n }; btn.click(); await w(800); return { n, t: A.S.modal && A.S.modal.type, host: !!document.querySelector('#panelHost .chc-open') }; }, ids.pid);
  ok((ficha.n === 1 || ficha.host) && ficha.t === 'cagHC', 'desde la ficha del paciente hay un botón «Historia clínica»', ficha);

  await pg.evaluate(async () => { const A = window.App; A.acts.closeModal(); if (A.S.panel) { A.S.panel = null; A.renderPanel(); } A.S.tab = 'ctrpan'; A.refresh(); await new Promise(r => setTimeout(r, 700)); });
  ok((await secre({ hc: false })).hc === false, 'el dueño se lo puede sacar');
  r = await tap('Uno Inventado', 'nombre');
  ok(r.type === 'cagAppt' && !r.link, 'destildada: tocar el nombre abre el turno, sin historia', r);
  const tilde = await pg.evaluate(async () => { const A = window.App; A.acts.closeModal(); await new Promise(r => setTimeout(r, 350)); A.cloud.member = null; A.cloud.ownerId = 'u1'; A.S.modal = { type: 'tmPerms', id: 'm1', name: 'Sofi', role: 'recepcion', perms: {} }; A.renderModal(); await new Promise(r => setTimeout(r, 300));
    const x = document.querySelector('[data-chg="tmPerm"][data-k="hc"]'), con = !!x && x.checked; A.acts.closeModal(); return con; });
  ok(tilde, 'en los permisos de la secretaría aparece el tilde, puesto');
  ok(!errs.length, 'sin errores', errs.slice(0, 4));
  await b.close(); process.exit(bad ? 1 : 0);
})();
