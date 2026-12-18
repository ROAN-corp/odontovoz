/* Prueba: editar notas de la evolución (guarda la versión anterior, vuelve a sellar, no edita firmadas ni anuladas).
   Uso: node tests/ui/evedit.js    Necesita: npm i --no-save playwright jspdf@2.5.1 */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), pg = await b.newPage({ viewport: { width: 1366, height: 860 } }), errs = [];
  pg.on('pageerror', e => errs.push(e.message.split('\n')[0])); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const res = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S; S.modal = null; A.CFG.demo = false;
    const out = [], ok = (n, c, d) => out.push([n, !!c, d === undefined ? '' : String(d)]); const w = ms => new Promise(r => setTimeout(r, ms));
    const pid = A.PATS[0].id, pd = A.pd(pid), ayer = A.add(A.today(), -1);
    const mk = (extra) => Object.assign({ id: A.uid(), date: ayer, text: 'Control de ortodoncia. Cambio de arco.', pro: A.PAT(pid).pro }, extra || {});
    const n1 = mk(), n2 = mk({ signed: true, text: 'Firmada' }), n3 = mk({ void: { date: A.today(), why: 'x' }, text: 'Anulada' }), n4 = mk({ date: A.today(), text: 'De hoy' });
    pd.notes = [n1, n2, n3, n4]; A.touchPd(pid); S.fichaPid = pid; S.tab = 'ficha'; S.fichaTab = 'datos'; A.refresh(); await w(500); await A.hcSeal(pid);
    ok('la nota de ayer queda sellada', !!n1.seal); const seal0 = n1.seal && n1.seal.h;
    A.refresh(); await w(600);
    const btn = id => document.querySelector('#view-ficha [data-act="evEdit"][data-id="' + id + '"]');
    ok('botón Editar en la nota común', !!btn(n1.id)); ok('botón Editar en la de hoy', !!btn(n4.id)); ok('sin Editar en la firmada', !btn(n2.id)); ok('sin Editar en la anulada', !btn(n3.id));
    A.acts.evEdit({ getAttribute: () => n1.id }); await w(200);
    const tx = document.getElementById('evEditTx'); ok('se abre la ventana con el texto', tx && tx.value === n1.text);
    tx.value = '   '; A.acts.evEditGo({ getAttribute: () => n1.id }); ok('vacía no se guarda', n1.text.indexOf('Cambio de arco') >= 0 && !(n1.ed || []).length);
    tx.value = 'Control de ortodoncia. Cambio de arco 018 NiTi.'; A.acts.evEditGo({ getAttribute: () => n1.id }); await w(200);
    ok('texto nuevo guardado', n1.text === 'Control de ortodoncia. Cambio de arco 018 NiTi.');
    ok('versión anterior guardada con sello', n1.ed && n1.ed.length === 1 && n1.ed[0].text === 'Control de ortodoncia. Cambio de arco.' && n1.ed[0].seal && n1.ed[0].seal.h === seal0);
    await w(500); await A.hcSeal(pid); const v = await A.hcVerify(pid); ok('se vuelve a sellar sin marcar «modificada»', v.bad.length === 0 && !!n1.seal, JSON.stringify(v));
    A.refresh(); await w(600);
    const li = Array.from(document.querySelectorAll('#view-ficha .ev-n')).filter(x => x.textContent.indexOf('018 NiTi') >= 0)[0];
    ok('la nota dice «editada» y tiene Ver versiones', li && /editada/.test(li.textContent) && !!li.querySelector('[data-act="evHist"]'));
    A.acts.evHist({ getAttribute: () => n1.id }); await w(200); ok('el historial muestra original y actual', /Cambio de arco\./.test(document.body.innerText) && /018 NiTi/.test(document.body.innerText) && /original/.test(document.body.innerText));
    S.modal = null; A.renderModal();
    A.acts.evEdit({ getAttribute: () => n2.id }); ok('no abre para la firmada', !S.modal);
    return out;
  });
  await b.close();
  let mal = 0; res.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ: ' + mal + ' controles' : '\ntodo bien (' + res.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
