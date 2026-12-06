/* Prueba: «Mis ingresos» suma lo cobrado en OdontoVoz con lo de otros lugares, por día, semana y mes.   Uso: node tests/ui/ingresos.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 420, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.S.modal = null; A.renderModal(); A.acts.gear && A.acts.gear(); });
  await pg.waitForTimeout(400);
  ok('hay entrada «Mis ingresos» en el menú', await pg.locator('#drMis').count() === 1);
  const r = await pg.evaluate(async () => {
    const A = window.App, S = A.S, $ = q => document.querySelector(q), q = {};
    A.S.modal = null; A.renderModal(); A.acts.misOpen(); await new Promise(r => setTimeout(r, 200));
    q.abre = !!$('#misSrc');
    
    $('#misSrc').value = 'Clínica White'; $('#misAmt').value = '300000'; A.acts.misAdd();
    $('#misSrc').value = 'Sindicato'; $('#misAmt').value = '50000'; $('#misKind').value = 'Otro'; A.acts.misAdd();
    q.txt = [...document.querySelectorAll('.block')].map(x => x.innerText).join('\n');
    const m = JSON.parse(localStorage.getItem(Object.keys(localStorage).filter(k => /^odontovoz\.mis\./.test(k))[0]));
    q.ent = m.ent.length; q.src = m.src.map(s => s.name).join(',');
    A.acts.misDel({ getAttribute: () => m.ent[0].id }); q.ent2 = JSON.parse(localStorage.getItem(Object.keys(localStorage).filter(k => /^odontovoz\.mis\./.test(k))[0])).ent.length;
    return q;
  });
  ok('se abre la ventana', r.abre);
  ok('guarda dos ingresos y sus fuentes', r.ent === 2 && /White/.test(r.src) && /Sindicato/.test(r.src), JSON.stringify(r));
  const num = x => parseInt(String(x).replace(/\D/g, ''), 10), tot = num((r.txt.match(/Ingreso total del mes\n(\$\s*[\d.]+)/) || [])[1]), ov = num((r.txt.match(/Consultorio en OdontoVoz\n(\$\s*[\d.]+)/) || [])[1]);
  ok('el total del mes suma el consultorio y lo de otros lugares', tot === ov + 350000 && /White[^\n]*\n\$\s*300\.000/.test(r.txt) && /Sindicato[^\n]*\n\$\s*50\.000/.test(r.txt), tot + ' / ' + ov);
  ok('se puede borrar uno', r.ent2 === 1);
  ok('sin errores de JS', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'MAL ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
