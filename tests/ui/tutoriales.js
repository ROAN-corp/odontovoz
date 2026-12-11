/* Videos tutoriales por categorías (app) y página de tutoriales (web). Uso: NODE_PATH=$(npm root -g) node tests/ui/tutoriales.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
let mal = 0; const ok = (c, m, d) => { if (!c) { mal++; console.log('MAL  ' + m + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); } };
const R = path.resolve(__dirname, '../..');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1000, height: 900 } });
  pg.on('pageerror', e => { mal++; console.log('JS: ' + e.message); });
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + R + '/index.html'); await pg.waitForTimeout(2200);
  await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); App.acts.tutVid(); }); await pg.waitForTimeout(500);
  const r = await pg.evaluate(() => ({ cats: [...document.querySelectorAll('.modal .tv-cats button')].map(x => x.textContent), items: document.querySelectorAll('.modal .tv-it').length, src: (document.querySelector('.modal video') || {}).src }));
  ok(r.cats.length >= 5 && r.items >= 3, 'la app muestra categorías y lista de videos', r); ok(/tut-configurar\.mp4|instalar/.test(r.src || ''), 'abre un video', r.src);
  await pg.evaluate(() => document.querySelectorAll('.modal .tv-cats button')[2].click()); await pg.waitForTimeout(300);
  const r2 = await pg.evaluate(() => ({ pressed: document.querySelector('.modal .tv-cats [aria-pressed=true]').textContent, src: document.querySelector('.modal video').src })); ok(r2.pressed !== r.cats[0], 'cambia de categoría', r2);
  const todos = await pg.evaluate(() => [].concat.apply([], App.tutCats.map(c => c.items.map(i => i.file || 'tut-' + i.id))));
  todos.forEach(f => ok(fs.existsSync(R + '/sitio/video/' + f + '.mp4'), 'existe el video ' + f));
  const web = fs.readFileSync(R + '/sitio/tutoriales/index.html', 'utf8'); todos.forEach(f => ok(web.indexOf('/video/' + f + '.mp4') > 0, 'la web lista ' + f));
  ok(/id="cat-primeros"/.test(web) && /class="tut-cats"/.test(web), 'la web tiene categorías');
  const idx = fs.readFileSync(R + '/sitio/index.html', 'utf8'); ok(/Federación Odontológica de Río Negro/.test(idx) && fs.existsSync(R + '/sitio/img/forn.jpg'), 'la web nombra a la Federación y tiene el logo');
  await b.close(); console.log(mal ? mal + ' fallas' : 'todo bien');
})();
