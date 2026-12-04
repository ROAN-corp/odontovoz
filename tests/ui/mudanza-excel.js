/* Prueba de la mudanza desde Excel/CSV de otros programas: pacientes + agenda + evoluciones, sin adivinar pacientes.   Uso: node tests/ui/mudanza-excel.js
   (el Excel se arma con la librería xlsx si está instalada: npm i --no-save xlsx@0.18.5) */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let XL = null; try { XL = require(process.env.XLSX_DIR ? path.join(process.env.XLSX_DIR, 'node_modules', 'xlsx') : 'xlsx'); } catch (e) { /* sin xlsx: se prueba solo el CSV */ }
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const fut = d => { const x = new Date(Date.now() + d * 864e5); return String(x.getDate()).padStart(2, '0') + '/' + String(x.getMonth() + 1).padStart(2, '0') + '/' + x.getFullYear(); };
  // CSV de otro programa (punto y coma, fecha y hora juntas, apellido y nombre aparte)
  const csv = 'Apellido;Nombre;DNI;Fecha y hora;Odontólogo;Tratamiento;Estado\n' +
    'Gómez;Laura;30111222;' + fut(2) + ' 10:30;Vega;Limpieza;Confirmado\n' + 'Pérez;Juan;28999888;' + fut(2) + ' 11:00;Vega;Control;Cancelado\n' + 'Gómez;Laura;30111222;' + fut(9) + ' 09:00;Vega;Caries;Confirmado\n';
  const run = async (name, buf, mime) => pg.evaluate(async ([name, b64, mime]) => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S; S.modal = null; A.renderModal();
    A.acts.importOpen(); await new Promise(z => setTimeout(z, 100));
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), f = new File([bin], name, { type: mime });
    const dt = new DataTransfer(); dt.items.add(f); const inp = document.getElementById('impFile'); inp.files = dt.files;
    const before = (A.day(A.today()).length);
    await A.chg.impFile(inp); await new Promise(z => setTimeout(z, 200));
    const m = S.modal || {}, o = { step: m.step, appts: m.extra ? m.extra.appts.length : -1, notes: m.extra ? m.extra.notes.length : -1, keys: m.extra && m.extra.appts[0] ? Object.keys(m.extra.appts[0]).join(',') : '', pats: (m.rows || []).length - 1 };
    const np = A.PATS.length; A.acts.impGo(); await new Promise(z => setTimeout(z, 300));
    o.cargados = S.modal && S.modal.ap; o.creados = S.modal && S.modal.created; o.nuevos = A.PATS.length - np;
    return o;
  }, [name, buf.toString('base64'), mime]);
  const o1 = await run('agenda.csv', Buffer.from(csv, 'utf8'), 'text/csv');
  ok('CSV de agenda: reconoce 3 turnos', o1.appts === 3, JSON.stringify(o1)); ok('CSV: columnas con nombre propio de OdontoVoz', /Fecha/.test(o1.keys) && /Profesional/.test(o1.keys) && /Motivo/.test(o1.keys), o1.keys);
  ok('CSV: carga los turnos (el cancelado no) y crea la paciente una sola vez', o1.cargados === 2 && o1.nuevos === 1, JSON.stringify(o1));
  // homónimos: dos pacientes con el mismo nombre → el turno NO se carga (nunca se adivina) y queda en la lista de dudas
  await pg.evaluate(() => { const A = window.App; A.addPatient({ first: 'Ana', last: 'Díaz', dni: '', cov: 'Particular', age: 0 }); A.addPatient({ first: 'Ana', last: 'Díaz', dni: '', cov: 'Particular', age: 0 }); });
  const o3 = await run('homonimos.csv', Buffer.from('Paciente;Fecha;Hora;Profesional\nDíaz, Ana;' + fut(4) + ';10:00;Vega\n', 'utf8'), 'text/csv');
  ok('homónimos: el turno no se carga ni crea otra paciente', o3.cargados === 0 && o3.nuevos === 0, JSON.stringify(o3));
  const dudas = await pg.evaluate(() => (window.App.S.modal.doubt || []).length); ok('homónimos: queda anotado como duda', dudas === 1, dudas);
  if (XL) {
    const wb = XL.utils.book_new();
    XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([['Apellido y nombres', 'DNI', 'Teléfono'], ['Ruiz, Marta', '20111333', '2984111222'], ['Soto, Pedro', '22333444', '2984555666']]), 'Pacientes');
    const d1 = new Date(); d1.setDate(d1.getDate() + 3); d1.setHours(15, 30, 0, 0); const d2 = new Date(d1); d2.setDate(d2.getDate() + 1); d2.setHours(8, 0, 0, 0);
    XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([['Paciente', 'Fecha', 'Profesional', 'Motivo'], ['Ruiz, Marta', d1, 'Vega', 'Corona'], ['Soto, Pedro', d2, 'Vega', 'Control']], { cellDates: true }), 'Turnos');
    XL.utils.book_append_sheet(wb, XL.utils.aoa_to_sheet([['Paciente', 'Fecha', 'Observaciones'], ['Ruiz, Marta', '10/03/2026', 'Se hizo una restauración en el 16']]), 'Historia');
    const buf = XL.write(wb, { type: 'buffer', bookType: 'xlsx', cellDates: true });
    await pg.addScriptTag({ path: path.join(process.env.XLSX_DIR || '', 'node_modules', 'xlsx', 'dist', 'xlsx.full.min.js') }).catch(() => {});
    const o2 = await run('todo.xlsx', buf, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    ok('Excel con 3 hojas: 2 pacientes, 2 turnos y 1 evolución', o2.pats === 2 && o2.appts === 2 && o2.notes === 1, JSON.stringify(o2));
    ok('Excel: los turnos se cargan sobre los pacientes del listado', o2.cargados === 2 && o2.creados === 0, JSON.stringify(o2));
  } else ok('(sin librería xlsx: no se probó el Excel)', true);
  ok('sin errores de JS', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'MAL ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
