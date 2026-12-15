/* Prueba del dictado del odontograma: continuidad («caries oclusal del 24, del 25, del 26» marca todas igual).   Uso: node tests/odonto.test.js */
const fs = require('fs'), h = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const i = h.indexOf('var STOP = {};'), a = h.lastIndexOf('(function', i), j = h.indexOf('root.OdontoParser = api;\n})(typeof window', i);
const code = h.slice(a, h.indexOf('\n', j + 30) + 1).replace("(typeof window !== 'undefined' ? window : this)", '(window)'), root = {};
new Function('window', 'module', code)(root, undefined);
const P = root.OdontoParser; let fail = 0, n = 0;
const flat = t => P.parse(t).actions.map(x => x.cond + ':' + x.teeth.join(',') + (x.faces ? '/' + x.faces.join('') : '')).join(' ');
const exp = (t, e) => { n++; const g = flat(t); if (g !== e) { fail++; console.log('FALLA', t, '\n  esperado', e, '\n  obtenido', g); } };
const teethOf = t => P.parse(t).actions.reduce((s, x) => s.concat(x.teeth), []).join(',');
const all = (t, c, teeth, faces) => { n++; const r = P.parse(t); const ok = r.issues.length === 0 && r.actions.every(x => x.cond === c && (!faces || x.faces.join('') === faces)) && teethOf(t) === teeth; if (!ok) { fail++; console.log('FALLA', t, JSON.stringify(r)); } };
all('ausencia del 14, del 26, del 27, del 32, del 37, del 38, del 45, del 46 y del 47', 'ausente', '14,26,27,32,37,38,45,46,47');
all('ausencia del 34, 35, 36 y 37', 'ausente', '34,35,36,37');
all('caries oclusal del 24, del 25, del 26 y del 27', 'caries', '24,25,26,27', 'O');
exp('caries del 24 por mesial y del 35 por mesial y vestibular', 'caries:24/M caries:35/MV');
exp('caries oclusal del 35', 'caries:35/O'); exp('ausente el 48', 'ausente:48'); exp('del 14 al 17 ausentes', 'ausente:14,15,16,17');
/* todo el odontograma en una sola oración, sin comas y con comas */
const full = (t, e) => { n++; const g = P.parse(t); const m = {}; g.actions.forEach(x => x.teeth.forEach(d => { m[d] = x.cond + (x.faces ? '/' + x.faces.join('') : ''); })); const bad = Object.keys(e).filter(d => m[d] !== e[d]); if (bad.length || g.issues.length) { fail++; console.log('FALLA', t, JSON.stringify(m), JSON.stringify(g.issues)); } };
full('ausente el 34, 35, 36, 37 y caries en el 45 por mesial', { 34: 'ausente', 35: 'ausente', 36: 'ausente', 37: 'ausente', 45: 'caries/M' });
full('ausente el 34 35 36 37 y caries en el 45 por mesial', { 34: 'ausente', 35: 'ausente', 36: 'ausente', 37: 'ausente', 45: 'caries/M' });
full('ausente 18 28 38 48 caries oclusal 16 26 36 46 corona 11 21 endodoncia 37 47 y sellador oclusal 17 27', { 18: 'ausente', 48: 'ausente', 16: 'caries/O', 46: 'caries/O', 11: 'corona', 21: 'corona', 37: 'endodoncia', 47: 'endodoncia', 17: 'sellador/O', 27: 'sellador/O' });
full('ausente el 34, 35, 36 y 37, corona en el 11, 21 y 22 y composite mesial del 13 y 12', { 37: 'ausente', 11: 'corona', 22: 'corona', 13: 'composite/M', 12: 'composite/M' });
/* sin cara dicha: oclusal por defecto, sin preguntar; y cara nueva en medio de la lista abre otro grupo */
n++; { const r = P.parse('caries del 35, 36, 37 y 48'); if (r.issues.length || teethOf('caries del 35, 36, 37 y 48') !== '35,36,37,48' || !r.actions.every(x => x.faces.join('') === 'O')) { fail++; console.log('FALLA oclusal por defecto', JSON.stringify(r)); } }
exp('caries oclusal del 24, 25, 26 y mesial del 36', 'caries:24/O caries:25/O caries:26/O caries:36/M');
exp('caries oclusal del 24, 25 y 26 y mesial del 36 y distal del 37', 'caries:24/O caries:25,26/O caries:36/M caries:37/D');
exp('caries del 24 por mesial y del 35 por mesial y vestibular', 'caries:24/M caries:35/MV');
/* restauración filtrada */
exp('restauración filtrada oclusal del 36', 'filtrada:36/O'); exp('arreglo filtrado mesial del 24', 'filtrada:24/M'); exp('filtración distal 15', 'filtrada:15/D');
exp('restauración de resina filtrada oclusal 46', 'filtrada:46/O'); exp('caries oclusal 35 y restauración filtrada mesial 36', 'caries:35/O filtrada:36/M');
/* entre frases (con pausa): sigue la acción anterior */
n++; const r1 = P.parse('ausencia del 14', {}), r2 = P.parse('del 26 y del 27', { sticky: r1.sticky });
if (!(r2.issues.length === 0 && r2.actions.every(x => x.cond === 'ausente') && r2.actions.map(x => x.teeth).join() === '26,27')) { fail++; console.log('FALLA continuidad entre frases', JSON.stringify(r2)); }
n++; const r3 = P.parse('del 26'); if (!(r3.actions.length === 0 && r3.issues.length)) { fail++; console.log('FALLA: sin acción previa no debe inventar', JSON.stringify(r3)); }
/* palabras que el micrófono confunde */
exp('calles del 35', 'caries:35/O'); exp('carries oclusal del 35', 'caries:35/O'); exp('caries mecial del 24', 'caries:24/M'); exp('esteraccion del 18', 'extraccion:18');
exp('fracturra del 11', 'fractura:11/O'); exp('caries oclusal del 35 y selador del 36', 'caries:35/O sellador:36/O');

console.log((n - fail) + ' de ' + n + ' bien'); process.exit(fail ? 1 : 0);
