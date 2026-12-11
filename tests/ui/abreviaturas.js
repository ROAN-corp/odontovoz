/* Abreviaturas de la evolución («op. pd 24(md)») y botón «✕ Sacar» en ¿Quién cobra?. Uso: NODE_PATH=$(npm root -g) node tests/ui/abreviaturas.js */
const path = require('path'), { chromium } = require('playwright');
let mal = 0; const ok = (c, m, d) => { if (!c) { mal++; console.log('MAL  ' + m + (d ? ' → ' + JSON.stringify(d) : '')); } };
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1000, height: 900 } });
  pg.on('pageerror', e => { mal++; console.log('JS: ' + e.message); });
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.resolve(__dirname, '../../index.html')); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); App.CFG.demo = false; });
  const CASOS = [['op. pd 24(md)', ['Obturación compuesta (2 caras) · pieza 24 · distal + mesial']], ['Op pd 24(mod)', ['Obturación compleja (3 caras) · pieza 24 · distal + mesial + oclusal']],
    ['rest pd 36 (o)', ['Obturación simple (1 cara) · pieza 36 · oclusal']], ['rest. pza 46 (od) y pd 47 (m)', ['Obturación compuesta (2 caras) · pieza 46 · distal + oclusal', 'Obturación simple (1 cara) · pieza 47 · mesial']],
    ['operatoria pieza dentaria 24 mesial y distal', ['Obturación compuesta (2 caras) · pieza 24 · distal + mesial']], ['ext pd 18', ['Extracción · pieza 18']], ['TC pd 46', ['Endodoncia · pieza 46']],
    ['op composite pd 24(md)', ['Composite compuesta (2 caras) · pieza 24 · distal + mesial']], ['control 12/12 pd 24', []],
    ['derivo para endodoncia de pieza dentaria 46', []], ['Derivo a endodoncia pd 46', []], ['requiere endodoncia en 46', []], ['se indica extracción de la 18', []], ['interconsulta con endodoncia pd 46', []],
    ['composite pd 24(o) y derivo endo pd 36', ['Composite simple (1 cara) · pieza 24 · oclusal']], ['op. pd 24(md) y composite pd 16', ['Obturación compuesta (2 caras) · pieza 24 · distal + mesial', 'Obturación simple (1 cara) · pieza 16 · oclusal']], ['no se realizó endodoncia pd 46', []], ['se realizó endodoncia pd 46', ['Endodoncia · pieza 46']]];
  for (const [t, esp] of CASOS) { const got = await pg.evaluate(t => App.pracParse(t).map(x => x.label), t); ok(JSON.stringify(got) === JSON.stringify(esp), 'pracParse «' + t + '»', got); }
  const od = await pg.evaluate(() => App.evoOdon('op. pd 24(md)').map(m => m.cond + m.teeth[0] + m.faces.join('')));
  ok(JSON.stringify(od) === '["obturacion24MD"]', 'evoOdon «op. pd 24(md)» marca 24 mesial y distal', od);
  const pl = await pg.evaluate(() => App.evoOdon('Derivo para endodoncia pd 46').map(m => m.cond + m.teeth[0] + m.status));
  ok(JSON.stringify(pl) === '["endodoncia46planificado"]', 'derivar queda como plan (azul), no como realizado', pl);
  /* varias restauraciones con letras de caras sueltas («36 MO y 46 OB»): cada pieza con sus caras, sin piezas de más */
  const NOM = { m: 'mesial', d: 'distal', o: 'oclusal', v: 'vestibular', b: 'vestibular', l: 'lingual', p: 'palatina' };
  for (const [a, b] of [['MO', 'OB'], ['MD', 'DO'], ['MOB', 'MOD'], ['OD', 'MO'], ['MODB', 'OL'], ['mo', 'ob']]) {
    for (const txt of ['2 restauraciones: 36 ' + a + ' y 46 ' + b, 'restauración ' + a + ' del 36 y ' + b + ' del 46', 'restauraciones en 36 ' + a + ', 46 ' + b]) {
      const got = await pg.evaluate(t => App.pracParse(t).map(x => x.label), txt), caras = s => new Set(s.toLowerCase().split('').map(c => NOM[c])).size;
      ok(got.length === 2 && got[0].indexOf('pieza 36') > 0 && got[1].indexOf('pieza 46') > 0, '«' + txt + '» = 2 restauraciones', got);
      ok(got.length === 2 && got[0].indexOf('(' + caras(a) + ' cara') > 0 && got[1].indexOf('(' + caras(b) + ' cara') > 0 || (caras(a) === 1 && caras(b) === 1), '«' + txt + '» caras bien', got);
    }
  }
  const nada = await pg.evaluate(() => App.pracParse('control 36 mil pesos').length); ok(nada === 0, '«36 mil pesos» no son caras', nada);
  /* ¿Quién cobra?: sacar una práctica que no se hizo, sin pedir motivo */
  await pg.evaluate("App.openFicha(App.PATS[2].id,'datos')"); await pg.waitForTimeout(700);
  await pg.fill('textarea', 'Composite en pd 16 y 15');
  await pg.evaluate(() => [...document.querySelectorAll('button')].find(e => /Agregar a la historia/.test(e.textContent)).click()); await pg.waitForTimeout(800);
  const n0 = await pg.evaluate(() => document.querySelectorAll('.modal .pw-cobl li').length); ok(n0 === 2, 'dos prácticas en ¿Quién cobra?', n0);
  await pg.evaluate(() => document.querySelectorAll('.modal .pw-cobl [data-act=poDrop]')[1].click()); await pg.waitForTimeout(400);
  const r = await pg.evaluate(() => ({ n: document.querySelectorAll('.modal .pw-cobl li').length, why: !!document.querySelector('.modal .pw-why'), t: (document.querySelector('.modal .pw-cobl') || {}).innerText }));
  ok(r.n === 1 && !r.why && /16/.test(r.t) && !/15/.test(r.t), 'quedó solo la 16 y no pidió motivo', r);
  await b.close(); console.log(mal ? mal + ' fallas' : 'todo bien');
})();
