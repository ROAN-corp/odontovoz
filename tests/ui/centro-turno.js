/* Centro en red: dar turno con desplegable por odontólogo y tocar un espacio libre (turno o sobreturno).   Uso: node tests/ui/centro-turno.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1000, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const calls = []; let tomado = false; await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === '__tomar') { tomado = true; return true; }
    if (fn === 'ov_cbook_slots' && tomado) return { ok: true, days: {} };
    calls.push([fn, body]); const day = body && body.p_from;
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'h1', name: 'Dra Ana', room: '1' }, { m: 'h2', name: 'Dr Beto', room: '' }, { m: 'h3', name: 'Dr Sin', room: '3' }], days: { [day]: [{ m: 'h1', i: 'a', t: 600, d: 30, n: 'Paciente Uno', w: '', s: 'confirmado' }] } };
    if (fn === 'ov_cbook_get') return { ok: true, motives: [{ k: 'control', label: 'Control' }] };
    if (fn === 'ov_cbook_slots') return { ok: true, days: { '2099-01-05': [{ t: 540, d: 30, h: 'h1', pro: 'p1' }, { t: 570, d: 30, h: 'h1', pro: 'p1' }, { t: 600, d: 30, h: 'h2', pro: 'p2' }] } };
    if (fn === 'ov_cag_book') return { ok: true, code: 'OV-ABCD' };
    return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), t = () => document.body.innerText;
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, opt) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body);
    A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', links: [] } });
    A.acts.cagOpen(); await w(800); q('[data-act="cagTab"][data-t="agenda"]').click(); await w(300);
    A.acts.cagView({ getAttribute: () => 'grilla' }); await w(300);
    o.cols = !!q('.cag-gw .gb[data-k="l:h1"]') && /Consultorio sin número/.test(t());
    /* dar un turno: motivo → odontólogos en desplegable → horarios solo del elegido */
    A.acts.cagNew({ getAttribute: () => '' }); await w(300);
    const k = q('#cgK'); k.value = 'control'; A.chg.cagK(k); await w(400);
    o.docs = q('.cag-docs') && q('.cag-doc').length !== 0 && /Dra Ana/.test(t()) && /2 horarios/.test(t()) && /1 horario/.test(t()) && /Sin horarios/.test(t());
    o.cerrado = !q('[data-act="cagPick"]');
    const hd = [...document.querySelectorAll('[data-act="cagDoc"]')].filter(x => /Dra Ana/.test(x.innerText))[0]; hd.click(); await w(200);
    o.abre = document.querySelectorAll('[data-act="cagPick"]').length === 2 && !/Dr Beto.*9:00|Dr Beto · /.test(t());
    A.acts.cagBack(); await w(300);
    /* espacio libre: turno común y sobreturno */
    const gb = q('.cag-gw .gb[data-k="l:h2"]'); A.cagFree('l:h2', A.today ? A.today() : '2099-01-01', 720); await w(400);
    o.form = !!q('#cg_over') && !q('#cg_over').checked && /Dr Beto/.test(t());
    const fill = (id, v) => { q('#cg_' + id).value = v; };
    q('#cg_k').value = 'control'; fill('first', 'Ana'); fill('last', 'Gómez'); fill('dni', '30111222'); fill('phone', '2994001122');
    await A.acts.cagSave(); await w(400);
    A.cagFree('l:h1', A.today ? A.today() : '2099-01-01', 600); await w(400);
    o.busy = !!q('#cg_over') && q('#cg_over').checked;
    /* el paciente se busca entre los de la cuenta (incluye los del directorio del centro) */
    A.addPatient({ first: 'Marta', last: 'Pérez', dni: '20111222', phone: '2994000000' });
    o.durF = !!q('#cg_du') && [...q('#cg_du').options].some(x => x.value === '120');
    q('#cg_q').value = 'Pérez'; A.ins.cagPatQ(q('#cg_q')); await w(100);
    o.search = !!q('[data-act="cagPatPick"]'); q('[data-act="cagPatPick"]').click(); await w(200);
    o.picked = /Marta Pérez/.test(t()) && !q('#cg_first');
    /* 1.167: eligiendo un horario de la lista también se puede cambiar la duración */
    const lista = async () => { A.acts.cagBack(); await w(300); A.acts.cagNew({ getAttribute: () => '' }); await w(300); const kk = q('#cgK'); kk.value = 'control'; A.chg.cagK(kk); await w(400);
      [...document.querySelectorAll('[data-act="cagDoc"]')].filter(x => /Dra Ana/.test(x.innerText))[0].click(); await w(200); document.querySelector('[data-act="cagPick"]').click(); await w(200);
      q('#cg_first').value = 'Luis'; q('#cg_last').value = 'Sosa'; q('#cg_dni').value = '28111222'; q('#cg_phone').value = '2994001133'; };
    await lista(); o.durL = q('#cg_du') && q('#cg_du').value === '30';
    q('#cg_du').value = '60'; A.chg.cagFreeChg(q('#cg_du')); await w(100); await A.acts.cagSave(); await w(400);
    await lista(); await A.acts.cagSave(); await w(400);
    await lista(); await window.__srv('__tomar'); await A.acts.cagSave(); await w(400); o.tomado = /ya no está libre/.test(t());
    return o;
  });
  /* toque real sobre la grilla */
  await pg.evaluate(() => { window.App.S.modal = null; window.App.renderModal(); window.App.acts.cagTab({ getAttribute: () => 'agenda' }); });
  await pg.waitForTimeout(300);
  const box = await pg.evaluate(() => { const g = document.querySelector('.cag-gw .gb[data-k="l:h2"]'); g.scrollIntoView({ block: 'center' }); const r = g.getBoundingClientRect(); const y = Math.max(r.top + 6, 420); const el = document.elementFromPoint(r.left + r.width / 2, y); return { x: r.left + r.width / 2, y, a: +g.getAttribute('data-a') }; });
  await pg.mouse.click(box.x, box.y); await pg.waitForTimeout(500);
  const tap = await pg.evaluate(() => ({ modal: !!window.App.S.modal && window.App.S.modal.type === 'cag', txt: !!document.querySelector('#cg_over') && document.querySelector('#cg_h').value === 'h2' }));
  ok('un toque real en la grilla abre el turno', tap.modal && tap.txt, JSON.stringify(tap) + JSON.stringify(box));
  const book = calls.filter(c => c[0] === 'ov_cag_book'), pub = calls.filter(c => c[0] === 'ov_cbook_request');
  ok('dar un turno a mano deja elegir la duración (hasta 3 horas)', r.durF, JSON.stringify(r));
  ok('eligiendo un horario de la lista: con otra duración se guarda con esa; sin tocarla, con la del horario', r.durL && book.length === 3 && book[1][1].p_req.dur === 60 && book[1][1].p_req.start === 540 && book[2][1].p_req.dur === 30 && pub.length === 0, JSON.stringify(book.map(c => c[1].p_req)) + JSON.stringify(pub.map(c => c[1].p_req)));
  ok('la agenda de todos tiene columnas tocables y dice si falta el consultorio', r.cols, JSON.stringify(r));
  ok('dar un turno: motivo, después cada odontólogo en un desplegable con cuántos horarios tiene', r.docs && r.cerrado && r.abre, JSON.stringify(r));
  ok('tocar un espacio libre abre el turno con ese odontólogo y manda el pedido', r.form && book.length >= 1 && book[0][1].p_over === false && book[0][1].p_h === 'h2' && book[0][1].p_req.start === 720, JSON.stringify(r) + JSON.stringify(book));
  ok('si ya hay un turno a esa hora se ofrece como sobreturno', r.busy, JSON.stringify(r));
  ok('el paciente se busca y se elige (como en la agenda de siempre)', r.search && r.picked, JSON.stringify(r));
  ok('la secretaría no pasa por el tope del turnero público, y un horario que se ocupó no se pisa', pub.length === 0 && r.tomado && book.length === 3, JSON.stringify(r) + book.length);
  ok('sin errores de página', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'FALLA ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
