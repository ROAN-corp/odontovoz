/* Prueba: tótem de SalaVoz con dos caminos (ya tengo turno / quiero sacar uno), QR y turnero dentro del tótem.   Uso: node tests/ui/totem-turno.js */
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const reqs = [], R = [], ok =(n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css' };
(async () => {
  const srv = http.createServer((q, s) => { const f = path.join(ROOT, 'sitio', decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); } }); }).listen(0);
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => {
    const u = r.request().url(); if (u.startsWith(base)) return r.continue();
    const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (!m) return r.abort(); const fn = m[1]; let out = { ok: true }; let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* nada */ }
    if (fn === 'ov_sala_dev_info') out = { ok: true, kind: 'totem', cfg: { t: 'Consultorio Allen', bk: 'abc23456', pin: require('crypto').createHash('sha256').update('salavoz:1234').digest('hex') } };
    else if (fn === 'ov_sala_pat_find') out = b.p_dni === '27123456' ? { ok: true, found: true, first: 'Rodrigo', last: 'Bobadilla', cov: 'OSDE' } : { ok: true, found: false };
    else if (fn === 'ov_booking_get') { const d = new Date(Date.now() + 2 * 864e5), k = d.toISOString().slice(0, 10); out = { clinic: 'Consultorio Allen', types: [{ k: 'consulta', label: 'Consulta' }, { k: 'orto', label: 'Ortodoncia' }], pros: [{ id: 'p1', name: 'Dra. Vega', spec: 'General' }, { id: 'p2', name: 'Dr. Rojas', spec: 'Ortodoncia' }, { id: 'p3', name: 'Dra. Paz', spec: 'Endodoncia' }], slots: { consulta: { [k]: [['p1', 600, 30], ['p3', 660, 30]] }, orto: { [k]: [['p2', 600, 30]] } }, sena: 8000, senaInfo: 'CLINICA.PAGOS', cancelHours: 24 }; }
    else if (fn === 'ov_booking_request') { reqs.push(b); out = { ok: true, code: 'OV-ABCD' }; }
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
  });
  await pg.goto(base + 'sala.html?t=Ttok1'); await pg.waitForTimeout(600);
  const txt = () => pg.evaluate(() => document.body.innerText);
  ok('inicio con los dos caminos grandes y el botón de la ficha (viene prendido)', (await pg.$$('.choice')).length === 3 && /Ya tengo un turno hoy/.test(await txt()) && /Quiero sacar un turno/.test(await txt()) && /Imprimir mi ficha de hoy/.test(await txt()));
  await pg.click('[data-go="arrive"]'); ok('«ya tengo turno» abre el documento', !!(await pg.$('#dniBox')) && /avisar que llegaste/.test(await txt()));
  await pg.click('[data-x="home"]'); ok('volver deja el inicio', (await pg.$$('.choice')).length === 3);
  await pg.click('[data-go="new"]'); ok('sacar turno: ya soy paciente / nuevo', /Ya soy paciente/.test(await txt()) && /Soy paciente nuevo/.test(await txt()));
  ok('hay código QR', !!(await pg.$('#qrBox svg')));
  await pg.click('[data-go="fresh"]'); await pg.waitForTimeout(800);
  const src = await pg.evaluate(() => (document.querySelector('.bk iframe') || {}).src || ''); ok('paciente nuevo abre el turnero', /turnos\.html\?c=abc23456&kiosk=1&m=new$/.test(src), src);
  const fr = pg.frames().find(f => /turnos\.html/.test(f.url()));
  await fr.waitForSelector('#fFirst', { timeout: 4000 }).catch(() => { /* nada */ });
  ok('el turnero no muestra «consultá» ni «cancelalo»', fr && !(await fr.$('[data-a="mn"]')) && !(await fr.$('[data-a="cx"]')));
  ok('paciente nuevo: arranca por sus datos', fr && /Escribí tus datos/.test(await fr.evaluate(() => document.body.innerText)));


  /* paciente nuevo: arranca por los datos */

  const frN = fr;
  ok('nuevo: pide nombre, apellido, documento y obra social', frN && !!(await frN.$('#fFirst')) && !!(await frN.$('#fLast')) && !!(await frN.$('#fDni')) && !!(await frN.$('#fCov')));
  await pg.click('[data-x="home"]'); await pg.click('[data-go="new"]'); await pg.click('[data-go="old"]');
  for (const d of '99999999') await pg.click('[data-d="' + d + '"]');
  await pg.click('[data-x="go"]'); await pg.waitForTimeout(600);
  ok('documento desconocido: avisa y ofrece cargar datos', /No te encontramos como paciente/.test(await txt()) && !!(await pg.$('[data-go="newdni"]')));
  await pg.click('[data-go="newdni"]'); await pg.waitForTimeout(700);
  ok('cargar datos conserva el documento', /dni=99999999/.test(await pg.evaluate(() => (document.querySelector('.bk iframe') || {}).src || '')));
  await pg.click('[data-x="home"]'); await pg.click('[data-go="new"]'); await pg.click('[data-go="old"]');
  ok('ya soy paciente pide el documento', !!(await pg.$('#dniBox')) && /Sacar un turno/.test(await txt()));
  for (const d of '27123456') await pg.click('[data-d="' + d + '"]');
  await pg.click('[data-x="go"]'); await pg.waitForTimeout(900);
  const src2 = await pg.evaluate(() => (document.querySelector('.bk iframe') || {}).src || ''); ok('el paciente conocido llega con sus datos', /m=old/.test(src2) && /first=Rodrigo/.test(src2) && /dni=27123456/.test(src2), src2);
  const fr2 = pg.frames().find(f => /m=old/.test(f.url())); await fr2.waitForSelector('[data-a="type"]', { timeout: 4000 }).catch(() => { /* nada */ });
  ok('saluda por el nombre y no pide los datos', /Hola, Rodrigo/.test(await fr2.evaluate(() => document.body.innerText)) && !(await fr2.$('#fFirst')) && !(await fr2.$('#fDni')));
  ok('no pide teléfono ni casillas: va directo al motivo', !(await fr2.$('#fPhone')) && !(await fr2.$('#fOk')));
  ok('después pregunta el motivo (primer filtro)', /Hola, Rodrigo\. ¿Por qué querés venir\?/.test(await fr2.evaluate(() => document.body.innerText)) && !/¿Con quién/.test(await fr2.evaluate(() => document.body.innerText)));
  await fr2.click('[data-a="type"][data-k="consulta"]');
  const lst = await fr2.evaluate(() => [...document.querySelectorAll('[data-a="pro"]')].map(x => x.getAttribute('data-id')).join(','));
  ok('después el profesional, solo los que atienden ese motivo', /¿Con quién querés atenderte\?/.test(await fr2.evaluate(() => document.body.innerText)) && lst === 'any,p1,p3', lst);
  await fr2.click('[data-a="pro"][data-id="p1"]'); await fr2.click('.day'); await fr2.click('.time');
  await fr2.click('[data-a="to"][data-s="4"]');
  ok('con los datos ya cargados va directo a revisar el turno', /Revisá tu turno/.test(await fr2.evaluate(() => document.body.innerText)) && /Rodrigo Bobadilla/.test(await fr2.evaluate(() => document.body.innerText)));
  await fr2.click('[data-a="send"]'); await fr2.waitForSelector('[data-a="kdone"]', { timeout: 4000 });
  const dn = await fr2.evaluate(() => document.body.innerText);
  ok('al terminar no manda a WhatsApp ni a ningún otro lado', !(await fr2.$('a[href*="wa.me"]')) && !/WhatsApp/.test(dn), dn);
  ok('con seña: muestra el monto y el alias para pagarla', /8\.000/.test(dn) && /CLINICA\.PAGOS/.test(dn), dn);
  ok('ofrece seguir desde el celular con un QR', !!(await fr2.$('.kqr svg')));
  ok('el pedido se manda sin teléfono y marcado como del tótem', reqs.length === 1 && (reqs[0].p_req || {}).kiosk === '1' && !(reqs[0].p_req || {}).phone, JSON.stringify(reqs));
  await fr2.click('[data-a="kdone"]'); await pg.waitForTimeout(400);
  ok('«Listo, terminé» vuelve al inicio', (await pg.$$('.choice')).length === 3);
  await pg.evaluate(() => window.postMessage({ ov: 'turnoIdle' }, location.origin)); await pg.waitForTimeout(300);
  ok('si no hay actividad vuelve al inicio', (await pg.$$('.choice')).length === 3);
  /* modo quiosco: pantalla completa y salida con PIN */
  ok('quiosco: hay un botón «Pantalla completa»', !!(await pg.$('#kfs')));
  await pg.evaluate(() => { window.__fs = false; window.__exits = 0; Object.defineProperty(document, 'fullscreenElement', { get: () => (window.__fs ? document.documentElement : null), configurable: true }); document.documentElement.requestFullscreen = () => { window.__fs = true; document.dispatchEvent(new Event('fullscreenchange')); return Promise.resolve(); }; document.exitFullscreen = () => { window.__fs = false; window.__exits++; document.dispatchEvent(new Event('fullscreenchange')); return Promise.resolve(); }; });
  await pg.click('#kfs'); await pg.waitForTimeout(500);
  ok('quiosco: al activarlo entra en pantalla completa y lo recuerda', await pg.evaluate(() => localStorage.getItem('odontovoz.salaKiosk') === '1' && window.__fs === true));  for (let i = 0; i < 5; i++) await pg.mouse.click(20, 780);
  await pg.waitForTimeout(300);
  ok('quiosco: 5 toques en la esquina de abajo a la izquierda piden el PIN, en un campo que no es de contraseña (no se autocompleta)', !!(await pg.$('#kpin')) && (await pg.getAttribute('#kpin', 'type')) === 'text' && (await pg.getAttribute('#kpin', 'autocomplete')) === 'off');
  await pg.fill('#kpin', '0000'); await pg.click('#kok'); await pg.waitForTimeout(200);
  ok('quiosco: con un PIN malo no sale', /PIN incorrecto/.test(await pg.evaluate(() => document.getElementById('kerr').textContent)) && await pg.evaluate(() => localStorage.getItem('odontovoz.salaKiosk') === '1'));
  await pg.fill('#kpin', '1234'); await pg.click('#kok'); await pg.waitForTimeout(400);
  ok('quiosco: con el PIN bueno sale de pantalla completa y se destraba', await pg.evaluate(() => localStorage.getItem('odontovoz.salaKiosk') === '0' && window.__fs === false && window.__exits === 1) && !(await pg.$('#klock')));
  ok('sin errores de JS', !errs.length, errs.join('|'));
  /* sin turnero online: el tótem queda como siempre */
  const pg2 = await (await b.newContext({ viewport: { width: 1024, height: 768 } })).newPage();
  await pg2.route('**/*', r => { const u = r.request().url(); if (u.startsWith(base)) return r.continue(); const m = /\/rpc\/([a-z_]+)/.exec(u); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(m && m[1] === 'ov_sala_dev_info' ? { ok: true, kind: 'totem', cfg: { t: 'X' } } : { ok: true }) }); });
  await pg2.goto(base + 'sala.html?t=Ttok2'); await pg2.waitForTimeout(500);
  ok('sin turnero online va directo al documento', !!(await pg2.$('#dniBox')) && !(await pg2.$('.choice')));
  R.forEach(([n, c, d]) => console.log((c ? 'OK  ' : 'MAL ') + n + (c ? '' : ' → ' + d))); await b.close(); srv.close(); process.exit(R.some(x => !x[1]) ? 1 : 0);
})();
