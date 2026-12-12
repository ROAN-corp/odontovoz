/* Prueba de la aplicación OdontoLAB (sitio/lab/) en la cuenta de muestra: todas las pantallas y los flujos principales.
   Uso: node tests/ui/lab-app.js */
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..', 'sitio'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://localhost:' + srv.address().port, SHOT = process.env.SHOTS || '';
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
  const txt = () => pg.evaluate(() => document.getElementById('main').innerText);
  const go = async s => { await pg.evaluate(s2 => { location.hash = '#/' + s2; }, s); await pg.waitForTimeout(150); };
  await pg.goto(base + '/lab/?demo=1'); await pg.waitForTimeout(700);
  ok('abre la cuenta de muestra con menú lateral', await pg.$('#side') && /Laboratorio Dental Patagonia/.test(await pg.evaluate(() => document.getElementById('side').innerText)));
  const secs = { inicio: /Para hoy y atrasados/, trabajos: /Nuevas/, entregas: /Atrasadas|Hoy/, clientes: /Dra\. Laura Pérez/, cobros: /por cobrar/, stock: /Mi stock|insumos/, precios: /Corona de zirconio/, equipo: /Pedro Giménez/, numeros: /Mejores clientes/, cotiz: /Prótesis total/, perfil: /Datos del laboratorio/ };
  for (const k of Object.keys(secs)) { await go(k); const t = await txt(); ok('pantalla «' + k + '» se muestra', secs[k].test(t), t.slice(0, 120)); if (SHOT) await pg.screenshot({ path: path.join(SHOT, 'lab-' + k + '.png'), fullPage: true }); }
  /* nuevo trabajo propio */
  await go('trabajos'); await pg.click('[data-go=njob]'); await pg.fill('#nj_kind', 'Corona de zirconio'); await pg.selectOption('#nj_c', 'c1'); await pg.fill('#nj_teeth', '14'); await pg.click('[data-go=njobGo]'); await pg.waitForTimeout(300);
  ok('crea un trabajo para un cliente propio y abre el detalle', /Corona de zirconio/.test(await txt()) && /P3/.test(await txt()), (await txt()).slice(0, 100));
  /* insumo usado */
  const antes = await pg.evaluate(() => LB.data.stock.filter(s => s.id === 's5')[0].qty);
  await pg.selectOption('#mi', 's5'); await pg.fill('#mq', '0.5'); await pg.click('[data-go=matadd]'); await pg.waitForTimeout(200);
  ok('al cargar un insumo al trabajo se descuenta del stock', await pg.evaluate(() => LB.data.stock.filter(s => s.id === 's5')[0].qty) === antes - 0.5 && /Acrílico autocurable/.test(await txt()));
  /* avanzar de estado */
  await pg.click('[data-go=st][data-st=proceso]'); await pg.waitForTimeout(150);
  ok('avanza el estado del trabajo propio', /En proceso/.test(await txt()));
  await pg.click('[data-go=st][data-st=listo]'); await pg.click('[data-go=st][data-st=entregado]'); await pg.waitForTimeout(150);
  /* cobro y saldo */
  const sal0 = await pg.evaluate(() => LB.balance('c:c1'));
  await go('clientes/c%3Ac1'); await pg.waitForTimeout(150); ok('el cliente tiene saldo por lo entregado', sal0 === 104000 && /Cuenta corriente/.test(await txt()), sal0);
  await pg.click('[data-go=npay]'); await pg.fill('#pa_m', '10000'); await pg.click('[data-go=npayGo]'); await pg.waitForTimeout(200);
  ok('registrar un cobro baja el saldo', await pg.evaluate(() => LB.balance('c:c1')) === sal0 - 10000);
  /* orden de OdontoVoz */
  await go('trabajos/o1'); await pg.click('[data-go=st][data-st=recibido]'); await pg.waitForTimeout(250);
  ok('recibe una orden de OdontoVoz', /Recibida/.test(await txt()) && (await pg.evaluate(() => LB.job('o1').status)) === 'recibido');
  /* stock, equipo, precios */
  await go('stock'); await pg.click('[data-go=nitem]'); await pg.fill('#it_n', 'Fresa especial'); await pg.fill('#it_q', '2'); await pg.fill('#it_min', '5'); await pg.click('[data-go=nitemGo]'); await pg.waitForTimeout(200);
  ok('agrega un insumo y lo marca bajo el mínimo', /Fresa especial/.test(await txt()) && await pg.evaluate(() => LB.badges().stock) >= 2);
  await go('equipo'); await pg.click('[data-go=ntech]'); await pg.fill('#te_n', 'Ana Técnica'); await pg.click('[data-go=ntechGo]'); await pg.waitForTimeout(150); ok('agrega un técnico', /Ana Técnica/.test(await txt()));
  await go('precios'); await pg.click('[data-go=pup]'); await pg.fill('#pr_pc', '10'); await pg.click('[data-go=pupGo]'); await pg.waitForTimeout(250); ok('aumenta la lista de precios un 10 %', /88\.000/.test(await txt()), (await txt()).slice(0, 200));
  /* celular */
  await pg.setViewportSize({ width: 390, height: 800 }); await go('inicio'); await pg.waitForTimeout(200);
  ok('en el celular hay barra de pestañas abajo y no hay scroll horizontal', await pg.evaluate(() => getComputedStyle(document.getElementById('tabbar')).display !== 'none' && document.documentElement.scrollWidth <= innerWidth + 1));
  await pg.click('#tabbar [data-go=more]'); await pg.waitForTimeout(100); ok('«Más» abre el resto de las secciones', /Cobranzas/.test(await pg.evaluate(() => document.getElementById('more').innerText)));
  if (SHOT) { await pg.click('#more [data-sec=clientes]'); await pg.setViewportSize({ width: 390, height: 800 }); await go('trabajos'); await pg.screenshot({ path: path.join(SHOT, 'lab-cel-trabajos.png') }); await go('inicio'); await pg.screenshot({ path: path.join(SHOT, 'lab-cel-inicio.png'), fullPage: true }); }
  await b.close(); srv.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
