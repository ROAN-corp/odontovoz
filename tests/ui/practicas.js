/* Restauración filtrada, apertura/pulpectomía, protección pulpar y «Cobrar una práctica».   Uso: node tests/ui/practicas.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
    const pid = A.PATS[0].id, lab = t => (A.pracParse(t, pid) || []).map(i => i.label);
    o.fil = lab('restauración filtrada oclusal 36'); o.ap = lab('apertura por dolor 46'); o.pul = lab('pulpectomía 25');
    o.pp = lab('restauración oclusal 36, con protección pulpar'); o.endo = lab('endodoncia 26 con apertura y conductometría');
    /* odontograma: cara roja con borde azul */
    const pd = A.pd(pid); pd.odon = pd.odon || {}; pd.odon[36] = { whole: [], faces: { O: { cond: 'filtrada', status: 'realizado' } } };
    A.openFicha(pid, 'odon', {}); await w(400);
    o.svg = !!document.querySelector('.odon .face.f-done.f-fil');
    /* cobro a mano */
    A.openFicha(pid, 'datos', {}); await w(400);
    const bt = document.querySelector('[data-act="pracFrom"]'); o.btn = !!bt; if (bt) { bt.click(); await w(300); }
    o.modal = A.S.modal && A.S.modal.type === 'pracOk' && !!document.querySelector('[data-chg="poAdd"]');
    /* la nota escrita no se pierde si cierran la ventana de cobro; se borra del cuadro recién cuando se guarda */
    A.openFicha(pid, 'datos', {}); await w(400); const T = 'restauracion oclusal en 24 y 26'; q('#noteTxt').value = T; const n0 = A.pd(pid).notes.length;
    A.acts.addNote(); await w(400); A.acts.closeModal(); await w(300); o.keep = q('#noteTxt').value === T;
    A.acts.addNote(); await w(400); const bn = document.querySelector('[data-act="pwGo"][data-k="nota"]'); if (bn) { bn.click(); await w(900); }
    o.saved = A.pd(pid).notes.length - n0 === 1 && (!q('#noteTxt') || q('#noteTxt').value === '');
    /* anular la nota deshace lo que cargó */
    const pid2 = A.PATS[1].id; A.openFicha(pid2, 'datos', {}); await w(400); q('#noteTxt').value = 'restauracion en 36'; const L0 = (A.pd(pid2).ledger || []).length;
    A.acts.addNote(); await w(400); const bk = document.querySelector('[data-act="pwGo"][data-k="rcp"]') || document.querySelector('[data-act="pwGo"][data-k="pro"]'); if (bk) { bk.click(); await w(900); }
    const pd2 = A.pd(pid2), nt = pd2.notes.filter(n => /restauracion en 36/.test(n.text))[0], tx = pd2.tx.filter(t => t.nid && nt && t.nid === nt.id)[0];
    o.armo = !!(nt && tx && (pd2.ledger || []).some(e => e.txId === tx.id && e.type === 'cargo' && !e.voided));
    if (nt) { A.acts.evVoidAsk({ getAttribute: () => nt.id }); await w(200); const wy = q('#evWhy'); if (wy) wy.value = 'me equivoqué'; A.acts.evVoidGo({ getAttribute: () => nt.id }); await w(300); }
    o.limpio = !!(tx && tx.status === 'anulado' && !(pd2.ledger || []).some(e => e.txId === tx.id && !e.voided) && !(((pd2.odon || {})[36] || { faces: {} }).faces.O && pd2.odon[36].faces.O.status === 'realizado'));
    /* «Cobrar una práctica» a mano se puede mandar a la secretaría */
    A.openFicha(pid2, 'datos', {}); await w(400); document.querySelector('[data-act="pracFrom"]').click(); await w(300);
    const sel = document.querySelector('[data-chg="poAdd"]'); sel.value = sel.options[3].value; A.chg.poAdd(sel); await w(400);
    const rb = document.querySelector('.modal-scrim [data-act="poGo"][data-k="rcp"]'); o.rcpBtn = !!rb;
    if (rb) { const L1 = (A.pd(pid2).ledger || []).length, C0 = (A.pcList() || []).length; rb.click(); await w(700); o.rcpCargo = (A.pd(pid2).ledger || []).slice(L1).some(e => e.type === 'cargo' && e.cob === 'rcp' || e.cob === 'sec'); o.rcpAny = (A.pd(pid2).ledger || []).length > L1 && (A.pcList() || []).length > C0; }
    return o; });
  ok('«Cobrar una práctica» a mano se manda a la secretaría', r.rcpBtn && r.rcpAny, JSON.stringify(r));
  ok('anular la nota anula la práctica, el cobro y la marca del odontograma', r.armo && r.limpio, JSON.stringify(r));
  ok('el texto de la evolución no se pierde al cerrar la ventana de cobro', r.keep && r.saved, JSON.stringify(r));
  ok('restauración filtrada se cobra como restauración y se aclara', r.fil.some(x => /filtrada/.test(x)), JSON.stringify(r.fil));
  ok('apertura sola es una práctica aparte', r.ap.some(x => /Apertura/.test(x)) && r.pul.some(x => /Apertura/.test(x)) && !r.ap.some(x => /Endodoncia/.test(x)), JSON.stringify([r.ap, r.pul]));
  ok('restauración con protección pulpar son 2 prácticas', r.pp.length >= 2 && r.pp.some(x => /Protección pulpar/.test(x)), JSON.stringify(r.pp));
  ok('endodoncia completa no se parte', !r.endo.some(x => /Apertura/.test(x)), JSON.stringify(r.endo));
  ok('la cara filtrada se ve roja con borde azul', r.svg, JSON.stringify(r));
  ok('botón «Cobrar una práctica» abre el cobro manual', r.btn && r.modal, JSON.stringify(r));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
