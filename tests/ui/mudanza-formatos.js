/* Mudanza: varios archivos juntos, calendario .ics, contactos .vcf, JSON de otro sistema, ZIP y un volumen grande. Uso: NODE_PATH=$(npm root -g) node tests/ui/mudanza-formatos.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
let mal = 0; const ok = (c, m, d) => { if (!c) { mal++; console.log('MAL  ' + m + (d !== undefined ? ' → ' + JSON.stringify(d) : '')); } };
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1200, height: 860 } });
  pg.on('pageerror', e => { mal++; console.log('JS: ' + e.message); });
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.resolve(__dirname, '../../index.html')); await pg.waitForTimeout(2200);
  const fut = d => { const x = new Date(Date.now() + d * 864e5); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const run = async files => pg.evaluate(async fs => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S; S.modal = null; A.renderModal(); A.acts.importOpen(); await new Promise(z => setTimeout(z, 100));
    const dt = new DataTransfer(); fs.forEach(([n, txt, b64]) => dt.items.add(new File([b64 ? Uint8Array.from(atob(txt), c => c.charCodeAt(0)) : txt], n))); const inp = document.getElementById('impFile'); inp.files = dt.files;
    const html1 = document.querySelector('.modal') ? document.querySelector('.modal').innerHTML : '';
    await A.chg.impFile(inp); await new Promise(z => setTimeout(z, 300));
    const m = S.modal || {}; return { step: m.step, pats: m.rows ? m.rows.length - 1 : -1, appts: m.extra ? m.extra.appts.length : -1, notes: m.extra ? m.extra.notes.length : -1, multi: /multiple/.test(html1), msg: (document.getElementById('impMsg') || {}).textContent };
  }, files);
  /* 1) pacientes y turnos en archivos aparte, elegidos juntos */
  const pac = 'Apellido;Nombre;DNI;Teléfono\nGómez;Laura;30111222;2984111111\nPérez;Juan;28999888;2984222222\n';
  const tur = 'Fecha y hora;Paciente;DNI;Odontólogo;Tratamiento\n' + fut(3).split('-').reverse().join('/') + ' 10:30;Gómez Laura;30111222;Vega;Limpieza\n' + fut(4).split('-').reverse().join('/') + ' 11:00;Pérez Juan;28999888;Vega;Control\n';
  const r1 = await run([['pacientes.csv', pac], ['turnos.csv', tur]]);
  ok(r1.step === 2 && r1.pats === 2 && r1.appts === 2, 'dos archivos juntos: 2 pacientes y 2 turnos', r1); ok(r1.multi, 'el selector acepta varios archivos', r1);
  /* 2) agenda en .ics */
  const ics = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:' + fut(5).replace(/-/g, '') + 'T103000\r\nDTEND:' + fut(5).replace(/-/g, '') + 'T110000\r\nSUMMARY:Gómez Laura - Limpieza\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:' + fut(6).replace(/-/g, '') + 'T150000\r\nSUMMARY:Pérez Juan\r\nDESCRIPTION:Control\\, revisar\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n';
  const r2 = await run([['agenda.ics', ics]]); ok(r2.step === 2 && r2.appts === 2, '.ics: 2 turnos', r2);
  const k2 = await pg.evaluate(() => { const o = App.S.modal.extra.appts[0]; return JSON.stringify(o); }); ok(/10:30/.test(k2) && /Limpieza/.test(k2) && /Gómez Laura/.test(k2), '.ics: hora, paciente y motivo', k2);
  /* 3) contactos .vcf */
  const vcf = 'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Gómez;Laura;;;\r\nFN:Laura Gómez\r\nTEL;TYPE=CELL:2984111111\r\nEMAIL:laura@x.com\r\nBDAY:1990-05-02\r\nEND:VCARD\r\nBEGIN:VCARD\r\nVERSION:3.0\r\nFN:Juan Pérez\r\nTEL:2984222222\r\nEND:VCARD\r\n';
  const r3 = await run([['contactos.vcf', vcf]]); ok(r3.step === 2 && r3.pats === 2, '.vcf: 2 pacientes', r3);
  const f3 = await pg.evaluate(() => JSON.stringify(App.S.modal.rows)); ok(/Gómez/.test(f3) && /02\/05\/1990/.test(f3) && /Pérez/.test(f3), '.vcf: nombre, apellido y nacimiento', f3);
  /* 4) JSON de otro sistema, con listas anidadas */
  const js = JSON.stringify({ clinica: 'X', data: { pacientes: [{ apellido: 'Gómez', nombre: 'Laura', dni: '30111222', telefono: '2984111111' }, { apellido: 'Pérez', nombre: 'Juan', dni: '28999888' }], turnos: [{ fecha: fut(3), hora: '10:30', paciente: 'Gómez Laura', dni: '30111222', motivo: 'Limpieza' }], evoluciones: [{ fecha: '2026-01-10', paciente: 'Gómez Laura', dni: '30111222', evolucion: 'Control, sin novedades' }] } });
  const r4 = await run([['export.json', js]]); ok(r4.step === 2 && r4.pats === 2 && r4.appts === 1 && r4.notes === 1, 'JSON de otro sistema: pacientes, turno y evolución', r4);
  /* 5) un archivo que no se entiende da un aviso claro */
  const r5 = await run([['raro.csv', 'a;b\n1;2\n3;4\n'], ['otro.vcf', 'nada']]); ok(r5.step !== 2 && /No encontré|reconocer/.test(r5.msg || ''), 'archivo ilegible: aviso claro', r5);
  /* 6) volumen: 6.000 pacientes, 20.000 turnos y 30.000 evoluciones juntos, sin trabarse */
  const t0 = Date.now();
  const big = await pg.evaluate(async () => {
    let p = 'Apellido;Nombre;DNI\n', a = 'Fecha;Hora;Paciente;DNI;Motivo\n', e = 'Fecha;Paciente;DNI;Evolución\n';
    for (let i = 0; i < 6000; i++) p += 'Ape' + i + ';Nom' + i + ';' + (20000000 + i) + '\n';
    for (let i = 0; i < 20000; i++) a += '10/12/2027;10:' + String(i % 60).padStart(2, '0') + ';Ape' + (i % 6000) + ' Nom' + (i % 6000) + ';' + (20000000 + (i % 6000)) + ';Control\n';
    for (let i = 0; i < 30000; i++) e += '10/01/2025;Ape' + (i % 6000) + ' Nom' + (i % 6000) + ';' + (20000000 + (i % 6000)) + ';Control y limpieza ' + i + '\n';
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, S = A.S; S.modal = null; A.renderModal(); A.acts.importOpen(); await new Promise(z => setTimeout(z, 100));
    const dt = new DataTransfer(); [['p.csv', p], ['a.csv', a], ['e.csv', e]].forEach(([n, t]) => dt.items.add(new File([t], n))); const inp = document.getElementById('impFile'); inp.files = dt.files;
    const s = performance.now(); await A.chg.impFile(inp); const m = S.modal || {};
    return { ms: Math.round(performance.now() - s), pats: m.rows ? m.rows.length - 1 : -1, appts: m.extra ? m.extra.appts.length : -1, notes: m.extra ? m.extra.notes.length : -1 };
  });
  ok(big.pats === 6000 && big.appts === 20000 && big.notes === 30000, 'volumen grande: lee todo', big); ok(big.ms < 20000, 'volumen grande: lectura en menos de 20 s', big);
  console.log('lectura grande: ' + JSON.stringify(big));
  /* 7) importar de verdad un volumen grande: tiene que ser rápido (antes era cuadrático: 4.000 pacientes tardaban casi un minuto) */
  const imp = await pg.evaluate(async () => {
    const N = 2500; let p = 'Apellido;Nombre;DNI\n', a = 'Fecha;Hora;Paciente;DNI;Motivo\n', e = 'Fecha;Paciente;DNI;Evolución\n';
    for (let i = 0; i < N; i++) p += 'Ape' + i + ';Nom' + i + ';' + (20000000 + i) + '\n';
    for (let i = 0; i < N * 3; i++) a += String(1 + i % 28).padStart(2, '0') + '/' + String(1 + i % 12).padStart(2, '0') + '/' + (2027 + Math.floor(i / 5000)) + ';10:' + String(i % 60).padStart(2, '0') + ';Ape' + (i % N) + ' Nom' + (i % N) + ';' + (20000000 + (i % N)) + ';Control\n';
    for (let i = 0; i < N * 5; i++) e += '10/01/2025;Ape' + (i % N) + ' Nom' + (i % N) + ';' + (20000000 + (i % N)) + ';Control y limpieza ' + i + '\n';
    const A_ = window.App, S = A_.S; A_.CFG.demo = false; S.modal = null; A_.renderModal(); A_.acts.importOpen(); await new Promise(z => setTimeout(z, 100));
    const dt = new DataTransfer(); [['p.csv', p], ['a.csv', a], ['e.csv', e]].forEach(([n, t]) => dt.items.add(new File([t], n))); const inp = document.getElementById('impFile'); inp.files = dt.files;
    await A_.chg.impFile(inp); const np = A_.PATS.length, s = performance.now(); A_.acts.impGo(); await new Promise(z => setTimeout(z, 300));
    return { ms: Math.round(performance.now() - s), nuevos: A_.PATS.length - np, hecho: (S.modal || {}).type, creados: (S.modal || {}).created };
  });
  ok(imp.nuevos === 2500 && imp.hecho === 'importDone' && imp.creados === 0, 'importación grande: 2.500 pacientes, sin crear de más', imp); ok(imp.ms < 15000, 'importación grande en menos de 15 s', imp);
  console.log('importación grande: ' + JSON.stringify(imp));
  await b.close(); console.log(mal ? mal + ' fallas' : 'todo bien');
})();
