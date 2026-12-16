/* Página de televisor para navegadores viejos (sitio/tv): sintaxis ES5 y que muestre llamados y espera.   Uso: node tests/ui/tv-viejo.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  /* sintaxis: nada de const/let/flechas/plantillas/async (un televisor viejo no los entiende) */
  ['index.html', 'sala.html'].forEach(f => {
    const h = fs.readFileSync(path.join(ROOT, 'sitio', 'tv', f), 'utf8'), js = (/<script>([\s\S]*?)<\/script>/.exec(h) || [])[1] || '';
    let mal = '';
    try { const ac = require('acorn'); ac.parse(js, { ecmaVersion: 5 }); } catch (e) { mal = e.code === 'MODULE_NOT_FOUND' ? (/\b(const|let)\s|=>|`|\basync\b|\.padStart\(|\bPromise\b|\bfetch\(/.test(js) ? 'sintaxis moderna' : '') : e.message; }
    ok('tv/' + f + ' usa solo JavaScript viejo (ES5)', !mal, mal);
  });
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  let kind = 'tv';
  await pg.route('**/*', r => {
    const u = r.request().url(); if (u.startsWith('file:')) return r.continue();
    const json = o => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (u.includes('ov_sala_resolve')) return json('tok123');
    if (u.includes('ov_sala_dev_info')) return json({ ok: true, kind, cfg: { t: 'Consultorio Test' } });
    if (u.includes('ov_sala_tv')) return json({ ok: true, cfg: { t: 'Consultorio Test', v: false }, calls: [{ at: Date.now(), first: 'María', ini: 'P.', room: 'Consultorio 2' }], wait: [{ first: 'Juan', ini: 'G.', room: 'Consultorio 1', arr: '10:15' }] });
    return r.abort(); });
  await pg.goto('file://' + path.join(ROOT, 'sitio', 'tv', 'index.html')); await pg.fill('#c', 'abc2345'); await pg.click('button'); await pg.waitForTimeout(1500);
  ok('un televisor moderno va a la pantalla linda (sala.html)', /\/sala\.html\?t=tok123/.test(pg.url()) && !/tv\/sala/.test(pg.url()), pg.url());
  await pg.goto('file://' + path.join(ROOT, 'sitio', 'tv', 'index.html') + '?v=viejo'); await pg.fill('#c', 'abc2345'); await pg.click('button'); await pg.waitForTimeout(2500);
  const t = await pg.evaluate(() => document.body.innerText);
  ok('escribir el código lleva a la pantalla del televisor', /tv\/sala\.html\?t=tok123/.test(pg.url()), pg.url());
  ok('muestra el llamado y la lista de espera', /María P\./.test(t) && /Consultorio 2/.test(t) && /Juan G\./.test(t) && /Consultorio Test/.test(t), t.replace(/\s+/g, ' ').slice(0, 200));
  kind = 'totem'; await pg.goto('file://' + path.join(ROOT, 'sitio', 'tv', 'sala.html') + '?t=tok123'); await pg.waitForTimeout(1200);
  ok('si el equipo es un tótem, lo manda a la pantalla completa', /\/sala\.html\?t=tok123/.test(pg.url()) && !/tv\/sala/.test(pg.url()), pg.url());
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
