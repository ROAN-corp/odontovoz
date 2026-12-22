/* 1.150: el paciente imprime su ficha FORN desde el tótem. Datos inventados. Uso: node tests/ui/sala-ficha.js   (SHOT=carpeta para capturas) */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), SHOT = process.env.SHOT || '';
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
const FICHA = { last: 'Inventado', first: 'Uno', addr: 'Calle Falsa 123', loc: 'Pueblo Prueba', tel: '2991234567', dni: '30111222', birth: '1990-03-15', age: 30, cov: 'OSPE', afil: '12345678901', odon: 'Dra. Prueba', mat: '999', lugar: 'Calle 1, Ciudad Prueba' };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  async function totem(cfg, items, vp) {
    const calls = [], pg = await (await b.newContext({ viewport: vp || { width: 1024, height: 768 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
    await pg.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
    await pg.route('**/*', r => {
      const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (!m) return r.abort();
      const fn = m[1]; calls.push(fn);
      const res = fn === 'ov_sala_dev_info' ? { ok: true, kind: 'totem', name: 'Entrada', cfg }
        : fn === 'ov_sala_find' ? { ok: true, items, acc: '1' } : fn === 'ov_sala_arrive' ? { ok: true } : fn === 'ov_sala_ficha' ? { ok: true, v: FICHA } : {};
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(res) });
    });
    await pg.goto('file://' + path.join(ROOT, 'sitio', 'sala.html') + '?t=Ttok1'); await pg.waitForTimeout(600);
    return { pg, calls };
  }
  const dni = async pg => { for (const n of '30111222') await pg.click('button[data-d="' + n + '"]'); await pg.click('button[data-x="go"]'); await pg.waitForTimeout(400); };
  const item = st => [{ k: 'a1', first: 'Uno', ini: 'I.', start: 600, pro: 'Dra. Prueba', st }];

  /* sin tocar ningún ajuste el botón está; apagado, el tótem queda como antes */
  let t = await totem({ t: 'Consultorio Prueba' }, item('pendiente'));
  ok(!!(await t.pg.$('[data-go="print"]')), 'sin tocar ajustes aparece el botón de la ficha');
  t = await totem({ t: 'Consultorio Prueba', pf: false }, item('pendiente'));
  ok(!(await t.pg.$('[data-go="print"]')), 'apagado en los ajustes no aparece el botón de la ficha'); await dni(t.pg);
  ok(!(await t.pg.$('[data-prn]')) && !!(await t.pg.$('[data-arr]')), 'y la llegada sigue igual');

  /* activado, sin turnero online: botón debajo del teclado */
  t = await totem({ t: 'Consultorio Prueba', pf: true }, item('pendiente'));
  ok(!!(await t.pg.$('[data-go="print"]')), 'activado: aparece «Imprimir mi ficha de hoy»');
  if (SHOT) await t.pg.screenshot({ path: path.join(SHOT, 'ficha-inicio.png') });
  await t.pg.click('[data-go="print"]'); await dni(t.pg);
  if (SHOT) await t.pg.screenshot({ path: path.join(SHOT, 'ficha-turno.png') });
  await t.pg.click('[data-prn="a1"]'); await t.pg.waitForTimeout(900);
  ok(t.calls.indexOf('ov_sala_arrive') >= 0 && t.calls.indexOf('ov_sala_arrive') < t.calls.indexOf('ov_sala_ficha'), 'primero avisa que llegó y después pide la ficha', t.calls);
  ok(await t.pg.evaluate(() => window.__printed) === 1, 'manda a imprimir una vez');
  const txt = await t.pg.$$eval('#ficha svg text', l => l.map(e => ({ t: e.textContent, x: +e.getAttribute('x'), y: +e.getAttribute('y') })));
  const has = (s, x, y) => txt.some(e => e.t === s && Math.abs(e.x - x) < .1 && Math.abs(e.y - y) < .1);
  ok(has('INVENTADO, UNO', 91, 44.6) && has('Calle Falsa 123', 34, 52.8) && has('30111222', 31, 61.4) && has('CIUDAD PRUEBA', 239, 98.6) && has('OSPE', 221, 61.4), 'los datos van en los lugares de la ficha', txt.slice(0, 8));
  ok(has('15', 141, 61.4) && has('03', 149.4, 61.4) && has('90', 157.5, 61.4) && txt.filter(e => e.y === 43.8).map(e => e.t).join('') === '12345678901', 'nacimiento y número de afiliado en casilleros');
  ok(!(await t.pg.$eval('#app', e => /Calle Falsa|2991234567/.test(e.textContent))), 'en la pantalla no se muestran los datos');
  if (SHOT) { await t.pg.screenshot({ path: path.join(SHOT, 'ficha-sale.png') }); await t.pg.emulateMedia({ media: 'print' }); await t.pg.setViewportSize({ width: 1123, height: 794 }); await t.pg.screenshot({ path: path.join(SHOT, 'ficha-hoja.png') }); await t.pg.emulateMedia({ media: 'screen' }); }
  const pdf = await t.pg.pdf({ preferCSSPageSize: true });
  ok((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length === 1, 'sale en una sola hoja');
  await t.pg.click('[data-x="home"]'); await t.pg.waitForTimeout(300);
  ok(await t.pg.$eval('#ficha', e => e.innerHTML === ''), 'al volver al inicio no queda nada del paciente');

  /* con turnero online, pantalla parada: tercer botón en el inicio; y botón después de avisar la llegada */
  t = await totem({ t: 'Consultorio Prueba', pf: true, bk: 'abc123', px: 2, py: -1 }, item('pendiente'), { width: 800, height: 1280 });
  ok(!!(await t.pg.$('.choice[data-go="print"]')), 'con turnero online es una tercera opción');
  if (SHOT) await t.pg.screenshot({ path: path.join(SHOT, 'ficha-opciones.png') });
  await t.pg.click('[data-go="arrive"]'); await dni(t.pg); await t.pg.click('[data-arr="a1"]'); await t.pg.waitForTimeout(400);
  ok(!!(await t.pg.$('[data-prn="a1"]')), 'después de avisar que llegó también puede imprimirla');
  await t.pg.click('[data-prn="a1"]'); await t.pg.waitForTimeout(900);
  ok(await t.pg.$$eval('#ficha svg text', l => l.some(e => e.getAttribute('x') === '93.00' && e.getAttribute('y') === '43.60')), 'usa el ajuste fino en milímetros del consultorio');

  /* las posiciones del tótem y de la app son las mismas */
  const app = fs.readFileSync(path.join(ROOT, 'src', 'app192.js'), 'utf8'), web = fs.readFileSync(path.join(ROOT, 'sitio', 'sala.html'), 'utf8');
  const obj = (s, n) => JSON.stringify(eval('(' + s.match(new RegExp('const ' + n + ' = (\\{[\\s\\S]*?\\});\\n'))[1] + ')'));
  ok(obj(app, 'F') === obj(web, 'FRN_F') && obj(app, 'BOX') === obj(web, 'FRN_BOX'), 'mismas posiciones que la impresión desde la app');
  ok(!errs.length, 'sin errores', errs.slice(0, 4));
  await b.close(); process.exit(bad ? 1 : 0);
})();
