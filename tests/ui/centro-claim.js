/* Turno dado por la secretaría del centro: cae en la agenda del profesional que atiende ahí, y se ve el consultorio.   Uso: node tests/ui/centro-claim.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  const pg = await (await b.newContext()).newPage(); await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(() => {
    const A = window.App, o = {}; A.isSolo = () => true;
    A.CFG.locs = [{ id: 'c1', name: 'Centro · Sensa', kind: 'institucion', notes: 'Centro odontológico', color: '#2a7' }]; A.CFG.centroLoc = 'c1';
    const dk = '2099-02-03'; /* martes */
    const p0 = A.PROS[0]; p0.sched = {};
    const p1 = Object.assign(JSON.parse(JSON.stringify(p0)), { id: 'pz9', name: 'Lucas Garritano', sched: { 2: [[540, 780, 'c1']] } }); A.PROS.push(p1);
    o.pro = A.tnPickPro({ date: dk, start: 660, src: 'centro', pro: '' });
    o.propio = A.tnPickPro({ date: dk, start: 660, pro: p0.id });
    A.S.view = 'dia'; A.S.date = dk; A.S.tab = 'agenda'; A.refresh();
    o.bar = (document.getElementById('locBar') || {}).textContent || '';
    return o;
  });
  const good = r.pro === 'pz9' && r.propio && /Centro · Sensa/.test(r.bar);
  console.log((good ? '  ok  ' : ' MAL  ') + 'turno del centro al profesional que atiende + consultorio visible', JSON.stringify(r)); await b.close(); process.exit(good ? 0 : 1);
})();
