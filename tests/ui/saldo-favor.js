/* Prueba: la seña se descuenta al cobrar, anular no deja plata fantasma, corregir queda registrado y la ventana no salta.
   Uso: node tests/ui/saldo-favor.js    Necesita: npm i --no-save playwright */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), pg = await b.newPage({ viewport: { width: 420, height: 560 } }), errs = [];
  pg.on('pageerror', e => errs.push(e.message.split('\n')[0])); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + (process.env.INDEX || path.join(ROOT, 'index.html'))); await pg.waitForTimeout(1800);
  const res = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S; S.modal = null; A.CFG.demo = false;
    const out = [], ok = (n, c, d) => out.push([n, !!c, d === undefined ? '' : String(d)]), wait = n => new Promise(r => setTimeout(r, n));
    const pid = A.PATS[2].id, pd = A.pd(pid), modal = () => (document.querySelector('#modalHost') || {}).innerText || '';
    const el = id => ({ getAttribute: k => (k === 'data-id' || k === 'data-pid' ? id : null), dataset: {} });
    const reset = () => { S.modal = null; A.renderModal(); pd.ledger = []; A.touchPd(pid); };
    const add = (type, amount, extra) => { const e = Object.assign({ id: A.uid(), date: A.today(), type, amount, desc: type === 'pago' ? 'Seña' : 'Práctica', pro: A.PAT(pid).pro }, type === 'pago' ? { method: 'Efectivo' } : {}, extra || {}); pd.ledger.push(e); A.touchPd(pid); return e; };
    const cargo = (amount, extra) => add('cargo', amount, Object.assign({ cob: 'rcp', desc: 'Endodoncia' }, extra || {}));
    const anular = id => { S.fichaPid = pid; A.acts.ledVoid(el(id)); const w = document.getElementById('cjWhy'); if (w) { w.value = 'prueba'; A.acts.cjReasonGo(); } };
    const pagos = () => pd.ledger.filter(e => e.type === 'pago' && !e.voided);

    /* 1. seña de 50.000 y endodoncia de 450.000: hay que cobrar 400.000 */
    reset(); add('pago', 50000); const c1 = cargo(450000);
    A.acts.pcPay(el(pid));
    ok('con seña de 50.000 propone cobrar 400.000', S.modal && S.modal.a1 === 400000, S.modal && S.modal.a1);
    ok('muestra que ya había pagado', /Ya había pagado/.test(modal()), modal().slice(0, 300));
    A.acts.ppGo();
    ok('después de cobrar la cuenta queda en cero', A.saldo(pid) === 0, A.saldo(pid));
    ok('la práctica queda como pagada', c1.cobOk === 'pagado', c1.cobOk);
    ok('se registró un solo cobro nuevo de 400.000', pagos().length === 2 && pagos().some(e => e.amount === 400000), pagos().map(e => e.amount));

    /* se puede no descontar */
    reset(); add('pago', 50000); cargo(450000); A.acts.pcPay(el(pid));
    const chk = document.querySelector('[data-chg="cfFav"]'); if (chk) { chk.checked = false; A.chg.cfFav(chk); }
    ok('sacando el tilde cobra los 450.000', chk && S.modal.a1 === 450000, S.modal.a1);

    /* 2. seña de 20.000 y limpieza de 20.000: no paga nada y no queda plata a favor */
    reset(); add('pago', 20000); const c2 = cargo(20000, { desc: 'Limpieza' }); A.acts.pcPay(el(pid));
    ok('seña que cubre todo: ofrece usar lo que dejó', /usar lo que dejó/i.test(modal()), modal().slice(0, 400));
    A.acts.ppGo();
    ok('usa la seña: cuenta en cero', A.saldo(pid) === 0, A.saldo(pid));
    ok('sin cobro nuevo y práctica pagada', pagos().length === 1 && c2.cobOk === 'pagado', pagos().length + ' ' + c2.cobOk);

    /* 3. anular una práctica marcada «cubierta» no deja plata a favor */
    reset(); const c3 = cargo(30000, { cobOk: 'os' }); add('ajuste', -30000, { adjFor: c3.id, desc: 'No se cobra' });
    anular(c3.id);
    ok('anular la práctica cubierta deja la cuenta en cero', A.saldo(pid) === 0, A.saldo(pid));
    ok('el ajuste que dependía quedó anulado', pd.ledger.filter(e => e.type === 'ajuste' && e.adjFor && !e.voided && !e.anula).length === 0);
    /* lo que ya estaba mal guardado se arregla solo */
    pd.ledger = []; const c4 = cargo(30000, { voided: true }); add('ajuste', -30000, { adjFor: c4.id });
    ok('un ajuste huérfano viejo ya no suma', A.saldo(pid) === 0, A.saldo(pid));

    /* 4. corregir: se marcó cubierto y en realidad pagó */
    reset(); const c5 = cargo(20000, { cobOk: 'os', cop: 'cos', price: 20000 }); add('ajuste', -20000, { adjFor: c5.id, cop: 'none', desc: 'Se cobra cubierto' });
    S.fichaPid = pid; A.openFicha(pid, 'cuenta'); await wait(400);
    const btn = document.querySelector('[data-act="lfOpen"][data-id="' + c5.id + '"]'); ok('la cuenta tiene el botón Corregir', !!btn);
    if (btn) {
      btn.click(); ok('la corrección muestra que estaba cubierto', S.modal && S.modal.mode === 'none', S.modal && S.modal.mode);
      A.chg.lfMode({ value: 'part' }); A.chg.lfPaid({ checked: true }); S.modal.amt = '20000';
      A.acts.lfSave(); ok('sin motivo no guarda', S.modal && S.modal.type === 'ledFix');
      S.modal.why = 'se marcó cubierto y pagó'; A.acts.lfSave();
      const nw = pd.ledger.filter(e => e.type === 'cargo' && !e.voided)[0], v = pd.ledger.filter(e => e.id === c5.id)[0];
      ok('corregido: cuenta en cero', A.saldo(pid) === 0, A.saldo(pid));
      ok('corregido: cargo 20.000 y cobro 20.000', nw && nw.amount === 20000 && pagos().length === 1 && pagos()[0].amount === 20000, nw && nw.amount);
      ok('queda registro de por qué', v.voided && /se marcó cubierto/.test(v.voidWhy) && nw.corr === c5.id && /se marcó cubierto/.test(nw.why));
      await wait(300);
      ok('la cuenta lo muestra', /Corregido/.test(document.body.innerText));
    }
    /* corregir un cobro mal cargado */
    reset(); const p6 = add('pago', 50000, { sena: true }); cargo(50000, { cobOk: 'pagado' }); S.fichaPid = pid;
    if (A.acts.lfOpen) A.acts.lfOpen(el(p6.id)); if (S.modal && S.modal.type === 'ledFix') { S.modal.amt = '5000'; S.modal.why = 'eran cinco mil'; A.acts.lfSave(); }
    ok('corregir el importe de un cobro', A.saldo(pid) === 45000 && p6.voided, A.saldo(pid));

    /* «Registrar cobro» avisa cómo va a quedar */
    reset(); S.fichaPid = pid; A.acts.cobroNew(); const am = document.getElementById('mvAmt'); am.value = '20000'; am.dispatchEvent(new Event('input', { bubbles: true })); await wait(50);
    ok('registrar cobro anticipa el saldo a favor', /a favor/.test((document.getElementById('cfPrev') || {}).textContent || ''), (document.getElementById('cfPrev') || {}).textContent);

    /* 5. la ventana de cobro no vuelve arriba */
    reset(); add('pago', 1000); for (let i = 0; i < 14; i++) cargo(1000, { desc: 'Práctica ' + i, cop: 'cos', os: 'os-prueba', price: 1000, osCos: 1000 });
    A.acts.pcPay(el(pid)); await wait(500);
    const body = document.querySelector('#modalHost .m-body'); body.scrollTop = 200; const y0 = body.scrollTop;
    const sel = document.querySelectorAll('#modalHost select[data-chg="ppEdMode"]')[6];
    if (sel) { sel.value = 'none'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    await wait(300);
    const y1 = document.querySelector('#modalHost .m-body').scrollTop;
    ok('cambiar una opción no vuelve arriba', sel && y0 > 50 && Math.abs(y1 - y0) < 5, y0 + ' → ' + y1);
    ok('al cubrir una práctica sigue descontando la seña', S.modal.a1 === 12000, S.modal.a1);
    A.acts.ppGo(); ok('con práctica cubierta y seña la cuenta cierra en cero', A.saldo(pid) === 0, A.saldo(pid));
    return out;
  });
  await b.close();
  let mal = 0; res.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ: ' + mal + ' controles' : '\ntodo bien (' + res.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
