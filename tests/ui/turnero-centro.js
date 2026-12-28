/* Prueba del turnero online del centro (sitio/centro.html): rama «paciente nuevo» (motivo → día → hora → odontólogo → datos) y
   rama «ya me atendí» (DNI + celular → mi odontólogo → motivo → día → hora → datos). El servidor se simula.
   Uso: node tests/ui/turnero-centro.js    Necesita: npm i --no-save playwright */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const dt = new Date(Date.now() + 3 * 864e5), DIA = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
const calls = [];
let mineAll = false, conOs = false;
const srv = (fn, b) => {
  calls.push(fn + ' ' + JSON.stringify(b));
  if (fn === 'ov_cbook_get') return { ok: true, name: 'Centro de prueba', motives: [{ k: 'control', label: 'Control' }, { k: 'endo', label: 'Endodoncia' }], dentists: [{ h: 'h1', name: 'Dra. Pérez', room: '5', spec: 'Odontología general', motives: ['control', 'endo'] }, { h: 'h2', name: 'Dr. Ruiz', room: '7', spec: 'Endodoncia', motives: ['endo'] }] };
  if (fn === 'ov_cbook_slots') {
    const all = { endo: [{ t: 600, d: 60, h: 'h1', pro: 'p1' }, { t: 600, d: 60, h: 'h2', pro: 'p2' }, { t: 660, d: 60, h: 'h2', pro: 'p2' }], control: [{ t: 720, d: 30, h: 'h1', pro: 'p1' }] }[b.p_k] || [];
    const L = all.filter(s => !b.p_h || s.h === b.p_h); const days = {}; if (L.length) days[DIA] = L; return { ok: true, days };
  }
  if (fn === 'ov_cbook_mine') { if (String(b.p_tel).replace(/\D/g, '').slice(-4) !== '1234') return { ok: false, msg: 'No encontramos tus datos con ese DNI y celular. Probá como paciente nuevo.' }; return { ok: true, first: 'María', dentists: mineAll ? [{ h: 'h2', name: 'Dr. Ruiz', room: '7', mine: true }, { h: 'h1', name: 'Dra. Pérez', room: '5', mine: false }] : [{ h: 'h1', name: 'Dra. Pérez', room: '5' }] }; }
  if (fn === 'ov_cbook_os') return conOs ? { h1: ['IPROSS', 'OSDE'] } : {};
  if (fn === 'ov_cbook_profile') return { os: conOs ? ['PAMI', 'osde'] : undefined, phone: '299 4123456', address: 'San Martín 100, Cipolletti', color: '#aa3322', welcome: 'Bienvenido a Sensa', hours: 'Lunes a viernes de 8 a 20', logo: 'data:image/png;base64,iVBORw0KGgo=' };
  if (fn === 'ov_cbook_request') return { ok: true, code: 'OV-ABCD' };
  return null;
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 420, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => { const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (!m) return r.abort(); const body = r.request().postData(); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(srv(m[1], body ? JSON.parse(body) : {})) }); });
  const t = () => pg.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  await pg.goto('file://' + path.join(ROOT, 'sitio', 'centro.html') + '?c=c7k2m9qx'); await pg.waitForTimeout(500);
  { const s0 = await t(), c0 = await pg.evaluate(() => ({ teal: getComputedStyle(document.documentElement).getPropertyValue('--teal').trim(), logo: !!document.querySelector('header img') })); ok('el turnero muestra los datos que cargó la administración', /Bienvenido a Sensa/.test(s0) && /299 4123456/.test(s0) && /San Martín 100/.test(s0) && /Lunes a viernes/.test(s0) && c0.teal === '#aa3322' && c0.logo, s0.slice(0, 200) + JSON.stringify(c0)); }
  let s = await t(); ok('abre con el nombre del centro y las dos ramas', /Centro de prueba/.test(s) && /Soy paciente nuevo/.test(s) && /Ya me atendí en el centro/.test(s));
  /* paciente nuevo */
  await pg.click('[data-go="newMot"]'); await pg.click('[data-k="control"]'); await pg.waitForTimeout(300); ok('si esa práctica la hace uno solo, no le pregunta con quién', /Elegí el día/.test(await t()), await t()); await pg.click('[data-go="newMot"]'); await pg.click('[data-go="home"]');
  await pg.click('[data-go="newMot"]'); s = await t(); ok('paciente nuevo: primero el motivo', /¿Para qué querés el turno\?/.test(s) && /Control/.test(s) && /Endodoncia/.test(s));
  await pg.click('[data-k="endo"]'); s = await t(); ok('paciente nuevo: puede elegir con quién atenderse (o le da igual)', /¿Con quién querés atenderte\?/.test(s) && /Me da igual/.test(s) && /Dra\. Pérez/.test(s) && /Dr\. Ruiz/.test(s), s);
  await pg.click('[data-who="h1"]'); await pg.waitForTimeout(300); { const sl = calls.filter(c => /ov_cbook_slots/.test(c)).pop() || ''; ok('si elige uno, se piden solo sus horarios', /"p_h":"h1"/.test(sl), sl); }
  await pg.click('[data-day]'); await pg.click('[data-t="600"]'); s = await t(); ok('y de la hora va directo a los datos, con ese odontólogo', /Tus datos/.test(s) && /Dra\. Pérez/.test(s), s.slice(0, 160));
  await pg.click('[data-go="hour"]'); await pg.click('[data-go="day"]'); await pg.click('[data-go="pickWho"]'); s = await t(); ok('«atrás» vuelve a elegir con quién', /¿Con quién querés atenderte\?/.test(s), s.slice(0, 160));
  await pg.click('[data-who=""]'); await pg.waitForTimeout(300); s = await t(); ok('después, un calendario con los días con lugar para ese motivo', /Elegí el día/.test(s) && /Lu Ma Mi Ju Vi Sá Do/i.test(s) && (await pg.$$('.cal .dia')).length === 1, s);
  { const d = await pg.$eval('.cal .dia', e => [e.getAttribute('data-day'), e.textContent, e.getAttribute('aria-label')]), col = await pg.evaluate(() => { const c = Array.from(document.querySelector('.cal').children).slice(7); return c.findIndex(x => x.classList.contains('dia')) % 7; });
    ok('el día cae en su columna de la semana', d[0] === DIA && +d[1] === dt.getDate() && col === (dt.getDay() + 6) % 7 && d[2].includes('/'), JSON.stringify([d, col])); }
  await pg.click('[data-day]'); s = await t(); ok('después, los horarios de ese día', /10:00/.test(s) && /11:00/.test(s));
  await pg.click('[data-t="600"]'); s = await t(); ok('después, los odontólogos que atienden a esa hora, con su consultorio', /Dra\. Pérez/.test(s) && /Dr\. Ruiz/.test(s) && /Consultorio 7/.test(s) && /Endodoncia/.test(s));
  await pg.click('[data-s="1"]'); await pg.click('#fGo'); s = await t(); ok('no deja confirmar sin aceptar el uso de los datos', /tenés que aceptar/.test(s));
  await pg.fill('#fF', 'Rosa'); await pg.fill('#fL', 'Lopez'); await pg.fill('#fD', '27333444'); await pg.fill('#fP', '299 555 1234'); await pg.check('#fA'); await pg.click('#fGo'); await pg.waitForTimeout(400); s = await t();
  const q1 = calls.filter(c => /ov_cbook_request/.test(c)).pop() || '';
  ok('el pedido va al odontólogo elegido, con motivo, día, hora y datos', /"p_h":"h2"/.test(q1) && /"type":"endo"/.test(q1) && /"start":600/.test(q1) && /"pro":"p2"/.test(q1) && /"dni":"27333444"/.test(q1) && new RegExp('"date":"' + DIA + '"').test(q1), q1.slice(0, 200));
  ok('muestra el código del turno y qué hacer al llegar', /OV-ABCD/.test(s) && /Pediste tu turno/.test(s) && /pantalla de la entrada/.test(s));
  /* paciente ya atendido */
  await pg.click('[data-go="home"]'); await pg.click('[data-go="oldDni"]'); await pg.fill('#oD', '30111222'); await pg.fill('#oT', '9999'); await pg.click('#oGo'); await pg.waitForTimeout(300); s = await t();
  ok('ya atendido: con un celular equivocado no entra y lo manda a «paciente nuevo»', /No encontramos tus datos/.test(s));
  await pg.fill('#oD', '30111222'); await pg.fill('#oT', '1234'); await pg.click('#oGo'); await pg.waitForTimeout(300); s = await t();
  ok('ya atendido: muestra los odontólogos que lo atendieron', /Hola, María/.test(s) && /Dra\. Pérez/.test(s) && !/Dr\. Ruiz/.test(s));
  await pg.click('[data-md="0"]'); s = await t(); ok('ya atendido: después el motivo, solo los de ese odontólogo', /Control/.test(s) && /Endodoncia/.test(s));
  await pg.click('[data-k="control"]'); await pg.waitForTimeout(300); await pg.click('[data-day]'); await pg.click('[data-t="720"]'); s = await t();
  ok('ya atendido: sin pasos de más, va directo a los datos (con su DNI cargado)', /Tus datos/.test(s) && (await pg.inputValue('#fD')) === '30111222' && (await pg.inputValue('#fF')) === 'María');
  await pg.fill('#fL', 'Pérez'); await pg.fill('#fP', '299 555 1234'); await pg.check('#fA'); await pg.click('#fGo'); await pg.waitForTimeout(400);
  const q2 = calls.filter(c => /ov_cbook_request/.test(c)).pop() || '';
  ok('ya atendido: el pedido va al mismo odontólogo y se marca como paciente ya atendido', /"p_h":"h1"/.test(q2) && /"type":"control"/.test(q2) && /ya atendido/.test(q2), q2.slice(0, 200));
  /* ya atendido con varios: primero los suyos, pero puede elegir otro */
  mineAll = true; await pg.click('[data-go="home"]'); await pg.click('[data-go="oldDni"]'); await pg.fill('#oD', '30111222'); await pg.fill('#oT', '1234'); await pg.click('#oGo'); await pg.waitForTimeout(300); s = await t();
  ok('ya atendido: arriba con quién se atendió y abajo los demás', /Te atendiste con.*Dr\. Ruiz.*Otros odontólogos del centro.*Dra\. Pérez/i.test(s), s);
  await pg.click('[data-md="1"]'); ok('puede elegir a otro', /Dra\. Pérez/.test(await t())); mineAll = false;
  /* obra social de una lista (la del centro y sus odontólogos) y número de afiliado */
  conOs = true; await pg.goto('file://' + path.join(ROOT, 'sitio', 'centro.html') + '?c=c7k2m9qx'); await pg.waitForTimeout(500);
  await pg.click('[data-go="newMot"]'); { const bs = await pg.$$eval('[data-os]', L => L.map(x => x.textContent)); ok('pregunta la obra social con las del centro y las de sus odontólogos, sin repetir', bs.join('|') === 'No, soy particular|IPROSS|OSDE|PAMI|Otra obra social', bs.join('|')); }
  await pg.click('[data-os="PAMI"]'); await pg.click('[data-k="endo"]'); await pg.waitForTimeout(300); await pg.click('[data-day]'); await pg.click('[data-t="600"]');
  await pg.waitForTimeout(300); if (await pg.$('[data-s]')) await pg.click('[data-s="0"]');
  { const o = await pg.$$eval('#fC option', L => L.map(x => x.value)); ok('en los datos, la obra social se elige de una lista y ya viene la que dijo', o.join('|') === '|Particular|IPROSS|OSDE|PAMI|*' && (await pg.inputValue('#fC')) === 'PAMI' && await pg.isVisible('#fAf'), o.join('|')); }
  await pg.selectOption('#fC', 'Particular'); ok('particular: no pide número de afiliado', !(await pg.isVisible('#fAf')));
  await pg.selectOption('#fC', '*'); ok('«Otra» deja escribirla', await pg.isVisible('#fCx') && await pg.isVisible('#fAf'));
  await pg.fill('#fCx', 'Mutual del Valle'); await pg.fill('#fAf', '12-345/6'); await pg.fill('#fF', 'Lia'); await pg.fill('#fL', 'Nueva'); await pg.fill('#fD', '33222111'); await pg.fill('#fP', '299 555 9999'); await pg.check('#fA'); await pg.click('#fGo'); await pg.waitForTimeout(400);
  { const q = calls.filter(c => /ov_cbook_request/.test(c)).pop() || ''; ok('la obra social y el número de afiliado viajan con el pedido', /"cov":"Mutual del Valle"/.test(q) && /"afil":"12-345\/6"/.test(q), q.slice(0, 260)); }
  conOs = false;
  /* link personal de un odontólogo: sin elegir odontólogo, solo sus horarios */
  await pg.goto('file://' + path.join(ROOT, 'sitio', 'centro.html') + '?c=C7K2M9QX&d=H2'); await pg.waitForTimeout(500); s = await t();
  ok('link personal: abre directo con ese odontólogo y sus motivos, sin las dos ramas', /Turno con Dr\. Ruiz/.test(s) && /Consultorio 7/.test(s) && /Endodoncia/.test(s) && !/Control/.test(s) && !/Soy paciente nuevo/.test(s), s.slice(0, 200));
  await pg.click('[data-k="endo"]'); await pg.waitForTimeout(300); const sl = calls.filter(c => /ov_cbook_slots/.test(c)).pop() || ''; ok('link personal: pide los horarios solo de ese odontólogo', /"p_h":"h2"/.test(sl), sl);
  await pg.click('[data-day]'); await pg.click('[data-t="600"]'); s = await t(); ok('link personal: de la hora va directo a los datos (sin elegir odontólogo)', /Tus datos/.test(s) && /Dr\. Ruiz/.test(s), s.slice(0, 160));
  await pg.goto('file://' + path.join(ROOT, 'sitio', 'centro.html')); await pg.waitForTimeout(300); s = await t(); ok('sin código no muestra nada raro', /Falta el código/.test(s));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
