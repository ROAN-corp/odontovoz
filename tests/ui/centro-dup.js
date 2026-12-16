/* Consultorios del centro repetidos: se unen y no se vuelven a crear.   Uso: node tests/ui/centro-dup.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  const pg = await (await b.newContext()).newPage(); await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(() => {
    const A = window.App, o = {}; A.isSolo = () => true;
    A.CFG.locs = [{ id: 'c0', name: 'Senza', kind: 'propio' }, { id: 'c1', name: 'Centro · odontológico', kind: 'institucion', notes: 'Centro odontológico' }, { id: 'c2', name: 'Centro · odontológico', kind: 'institucion', notes: 'Centro odontológico' }];
    A.CFG.centroLoc = 'c1'; A.PROS[0].sched = { 1: [[540, 780, 'c1'], [540, 780, 'c2'], [900, 1080, 'c2']] };
    const dk = '2099-02-02'; A.S.days[dk] = [{ id: 'z1', pid: 'p', pro: A.PROS[0].id, start: 600, dur: 30, loc: 'c2', status: 'pendiente', what: 'x' }];
    o.n = A.centroDedupe(); o.locs = A.locs().map(l => l.id).join(','); o.cl = A.CFG.centroLoc; o.turno = A.S.days[dk][0].loc; o.sched = JSON.stringify(A.PROS[0].sched[1]);
    A.CFG.locs = [{ id: 'c0', name: 'Senza', kind: 'propio' }, { id: 'c1', name: 'Centro · odontológico', kind: 'institucion', notes: 'Centro odontológico' }]; delete A.CFG.centroLoc;
    o.adopt = A.centroEnsureLoc('Centro · X') === 'c1' && A.locs().length === 2;
    return o;
  });
  const good = r.n === 1 && r.locs === 'c0,c1' && r.cl === 'c1' && r.turno === 'c1' && r.sched === '[[540,780,"c1"],[900,1080,"c1"]]' && r.adopt;
  console.log((good ? '  ok  ' : ' MAL  ') + 'une los repetidos, pasa turnos y horarios, y no crea otro', JSON.stringify(r)); await b.close(); process.exit(good ? 0 : 1);
})();
