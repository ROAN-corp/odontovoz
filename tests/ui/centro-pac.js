/* Centro en red: alta, corrección y baja de pacientes por la administración, sala de espera y, desde «Pacientes», historia clínica y turno.   Uso: node tests/ui/centro-pac.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const calls = []; const db = []; const T = new Date(); const day = T.getFullYear() + '-' + String(T.getMonth() + 1).padStart(2, '0') + '-' + String(T.getDate()).padStart(2, '0');
  await pg.exposeFunction('__srv', (fn, body) => {
    calls.push({ fn, body });
    if (fn === 'ov_cbook_get') return { ok: true, motives: [{ k: 'control', label: 'Control' }] };
    if (fn === 'ov_cbook_slots') { const d = new Date(Date.now() + 86400000); return { ok: true, days: { [d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')]: [{ h: 'h1', t: 600, d: 30, pro: 'pr1' }] } }; }
    if (fn === 'ov_cbook_request' || fn === 'ov_cag_book') return { ok: true };
    if (fn === 'ov_chc_list') return { ok: true, cons: true, entries: [{ id: 'e1', date: '2026-01-10', text: 'Evolución de prueba', name: 'Dra Ana', kind: 'nota' }] };
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'h1', name: 'Dra Ana', room: '1' }], days: { [day]: [{ m: 'h1', i: 'a', t: 600, d: 30, n: 'Paciente Uno', w: 'Control', s: 'llego', a: '09:50' }] } };
    if (fn === 'ov_cpat_put') { (body.p_list || []).forEach(x => { const i = db.findIndex(y => y.dni === x.dni); if (i >= 0) Object.assign(db[i], x); else db.push(Object.assign({}, x)); }); return body.p_list.length; }
    if (fn === 'ov_cpat_search') return db.filter(x => (x.first + ' ' + x.last + x.dni).toLowerCase().indexOf(String(body.p_q).toLowerCase()) >= 0);
    if (fn === 'ov_cpat_del') { const i = db.findIndex(y => y.dni === body.p_dni); if (i >= 0) db.splice(i, 1); return i >= 0; }
    return null; });
  const r = await pg.evaluate(async (day) => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), t = () => document.body.innerText;
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300);
    A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro T', links: [] } }); A.centroActive = () => true;
    A.today = () => day; A.nowMin = () => 10 * 60 + 5;
    A.acts.cagOpen(); await w(800); A.acts.cagTab({ getAttribute: () => 'agenda' }); await w(400);
    o.sala = /Sala de espera/.test(t()) && /Paciente Uno/.test(t()) && /15 min/.test(t());
    A.acts.cagTab({ getAttribute: () => 'pac' }); await w(300);
    o.admin = /Administrar pacientes del centro/.test(t()) && !!q('[data-act="cpAdm"]');
    q('[data-act="cpAdm"]').click(); await w(200);
    q('#cp_first').value = 'Ana'; q('#cp_last').value = 'Gómez'; q('#cp_dni').value = '30111222'; q('#cp_phone').value = '2984123456'; A.acts.cpSave(); await w(500);
    o.alta = /Gómez/.test(t()) && !S_modal();
    function S_modal() { return A.S.modal; }
    q('[data-act="cpAdm"][data-i="0"]').click(); await w(200);
    o.lista = q('#cp_cov').tagName === 'SELECT' && Array.from(q('#cp_cov').options).some(x => x.value === 'OSDE') && q('#cp_afilBox').style.display === 'none';
    q('#cp_cov').value = 'OSDE'; q('#cp_cov').dispatchEvent(new Event('change', { bubbles: true })); o.afilVisible = q('#cp_afilBox').style.display !== 'none'; q('#cp_afil').value = '123456/07'; A.acts.cpSave(); await w(500);
    o.edit = /OSDE · Afiliado 123456\/07/.test(t());
    /* historia clínica y turno desde el resultado */
    q('[data-act="cpHc"]').click(); await w(500);
    o.hc = /Historia clínica/.test((q('.modal') || {}).innerText || '') && /Evolución de prueba/.test((q('.modal') || {}).innerText || '') && /Ana Gómez/.test((q('.modal') || {}).innerText || '');
    A.acts.closeModal(); await w(400);
    let visto = null; const hv = A.hcViewer, co = A.centroOn; A.centroOn = () => true; A.hcViewer = async x => { visto = x; return true; };
    q('[data-act="cpHc"]').click(); await w(200); o.full = !!visto && visto.dni === '30111222' && visto.name === 'Ana Gómez'; A.hcViewer = hv; A.centroOn = co;
    q('[data-act="cpTurno"]').click(); await w(500);
    o.turno = /Turno para Ana Gómez/.test((q('.modal') || {}).innerText || '');
    const sel = q('#cgK'); sel.value = 'control'; sel.dispatchEvent(new Event('change', { bubbles: true })); await w(400);
    q('.cag-dh').click(); await w(300); q('[data-act="cagPick"]').click(); await w(300);
    o.puesto = /Ana Gómez/.test(q('.modal').innerText) && !q('#cg_first');
    await A.acts.cagSave(); await w(600);
    A.acts.cagTab({ getAttribute: () => 'pac' }); await w(300); q('#cpQ').value = 'Gómez'; A.ins.cpFind(q('#cpQ')); await w(600);
    q('[data-act="cpTurno"]').click(); await w(500); q('[data-act="cagByHand"]').click(); await w(300);
    o.mano = !!q('#cg_tm') && /Ana Gómez/.test(q('.modal').innerText);
    q('#cg_k').value = 'control'; await A.acts.cagSave(); await w(600);
    A.acts.cagTab({ getAttribute: () => 'pac' }); await w(300); q('#cpQ').value = 'Gómez'; A.ins.cpFind(q('#cpQ')); await w(600);
    q('[data-act="cpBaja"]').click(); await w(500);
    o.baja = !/Gómez/.test(q('#cpRes').innerText);
    return o;
  }, day);
  ok('sala de espera con quién llegó y cuánto espera', r.sala, JSON.stringify(r)); ok('administración de pacientes visible', r.admin);
  ok('alta de paciente', r.alta); ok('corrección', r.edit); ok('baja', r.baja);
  ok('obra social de una lista, con número de afiliado', r.lista && r.afilVisible && r.edit, JSON.stringify(r));
  ok('historia clínica desde «Pacientes»', r.hc && r.full, JSON.stringify(r));
  const req = calls.filter(c => c.fn === 'ov_cbook_request').map(c => c.body.p_req), man = calls.filter(c => c.fn === 'ov_cag_book').map(c => c.body.p_req);
  ok('dar turno desde «Pacientes», con el paciente puesto', r.turno && r.puesto && req.length === 1 && req[0].dni === '30111222' && req[0].first === 'Ana', JSON.stringify([r, req]));
  ok('turno a mano (odontólogo, día y hora) sin perder el paciente', r.mano && man.length === 1 && man[0].dni === '30111222', JSON.stringify([r, man]));
  ok('el turno lleva la obra social y el número de afiliado', req[0] && req[0].cov === 'OSDE' && req[0].afil === '123456/07' && man[0] && man[0].afil === '123456/07', JSON.stringify([req, man])); ok('sin errores de pantalla', !errs.length, errs.join('|'));
  let bad = 0; R.forEach(x => { console.log(x[1] ? '  ok  ' : ' MAL  ', x[0], x[1] ? '' : ' → ' + x[2]); if (!x[1]) bad++; }); console.log(bad ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); await b.close(); process.exit(bad ? 1 : 0);
})();
