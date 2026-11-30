/* Prueba del acceso «Ingresar» desde la web: 1) todas las páginas del sitio tienen el botón Ingresar (/app/?entrar=1) arriba y en el menú;
   2) la app, abierta con ?entrar=1, muestra la pantalla para entrar con usuario y limpia el enlace; sin eso, no la muestra.
   Uso: node tests/ui/entrar.js    Necesita: npm i --no-save playwright */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const pages = fs.readdirSync(path.join(ROOT, 'sitio')).flatMap(f => { const p = path.join(ROOT, 'sitio', f); if (f.endsWith('.html') && !['baja.html', 'turnos.html', 'mudanza.html', 'terminos.html'].includes(f)) return [p]; if (fs.statSync(p).isDirectory() && fs.existsSync(path.join(p, 'index.html'))) return [path.join(p, 'index.html')]; return []; }).filter(p => /Probar gratis/.test(fs.readFileSync(p, 'utf8')));
const sin = pages.filter(p => { const h = fs.readFileSync(p, 'utf8'); return !/class="btn line topin" href="\/app\/\?entrar=1">Ingresar</.test(h) || !/side-in" href="\/app\/\?entrar=1"/.test(h); }).map(p => path.relative(ROOT, p));
ok('todas las páginas del sitio (' + pages.length + ') tienen «Ingresar» arriba y en el menú', pages.length >= 9 && sin.length === 0, sin.join(', '));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  const abrir = async q => { const pg = await b.newPage({ viewport: { width: 1280, height: 800 } }); await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort())); await pg.goto('file://' + path.join(ROOT, 'index.html') + q); await pg.waitForTimeout(2600); const r = await pg.evaluate(() => ({ login: !!document.getElementById('loginWrap') && document.getElementById('loginWrap').getClientRects().length > 0, search: location.search })); await pg.close(); return r; };
  const con = await abrir('?entrar=1'), sin2 = await abrir('');
  ok('la app abierta con ?entrar=1 muestra la pantalla de ingreso', con.login, JSON.stringify(con)); ok('y limpia el enlace', con.search === '', con.search);
  ok('sin ?entrar la app no muestra el ingreso de entrada', !sin2.login, JSON.stringify(sin2));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  console.log(mal ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal ? 1 : 0);
})();
