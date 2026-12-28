/* 1.153: en el tótem, al confirmar que llegó, sale sola la ficha FORN del paciente. Datos inventados. Uso: node tests/ui/sala-ficha.js   (SHOT=carpeta para capturas) */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), SHOT = process.env.SHOT || '';
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
const FICHA = { last: 'Inventado', first: 'Uno', addr: 'Calle Falsa 123', loc: 'Pueblo Prueba', tel: '2991234567', dni: '30111222', birth: '1990-03-15', age: 30, cov: 'OSPE', afil: '12345678901', odon: 'Dra. Prueba', mat: '999', lugar: 'Calle 1, Ciudad Prueba' };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  async function totem(cfg, items, vp, fichaRes) {
    const calls = [], pg = await (await b.newContext({ viewport: vp || { width: 1024, height: 768 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
    await pg.addInitScript(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
    await pg.route('**/*', r => {
      const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (!m) return r.abort();
      const fn = m[1]; calls.push(fn);
      const res = fn === 'ov_sala_dev_info' ? { ok: true, kind: 'totem', name: 'Entrada', cfg }
        : fn === 'ov_sala_find' ? { ok: true, items, acc: '1' } : fn === 'ov_sala_arrive' ? { ok: true } : fn === 'ov_sala_ficha' ? (fichaRes || { ok: true, v: FICHA }) : {};
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(res) });
    });
    await pg.goto('file://' + path.join(ROOT, 'sitio', 'sala.html') + '?t=Ttok1'); await pg.waitForTimeout(600);
    return { pg, calls };
  }
  const dni = async pg => { for (const n of '30111222') await pg.click('button[data-d="' + n + '"]'); await pg.click('button[data-x="go"]'); await pg.waitForTimeout(400); };
  const item = st => [{ k: 'a1', first: 'Uno', ini: 'I.', start: 600, pro: 'Dra. Prueba', st }];
  const textos = pg => pg.$$eval('#ficha svg text', l => l.map(e => ({ t: e.textContent, x: +e.getAttribute('x'), y: +e.getAttribute('y') })));
  const printed = pg => pg.evaluate(() => window.__printed);
  const screen = pg => pg.$eval('#app', e => e.textContent);
  /* dónde tiene que caer cada dato: posición sobre el cartón → hoja (la ficha al medio de la bandeja, impresora en A4) */
  const A4 = (x, y) => [108 + x * 0.944, 36 + y * 0.944], CARD = (x, y) => [x * 0.944, y * 0.944];
  const at = (txt, s, p) => txt.some(e => e.t === s && Math.abs(e.x - p[0]) < 0.02 && Math.abs(e.y - p[1]) < 0.02);

  /* no hay botón aparte: solo «Ya tengo un turno» → documento → «Confirmar que llegué» */
  let t = await totem({ t: 'Consultorio Prueba' }, item('pendiente'));
  ok(!(await t.pg.$('[data-go="print"]')) && !!(await t.pg.$('#dniBox')), 'no hay botón aparte para imprimir la ficha');
  await dni(t.pg);
  ok(!(await t.pg.$('[data-prn]')) && !!(await t.pg.$('[data-arr="a1"]')), 'con turno hay un solo botón: «Confirmar que llegué»');
  if (SHOT) await t.pg.screenshot({ path: path.join(SHOT, 'ficha-turno.png') });
  await t.pg.click('[data-arr="a1"]'); await t.pg.waitForTimeout(900);
  ok(t.calls.indexOf('ov_sala_arrive') >= 0 && t.calls.indexOf('ov_sala_arrive') < t.calls.indexOf('ov_sala_ficha'), 'avisa que llegó y enseguida pide la ficha', t.calls);
  ok(await printed(t.pg) === 1, 'la ficha sale sola, una vez');
  ok(/Ya estás en sala de espera/.test(await screen(t.pg)) && /Retirá tu ficha/.test(await screen(t.pg)), 'la pantalla dice que está en sala de espera', await screen(t.pg));
  ok(!/Calle Falsa|2991234567/.test(await screen(t.pg)), 'en la pantalla no se muestran los datos');
  if (SHOT) await t.pg.screenshot({ path: path.join(SHOT, 'ficha-sale.png') });
  let txt = await textos(t.pg);
  ok(at(txt, 'INVENTADO, UNO', A4(59.5, 32.2)) && at(txt, 'CALLE FALSA 123', A4(25, 37.4)) && at(txt, 'PUEBLO PRUEBA', A4(122, 37.4)) && at(txt, '30111222', A4(22, 43.6)) && at(txt, '2991234567', A4(171.5, 37.3)) && at(txt, 'OSPE', A4(149, 44)) && at(txt, 'DRA. PRUEBA', A4(141, 52.9)) && at(txt, 'CIUDAD PRUEBA', A4(160, 67.6)), 'cada dato va a su lugar de la ficha', txt.slice(0, 12));
  ok(at(txt, '15', A4(94.8, 44)) && at(txt, '03', A4(100.7, 44)) && at(txt, '90', A4(106.4, 44)) && txt.filter(e => Math.abs(e.y - A4(0, 30.5)[1]) < 0.02).map(e => e.t).join('') === '12345678901' && at(txt, '1', A4(134.1 + 14 * 4.055 + 4.055 / 2, 30.5)), 'nacimiento y número de afiliado en sus casilleros (el afiliado, desde la derecha)');
  const antes = t.calls.filter(c => c === 'ov_sala_ficha').length;
  await t.pg.click('[data-again]'); await t.pg.waitForTimeout(200);
  ok(await printed(t.pg) === 2 && t.calls.filter(c => c === 'ov_sala_ficha').length === antes, '«¿No salió?» vuelve a mandar la misma hoja');
  const pdf = (await t.pg.pdf({ preferCSSPageSize: true })).toString('latin1');
  ok((pdf.match(/\/Type\s*\/Page[^s]/g) || []).length === 1 && /\/MediaBox\s*\[\s*0 0 59[45]/.test(pdf), 'sale en una sola hoja A4 vertical', pdf.match(/\/MediaBox[^\]]*\]/));
  /* 1.166.1: Firefox sin preguntar no respeta «horizontal»: la hoja va vertical y el dibujo ya girado (lo que va a la derecha de la ficha, hacia arriba de la hoja) */
  ok(await t.pg.$eval('#ficha svg > g', g => { const s = g.ownerSVGElement; const m = g.transform.baseVal.consolidate().matrix, p = (x, y) => [Math.round(m.a * x + m.c * y + m.e), Math.round(m.b * x + m.d * y + m.f)]; return s.getAttribute('viewBox') === '0 0 210 200' && String(p(128, 77)) === '77,169'; }).catch(() => false), 'los datos van girados sobre la hoja vertical');
  await t.pg.click('[data-x="home"]'); await t.pg.waitForTimeout(300);
  ok(await t.pg.$eval('#ficha', e => e.innerHTML === ''), 'al volver al inicio no queda nada del paciente');

  /* apagado en los ajustes: solo avisa la llegada */
  t = await totem({ t: 'Consultorio Prueba', pf: false }, item('pendiente'));
  await dni(t.pg); await t.pg.click('[data-arr="a1"]'); await t.pg.waitForTimeout(600);
  ok(t.calls.indexOf('ov_sala_ficha') < 0 && await printed(t.pg) === 0 && /Ya estás en sala de espera/.test(await screen(t.pg)), 'apagado: queda en sala de espera y no imprime');

  /* con turnero online: dos opciones; impresora con el papel del tamaño de la ficha y ajuste fino */
  t = await totem({ t: 'Consultorio Prueba', bk: 'abc123', px: 2, py: -1, pz: 'card' }, item('pendiente'), { width: 800, height: 1280 });
  ok((await t.pg.$$('.choice')).length === 2, 'con turnero online quedan las dos opciones de siempre');
  if (SHOT) await t.pg.screenshot({ path: path.join(SHOT, 'ficha-opciones.png') });
  await t.pg.click('[data-go="arrive"]'); await dni(t.pg); await t.pg.click('[data-arr="a1"]'); await t.pg.waitForTimeout(900);
  txt = await textos(t.pg);
  ok(await printed(t.pg) === 1 && at(txt, 'INVENTADO, UNO', [CARD(59.5, 32.2)[0] + 2, CARD(59.5, 32.2)[1] - 1]), 'papel 20×14 y ajuste en milímetros', txt.slice(0, 3));
  const pdf2 = (await t.pg.pdf({ preferCSSPageSize: true })).toString('latin1');
  ok((pdf2.match(/\/Type\s*\/Page[^s]/g) || []).length === 1 && /\/MediaBox\s*\[\s*0 0 56[67]/.test(pdf2), 'la hoja mide 20 × 14', pdf2.match(/\/MediaBox[^\]]*\]/));

  /* 1.166.2: ya figuraba en la sala (lo marcaron en recepción): la ficha sale sola, y una sola vez por tótem */
  t = await totem({ t: 'Consultorio Prueba' }, item('llego'));
  await dni(t.pg); await t.pg.waitForTimeout(600);
  ok(await printed(t.pg) === 1 && t.calls.indexOf('ov_sala_arrive') < 0 && /Retirá tu ficha/.test(await screen(t.pg)), 'ya marcada en recepción: la imprime sola, sin volver a avisar', await screen(t.pg));
  await t.pg.click('[data-x="home"]'); await t.pg.waitForTimeout(300); await dni(t.pg);
  ok(/Ya estás en sala de espera/.test(await screen(t.pg)) && await printed(t.pg) === 1 && !!(await t.pg.$('[data-prn="a1"]')), 'si vuelve a poner el documento no gasta otro cartón: ofrece «No tengo mi ficha»', await screen(t.pg));
  await t.pg.click('[data-prn="a1"]'); await t.pg.waitForTimeout(900);
  ok(await printed(t.pg) === 2, 'y si la pide, la imprime');

  /* si la ficha no se puede armar, la llegada igual queda */
  t = await totem({ t: 'Consultorio Prueba' }, item('pendiente'), undefined, { ok: false, msg: 'Todavía no están tus datos. Pedí la ficha en recepción.' });
  await dni(t.pg); await t.pg.click('[data-arr="a1"]'); await t.pg.waitForTimeout(700);
  ok(/Ya estás en sala de espera/.test(await screen(t.pg)) && /Pedí la ficha en recepción/.test(await screen(t.pg)) && await printed(t.pg) === 0, 'sin datos: queda en sala y avisa que la pida');

  /* las posiciones del tótem y de la app son las mismas */
  const a = fs.readFileSync(path.join(ROOT, 'src', 'app192.js'), 'utf8'), web = fs.readFileSync(path.join(ROOT, 'sitio', 'sala.html'), 'utf8');
  const obj = (s, n) => JSON.stringify(eval('(' + s.match(new RegExp('const ' + n + ' = (\\{[\\s\\S]*?\\});\\n'))[1] + ')'));
  ok(obj(a, 'F') === obj(web, 'FRN_F') && obj(a, 'BOX') === obj(web, 'FRN_BOX') && obj(a, 'PAGE') === obj(web, 'FRN_PAGE'), 'mismas posiciones que la impresión desde la app');
  ok(!errs.length, 'sin errores', errs.slice(0, 4));
  await b.close(); process.exit(bad ? 1 : 0);
})();
