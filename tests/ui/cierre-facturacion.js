/* Planilla de facturación del mes: junta lo anotado en «Facturado a obras sociales» de cada ficha y arma el PDF. Datos inventados. Uso: node tests/ui/cierre-facturacion.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const PDF = path.join(ROOT, 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js'), SHOTS = process.env.SHOTS || '';
const res = [], check = (n, ok, extra) => { res.push(ok); console.log((ok ? '  ok  ' : ' MAL  ') + n + (ok || !extra ? '' : ' → ' + extra)); };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const run = async (vw, vh) => {
    const pg = await (await b.newContext({ viewport: { width: vw, height: vh }, acceptDownloads: true })).newPage(); pg.on('pageerror', e => errs.push(e.message));
    await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
    await pg.addScriptTag({ path: PDF });
    await pg.evaluate(() => document.querySelectorAll('#intro,.intro').forEach(x => x.remove()));
    return pg;
  };
  const pg = await run(1280, 850);

  /* 1. se anota desde la ficha, como lo hace el odontólogo */
  const a = await pg.evaluate(async () => {
    const A = window.App, S = A.S, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q);
    const p1 = A.addPatient({ first: 'Prueba', last: 'Zapata', dni: '30111222', cov: 'OSDE' }), p2 = A.addPatient({ first: 'Inventada', last: 'Alvarez', dni: '30111333', cov: 'OSPEPRI' });
    p1.birth = '1990-05-10'; p1.afil = '123-4'; window.P = { p1: p1.id, p2: p2.id };
    const anotar = async (pid, txt, mes) => {
      S.fichaPid = pid; S.tab = 'ficha'; S.fichaTab = 'datos'; A.refresh(); await w(350);
      $('#ofnCard [data-act="ofnNew"]').click(); await w(120);
      o.campoFecha = o.campoFecha || (!!$('#ofnFecha') && $('#ofnFecha').value === A.today());
      if (mes) $('#ofnMes').value = mes; $('#ofnTxt').value = txt; $('#ofnCard form button[type=submit]').click(); await w(150);
    };
    await anotar(p1.id, '202 pieza 36\n216 pieza 46');
    await anotar(p2.id, '0101 consulta · 0210 pieza 11');
    const prev = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })(); window.PREV = prev;
    await anotar(p2.id, 'VIEJA 999', prev);
    o.guardo = A.pd(p1.id).factNotes.length === 1 && A.pd(p1.id).factNotes[0].d === A.today() && A.pd(p1.id).factNotes[0].os === 'OSDE';
    o.link = !!$('#ofnCard [data-act="viewCierreOpen"]');
    window.ANTES = JSON.stringify([A.pd(p1.id).factNotes, A.pd(p2.id).factNotes]);
    return o;
  });
  check('la anotación tiene fecha opcional y se guarda', a.campoFecha && a.guardo, JSON.stringify(a));
  check('la tarjeta de la ficha lleva a la planilla', a.link);

  /* 2. la ventana */
  const v = await pg.evaluate(async () => {
    const A = window.App, S = A.S, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q), txt = () => ($('.modal') || document.body).innerText;
    S.tab = 'inicio'; A.refresh(); await w(300); o.menu = !!$('#drCierre');
    $('#drCierre').click(); await w(300);
    const names = [...document.querySelectorAll('.cie-n')].map(x => x.textContent);
    o.filas = names.join('|'); o.mes = S.modal.m === A.today().slice(0, 7);
    const t = txt(); o.codigos = /202 pieza 36/.test(t) && /216 pieza 46/.test(t) && /0101 consulta/.test(t); o.sinVieja = !/VIEJA 999/.test(t);
    o.aviso = /otro|con mes facturado/i.test(t) && /Ver /.test(t); o.edad = /\b3[56] años/.test(t); o.sinNac = /sin fecha de nacimiento/.test(t);
    /* filtro por obra social */
    const sel = $('select[data-k="os"]'); o.hayFiltro = !!sel;
    if (sel) { sel.value = 'osde'; sel.dispatchEvent(new Event('change', { bubbles: true })); await w(200); o.soloOsde = [...document.querySelectorAll('.cie-n')].map(x => x.textContent).join('|'); }
    /* mes anterior */
    document.querySelector('[data-act="viewCierreMes"][data-n="-1"]').click(); await w(200); o.anterior = /VIEJA 999/.test(txt()) && !/202 pieza/.test(txt());
    document.querySelector('[data-act="viewCierreMes"][data-n="-1"]').click(); await w(200); o.vacio = /No hay nada anotado/.test(txt()) && !$('[data-act="pdfCierreMes"]');
    A.S.modal = null; A.renderModal(); await w(300);
    return o;
  });
  check('está en el menú y abre en el mes actual', v.menu && v.mes, JSON.stringify(v));
  check('junta a los dos pacientes, ordenados por obra social', v.filas === 'Zapata, Prueba|Alvarez, Inventada', v.filas);
  check('muestra códigos y piezas tal como se anotaron, sin lo de otro mes', v.codigos && v.sinVieja, JSON.stringify(v));
  check('avisa de lo escrito hoy con otro mes facturado y de datos que faltan', v.aviso && v.edad && v.sinNac, JSON.stringify(v));
  check('filtra por obra social', v.hayFiltro && v.soloOsde === 'Zapata, Prueba', v.soloOsde);
  check('el mes anterior muestra lo suyo y un mes vacío no deja descargar', v.anterior && v.vacio, JSON.stringify(v));

  /* 3. el PDF */
  const pdfText = async () => pg.evaluate(async () => {
    const A = window.App, w = ms => new Promise(r => setTimeout(r, ms));
    A.acts.viewCierreOpen(); await w(250);
    let got = null; const prev = A.saveFile; A.saveFile = async (name, blob) => { got = { name, size: blob.size }; return true; };
    document.querySelector('[data-act="pdfCierreMes"]').click(); await w(200); A.saveFile = prev;
    /* el texto va sin comprimir dentro del PDF */
    const raw = A.lastPdf.output(); A.S.modal = null; A.renderModal(); await w(300);
    return { got, raw, pages: A.lastPdf.getNumberOfPages() };
  });
  const d1 = await pdfText(), has = (s, t) => s.includes(t);
  check('descarga el PDF del mes', !!d1.got && /^planilla-facturacion-\d{4}-\d{2}\.pdf$/.test(d1.got.name) && d1.got.size > 1500, JSON.stringify(d1.got));
  check('el PDF trae nombre, edad, obra social, códigos y firma', ['Planilla de facturaci', 'Zapata, Prueba', 'Alvarez, Inventada', 'OSDE', 'OSPEPRI', '202 pieza 36', '216 pieza 46', '0101 consulta', 'Firma y sello del profesional'].every(t => has(d1.raw, t)), ['Zapata, Prueba', '202 pieza 36', 'Firma y sello del profesional'].map(t => t + ':' + has(d1.raw, t)).join(' '));
  check('el PDF no trae lo de otros meses ni el DNI si no se pidió', !has(d1.raw, 'VIEJA 999') && !has(d1.raw, '30111222'));
  const d2 = await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.viewCierreOpen(); await w(200); const c = document.querySelector('input[data-k="ids"]'); c.click(); await w(200); return true; }).then(pdfText);
  check('con «DNI y afiliado» tildado, salen', has(d2.raw, '30111222') && has(d2.raw, '123-4'));

  /* 4. por voz, y sin tocar nada */
  const z = await pg.evaluate(async () => {
    const A = window.App, S = A.S, w = ms => new Promise(r => setTimeout(r, ms)), o = {};
    const say = async t => { S.modal = null; A.renderModal(); await w(150); const r = A.cmd.exec(t); await w(200); return { r, m: S.modal && S.modal.type === 'cierreMes' ? S.modal.m : null }; };
    o.a = (await say('planilla de facturación')).m === A.today().slice(0, 7);
    o.b = (await say('mostrame la planilla del mes')).m === A.today().slice(0, 7);
    const c = await say('planilla de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][+window.PREV.slice(5) - 1]); o.c = c.m === window.PREV;
    o.caja = (await say('cierre de caja')).m === null;
    S.modal = null; A.renderModal();
    o.intacto = JSON.stringify([A.pd(window.P.p1).factNotes, A.pd(window.P.p2).factNotes]) === window.ANTES;
    return o;
  });
  check('se abre por voz (y «cierre de caja» sigue siendo de la caja)', z.a && z.b && z.c && z.caja, JSON.stringify(z));
  check('armar la planilla no cambia ninguna anotación', z.intacto);

  /* 5. celular */
  const ph = await run(390, 780);
  const m = await ph.evaluate(async () => {
    const A = window.App, S = A.S, w = ms => new Promise(r => setTimeout(r, ms));
    const p = A.addPatient({ first: 'Prueba', last: 'Apellidolargo Compuesto', dni: '30999888', cov: 'Federación de Entidades' }); p.birth = '2015-03-02';
    A.pd(p.id).factNotes = [{ id: 'x1', mes: A.today().slice(0, 7), os: 'IPROSS', txt: '202 pieza 36 OD · 216 pieza 46 MOD · 0101', at: A.today(), by: 'Prueba' }]; A.touchPd(p.id);
    A.acts.viewCierreOpen(); await w(500);
    const md = document.querySelector('.modal'); return { ok: !!md && md.scrollWidth <= md.clientWidth + 1 && document.documentElement.scrollWidth <= 391 && /Apellidolargo/.test(md.innerText), sw: md && md.scrollWidth, cw: md && md.clientWidth };
  });
  if (SHOTS) await ph.screenshot({ path: path.join(SHOTS, 'planilla-celu.png') });
  check('en el celular entra sin correrse de costado', m.ok, JSON.stringify(m));
  check('sin errores de la página', !errs.length, errs.slice(0, 3).join(' | '));
  const bad = res.filter(x => !x).length; console.log(bad ? bad + ' MAL de ' + res.length : 'todo bien · ' + res.length); await b.close(); process.exit(bad ? 1 : 0);
})();
