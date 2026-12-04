/* Prueba: la evolución no repite lo pasado al odontograma (queda un ícono) y, en el celular, las secciones de la ficha se ven todas como íconos.   Uso: node tests/ui/evolucion.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p)), SHOT = process.env.SHOT || '';
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 1 })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S; S.modal = null; A.renderModal();
    const pid = A.PATS[1].id, pd = A.pd(pid), d = A.today(), pro = A.PATS[1].pro;
    pd.notes = [{ id: 'n1', date: d, pro, text: 'Arreglo en 28 por oclusal, anestesia local.' }, { id: 'n2', date: d, pro, text: 'Se realizó: Restauración · pieza 28 (oclusal).', auto: true },
      { id: 'n3', date: d, pro, text: 'Se realizó: Endodoncia · pieza 46.', auto: true }, { id: 'n4', date: '2020-01-01', pro, text: 'Se realizó: Limpieza.', auto: true }];
    A.openFicha(pid, 'datos'); await new Promise(z => setTimeout(z, 400));
    const o = {}; const lis = [...document.querySelectorAll('#evList .ev-n')].map(l => l.textContent);
    o.n = lis.length; o.sin28 = !lis.some(t => /Restauración/.test(t)); o.con46 = lis.some(t => /Endodoncia/.test(t)); o.vieja = lis.some(t => /Limpieza/.test(t));
    const ic = document.querySelector('#evList .ev-odo'); o.icono = !!ic; o.tit = ic ? ic.getAttribute('title') : '';
    o.bar = document.querySelectorAll('#view-ficha > .ftabs .ftab').length; o.cortos = document.querySelectorAll('#view-ficha > .ftabs .ft-s').length;
    const bar = document.querySelector('#view-ficha > .ftabs'), cs = getComputedStyle(bar); o.visible = cs.display !== 'none' && bar.getBoundingClientRect().height > 40; o.sticky = cs.position === 'sticky';
    o.sel = getComputedStyle(document.querySelector('#view-ficha > .fsel') || document.body).display;
    o.now = (document.querySelector('#view-ficha > .ft-now') || {}).textContent || '';
    A.S.evF.kind = 'auto'; A.refresh(); await new Promise(z => setTimeout(z, 300)); o.todasAuto = document.querySelectorAll('#evList .ev-n').length;
    A.S.evF.kind = ''; document.querySelector('#view-ficha > .ftabs .ftab[data-tab="odon"]').click(); await new Promise(z => setTimeout(z, 400));
    o.alOdon = S.fichaTab === 'odon'; o.now2 = (document.querySelector('#view-ficha > .ft-now') || {}).textContent || '';
    return o;
  });
  ok('la práctica repetida («Restauración 28») ya no aparece como nota roja', r.sin28, JSON.stringify(r));
  ok('lo que no se nombró en la nota escrita se sigue viendo (Endodoncia 46 y la de otro día)', r.con46 && r.vieja && r.n === 3, r.n);
  ok('la nota escrita lleva el ícono del odontograma con el detalle', r.icono && /28/.test(r.tit), r.tit);
  ok('el filtro «Automáticas» las muestra todas', r.todasAuto === 3, r.todasAuto);
  ok('en el celular se ven las secciones directamente como íconos con nombre corto', r.bar >= 6 && r.cortos === r.bar && r.visible && r.sticky, r.bar + ' ' + r.cortos);
  ok('ya no se usa el desplegable', r.sel === 'none', r.sel);
  ok('una línea dice dónde estás', /Datos|Historia|evolución/i.test(r.now), r.now);
  ok('tocar un ícono lleva a la sección y la línea cambia', r.alOdon && /Estado de cada diente/.test(r.now2), r.now2);
  if (SHOT) { await pg.screenshot({ path: SHOT }); }
  ok('sin errores de JS', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'MAL ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
