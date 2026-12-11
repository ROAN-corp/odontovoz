/* Glosario ampliado (app181): jergas, nombres de dientes, letras de caras, futuro/negado. Uso: NODE_PATH=$(npm root -g) node tests/ui/glosario.js */
const path = require('path'), { chromium } = require('playwright');
let mal = 0;
(async () => {
  const b = await chromium.launch(), pg = await b.newPage();
  pg.on('pageerror', e => { mal++; console.log('JS: ' + e.message); });
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.resolve(__dirname, '../../index.html')); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { App.CFG.demo = false; });
  /* [texto, piezas cobradas "pieza-caras" (vacío = nada se cobra), marcas del odontograma] */
  const C = [
    ['restauración en 14 y 15', ['14·oclusal', '15·oclusal']], ['restauración en 14 y 15 a las 12 hs', ['14·oclusal', '15·oclusal']], ['restauración 14 y 15 control 12/12', ['14·oclusal', '15·oclusal']],
    ['restauración en 12M', ['12·mesial']], ['restauración en 12m', ['12·mesial']], ['restauración en 12 por mesial', ['12·mesial']],
    ['restauración en PD.24 (M O B)', ['24·mesial + oclusal + vestibular']], ['restauración en PD.24 (M o B corta)', ['24·mesial + oclusal + vestibular']], ['restauración en pd 24 (m,o,b)', ['24·mesial + oclusal + vestibular']],
    ['restauración en 11M, 12D y 13B', ['11·mesial', '12·distal', '13·vestibular']], ['restauración 14-15', ['14·oclusal', '15·oclusal']],
    ['restauracion pd 12 m', ['12·mesial']], ['restauración pd 12 d', ['12·distal']], ['restauración en 12 v', ['12·vestibular']], ['restauración 12 b', ['12·vestibular']], ['restauración pd 24 p', ['24·palatino']], ['restauración 36 l', ['36·lingual']],
    ['restauración pd 24 m o v', ['24·mesial + oclusal + vestibular']], ['restauración 12 m y 13 d', ['12·mesial', '13·distal']], ['restauración 14 o 15', ['14·oclusal', '15·oclusal']],
    ['empaste en el 36 DO', ['36·distal + oclusal']], ['obturé el primer molar inferior derecho MO', ['46·mesial + oclusal']],
    ['derivo a endodoncia el 46 en un mes', []], ['no se pudo hacer la restauración del 24', []], ['restauración 16 O hoy; próxima sesión endodoncia 36', ['16·oclusal']],
    ['extracción 18 indico ibuprofeno', ['18']]
  ];
  for (const [t, esp] of C) {
    const got = await pg.evaluate(t => App.pracParse(t).filter(x => /pieza/.test(x.label)).map(x => (x.label.match(/pieza (\d+)(?: · (.*))?/) || []).slice(1).filter(Boolean).join('·')), t);
    const ok = JSON.stringify(got) === JSON.stringify(esp);
    if (!ok) { mal++; console.log('MAL «' + t + '» → ' + JSON.stringify(got) + ' (esperaba ' + JSON.stringify(esp) + ')'); }
  }
  /* lo futuro / negado queda azul, lo hecho rojo */
  const od = await pg.evaluate(() => App.evoOdon('composite 24 mod hoy; próxima sesión endo 36').map(m => m.cond + m.teeth[0] + ':' + m.status));
  if (JSON.stringify(od) !== '["composite24:real","endodoncia36:planificado"]' && !(od.length === 2 && /24:real/.test(od[0]) && /36:plan/.test(od[1]))) { mal++; console.log('MAL odontograma futuro', od); }
  await b.close(); console.log(mal ? mal + ' fallas' : 'todo bien');
})();
