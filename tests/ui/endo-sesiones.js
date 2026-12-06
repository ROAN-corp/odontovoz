/* Prueba: endodoncia en sesiones con honorarios y cobro por sesión; sesión armada desde la evolución.   Uso: node tests/ui/endo-sesiones.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 420, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove());
    const A = window.App, S = A.S, $ = q => document.querySelector(q), q = {}, pid = A.PATS[1].id, pd = A.pd(pid), g = n => new Promise(r => setTimeout(r, n));
    const base = pd.ledger.filter(e => e.type === 'pago' && !e.voided).reduce((s, e) => s + e.amount, 0);
    A.openFicha(pid, 'endo'); await g(300);
    A.acts.enNew(); A.renderModal(); $('#ee_tooth').value = '36'; A.acts.enSave(); await g(100);
    const x = pd.endo[0]; q.creo = !!x && x.tooth === '36';
    A.openFicha(pid, 'endo'); await g(300);
    $('#efF_' + x.id).value = '250.000'; $('#efN_' + x.id).value = '3'; A.acts.enFeeSave({ getAttribute: () => x.id }); await g(100);
    q.fee = x.fee === 250000 && x.nses === 3;
    A.openFicha(pid, 'endo'); await g(300);
    $('#esM_' + x.id).value = '80.000'; A.acts.enSesAdd({ getAttribute: () => x.id }); await g(100);
    const s1 = x.sessions[0]; q.cobro = s1 && s1.amt === 80000 && pd.ledger.some(e => e.type === 'cargo' && e.sesId === s1.id && e.amount === 80000) && pd.ledger.some(e => e.type === 'pago' && e.sesId === s1.id && e.amount === 80000);
    const pagos = pd.ledger.filter(e => e.type === 'pago' && !e.voided).reduce((s, e) => s + e.amount, 0); q.caja = pagos - base === 80000;
    q.noDeuda = !pd.ledger.some(e => e.endoId && e.type === 'cargo' && !e.pagoId);
    A.openFicha(pid, 'endo'); await g(300);
    q.pantalla = /Cobrado/.test(document.body.innerText) && /falta/.test(document.body.innerText);
    /* sesión sin cobrar y después se cobra */
    A.acts.enSesAdd({ getAttribute: () => x.id }); await g(50);
    const s2 = x.sessions.filter(s => s.id !== s1.id)[0]; q.sinCobro = s2 && !s2.amt;
    A.acts.enPayOpen({ getAttribute: k => (k === 'data-id' ? x.id : s2.id) }); q.sug = S.modal.sug === 85000;
    A.renderModal(); $('#epA').value = '85000'; A.acts.enPayGo(); await g(50); q.cobro2 = s2.amt === 85000 && paid();
    function paid() { return pd.ledger.filter(e => e.type === 'pago' && e.endoId === x.id).length === 2; }
    A.acts.enSesDel({ getAttribute: k => (k === 'data-id' ? x.id : s1.id) }); q.noBorra = x.sessions.some(s => s.id === s1.id);
    /* evolución: arma la sesión sola */
    pd.notes.unshift({ id: A.uid(), date: A.today(), pro: A.PAT(pid).pro, text: 'Pieza 36: conductometría 19 mm en distal e instrumenté los conductos. Próxima sesión sellar.' });
    A.touchPd(pid); const s3 = x.sessions.filter(s => s.auto)[0];
    q.auto = s3 && s3.what.indexOf('Conductometría') >= 0 && s3.what.indexOf('Instrumentación') >= 0 && s3.what.indexOf('Obturación') < 0 && /sellar/i.test(s3.note);
    pd.notes.unshift({ id: A.uid(), date: A.today(), pro: A.PAT(pid).pro, text: 'Inicio tratamiento de endodoncia en la 46, hice la apertura.' });
    A.touchPd(pid); const y = pd.endo.filter(e => e.tooth === '46')[0]; q.nuevo = y && y.sessions.length === 1 && y.sessions[0].what.indexOf('Apertura y exploración') >= 0;
    const n0 = x.sessions.length; A.touchPd(pid); q.sinRepetir = x.sessions.length === n0;
    /* la pantalla no salta al agregar una sesión */
    A.acts.enNew(); A.renderModal(); $('#ee_tooth').value = '16'; A.acts.enSave(); await g(100);
    const z = pd.endo.filter(e => e.tooth === '16')[0]; A.openFicha(pid, 'endo'); await g(400);
    const cd = document.querySelector('.im-card[data-id="' + z.id + '"]'); cd.scrollIntoView(); const inp = document.querySelector('#esN_' + z.id); inp.scrollIntoView({ block: 'center' }); await g(100);
    const t0 = cd.getBoundingClientRect().top; A.acts.enSesAdd({ getAttribute: () => z.id }); await g(500);
    const t1 = document.querySelector('.im-card[data-id="' + z.id + '"]').getBoundingClientRect().top; q.sinSalto = Math.abs(t1 - t0) < 40;
    return q;
  });
  Object.keys(r).forEach(k => ok(k, r[k])); ok('sin errores de JS', !errs.length, errs.join('|'));
  R.forEach(([n, c, d]) => console.log((c ? 'OK  ' : 'MAL ') + n + (c ? '' : ' → ' + d))); await b.close(); process.exit(R.some(x => !x[1]) ? 1 : 0);
})();
