/* Que dos módulos no usen el mismo nombre de botón para cosas distintas: el último pisa al otro y el botón deja de andar
   (hasta 1.154 pasó con «rxSave», «mvSave», «mvChip» y «lbpTab»). Uso: node tests/acciones.test.js
   Si un módulo reemplaza a propósito una función anterior, sumar el nombre a PROPOSITO. */
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

/* reemplazos a propósito: la versión nueva hace lo mismo que la vieja */
const PROPOSITO = new Set((
  'acts.scrimClose acts.naCreate acts.newPatient modalFns.patient acts.npSave modalFns.addTx chg.atCat acts.atSave modalFns.consentPick ' +
  'acts.mvDel acts.liqUnpay acts.changeAccount acts.uiMode acts.proRename acts.dictate acts.voiceSearch subs.cmdForm subs.cmdForm2 acts.voiceCmd ' +
  'acts.handsFree chg.ttsSet acts.themeSet acts.convSet acts.labAllOpen modalFns.labAll modalFns.labDir acts.labDirAdd acts.evRestore acts.tab ' +
  'modalFns.pracOk ins.poAmt chg.poFree ins.poWhy chg.poCm acts.tutVid modalFns.tutVid acts.osPayNew modalFns.osPay acts.osPayGo acts.fornPlans ' +
  'acts.gear acts.salaFicha acts.ctrOpen acts.lvDir acts.lvOrders acts.lvQuick').split(' '));

const defs = new Map();
let line = 1;
for (const mod of html.split(/(?=^\/\* =====)/m)) {
  mod.split('\n').forEach((text, i) => {
    const re = /(?:^|[\s;{(,])(A\.(?:acts|chg|ins|subs|modalFns)|MF)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g;
    let m;
    while ((m = re.exec(text))) {
      const key = (m[1] === 'MF' ? 'modalFns' : m[1].slice(2)) + '.' + m[2];
      if (!defs.has(key)) defs.set(key, []);
      defs.get(key).push({ line: line + i, mod });
    }
  });
  line += mod.split('\n').length - 1;
}

const bad = [];
for (const [key, list] of defs) {
  if (list.length < 2 || PROPOSITO.has(key)) continue;
  const [ns, name] = key.split('.');
  /* envolver es guardar la anterior (const prev = A.acts.x); si no la guarda, la está pisando */
  const keeps = new RegExp('(?:[^=!<>]=(?!=)|\\?|&&|\\|\\|)\\s*(A\\.' + ns + (ns === 'modalFns' ? '|MF' : '') + ')\\.' + name.split('$').join('\\$') + '(?![\\w$])(?!\\s*[=(])');
  const over = list.slice(1).filter(d => d.mod !== list[0].mod && !keeps.test(d.mod));
  if (over.length) bad.push(key + '  (index.html, líneas ' + list.map(d => d.line).join(', ') + ')');
}
if (bad.length) { console.error('Nombres repetidos que se pisan:\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('ok · ningún botón pisa a otro (' + defs.size + ' acciones)');
