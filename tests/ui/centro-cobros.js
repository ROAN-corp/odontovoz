/* Centro: cobros a rendir (la secretaría cobra por un odontólogo y se lo entrega).   Uso: node tests/ui/centro-cobros.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const calls = []; let rows = [], role = 'centro';
  await pg.exposeFunction('__role', r => { role = r; });
  await pg.exposeFunction('__srv', (fn, body) => {
    calls.push([fn, body]);
    if (fn === 'ov_cag_who') return role === 'centro' ? 'c1' : null;
    if (fn === 'ov_cag_list') return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'h1', name: 'Dra Ana', room: '1' }], days: {} };
    if (fn === 'ov_ccob_add') { rows.push({ id: 'r' + rows.length, member: 'u9', dname: 'Dra Ana', day: body.p_day, pat: body.p_pat, what: body.p_what, amount: body.p_amount, method: body.p_method, note: '', status: 'arendir', recv: false, booked: false }); return 'r'; }
    if (fn === 'ov_ccob_set') { const r = rows.find(x => x.id === body.p_id); if (r) { if (body.p_act === 'entregar') { r.status = 'entregado'; r.dlv_day = '2026-12-15'; r.dlv_method = body.p_method; } if (body.p_act === 'recibi') r.recv = true; if (body.p_act === 'cargado') r.booked = true; } return true; }
    if (fn === 'ov_ccob_list') return { role, dentists: [{ m: 'h1', name: 'Dra Ana' }], rows };
    return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), t = () => document.body.innerText;
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300);
    A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro T', links: [] } });
    A.acts.cagOpen(); await w(800);
    o.tab = !!q('[data-act="cagTab"][data-t="cob"]') && /Cobros a rendir/.test(t());
    q('[data-act="cagTab"][data-t="cob"]').click(); await w(400);
    o.form = !!q('#ccD') && /Dra Ana/.test(t());
    q('#ccP').value = 'Santiago Lescano'; q('#ccW').value = 'Restauración 36'; q('#ccA').value = '35.000'; q('[data-act="ccobAdd"]').click(); await w(500);
    o.add = /A rendir/.test(t()) && /Santiago Lescano/.test(t()) && /35\.000/.test(t());
    q('[data-act="ccobDlv"]').click(); await w(500);
    o.dlv = /Entregado el/.test(t()) && !q('[data-act="ccobDlv"]');
    await window.__role('odon'); A.acts.cagTab({ getAttribute: () => 'inicio' }); await w(200); A.acts.cagTab({ getAttribute: () => 'cob' }); await w(500);
    o.odon = /Cobros de la secretaría/.test(t()) && /Recibí la plata/.test(t()) && !q('#ccD');
    q('[data-act="ccobRecv"]').click(); await w(400); q('[data-act="ccobBook"]').click(); await w(400);
    o.recv = /recibido/.test(t()) && /En mi cuenta/.test(t());
    return o; });
  const add = calls.find(c => c[0] === 'ov_ccob_add'), dl = calls.find(c => c[0] === 'ov_ccob_set' && c[1].p_act === 'entregar');
  ok('el centro ve la solapa «Cobros a rendir»', r.tab, JSON.stringify(r));
  ok('hay formulario con los odontólogos vinculados', r.form, JSON.stringify(r));
  ok('anotar el cobro manda odontólogo, paciente e importe y queda a rendir', r.add && add && add[1].p_h === 'h1' && add[1].p_amount === 35000 && add[1].p_pat === 'Santiago Lescano', JSON.stringify(add));
  ok('marcar entregado cambia el estado', r.dlv && dl, JSON.stringify(dl));
  ok('el odontólogo ve lo suyo y confirma «Recibí» y «Ya lo anoté»', r.odon && r.recv, JSON.stringify(r));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
