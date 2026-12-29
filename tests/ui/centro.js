/* Prueba del vínculo con un centro odontológico (cuentas propias de los odontólogos + la cuenta del centro).
   El servidor se simula; la lógica real está en tests/sql/probar.sh.   Uso: node tests/ui/centro.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const srv = { me: { center: null, link: null }, calls: [], rpc(fn, b) { this.calls.push(fn + ' ' + JSON.stringify(b || {})); if (fn === 'ov_center_me') return this.me; if (fn === 'ov_center_join') { if (String(b.p_code).toUpperCase() !== 'C7K2M9QX') return { ok: false, msg: 'Ese código no existe o el centro no está habilitado.' }; this.me = { center: null, link: { center: 'c1', name: 'Centro de prueba', room: b.p_room, status: 'pendiente' } }; return { ok: true }; } if (fn === 'ov_center_leave') { this.me = { center: null, link: null }; return null; } if (fn === 'ov_center_set') return true;
    if (fn === 'ov_center_mats') return { m2: { typed: '', own: '4321' } }; if (fn === 'ov_center_mat_set') return true;
    if (fn === 'ov_center_invite') return b.p_list.map((x, i) => ({ name: x.name, room: x.room, token: 'TOK' + (i + 1) + 'ABCDEFG' }));
    if (fn === 'ov_cpat_search') return /zeta/i.test(b.p_q) ? [{ dni: '27111999', first: 'Zeta', last: 'Gómez', phone: '2995550001', cov: 'OSDE', age: 55, cons: false }] : [{ dni: '30111222', first: 'María', last: 'Pérez', phone: '2995551234', cov: 'Particular', age: 40, cons: false }];
    if (fn === 'ov_cpat_put') return (b.p_list || []).length;
    if (fn === 'ov_chc_add') return (b.p_list || []).length;
    if (fn === 'ov_chc_list') return { ok: true, cons: !!this.cons, entries: this.cons ? [{ id: 'e1', date: '2026-11-20', kind: 'nota', text: 'Obturación pieza 36', name: 'Dr. Ruiz', mat: 'MP 9', room: '7', mine: false }] : [] };
    if (fn === 'ov_cpat_consent') { this.cons = true; return true; }
    if (fn === 'ov_chc_access_log') return [{ at: '2026-12-01T10:00:00Z', who: 'Dr. Ruiz' }];
    return null; } };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html') + '?centro=c7k2m9qx'); await pg.waitForTimeout(1800);
  await pg.exposeFunction('__srv', (fn, body) => srv.rpc(fn, body));
  const t = () => pg.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.DEMO = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.ownerId = 'u1'; A.cloud.pulled = Date.now(); A.cloud.lic = { contact_phone: '2984000000' }; A.cloud.api = (p, op) => window.__srv(p.split('/rpc/')[1], op && op.body); A.afterRefresh(); });
  await pg.waitForTimeout(300);
  ok('una cuenta común no ve «Centro en red» en el menú', !(await pg.$('#drCentro')));
  await pg.waitForTimeout(2500); await pg.waitForTimeout(1600);
  let s = await t(); ok('el link de invitación abre «Unirme» con el código puesto', /Unite al centro/.test(s) && (await pg.inputValue('#ctrCode')) === 'C7K2M9QX', s.slice(0, 160));
  await pg.fill('#ctrCode', 'MALCODIGO'); await pg.fill('#ctrRoom', '5'); await pg.click('[data-act="ctrJoin"]'); await pg.waitForTimeout(400); s = await t();
  ok('con un código equivocado avisa y no se une', /no existe/.test(s));
  await pg.fill('#ctrCode', 'c7k2m9qx'); await pg.click('[data-act="ctrJoin"]'); await pg.waitForTimeout(500); s = await t();
  ok('con el código bueno queda esperando aprobación, con su consultorio', /Esperando aprobación/.test(s) && /Centro de prueba/.test(s) && /\b5\b/.test(s), s.slice(0, 220));
  ok('le aclara que su agenda, caja, stock e historias siguen siendo suyos', /solo tuyos/.test(s));
  await pg.evaluate(() => window.App.afterRefresh()); ok('después de unirse aparece «Centro en red» en el menú', !!(await pg.$('#drCentro')));
  await pg.evaluate(() => window.App.acts.ctrOpen()); await pg.waitForTimeout(500);
  await pg.click('[data-act="ctrLeave"]'); await pg.waitForTimeout(400); ok('puede salir del centro', srv.calls.some(c => /ov_center_leave/.test(c)));
  /* cuenta del centro */
  srv.me = { center: { code: 'C7K2M9QX', name: 'Centro de prueba', links: [{ member: 'm1', name: 'Dra. Pérez', email: 'perez@ejemplo.test', room: '5', status: 'pendiente' }, { member: 'm2', name: 'Dr. Ruiz', email: 'ruiz@ejemplo.test', room: '7', status: 'activo' }] }, link: null };
  await pg.evaluate(async () => { const A = window.App; A.cloud.lic = { centro: true, contact_phone: '2984000000' }; await A.centroLoad(); A.acts.ctrOpen(); }); await pg.waitForTimeout(600); await pg.evaluate(() => window.App.acts.cagTab({ getAttribute: () => 'inicio' })); await pg.waitForTimeout(400); s = await t(); const s0 = s; await pg.evaluate(() => window.App.acts.cagTab({ getAttribute: () => 'odon' })); await pg.waitForTimeout(600); s = s0 + ' ' + await t();
  ok('el centro ve su código, el link para invitar y sus odontólogos', /C7K2M9QX/.test(s) && /Copiar el link para invitar/.test(s) && /Dra\. Pérez/.test(s) && /Dr\. Ruiz/.test(s) && /Esperando aprobación/.test(s) && /Aprobado/.test(s));
  ok('el centro ve la matrícula que cargó el odontólogo y puede escribirla', (await pg.getAttribute('#ctrMm2', 'placeholder')) === 'La que cargó: 4321');
  await pg.fill('#ctrMm2', '999'); await pg.click('[data-act="ctrSet"][data-m="m2"][data-st="activo"]'); await pg.waitForTimeout(400);
  ok('la matrícula escrita se guarda', srv.calls.some(c => /ov_center_mat_set/.test(c) && /"p_member":"m2"/.test(c) && /"p_mat":"999"/.test(c)));
  await pg.fill('#ctrRm1', '6'); await pg.click('[data-act="ctrSet"][data-m="m1"][data-st="activo"]'); await pg.waitForTimeout(400);
  ok('el centro aprueba a un odontólogo con su consultorio', srv.calls.some(c => /ov_center_set/.test(c) && /"p_member":"m1"/.test(c) && /"p_status":"activo"/.test(c) && /"p_room":"6"/.test(c)));
  await pg.click('[data-act="ctrSet"][data-m="m2"][data-st="baja"]'); await pg.waitForTimeout(300);
  ok('el centro puede quitar a un odontólogo', srv.calls.some(c => /ov_center_set/.test(c) && /"p_member":"m2"/.test(c) && /"p_status":"baja"/.test(c)));
  /* roles: un odontólogo aprobado puede ser administrador del centro (opción A) */
  await pg.click('[data-act="ctrAdm"][data-m="m2"]'); await pg.waitForTimeout(300);
  ok('el centro le da el rol de administrador a un odontólogo aprobado', srv.calls.some(c => /ov_center_admin_set/.test(c) && /"p_member":"m2"/.test(c) && /"p_on":true/.test(c)));
  ok('solo los aprobados tienen el botón de administrador', !(await pg.$('[data-act="ctrAdm"][data-m="m1"]')));
  /* un socio de la cuenta del centro (opción B) también ve y maneja el centro */
  const soc = await pg.evaluate(async () => { const A = window.App, id = A.cloud.ownerId; const sv = A.isSocio; A.cloud.ownerId = 'otro-uid'; A.isSocio = () => true; await A.centroLoad(); const r = !!(A.centroInfo() && A.centroInfo().center); A.cloud.ownerId = id; A.isSocio = sv; await A.centroLoad(); return r; });
  ok('un usuario socio de la cuenta del centro también ve la ventana del centro', soc);
  /* invitaciones para toda una lista */
  await pg.evaluate(() => window.App.acts.cagTab({ getAttribute: () => 'invit' })); await pg.waitForTimeout(300); await pg.fill('#cagInv', 'Dra. Pérez, 5\nDr. Ruiz, 7'); await pg.check('#cagInvAdm'); await pg.click('[data-act="cagInvite"]'); await pg.waitForTimeout(400); s = await t();
  ok('el centro crea invitaciones personales para varios odontólogos de una vez', (await pg.$$('[data-act="cagCopy"]')).length >= 3 && /Copiar todos los links/.test(s) && /Copiar link del turnero/.test(s), s.slice(0, 120));
  ok('manda la lista con nombre y consultorio de cada uno', srv.calls.some(c => /ov_center_invite/.test(c) && /Dra\. Pérez/.test(c) && /"room":"7"/.test(c) && /"admin":true/.test(c)));
  /* un odontólogo vinculado: pacientes del centro, historia compartida y SalaVoz del centro */
  srv.me = { center: null, link: { center: 'c1', name: 'Centro de prueba', room: '5', status: 'activo', sala: true, code: 'C7K2M9QX', h: 'abc123def0' } };
  const r6 = await pg.evaluate(async () => { const A = window.App; A.cloud.lic = { contact_phone: '2984000000' }; await A.centroLoad(); return { sala: A.salaOn(), room: A.salaRoom('pr1'), act: A.centroActive() }; });
  ok('un odontólogo vinculado usa la SalaVoz del centro, con su consultorio fijo', r6.sala === true && r6.room === 'Consultorio 5' && r6.act === true, JSON.stringify(r6));
  await pg.evaluate(() => window.App.acts.ctrOpen()); await pg.waitForTimeout(500);
  s = await t(); ok('el odontólogo vinculado ve su link personal para el centro, con el identificador propio', /Tu link personal para el centro/.test(s) && /Copiar mi link personal/.test(s) && (await pg.$$eval('[data-act="ctrCopy"]', els => els.some(e => /centro\.html\?c=C7K2M9QX&d=abc123def0/.test(e.getAttribute('data-t'))))));
    const hr = await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.cagTab({ getAttribute: () => 'inicio' }); await w(200); const before = /Todavía no cargaste tus días y horarios/.test(document.body.innerText) && !!document.querySelector('[data-act="cagHrs"]'); A.isSolo = () => true; A.centroEnsureLoc('Centro · prueba'); A.acts.cagHrs(); await w(200); [1, 3].forEach(d => { const b = document.querySelector('.cgh-day[data-d="' + d + '"] .cgD'); b.checked = true; A.chg.cagHrsDay({ checked: true, getAttribute: () => String(d) }); }); document.querySelectorAll('.cgF').forEach(x => { x.value = '20:00'; }); document.querySelectorAll('.cgT').forEach(x => { x.value = '21:00'; }); A.acts.cagHrsSave(); await w(300); window.__m = (document.querySelector('#cgMsg') || {}).textContent; window.__p = A.myProId && A.myProId(); const id = A.centroLocId(), sc = A.PROS[0].sched || {}; return { before, id: !!id, lun: !!(sc[1] || []).filter(r => r[2] === id && r[0] === 1200 && r[1] === 1260)[0], mie: !!(sc[3] || []).filter(r => r[2] === id)[0], mar: !(sc[2] || []).filter(r => r[2] === id)[0], txt: /Lun 20:00/.test(document.body.innerText), m: window.__m, p: window.__p }; });
  ok('el odontólogo vinculado carga sus días y horarios en el centro desde la pantalla del centro', hr.before && hr.id && hr.lun && hr.mie && hr.mar && hr.txt, JSON.stringify(hr));
await pg.evaluate(() => window.App.acts.cagTab({ getAttribute: () => 'pac' })); await pg.waitForTimeout(300); await pg.fill('#ctrQ', 'pér'); await pg.waitForTimeout(700); s = await t();
  ok('busca pacientes del centro por nombre o DNI', /María Pérez/.test(s) && /Historia clínica/.test(s) && /Dar turno/.test(s) && /DNI 30111222/.test(s));
  await pg.click('[data-act="ctrBring"]'); await pg.waitForTimeout(600);
  const r7 = await pg.evaluate(() => { const A = window.App, p = A.PATS.filter(x => String(x.dni).replace(/\D/g, '') === '30111222')[0]; return p ? { first: p.first, last: p.last, ctr: !!A.pd(p.id).ctr, ficha: A.S.fichaPid === p.id, pid: p.id } : null; });
  ok('«Traer a mi consultorio» crea su ficha en MI cuenta y la abre', r7 && r7.first === 'María' && r7.last === 'Pérez' && r7.ctr && r7.ficha, JSON.stringify(r7));
  await pg.waitForTimeout(900); s = await t();
  ok('sin consentimiento, «Evolución clínica» lo avisa y no muestra nada ajeno', /todavía no aceptó compartir/.test(s) && !/Obturación pieza 36/.test(s) && /Falta el consentimiento/.test(s), s.slice(0, 200));
  await pg.click('#evList [data-act="ctrCons"]'); await pg.waitForTimeout(700); s = await t();
  ok('se puede registrar que el paciente aceptó', srv.calls.some(c => /ov_cpat_consent/.test(c) && /30111222/.test(c)));
  ok('al aceptar, la nota del otro odontólogo aparece en «Evolución clínica», con su autor', /del centro · Dr\. Ruiz · MP 9 · Cons\. 7/.test(s) && /Obturación pieza 36/.test(s), s.slice(0, 300));
  ok('la ajena es de solo lectura (sin Editar, Borrar ni Anular)', (await pg.$$('#evList li.ev-ajena')).length === 1 && !(await pg.$('#evList li.ev-ajena [data-act="evDelAsk"], #evList li.ev-ajena [data-act="evVoidAsk"], #evList li.ev-ajena [data-act="evEdit"]')));
  /* sin pasos de más: el centro aparece dentro del buscador de siempre */
  await pg.evaluate(() => { const A = window.App; A.S.modal = null; A.renderModal(); A.S.tab = 'inicio'; A.refresh(); });
  await pg.fill('#topQ', 'zeta'); await pg.waitForTimeout(900); s = await t();
  ok('en el buscador de arriba aparece «Del centro» con el paciente que todavía no tengo', /del centro/i.test(s) && /Zeta Gómez/.test(s) && /DNI 27111999/.test(s), s.slice(0, 200));
  await pg.click('[data-act="ctrBringTop"]'); await pg.waitForTimeout(600);
  const r9 = await pg.evaluate(() => { const A = window.App, p = A.PATS.filter(x => String(x.dni).replace(/\D/g, '') === '27111999')[0]; return p ? { ctr: !!A.pd(p.id).ctr, ficha: A.S.fichaPid === p.id, tab: A.S.tab } : null; });
  ok('con un toque se crea su ficha en mi cuenta y se abre (sin pasar por ninguna ventana)', r9 && r9.ctr && r9.ficha, JSON.stringify(r9));
  await pg.fill('#topQ', 'zeta'); await pg.waitForTimeout(900); s = await t();
  ok('si ya lo tengo, no se ofrece de nuevo como «del centro»', !/del centro · un toque/i.test(s));
  /* publicar lo propio */
  const r8 = await pg.evaluate(async () => { const A = window.App, p = A.PATS.filter(x => String(x.dni).replace(/\D/g, '') === '30111222')[0], pd = A.pd(p.id); pd.notes = pd.notes || []; pd.notes.push({ id: 'mi-nota', date: A.add(A.today(), -1), text: 'Control y limpieza', pro: p.pro, who: 'Yo' }, { id: 'auto-hoy', date: A.today(), text: 'Se realizó algo', auto: true, pro: p.pro }); const ok1 = await A.ctrPublish(true); return { ok1, pub: !!pd.notes.filter(n => n.id === 'mi-nota')[0].ctrPub, hoyAuto: !!pd.notes.filter(n => n.id === 'auto-hoy')[0].ctrPub }; });
  ok('publica mis notas al centro (las automáticas de hoy esperan a mañana)', r8.ok1 && r8.pub && !r8.hoyAuto && srv.calls.some(c => /ov_chc_add/.test(c) && /Control y limpieza/.test(c)), JSON.stringify(r8));
  ok('publica solo datos generales del paciente', srv.calls.some(c => /ov_cpat_put/.test(c) && /"dni":"30111222"/.test(c) && !/ledger|cobro|stock/.test(c)));
  const n0 = srv.calls.filter(c => /ov_chc_add/.test(c)).length; await pg.evaluate(() => window.App.ctrPublish()); await pg.waitForTimeout(200);
  ok('lo ya publicado no se vuelve a mandar', srv.calls.filter(c => /ov_chc_add/.test(c)).length === n0);
  /* el paciente se va del centro conmigo: me quedo con la historia completa */
  const r10 = await pg.evaluate(async () => { const A = window.App, p = A.PATS.filter(x => String(x.dni).replace(/\D/g, '') === '30111222')[0]; window.confirm = () => true; A.S.fichaPid = p.id; await A.acts.ctrDetach({ getAttribute: () => p.id }); const pd = A.pd(p.id), cp = pd.notes.filter(n => n.id === 'ctr-e1')[0]; return { ctr: pd.ctr, out: !!pd.ctrOut, copiada: !!cp, autor: cp && cp.ext && cp.ext.name, texto: cp && cp.text, propia: pd.notes.some(n => n.id === 'mi-nota') }; });
  ok('«Ya no es paciente del centro»: se lleva una copia de lo que hicieron los otros, con su autor', r10.copiada && r10.autor === 'Dr. Ruiz' && /Obturación pieza 36/.test(r10.texto) && r10.propia, JSON.stringify(r10));
  ok('y deja de ser del centro (ya no se publica nada de él)', r10.ctr === 0 && r10.out);
  const n1 = srv.calls.filter(c => /ov_chc_add|ov_cpat_put/.test(c)).length; await pg.evaluate(async () => { const A = window.App, p = A.PATS.filter(x => String(x.dni).replace(/\D/g, '') === '30111222')[0]; A.pd(p.id).notes.push({ id: 'privada', date: A.add(A.today(), -2), text: 'Nota ya fuera del centro', pro: p.pro }); await A.ctrPublish(true); });
  ok('lo que hace después queda solo en su cuenta (no se publica ni él ni sus notas)', !srv.calls.slice(n1 ? 0 : 0).slice(-6).some(c => /Nota ya fuera del centro/.test(c)) && !srv.calls.filter((c, i) => i > srv.calls.length - 8).some(c => /ov_(cpat_put|chc_add).*30111222/.test(c) && /fuera del centro/.test(c)));
  await pg.evaluate(() => { const A = window.App, p = A.PATS.filter(x => String(x.dni).replace(/\D/g, '') === '30111222')[0]; A.S.fichaPid = p.id; A.S.tab = 'ficha'; A.refresh(); }); await pg.waitForTimeout(700); s = await t();
  ok('la ficha dice «paciente solo tuyo» y deja volver a compartirlo', /paciente solo tuyo/i.test(s) && !!(await pg.$('[data-act="ctrShare"]')));
  ok('la nota copiada se distingue como «del centro»', /del centro · Dr\. Ruiz/.test(s));
  const r11 = await pg.evaluate(() => { const A = window.App, p = A.PATS.filter(x => String(x.dni).replace(/\D/g, '') === '30111222')[0]; let i = 0; window.confirm = () => (++i === 1); A.acts.ctrShare({ getAttribute: () => p.id }); const pd = A.pd(p.id); return { ctr: pd.ctr, priv: pd.notes.filter(n => n.id === 'privada')[0].ctrPub }; });
  ok('al volver a compartirlo, puede elegir no publicar lo que hizo en privado', r11.ctr === 1 && r11.priv === 2, JSON.stringify(r11));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
