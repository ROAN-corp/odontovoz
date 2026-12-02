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
exp('caries del 24 por mesial y del 35 por mesial y vestibular', 'caries:24/M caries:35/M,V'.replace('M,V', 'MV'));
exp('caries oclusal del 35', 'caries:35/O'); exp('ausente el 48', 'ausente:48'); exp('del 14 al 17 ausentes', 'ausente:14,15,16,17');
/* entre frases (con pausa): sigue la acción anterior */
n++; const r1 = P.parse('ausencia del 14', {}), r2 = P.parse('del 26 y del 27', { sticky: r1.sticky });
if (!(r2.issues.length === 0 && r2.actions.every(x => x.cond === 'ausente') && r2.actions.map(x => x.teeth).join() === '26,27')) { fail++; console.log('FALLA continuidad entre frases', JSON.stringify(r2)); }
n++; const r3 = P.parse('del 26'); if (!(r3.actions.length === 0 && r3.issues.length)) { fail++; console.log('FALLA: sin acción previa no debe inventar', JSON.stringify(r3)); }
console.log((n - fail) + ' de ' + n + ' bien'); process.exit(fail ? 1 : 0);
