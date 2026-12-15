/* Entrar con otra cuenta en un equipo con datos sin cuenta: no se mezclan a ciegas.   Uso: node tests/ui/cuenta-nueva.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), msgs = [];
  const pg = await (await b.newContext()).newPage(); pg.on('dialog', d => { msgs.push(d.message()); d.dismiss().catch(() => {}); });
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(() => { const A = window.App; A.DEMO = false; A.S.newPats = [{ id: 'x1', first: 'A', last: 'B' }]; localStorage.setItem('odontovoz.real.v1', '{"x":1}'); A.cloud.session = { user: { id: 'u-garritano', email: 'lucas@ejemplo.com' } }; A.cloud.hideLogin = () => {}; setTimeout(() => A.cloud.afterLogin(), 0); });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(() => ({ bk: localStorage.getItem('odontovoz.backup.sinCuenta'), uid: localStorage.getItem('odontovoz.cloud.uid') })).catch(() => ({}));
  const okMsg = msgs.some(m => /no son de ninguna cuenta/.test(m)), okBk = r.bk === '{"x":1}';
  console.log((okMsg ? '  ok  ' : ' MAL  ') + 'pregunta antes de mezclar'); console.log((okBk ? '  ok  ' : ' MAL  ') + 'guarda los datos aparte y empieza de cero', JSON.stringify(r));
  await b.close(); process.exit(okMsg && okBk ? 0 : 1);
})();
