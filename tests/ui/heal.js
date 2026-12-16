/* Autorreparación: si la copia de la nube tiene pacientes e historias que el equipo no tiene, se completan.   Uso: node tests/ui/heal.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(() => {
    const A = window.App, CL = A.cloud, o = {};
    const mine = A.addPatient({ first: 'Propio', last: 'Local', dni: '30111222' });
    const ghost = { id: 'x900-zz', first: 'Ana', last: 'Nube', name: 'Ana Nube', dni: '27111333', phone: '', cov: 'Particular', age: 30, seed: [], debt: 0, conds: [], custom: true };
    CL._base.pats = { v: [JSON.parse(JSON.stringify(mine)), ghost], rev: 5 };
    CL._base['pd:x900-zz'] = { v: { notes: [] }, rev: 2 };
    o.antes = !!A.PIDX['x900-zz']; o.n = CL._heal(); o.despues = !!A.PIDX['x900-zz']; o.mio = !!A.PIDX[mine.id]; o.nombre = A.PAT('x900-zz') && A.PAT('x900-zz').name;
    o.n2 = CL._heal();
    return o;
  });
  const good = !r.antes && r.despues && r.mio && r.n >= 1 && r.n2 === 0 && !errs.length;
  console.log((good ? '  ok  ' : ' MAL  ') + 'se completan pacientes que faltaban, sin repetir', JSON.stringify(r), errs.slice(0, 3).join(' | ')); await b.close(); process.exit(good ? 0 : 1);
})();
