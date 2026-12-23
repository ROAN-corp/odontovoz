/* Agenda del centro: dar turno y arrastrarlo sin que quede duplicado, «+ Turno», sobreturno y «Ver» del aviso.
   Uso: node tests/ui/centro-agenda-mecanica.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let n = 0, bad = 0; const ok = (t, c, x) => { n++; if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + (x || ''))); };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1500, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  /* servidor de mentira: un odontólogo vinculado con horario de 9 a 17 */
  const srv = { rows: [], acts: [], books: [], reject: false };
  await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') return { ok: true, code: 'CT', name: 'C', dentists: [{ m: 'hA', name: 'Dr A', room: '8' }], days: { [body.p_from]: [{ m: 'hA', i: '~h0', t: 540, d: 480, s: 'horario', n: '', w: '' }].concat(srv.rows.map(r => Object.assign({}, r))) } };
    if (fn === 'ov_cag_act') { srv.acts.push({ id: 'x' + srv.acts.length, m: body.p_h, appt: body.p_appt, act: body.p_act, data: body.p_data, status: 'pendiente', note: '' }); return 'x'; }
    if (fn === 'ov_cag_acts_list') return srv.acts.slice().reverse();
    if (fn === 'ov_cbook_get') return { ok: true, motives: [{ k: 'control', label: 'Control' }] };
    if (fn === 'ov_cag_book') { srv.books.push(body); const q = body.p_req; srv.rows.push({ m: 'hA', i: 'OV-' + srv.books.length, t: q.start, d: q.dur, n: q.first + ' ' + q.last, w: '', s: 'pedido' }); return { ok: true, code: 'OV-' + srv.books.length }; }
    return null; });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(async () => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, w = ms => new Promise(r => setTimeout(r, ms));
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = { contact_phone: '2984000000' };
    A.cloud.api = (p, o) => window.__srv(p.split('/rpc/')[1], o && o.body); A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', name: 'C', links: [] } }); A.isSolo = () => true; A.acts.cagOpen(); await w(900); });
  const names = () => pg.evaluate(() => [...document.querySelectorAll('.cag-gw .blk .nm')].map(e => e.textContent));
  const times = () => pg.evaluate(() => [...document.querySelectorAll('.cag-gw .blk')].map(e => { const g = e.querySelector('.cag-grip'), t = e.querySelector('.t'); return e.querySelector('.nm').textContent + ' ' + (t ? t.textContent : ''); }));
  const fill = async (first, last) => { await pg.waitForSelector('#cg_k option[value="control"]', { state: 'attached' }); await pg.selectOption('#cg_k', 'control'); await pg.fill('#cg_first', first); await pg.fill('#cg_last', last); await pg.fill('#cg_phone', '2984000000'); await pg.click('[data-act="cagSave"]'); await pg.waitForTimeout(500); };

  /* 1) dar un turno en un espacio libre, que el odontólogo lo reciba y arrastrarlo */
  const at = await pg.evaluate(() => { const g = document.querySelector('.cag-gw .gb'), r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 28 * 4 + 10 }; });   /* 10:00 */
  await pg.mouse.click(at.x, at.y); await pg.waitForTimeout(300); await fill('Ana', 'Prueba');
  ok('turno nuevo: aparece una sola vez', (await names()).filter(x => x === 'Ana Prueba').length === 1, JSON.stringify(await names()));
  srv.rows = [{ m: 'hA', i: 'a9', t: srv.books[0].p_req.start, d: 30, n: 'Ana Prueba', w: 'Control', s: 'pendiente' }];
  await pg.click('[data-act="cagDay"][data-n="1"]'); await pg.click('[data-act="cagDay"][data-n="-1"]'); await pg.waitForTimeout(500);
  const gr = await pg.evaluate(() => { const g = document.querySelector('.cag-grip'), r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await pg.mouse.move(gr.x, gr.y); await pg.mouse.down(); await pg.mouse.move(gr.x, gr.y + 30, { steps: 3 }); await pg.mouse.move(gr.x, gr.y + 28 * 4, { steps: 4 }); await pg.mouse.up(); await pg.waitForTimeout(600);
  const t0 = srv.books[0].p_req.start, a = srv.acts[0] || {};
  ok('arrastrar manda el pedido de mover', a.act === 'mover' && +a.data.start === t0 + 60, JSON.stringify(a));
  ok('mientras se aplica ya se ve en el horario nuevo, una sola vez', JSON.stringify(await times()) === JSON.stringify(['Ana Prueba 11:00–11:30']) && t0 === 600, JSON.stringify([t0, await times()]));
  const av = await pg.evaluate(() => { window.__wa = []; window.App.waOpen = u => window.__wa.push(decodeURIComponent(u)); return (document.getElementById('movAv') || {}).textContent || ''; });
  ok('al moverlo se ofrece avisarle al paciente', /Cambiaste el turno de Ana Prueba/.test(av) && /10:00 → .*11:00/.test(av), av);
  await pg.click('#movAv [data-act="movWa"]'); const wa = await pg.evaluate(() => window.__wa[0] || '');
  ok('el aviso lleva la hora vieja, la nueva y el odontólogo', /wa\.me\/5492984000000/.test(wa) && /10:00/.test(wa) && /11:00/.test(wa) && /con Dr A en C\./.test(wa), wa);
  srv.rows[0].t = t0 + 60; a.status = 'aplicado';
  await pg.click('[data-act="cagDay"][data-n="1"]'); await pg.click('[data-act="cagDay"][data-n="-1"]'); await pg.waitForTimeout(500);
  ok('aplicado por el odontólogo: no queda duplicado', (await names()).filter(x => x === 'Ana Prueba').length === 1, JSON.stringify(await times()));

  /* 2) botones para dar turno y sobreturno */
  ok('hay «+ Turno» arriba y «+» en la columna', await pg.evaluate(() => document.querySelectorAll('.ag-tools [data-act="cagNewTop"], .ag-tools [data-act="cagNew"]').length === 1 && !!document.querySelector('.cag-gw .gh [data-act="cagNewCol"]')));
  await pg.click('.cag-gw .blk .n'); await pg.waitForTimeout(300);
  ok('al tocar un turno se puede dar un sobreturno a esa hora', await pg.evaluate(() => /Sobreturno a las 11:00/.test((document.querySelector('[data-act="cagSobre"]') || {}).textContent || '')));
  await pg.click('[data-act="cagSobre"]'); await pg.waitForTimeout(300);
  ok('el formulario sale listo como sobreturno', await pg.evaluate(() => document.querySelector('#cg_over').checked && document.querySelector('#cg_tm').value === '11:00'));
  await fill('Beto', 'Encima');
  const last = srv.books[srv.books.length - 1];
  ok('el sobreturno se manda como sobreturno y se ven los dos', last.p_over === true && last.p_req.start === 660 && (await names()).sort().join() === 'Ana Prueba,Beto Encima', JSON.stringify([last.p_over, last.p_req.start, await names()]));
  await pg.click('.ag-tools [data-act="cagNewTop"]'); await pg.waitForTimeout(300);
  ok('«+ Turno» abre el formulario con odontólogo, día y hora', await pg.evaluate(() => !!document.querySelector('#cg_h') && !!document.querySelector('#cg_dt').value && !!document.querySelector('#cg_tm').value && !document.querySelector('#cg_over').checked));
  await pg.evaluate(() => { const A = window.App; A.S.modal = null; A.renderModal(); });

  /* 3) «Ver» en el aviso de turno nuevo: va al día en la agenda, sin abrir la historia clínica resumida */
  const ver = await pg.evaluate(async () => { const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)), d = A.add(A.today(), 3), p = A.PATS[0];
    const ap = { id: 'onl-x', pid: p.id, pro: A.PROS[0].id, date: d, start: 600, dur: 30, what: 'Control', status: 'pendiente', online: true, centro: true };
    A.day(d).push(ap); A.S.tab = 'inicio'; A.refresh(); await w(200);
    const el = document.createElement('button'); el.setAttribute('data-id', 'onl-x'); A.acts.onlOpen(el); await w(700);
    const blk = document.querySelector('#view-agenda [data-appt="onl-x"]');
    return { tab: A.S.tab, date: A.S.date === d, panel: A.S.panel, blk: !!blk, flash: !!(blk && blk.classList.contains('jr-flash')), view: A.S.view }; });
  ok('«Ver» lleva al día del turno en la agenda y lo marca, sin abrir la ficha', ver.tab === 'agenda' && ver.date && !ver.panel && ver.blk && ver.flash, JSON.stringify(ver));
  ok('sin errores en la pantalla', !errs.length, errs.slice(0, 3).join(' | '));
  console.log(bad ? bad + ' FALLAS de ' + n : 'todo bien (' + n + ' controles)'); await b.close(); process.exit(bad ? 1 : 0);
})();
