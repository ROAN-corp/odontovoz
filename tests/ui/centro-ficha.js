/* 1.154: la secretaría del centro ve la ficha como el odontólogo (la misma pantalla, solo para mirar). Datos inventados.
   Uso: node tests/ui/centro-ficha.js   (SHOT=carpeta para capturas) */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), SHOT = process.env.SHOT || '';
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const THUMB = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const SOURCES = [
  { center: false, turn: true, who: 'Dra. Prueba', owner: 'dent-1', pros: [{ id: 'p1', name: 'Dra. Prueba', short: 'Prueba', color: '#0b6b6f' }],
    pat: { id: 'x1-d', first: 'Uno', last: 'Inventado', dni: '30111222', phone: '2991234567', cov: 'Particular', age: 30, pro: 'p1' },
    pd: { hc: { conds: {}, meds: 'Ibuprofeno de prueba', alertExtra: 'Alergia inventada' }, notes: [{ id: 'n1', date: '2026-11-03', pro: 'p1', text: 'Arreglo de la pieza 16 cargado por la doctora' }],
      tx: [{ id: 't1', label: 'Endodoncia pieza 26', status: 'plan' }], images: [{ id: 'foto1', kind: 'rx-peri', date: '2026-11-03', thumb: THUMB, teeth: [] }] } },
  { center: true, turn: false, who: null, owner: 'centro-1', pros: [{ id: 'p1', name: 'Profesional' }],
    pat: { id: 'c1', first: 'Uno', last: 'Inventado', dni: '30111222', addr: 'Calle Falsa 123, Pueblo', birth: '1990-03-15', afil: '112233400', cov: 'OSPE' },
    pd: { notes: [{ id: 'n0', date: '2024-05-02', imp: 1, text: '[Sistema anterior] Limpieza de hace dos años' }] } }
];
const SHARED = [{ id: 'h9', date: '2026-10-01', at: '2026-10-01T10:00:00Z', kind: 'nota', text: 'Control de otro odontólogo del centro', name: 'Dr. Otro', mine: false }];
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [], out = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|WebSocket/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('https://ov.test/app/')) {
      let f = u.slice('https://ov.test/app/'.length).split('?')[0] || 'index.html'; f = path.join(ROOT, f);
      return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' });
    }
    if (/jspdf/.test(u)) { const f = path.join(ROOT, 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js'); if (fs.existsSync(f)) return r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f) }); }
    let inner = false; try { inner = /hcview=1/.test(r.request().frame().url()); } catch (e) { /* sin marco */ }
    out.push((inner ? 'VISOR ' : '') + r.request().method() + ' ' + u); return r.abort();
  });
  await pg.addInitScript(() => { if (window.parent === window) { try { localStorage.setItem('odontovoz.mode', 'real'); localStorage.setItem('odontovoz.intro', '1'); } catch (e) { /* nada */ } } });
  await pg.goto('https://ov.test/app/index.html'); await pg.waitForTimeout(2500);
  await pg.evaluate(([sources, shared]) => {
    const A = App, CL = A.cloud;
    A.S.setup = { type: 'solo' }; A.S.modal = null; A.renderModal(); if (CL.hideLogin) CL.hideLogin();
    CL.session = { user: { id: 'secre' } }; CL.ownerId = 'centro-1'; CL.lic = { centro: true }; CL.token = async () => 'tk';
    window.__calls = []; window.__mode = 'ok';
    CL.api = async (u, o) => {
      const fn = u.split('/').pop(); window.__calls.push(fn);
      if (fn === 'ov_chc_full') { if (window.__mode === 'no') return { ok: false }; if (window.__mode === 'sql') { const e = new Error('Could not find the function public.ov_chc_full'); e.status = 404; throw e; } return { ok: true, dni: '30111222', sources }; }
      if (fn === 'ov_chc_list') return { ok: true, cons: false, entries: shared };
      if (fn === 'ov_cag_patient') return { ok: true, dni: '30111222', name: 'Uno Inventado' };
      return {};
    };
    window.__open = () => { const d = document.createElement('button'); d.setAttribute('data-h', 'h1'); d.setAttribute('data-i', 'a1'); d.setAttribute('data-d', A.today()); return A.acts.cagHC(d); };
  }, [SOURCES, SHARED]);
  await pg.evaluate(() => { window.__open(); });
  await pg.waitForSelector('.hcv-f', { timeout: 8000 }).catch(() => {});
  const frame = async () => { for (let i = 0; i < 40; i++) { const h = await pg.$('.hcv-f'), f = h && await h.contentFrame(); if (f && await f.$('#view-ficha .fh h1').catch(() => null)) return f; await pg.waitForTimeout(250); } return null; };
  let f = await frame();
  ok(!!f, 'se abre la ficha completa dentro del visor');
  if (!f) { console.log(errs.slice(0, 6)); await b.close(); process.exit(1); }
  await pg.waitForTimeout(900);
  const vis = sel => f.$$eval(sel, l => l.filter(e => e.offsetParent !== null && getComputedStyle(e).display !== 'none').length);
  const text = () => f.$eval('#view-ficha', e => e.innerText);
  ok(/Uno Inventado/.test(await f.$eval('#view-ficha .fh h1', e => e.textContent)), 'con el nombre del paciente');
  const tabs = await f.$$eval('#view-ficha .ftab', l => l.filter(e => getComputedStyle(e).display !== 'none').map(e => e.getAttribute('data-tab')));
  ok(['datos', 'odon', 'perio', 'plan', 'hecho', 'img'].every(t => tabs.indexOf(t) >= 0) && tabs.indexOf('cuenta') < 0 && tabs.indexOf('lab') < 0, 'todas las solapas clínicas, sin cuenta ni laboratorio', tabs);
  let t = await text();
  ok(/Arreglo de la pieza 16/.test(t) && /Control de otro odontólogo/.test(t) && /Limpieza de hace dos años/.test(t), 'la evolución junta la del odontólogo, la del centro y la importada', t.slice(0, 1500));
  ok(/Alergia inventada/.test(t), 'muestra las alertas');
  ok(/15\/03\/1990/.test(t), 'la fecha de nacimiento entera', (t.match(/nacimiento[\s\S]{0,30}/i) || [])[0]);
  ok(!/Debe \$|Cuenta al día|\+ Turno/.test(t), 'nada de plata ni de turnos en el encabezado');
  ok(await vis('#view-ficha [data-act="addNote"], #view-ficha [data-act="dictate"], #view-ficha [data-act="evVoidAsk"], #view-ficha [data-act="evDelAsk"], #view-ficha [data-act="roEdit"], #view-ficha textarea') === 0, 'no hay dónde escribir, borrar ni editar');
  ok(/Solo lectura/.test(await pg.$eval('.hcv-bar', e => e.textContent)) && /Dra\. Prueba/.test(await pg.$eval('.hcv-src', e => e.textContent)), 'arranca en la ficha del odontólogo del turno');
  if (SHOT) await pg.screenshot({ path: path.join(SHOT, 'visor-datos.png') });
  for (const tab of ['odon', 'perio', 'plan', 'img']) {
    await f.click('#view-ficha .ftab[data-tab="' + tab + '"]'); await pg.waitForTimeout(500);
    if (SHOT) await pg.screenshot({ path: path.join(SHOT, 'visor-' + tab + '.png') });
  }
  ok(await vis('#view-ficha .gal-item') === 1, 'las fotos y radiografías se ven');
  /* las ventanas que la app abre sola no aparecen acá, aunque caigan justo después de un toque */
  await f.click('#view-ficha .fh h1'); await f.evaluate(() => { window.App.S.modal = { type: 'fornSrc' }; window.App.renderModal(); }); await pg.waitForTimeout(200);
  ok(!(await f.evaluate(() => window.App.S.modal || document.querySelector('.modal-scrim'))), 'no salta la ventana de aranceles adentro de la ficha');
  await f.click('#view-ficha .gal-item');
  ok(await f.waitForFunction(() => document.body.classList.contains('lbx-open'), null, { timeout: 10000 }).then(() => true, () => false), 'la foto se abre en grande');
  if (SHOT) await pg.screenshot({ path: path.join(SHOT, 'visor-foto.png') });
  await pg.evaluate(() => App.back()); await pg.waitForTimeout(300);
  ok(!!(await pg.$('.hcv-ov')) && !(await f.evaluate(() => document.body.classList.contains('lbx-open'))), '«atrás» primero cierra la foto');
  const after = await pg.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, (localStorage.getItem(k) || '').indexOf('Inventado') >= 0])));
  ok(JSON.parse(after).every(x => !x[1]), 'no guardó en el equipo nada del paciente', after);
  ok(!out.some(u => /^VISOR .*supabase/.test(u)), 'el visor no se conecta al servidor', out.filter(u => /^VISOR/.test(u)).slice(0, 3));
  /* la ficha del centro */
  await pg.selectOption('.hcv-src', { label: 'Ficha del centro' }); f = await frame(); await pg.waitForTimeout(900); t = await text();
  ok(/Calle Falsa 123/.test(t + await f.$eval('#view-ficha', e => [...e.querySelectorAll('input')].map(i => i.value).join(' '))) && /Limpieza de hace dos años/.test(t) && /Arreglo de la pieza 16/.test(t), 'se puede pasar a la ficha del centro', t.slice(0, 600));
  /* 1.158: la secretaría hace un pedido de estudios desde el visor */
  await pg.evaluate(() => { const prev = App.cloud.api; window.__rx = []; App.cloud.api = async (u, o) => { if (u.split('/').pop() === 'ov_chc_rx') { window.__rx.push(o.body); return true; } return prev(u, o); }; });
  await pg.click('.hcv-rx'); await pg.waitForTimeout(1800); f = await frame();
  ok(!!(await f.$('#modalHost [data-act="rxxOpen"]')), 'el botón abre «Indicaciones y recetas» a nombre del odontólogo del turno');
  await f.click('#modalHost [data-act="rxxOpen"][data-k="estudio"]'); await f.waitForTimeout(300);
  await f.click('#modalHost .rxx-it:has-text("panorámica") >> nth=0'); await f.fill('#rxxZone', '36');
  ok(await f.$eval('#rxxZone', e => !e.disabled && e.value === '36'), 'puede escribir en la receta');
  await f.click('#modalHost [data-act="rxxSave"]'); await pg.waitForTimeout(900);
  const rx = await pg.evaluate(() => window.__rx);
  ok(rx.length === 1 && rx[0].p_dni === '30111222' && /panor/i.test(rx[0].p_e.text), 'queda anotado en la historia compartida', JSON.stringify(rx));
  ok(await f.evaluate(() => window.App.S.modal && window.App.S.modal.type === 'rxView' && !!document.querySelector('#modalHost [data-act="pdfRx"]') && !document.querySelector('#modalHost [data-act="rxPadOpen"]:not(.hcv-no)')), 'se puede bajar en PDF y no firma por el odontólogo');
  await pg.click('.hcv-x'); await pg.waitForTimeout(200);
  ok(!(await pg.$('.hcv-ov')), 'Cerrar saca el visor');
  /* quien no tiene permiso, o sin el SQL nuevo, sigue con la ventana de antes */
  for (const mode of ['no', 'sql']) {
    await pg.evaluate(async m => { window.__mode = m; App.S.modal = null; App.renderModal(); await window.__open(); }, mode); await pg.waitForTimeout(500);
    ok(!(await pg.$('.hcv-ov')) && await pg.evaluate(() => App.S.modal && App.S.modal.type === 'cagHC'), mode === 'no' ? 'si el servidor dice que no, queda la ventana simple' : 'sin el SQL nuevo, queda la ventana simple');
  }
  /* el odontólogo vinculado: aviso una sola vez y casilla para no permitirlo */
  await pg.evaluate(() => {
    const A = App; window.__off = false; A.S.modal = null; A.renderModal(); A.cloud.ownerId = 'dent-1'; A.cloud.session = { user: { id: 'dent-1' } }; A.centroLink = () => ({ status: 'activo', name: 'Centro Prueba' });
    A.cloud.api = async (u, o) => { const fn = u.split('/').pop(); window.__calls.push(fn); if (fn === 'ov_center_hc_mine') return [{ center: 'centro-1', name: 'Centro Prueba', off: window.__off }]; if (fn === 'ov_center_hc_optout') { window.__off = o.body.p_off; return true; } return {}; };
    return A.ctrHcWarn();
  });
  await pg.waitForTimeout(400);
  ok(/secretaría de Centro Prueba/.test(await pg.$eval('#modalHost', e => e.textContent)), 'se le avisa al odontólogo');
  if (SHOT) await pg.screenshot({ path: path.join(SHOT, 'visor-aviso.png') });
  await pg.click('#modalHost [data-act="ctrHcNo"]'); await pg.waitForTimeout(400);
  ok(await pg.evaluate(() => window.__off === true && !App.S.modal), '«No permitir» lo guarda');
  const casilla = await pg.evaluate(() => App.ctrHcHTML({ status: 'activo' }));
  ok(/ctrHcOff/.test(casilla) && !/ checked/.test(casilla), 'y la casilla queda destildada', casilla);
  await pg.evaluate(() => App.ctrHcWarn()); await pg.waitForTimeout(300);
  ok(await pg.evaluate(() => !App.S.modal), 'no vuelve a avisar');
  ok(!errs.length, 'sin errores', errs.slice(0, 4));
  await b.close(); process.exit(bad ? 1 : 0);
})();
