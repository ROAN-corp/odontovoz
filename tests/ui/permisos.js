/* Prueba de los permisos con tilde por usuario (agenda, colegas, pacientes, caja).   Uso: node tests/ui/permisos.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S, o = {}; S.modal = null; A.renderModal();
    const wait = t => new Promise(z => setTimeout(z, t)), me = A.PROS[0], other = A.PROS[1], d = A.add(A.today(), 2);
    o.dueno = A.perm('agedit') && A.perm('cajaall');
    A._tmMember = { role: 'profesional', pro: me.id, sede: null, perms: { agedit: false, agall: false, patedit: false } };
    o.def = A.perm('cajaall') === false && A.perm('cajamine') === false && A.perm('agedit') === false;
    // 1) nuevo turno y paciente: se frena
    A.S.tab = 'agenda'; A.refresh(); await wait(200);
    const mk = a => { const b = document.createElement('button'); b.setAttribute('data-act', a); document.body.appendChild(b); b.click(); b.remove(); };
    mk('newAppt'); o.sinTurnoNuevo = !(S.modal && S.modal.type === 'newAppt'); S.modal = null;
    mk('newPatient'); o.sinPacNuevo = !(S.modal && S.modal.type === 'patient'); S.modal = null;
    // 2) cambiar la agenda directamente: se deshace
    const n0 = A.day(d).length, pat = A.PATS[3].id;
    A.mutate([d], () => { A.day(d).push({ id: A.uid(), pid: pat, pro: me.id, date: d, start: 600, dur: 30, what: 'Control', status: 'pendiente' }); });
    o.deshace = A.day(d).length === n0;
    // pero un cambio de estado sí
    const ap = A.day(A.today()).find(x => x.pro === me.id && x.type !== 'block');
    if (ap) { const st = ap.status; A.mutate([A.today()], () => { A.day(A.today()).find(x => x.id === ap.id).status = 'llego'; }); o.estadoOk = A.day(A.today()).find(x => x.id === ap.id).status === 'llego'; A.mutate([A.today()], () => { A.day(A.today()).find(x => x.id === ap.id).status = st; }); } else o.estadoOk = true;
    // 3) colegas: solo su agenda
    o.pros = A.visPros().map(p => p.id).join(',') === me.id; A.refresh(); await wait(200);
    o.proSel = (S.proSel || []).join(',') === me.id;
    const mios = {}; A.day(A.today()).filter(x => x.pro === me.id && x.pid).forEach(x => { mios[x.pid] = 1; }); const ajenos = A.day(A.today()).filter(x => x.pro === other.id && x.pid && !mios[x.pid]).map(x => (A.PAT(x.pid) || {}).name).filter(Boolean);
    const txt = (document.querySelector('#view-agenda') || document.body).textContent; o.sinColegas = ajenos.every(n => txt.indexOf(n) < 0); o.ajenos = ajenos.length;
    // 4) caja: bloqueada; con caja personal, entra y solo ve lo suyo
    mk2 = (t) => { const b = document.createElement('button'); b.setAttribute('data-act', 'tab'); b.setAttribute('data-tab', t); document.body.appendChild(b); b.click(); b.remove(); };
    S.tab = 'agenda'; mk2('caja'); o.cajaNo = S.tab !== 'caja';
    A._tmMember.perms.cajamine = true; S.tab = 'agenda'; mk2('caja'); o.cajaSi = S.tab === 'caja';
    o.priv = A.privFrom(other.id) === true && A.privFrom(me.id) === false && A.privFrom('') === true;
    A._tmMember.perms.cajaall = true; o.privGrupal = A.privFrom(other.id) === false;
    // 5) con todo tildado puede todo
    A._tmMember.perms = { agedit: true, agall: true, patedit: true, cajaall: true }; S.tab = 'agenda'; A.refresh(); mk('newAppt'); o.conTilde = !!(S.modal && S.modal.type === 'newAppt'); S.modal = null;
    // 6) ventana de permisos del equipo
    A._tmMember = null; S.modal = { type: 'tmPerms', id: 'x', name: 'Ana', role: 'profesional', perms: { agedit: false } }; A.renderModal(); await wait(100);
    const h = (document.querySelector('#modalHost') || {}).textContent || ''; o.ventana = /Agregar, mover y cancelar turnos/.test(h) && /caja personal/.test(h) && document.querySelectorAll('#modalHost .tp-row input').length === 5 && !document.querySelector('#modalHost .tp-row input[data-k="agedit"]').checked;
    return o;
  });
  ok('el dueño puede todo', r.dueno, JSON.stringify(r)); ok('los valores por puesto y lo destildado se respetan', r.def);
  ok('sin permiso no se abre «turno nuevo»', r.sinTurnoNuevo); ok('sin permiso no se abre «paciente nuevo»', r.sinPacNuevo);
  ok('un turno agregado sin permiso se deshace', r.deshace); ok('un cambio de estado (llegó) sí se deja', r.estadoOk);
  ok('solo ve su profesional', r.pros && r.proSel); ok('no aparecen los pacientes de los colegas', r.sinColegas, r.ajenos);
  ok('la caja grupal está bloqueada', r.cajaNo); ok('con caja personal entra y solo ve lo suyo', r.cajaSi && r.priv); ok('con caja grupal ve todo', r.privGrupal);
  ok('con todos los tildes puede todo', r.conTilde); ok('la ventana de permisos muestra los 5 tildes', r.ventana);
  ok('sin errores de JS', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'MAL ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
