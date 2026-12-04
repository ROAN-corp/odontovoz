/* Prueba de Liquidaciones: ranking, detalle Particular / obras sociales por profesional y texto para WhatsApp.   Uso: node tests/ui/liquidaciones.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S; S.modal = null; A.renderModal();
    const m = A.today().slice(0, 7), pro = A.PROS[0], os = A.osList().filter(o => /OSDE|Avalian|OSPe/.test(o.sigla))[0];
    // el profesional atiende 5 pacientes de la obra social (4 prácticas c/u) y 3 particulares (1 práctica)
    A.PATS.slice(0, 8).forEach((pt, i) => { const pd = A.pd(pt.id); pd.tx = [];
      const n = i < 5 ? 4 : 1; for (let j = 0; j < n; j++) pd.tx.push({ id: A.uid(), label: 'Práctica <b>x</b>' + j, tooth: 11 + j, status: 'hecho', doneDate: m + '-0' + (1 + (i % 3)), pro: pro.id, price: 10000, os: i < 5 ? { id: os.id, sigla: os.sigla, code: '02.01', cov: 8000, cos: 1000 } : undefined }); });
    S.tab = 'liq'; S.liq.pro = pro.id; A.refresh(); await new Promise(z => setTimeout(z, 200));
    const o = { rank: !!document.querySelector('.lq-rank'), det: !!document.querySelector('.lq-os') };
    const t = (document.querySelector('.lq-os') || {}).textContent || '';
    o.os = t.includes(os.sigla) && /Obra social/i.test(t) && /Particular/i.test(t); o.t = t.slice(0, 200);
    o.pats = /5 pacientes/.test(t) && /20 pr/.test(t); o.noXss = !document.querySelector('.lq-os b b');
    A.acts.lqRankBy({ getAttribute: () => 'n' }); await new Promise(z => setTimeout(z, 100)); o.by = S.lqRank === 'n' && !!document.querySelector('.lq-rank');
    o.wa = (A.liqText ? A.liqText(pro.id, m) : '').includes('Detalle por tipo');
    return o;
  });
  ok('aparece el ranking', r.rank); ok('aparece el detalle por profesional', r.det); ok('separa Particular y obra social', r.os, r.t);
  ok('cuenta pacientes y prácticas de la obra social', r.pats, r.t); ok('no se cuela HTML', r.noXss); ok('se puede ordenar por prácticas', r.by); ok('el texto para WhatsApp trae el detalle', r.wa);
  ok('sin errores de JS', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'MAL ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
